# ADR-031: Full deployment on Vercel with Neon and Upstash

- Status: deployed on 2026-11-29 (`reducera-web`, `reducera-api`, `reducera-ai`); supersedes ADR-030
- Date: 2026-11-29

## Context

The stack needed long-running processes that Vercel does not offer: a Qdrant server, two Celery workers, BullMQ workers inside `api`, in-process RxJS subjects for SSE and a local CPU embedding model of 2.27 GB. The owner asked for a full deployment on Vercel with Neon (Postgres), Upstash (Redis and QStash) and the Vercel CLI, Mistral for embeddings and the vectors in pgvector.

## Decision

1. **Vectors**: the `VectorChunk` table of the `api` database (`vector(1024)`, HNSW cosine, a partial index so `prisma migrate diff` stays empty). `api` owns it, so the ownership rules of `AGENTS.md` do not change: `ai-api` embeds with Mistral and reads or writes through the signed `/internal/vectors/{upsert,search,prune}` routes. Retrieval filters are a whitelisted AST translated to parameterised SQL.
2. **Embeddings**: `EMBEDDING_PROVIDER=mistral` (`mistral-embed`, 1024 dimensions). The local provider, `torch`, `transformers` and the `./models` weights are removed; Whisper becomes the optional extra `transcription`.
3. **Jobs**: Upstash QStash replaces Celery and BullMQ. Each job or task is a signed HTTP callback (`/api/v1/internal/jobs/:name`, `/ai/v1/tasks/:name`); the `inline` backend runs the same handlers in process for the compose stack. Long user-step generation fans out to one job per lesson step to stay inside the function limit. Cron jobs are QStash schedules (`reducera-*`, `Asia/Jakarta`).
4. **SSE**: events go through a Redis pub/sub bus (`sse-bus.service.ts`), so any instance can serve any stream. The web chat also polls while a reply is pending.
5. **Chat replies stream**: the reply is generated with `model.stream`, and `ReplyStreamer` writes the growing text, the validated citations so far and `stage=WRITING` to `api` every 0.4 s through the existing PATCH and SSE path. Progress is the structured `ChatMessage.stage`, not free text.
6. **Hosting**: three Vercel projects in `sin1`, next to Neon `ap-southeast-1`. `web` rewrites `/api/*` and `/ai/*` to the other two projects so the browser keeps one origin (`*.vercel.app` is a public suffix, so cookies cannot be shared across projects). `api` is bundled with esbuild from the `tsc-alias` output because the Vercel runtime cannot `require` ESM-only packages and does not resolve `@/` imports. Python 3.12 for `ai-api`.
7. **Data**: Neon projects `reducera` (pooled URL for the runtime, direct URL for migrations) and `reducera-sandbox` (role `sandbox_runner` for learner SQL). Neon does not allow `temp_file_limit`, so that role setting is not applied there.

## Consequences

- Free-plan limits apply: Upstash Redis allows one free database per account, QStash allows 1000 messages a day, 10 schedules, 10 queues and parallelism 2 (`QSTASH_CHAT_PARALLELISM=2`).
- A QStash callback must match the public URL exactly, so `API_PUBLIC_URL` and `AI_API_PUBLIC_URL` are required in production and the endpoints answer 503 or 401 without them.
- A request is bounded by the function duration (300 s). Benchmarks and other long jobs need to be split or run elsewhere.
- Whisper is not available as a fallback on Vercel. The Python bundle is close to the 500 MB limit (`site-packages` about 390 MB), so new heavy dependencies need a size check.
- SSE through a rewrite ends at the function limit and relies on `EventSource` reconnecting plus the polling fallback.
- The deployment has no worker to restart: when a request never completes, read the function logs (`vercel logs`) and the QStash events.

## Found in production on 2026-11-29

- QStash refuses a deduplication id that contains `:`. The inline backend does not check it, so the fan-out of a learning path failed with HTTP 500 only on Vercel. `JobsService` now rewrites the colons (`qstashDeduplicationId`).
- The first message of a newly created QStash queue was delivered about three minutes late; later messages were delivered within a second. The `chat` queue already exists, so a new account does not wait; recreate it (or send one throw-away message) after deleting a queue.
- `NUXT_PUBLIC_API_URL` and `NUXT_PUBLIC_AI_URL` are origins without `/api/v1` or `/ai/v1`; the client adds the prefix itself. With the suffix every browser call went to `/api/v1/api/v1/...` and answered 404.
- `EventSource` does not reconnect after an HTTP error, and a function ends its stream at the duration limit. `keepStream` (`apps/web/app/lib/event-stream.ts`) refreshes the session and reconnects with a growing delay.
- Chat content must never wait for a Vue `Transition`: its enter and leave steps wait for `requestAnimationFrame`, which a hidden tab does not run, so the answer stayed behind the loading state. The chat uses CSS keyframes that do not hold the DOM.
- Sources derived from a material chunk showed raw Markdown (`**`, `- `, `---`). `plain_text` (ai-api) cleans new citations and `plainText` (web) cleans stored ones.

## Verified on 2026-11-29

- `https://reducera-web.vercel.app`: pages answer 200, `/api/v1/*` and `/ai/v1/*` reach the other projects, a seeded account logs in and the `access_token` and `refresh_token` cookies (`HttpOnly`, `Secure`) work through the rewrite.
- A QStash message to `analytics.snapshot` was delivered with 200; a message to an unknown `ai-api` task came back 489, which proves the signature check passes and the task is refused as designed.
- Streaming against the real Mistral gateway: 108 chunks in 1.6 s became four writes 0.4 s apart with citation indexes `[1]` and then `[1, 2]`.

- In a browser on the deployed site: login, enrolling in a course, the learning-style form, the introduction with citations, the quiz, a 20-step path, and a chat reply with citations from the course and from the web. The message list the browser polls showed `RETRIEVING`, `SEARCHING_WEB`, `RECALLING`, `COMPOSING` and `WRITING` (3 and then 181 characters) before `COMPLETED`.

## Not verified

- The chat loading and citation interface in a browser at 375 and 768 px and in dark mode with reduced motion.
