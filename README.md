# Cookie Checker Telegram Mini App

Features:
- Check cookies: Netscape / JSON / Cookie header, Netflix/generic only (src-only, no other checker services), masked metadata, expiry verdict.
- Save/manage links: add, edit, delete, search, tags, note, status recheck, export.
- Telegram WebApp `initData` HMAC validation, per-user isolation, SQLite DB chmod 600.
- Cookie values are not stored/logged/returned.

## Run locally
```bash
cd ~/workspace/cookie-miniapp
PORT=8080 python3 app.py
# open http://127.0.0.1:8080 (demo user when BOT_TOKEN unset)
```

## Deploy
1. Deploy `app.py` + `static/` to any HTTPS host (Render/Railway/VPS). Set `PORT`.
2. Set env `BOT_TOKEN` from secure card/connector only, never chat.
3. Set env `MINIAPP_URL=https://your-host/` and optional `ADMIN_IDS=8550198013`.
4. Run bot: `BOT_TOKEN=... MINIAPP_URL=https://your-host/ python3 bot.py`
5. In @BotFather: Bot Settings → Menu Button / Mini App URL = `MINIAPP_URL`.

## Tests
```bash
python3 -m pytest tests -q
```

Src-only: My NetPass features + generic Cookie Checker + Save/Manage Links. No other checker services.

## Live deploy (2026-12-18)
- Bot: @hhhgbouybot (id 9207212183), token via custom.telegram-cookie-miniapp secure connector, local polling through surrogate (`launch_bot.py`, `watch_bot.sh`).
- Mini App: https://nexa-cookie-app.onrender.com/ (Render free image service srv-dcihak6gekts73f231c0, GHCR image built by GitHub Actions to bypass Render build-minutes block).
- Src integrated: netflix_activity.zip = My NetPass clone (access key, 3D card, claim/My Keys/chat) + Cookie Checker + Save/Manage Links section.
- Auth: bot /start issues signed login URL (MINIAPP_AUTH_SECRET); real bot token is not on Render. Menu button opens the app; signed /start button gives per-user link storage.
- Free Render filesystem is ephemeral: SQLite links reset on redeploy/restart. Paid disk or external DB needed for durable storage.

## Upload/progress fix (2026-12-18)
- Bug: static Telegram menu button cannot carry per-user signed auth from /start, and Render has no BOT_TOKEN to validate initData, so /api/check-file returned 401 from menu opens. JS also had no upload progress/error handling and stuck on "Checking files…".
- Fix: stateless masked /api/check-file works without auth (no values stored/returned; links remain auth-only), XHR upload progress bar with upload %/bytes, checking stage, 180s timeout, clear 401/413/network errors, selected-file list, 10MB/type precheck, miniapp.js?v=2 cache-bust.
- Live: healthz version 2 upload_progress true; unauth ZIP/TXT/JSON/RAR-path uploads 200 masked; deploy dep-dcijvm0u01pc73d5aj70.

## Archive limit / streaming progress fix (2026-12-18)
- Bug: 872-file Netflix ZIP rejected `too many files in archive (872 > 200)`, unknown 1.
- Fix: limits raised to 5000 cookie files/archive+request, 20000 entries, 25MB upload, 2MB/file, 100MB bounded uncompressed; compression-ratio (>200 over 10MB), symlink/encrypted-entry and capped streaming reads as zip-bomb guards. ZIP entries checked one-by-one (no whole-archive load); RAR preflight listing guards before extraction.
- Progress: `POST /api/check-file?stream=1` NDJSON stage/progress per file (`processed/total`, running valid/expired/unknown) then final masked result; UI bar shows upload % then `Checking file X/Y`. Download results .txt unchanged (masked).
- Proof: uploaded FREE_Netflix zip locally 872/872, valid 871, expired 1, unknown 0, 872 progress events; healthz version 3.

## Full result + Admin Panel keys (2026-12-18)
- Full result breakdown: total, valid, premium, premium 4K, ads, free, standard/basic/mobile, unknown plan, expired, unknown; plan + quality breakdown; per-file masked list with filter + pagination (50/page); download full results txt. Example: 5 Premium 4K + 2 Standard with ads shows counter 7, premium 5, 4K 5, ads 2.
- Plan/ads/free counted only from explicit capture metadata inside cookie files (Plan:/Quality:/Ads: or capture pipe/filename). Cookie alone cannot prove live plan, so files without capture show Unknown plan honestly.
- Admin Panel: `/admin` on website + 👑 Admin Panel button. Auth: signed bot /start button for ADMIN_IDS (8550198013) or ADMIN_PANEL_PASSWORD env login session. Generate 1-50 keys, label, expiry days, max uses; list masked/status; revoke. Plain key shown once, stored SHA-256 hashed only.
- User redeem: 🔑 Redeem access key card on main page, `POST /api/keys/redeem`, atomic use count, expiry/revoked/used checks, access token stored in browser.
- Storage: SQLite `access_keys` table, DB chmod 600. Render free filesystem ephemeral: keys/links may reset on redeploy/restart until paid disk/external DB. Set ADMIN_PANEL_PASSWORD + MINIAPP_AUTH_SECRET in Render env for password login/durable sessions; never in chat/code.
