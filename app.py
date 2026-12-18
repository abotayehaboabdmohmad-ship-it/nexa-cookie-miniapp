#!/usr/bin/env python3
"""Cookie Checker Telegram Mini App backend (stdlib only).

Security:
- Telegram WebApp initData HMAC validation when BOT_TOKEN is set.
- Per-user isolation in SQLite; DB file chmod 600.
- Cookie values are never logged or returned; only masked metadata.
- Link recheck is SSRF-guarded (http/https public hosts only).
"""
import hashlib, hmac, io, ipaddress, json, os, re, shutil, socket, sqlite3, subprocess, tempfile, time, zipfile
import urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
AUTH_SECRET = os.environ.get("MINIAPP_AUTH_SECRET", "")
ALLOW_DEMO = os.environ.get("ALLOW_DEMO", "0") == "1"
DB_PATH = Path(os.environ.get("COOKIE_MINIAPP_DB", ROOT / "data.db"))
BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
ADMIN_IDS = {int(x) for x in os.environ.get("ADMIN_IDS", "").split(",") if x.strip().isdigit()}
SERVICES = ["netflix", "generic"]  # src-only: My NetPass (Netflix) + generic cookies
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_ARCHIVE_FILES = 200
MAX_FILE_BYTES = 1024 * 1024
MAX_TOTAL_BYTES = 20 * 1024 * 1024
COOKIE_EXTS = (".txt", ".json", ".cookie", ".cookies")
NETFLIX_COOKIE_NAMES = {"netflixid", "securenetflixid", "nfvdid", "profilesnewsession"}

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
    if chosen == "netflix":
        return "netflix"
    blob = " ".join((c.get("domain","") + " " + c.get("name","")).lower() for c in cookies)
    hints = {"netflix": "netflix"}  # src is My NetPass/Netflix only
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
               "Cookie values are not stored or logged.")
    return {"verdict": verdict, "service": svc, "summary": summary, "cookies": meta}

def check_netflix_cookies_text(filename, text):
    """Netflix-only masked verdict for one cookie file's text. No values returned."""
    cookies = parse_cookies(text)
    now = int(time.time())
    nf = []
    for c in cookies:
        name = (c.get("name") or "").strip()
        domain = (c.get("domain") or "").lower()
        if "netflix" in domain or name.lower() in NETFLIX_COOKIE_NAMES:
            exp = c.get("expires")
            try:
                exp_i = int(float(exp)) if exp not in (None, "", 0, "0") else None
            except Exception:
                exp_i = None
            nf.append({"name": name, "domain": c.get("domain", ""),
                       "value_masked": mask(c.get("value", "")),
                       "expires": exp_i, "expired": bool(exp_i and exp_i < now)})
    if not cookies or not nf:
        verdict = "unknown"
    elif all(c["expired"] for c in nf):
        verdict = "expired"
    else:
        verdict = "valid"
    return {"file": filename, "verdict": verdict, "cookies": len(cookies),
            "netflix_cookies": len(nf),
            "expired_netflix_cookies": sum(1 for c in nf if c["expired"]),
            "masked": nf[:20]}

def _safe_name(name):
    return os.path.basename(str(name).replace("\\", "/")) or "file"

def _check_entries(entries):
    """entries: list of (name, bytes). Enforces limits, returns result dict."""
    results, total = [], 0
    for name, data in entries[:MAX_ARCHIVE_FILES]:
        total += len(data)
        if total > MAX_TOTAL_BYTES:
            results.append({"file": _safe_name(name), "verdict": "unknown",
                            "error": "archive uncompressed size limit exceeded",
                            "cookies": 0, "netflix_cookies": 0, "masked": []})
            break
        if len(data) > MAX_FILE_BYTES:
            results.append({"file": _safe_name(name), "verdict": "unknown",
                            "error": "file too large (1MB limit)",
                            "cookies": 0, "netflix_cookies": 0, "masked": []})
            continue
        text = data.decode("utf-8", "ignore")
        results.append(check_netflix_cookies_text(_safe_name(name), text))
    counts = {v: sum(1 for r in results if r["verdict"] == v)
              for v in ("valid", "expired", "unknown")}
    lines = ["Netflix cookie check (masked, no cookie values)",
             f"valid={counts['valid']} expired={counts['expired']} unknown={counts['unknown']} total={len(results)}", ""]
    for r in results:
        lines.append(f"{r['file']} | {r['verdict']} | cookies={r.get('cookies',0)} "
                     f"netflix={r.get('netflix_cookies',0)}"
                     + (f" | {r['error']}" if r.get("error") else ""))
        for m in r.get("masked", []):
            lines.append(f"  {m['name']} | {m['domain'] or '-'} | {m['value_masked']} | "
                         f"{'expired' if m['expired'] else 'ok'}")
    return {"summary": counts, "total": len(results), "files": results,
            "results_txt": "\n".join(lines),
            "note": "valid = Netflix cookie present and not past its expiry date; "
                    "cookie values are never stored or returned."}

def process_upload(filename, data):
    """Check an uploaded ZIP/RAR/TXT/JSON cookie file. Safe: no extraction to
    disk for ZIP, no path traversal, size/count limits, no code execution."""
    if len(data) > MAX_UPLOAD_BYTES:
        return {"error": "upload too large (10MB limit)"}
    name = _safe_name(filename or "upload")
    ext = os.path.splitext(name)[1].lower()
    if ext == ".zip":
        try:
            zf = zipfile.ZipFile(io.BytesIO(data))
        except Exception:
            return {"error": "invalid ZIP file"}
        infos = [i for i in zf.infolist() if not i.is_dir()]
        if len(infos) > MAX_ARCHIVE_FILES:
            return {"error": f"too many files in archive ({len(infos)} > {MAX_ARCHIVE_FILES})"}
        if sum(i.file_size for i in infos) > MAX_TOTAL_BYTES:
            return {"error": "archive uncompressed size limit exceeded"}
        entries = []
        for i in infos:
            base = _safe_name(i.filename)
            if not base.lower().endswith(COOKIE_EXTS):
                continue
            if i.file_size > MAX_FILE_BYTES:
                entries.append((base, b"x" * (MAX_FILE_BYTES + 1)))
                continue
            try:
                entries.append((base, zf.read(i)))
            except Exception:
                entries.append((base, b""))
        if not entries:
            return {"error": "no .txt/.json cookie files inside ZIP"}
        return _check_entries(entries)
    if ext == ".rar":
        tool = shutil.which("7z") or shutil.which("unrar") or shutil.which("bsdtar")
        if not tool:
            return {"error": "RAR not supported on this server yet - send ZIP, TXT or JSON"}
        with tempfile.TemporaryDirectory() as td:
            arc = os.path.join(td, "upload.rar")
            out = os.path.join(td, "out"); os.makedirs(out)
            with open(arc, "wb") as fh:
                fh.write(data)
            if os.path.basename(tool) == "7z":
                cmd = [tool, "x", "-y", f"-o{out}", arc]
            elif os.path.basename(tool) == "unrar":
                cmd = [tool, "x", "-y", "-o+", arc, out + os.sep]
            else:
                cmd = [tool, "-xf", arc, "-C", out]
            try:
                subprocess.run(cmd, timeout=60, capture_output=True, check=False)
            except Exception:
                return {"error": "could not extract RAR"}
            entries, base = [], os.path.realpath(out)
            for root, dirs, files in os.walk(out):
                dirs[:] = [d for d in dirs if not os.path.islink(os.path.join(root, d))]
                for fn in files:
                    fp = os.path.join(root, fn)
                    if os.path.islink(fp) or not os.path.realpath(fp).startswith(base):
                        continue
                    if not fn.lower().endswith(COOKIE_EXTS):
                        continue
                    if len(entries) >= MAX_ARCHIVE_FILES:
                        return {"error": f"too many files in archive (> {MAX_ARCHIVE_FILES})"}
                    with open(fp, "rb") as fh:
                        entries.append((fn, fh.read(MAX_FILE_BYTES + 1)))
            if not entries:
                return {"error": "no .txt/.json cookie files inside RAR"}
            return _check_entries(entries)
    if ext in COOKIE_EXTS or ext == "":
        return _check_entries([(name, data)])
    return {"error": "unsupported file type - send ZIP, RAR, TXT or JSON"}

def parse_multipart(body, content_type):
    """Minimal multipart/form-data parser. Returns [(filename, bytes), ...]."""
    m = re.search(r"boundary=([^;]+)", content_type or "")
    if not m:
        return []
    boundary = m.group(1).strip().strip('"').encode()
    parts = []
    for chunk in body.split(b"--" + boundary):
        if b"\r\n\r\n" not in chunk:
            continue
        head, data = chunk.split(b"\r\n\r\n", 1)
        fm = re.search(rb'filename="([^"]*)"', head)
        if not fm or not fm.group(1):
            continue
        if data.endswith(b"\r\n"):
            data = data[:-2]
        parts.append((fm.group(1).decode("utf-8", "ignore"), data))
    return parts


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
            return self.send_json({"ok": True, "app": "cookie-miniapp", "version": 2, "upload_progress": True})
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
        if path == "/api/check-file":
            # Stateless masked check: no cookie values stored/returned, so it
            # must work from the static Telegram menu button too. That button
            # cannot carry the per-user signed auth from /start, and Render
            # has no BOT_TOKEN to validate initData. Links stay auth-only.
            user = self.user()
            n = int(self.headers.get("Content-Length") or 0)
            if n > MAX_UPLOAD_BYTES + 1024 * 1024:
                return self.send_json({"error": "upload too large (10MB limit)"}, 413)
            body = self.rfile.read(n) if n else b""
            ctype = self.headers.get("Content-Type", "")
            if "multipart/form-data" in ctype:
                parts = parse_multipart(body, ctype)
                if not parts:
                    return self.send_json({"error": "no file in upload"}, 400)
                # merge multiple uploaded files into one report
                merged = {"summary": {"valid": 0, "expired": 0, "unknown": 0},
                          "total": 0, "files": [], "results_txt": ""}
                texts = []
                for fname, data in parts[:20]:
                    r = process_upload(fname, data)
                    if "error" in r:
                        merged["files"].append({"file": _safe_name(fname), "verdict": "unknown",
                                                "error": r["error"], "cookies": 0,
                                                "netflix_cookies": 0, "masked": []})
                        merged["summary"]["unknown"] += 1; merged["total"] += 1
                        texts.append(f"{_safe_name(fname)} | unknown | {r['error']}")
                    else:
                        for k in merged["summary"]:
                            merged["summary"][k] += r["summary"][k]
                        merged["total"] += r["total"]; merged["files"] += r["files"]
                        texts.append(r["results_txt"])
                merged["results_txt"] = "\n\n".join(texts)
                merged["note"] = ("valid = Netflix cookie present and not past its expiry "
                                  "date; cookie values are never stored or returned.")
                return self.send_json(merged)
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            fname = (q.get("filename", ["upload.txt"])[0])
            r = process_upload(fname, body)
            return self.send_json(r, 400 if "error" in r else 200)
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
