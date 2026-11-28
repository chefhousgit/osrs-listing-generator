# Accounts Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Accounts page listing every Listed folder with its login (email / password / 2FA secret + live code) and its latest hiscores snapshot.

**Architecture:** New server module `tracker.js` (hiscores JSON lookup, tracker.json read/write, list of Listed accounts) behind loopback-only routes in `server.js`. New page `public/accounts.html` + `public/accounts.js` + `public/totp.js` (browser TOTP). Snapshots live in `<Listed folder>/tracker.json`.

**Tech Stack:** Node (express, node:test), vanilla browser JS, Web Crypto.

**Spec:** `docs/superpowers/specs/2026-11-27-accounts-tracker-design.md`

## Global Constraints
- No new npm dependencies.
- Login data comes only from the folder `.txt` (`email:password:secretkey`), via `folders.js`. Nothing logs it.
- Every `/tracker/*` route is loopback-only (reuse `localOnly` in server.js).
- tracker.json keeps `latest` + at most 10 entries in `history`.
- Hiscores: `https://secure.runescape.com/m=hiscore_oldschool{,_ironman,_hardcore_ironman,_ultimate}/index_lite.json?player=<name>`, tried main first.
- User-facing commit gets a "Patch notes:" section.

## Review Focus
- Listed folder with no `.txt` or a malformed one: row still shows, login cells show "—". (Task 1 test)
- RSN not on hiscores (404): snapshot not overwritten, row shows the error. (Task 1 test)
- Secret with spaces / lowercase / padding `=`: TOTP still correct. (Task 2 test)
- Folder renamed or sold between listing and refresh: refresh returns 404, page reloads list. (Task 1 test)
- LISTED_DIR missing / not configured: page shows a clear message, not a crash. (Task 1 test)

---

### Task 1: Server — tracker.js + routes

**Files:**
- Create: `tracker.js`
- Modify: `folders.js` (export `listedLoginAndDir(name)` helper only if needed; prefer existing `listedFolders`, `readListedOrSoldLogin`)
- Modify: `server.js` (routes after the Settings block)
- Test: `test/tracker.test.js`

**Interfaces — produces:**
- `parseHiscoreJson(json) -> { skills: [{name, level, xp, rank}], activities: [{name, score, rank}], totalLevel, totalXp, combatLevel }` (rank/score `-1` → `null`; activities with no score dropped; combat via `computeCombatLevel` moved/exported from server.js or duplicated in tracker.js).
- `lookup(rsn, fetchImpl = fetch) -> { accountType, ...parsed, checkedAt }` or throws `{status:404}` when no board has the name.
- `listAccounts() -> [{ folder, rsn, offerId, email, password, key, latest }]` (`email/password/key` null when no `.txt`; `latest` null when no tracker.json). Throws `{status:400}` when `folders.isConfigured()` is false.
- `refresh(folder, fetchImpl) -> latest` — writes tracker.json `{ latest, history }`, newest previous `latest` pushed onto history, history capped at 10. On lookup error, tracker.json is untouched.
- Routes: `GET /tracker/accounts` → `{ accounts }`; `POST /tracker/accounts/:folder/refresh` → `{ latest }`. Both `Cache-Control: no-store`, loopback-only.

- [ ] **Step 1: Write failing tests** in `test/tracker.test.js` (temp LISTED_DIR like local.test.js):
  - `parseHiscoreJson` maps a sample with Overall 598 / Herblore 99 / one boss score 12 and one `-1` activity: `totalLevel === 598`, activities length 1, rank `-1` → `null`.
  - `listAccounts` with folders `Alpha` (txt `a@x.com:pw:JBSWY3DPEHPK3PXP`, listing.json offerId `o1`) and `Beta` (no txt): Alpha has `email 'a@x.com'`, `key 'JBSWY3DPEHPK3PXP'`, `offerId 'o1'`; Beta has `email null`.
  - `refresh` with a fake fetch returning the sample twice → tracker.json `history.length === 1`; after 12 refreshes `history.length === 10`.
  - `refresh` with fake fetch returning 404 on all boards rejects with status 404 and leaves tracker.json unchanged.
  - `refresh('Gone')` rejects with status 404.
  - `listAccounts` with LISTED_DIR/ACCOUNTS_DIR unset rejects with status 400.
- [ ] **Step 2:** `node --test test/tracker.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement `tracker.js` and the two routes.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit.

### Task 2: Browser TOTP

**Files:**
- Create: `public/totp.js` (UMD-ish: `window.totp` in browser, `module.exports` in Node)
- Test: `test/totp.test.js`

**Interfaces — produces:** `totp(secretBase32, timeMs = Date.now()) -> Promise<string>` (6 digits, zero-padded, 30 s step, HMAC-SHA1 via `globalThis.crypto.subtle`); `base32ToBytes(s)` ignores spaces, `=`, case.

- [ ] **Step 1: Failing test:** RFC 6238 SHA1 vector — secret `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ` at `59000` ms → `'287082'`; at `1111111109000` → `'081804'`; same secret lowercased with spaces → same code.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS. **Step 5:** commit.

### Task 3: Accounts page

**Files:**
- Create: `public/accounts.html`, `public/accounts.js`
- Modify: `public/style.css` (skill grid, masked cells), nav in every page (`index.html`, `offers.html`, `orders.html`, `stats.html`, `reviews.html`, `settings.html`): add `<a href="/accounts.html">Accounts</a>` between Orders and Stats.

**Interfaces — consumes:** Task 1 routes, `window.totp`.

Behaviour:
- Toolbar: "Refresh all" (sequential POSTs, status line "Refreshing 3 / 12…"), "Show passwords" toggle (password + secret).
- Table columns: RSN, Email, Password (copy), 2FA secret (copy), Code (copy, updates every second, seconds-left shown), Total lvl, Combat, Total XP, Checked ("3m ago" / "never"), Offer (link `https://www.eldorado.gg/...` only if an existing page already builds offer links — reuse it; otherwise omit).
- Click a row → detail panel below: skill tiles (level, xp, rank) in hiscore order incl. Sailing, `<details>` "Activities & bosses (N with a score)", "Refresh now".
- Errors in the `status-box` pattern used by reviews.js. 403 → "Only available on the PC running the app."

- [ ] **Step 1:** Build page; start app (`npm start`), open `http://localhost:<PORT>/accounts.html`.
- [ ] **Step 2:** Verify with a temp Listed folder: row shows, code changes every 30 s and matches Task 2, refresh fills stats, detail panel opens.
- [ ] **Step 3:** `npm test` → PASS. Commit with Patch notes.

---

## Changes after review (these override the tasks above)
- Hiscores: main board only (every account type is on it). No `accountType`.
- tracker.json is just the latest snapshot. No history.
- No Offer column (no page builds public offer links).
- folders.js gains `readTracker(name)` / `writeTracker(name, data)` via `subfolder(listedDir(), name)` (exact-name match, so no path traversal).
- `computeCombatLevel` moves to tracker.js; server.js requires it.
- Routes reuse `settingsRoute` (loopback-only) plus a Host header check (localhost / 127.0.0.1 / [::1]) against DNS rebinding, and `no-store`.
- RSN comes from `listedFolders()`; names that aren't a valid RSN (`^[A-Za-z0-9 _-]{1,12}$`) get a clear error, no fetch.
- Lookup errors: HTTP 404 = "not on the hiscores"; anything else (429, 5xx, timeout, bad JSON) = "hiscores unavailable". Old snapshot kept in both cases. 10 s timeout.
- Refresh all: 1 s pause between accounts, stops on the first "unavailable".
- Tests set ACCOUNTS_DIR to a temp dir and use `<tmp>/Listed`. No spawned-server test, no loopback test, no `refresh('Gone')` test.
