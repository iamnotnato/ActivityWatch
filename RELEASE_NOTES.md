# Release Notes

## v1.3.0

Vibrant colour system, smarter default categorization, dark UI polish, and multi-year query fixes.

### Visual Design & Colour System

- **Vibrant vs. Classic visual style toggle** (Settings → Color Settings, defaulting to **Vibrant**): Switch freely between the new vibrant colour-coded dashboard and the classic muted ActivityWatch appearance.
- **Consistent application identity colours**: Every application keeps the same identity colour across Top Applications, Timeline, and Window Titles — including Chrome (`#4285F4`), Claude (`#D97757`), Antigravity (`#A78BFA`), Unity (`#8B9AAF`), ChatGPT (`#10A37F`), VS Code (`#38A6F2`), Blender (`#F28C28`), Spotify (`#1DB954`), plus curated colours for Cursor, Firefox, Edge, Brave, Discord, Slack, Steam, Unreal, Godot, Figma, Notion, Obsidian, and terminals.
- **Distinct category palette**: Uncategorized uses Amber (`#D69E36`) to signal categorization attention without looking like an error; Work (`#34B88A`), Programming (`#7779E8`), Game Dev (`#8B9AAF`), AI (`#D97757`), Browsing (`#35BFC5`), Comms (`#38A6F2`), Media (`#A78BFA`), and Gaming (`#F07856`).
- **Dark charcoal interface polish**: Updated `dark.css` with `#171A21` main background, `#20242D` elevated cards/panels with subtle borders, `#292F3B` secondary hover surfaces, and `#4285F4` primary accents and active tab underlines.
- **Summary bars, Sunburst & Category Tree**:
  - Automatic high-contrast text on coloured summary bars and brighter hover highlights in Vibrant mode.
  - Sunburst now hides overlapping ring labels, displays total time in the center by default, and shows full category details on hover.
  - Category Tree rows now display colour dots matching the Sunburst and Top Categories.

### Smarter Default Categorization

- Expanded default categorization rules (case-insensitive) to automatically classify modern development, AI, game dev, browsing, media, and communication apps (Chrome, Claude, ChatGPT, Antigravity, Cursor, VS Code, Unity, Unreal, Godot, Blender, Figma, Notion, Obsidian, PowerShell, Windows Terminal, Steam, Discord, Slack, Spotify, YouTube, etc.) instead of leaving them uncategorized.

### Multi-Year & Yearly Query Fixes

- Enabled `showYearly` by default (backed by the v1.2.0 historical query cache).
- Fixed `timeperiodsMonthsOfPeriod`, added `timeperiodsYearsOfPeriod`, and updated `activity.ts` + `TimelineBarChart.vue` so both single-year (`1 year` by month) and multi-year (`N years` by year) / multi-month queries work cleanly without crashing.
- Fixed `aw-core` `BucketModel.json()` compatibility with `peewee 4.x` `datetime` objects (resolving 33 pre-existing test failures).

**Full changelog:** [`v1.2.0...v1.3.0`](../../compare/v1.2.0...v1.3.0)

## v1.2.0

Security hardening, query performance, and timeout resilience release.

### Security

- **API key authentication in Python `aw-server`**: Added optional Bearer token authentication (`api_key` in `aw-server.toml`, `--api-key`, or `AW_API_KEY` env var) using constant-time `hmac.compare_digest` comparison, matching `aw-server-rust`. `/api/0/info` and `OPTIONS` preflight remain public.
- **Refuse unauthenticated non-loopback binding**: Python `aw-server` now refuses to start on non-loopback hosts (such as `0.0.0.0`) unless an API key is configured or `--allow-unauthenticated` is explicitly passed.
- **Defensive HTTP security headers**: Both Python `aw-server` and Rust `aw-server-rust` now send `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` on `/api/*` responses.
- **Hardened Host header validation**: Fixed IPv6 loopback (`[::1]:5600`) parsing and case-insensitive hostname matching in both Python `aw-server` and Rust `aw-server-rust`.
- **Tightened CORS headers**: Replaced `AllowedHeaders::all()` in `aw-server-rust` and explicitly restricted CORS methods and headers (`Content-Type`, `Authorization`) in Python `aw-server`.
- **URL fragment token support in `aw-webui`**: `awclient.ts` now prefers `#token=...` URL fragments (which are never sent to servers or leaked via `Referer` headers) with backwards-compatible fallback to `?token=...`, stripping both immediately via `history.replaceState`.
- **Upload size cap & import validation**: Capped Flask `MAX_CONTENT_LENGTH` at 256 MB and validated `/api/0/import` payloads (returning `400` instead of `500` on malformed JSON).
- **Sanitized export filenames**: Escaped bucket IDs in `Content-Disposition` headers in Python `aw-server`.
- **Eliminated panics & `shell=True`**: Removed `.unwrap()` panics on malformed stored JSON in Rust `settings` endpoints and replaced `subprocess.run(..., shell=True)` in `aw-server/__about__.py`.

### Performance & Timeout Fixes

- **Historical query LRU cache in Python `aw-server`**: Immutable past query periods (`endtime < now - 60s`) are cached in memory (up to 256 entries) and automatically invalidated on bucket/event writes, deletes, imports, or backfilled heartbeats—turning repeated multi-day/month queries from 30s+ timeouts into sub-second responses.
- **SQLite WAL tuning in `aw-core`**: Added `busy_timeout=15000`, `cache_size=-32000` (32 MB), `synchronous=normal`, and `temp_store=memory` pragmas alongside WAL mode in Peewee storage.
- **Slow-query logging**: Both Python `aw-server` and Rust `aw-server-rust` now log warnings when a query takes 3+ seconds.
- **Web UI timeout & ErrorBoundary fixes**:
  - Raised default `requestTimeout` from `30s` to `120s`, added input validation (`5–3600s` with `v-model.number`), and applied timeout changes immediately without requiring a reload.
  - Fixed `@dismissed="error.dismissed = true"` in `ErrorBoundary.vue` (previously `false`), deduplicated active error banners, and added a reassuring timeout message with **Retry / Reload** and **Adjust Request Timeout** actions.

**Full changelog:** [`v1.1.0...v1.2.0`](../../compare/v1.1.0...v1.2.0)

## v1.1.0

Security release. Patches 23 Dependabot advisories across all Python components and raises the minimum Python version to 3.10.

### Breaking changes

- **Minimum Python is now 3.10** (was 3.9). Python 3.9 reached end-of-life in October 2025.

  This is the reason for the minor version bump rather than a patch. Every remaining
  security fix below is published only for Python 3.10+, so the floor had to move to
  pick them up. If you install `aw-core` or `aw-client` from PyPI, you must be on
  Python 3.10 or newer. Users of the packaged Windows installer are unaffected — the
  interpreter is bundled.

### Security

| Package | From | To | Advisory |
|---|---|---|---|
| urllib3 | 2.6.3 | 2.7.0 | [GHSA-mf9v-mfxr-j63j](https://github.com/advisories/GHSA-mf9v-mfxr-j63j) decompression-bomb safeguards bypassed in the streaming API<br>[GHSA-qccp-gfcp-xxvc](https://github.com/advisories/GHSA-qccp-gfcp-xxvc) sensitive headers forwarded across origins on proxied redirects |
| requests | 2.32.5 | 2.34.2 | [GHSA-gc5v-m9x4-r6x2](https://github.com/advisories/GHSA-gc5v-m9x4-r6x2) insecure temp file reuse in `extract_zipped_paths()` |
| setuptools | 82.0.1 | 83.0.0 | [GHSA-h35f-9h28-mq5c](https://github.com/advisories/GHSA-h35f-9h28-mq5c) `MANIFEST.in` exclusion bypass via Unicode normalization |
| pytest | 8.4.2 | 9.1.1 | [GHSA-6w46-j5rx-g56g](https://github.com/advisories/GHSA-6w46-j5rx-g56g) vulnerable tmpdir handling (dev only) |
| black | 25.11.0 | 26.5.1 | [GHSA-3936-cmfr-pm3m](https://github.com/advisories/GHSA-3936-cmfr-pm3m) arbitrary file write via cache filename (dev only) |

Applied across `aw-core`, `aw-client`, `aw-server`, `aw-qt`, `aw-watcher-afk`,
`aw-watcher-input`, `aw-watcher-window` and the bundle root.

### Other changes

- **Dropped the `setuptools >=78.1.1,<81` pin.** It existed because PyInstaller imported
  `pkg_resources`, which setuptools removed in 81+. No longer needed: setuptools 83 ships
  no `pkg_resources` at all, and PyInstaller 6.15+ provides its own shim. Verified with a
  full packaging run and smoke tests on the frozen `aw-qt`, `aw-server`,
  `aw-watcher-afk` and `aw-watcher-window` executables.
- Removed dead `importlib-metadata` conditional dependencies (`python < 3.10`) from
  `aw-server` and `aw-qt`.
- Fixed `aw-qt` mypy config: `python_version = 3.8` → `"3.10"` (must be a string).
- CI now builds against Python 3.10.

### Known issues

Not fixed here because no upstream patch exists:

- **Vue 2 ReDoS** ([GHSA-5j4c-8p2g-v4jx](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx), low)
  and **vue-template-compiler XSS** ([GHSA-g3ch-rx76-35fx](https://github.com/advisories/GHSA-g3ch-rx76-35fx), moderate).
  Vue 2 is end-of-life; the only remediation is a Vue 3 migration. The compiler is a
  build-time dev dependency and is not shipped to browsers.
- **glib 0.18.5 unsoundness** ([RUSTSEC-2024-0429](https://rustsec.org/advisories/RUSTSEC-2024-0429), moderate)
  in `aw-tauri`, pinned transitively through `gtk 0.18` ← `libappindicator`/`tray-icon` ←
  `tauri 2.11.5`. No released `tao`/`gtk-rs` version permits `glib ^0.20`. Affects the
  Linux target only.
- **brace-expansion** ([GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg)).
  The bundled copies were updated to 1.1.17 / 2.1.3, but the advisory covers everything
  `<= 5.0.7` and is patched only in 5.0.8, so the 1.x and 2.x lines remain flagged.
  Dev-only, reachable via the eslint and jest toolchains.

Pre-existing and unrelated to this release: the `aw-core` test suite has 34 failures
caused by `peewee` 4.x breaking iso8601 parsing (the constraint `>=3.0.0,<5.0.0` admits
4.x). Also, running `pytest` from the `aw-server` directory root collects `__main__.py`
and starts a real server; use `pytest tests/` as the Makefile does.

**Full changelog:** [`v1.0.5...v1.1.0`](../../compare/v1.0.5...v1.1.0)

---

The following versions were tagged but never published as releases. Notes are included
here for completeness.

## v1.0.5

Security release.

- `aw-client`: raised the Python floor to `^3.9.2`, which unblocked `cryptography`
  43.0.3 → 49.0.0.
- `aw-server`: `pytest` constraint `^7.3` → `^8.0`.
- `awatcher`: `ksni` 0.2.2 → 0.3.6, which removed the legacy `dbus`/`clap 2`/`atty`
  dependency chain entirely and resolved the `atty` unaligned-read advisory.

**Full changelog:** [`v1.0.4...v1.0.5`](../../compare/v1.0.4...v1.0.5)

## v1.0.4

Bug fix and npm security updates.

- **Fixed server startup failure on Flask 2.4+**: `escape` was removed from `flask`, so
  it is now imported from `markupsafe`.
- Bumped the `postcss` override to `^8.5.18`
  ([GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849), path traversal).
- Overrode `yorkie` → `cross-spawn` to `^6.0.6` (ReDoS).
- Removed unused dependencies: `html-loader` (pulled a vulnerable `html-minifier`),
  `shelljs`, `tslint`.
- Production npm audit reduced to 0 high/critical.

**Full changelog:** [`v1.0.3...v1.0.4`](../../compare/v1.0.3...v1.0.4)

## v1.0.3

- **Fixed missing logo in npm builds.** Added a `prebuild` script that copies
  `media/logo/logo.{png,svg}` into `static/`, so a plain `npm run build` produces a
  complete bundle. Previously only the Makefile target did this, leaving `dist` without
  `logo.png`.

**Full changelog:** [`v1.0.2...v1.0.3`](../../compare/v1.0.2...v1.0.3)

## v1.0.2

- **Fixed the category "Append" rule for categories with malformed or empty rules.**
  `appendClassRule` silently dropped appends when the target category's rule had an
  undefined type (for example a legacy `rule: {}`). Any non-regex or empty rule is now
  replaced with a fresh regex rule, and `cleanCategory` normalizes rules with a missing
  type to `{type: 'none'}`.

**Full changelog:** [`v1.0.1...v1.0.2`](../../compare/v1.0.1...v1.0.2)

## v1.0.1

- Switched to local path dependencies, bumped `phf` to 0.13, and added audit ignores for
  advisories with no available fix.

**Full changelog:** [`v1.0.0...v1.0.1`](../../compare/v1.0.0...v1.0.1)
