# Amplify Hosting troubleshooting

App: Gen 2 Vite + Cognito + Data. App ID: `d1r8vx2jwuf0v4`. Branch: `main`.

**Read the first `ERROR` / `npm error` / `Failed installing` line.** `[WARNING]` is usually noise. Do not “fix” warnings while the real failure is later in the log.

---

## Ignore these (not failures)

| Log | Meaning |
|---|---|
| `Unable to write cache … status code 404` | First/clean **environment cache**. Harmless. |
| `npm warn ERESOLVE … zod@3.25.17` / `@aws-amplify/backend-output-schemas` | Bundled Amplify JSII peer warning. Build continues. |
| nvm download `%` / `Checksums matched!` as `[WARNING]` | nvm writes progress to stderr. Not an error. |
| Git `detached HEAD` | Hosting checks out a commit. Normal. |

---

## What actually failed, and what worked

### 1. Linux `npm ci` vs lockfile (`EUSAGE`)

**Symptom (often after the zod warning, easy to miss if the log is truncated):**

```text
npm error code EUSAGE
npm ci can only install packages when package.json and package-lock.json are in sync
Missing: json-schema-to-ts@… from lock file
```

**Cause:** `@aws-amplify/data-construct` ships **bundled JSII deps**. A macOS `package-lock.json` + Linux `npm ci` (and `--prefer-offline` on a stale `.npm` cache) does not resolve them. Same class of bug: [amplify-backend#3158](https://github.com/aws-amplify/amplify-backend/issues/3158), [vite-template#35](https://github.com/aws-samples/amplify-vite-react-template/issues/35).

**Tried and did not fix it:** empty `amplify/package-lock.json`; treating ERESOLVE as the failure.

**What worked:** in `amplify.yml` use `npm install --include=dev` (not `npm ci`, not `--prefer-offline`). Cache only `.npm/**/*`, not `node_modules`. Pin `zod` `3.25.17` via `overrides`. `.npmrc`: `legacy-peer-deps=true`.

Do not add a nested lockfile under `amplify/` (`amplify/package.json` is only `"type": "module"`).

---

### 2. Node / npm version drift

**Symptom:** lockfile from local Node 24.10+ / npm 11.19; Hosting `nvm use 24` selected **v24.5.0 / npm 11.5.1**. Vite 8 needs `^20.19.0 \|\| >=22.12.0`.

**Tried:** `nvm use 24` only — wrong patch. `nvm install 24` (latest) — see #3.

**What worked:** pin **24.20.0** in `amplify.yml` and `.nvmrc`. `package.json` `engines.node`: `>=22.12.0`. Generate the lockfile on that Node/npm pair.

---

### 3. `nvm install 24` default global packages

**Symptom:** after `Now using node v24.x`:

```text
Installing default global packages from /root/.nvm/default-packages
npm install -g --quiet yarn@…
Failed installing default packages
```

**Cause:** Hosting nvm `default-packages` (Yarn). Re-installing Node triggers it.

**What worked:** `rm -f "${NVM_DIR:-$HOME/.nvm}/default-packages"` then `nvm install 24.20.0` && `nvm use 24.20.0`. Prefer pin + install over `nvm use 24` (image may be an older 24.x).

---

### 4. Signup: `User pool client localstubclient does not exist`

**Symptom:** Hosting status **Deployed**, Authenticator Create Account fails with that exact client id.

**Cause:** Local stub `amplify_outputs.json` (`user_pool_client_id: localstubclient`) used by `Amplify.configure()`. File is gitignored, so **production did not ship it**. Failure is **localhost / Vite preview**, not the live stack.

**What worked:**

- Sign up on the **`*.amplifyapp.com` URL**, not local preview.
- Never commit or keep a fake `amplify_outputs.json`.
- Local against the deployed backend (AWS credentials required):

```bash
npx ampx generate outputs --app-id d1r8vx2jwuf0v4 --branch main
npm run dev
```

If credentials fail: `npx ampx configure profile`.

---

### 5. `ampx pipeline-deploy` fails on backend TypeScript (`error TS…`)

**Symptom (after `npm install`, in the backend phase):**

```text
amplify/functions/seal-entry/handler.ts:1:28 - error TS2307: Cannot find module 'node:crypto' …
amplify/functions/seal-entry/handler.ts:8:23 - error TS2580: Cannot find name 'process'. Do you need to install type definitions for node?
amplify/functions/enrich-entry/handler.ts:201:64 - error TS2339: Property 'message' does not exist on type '{}'.
amplify/data/resource.ts(59,5): error TS2322: Type '…' is not assignable to type 'DefaultAuthorizationMode | undefined'.
[ERROR]: !!! Build failed
[ERROR]: !!! Error: Command failed with exit code 1
```

**Cause:** `pipeline-deploy` type-checks everything under `amplify/` with `amplify/tsconfig.json` (`strict: true`). Three separate problems:

1. **Missing Node types** — `@types/node` isn't installed, so `node:crypto`, `process` and global `fetch` have no declarations.
2. **Untyped Lambda handlers** — `(event) => …` and helper params infer `any` (TS7006); `catch (err)` is `unknown` so `err.message` is rejected.
3. **Bad `defaultAuthorizationMode` literal** — must be exactly `'userPool'` (or `'apiKey'`, `'iam'`, `'oidc'`, `'lambda'`). A corrupted/placeholder string fails type-checking.

**What worked:**

- `npm install --save-dev @types/node@^24` and commit `package.json` + `package-lock.json`.
- Give handlers and helpers explicit types (`EnrichEvent` / `SealEvent` interfaces). Use `err instanceof Error ? err.message : String(err)`.
- Set `defaultAuthorizationMode: 'userPool'` in `amplify/data/resource.ts`.

**Reproduce before pushing (no AWS needed):**

```bash
npx tsc --noEmit -p amplify/tsconfig.json
```

Fix every `error TS…` line until this exits 0, then push. Also re-run `npx eslint src` and `npm run build` (build needs `amplify_outputs.json`; a temporary `{}` stub is fine locally, then delete it).

---

## Current Hosting recipe (keep this)

```yaml
# amplify.yml — backend then frontend; Node 24.20.0; npm install
backend:
  phases:
    build:
      commands:
        - rm -f "${NVM_DIR:-$HOME/.nvm}/default-packages"
        - nvm install 24.20.0
        - nvm use 24.20.0
        - npm install --include=dev
        - npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID
frontend:
  phases:
    build:
      commands:
        - nvm use 24.20.0
        - npm run build
```

`pipeline-deploy` writes real `amplify_outputs.json` before `vite build`. Frontend must `import outputs from '../amplify_outputs.json'`.

---

## Do / don’t

**Do**

- Scroll to `[ERROR]` / `npm error` before changing Node or lockfiles.
- Keep `@aws-amplify/backend` and `@aws-amplify/backend-cli` in **root** `devDependencies`.
- Match local Node to `24.20.0` when changing `package-lock.json`.
- Use owner + user pool for playbook data; email auth as in `amplify/auth/resource.ts`.
- Keep `@types/node` in root `devDependencies` and type every Lambda handler signature.
- Keep `defaultAuthorizationMode` to a valid literal (`userPool`).

**Don’t**

- Treat cache `404` or zod `ERESOLVE` as the deploy failure.
- Run `npm ci --cache .npm --prefer-offline` on this stack.
- Set Amplify Console `NODE_ENV=production` (skips `devDependencies`; `npx ampx` → `could not determine executable to run`).
- Stub Cognito IDs for local UI testing.
- Put app dependencies in `amplify/package.json`.
- Push backend changes without running `npx tsc --noEmit -p amplify/tsconfig.json` first.
