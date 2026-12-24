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
Six agents, one auditable workflow:

1. **Intake Agent** — normalizes messy business signals into typed state.
2. **Planner Agent** — routes work and enforces the per-run budget cap.
3. **Inventory Agent** — forecasts stock-out risk, sizes the reorder, calls
   the supplier-quote tool with **exponential-backoff retry** and a
   **verified fallback supplier** when the primary tool times out
   (try the "Inject supplier API failure" toggle in the demo).
4. **Cashflow Agent** — approves spend only if a **7-day cash buffer**
   survives; otherwise it reduces or blocks the order.
5. **Customer Agent** — drafts replies in Bahasa Indonesia, `autoSend=false`
   always; a human must approve.
6. **Auditor Agent** — runs 5 guardrail checks (no auto-send, budget cap,
   cash buffer, human approval, traceability) and scores the plan.

Every step emits a timestamped trace event, so judges can inspect exactly
which agent called which tool with what result. Run history persists in
`localStorage` as lightweight agent memory. Reports export as JSON.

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
# tests (Node 18+, zero dependencies)
node test/engine.test.mjs
```

## Guardrails & safety
- No customer message is ever auto-sent.
- No spend is proposed above the budget cap or through the cash buffer.
- Human approval is required before any real-world action.
- No personal data leaves the browser; there is no backend.

## License
MIT
