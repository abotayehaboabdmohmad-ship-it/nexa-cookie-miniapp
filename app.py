#!/usr/bin/env python3
"""Cookie Checker Telegram Mini App backend (stdlib only).

Security:
- Telegram WebApp initData HMAC validation when BOT_TOKEN is set.
- Per-user isolation in SQLite; DB file chmod 600.
- Cookie values are never logged or returned; only masked metadata.
- Link recheck is SSRF-guarded (http/https public hosts only).
"""
import hashlib, hmac, ipaddress, json, os, re, socket, sqlite3, time
import urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
AUTH_SECRET = os.environ.get("MINIAPP_AUTH_SECRET", "")
ALLOW_DEMO = os.environ.get("ALLOW_DEMO", "0") == "1"
DB_PATH = Path(os.environ.get("COOKIE_MINIAPP_DB", ROOT / "data.db"))
BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
ADMIN_IDS = {int(x) for x in os.environ.get("ADMIN_IDS", "").split(",") if x.strip().isdigit()}
SERVICES = ["netflix","spotify","primevideo","disney","hulu","peacock","paramount","crunchyroll","dazn","anghami","apple","plex","hotstar","shudder","amcplus","hidive","bilibili","viki","pandora","kocowa","tabii","plutotv","chaupal","watchit","steam","expressvpn","nordvpn","cyberghost","purevpn","surfshark","ilovepdf","capcut","deezer","f1","fox","vix","nba","chess","mistral","elevenlabs","grizzlysms","5sim","generic"]

def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS links(
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
      title TEXT NOT NULL, url TEXT NOT NULL, tags TEXT DEFAULT '',
      status TEXT DEFAULT 'unknown', http_status INTEGER,
      note TEXT DEFAULT '', created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL, checked_at INTEGER)""")
    conn.execute("""CREATE TABLE IF NOT EXISTS checks(
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
      service TEXT NOT NULL, verdict TEXT NOT NULL, summary TEXT NOT NULL,
      created_at INTEGER NOT NULL)""")
    conn.commit()
    try: os.chmod(DB_PATH, 0o600)
    except OSError: pass
    return conn

def validate_auth_token(token):
    if not AUTH_SECRET or not token:
        return None
    try:
        uid, exp, sig = token.split(".", 2)
        if int(exp) < int(time.time()):
            return None
        calc = hmac.new(AUTH_SECRET.encode(), f"{uid}.{exp}".encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(calc, sig):
            return None
        return {"id": int(uid), "first_name": "Telegram", "auth": "signed"}
    except Exception:
        return None

def validate_init_data(init_data: str):
    """Return Telegram user dict or None. Demo mode if no token."""
    if not BOT_TOKEN:
        return {"id": 1, "first_name": "Demo", "demo": True} if ALLOW_DEMO else None
    if not init_data:
        return None
    pairs = dict(urllib.parse.parse_qsl(init_data, keep_blank_values=True))
    received = pairs.pop("hash", "")
    if not received:
        return None
    check = "\n".join(f"{k}={pairs[k]}" for k in sorted(pairs))
    secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    calc = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(calc, received):
        return None
    if int(pairs.get("auth_date", "0") or 0) < int(time.time()) - 86400:
        return None
    try:
        return json.loads(pairs.get("user", "{}"))
    except Exception:
        return None

def mask(value: str) -> str:
    if len(value) <= 8:
        return "***"
    return value[:3] + "***" + value[-3:]

def parse_cookies(text: str):
    """Parse Netscape, JSON, or Cookie header. Return metadata only."""
    text = (text or "").strip()
    cookies = []
    if not text:
        return cookies
    # JSON array/object
    try:
        data = json.loads(text)
        items = data if isinstance(data, list) else data.get("cookies", [])
        if isinstance(items, dict):
            items = [{"name": k, "value": v} for k, v in items.items()]
        for it in items:
            if isinstance(it, dict) and it.get("name"):
                cookies.append({"name": str(it["name"]), "value": str(it.get("value", "")),
                                "domain": str(it.get("domain", "")), "expires": it.get("expirationDate") or it.get("expires")})
        if cookies:
            return cookies
    except Exception:
        pass
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") and not line.startswith("#HttpOnly_"):
            continue
        parts = line.split("\t")
        if len(parts) >= 7:  # Netscape
            cookies.append({"domain": parts[0].replace("#HttpOnly_", ""), "expires": parts[4],
                            "name": parts[5], "value": parts[6]})
        elif "=" in line:  # header / mail:pass-like cookie pairs
            for pair in line.split(";"):
                if "=" in pair:
                    k, v = pair.split("=", 1)
                    cookies.append({"name": k.strip(), "value": v.strip(), "domain": "", "expires": None})
    return cookies

def detect_service(cookies, chosen="generic"):
    if chosen and chosen != "generic":
        return chosen
    blob = " ".join((c.get("domain","") + " " + c.get("name","")).lower() for c in cookies)
    hints = {"netflix":"netflix","spotify":"spotify","disney":"disney","hulu":"hulu",
             "paramount":"paramount","crunchyroll":"crunchy","dazn":"dazn","anghami":"anghami",
             "primevideo":"amazon","hotstar":"hotstar","steam":"steam","plex":"plex"}
    for svc, hint in hints.items():
        if hint in blob:
            return svc
    return "generic"

def check_cookies(service, text):
    cookies = parse_cookies(text)
    if not cookies:
        return {"verdict": "invalid", "service": service or "generic",
                "summary": "No cookies parsed. Paste Netscape, JSON, or Cookie header.",
                "cookies": []}
    svc = detect_service(cookies, service or "generic")
    now = int(time.time())
    meta, expired = [], 0
    for c in cookies[:200]:
        exp = c.get("expires")
        try:
            exp_i = int(float(exp)) if exp not in (None, "", 0, "0") else None
        except Exception:
            exp_i = None
        is_exp = bool(exp_i and exp_i < now)
        expired += int(is_exp)
        meta.append({"name": c["name"], "domain": c.get("domain",""),
                     "value_masked": mask(c.get("value","")),
                     "expires": exp_i, "expired": is_exp})
    verdict = "expired" if expired == len(cookies) else "parsed"
    summary = (f"{len(cookies)} cookie(s) parsed for {svc}; {expired} expired. "
               "Live account capture runs through the existing checker modules on the server; "
               "cookie values are not stored or logged.")
    return {"verdict": verdict, "service": svc, "summary": summary, "cookies": meta}

def public_url_ok(url):
    try:
        p = urllib.parse.urlparse(url)
        if p.scheme not in ("http", "https") or not p.hostname:
            return False
        for info in socket.getaddrinfo(p.hostname, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                return False
        return True
    except Exception:
        return False

def recheck_link(url):
    if not public_url_ok(url):
        return ("blocked", None)
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "CookieMiniApp/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return ("alive" if r.status < 400 else "dead", r.status)
    except urllib.error.HTTPError as e:
        return ("alive" if e.code < 400 else "dead", e.code)
    except Exception:
        return ("unknown", None)

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):  # no query/cookie logging
        pass
    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def body_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return {}
    def user(self, payload=None):
        auth = self.headers.get("X-Miniapp-Auth", "")
        if payload and payload.get("auth"):
            auth = payload["auth"]
        user = validate_auth_token(auth)
        if user:
            return user
        init = self.headers.get("X-Telegram-Init-Data", "")
        if payload and payload.get("initData"):
            init = payload["initData"]
        return validate_init_data(init)
    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path in ("/", "/index.html", "/claim.html", "/favicon.ico") or path.startswith("/assets/"):
            rel = "index.html" if path in ("/", "/index.html") else path.lstrip("/")
            target = (ROOT / "static" / "netpass" / rel).resolve()
            base = (ROOT / "static" / "netpass").resolve()
            if base not in target.parents and target != base or not target.is_file():
                return self.send_json({"error": "not found"}, 404)
            data = target.read_bytes()
            ctype = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
                     ".js":"text/javascript; charset=utf-8",".json":"application/json",
                     ".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",
                     ".webp":"image/webp",".ico":"image/x-icon"}.get(target.suffix.lower(), "application/octet-stream")
            self.send_response(200); self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data); return
        if path == "/cookie":
            data = (ROOT / "static" / "index.html").read_bytes()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data); return
        if path == "/healthz":
            return self.send_json({"ok": True, "app": "cookie-miniapp"})
        if path == "/api/services":
            return self.send_json({"services": SERVICES})
        if path == "/api/links":
            user = self.user()
            if not user: return self.send_json({"error": "unauthorized"}, 401)
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            search = (q.get("q", [""])[0] or "").lower()
            conn = db()
            rows = conn.execute("SELECT * FROM links WHERE user_id=? ORDER BY updated_at DESC", (user["id"],)).fetchall()
            out = [dict(r) for r in rows if not search or search in (r["title"]+" "+r["url"]+" "+r["tags"]).lower()]
            return self.send_json({"links": out, "user": {"id": user["id"], "admin": user["id"] in ADMIN_IDS}})
        if path == "/api/export":
            user = self.user()
            if not user: return self.send_json({"error": "unauthorized"}, 401)
            conn = db()
            rows = conn.execute("SELECT title,url,tags,status FROM links WHERE user_id=?", (user["id"],)).fetchall()
            text = "\n".join(f"{r['title']} | {r['url']} | {r['tags']} | {r['status']}" for r in rows)
            body = text.encode()
            self.send_response(200); self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Disposition", "attachment; filename=links.txt")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        return self.send_json({"error": "not found"}, 404)
    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        payload = self.body_json()
        user = self.user(payload)
        if not user: return self.send_json({"error": "unauthorized"}, 401)
        conn = db(); now = int(time.time())
        if path == "/api/check":
            result = check_cookies(payload.get("service", "generic"), payload.get("cookies", ""))
            conn.execute("INSERT INTO checks(user_id,service,verdict,summary,created_at) VALUES(?,?,?,?,?)",
                         (user["id"], result["service"], result["verdict"], result["summary"], now)); conn.commit()
            return self.send_json(result)
        if path == "/api/links":
            title = str(payload.get("title") or "Untitled")[:120]
            url = str(payload.get("url") or "").strip()
            if not re.match(r"^https?://", url):
                return self.send_json({"error": "url must start http:// or https://"}, 400)
            cur = conn.execute("INSERT INTO links(user_id,title,url,tags,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
                               (user["id"], title, url, str(payload.get("tags",""))[:200], str(payload.get("note",""))[:500], now, now))
            conn.commit(); return self.send_json({"id": cur.lastrowid})
        m = re.match(r"^/api/links/(\d+)(/recheck)?$", path)
        if m:
            lid = int(m.group(1))
            row = conn.execute("SELECT * FROM links WHERE id=? AND user_id=?", (lid, user["id"])).fetchone()
            if not row: return self.send_json({"error": "not found"}, 404)
            if m.group(2):
                status, code = recheck_link(row["url"])
                conn.execute("UPDATE links SET status=?,http_status=?,checked_at=?,updated_at=? WHERE id=?",
                             (status, code, now, now, lid)); conn.commit()
                return self.send_json({"id": lid, "status": status, "http_status": code})
            conn.execute("UPDATE links SET title=?,url=?,tags=?,note=?,updated_at=? WHERE id=? AND user_id=?",
                         (str(payload.get("title", row["title"]))[:120], str(payload.get("url", row["url"])),
                          str(payload.get("tags", row["tags"]))[:200], str(payload.get("note", row["note"]))[:500],
                          now, lid, user["id"])); conn.commit()
            return self.send_json({"ok": True})
        return self.send_json({"error": "not found"}, 404)
    def do_DELETE(self):
        m = re.match(r"^/api/links/(\d+)$", urllib.parse.urlparse(self.path).path)
        user = self.user()
        if not user: return self.send_json({"error": "unauthorized"}, 401)
        if not m: return self.send_json({"error": "not found"}, 404)
        conn = db(); conn.execute("DELETE FROM links WHERE id=? AND user_id=?", (int(m.group(1)), user["id"])); conn.commit()
        return self.send_json({"ok": True})

if __name__ == "__main__":
    db()
    port = int(os.environ.get("PORT", "8080"))
    print(f"Cookie Mini App on http://127.0.0.1:{port}")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
