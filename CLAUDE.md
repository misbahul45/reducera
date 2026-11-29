# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`AGENTS.md` at the repo root is the authoritative rulebook (Docker/compose/Dockerfile rules, **API architecture rules** including decision authority, URL standard, request contract, DTO integrity, authorization, state machines, money/credits, concurrency, idempotency, database, internal contract with `ai-api`, tests; service ownership; forbidden actions; git policy; verification checklist). Read it before infra, cross-service, or API/business-rule changes. The points below are the ones that most often affect day-to-day work.

## Repository shape

Monorepo with a single root `.git` and a single root `.env` (never create `.env` files in service dirs; only `.env.example` is committed).

| Dir | Service | Stack | Port |
|---|---|---|---|
| `services/api/` | `api` | NestJS 11 + Prisma 7 (PostgreSQL with pgvector), QStash jobs, SSE over Redis pub/sub, Zod | 3002 |
| `services/ai-api/` | `ai-api` | FastAPI, LangChain/LangGraph, LlamaIndex, QStash tasks | 3003 |
| `apps/web/` | `web` | Nuxt 4, Nuxt UI, Pinia, TanStack Query | 3000 |
| `infra/nginx/`, `infra/postgres/` | infra config | | 80/443 |

The compose stack also has `sandbox-db`, a second PostgreSQL (no host port, data in `tmpfs`) that only runs SQL written by learners in the sandbox; `api` reaches it with `SANDBOX_DATABASE_URL` as the restricted role `sandbox_runner`, and it holds no application data. The sandbox hub (`/sandbox`) sends a course to accounting journals, the SQL playground or the UTBK tryout generator (ADR-025).

There is no admin app in this repo, but `ADMIN_URL` is still a required env var (compose passes it and `services/ai-api/main.py` puts it in the CORS origins).

Nginx routes `/` → web, `/api/` → api, `/ai/` → ai-api. API is served under `/api/v1` (Swagger at `/api/v1/docs`); FastAPI routes are mounted under `/ai` (`v1Router` in `services/ai-api/v1/router.py`).

## Commands

**Docker only.** Every command of this repository runs in a container; the host needs only Docker, `git` and `curl`. Never run `pnpm`, `npm`, `npx`, `node`, `python`, `uv`, `tsx`, `prisma`, `jest`, `vitest` or `pytest` on the host, and never `pnpm add` or `pnpm install` on the host (a different pnpm rewrites the lockfile). The full table and the reasons are in `AGENTS.md` ("Docker-Only Workflow"). Set `POSTGRES_PORT` and `WEB_PORT` in the shell when the default ports are taken.

Full stack (from repo root):

```bash
docker compose up -d --build            # dev stack
docker compose config                   # validate compose (also run with -f docker-compose.prod.yml)
docker compose ps
docker compose logs -f api
docker compose build api && docker compose up -d --no-deps api   # rebuild and restart one service
docker compose -f docker-compose.prod.yml --profile migrate run --rm api-migrate   # prod prisma migrate deploy
```

Tool containers (`--profile tools`, one-shot, source mounted from the host, dependencies in named volumes; `api-tools` also sees the whole repository read-only at `/repo` because some specs read the compose files and the AI taxonomy). Prefix every line with `docker compose --profile tools run --rm`:

```bash
api-tools pnpm exec tsc --noEmit
api-tools pnpm jest                                  # rootDir=src, *.spec.ts
api-tools pnpm jest --runInBand src/v1/learner-model
api-tools pnpm jest -t "test name"
api-tools pnpm prisma generate
api-tools pnpm prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
api-tools pnpm prisma migrate deploy
api-tools pnpm seed:theme                            # also seed:golden-graph, seed:topic, seed:concepts, seed:user
web-tools pnpm install --frozen-lockfile             # after a lockfile change
web-tools pnpm test                                  # vitest run
web-tools pnpm vitest run app/lib/__tests__/studio.test.ts
web-tools pnpm build                                 # then: docker compose build web && docker compose up -d --no-deps web
ai-tools pytest -q
ai-tools pytest config/__tests__/test_rate_limit.py::test_name
repo-tools bash scripts/check-ownership-rules.sh
repo-tools bash infra/scripts/check-theme-sync.sh
repo-tools python scripts/check-compose-env.py
```

Build the tool images once with `docker compose --profile tools build api-tools web-tools ai-tools`. A temporary script goes under `services/api/prisma/tmp-*.ts`, runs with `api-tools pnpm exec tsx prisma/tmp-name.ts`, and is deleted afterwards. There is no ESLint configuration in `services/api` and no lint script in `apps/web`.

CI (`.github/workflows/ci.yml`) runs only two jobs: `bash scripts/check-ownership-rules.sh` (the `AGENTS.md` detection greps) and the `api` suite (`prisma migrate deploy` against a Postgres 15 service, then `pnpm jest --silent`). `ai-api` and `web` tests are not in CI, so run them through the tool containers. Run the ownership script after any cross-service change. `infra/scripts/check-theme-sync.sh` fails when `services/api/prisma/seed-data/reducera-ocean.theme.json` and `apps/web/app/theme/reducera-ocean.theme.json` differ; the two copies must stay byte-identical.

Pytest `testpaths` are `tests`, `__tests__`, `config/__tests__`, `utils/tools/__tests__`, and `v1` (tests colocated with features). `python_files` is `test_*.py` and `*_test.py`, with `pythonpath = ["."]` and `--import-mode=importlib`, because most packages have no `__init__.py` (duplicate basenames such as `service.py` collide under the default import mode). Every public `ai-api` route that spends LLM budget must authenticate the caller (`config/user_auth.py::authenticated_user`) and bind `userId` to it; `@rate_limit` raises at import time if the endpoint has no `request: Request` parameter.

`apps/web/`: tests are `vitest run` (node environment, picks up `app/**/*.test.ts` and `app/**/__tests__/**`); `web-tools` mounts the whole repository because some tests read files of `services/api`. `pnpm build:assets` (`scripts/build-brand-assets.mjs`) also runs in `web-tools`. There is no host dev server: change the code, rebuild the `web` image and restart it.

Web is SSR (`ssr: true`): content and theme must be in the first HTML, no `Math.random()`/`Date.now()`/`window` during render, server calls use `API_URL_INTERNAL` not the public URL, and no `swr`/`isr`/`prerender` on pages that render user state. Full list in `AGENTS.md` ("Web Rendering Rules").

## Architecture: strict service ownership

This is the rule most likely to be broken by a well-meaning change:

- `api` is the **only** service that touches PostgreSQL/Prisma, and the only place auth/ownership checks live. It must not call LLM providers or embedding endpoints. It also owns the pgvector `VectorChunk` table; `ai-api` reads and writes vectors only through the signed `/internal/vectors/*` routes.
- `ai-api` owns the LLM clients, the embedding calls and Tavily. It must not receive `DATABASE_URL` or use Prisma/SQLAlchemy, and it has no vector store of its own. When it needs DB data it calls `api` over HTTP. `AGENTS.md` says to forward the user's bearer token; the target is signed service identity (proposed in `docs/decisions/ADR-007-ai-api-service-boundary.md`, `AGENTS.md` not yet amended). Today the resource flow uses signed `/internal` routes and the other calls still forward the token to user-facing, ownership-checked endpoints.
- When `api` needs AI (embedding, generation, RAG), it calls `ai-api` over HTTP.
- Missing capability on the owner service → add an endpoint there; never bypass. Migration order for existing violations is in `AGENTS.md` ("Migration of existing violations").

No boundary violation is open. `api` has no LLM or embedding code, dependency or credential; the former Gemini call in `common/lib/embeding.ts` had no callers and was deleted. The grep patterns in `AGENTS.md` ("Detection") define violations; run them after cross-service changes.

AI providers (only `ai-api` gets these): the LLM is one OpenAI-compatible gateway (`OPENAI_API_KEY`, `OPENAI_BASE_URL`; the root `.env` sets the endpoint, currently Mistral) with two modes built in `services/ai-api/config/providers.py`: flash (`OPENAI_MODEL_FLASH`, `OPENAI_MAX_TOKENS`, `pipeline.llm`) and thinking (`OPENAI_MODEL_THINKING`, `OPENAI_THINKING_MAX_TOKENS`, `pipeline.llm_thinking`); embeddings come from `EMBEDDING_PROVIDER`: `mistral` (the default: `mistral-embed`, 1024 dimensions, `MISTRAL_API_KEY`, falling back to `OPENAI_API_KEY` only when `OPENAI_BASE_URL` points to `api.mistral.ai`) or `huggingface` (`HF_TOKEN`, `HF_EMBEDDING_MODEL`, `HF_EMBEDDING_URL`), both with `EMBEDDING_DIM` (must equal the `vector(1024)` column). The local CPU provider and its `./models` weights are gone ([ADR-031](docs/decisions/ADR-031-vercel-neon-upstash-deployment.md)); the `models/` folder can be deleted. Changing the embedding model or dimension needs a re-embed of every document (and a migration when the dimension changes). Google Gemini credentials are gone (a `gemini/...` model id served by the gateway is allowed). A developer's personal `HF_TOKEN` stays in the git-ignored root `.env` only.

Redis serves two roles: app cache and the pub/sub bus that carries SSE events between instances (`services/api/src/v1/sse/sse-bus.service.ts`); `REDIS_URL` (`rediss://` for Upstash) overrides `REDIS_HOST`/`REDIS_PORT`. It is not a job broker.

### Background work: QStash in prod, inline in compose

There is no worker service. `main.py` does not spawn processes (`services/ai-api/__tests__/test_main_no_subprocess_spawn.py` fails if `Popen` returns) and the `ai-api` image only runs uvicorn.

- `ai-api`: the tasks in `v1/*/workers.py` use `@task(...)` from `config/task_queue.py`, and the routers enqueue them with `.delay()`. `TASK_BACKEND=inline` (compose) runs them in a thread pool with retries; `TASK_BACKEND=qstash` publishes them to Upstash QStash, which calls back `POST /ai/v1/tasks/:name` (`v1/tasks/router.py`) with a signed request: 401 for a bad or replayed signature, 489 plus `Upstash-NonRetryable-Error` for a task that must not be retried, 500 for a failure QStash should retry. Chat tasks go through the named queue `chat` (`QSTASH_CHAT_PARALLELISM`; the free QStash plan allows 2), so a reply never waits behind the material of a whole learning path.
- `api`: jobs register in `services/api/src/v1/jobs/` (`job-names.ts`, handlers next to their feature) and run through `JobsService.enqueue`. `JOBS_BACKEND=inline` runs them in process; `qstash` publishes to `POST /api/v1/internal/jobs/:name`, guarded by `QStashOnly()`. `API_PUBLIC_URL` and `AI_API_PUBLIC_URL` must be the public origins QStash calls, because the signature covers the URL. Cron schedules (`CRON_TZ=Asia/Jakarta`, ids prefixed `reducera-`) are created with `pnpm exec tsx src/v1/jobs/sync-job-schedules.ts` (`QSTASH_TOKEN`, `QSTASH_URL`, `API_PUBLIC_URL`).
- When a request that needs the AI never completes in compose, read `docker compose logs ai-api api`; there is no worker to check. After a change in `services/ai-api`, rebuild and recreate `ai-api` only.

### Vercel deployment

Three Vercel projects (`reducera-api`, `reducera-ai`, `reducera-web`, region `sin1`) deploy with the Vercel CLI from `services/api`, `services/ai-api` and `apps/web`; Postgres is Neon (project `reducera`, plus `reducera-sandbox` for learner SQL) and Redis plus QStash are Upstash. Details and limits are in [ADR-031](docs/decisions/ADR-031-vercel-neon-upstash-deployment.md). Points that bite:

- `api` is not deployed from `src/main.ts`. `pnpm run build` compiles to `dist` (`tsc-alias` rewrites the `@/` imports), `pnpm run bundle:vercel` bundles `dist/serverless.js` with esbuild into `api/handler.js` (ESM-only dependencies such as `@arcjet/nest` cannot be `require`d by the Vercel runtime), and `api/index.js` is a stub that requires it. `src/main.ts` (compose, `node dist/main.js`) and `src/serverless.ts` (Vercel) both use `createApp()` from `src/bootstrap.ts`.
- `api` reads `prisma/seed-data/**` at run time, so `vercel.json` lists it in `includeFiles`.
- `web` rewrites `/api/*` and `/ai/*` to the other two projects (`apps/web/vercel.json`), so cookies stay on one origin. SSE through the rewrite ends at the function limit and `EventSource` reconnects; the chat also polls while a reply is pending.
- Environment variables are set per Vercel project with `vercel env add NAME production` (use `--sensitive` for secrets); `DATABASE_URL` is the pooled Neon URL, migrations use the direct URL.

`AGENTS.md` refers to `docker-compose.build.yml` for production builds; that file does not exist in the repo.

### API layout (`services/api/src`)

`app.module.ts` → `v1/v1.module.ts` aggregates feature modules under `v1/`: learning side (auth, chat, curriculum, learning, learner-model, misconception, quiz, gamify, sse, queue, optimization, teacher) and money/tenancy side (tenants, orders, payments, commerce, entitlements, ledger, payouts, refunds, marketplace, classes, articles, simulator, internal). Cross-cutting code is in `common/` (response interceptor, exception filters, idempotency, logging). Path alias `@/*` → `src/*` (resolved by `tsc-alias` at build). Responses are wrapped globally by `ResponseInterceptor`; validation is Zod-based. Prisma schema/migrations: `services/api/prisma/`.

### Access control (`services/api`)

- **Every route must declare an access decision** or `src/common/authz/__tests__/route-access.spec.ts` fails: `@Public()`, `@Roles(...)`, `@RequireOwnership(resource)` / `@RequireParentOwnership(resource, field, 'body'|'query')`, `@ScopeToUser()`, `@TenantScoped({ roles })`, `@InternalOnly()`, or `@AuthenticatedOnly()` (only when the service enforces the rows). New owned resource types go in `v1/common/guards/ownership.registry.ts`. Guard order is global: JWT → Roles → Ownership; `docs/architecture/AUTHORIZATION_MATRIX.md` lists every route.
- **Sensitive state changes are intent endpoints** (`approve-payment`, `POST /users/:id/role`, `/teacher/applications/:id/approve`), never `PATCH status`. They run in one transaction with a row lock, follow a state table (`orders/order-state.ts`), are idempotent, and write an `AuditService` entry.
- **Tenant context** comes from `@TenantScoped()` (`common/tenancy`). `x-tenant-id` only selects among the caller's own memberships; tenant-owned queries must filter with `tenantWhere(context)`.
- **Service-to-service** calls use signed headers (`common/authz/internal-signature.ts`, Python twin `services/ai-api/config/service_auth.py`, shared test vectors). Routes live under `/internal` with `@InternalOnly()`. The API must keep Nest's `rawBody` parser: do not add `app.use(json())` in `main.ts`, it hides the raw body and every signed POST fails.
- **Zod 4 keeps `.default()` inside `.partial()`**. Build update DTOs with `partialWithoutDefaults` (`common/lib/zod-partial.ts`); `update-dto-defaults.spec.ts` enforces it.
- Money is `Decimal`. Database rules (checks, partial unique indexes, append-only triggers) live in the hand-written tails of `prisma/migrations/*_domain_foundation` and `*_payment_domain`; Prisma does not know about them.

### Payments (`services/api/src/v1/payments`, `orders`, `commerce`)

- Manual payment is the V1 adapter; the provider abstraction is the architecture (`docs/architecture/PAYMENT_ARCHITECTURE.md`, ADR-008). Do not put provider logic (proofs, bank accounts, gateway payloads) in `orders/`, `commerce/` or `entitlements/`, and do not import `payments/providers/*` from them.
- Order → `PaymentService` → provider adapter. Approval, gateway settlement or any other verification ends in `PaymentService.markVerified`, which publishes `PaymentVerified`; `CommerceFulfillmentService` reacts (order paid, entitlement, creator earning, ledger, order fulfilled). Never grant access or write earnings from a controller.
- Events go through `DomainEventBus.publish(event, tx)` inside the caller's transaction and are persisted in `DomainEvent`; a consumer error rolls the whole transaction back. Every event needs a stable `dedupeKey`.
- Lock order is Order, then PaymentIntent (`PaymentService.lockIntent`). Keep it, or approve/cancel/expiry can deadlock.
- A new gateway is a `PaymentProviderAdapter` registered in `PaymentsModule`, selected by `PAYMENT_PROVIDER`; only `providers/manual` exists. `POST /webhooks/payments/:provider` returns `501` until one exists.
- Refunds, wallets and payouts are now in code (`refunds/`, `payouts/`, `ledger/wallet.service.ts`, `commerce/wallet`, `commerce/withdrawals`, `commerce/commerce-refund.service.ts`, state tables `refunds/refund-state.ts` and `payouts/payout-state.ts`, migration `*_payout_refund_guards`). `PAYMENT_ARCHITECTURE.md` and `PHASE_3_REPORT.md` (2026-09-30) still call them "next phase"; trust the code and the `refunds`/`payouts`/`ledger-wallet` integration specs over those docs.
- Payment settings: `PAYMENT_PROVIDER`, `PAYMENT_INTENT_TTL_MINUTES`, `PLATFORM_FEE_PERCENT`, `MANUAL_PAYMENT_MAX_SUBMISSIONS`, `MANUAL_PAYMENT_ACCOUNTS` (JSON). Without accounts, paid orders answer `503`.
- The `*.int.spec.ts` files in `src/v1/__tests__/` (`payment-flow`, `payouts`, `refunds`, `ledger-wallet`, `financial-hardening`, ...) commit rows to `TEST_DATABASE_URL` and append-only tables cannot be cleaned: use a disposable database.

### Database and tests

- Never run `prisma format` (it rewrites the whole schema). `prisma migrate dev` is interactive; in scripts use `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` and write the migration folder by hand. Expect `migrate diff` to be empty after `migrate deploy`.
- The dev database has no migration history; baseline it with `prisma migrate resolve --applied` for the five pre-Phase-1 migrations before `migrate deploy` (steps in `docs/architecture/PHASE_1_REPORT.md`).
- HTTP tests use `src/test-utils/http-harness.ts` (real Roles/Ownership guards and exception filters, fake login via `x-test-user`). Database tests need a scratch database, never the dev one: set `TEST_DATABASE_URL` (schema at head) and `TEST_LEGACY_DATABASE_URL` (legacy data for the entitlement backfill); without them those suites skip.
- Python tests run in `ai-tools` (the `deps` stage of the `ai-api` image has the runtime and dev dependencies); the whole suite passes there.
- `INTERNAL_AI_API_SECRET` must be set in the root `.env` for `api` and `ai-api`; `INTERNAL_API_SECRET` for both as well.

### AI layout (`services/ai-api`)

Feature packages under `v1/` (`learning`, `resources`, `users_steps`), each with `router.py`, `dto.py`, `service.py`, `workers.py`, and pipeline modules (LangGraph/LangChain). `config/` holds env loading (`ENVS`), the task queue, embedding pipeline, the api-backed vector store, rate limiting, URL allowlist, prompt segmentation. `utils/tools/` holds agent tools (web search, memory).

## Docs

`docs/README.md` explains the Business Flow → Data Flow → System Flow triplet structure (`BF-XXX`/`DF-XXX`/`SF-XXX`); `docs/progress-tracker.md` is the task list. The audit/plans/operations docs live in `docs/audit/`, `docs/plans/`, `docs/operations/` (renamed from `docs/01-audit` etc.); `docs/progress-tracker.md` still links to the old `01-audit`/`03-plans`/`04-operations` paths, `docs/README.md` does not. `docs/STYLE-GUIDE.md` governs doc format.

`docs/architecture/CURRENT_STATE.md` is a pre-Phase-1 snapshot (its own banner says so), and the Phase 1 and Phase 3 reports predate the payout/refund/ledger/simulator work; check the code before quoting them. `docs/superpowers/{specs,plans}/` hold dated design specs and implementation plans. `docs/repomix-output.xml` is a generated 540 KB dump: do not read it.

## Conventions that differ from defaults

- **No comments in code. Ever.** No comments in code, Dockerfiles, docker-compose, nginx.conf, or any other configuration file unless explicitly requested. No JSDoc, no docstrings, no inline `//` or `#` annotations. Self-document through structure and naming. Prefer a clearer function/variable name over a comment. If a piece of logic is non-obvious, restructure the file (split, rename) instead of adding a comment. The full rule and rationale is in `AGENTS.md` under "Code Rules".
- Never run `git add`, `git commit`, `git push`, rebase/merge/reset --hard, or amend. Only read git state; report changed and untracked files when done and let the owner stage/commit.
- Compose/Dockerfile rules (`restart: unless-stopped`, healthchecks on every service, `runner` final stage, non-root `reducera` user, no `latest` tags, prod exposes only nginx ports) are in `AGENTS.md`.
- Audit structure and callers with `codebase-memory-mcp` (`check_index_coverage`, `search_graph`, `trace_path`), then confirm negative claims with `grep`. Details in `AGENTS.md` ("Code audit").
- **Always use Docker** for everything: commands run in the `tools` profile containers, the app runs in the compose stack, and browser checks target that stack. Nothing runs on the host.
- Verify web changes in a real browser through the `playwright` MCP (viewports 375/768/1280, light and dark, reduced motion, zero console errors), not only a web build. Details in `AGENTS.md` ("Web verification"). Always pass `filename` as `.playwright-mcp/<name>.png` (git-ignored); a bare name lands in the repo root.
- Before claiming infra work complete: `docker compose config`, prod `config`, `docker compose ps` healthy, `curl http://localhost/nginx-health`, `curl http://localhost/api/v1/docs`.
