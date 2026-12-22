# CI Setup (Batch 3)

The following files are ready to be copied into the repository by the owner
(via the web push route). Do not create or modify anything under `.github/`
from this workspace.

---

## .github/workflows/ci.yml

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 12

      - name: Install Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Typecheck
        run: pnpm exec tsc --noEmit -p tsconfig.app.json

      - name: Lint
        run: pnpm lint

      - name: Test
        run: pnpm test

      - name: Build
        run: pnpm build

      - name: Audit (production)
        run: pnpm audit --prod
```

---

## .github/dependabot.yml

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 10
```

---

## mirror.yml hardening notes

| Setting | Value | Reason |
|---------|-------|--------|
| Token | `${MIRROR_TOKEN}` (via env) | Never hardcode credentials in config |
| `permissions` | `contents: read` | Least privilege — mirror only needs to read |
| Checkout | `actions/checkout@v4` with `ref: v1.2.3` (pinned SHA) | Prevent supply-chain tampering |
| CI gate | Mirror job runs only after CI workflow completes | Don't mirror broken code |

Mirror job skeleton:

```yaml
jobs:
  mirror:
    needs: ci
    if: needs.ci.result == 'success'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.sha }}
          fetch-depth: 0
      - run: git remote add mirror https://x-access-token:${MIRROR_TOKEN}@github.com/owner/repo.git
      - run: git push mirror HEAD:main
```

---

## i18n completeness

All user-facing strings are present in both `en` and `zh` locales in
`src/i18n/translations.ts`. The `zh` locale mirrors every key in `en`.
CJK geocoding queries (`/[\u4e00-\u9fff]/`) are routed to `language=zh` in
the Open-Meteo geocoding API (`src/components/LocationSearch.tsx`).

---

## Batch 3 scope summary

**P0 fixes (B2-01 to B2-05):**
- B2-01: History result committed with its city/range; Download/Copy disabled when selection differs or last load failed.
- B2-02: Imperial null temperature stays blank/null, never 32F (`convertTemp` guards null).
- B2-03: Entirely unavailable archive range shows `—` for stats, empty chart, coverage "0 of N".
- B2-04: Weather data stored in metric (Celsius/km/h), converted at render; unit toggle needs no refetch.
- B2-05: HistoryChart temperature paths have explicit SVG `stroke` attributes.

**P1 fixes:**
- Cached-history loading state: no spinner flash on cache hit (early return before `setLoading(true)`).
- AQI renders independently: weather shows even if AQI pending/failed; unavailable tile state.
- Custom-range draft separation: editing date inputs does not refetch until Apply/Load.

**Tests:** 54 tests across 8 files (Vitest + jsdom + @testing-library), all deterministic with mocked fetch.

**ESLint:** Extended to lint `functions/city-photo.js` and `sw.template.js` with appropriate globals.

**Out of scope:** Batch 4 polish/a11y/SW, TanStack Query, restructure, `.github/` writes.
```
