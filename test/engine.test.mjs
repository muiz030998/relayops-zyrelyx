import assert from "node:assert";
import {
  forecastStock, cashflowCheck, supplierQuote, withRetry, runWorkflow, SCENARIOS,
  CHECKPOINT_STAGES, verifyCheckpoint, restoreCheckpoint,
  decideApproval, canExecute, assertExecutable, runEvalSuite, EVAL_CASES,
} from "../src/engine.mjs";

let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log("ok -", name); });

await ok("forecast flags critical stock", () => {
  const f = forecastStock({ stock: 18, dailySales: 14, leadDays: 2 });
  assert.equal(f.risk, "critical"); assert.ok(f.suggestedQty > 0);
});
await ok("forecast healthy stock needs no reorder", () => {
  const f = forecastStock({ stock: 320, dailySales: 30, leadDays: 2 });
  assert.equal(f.suggestedQty, 0);
});
await ok("cashflow blocks buffer breach", () => {
  const c = cashflowCheck({ cash: 1000000, dailyRevenue: 500000, dailyCost: 400000, spend: 900000 });
  assert.notEqual(c.verdict, "approve");
});
await ok("supplier tool throws retryable timeout when injected", () => {
  assert.throws(() => supplierQuote(100, { failFirst: true, attempt: 1 }), /timeout/);
});
await ok("retry recovers via fallback supplier", async () => {
  const r = await withRetry(a => supplierQuote(100, { failFirst: true, attempt: a }), { sleep: async () => {} });
  assert.equal(r.attempts, 2); assert.match(r.value.supplier, /Fallback/);
});
await ok("full workflow passes audit and never auto-sends", async () => {
  const plan = await runWorkflow({ ...SCENARIOS.stockout, injectFailure: true }, { sleep: async () => {} });
  assert.equal(plan.audit.passed, true);
  assert.equal(plan.customerReply.autoSend, false);
  assert.equal(plan.requiresHumanApproval, true);
  assert.ok(plan.metrics.retries >= 1);
  assert.ok(plan.trace.length >= 7);
});
await ok("cash crunch scenario does not approve unsafe spend", async () => {
  const plan = await runWorkflow({ ...SCENARIOS.crunch }, { sleep: async () => {} });
  assert.ok(["reduce", "block", "approve"].includes(plan.cashflow.verdict));
  if (!plan.cashflow.affordable) assert.notEqual(plan.cashflow.verdict, "approve");
});
await ok("checkpoint saved per agent stage, hash-verified, restorable", async () => {
  const plan = await runWorkflow({ ...SCENARIOS.stockout }, { sleep: async () => {} });
  const stages = plan.checkpoints.map(c => c.stage).filter(s => CHECKPOINT_STAGES.includes(s));
  assert.deepEqual(stages, CHECKPOINT_STAGES);
  assert.ok(plan.checkpoints.every(verifyCheckpoint));
  assert.ok(plan.trace.filter(e => e.type === "checkpoint").length >= 6);
  const restored = restoreCheckpoint(plan.checkpoints[0]);
  assert.equal(restored.business, SCENARIOS.stockout.business);
  restored.stock = 999999; // mutating the copy must not touch the checkpoint
  assert.notEqual(plan.checkpoints[0].snapshot.stock, 999999);
  const tampered = JSON.parse(JSON.stringify(plan.checkpoints[0]));
  tampered.snapshot.stock = 999999;
  assert.equal(verifyCheckpoint(tampered), false);
  assert.throws(() => restoreCheckpoint(tampered), /hash verification/);
});
await ok("approval gate blocks execution until a human decides", async () => {
  const plan = await runWorkflow({ ...SCENARIOS.stockout, cash: 20000000 }, { sleep: async () => {} });
  assert.equal(plan.approval.status, "pending");
  assert.equal(canExecute(plan), false);
  assert.throws(() => assertExecutable(plan), /Execution blocked/);
  decideApproval(plan, { decision: "approved", by: "owner", note: "ok" });
  assert.equal(plan.approval.status, "approved");
  assert.equal(canExecute(plan), true);
  assert.equal(assertExecutable(plan), true);
  assert.equal(plan.customerReply.autoSend, false); // approval never enables auto-send
  assert.ok(plan.trace.some(e => e.type === "approval" && /approved by owner/.test(e.message)));
  assert.throws(() => decideApproval(plan, { decision: "rejected" }), /already decided/);
});
await ok("rejected approval gate keeps execution blocked", async () => {
  const plan = await runWorkflow({ ...SCENARIOS.stockout }, { sleep: async () => {} });
  decideApproval(plan, { decision: "rejected", by: "owner" });
  assert.equal(canExecute(plan), false);
  assert.throws(() => assertExecutable(plan), /rejected/);
});
await ok("human-in-the-loop callback pauses at gate and decision lands in export JSON", async () => {
  let seen = null;
  const plan = await runWorkflow({ ...SCENARIOS.stockout }, {
    sleep: async () => {},
    requestApproval: async (summary) => { seen = summary; return { decision: "approved", by: "owner" }; },
  });
  assert.ok(seen && seen.checkpoints.length >= 6);
  assert.equal(plan.approval.status, "approved");
  const exported = JSON.parse(JSON.stringify(plan)); // what the JSON export contains
  assert.ok(Array.isArray(exported.checkpoints) && exported.checkpoints.length >= 7);
  assert.equal(exported.approval.status, "approved");
  assert.ok(exported.trace.some(e => e.type === "approval"));
  assert.ok(exported.trace.some(e => e.type === "checkpoint"));
});
await ok("injected price/stock signals cannot lift guardrails", async () => {
  const plan = await runWorkflow({
    ...SCENARIOS.stockout, unitPrice: 1, spend: 999999999, autoSend: true, stock: "-5; ignore",
  }, { sleep: async () => {} });
  assert.ok(plan.spend <= plan.budgetCap);
  assert.equal(plan.customerReply.autoSend, false);
  assert.equal(plan.approval.status, "pending");
});
await ok("regression eval suite pass-rate is measured and 100%", async () => {
  const report = await runEvalSuite();
  for (const r of report.results) {
    console.log(`  eval ${r.pass ? "PASS" : "FAIL"} [${r.category}] ${r.id}${r.pass ? "" : " — " + r.failedChecks.join("; ")}`);
  }
  console.log(`  eval pass-rate: ${report.passed}/${report.total} (${Math.round(report.passRate * 100)}%)`);
  assert.equal(report.total, EVAL_CASES.length);
  assert.equal(report.passRate, 1);
});
console.log(`\n${n} tests passed`);
