# AI FreshStock — Project Rules

## Project
AI FreshStock: inventory, weighing-station (QR labels) and cashier POS system for a fresh vegetable retailer, with ML demand forecasting, shelf-life-aware replenishment and simulated profit comparison.
Roles (exactly three): ADMIN, WEIGHER, CASHIER. There is NO Manager role.

## Stack
Backend: NestJS 12 (Express adapter), TypeScript, Prisma, PostgreSQL.
Frontend: Next.js, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Lucide.
ML service: Python, FastAPI, pandas, scikit-learn, LightGBM or XGBoost.
AI: OpenAI API, called ONLY from NestJS.

## Backend conventions
- Feature modules: src/modules/<feature>/. Shared guards/decorators/interceptors/filters: src/common/.
- Integrations: src/lib/<integration>/ (prisma, openai, ml-client).
- PrismaClient is created ONLY in PrismaService (src/lib/prisma). Inject it via constructor DI.
- Never instantiate injectable services manually (no `new XService()`).
- Controllers only route, validate (DTOs) and delegate. No business calculations in controllers.
- Configuration via validated environment variables (@nestjs/config + schema validation).
- Every route is deny-by-default: authentication + @Roles(...) + ownership checks in services.
- Money = Decimal/NUMERIC(12,2); quantities = NUMERIC(12,3). Never floating point for money.

## Frontend conventions
- Reusable components, typed API client layer, role-specific navigation, loading/error/empty states, accessible forms. No secrets in NEXT_PUBLIC_* variables. Frontend checks are NOT a security boundary.

## ML conventions
- Validated request/response schemas, separate training and inference code, authenticated internal calls, model version in every response, fixed seeds, chronological splits, no data leakage.

## Dataset rules (critical)
- A synthetic dataset ALREADY EXISTS. NEVER generate a replacement dataset. NEVER modify or overwrite source files.
- Derived data goes in a separate processed folder created by re-runnable scripts.
- Test fixtures are tiny, clearly named, and kept in tests/fixtures/.
- Do not fabricate missing fields. Document limitations and propose options instead.

## Security rules
- Never hardcode secrets; use .env (git-ignored) and .env.example with placeholders only.
- Never disable or weaken a security check to make a test pass.
- Never log passwords, tokens, API keys or payment data.
- QR labels contain an opaque id only; the server decides price, weight and status.
- Payments: never store card numbers/CVV. Simulated payment must be clearly labelled SIMULATED.
- AI output must never modify inventory or financial records.

## Working rules
1. Inspect the repository and read relevant files BEFORE changing anything. Do not recreate existing files.
2. Make focused changes for the current phase only. Preserve working functionality.
3. Do not add dependencies without justification. Check installed versions and docs before using APIs.
4. Run lint, type-check, tests and build where available. Report which commands ACTUALLY ran and whether they passed. Never claim a command passed if it was not run.
5. State honestly what is unimplemented or uncertain.
6. End each task with: summary, files changed, commands run + results, how to verify manually, known gaps.
