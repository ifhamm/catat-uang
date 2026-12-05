# Catat Uang — Playwright E2E Automation Suite

[![E2E Playwright Suite](https://github.com/ifhamm/catat-uang/actions/workflows/e2e.yml/badge.svg)](https://github.com/ifhamm/catat-uang/actions/workflows/e2e.yml)

A deterministic, parallel-safe end-to-end, API contract, accessibility, and resilience test suite built with **Playwright + TypeScript** co-located inside the **Catat Uang** repository.

The suite executes **35 automated tests across 5 Playwright projects** (`api`, `setup`, `unauth`, `chromium`, and `mobile-chrome`) against live Cloudflare Workers deployments or local preview servers without affecting the production application bundle.

---

## Architecture

```
                         ┌──────────────────────────────┐
                         │       playwright.config.ts   │
                         │  baseURL from .env.e2e / CI  │
                         └──────────────┬───────────────┘
          ┌─────────────────────────────┼─────────────────────────────┐
          │                             │                             │
          ▼                             ▼                             ▼
┌───────────────────┐       ┌───────────────────────┐     ┌───────────────────────┐
│   [api] project   │       │   [unauth] project    │     │   [setup] project     │
│  Browserless HTTP │       │  Empty storageState   │     │  UI login once →      │
│  APIRequestContext│       │  Route protection &   │     │  playwright/.auth/    │
│  4 contract tests │       │  WCAG login audit     │     │  user.json            │
└───────────────────┘       └───────────────────────┘     └───────────┬───────────┘
                                                                      │
                                                    shared storageState (parallel)
                                                    ┌─────────────────┴─────────────────┐
                                                    ▼                                   ▼
                                       ┌─────────────────────────┐         ┌─────────────────────────┐
                                       │   [chromium] Desktop    │         │ [mobile-chrome] Pixel 7 │
                                       │  14 tests (POM fixtures)│         │  14 tests (PWA viewport)│
                                       └────────────┬────────────┘         └────────────┬────────────┘
                                                    └─────────────────┬─────────────────┘
                                                                      ▼
                                                    ┌───────────────────────────────────┐
                                                    │  E2EDataManager (base.fixture.ts) │
                                                    │  · SUPABASE_ANON_KEY + E2E user   │
                                                    │  · Unique [E2E-<hex>] tag / test  │
                                                    │  · Auto hard-delete in finally{}  │
                                                    └───────────────────────────────────┘
```

---

## Test Coverage Matrix

| Tag | Spec File | Projects | Tests | What It Verifies |
|---|---|---|---:|---|
| `@api` | `e2e/specs/api-contract.api.spec.ts` | `api` | 4 | `/health` DB liveness, `401` auth enforcement on `/api/*`, `operation_id` idempotent replay, `409 POSSIBLE_DUPLICATE`, optimistic locking (`409 VERSION_CONFLICT`), soft-delete & restore. |
| `@smoke` | `e2e/specs/auth.unauth.spec.ts`, `e2e/specs/dashboard.spec.ts` | `unauth`, `chromium`, `mobile-chrome` | 3 (+1 `setup`) | Unauthenticated route fallback, invalid login error alert, `storageState` session bootstrap on desktop & mobile PWA viewports. |
| `@crud` | `e2e/specs/transactions-crud.spec.ts` | `chromium`, `mobile-chrome` | 8 | Client validation, manual expense creation, 8s Undo toast & revert, History type filters, reload persistence, edit + soft-delete with Supabase version verification (`version === 3`), Indonesian natural-language Quick Text parsing (`Kopi susu 28rb`). |
| `@balance` | `e2e/specs/balance-calculation.spec.ts` | `chromium`, `mobile-chrome` | 2 | Monthly expense/income/net-balance aggregation, top expense category chips, and live recalculation flipping positive balance (`Rp 300.000`) to negative (`-Rp 100.000`). |
| `@fault` | `e2e/specs/fault-injection.spec.ts` | `chromium`, `mobile-chrome` | 10 | Network interception (`page.route()`) for `500` create failure (form preservation), `409 POSSIBLE_DUPLICATE`, `500` & deterministic mocked `200` screenshot AI parsing via real filechooser, `500` Quick Text error, and transient `503` client auto-retry recovery on `/api/summary`. |
| `@a11y` | `e2e/specs/a11y.unauth.spec.ts`, `e2e/specs/a11y.spec.ts` | `unauth`, `chromium`, `mobile-chrome` | 3 | Automated **WCAG 2.1 AA** scans (`@axe-core/playwright`) across Login, Register, Forgot Password, Dashboard, Transaction Draft Modal, Quick Text Modal, and History views. |
| `@resilience` | `e2e/specs/resilience.spec.ts` | `chromium`, `mobile-chrome` | 4 | PWA `OfflineBanner` visibility on `context.setOffline(true/false)` and `401` auto sign-out recovery without revoking the shared test session. |

**Total:** 35 tests across 10 spec/setup files.

---

## Engineering Decisions & SDET Highlights

1. **Parallel-Safe Data Isolation (Zero Service Role Key)**
   - `E2EDataManager` (`e2e/utils/supabaseClient.ts`) authenticates with `SUPABASE_ANON_KEY` + a dedicated E2E test user rather than exposing a Supabase Service Role Key.
   - Every seeded or UI-created transaction carries a unique `[E2E-<8-hex>]` tag and tracked ID. The custom fixture's `finally` block hard-deletes only records (and linked `operations` rows) owned by that specific test, keeping the database clean and parallel workers isolated.

2. **Collision-Free Monthly Balance Aggregation**
   - Because `chromium` and `mobile-chrome` run concurrently against the same E2E account, `balance-calculation.spec.ts` partitions each project into its own isolated past month (`chromium` → 2 months prior, `mobile-chrome` → 3 months prior) instead of testing against the active month shared with CRUD tests.

3. **Shift-Left Accessibility & Real Bug Catches**
   - All Page Objects use strict user-facing locators (`getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`) with **zero `data-testid`**, **zero XPath**, and **zero `waitForTimeout`**.
   - Missing semantic landmarks discovered during test authoring were fixed upstream in React components (`role="dialog"`, `aria-modal="true"`, `role="alert"`, `role="status"`, `role="group"`, and `aria-label`).
   - Automated `@axe-core/playwright` scans caught and fixed a real production **WCAG 1.4.4 (`meta-viewport`)** violation (`maximum-scale=1.0, user-scalable=no` in `frontend/index.html`) that blocked mobile pinch-to-zoom.

4. **Deterministic Fault Injection & Safe `401` Logout Testing**
   - Expensive external dependencies (Gemini Vision `/api/image/parse`) and rare backend error states (`500`, `409`, transient `503` retry) are verified deterministically via `page.route()` with zero LLM cost.
   - When testing `401` session expiry (`resilience.spec.ts`), `**/auth/v1/logout*` is intercepted locally so `supabase.auth.signOut()` clears the isolated browser context without revoking the server-side refresh token shared across parallel workers.

5. **Total Build Isolation**
   - E2E dependencies and strict TypeScript config (`e2e/tsconfig.json`) live at the workspace root, completely decoupled from `frontend/` Vite + Cloudflare Worker builds.

---

## Directory Structure

```
.
├── playwright.config.ts              # 5 projects (api, setup, unauth, chromium, mobile-chrome)
├── .env.e2e.example                  # Environment template (copy to .env.e2e)
├── .github/workflows/e2e.yml         # CI pipeline (app verify + Playwright E2E + report upload)
└── e2e/
    ├── tsconfig.json                 # Strict TS config isolated from frontend/
    ├── README.md                     # Suite documentation
    ├── fixtures/
    │   ├── auth.setup.ts             # Authenticates once and persists playwright/.auth/user.json
    │   └── base.fixture.ts           # Injects POMs and auto-cleaning E2EDataManager
    ├── pages/
    │   ├── DashboardPage.ts
    │   ├── HistoryPage.ts
    │   ├── QuickTextModalPage.ts
    │   └── TransactionModalPage.ts
    ├── utils/
    │   └── supabaseClient.ts         # Authenticated Supabase helper + date utilities
    └── specs/
        ├── a11y.spec.ts
        ├── a11y.unauth.spec.ts
        ├── api-contract.api.spec.ts
        ├── auth.unauth.spec.ts
        ├── balance-calculation.spec.ts
        ├── dashboard.spec.ts
        ├── fault-injection.spec.ts
        ├── resilience.spec.ts
        └── transactions-crud.spec.ts
```

---

## Running Locally

### 1. Prerequisites & Environment

```bash
npm ci
npx playwright install chromium
cp .env.e2e.example .env.e2e
```

Fill in `.env.e2e` (gitignored) with your dedicated Supabase E2E test account credentials:

| Variable | Description |
|---|---|
| `BASE_URL` | Target app URL (defaults to `https://catat-uang.muhamadilhamfauzi18.workers.dev`; can point to local `http://localhost:4173` / `5173`). |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Public Supabase anon/publishable key (**never** Service Role Key). |
| `E2E_USER_EMAIL` | Dedicated E2E test account email (auto-confirmed in Supabase Auth). |
| `E2E_USER_PASSWORD` | Dedicated E2E test account password. |

### 2. Commands

```bash
npm run test:e2e             # Full 35-test suite across all 5 projects
npm run test:e2e:smoke       # Fast smoke checks (@smoke)
npm run test:e2e:api         # Browserless API contract & security tests (@api)
npm run test:e2e:crud        # Transaction CRUD, filters, Undo & Quick Text (@crud)
npm run test:e2e:balance     # Monthly summary & balance transitions (@balance)
npm run test:e2e:fault       # Network fault injection & 503 retry recovery (@fault)
npm run test:e2e:a11y        # Automated WCAG 2.1 AA accessibility audits (@a11y)
npm run test:e2e:resilience  # Offline banner & 401 session expiry (@resilience)
npm run test:e2e:ui          # Interactive Playwright UI mode
npm run test:e2e:report      # Open latest HTML test report
npm run typecheck:e2e        # Strict TypeScript check for e2e/
```

---

## CI/CD Pipeline (GitHub Actions)

Workflow: [`.github/workflows/e2e.yml`](../.github/workflows/e2e.yml)

1. **`verify-app` job:** Runs `frontend` Worker/SW typechecks, Vitest Worker unit tests, Vite production build, and `npm run typecheck:e2e`.
2. **`playwright-e2e` job:** Installs Chromium, validates repository secrets, runs the full Playwright suite with `CI=true` (2 retries, traces on first retry), and uploads `playwright-report/` (and failure `test-results/`) as downloadable artifacts retained for 14 days.

Required GitHub Repository Secrets (`Settings → Secrets and variables → Actions`):
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `E2E_USER_EMAIL`
- `E2E_USER_PASSWORD`
- *(Optional)* `E2E_BASE_URL` to override the default Cloudflare Workers URL.
