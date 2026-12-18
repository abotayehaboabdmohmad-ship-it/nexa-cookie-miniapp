# Cookie Checker Telegram Mini App

Features:
- Check cookies: Netscape / JSON / Cookie header, service detect/select, masked metadata, expiry verdict.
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

Live account capture should be wired server-side to existing checker modules; this package intentionally does not store cookie values.
