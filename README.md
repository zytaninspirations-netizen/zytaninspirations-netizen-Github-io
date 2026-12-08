# Zaytan Cafe Table Ordering - Setup Guide

Customers scan the table QR, order, and rate the food. The cashier sees the order on a web page
and on Telegram. The owner gets ratings and comments on Telegram.

## What is in this folder

| File | What it does |
|------|--------------|
| `index.html` | Customer menu + order + order tracking + rating (same page for all tables) |
| `cashier.html` | Cashier screen (sign-in, live orders, Accept / Served / Cancel, feedback list) |
| `tables.html` | Prints one QR poster per table (Table 1..10) |
| `config.js` | **The only file you edit**: cafe details, menu, Firebase keys, Worker link |
| `firebase.js` | Shared Firebase setup (do not edit) |
| `firestore.rules` | Security rules to paste into Firebase |
| `worker.js` | Cloudflare Worker that sends the Telegram messages |

So there are two screens, customer (`index.html`) and cashier (`cashier.html`), but they are one project.

---

## Step 1 - Firebase (free, no card)

1. Go to https://console.firebase.google.com and create a project (turn Google Analytics off).
2. **Build > Firestore Database > Create database** > choose *Production mode* and a nearby location.
3. **Firestore > Rules** tab: delete everything, paste the content of `firestore.rules`, press **Publish**.
4. **Build > Authentication > Get started > Email/Password > Enable**.
5. **Authentication > Users > Add user**: this is the cashier login (example: `cashier@yourcafe.com` + a strong password).
6. **Project settings (gear) > General > Your apps > Web (`</>`)**: register an app, then copy the `firebaseConfig` values into `config.js`.
7. **Authentication > Settings > Authorized domains**: add `yourname.github.io` (your GitHub Pages domain).

## Step 2 - Telegram bot

1. In Telegram open **@BotFather**, send `/newbot`, follow the steps, and copy the **token**.
2. The cashier opens your new bot and presses **Start** (the owner does too).
3. Get each chat id: send any message to the bot, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and find `"chat":{"id":123456789`.
   (Or message **@userinfobot** to see your id.)

## Step 3 - Cloudflare Worker (free)

1. https://dash.cloudflare.com > **Workers & Pages > Create > Worker** > name it `cafe-telegram` > Deploy.
2. **Edit code**: replace everything with `worker.js` > **Deploy**.
3. **Settings > Variables and Secrets**, add:
   - `BOT_TOKEN` (type **Secret**) = your bot token
   - `CASHIER_CHAT_ID` = cashier chat id
   - `OWNER_CHAT_ID` = owner chat id (can be the same number)
   - `ALLOWED_ORIGIN` = `https://yourname.github.io` (no slash at the end)
4. Copy the Worker address (`https://cafe-telegram.xxxx.workers.dev`) into `workerUrl` in `config.js`.

## Step 4 - GitHub Pages

1. Create a new repository (Public) and **Add file > Upload files**: upload everything in this folder
   (`index.html`, `cashier.html`, `tables.html`, `config.js`, `firebase.js`, `firestore.rules`, `worker.js`, `README.md`).
2. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
3. After about a minute your site is at `https://yourname.github.io/repo-name/`.

> Tip: never upload the bot token anywhere. It lives only in Cloudflare.

## Step 5 - Test checklist (10 tables, 10 items)

1. Open `https://yourname.github.io/repo-name/tables.html`, check the link in the box, then print or screenshot Table 5's QR.
2. Open `.../index.html?table=5` on a phone. The chip shows "Table 5".
3. Add items, check the total, press **Send order to cashier**.
4. On the cashier page (`.../cashier.html`) sign in. The order appears with a sound, and Telegram pings.
5. Press **Accept**. The customer phone changes to "Accepted".
6. Press **Mark served**. The customer sees "Rate us". Give stars + a comment.
7. Owner gets the rating on Telegram, and it shows in the cashier's **Feedback** tab.

## Common problems

- **"Setup not finished" banner**: Firebase keys are still `PASTE_...` in `config.js`.
- **Order will not send**: check the rules are published and the keys are correct (press F12 > Console).
- **Cashier cannot sign in**: the user must exist in Authentication > Users.
- **No Telegram message**: bot not started by that person, wrong chat id, or `ALLOWED_ORIGIN` does not exactly match your site.
- **Orders list says "Cannot read orders"**: the rules were not published, or you are not signed in.

## Limits (free plan)

Firestore free: 1 GiB storage, 50,000 reads and 20,000 writes a day. One busy cafe fits comfortably.

## Later upgrades

- Confirm / Served buttons inside Telegram.
- Firebase App Check against fake orders.
- Delete orders older than 30 days.
