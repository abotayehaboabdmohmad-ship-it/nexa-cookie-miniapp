#!/usr/bin/env python3
"""Telegram bot launcher for Cookie Mini App. Token only from env/secure connector."""
import hashlib, hmac, json, os, time, urllib.request, urllib.parse

TOKEN = os.environ.get("BOT_TOKEN", "")
MINIAPP_URL = os.environ.get("MINIAPP_URL", "")
AUTH_SECRET = os.environ.get("MINIAPP_AUTH_SECRET", "")

def signed_url(user_id):
    if not MINIAPP_URL:
        return ""
    if not AUTH_SECRET or not user_id:
        return MINIAPP_URL
    exp = int(time.time()) + 86400
    sig = hmac.new(AUTH_SECRET.encode(), f"{user_id}.{exp}".encode(), hashlib.sha256).hexdigest()
    sep = "&" if "?" in MINIAPP_URL else "?"
    return f"{MINIAPP_URL}{sep}auth={user_id}.{exp}.{sig}"

def api(method, **params):
    data = urllib.parse.urlencode({k: json.dumps(v) if isinstance(v, (dict, list)) else v
                                   for k, v in params.items() if v is not None}).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TOKEN}/{method}", data=data)
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read())

def main():
    if not TOKEN:
        raise SystemExit("BOT_TOKEN missing: enter it via secure card/connector, never chat.")
    me = api("getMe")["result"]
    print(f"Bot @{me.get('username')} polling; miniapp={'set' if MINIAPP_URL else 'missing'}", flush=True)
    offset = 0
    while True:
        try:
            updates = api("getUpdates", offset=offset, timeout=25).get("result", [])
            for u in updates:
                offset = u["update_id"] + 1
                msg = u.get("message") or {}
                chat = (msg.get("chat") or {}).get("id")
                user_id = (msg.get("from") or {}).get("id") or chat
                text = msg.get("text", "")
                if not chat:
                    continue
                if text.startswith("/start") or text.startswith("/app"):
                    kb = {"inline_keyboard": [[{"text": "🍪 Open Cookie Mini App",
                          "web_app": {"url": signed_url(user_id)}}]]} if MINIAPP_URL else None
                    api("sendMessage", chat_id=chat,
                        text="🍪 Cookie Checker Mini App\nCheck cookies, save links, manage tags/status/export.",
                        reply_markup=kb)
                elif text.startswith("/help"):
                    api("sendMessage", chat_id=chat, text="/start open mini app\n/app open mini app\n/help help")
        except Exception as e:
            print("poll error:", type(e).__name__, flush=True)
            time.sleep(3)

if __name__ == "__main__":
    main()
