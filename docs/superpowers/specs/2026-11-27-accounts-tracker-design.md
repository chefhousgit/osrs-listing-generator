# Accounts tracker page — design

## Intent
A page in the lister that tracks the accounts already listed (folders in LISTED_DIR): their login
details with a live 2FA code, and their current hiscores, so stats and codes are at hand without
opening folders or the hiscores site.

## Goals
- One row per Listed folder: RSN (folder name), email, password (masked), 2FA secret (masked),
  live 6-digit code with countdown, copy buttons, total level, combat, total XP, last checked, offer link.
- "Show passwords" toggle, "Refresh all" (sequential lookups), per-account "Refresh now".
- Detail panel: every skill (level, XP, rank) and a collapsible list of activities & bosses with a score.

## Non-goals
- Manually added accounts, Sold accounts, creation IP.
- Changing the listing generator's hiscores lookup.

## Approaches
1. `tracker.json` in each Listed folder (**picked**): data moves with the folder Listed → Sold → Listed,
   matches the existing listing.json / sale.json pattern, nothing leaves the PC.
2. One `data/tracker.json` keyed by folder name: goes stale on rename/move.
3. Worker KV: shared between PCs, but costs KV writes and sends account data off the PC.

## Decisions
- Login data is the folder's `.txt` (`email:password:secretkey`, via folders.js). No username column.
- Routes returning email/password/secret are loopback-only (like Settings); the app listens on the network.
- Hiscores via `index_lite.json` (names, Sailing, activities/bosses), main board only (every account type is on it).
- TOTP computed in the browser (Web Crypto HMAC-SHA1, base32, 30 s, 6 digits). No new dependency.
- tracker.json holds the latest snapshot only (changed after plan review: nothing reads older ones).
- Tests: hiscores JSON parsing, TOTP (RFC 6238 vector), tracker.json read/write.
