# OSRS Listing Generator

A local web app that analyzes Old School RuneScape (OSRS) account screenshots and generates an Eldorado.gg-style listing: a stat-packed title, a one-sentence description with a fixed handover/terms footer, and the screenshots to attach (with any skills you chose to black out).

Runs on Claude Sonnet 5 through a Cloudflare Worker proxy.

The app never talks to the Anthropic API directly. Instead, it forwards requests to a Cloudflare Worker proxy that holds the Anthropic API key as an encrypted secret. Your local machine only needs the proxy URL and a shared secret.

## How it works

```
Browser  →  Local Express server  →  Cloudflare Worker proxy  →  Anthropic API
```

- The Anthropic API key lives only on the Cloudflare Worker.
- Your local `.env` contains the proxy URL and a shared secret password.
- Screenshots are uploaded to the local server, base64-encoded, wrapped into an Anthropic messages request, and sent to the proxy.

## Prerequisites

- Node.js 18 or later (needs native `fetch`)
- A deployed Cloudflare Worker proxy (see `CLOUDFLARE_SETUP.md` for that side of things)
- The proxy URL and shared secret from that deployment

## Setup

1. Clone the repo:
   ```
   git clone https://github.com/<your-username>/osrs-listing-generator.git
   cd osrs-listing-generator
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Copy the example environment file:
   ```
   cp .env.example .env
   ```

4. Open `.env` and fill in:
   - `PROXY_URL` — your Cloudflare Worker URL, for example `https://osrs-proxy.your-subdomain.workers.dev`
   - `PROXY_SECRET` — the long random string you configured on the Worker as the `PROXY_SECRET` secret

5. Start the app:
   ```
   npm start
   ```

6. Open http://localhost:3000 in your browser.

## How to use

0. Optional, with `ACCOUNTS_DIR` set (see **Account folders** below): tick one or more accounts under **Account folders** and press **Start**. Each account loads in turn with its screenshots, name, type and ban history, and opens the card builder for redacting; **Done, generate & next** starts its listing in the background and loads the next account.
1. Optionally type the OSRS account name. Skill levels are then pulled from the official hiscores and trusted over the screenshots. The name is never shown in the listing.
2. Drag screenshots onto the drop zone, or click to browse. Any combination works: stats panel, bank, gear, quest log, achievements, overview page, collection log, clue scroll progress, etc.
3. Pick the options that apply:
   - **Account type** — Auto works it out: with an account name, from the official hiscores (the most specific of the ultimate / hardcore / ironman boards whose total XP still matches the main board, so a dead HCIM counts as Ironman and a de-ironed account as Main); without one, the model decides from the screenshots. Main / Ironman / HCIM / UIM force it: the title leads with the type (for example `1007 Total Level Hardcore Ironman | HCIM | ...`) and the description calls it that kind of account.
   - **Ban history** — Clean (default) puts `✅ Clean account, no bans` at the top of the footer; Had a ban before leaves it out.
   - **Login method** — picks the handover lines in the footer. Legacy email lists the login email and legacy password; Jagex Launcher lists email, password, and authenticator key; **Jagex, email 2FA** (no authenticator on the account) lists email and password and says login codes come by email. With email 2FA the secret key is left out of the footer, the delivery note and the buyer handover message (even when the folder's `.txt` has one), and the Orders page's **Copy handover** does the same for accounts listed that way. The last choice is remembered.
   - **Title / Description emojis** — toggle emojis on or off for each.
   - **Gear** (side tab) — tick items the account actually has. These override anything the model might misread. The ★ Title pill forces an item into the title.
4. Optionally black out skills. Click **Redact skills** on a stats-tab preview:
   - The first time, drag one box from the top-left corner of the Attack cell to the bottom-right corner of the Sailing cell (bottom-right of the grid). The grid is remembered in your browser for later screenshots.
   - Click skill names to black out their cells, or drag anywhere on the image to draw a box. Undo and Clear all are available.
   - **Save image** downloads the redacted PNG. **Apply to upload** swaps the redacted image in for the original, so the model never sees the hidden skills. They are also removed from any hiscores data and the model is told not to mention them.
5. Click **Generate Listings**.
6. Copy the **Title** and the **Description** (editable before copying). With Eldorado set up, these live in the **Publish to Eldorado** panel instead (see below). The description is a fixed sentence (`Great foundation for a main account / an ironman account / a hardcore ironman account / an ultimate ironman account with many skills trained and resources banked.`, using the forced or detected account type) followed by the fixed footer: handover details (per login method) and terms and conditions. The same footer is used for every account type.
7. Under the description, **Images to upload with the listing** shows each screenshot as the model saw it, with a **Save image** button.
8. **Only redacted screenshots can go on the listing card**, so an unredacted skills or overview shot never ends up in a listing image. In the card builder, unredacted screenshots show **Redact** and **Already redacted** (for a screenshot you blacked out before it got here; a file name containing "redact" is marked that way automatically). Click **Build listing card** (next to Generate; works as soon as screenshots are uploaded) to combine them into one OSRS-style framed image: stone border, afkVault logo next to the title, yellow tags, optional "Member till" date and price, your chosen screenshots side by side (up to 3, redacted ones pre-selected and used as redacted), and a faded afkVault watermark over the panel. Opacity slider and tags are remembered in your browser. **Save image** downloads the PNG.
9. After the sale, open **Buyer handover message** (under the option pills), paste the 2FA secret key (not needed with email 2FA), and hit **Copy message**. The RSN fills in from the account name box.
10. Hit **Clear** to reset and run another account.

## Account folders (optional)

Keep one folder per account you want to list inside a main folder, and point the app at it on the **Settings** page (**Browse…** opens the Windows folder picker; **Save** applies it right away, no restart). Settings writes it to `.env`, so this works too:

```
ACCOUNTS_DIR=C:\Users\you\Desktop\Accounts
```

The Listed and Sold folders can be picked there as well (`LISTED_DIR`, `SOLD_DIR`); left empty they default to `Listed` inside the accounts folder and `Sold` next to it. Settings only opens on the PC running the app, not from other devices on your network.

- **Folder name** = the account name (RSN), optionally followed by ` - <tag>` suffixes, in any order:
  - type: `hcim` or `hc` (HCIM), `uim`, `im` / `iron` (Ironman), `main`. No type tag = Auto (worked out from the hiscores).
  - `temp`: the account had a temporary ban, so Ban history is set to **Had a ban before**.
  - Examples: `Zezima`, `Zezima - hc`, `Zezima - hc - temp`.
- **Inside each folder**: the screenshots (png / jpg / webp, loaded in file-name order) and one `.txt` file with an `email:password:key` line. Any name works (for example an EternalFarms `accounts-export-....txt`); the first valid line is used.
- Tick accounts under **Account folders** and press **Start** to queue them. The first loads (screenshots unredacted, account name, type and ban history from the folder name) with the card builder open: **Redact** the skills and overview screenshots (or **Already redacted**), then **Done, generate & next**. That account generates in the background from a snapshot of the page (its screenshots, redactions, pills, gear and emoji settings) while the next account loads, so the model never sees hidden skills. The **queue bar** shows "Account 3 of 10", a progress strip with one segment per account, and a chip per account: click a **Ready** one to review it in the publish panel (edits are kept per account while you switch), click an **Error** one to retry. **Next account** and **Clear published** tidy the queue.
- After a successful publish the folder is moved to `ACCOUNTS_DIR\Listed\`, or to `LISTED_DIR` if you set one in `.env` (any folder, any drive; ` (2)` is added if the name is taken), so the picker only shows accounts still to list. **Reload** re-reads the main folder.

## Publishing to Eldorado (optional)

With Eldorado seller API credentials in `.env`, every generated listing opens straight into a **Publish to Eldorado** panel in the results, already filled in. It builds the listing card, uploads it as the offer's main image, creates the listing as an OSRS account offer, and pauses it straight away so you can check it before it goes live.

1. On Eldorado, open **Dashboard → Seller API** and generate credentials. The client secret is shown only once.
2. Add them to `.env` and restart the app:
   ```
   ELDORADO_CLIENT_ID=...
   ELDORADO_CLIENT_SECRET=...
   ```
3. Generate a listing; the panel appears with the title and description (both editable). Enter a **price**. Everything else is filled in from the listing: type, login method, and the exact total level, combat level, quest points and pet count (from the hiscores, the model's read of the screenshots, or combat worked out from visible skill levels), which set Eldorado's brackets. Typing an exact number updates its bracket. Fields outlined in amber are best guesses (Regular, 0-99 QP and exact quest points 0, 0 pets and exact pets 0) because nothing in the listing said otherwise; red ones still need picking.
4. With account folders (see **Account folders** above), the login, password and 2FA key fill in from the folder's `.txt` file; the key also goes on the `2FA Secret Key:` line of the **Buyer handover message**. Otherwise type them in.
   Fill in the delivery details (account login and password, email, additional info) for **Instant** delivery: Eldorado treats Instant as automatic delivery and refuses it without them. To deliver by hand instead, leave them empty and pick a delivery time of 20 minutes or longer. They go straight to Eldorado, are never written to disk, and are wiped when the dialog closes. Additional info starts as the buyer handover message.
5. The **Main image** is the listing card, built automatically from your redacted screenshots, titled "<total> Total Level <type>". No price is printed on it, since prices change on Eldorado (type one in the card builder if you want it). **Edit card** opens the card builder (**Use this card** hands it back); **Use a file instead** picks any image. Eldorado requires a main image. **More images** lists the screenshots to upload after the card, as-is: the bank screenshot is ticked automatically (the model's read of it, or "bank" in the file name), and an unredacted skills / overview screenshot can't be ticked.
6. Click **Create offer (paused)**, check the offer on Eldorado (add more images if you like), then resume it there. Images go through the same upload endpoint Eldorado's own sell form uses; it is not part of the documented seller API, so if Eldorado changes it the panel shows the upload error. Clear or a new Generate wipes the delivery details.

There is no Eldorado sandbox: every publish creates a real offer on your account.

The app only uses information visible in your screenshots or returned by the hiscores. Numbers are reported exactly or omitted; nothing is rounded up or invented. If a number looks off, open the **Debug** panel under the listing to see what the model claims to have read.

## Offers manager

With Eldorado set up, the **Offers** link at the top opens a page with all your account offers on Eldorado:

- The list is the 24/7 Worker's copy (read hourly and updated with your changes here), so opening the page costs no Eldorado requests. **Refresh** reads Eldorado now.

- **Search**, filter by state (Active / Paused) or **Listed 14+ days**, and sort by days listed or price. Days listed come from the 24/7 Worker's records.
- Per offer: change the **price** (type it, then Save or Enter), **Pause / Resume**, **Edit** the title and description, **Delete** (click twice to confirm).
- Editing text keeps everything else: the app reads the offer and its delivery details, changes only the title and description, sends the rest back as it was, then reads it again and warns you if anything else changed.
- **Bulk**: tick offers (or the header box for all shown) to pause, resume or delete them together, or change their prices by - %, + %, - $, + $ or set a price: **Preview** shows the new prices, **Apply prices** saves them one by one.
- **Market**: Eldorado has no market value for OSRS accounts, so each offer is compared with other sellers' live listings of the same type, total-level bracket and combat bracket (your own listings left out): the median, how many listings, and the middle half of their prices. Fewer than 3 matches widens it to type + total bracket, marked **rough**. The % gap is only highlighted for close matches with 10+ listings; otherwise it says **few listings**. **Use median** fills the price box (press Save to apply).
- **Listed / expires**: days listed (the earlier of when the 24/7 Worker first saw the offer and its expiry date minus 21 days) and how long until the offer expires. **Expiring soon** filters to offers expiring within 3 days. Eldorado's API can't renew offers, so renew those on the site.
- **Auto-drop** (opt-in per offer): from 14 days listed, -5% every 7 days, never below 75% of the price it had when you ticked it. The 24/7 Worker applies it (checked hourly) and posts each drop to #price-drops. A price you lowered yourself below the schedule is left alone.

## Eldorado rate limit

Eldorado limits how many requests your account can make, but doesn't say how many. To stay under it, the 24/7 Worker is the only thing that reads your orders and offers: it keeps copies the app shows (Orders page, folder sync, Stats, Reviews, Offers), and the app tells it about changes you make. One login is shared by the Worker and both PCs. After a "Quota exceeded" everything pauses Eldorado calls for 15 minutes (longer if Eldorado asks). Every request is counted per 5 minutes (Worker and each PC); the Settings setup check shows the last hour and how many requests came before each rate-limit hit.

## Stats

The **Stats** link at the top shows your account sales from Eldorado: totals, revenue (all time, last 7 and 30 days), average price, revenue per week (hover a bar for details, or **Show as table**), and breakdowns by account type and total-level bracket. Sales under $5 (e.g. $0.50 logins) are counted separately as small items. **Days to sell** fills in as accounts listed through the app sell (from their `listing.json` and `sale.json`).

## Reviews

The **Reviews** link at the top shows buyer feedback on your account sales: positive % (all time and last 30 days), negative count, how many sales got reviewed, the tags buyers picked, reviews by account type, and every review with its message (filter to negative only, with a message, or rating changed). New reviews also go to Discord (see `#reviews` below).

## Orders and the Sold folder

The **Orders** link at the top lists your Eldorado sales (Open / Completed / Canceled / All), each with the account folder it belongs to:

- **Copy handover** copies the buyer handover message with the account's RSN and the 2FA key from its folder's `.txt`. Paste it in the buyer's chat on Eldorado.
- **Mark delivered** appears for orders still waiting on you (manual delivery). Instant-delivery orders are delivered by Eldorado itself.
- **Sold folder**: when you publish, the account's folder gets a `listing.json` with its offer ID. Every hour while the app is open (and a minute after it starts), the app checks your orders: a sold account moves from Listed to **Sold** (next to the Listed folder, or `SOLD_DIR` in `.env`) with a `sale.json` (price, date, order); a canceled order moves it back to Listed. **Sync folders now** does it on demand.
- Folders listed before this existed have no `listing.json`: for sales in the last 14 days, pick the folder under **Account folder** and press **Link** once.
- **Backup**: the same hourly sync sends every Listed and Sold folder's `listing.json` / `sale.json` (offer ids, titles, prices, dates; never screenshots or logins) to the Worker when they changed. It keeps the latest copy per PC and one per day for 30 days. To get them back:
  ```
  npm run backup -- list
  npm run backup -- pull
  npm run backup -- restore backups\backup_<PC>_latest.json
  npm run backup -- restore backups\backup_<PC>_latest.json --apply
  ```
  `pull` takes a key from `list` (default: this PC's latest). `restore` shows what it would write; `--apply` writes only `.json` files that are missing (it never overwrites), recreating gone folders with just their records so Orders and Stats keep their history.

## Discord alerts (optional)

Seven channels, one webhook each (channel settings > Integrations > Webhooks > New Webhook > Copy Webhook URL):

| Channel | What | Sent by |
|---|---|---|
| `#listed` | Every offer the app creates, with the listing card, type, total level, price, delivery and offer ID | the app, while it runs |
| `#price-drops` | Each auto price drop: old and new price, days listed, floor (set `DISCORD_WEBHOOK_PRICE_DROPS` as a Worker secret; until then they go to #summary) | the Worker, 24/7 |
| `#errors` | Publish failed, offer left live (@here), folder not moved, no login details sent; Eldorado rejecting the API credentials or credentials about to expire; an offer expiring within 2 days | the app and the Worker |
| `#sales` | New orders, cancellations | the Worker, 24/7 |
| `#completed` | Completed orders (funds released) (go to `#sales` until `DISCORD_WEBHOOK_COMPLETED` is set) | the Worker, 24/7 |
| `#disputes` | Disputes, with @here and the reason (go to `#sales` until this webhook is set) | the Worker, 24/7 |
| `#reviews` | New buyer reviews with their tags and message, @here on a negative one, and ratings that change later (go to `#sales` until `DISCORD_WEBHOOK_REVIEWS` is set) | the Worker, 24/7 |
| `#summary` | Once a day: listed / sold / revenue in the last 24h, sold this week, offers on Eldorado, account folders (waiting / Listed / Sold, sent by the app), accounts listed 14+ days with no sale, offers expiring within 3 days | the Worker, 24/7 |

No login details, 2FA keys or buyer information are ever posted.

**App side**: add to `.env` and restart:
```
DISCORD_WEBHOOK_LISTED=https://discord.com/api/webhooks/...
DISCORD_WEBHOOK_ERRORS=https://discord.com/api/webhooks/...
```

**Worker side (24/7)**: the Cloudflare Worker checks Eldorado every 5 minutes. From the `worker` folder:
1. `npx wrangler login` (opens the browser to log in to Cloudflare).
2. `npx wrangler kv namespace create STATE`, then paste the `id` it prints into `wrangler.toml` (replacing `PASTE_KV_NAMESPACE_ID_HERE`).
3. In `wrangler.toml`, set `TIMEZONE` (e.g. `Europe/London`), `SUMMARY_HOUR` (24h) and `ELDORADO_CREDS_EXPIRE` (the expiry date shown on the Seller API page, `YYYY-MM-DD`).
4. Set the secrets; each command asks you to paste the value:
   ```
   npx wrangler secret put ELDORADO_CLIENT_ID
   npx wrangler secret put ELDORADO_CLIENT_SECRET
   npx wrangler secret put DISCORD_WEBHOOK_SALES
   npx wrangler secret put DISCORD_WEBHOOK_DISPUTES
   npx wrangler secret put DISCORD_WEBHOOK_PRICE_DROPS
   npx wrangler secret put DISCORD_WEBHOOK_COMPLETED
   npx wrangler secret put DISCORD_WEBHOOK_REVIEWS
   npx wrangler secret put DISCORD_WEBHOOK_SUMMARY
   npx wrangler secret put DISCORD_WEBHOOK_ERRORS
   ```
5. `npx wrangler deploy`.

The first run only remembers the orders and offers that already exist (no flood of old sales). To test without waiting, send a POST to `<worker url>/alerts/run?summary=1` with the `X-Proxy-Secret` header: it runs a check and posts the daily summary now.

## Security notes

- The Anthropic API key is **never** stored on this machine. It lives only on the Cloudflare Worker as an encrypted secret.
- The local `.env` file contains only the proxy URL and the shared secret password.
- `.env` is gitignored so it will never be committed. It may also hold the Eldorado seller API client ID and secret.
- Eldorado delivery details typed into the publish panel are passed straight to Eldorado and never logged or stored.
- Account folders stay where you put them; the server reads the screenshots and the `.txt` login file on request and never logs or copies them. `accounts*.txt` and `login*.txt` are gitignored in case one ends up in the project folder.
- Uploaded screenshots are held in memory during the request and are not written to disk.

## Troubleshooting

- **"Proxy authentication failed"** — your `PROXY_SECRET` in `.env` does not match the one set on the Cloudflare Worker. Regenerate or re-copy it.
- **"Could not reach the proxy"** — check `PROXY_URL` in `.env`. It should be the full `https://...workers.dev` URL, no trailing slash, no `/generate` suffix.
- **"Eldorado rejected the API credentials"** — the client ID/secret in `.env` is wrong, expired, or revoked. Generate new ones on the Seller API page.
- **No Publish to Eldorado panel** — `ELDORADO_CLIENT_ID` or `ELDORADO_CLIENT_SECRET` is missing from `.env`, or the app wasn't restarted after adding them.
- **Server starts but generation fails silently** — check the terminal running `npm start` for error logs.

## Tests

`npm test` runs offline checks for editing an offer's text and marking an order delivered (two Eldorado calls not yet tried on the live account), the Worker's reviews feed and backup store, the folder backup and restore, the Reviews page numbers, and the Settings page's `.env` editing (on a scratch copy, never the real `.env`). The tests swap `fetch` for a fake Eldorado (`test/helpers/fake-eldorado.js`) that refuses every other host, so nothing reaches Eldorado or Discord. When `docs/eldorado-seller-swagger.json` is present, the fake also checks each request body against Eldorado's own schema.

## Project layout

```
osrs-listing-generator/
├── .env.example
├── .gitignore
├── package.json
├── server.js              Express server: prompt, hiscores lookup, quadrant crops, footer, proxy call
├── eldorado.js            Eldorado seller API client: token cache, offer payload, create + pause
├── discord.js             Discord webhooks from the app (#listed, #errors)
├── orders.js              Matches sales to account folders; hourly Listed -> Sold sync
├── market.js              Competitor price check for the Offers page
├── stats.js               Sales stats for the Stats page, buyer reviews for the Reviews page
├── settings.js            Settings page: folder paths in .env, Windows folder picker
├── scripts/backup.js      npm run backup: list / pull / restore the folder record backups
├── folders.js             ACCOUNTS_DIR account folders: name/type/ban from the folder name, screenshots, the .txt login file, move to Listed
├── data/
│   └── eldorado-osrs.json OSRS account builds and required offer attributes on Eldorado
├── start.bat / update.bat Windows helpers: launch the app / git pull latest
├── public/
│   ├── index.html         Single-page UI
│   ├── style.css          Dark OSRS-flavored theme
│   ├── app.js             Frontend logic: uploads, options, gear drawer, results
│   ├── eldorado.js        Publish to Eldorado panel
│   ├── offers.html/.js    Offers manager page
│   ├── orders.html/.js    Orders page (handover message, mark delivered, folder links)
│   ├── stats.html/.js     Stats page
│   ├── reviews.html/.js   Reviews page
│   ├── settings.html/.js  Settings page (account folder paths)
│   ├── handover.js        Buyer handover message template (shared)
│   └── redact.js          Skill blackout tool (calibrated skills grid + free-hand boxes)
├── worker/
│   ├── worker.js          Cloudflare Worker: Claude proxy + cron entry point
│   ├── alerts.js          24/7 Discord alerts from Eldorado (sales, disputes, reviews, daily summary)
│   ├── backup.js          Stores the app's folder record backups in KV
│   └── wrangler.toml      Worker deployment config
└── README.md
```

## License

Personal use. No warranty.
