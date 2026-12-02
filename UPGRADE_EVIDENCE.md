# Upgrade evidence: `verified-upgrade/vitest-4`

vitest 3.2.6 to 4.1.12 (major), on top of the patch and minor security updates
from `verified-upgrade/security-batch-1`, with the same commands run at each
step.
Everything below was executed on 2026-12-02 in a disposable cloud sandbox. Raw
results, log tails, osv-scanner package lists, screenshots and browser console
captures are in [`docs/upgrade-evidence/`](docs/upgrade-evidence/).

## Summary

| | Baseline (`master`) | After batch 1 | This branch (batch 1 + vitest 4) |
|---|---|---|---|
| Upstream commit | `c561a26dba997ab5f06424b1938749676cc57d07` | same + batch 1 | same + batch 1 + vitest 4 |
| Website tests (`vitest --run`) | vitest 3.2.6: exit 0, 127 passed, 2 skipped, 1 todo (79 files) | vitest 3.2.6: same | **vitest 4.1.12**: exit 0, 127 passed, 2 skipped, 1 todo (79 files) |
| Website build (`rsbuild build`) | exit 0 | exit 0 | exit 0 |
| API build + cloud-functions build | exit 0 | exit 0 | exit 0 |
| osv-scanner: vulnerable `package@version` entries in `yarn.lock` | **38** (29 packages, 144 advisories) | **22** (19 packages, 92 advisories) | **19** (16 packages, 87 advisories) |
| Repo audit script (`yarn run audit`) | exit 1, 13 blocking advisories | exit 1, 6 blocking | exit 1, 6 blocking |
| Home page in headless Chromium | renders, 0 page errors | same, screenshot byte-identical | same, screenshot byte-identical |

The diff against `master` touches only `package.json`,
`packages/website/package.json` and `yarn.lock` (plus this report and the
evidence folder). No source or test code changed.

### What blocked vitest 4, and the fix

Changing only the `vitest` version (which is all a Dependabot PR does) makes
`yarn install` itself fail on this repository, before any test runs:

```
error Invariant Violation: could not find a copy of vite to link in
  .../node_modules/website/node_modules/vitest/node_modules
```

Reproduced twice, including from a deleted `node_modules`
([`vitest4/failed-attempts/`](docs/upgrade-evidence/vitest4/failed-attempts/)).
Cause: vitest 4 lists `vite` both as a dependency and as a required peer
dependency with the range `^6 || ^7 || ^8`. The website workspace asks for
`vite ^6.4.6`, so yarn 1 resolves a separate copy for vitest (the range allows
up to vite 8, whose newest release is 8.4.1) and its linker then cannot place
the peer copy. The exact version yarn picked could not be read back, because
the failed install writes no lockfile.

Fix: one line in the root `package.json` `resolutions`:

```json
"vite": "^6.4.6"
```

This makes vitest use the same vite 6 the workspace already declares. With it,
install succeeds and all 127 tests pass on vitest 4.1.12 with no change to
`vitest.config.mjs`, the setup files, or any test. As a side effect the
separate vite 7 copy (and `vite-node`, `tinypool`, and a second esbuild) leave
the lockfile. vite is only used by vitest in this repo; the production build
uses rsbuild.

Whether this is the same failure upstream's Dependabot PR hits was **not
verified**: upstream's CI logs were not read.

## Upstream commit tested

`aqualinkorg/aqualink-app` `master` at
`c561a26dba997ab5f06424b1938749676cc57d07` ("Upgrade Node to 24 and bump re2 to
1.26.1 (#1348)", 2026-11-26). The fork's default branch was already at this
commit.

## Environment

| Item | Value |
|---|---|
| Node | v24.22.3 (repo `engines.node` is `24`; the sandbox default of v22 was not used) |
| Yarn | 1.22.21 via corepack (matches `packageManager`) |
| OS | Linux 6.18 container, 4 CPUs, 15 GB RAM |
| Docker | client binary present, **no daemon** (no `/var/run/docker.sock`); not used |
| KVM / nested virtualisation | **not available** (no `/dev/kvm`, no `vmx`/`svm` CPU flags) |
| Outbound network | **restricted** by an egress proxy. `registry.npmjs.org`, `registry.yarnpkg.com`, `github.com`, `proxy.golang.org` and `storage.googleapis.com` were reachable; `api.osv.dev` was refused by the proxy (HTTP 403 on CONNECT), and `api.mapbox.com` and `example.com` also failed to connect |
| Isolation actually in effect | one ephemeral container, discarded after the session. Everything (install scripts, tests, builds) ran directly in it, not in a nested container or VM |
| osv-scanner | 2.7.1, built with `go install`, run in offline mode against the downloaded npm database because the live API is blocked |

## Packages changed

Direct dependencies (manifest and lockfile):

| Package | Where | From | To |
|---|---|---|---|
| `react-router-dom` (and `react-router`) | `packages/website` dependency | 7.18.1 (`^7.18.1`) | 7.18.7 (`^7.18.7`) |
| `vite` | `packages/website` devDependency | 6.4.3 (`^6.4.3`) | 6.4.6 (`^6.4.6`) |
| `minimist` | new root `resolutions` entry `^1.2.8` | 1.2.3 (exact pin inside `surge@0.23.1`) and 1.2.8 | 1.2.8 only |

Added on this branch (on top of batch 1):

| Package | Where | From | To |
|---|---|---|---|
| `vitest` | `packages/website` devDependency | 3.2.6 (`^3.2.6`) | 4.1.12 (`^4.1.12`) |
| `vite` | new root `resolutions` entry `^6.4.6` | 6.4.6 and 7.3.8 | 6.4.6 only |
| `@vitest/expect`, `mocker`, `pretty-format`, `runner`, `snapshot`, `spy`, `utils` | transitive | 3.2.6 | 4.1.12 |
| `chai` | transitive | 5.3.3 | 6.3.0 |
| `std-env`, `tinyexec`, `tinyrainbow`, `expect-type` | transitive | 3.10.0, 0.3.2, 2.0.0, 1.2.2 | 4.3.0, 1.4.0, 3.2.0, 1.4.0 |
| `@standard-schema/spec`, `obug` | transitive | (not present) | 1.1.0, 2.2.1 |
| `vite@7`, `vite-node`, `tinypool`, `tinyspy`, `loupe`, `cac`, `check-error`, `deep-eql`, `pathval`, `strip-literal`, `js-tokens@9`, `es-module-lexer`, `esbuild@0.28.2` | transitive | present | removed (no longer needed) |

Full diff for this step:
[`docs/upgrade-evidence/vitest4/lockdiff.tsv`](docs/upgrade-evidence/vitest4/lockdiff.tsv).

Batch 1 transitive dependencies (lockfile only, each still inside the range its
parent declares):

| Package | From | To | Pulled in by |
|---|---|---|---|
| `@modelcontextprotocol/sdk` | 1.29.0 | 1.32.2 | `firebase-tools` |
| `cross-spawn` | 7.0.6 | 7.1.2 | `cross-env`, `eslint`, `execa`, `dotenv-cli`, others |
| `express-rate-limit` | 8.3.2 | 8.7.5 | `@modelcontextprotocol/sdk` (needed to unpin `ip-address`) |
| `http-cache-semantics` | 4.2.0 | 4.3.0 | `make-fetch-happen` |
| `immutable` (5.x copy) | 5.1.4 | 5.2.1 | `@types/immutable` (the app's own `immutable` 4.3.9 is unchanged) |
| `ip-address` | 10.1.0 | 10.7.7 | `socks`, `express-rate-limit` |
| `minimatch` (3.x copy) | 3.1.2 | 3.1.5 | `eslint`, `glob@7`, `nodemon`, others |
| `moment` | 2.30.1 | 2.31.0 | `@types/chart.js` |
| `node-forge` | 1.4.3 | 1.4.4 | `firebase-admin`, `google-p12-pem` |
| `terser` | 5.44.1 | 5.51.4 | `terser-webpack-plugin` |
| `tmp` (0.2.x copy) | 0.2.5 | 0.2.7 | `firebase-tools` |
| `vite` (7.x copy used by vitest) | 7.2.6 | 7.3.8 (then removed on this branch) | `vitest`, `vite-node` |
| `ws` (7.x copy) | 7.5.10 | 7.5.14 | `firebase-tools` |
| `ws` (8.x copy) | 8.18.3 | 8.23.1 | `jsdom` |
| `zod` (4.x copy) | 4.3.6 | 4.6.7 | `@modelcontextprotocol/sdk` |
| `esbuild` + `@esbuild/*` | (not present at this version) | 0.28.2 added (then removed on this branch) | required by `vite` 7.3.8 |

The batch 1 resolved-version diff is in
[`docs/upgrade-evidence/batch1/lockdiff.tsv`](docs/upgrade-evidence/batch1/lockdiff.tsv).

Already current on `master`, so nothing to do: `follow-redirects` (1.16.3) and
`svgo` (3.3.5) are both the newest release in their major line and osv-scanner
reports no advisory for them.

## Before / after: every command

Each command was run from the same checkout with the same environment
(`CI=true`, Node 24, yarn 1.22.21, no `REACT_APP_*` variables set). The batch 1
and vitest 4 columns are each from a clean install: `node_modules` was deleted
and reinstalled from that branch's lockfile with `--frozen-lockfile` before the
commands ran. Cells are exit code / seconds.

| Command (directory) | Baseline | Batch 1 | vitest 4 (this branch) |
|---|---|---|---|
| `yarn install --frozen-lockfile` (root) | 0 / 125 (cold cache) | 0 / 56 | 0 / 68 |
| `yarn test` (`packages/website`) | 0 / 44 | 0 / 44 | 0 / 44 |
| `yarn build` (`packages/website`) | 0 / 5 | 0 / 4 | 0 / 5 |
| `yarn lint` (`packages/website`) | 0 / 12 | 0 / 14 | 0 / 12 |
| `yarn lint` (`packages/api`) | 0 / 9 | 0 / 9 | 0 / 10 |
| `yarn build` (`packages/api`) | 0 / 5 | 0 / 6 | 0 / 6 |
| `yarn build:cloud-functions` (`packages/api`) | 0 / 5 | 0 / 5 | 0 / 4 |
| `yarn run audit` (root) | **1** / 2 | **1** / 3 | **1** / 2 |
| `yarn wrangler deploy --dry-run` (`packages/website`) | 0 / 2 | 0 / 1 | 0 / 1 |

Test counts, website (`vitest --run`):

| | Runner | Test files | Tests |
|---|---|---|---|
| Baseline | vitest 3.2.6 | 77 passed, 2 skipped (79) | 127 passed, 2 skipped, 1 todo (130) |
| Batch 1 | vitest 3.2.6 | 77 passed, 2 skipped (79) | 127 passed, 2 skipped, 1 todo (130) |
| This branch | vitest 4.1.12 | 77 passed, 2 skipped (79) | 127 passed, 2 skipped, 1 todo (130) |

Steps tried on the way to the vitest 4 result
([`failed-attempts/results.txt`](docs/upgrade-evidence/vitest4/failed-attempts/results.txt)):

| Step | Exit | Note |
|---|---|---|
| Bump `vitest` to `^4.1.12`, `yarn install` | 1 | yarn linker invariant violation (above); lockfile not written |
| `yarn test` straight after that failed install | 0 | ran vitest 4.1.12 from a half-linked `node_modules`; **not counted as evidence** |
| Delete `node_modules`, `yarn install` again | 1 | same invariant violation |
| Add `"vite": "^6.4.6"` to root `resolutions`, `yarn install` | 0 | lockfile written |
| Delete `node_modules`, `yarn install --frozen-lockfile`, full command set | 0 (audit 1, as on baseline) | the "vitest 4" column above |

Notes:

- vitest 4's default reporter prints only the summary in this non-interactive
  mode, where vitest 3 also printed one line per test file and captured stderr
  blocks. The totals are what was compared.
- `yarn run audit` already fails on untouched `master`. It is upstream's own
  gate (`scripts/yarn-audit-summary.js`), so upstream CI is red on `master` for
  this reason independent of any upgrade. Batch 1 reduces its blocking list
  from 13 advisories to 6 but does not make it pass, and vitest 4 does not
  change it (vitest's advisories are not in its list); the remaining six need
  `websocket-driver` 0.8 and `minimatch` 11 (see below).
- The website build prints the same `maplibre-gl` "Critical dependency" warning
  before and after. Bundle total: 10300.7 kB before, 10302.0 kB after.
- The wrangler dry run bundles `src/worker.ts` without contacting Cloudflare. It
  is not part of upstream CI; it was added here as a cheap check on the worker
  entry point.

## Vulnerable packages (osv-scanner on `yarn.lock`)

| | Baseline | Batch 1 | This branch |
|---|---|---|---|
| Vulnerable `package@version` entries | 38 | 22 | 19 |
| Distinct package names | 29 | 19 | 16 |
| Advisory groups | 144 | 92 | 87 |

Lists: [`baseline/osv-packages.txt`](docs/upgrade-evidence/baseline/osv-packages.txt),
[`batch1/osv-packages.txt`](docs/upgrade-evidence/batch1/osv-packages.txt),
[`vitest4/osv-packages.txt`](docs/upgrade-evidence/vitest4/osv-packages.txt).

Cleared by vitest 4 (3 entries): `vitest@3.2.6`, `@vitest/mocker@3.2.6`,
`tinypool@1.1.1`.

Cleared by batch 1 (16 entries): `@modelcontextprotocol/sdk`, `cross-spawn`,
`immutable@5`, `ip-address`, `minimatch@3`, `minimist@1.2.3`, `moment`,
`node-forge`, `react-router`, `terser`, `tmp@0.2`, `vite@6`, `vite@7`,
`ws@7`, `ws@8.18.3`, `zod@4`.

Still flagged, and why each was left out:

| Package | Why not updated |
|---|---|
| `undici@7.18.2`, `ws@8.18.0` | Pinned to exact versions by `miniflare` (via `wrangler`). The newest `wrangler` 4.170.0 still pins `undici` 7.28.0 and `ws` 8.21.0, both below the fixed versions (7.30.1 and 8.23.0), so a 110-minor-version bump would not clear them. |
| `websocket-driver@0.7.5` | Fix is 0.8.1. `faye-websocket` allows it (`>=0.5.1`) but the root `resolutions` holds it at `^0.7.5`, and 0.7 to 0.8 is a breaking-range bump on a 0.x package. It sits under Firebase Realtime Database, which nothing here can exercise without Firebase credentials, so it could not be verified and was left alone. |
| `tar@7.5.23` | Full fix needs 8.0.2 (major). |
| `minimatch@7.4.6`, `@9.0.9`, `@10.2.5`, `glob@10.5.0`, `@13.0.6` | Fix needs `minimatch` 11 / `glob` 14 (majors); 7.4.6 is an exact pin inside `surge`. |
| `zod@3.25.76` | Fix is in zod 4 (major) for `firebase-tools` and `miniflare`. |
| `@hono/node-server@1.19.19`, `@opentelemetry/core@1.30.1`, `basic-ftp@5.3.1`, `stream-json@1.9.1`, `tough-cookie@2.5.0`, `decode-uri-component@0.2.2`, `tmp@0.0.33` | Fixed only in a new major (or, for the 0.x packages, a breaking-range minor). |
| `request@2.88.2`, `xlsx@0.20.2` | No fixed version listed in the advisory database. |

Nothing was dropped from batch 1 because of a failure: every update that was
applied passed on the first run.

## UI check

The site was built with no `REACT_APP_*` variables set, the `build/` folder was
served on `127.0.0.1` with an SPA fallback, and `/`, `/about` and `/map` were
loaded in headless Chromium (Playwright, 1440x900). Every request to a host
other than `127.0.0.1` was blocked and counted, so no third-party service was
contacted.

| Page | Baseline | Batch 1 and this branch |
|---|---|---|
| `/` | renders, 196 DOM nodes, 0 uncaught page errors, 2 console errors (blocked Google Fonts and Tag Manager) | same numbers; screenshots byte-identical to baseline |
| `/about` | renders, 137 DOM nodes, 0 page errors, 2 console errors | same numbers; screenshots byte-identical |
| `/map` | map canvas present, 130 DOM nodes, 0 page errors, 100 console errors (all blocked map tiles and API calls) | same numbers; screenshots byte-identical |

Home page on baseline and on this branch:

![baseline home](docs/upgrade-evidence/baseline/baseline-home.png)
![vitest 4 home](docs/upgrade-evidence/vitest4/vitest4-home.png)

Console captures:
[`baseline-console.json`](docs/upgrade-evidence/baseline/baseline-console.json),
[`batch1-console.json`](docs/upgrade-evidence/batch1/batch1-console.json),
[`vitest4-console.json`](docs/upgrade-evidence/vitest4/vitest4-console.json).

vitest is a test-only dependency, so an unchanged UI is the expected result for
the vitest step; the check is included to show the shared lockfile changes did
not alter the built site.

What this proves: the production bundle loads, React mounts, the router
resolves three routes, the landing page lays out as before, and the MapLibre
canvas initialises, with no uncaught JavaScript error in either build.

What it does not prove: anything that needs data or credentials. No backend
was reachable, so no site list, map markers, charts or dashboards were
rendered. Map tiles were blocked, so the `/map` screenshot shows an empty map
frame. Firebase sign-in, uploads, and anything behind a Mapbox, Firebase or
Sofar key were not exercised. Web fonts were blocked, so text uses fallback
fonts in both screenshots.

## Source changes

None. The only non-lockfile edits on this branch are the `vitest` version in
`packages/website/package.json` and the `"vite": "^6.4.6"` resolution in the
root `package.json`, explained above.

## Not verified

- **API tests and migrations** (`yarn migration:run`, `yarn test` in
  `packages/api`). `build_api.yml` runs them against a `kartoza/postgis:12.1`
  service container. The sandbox has no Docker daemon and no PostGIS, so both
  were skipped, on baseline and after. The API was only linted and compiled.
- **Runtime behaviour of the API and cloud functions.** Nothing was started.
- **Real deploys** (Firebase hosting, Cloudflare worker, App Engine, surge).
- **Upstream CI itself.** These results come from running the workflow's
  commands by hand; no GitHub Actions run was triggered. Upstream's website
  job also runs `corepack prepare yarn@stable`; yarn 1.22.21 from
  `packageManager` was used here.
- **The website with real configuration.** Built with every `REACT_APP_*`
  value empty.
- **Advisory data freshness.** osv-scanner used the offline npm database as
  downloaded on 2026-12-02; the live OSV API was unreachable.
- **vitest features this repo's `yarn test` does not use**: watch mode
  (`yarn test:watch`), coverage, and the UI were not run on vitest 4.
- **Whether the vite resolution matches what the maintainers would choose.**
  Moving the workspace to vite 7 or 8 would also give yarn a single copy; that
  is a larger change and was not tried.
- Packages used only by tooling that no command here runs (`firebase-tools`,
  `surge`, `nodemon`) were installed but not executed, so their updated
  transitive dependencies (`@modelcontextprotocol/sdk`, `ws@7`, `tmp`,
  `minimist`, `zod@4`, `express-rate-limit`, `ip-address`) are verified only as
  far as "installs cleanly".

## How to reproduce

```bash
git clone https://github.com/yhoztak/aqualink-app && cd aqualink-app
# Node 24 and corepack on PATH

# baseline
git checkout c561a26dba997ab5f06424b1938749676cc57d07
corepack yarn install --frozen-lockfile
(cd packages/website && corepack yarn test && corepack yarn build && corepack yarn lint)
(cd packages/api && corepack yarn lint && corepack yarn build && corepack yarn build:cloud-functions)
corepack yarn run audit
(cd packages/website && WRANGLER_SEND_METRICS=false corepack yarn wrangler deploy --dry-run --outdir /tmp/worker-out)
cp -r packages/website/build /tmp/build-baseline

# after (repeat for each branch)
git checkout verified-upgrade/security-batch-1   # then verified-upgrade/vitest-4
rm -rf node_modules packages/*/node_modules
# ...the same commands again, then: cp -r packages/website/build /tmp/build-after

# to see the vitest 4 install failure: on verified-upgrade/security-batch-1, set
# "vitest": "^4.1.12" in packages/website/package.json and run `corepack yarn install`

# vulnerability scan (offline database; the live API also works where reachable)
go install github.com/google/osv-scanner/v2/cmd/osv-scanner@latest
osv-scanner scan source --offline-vulnerabilities --download-offline-databases -L yarn.lock

# UI check (needs the `playwright` npm package and its Chromium)
node docs/upgrade-evidence/scripts/uicheck.cjs /tmp/build-baseline /tmp/ui baseline
node docs/upgrade-evidence/scripts/uicheck.cjs /tmp/build-after /tmp/ui after
```

The batch 1 lockfile was produced by deleting the affected entries from `yarn.lock` and
running `yarn install`, so each package re-resolved to the newest version its
parent's range allows; nothing else in the lockfile moved. The vitest 4
lockfile was produced by editing the two `package.json` files as described and
running `yarn install`.
