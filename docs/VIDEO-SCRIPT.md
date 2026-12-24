# RelayOps demo video script (target 2:30, screen recording + voiceover)

Upload publik butuh persetujuan terpisah pemilik proyek sebelum diunggah (YouTube/Vimeo unlisted atau public sesuai syarat Devpost saat submit).

- 0:00–0:20 Hook: "A warung loses money three ways: stock-outs found too late, spending that eats the cash buffer, and customer chats answered late. RelayOps fixes all three with six cooperating agents — not one chatbot prompt."
- 0:20–0:40 Show live demo + six agent cards. Pick scenario "Stock-out risk".
- 0:40–1:20 Run workflow with "Inject supplier API failure" ON. Narrate trace: Intake → Planner budget cap → Inventory forecast critical → supplier tool timeout → retry with backoff → fallback supplier quote → Cashflow buffer check.
- 1:20–1:50 Show audited plan: KPIs, recommended action, customer draft (not sent), 5 guardrail checks, human approval gate.
- 1:50–2:10 Switch to "Cashflow crunch" scenario, run again: show spend reduced/blocked to protect 7-day buffer.
- 2:10–2:30 Architecture + honesty close: deterministic offline engine, same code as test suite (7 tests), LLM adapter seam, export JSON report. "RelayOps: agents that act, guardrails that hold, humans who approve."
