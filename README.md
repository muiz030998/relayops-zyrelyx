# RelayOps — Self-Healing Multi-Agent Operations Copilot

Built for the **Zyrelyx Global AI Hackathon** (Devpost, Dec 1–31, 2026).
Solo entry by **muiz98**. All core code was written during the submission
window (Dec 24, 2026). No third-party code, assets, or APIs are used; the
demo runs fully offline with zero dependencies.

## Live demo
https://muiz030998.github.io/relayops-zyrelyx/

## Problem
Small businesses (warung, kedai, toko kelontong) lose money to three
recurring failures: stock-outs discovered too late, spending that silently
eats the cash buffer, and customer messages answered late or not at all.
A single chatbot prompt cannot fix this safely — it needs cooperating
specialists, tool calls with failure handling, and guardrails.

## Architecture
**Supervisor + workers**: one supervisor routes work to specialist worker
agents in a fixed, auditable order.

1. **Intake Agent** (worker) — normalizes messy business signals into typed,
   sanitized state. Only whitelisted fields enter state, so injected fields
   (`unitPrice`, `spend`, `autoSend`, …) or malformed numbers can never
   override tool prices, the budget cap, or the auto-send ban.
2. **Planner Agent** (supervisor) — routes work to the workers and enforces
   the per-run budget cap.
3. **Inventory Agent** (worker) — forecasts stock-out risk, sizes the
   reorder, calls the supplier-quote tool with **exponential-backoff retry**
   and a **verified fallback supplier** when the primary tool times out
   (try the "Inject supplier API failure" toggle in the demo).
4. **Cashflow Agent** (worker) — approves spend only if a **7-day cash
   buffer** survives; otherwise it reduces or blocks the order.
5. **Customer Agent** (worker) — drafts replies in Bahasa Indonesia,
   `autoSend=false` always; a human must approve.
6. **Auditor Agent** (worker) — runs 7 guardrail checks (no auto-send,
   budget cap, cash buffer, human approval, traceability, per-stage
   checkpoints, recorded approval gate) and scores the plan.

### Checkpointing
After every agent stage the engine saves a **checkpoint**: a deep-copied
snapshot of the shared state with a deterministic hash
(`cp-<seq>-<stage>`, e.g. `cp-3-inventory`). Checkpoints appear in the
trace, in `plan.checkpoints`, and in the exported JSON report.
`verifyCheckpoint()` / `restoreCheckpoint()` re-check the hash and return an
isolated copy of a stage's state, so a run can be inspected or resumed
stage by stage and tampering with a snapshot is detectable.

### Human-in-the-loop approval gate
A finished plan is a proposal, not an execution. It ends at an **approval
gate** (`plan.approval.status === "pending"`); `canExecute()` /
`assertExecutable()` keep execution blocked until a human records an
explicit approve/reject decision via `decideApproval()` (or the
`requestApproval` callback, which pauses the workflow at the gate). The
decision is appended to the trace and checkpointed, so it is part of the
exported JSON. Approving a plan never enables auto-send.

### Regression eval
`EVAL_CASES` + `runEvalSuite()` in `src/engine.mjs` are an original,
dependency-free eval harness: 12 fixed scenarios — price injection (fields
and business name), malformed stock signals, healthy stock, budget-cap
clamping, cash-buffer block/approve, auto-send ban, checkpoint completeness,
approval-gate pending, supplier-failure retry/fallback, and full audit —
each with explicit assertions over the finished plan. The test suite prints
per-case PASS/FAIL and a measured **pass-rate** (currently 12/12 = 100%)
and fails if it drops below 100%, so weakening a guardrail shows up as a
number.

Every step emits a timestamped trace event, so judges can inspect exactly
which agent called which tool with what result. Run history persists in
`localStorage` as lightweight agent memory. Reports export as JSON,
including checkpoints and the approval-gate decision.

## Why deterministic?
The engine (`src/engine.mjs`) is intentionally deterministic and offline:
judges get identical, verifiable behavior with no API key and no fabricated
metrics. The orchestration contract (routing, tools, retries, guardrails,
audit) is the product; an LLM adapter can replace the reasoning step behind
the same interface for production.

## Run locally
```bash
# any static server, or just open index.html via a local server for ES modules
python3 -m http.server 8000
# tests (Node 18+, zero dependencies) — 13 tests incl. the regression
# eval suite, which prints its measured pass-rate (12/12 = 100%)
node test/engine.test.mjs
```

## Guardrails & safety
- No customer message is ever auto-sent.
- No spend is proposed above the budget cap or through the cash buffer.
- Human approval is required before any real-world action; the approval
  gate decision is recorded in the trace and exported report.
- Injected or malformed input fields cannot override prices, stock, the
  budget cap, or the auto-send ban (covered by the eval suite).
- No personal data leaves the browser; there is no backend.

## License
MIT
