# Gen-playbook-AWS

A serverless GenAI playbook powered by AWS Amplify Gen 2.

**Live:**  (Amplify Hosting, branch `main`)

Log the prompts, use cases and experiments that worked. Each entry becomes a comic-style
"panel" with tags, status, a quality eval, a server-sealed provenance hash, and live sync
across tabs.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite 8 (`src/`) |
| Hosting / CI | AWS Amplify Hosting (`amplify.yml`, Node 24.20.0) |
| Auth | Amazon Cognito email auth via Amplify UI `<Authenticator>` |
| API / Data | Amplify Gen 2 Data → AppSync (GraphQL) → DynamoDB, model `PlaybookEntry` (owner-only) |
| Realtime | AppSync subscriptions (`observeQuery`) |
| AI Assist | Lambda `enrich-entry` → OpenRouter free-tier models (key in SSM secret `OPENROUTER_API_KEY`) |
| Provenance | Lambda `seal-entry`, HMAC-SHA256 sealed server-side (secret `PROVENANCE_SECRET`) |

```
Browser (React SPA)
  ├─ Authenticator ──────────► Cognito User Pool
  ├─ PlaybookEntry CRUD ─────► AppSync ──► DynamoDB (per-user owner isolation)
  │     └─ observeQuery() ───► live updates
  ├─ enrichEntry(query) ─────► Lambda ──► OpenRouter (free models, fallback chain)
  └─ sealEntry(query) ───────► Lambda ──► HMAC-SHA256 provenance chain
```

---

## Tabs

- **Playbook** — create/edit entries. "AI: Enrich + Prompt Review + Eval" fills output
  description, tags, model version and status, shows an improved prompt, and returns a
  6-dimension quality rubric. Each panel has **Verify** to recompute its provenance hash.
- **Evals** — quality dashboard: average score, trend (improving / steady / declining),
  score-over-time chart, dimension averages, distribution by grade, average by tool, and
  a per-entry **Deep AI scan** button.
- **AGI-ta** — sticky-note field guide:
  - AgentGita loop (`/grill-with-docs` → `/handoff` + prototype → `/to-spec` → `/to-tickets`
    → Sandcastle AFK agents → `/code-review` → `/retro`)
  - AI Engineer Mindset (aihero.dev)
  - Software Factories for Real Engineers (aihero.dev cohort)
  - Forward Deployed Engineer playbook

---

## Evals

Two scoring sources, combined by design so the free AI quota isn't burned on every save:

1. **Heuristic (automatic, free)** — runs on every save in `src/lib/evals.js`:
   clarity, specificity, context, model understanding, output effectiveness, readiness.
2. **AI rubric (on demand)** — the same `enrichEntry` Lambda returns integer 0–100 scores
   for those six dimensions plus grade, summary, strengths, gaps, next steps and an
   improved prompt. Triggered from AI Assist or the Evals tab's "Deep AI scan".

Scores are stored on the entry (`qualityScore`, `evalJson`, `evalSource`, `evalAt`).
The Evals tab computes averages, distribution, per-tool averages and a trend
(last 5 vs previous 5 entries, ±4 points threshold).

---

## Provenance

- On create: `seq` = previous max + 1, `prevHash` = previous entry's hash (or `GENESIS`).
- Lambda `seal-entry` computes `HMAC-SHA256(PROVENANCE_SECRET, userId + prevHash + canonicalPayload)`.
  The key never reaches the browser, so hashes cannot be forged from devtools.
- Canonical payload order lives in `src/lib/evals.js` → `canonicalPayload()`.
- Editing an entry re-seals it with the same `seq`/`prevHash`; verifying recomputes and
  compares, showing **✓ Verified** or **✗ Tampered**.

---

## Required secrets

Set these in the Amplify console: **Hosting → Secrets → Manage Secrets → Add new**.

| Secret | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | Free key from https://openrouter.ai/keys |
| `PROVENANCE_SECRET` | Any long random string (e.g. `openssl rand -hex 32`) |

For local sandbox development use `npx ampx sandbox secret set <NAME>`.

OpenRouter free tier: ~12 free `:free` models, 20 req/min, 50 req/day (1,000 req/day
after a one-time $10 credit purchase). `enrich-entry` tries a fallback chain:
`z-ai/glm-5.3:free` → `google/gemma-4-31b-it:free` → `nvidia/nemotron-3-ultra-550b-a55b:free`
→ `openrouter/free`. Override with the function env var `OPENROUTER_MODELS`.

---

## Local development

`amplify_outputs.json` is gitignored and generated on deploy. To work locally against the
deployed backend:

```bash
npx ampx generate outputs --app-id d1r8vx2jwuf0v4 --branch main
npm install
npm run dev
```

Deploy: push to `main`; Amplify Hosting runs `amplify.yml` (backend `pipeline-deploy` then
`vite build`). See `troubleshoot.md` for hosting/npm/Node pitfalls.

---

## Project map

```
amplify/
  backend.ts                      defines auth, data and both Lambdas
  auth/resource.ts                Cognito email auth
  data/resource.ts                PlaybookEntry model + enrichEntry + sealEntry queries
  functions/enrich-entry/         OpenRouter AI assist / rubric Lambda
  functions/seal-entry/           HMAC provenance Lambda
src/
  App.jsx                         shell, Playbook tab, AI assist, save/verify flows
  components/EvalsTab.jsx         quality dashboard
  components/AgitaTab.jsx         sticky-note field guide
  lib/evals.js                    heuristic scoring, canonical payload, trend stats
```
