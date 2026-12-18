#!/usr/bin/env python3
"""Cookie Checker Telegram Mini App backend (stdlib only).

Security:
- Telegram WebApp initData HMAC validation when BOT_TOKEN is set.
- Per-user isolation in SQLite; DB file chmod 600.
- Cookie values are never logged or returned; only masked metadata.
- Link recheck is SSRF-guarded (http/https public hosts only).
"""
import hashlib, hmac, io, ipaddress, json, os, re, secrets, shutil, socket, sqlite3, subprocess, tempfile, time, zipfile
import urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
AUTH_SECRET = os.environ.get("MINIAPP_AUTH_SECRET", "")
ALLOW_DEMO = os.environ.get("ALLOW_DEMO", "0") == "1"
DB_PATH = Path(os.environ.get("COOKIE_MINIAPP_DB", ROOT / "data.db"))
BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
ADMIN_IDS = {int(x) for x in os.environ.get("ADMIN_IDS", "8550198013").split(",") if x.strip().isdigit()}
ADMIN_PANEL_PASSWORD = os.environ.get("ADMIN_PANEL_PASSWORD", "")
SERVICES = ["netflix", "generic"]  # src-only: My NetPass (Netflix) + generic cookies
MAX_UPLOAD_BYTES = 25 * 1024 * 1024
MAX_ARCHIVE_FILES = 5000          # cookie files checked per archive/request
MAX_ARCHIVE_ENTRIES = 20000       # all entries, zip-bomb / central-dir guard
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_TOTAL_BYTES = 100 * 1024 * 1024   # bounded uncompressed total
MAX_COMPRESSION_RATIO = 200       # uncompressed/compressed above this = bomb
RATIO_GUARD_MIN_BYTES = 10 * 1024 * 1024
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
    conn.execute("""CREATE TABLE IF NOT EXISTS access_keys(
      id INTEGER PRIMARY KEY AUTOINCREMENT, key_hash TEXT NOT NULL UNIQUE,
      key_prefix TEXT NOT NULL, label TEXT DEFAULT '', max_uses INTEGER NOT NULL DEFAULT 1,
      uses INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, revoked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL, created_by INTEGER, redeemed_by INTEGER, redeemed_at INTEGER)""")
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

def extract_plan_meta(text, filename=""):
    """Safe capture metadata from cookie-file text/filename. Never cookie values.
    Cookie files alone do not prove live plan; only explicit capture fields count."""
    blob = (text or "")[:20000]
    low = blob.lower(); flow = (filename or "").lower()
    plan = quality = country = ""
    m = re.search(r"(?im)^\s*(?:plan|memberplan|membership(?:\s*plan)?|subscription)\s*[:=|]\s*([^\r\n|]{2,60})", blob)
    if m: plan = m.group(1).strip(" -")
    m = re.search(r"(?im)^\s*(?:quality|videoquality|resolution)\s*[:=|]\s*([^\r\n|]{2,30})", blob)
    if m: quality = m.group(1).strip(" -")
    m = re.search(r"(?im)^\s*(?:country|countrycode)\s*[:=|]\s*([A-Za-z]{2,30})", blob)
    if m: country = m.group(1).strip()
    # Pipe capture: ... | Premium | 4K | ... / filename hints only if explicit words
    hay = (plan + " " + quality + " " + low[:4000] + " " + flow)
    if not plan:
        for pat, name in [(r"premium\s*(?:4k|uhd)?", "Premium"), (r"standard\s+with\s+ads", "Standard with ads"),
                          (r"basic\s+with\s+ads", "Basic with ads"), (r"\bstandard\b", "Standard"),
                          (r"\bbasic\b", "Basic"), (r"\bmobile\b", "Mobile"), (r"\bfree\b", "Free")]:
            # only trust plan words in capture-ish lines or filename, not cookie values
            capture_lines = "\n".join(l for l in blob.splitlines()[:60]
                                      if any(k in l.lower() for k in ("plan","premium","ads","quality","membership","capture","free")) or "|" in l)
            if re.search(pat, (capture_lines + " " + flow).lower()):
                plan = name; break
    if not quality:
        if re.search(r"\b(4k|uhd|2160p)\b", hay): quality = "4K"
        elif re.search(r"\b(1080p|full\s*hd|fhd)\b", hay): quality = "1080p"
        elif re.search(r"\b(720p|hd)\b", hay): quality = "720p"
        elif re.search(r"\b(480p|sd)\b", hay): quality = "480p"
    ads = None
    m = re.search(r"(?im)^\s*(?:ads?|with\s*ads|ad[-\s]?supported)\s*[:=|]\s*(yes|no|true|false|1|0)", blob)
    if m: ads = m.group(1).lower() in ("yes", "true", "1")
    elif "with ads" in plan.lower() or "ad-supported" in plan.lower(): ads = True
    elif plan: ads = False
    pl = plan.lower()
    if not plan: category = "unknown_plan"
    elif "free" in pl: category = "free"
    elif ads: category = "ads"
    elif "premium" in pl and quality == "4K": category = "premium_4k"
    elif "premium" in pl: category = "premium"
    elif "standard" in pl: category = "standard"
    elif "basic" in pl: category = "basic"
    elif "mobile" in pl: category = "mobile"
    else: category = "other_plan"
    label = plan or "Unknown plan"
    if quality and quality.lower() not in label.lower(): label = f"{label} {quality}"
    if ads and "ads" not in label.lower(): label += " with ads"
    return {"plan": plan or "Unknown", "quality": quality or "Unknown", "ads": ads,
            "country": country or "Unknown", "category": category, "plan_label": label}

def empty_summary():
    return {"valid": 0, "expired": 0, "unknown": 0, "premium": 0, "premium_4k": 0,
            "ads": 0, "free": 0, "standard": 0, "basic": 0, "mobile": 0,
            "other_plan": 0, "unknown_plan": 0}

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
    meta = extract_plan_meta(text, filename)
    expires = max([c["expires"] for c in nf if c["expires"]] or [None])
    return {"file": filename, "verdict": verdict, "cookies": len(cookies),
            "netflix_cookies": len(nf),
            "expired_netflix_cookies": sum(1 for c in nf if c["expired"]),
            "expires": expires, **meta, "masked": nf[:20]}

def _safe_name(name):
    return os.path.basename(str(name).replace("\\", "/")) or "file"

def _unknown_result(name, error):
    return {"file": _safe_name(name), "verdict": "unknown", "error": error,
            "cookies": 0, "netflix_cookies": 0, "plan": "Unknown", "quality": "Unknown",
            "ads": None, "country": "Unknown", "category": "unknown_plan",
            "plan_label": "Unknown plan", "expires": None, "masked": []}

def _add_summary(counts, r, plans, qualities):
    counts[r["verdict"]] = counts.get(r["verdict"], 0) + 1
    if r["verdict"] == "valid":
        cat = r.get("category") or "unknown_plan"
        counts[cat] = counts.get(cat, 0) + 1
        if cat in ("premium", "premium_4k"):
            counts["premium"] = counts.get("premium", 0) + (1 if cat == "premium" else 0)
            # premium = all premium incl 4K for headline counter
            if cat == "premium_4k": counts["premium"] += 1
        plans[r.get("plan_label") or "Unknown plan"] = plans.get(r.get("plan_label") or "Unknown plan", 0) + 1
        qualities[r.get("quality") or "Unknown"] = qualities.get(r.get("quality") or "Unknown", 0) + 1

def _iter_check_entries(items, total):
    """items: iterable of (name, bytes|None, error|None), streamed one by one.
    Yields a progress event per file; returns the masked result dict."""
    results, total_bytes, processed = [], 0, 0
    counts, plans, qualities = empty_summary(), {}, {}
    for name, data, error in items:
        processed += 1
        if error:
            r = _unknown_result(name, error)
        elif data is not None and len(data) > MAX_FILE_BYTES:
            r = _unknown_result(name, f"file too large ({MAX_FILE_BYTES // (1024*1024)}MB limit)")
        elif total_bytes + len(data or b"") > MAX_TOTAL_BYTES:
            r = _unknown_result(name, "archive uncompressed size limit exceeded")
        else:
            total_bytes += len(data or b"")
            r = check_netflix_cookies_text(_safe_name(name),
                                           (data or b"").decode("utf-8", "ignore"))
        results.append(r)
        _add_summary(counts, r, plans, qualities)
        yield {"type": "progress", "processed": processed, "total": total,
               "file": r["file"], "verdict": r["verdict"], "category": r.get("category"),
               "plan_label": r.get("plan_label"), "summary": dict(counts),
               "plan_breakdown": dict(plans)}
    lines = ["Netflix cookie check — FULL RESULT (masked, no cookie values)",
             f"total={len(results)} valid={counts['valid']} premium={counts['premium']} "
             f"premium_4k={counts['premium_4k']} ads={counts['ads']} free={counts['free']} "
             f"standard={counts['standard']} basic={counts['basic']} mobile={counts['mobile']} "
             f"unknown_plan={counts['unknown_plan']} expired={counts['expired']} unknown={counts['unknown']}",
             "plan_breakdown: " + (", ".join(f"{k}={v}" for k, v in sorted(plans.items(), key=lambda x: -x[1])) or "none"),
             "quality_breakdown: " + (", ".join(f"{k}={v}" for k, v in sorted(qualities.items(), key=lambda x: -x[1])) or "none"),
             "note: plan/ads shown only when capture metadata is inside the cookie file; "
             "cookie alone cannot prove live plan.", ""]
    for r in results:
        lines.append(f"{r['file']} | {r['verdict']} | {r.get('category','')} | plan={r.get('plan_label','Unknown plan')} "
                     f"| quality={r.get('quality','Unknown')} | ads={r.get('ads')} | country={r.get('country','Unknown')} "
                     f"| cookies={r.get('cookies',0)} netflix={r.get('netflix_cookies',0)}"
                     + (f" | {r['error']}" if r.get("error") else ""))
        for m in r.get("masked", []):
            lines.append(f"  {m['name']} | {m['domain'] or '-'} | {m['value_masked']} | "
                         f"{'expired' if m['expired'] else 'ok'}")
    return {"summary": counts, "total": len(results), "files": results,
            "plan_breakdown": plans, "quality_breakdown": qualities,
            "results_txt": "\n".join(lines),
            "note": "valid = Netflix cookie present and not past expiry. Premium/ads/free/plan "
                    "counted only from capture metadata inside files; unknown_plan = no plan in file. "
                    "Cookie values are never stored or returned."}

def _check_entries(entries):
    """Back-compat wrapper: entries list of (name, bytes)."""
    gen = _iter_check_entries(((n, d, None) for n, d in entries), len(entries))
    while True:
        try:
            next(gen)
        except StopIteration as done:
            return done.value

def _read_capped(stream, cap):
    """Read at most cap+1 bytes from a stream, in chunks (never whole bomb)."""
    chunks, got = [], 0
    while got <= cap:
        chunk = stream.read(min(65536, cap + 1 - got))
        if not chunk:
            break
        chunks.append(chunk); got += len(chunk)
    return b"".join(chunks)

def _zip_cookie_infos(zf):
    infos = [i for i in zf.infolist() if not i.is_dir()]
    cookie = [i for i in infos if _safe_name(i.filename).lower().endswith(COOKIE_EXTS)]
    return infos, cookie

def _estimate_upload_files(filename, data):
    name = _safe_name(filename or "upload")
    if os.path.splitext(name)[1].lower() == ".zip":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                return max(1, min(len(_zip_cookie_infos(zf)[1]), MAX_ARCHIVE_FILES))
        except Exception:
            return 1
    return 1

def iter_process_upload(filename, data, max_files=MAX_ARCHIVE_FILES):
    """Generator: yields stage/progress events, returns result or {error}.
    Safe: ZIP streamed in memory entry-by-entry, no path traversal, bounded
    count/uncompressed/ratio (zip-bomb guards), no code execution."""
    if len(data) > MAX_UPLOAD_BYTES:
        return {"error": f"upload too large ({MAX_UPLOAD_BYTES // (1024*1024)}MB limit)"}
    name = _safe_name(filename or "upload")
    ext = os.path.splitext(name)[1].lower()
    if ext == ".zip":
        try:
            zf = zipfile.ZipFile(io.BytesIO(data))
        except Exception:
            return {"error": "invalid ZIP file"}
        infos, cookie_infos = _zip_cookie_infos(zf)
        if len(infos) > MAX_ARCHIVE_ENTRIES:
            return {"error": f"too many entries in archive ({len(infos)} > {MAX_ARCHIVE_ENTRIES})"}
        if len(cookie_infos) > max_files:
            return {"error": f"too many files in archive ({len(cookie_infos)} > {max_files})"}
        uncompressed = sum(i.file_size for i in infos)
        if uncompressed > MAX_TOTAL_BYTES:
            return {"error": "archive uncompressed size limit exceeded "
                             f"({uncompressed // (1024*1024)}MB > {MAX_TOTAL_BYTES // (1024*1024)}MB)"}
        if (uncompressed > RATIO_GUARD_MIN_BYTES
                and uncompressed / max(1, len(data)) > MAX_COMPRESSION_RATIO):
            return {"error": "archive compression ratio too high (possible zip bomb)"}
        if not cookie_infos:
            return {"error": "no .txt/.json cookie files inside ZIP"}
        yield {"type": "stage", "stage": "checking", "file": name,
               "total": len(cookie_infos)}
        def zip_items():
            for i in cookie_infos:
                base = _safe_name(i.filename)
                mode = (i.external_attr >> 16) & 0o170000
                if mode == 0o120000:
                    yield base, None, "symlink entry skipped"; continue
                if i.flag_bits & 0x1:
                    yield base, None, "encrypted entry skipped"; continue
                if i.file_size > MAX_FILE_BYTES:
                    yield base, None, f"file too large ({MAX_FILE_BYTES // (1024*1024)}MB limit)"; continue
                if (i.file_size > RATIO_GUARD_MIN_BYTES
                        and i.file_size / max(1, i.compress_size) > MAX_COMPRESSION_RATIO):
                    yield base, None, "compression ratio too high (possible zip bomb)"; continue
                try:
                    with zf.open(i) as fh:
                        yield base, _read_capped(fh, MAX_FILE_BYTES), None
                except Exception:
                    yield base, None, "could not read entry"
        result = yield from _iter_check_entries(zip_items(), len(cookie_infos))
        zf.close()
        return result
    if ext == ".rar":
        tool = shutil.which("7z") or shutil.which("unrar") or shutil.which("bsdtar")
        if not tool:
            return {"error": "RAR not supported on this server yet - send ZIP, TXT or JSON"}
        yield {"type": "stage", "stage": "extracting", "file": name, "total": 0}
        with tempfile.TemporaryDirectory() as td:
            arc = os.path.join(td, "upload.rar")
            out = os.path.join(td, "out"); os.makedirs(out)
            with open(arc, "wb") as fh:
                fh.write(data)
            if os.path.basename(tool) == "7z":
                # Preflight listing: count/size guards before any extraction.
                try:
                    listing = subprocess.run([tool, "l", "-slt", arc], timeout=60,
                                             capture_output=True, text=True, check=False)
                except Exception:
                    return {"error": "could not read RAR"}
                entries_meta, cur = [], {}
                for line in listing.stdout.splitlines():
                    if line.startswith("Path = "):
                        if cur: entries_meta.append(cur)
                        cur = {"path": line[7:]}
                    elif line.startswith("Size = ") and cur:
                        cur["size"] = int(line[7:]) if line[7:].strip().isdigit() else 0
                    elif line.startswith("Folder = ") and cur:
                        cur["folder"] = line[9:].strip() == "+"
                if cur: entries_meta.append(cur)
                files_meta = [e for e in entries_meta[1:] if not e.get("folder")]
                cookie_meta = [e for e in files_meta
                               if _safe_name(e.get("path", "")).lower().endswith(COOKIE_EXTS)]
                if len(files_meta) > MAX_ARCHIVE_ENTRIES:
                    return {"error": f"too many entries in archive ({len(files_meta)} > {MAX_ARCHIVE_ENTRIES})"}
                if len(cookie_meta) > max_files:
                    return {"error": f"too many files in archive ({len(cookie_meta)} > {max_files})"}
                uncompressed = sum(e.get("size", 0) for e in files_meta)
                if uncompressed > MAX_TOTAL_BYTES:
                    return {"error": "archive uncompressed size limit exceeded"}
                if (uncompressed > RATIO_GUARD_MIN_BYTES
                        and uncompressed / max(1, len(data)) > MAX_COMPRESSION_RATIO):
                    return {"error": "archive compression ratio too high (possible zip bomb)"}
                cmd = [tool, "x", "-y", f"-o{out}", arc]
            elif os.path.basename(tool) == "unrar":
                cmd = [tool, "x", "-y", "-o+", arc, out + os.sep]
            else:
                cmd = [tool, "-xf", arc, "-C", out]
            try:
                subprocess.run(cmd, timeout=180, capture_output=True, check=False)
            except Exception:
                return {"error": "could not extract RAR"}
            paths, base = [], os.path.realpath(out)
            for root, dirs, files in os.walk(out):
                dirs[:] = [d for d in dirs if not os.path.islink(os.path.join(root, d))]
                for fn in sorted(files):
                    fp = os.path.join(root, fn)
                    if os.path.islink(fp) or not os.path.realpath(fp).startswith(base + os.sep):
                        continue
                    if fn.lower().endswith(COOKIE_EXTS):
                        paths.append(fp)
            if len(paths) > max_files:
                return {"error": f"too many files in archive ({len(paths)} > {max_files})"}
            if not paths:
                return {"error": "no .txt/.json cookie files inside RAR"}
            yield {"type": "stage", "stage": "checking", "file": name, "total": len(paths)}
            def rar_items():
                for fp in paths:
                    try:
                        with open(fp, "rb") as fh:
                            yield os.path.basename(fp), _read_capped(fh, MAX_FILE_BYTES), None
                    except Exception:
                        yield os.path.basename(fp), None, "could not read entry"
            return (yield from _iter_check_entries(rar_items(), len(paths)))
    if ext in COOKIE_EXTS or ext == "":
        return (yield from _iter_check_entries([(name, data, None)], 1))
    return {"error": "unsupported file type - send ZIP, RAR, TXT or JSON"}

def process_upload(filename, data, progress=None, max_files=MAX_ARCHIVE_FILES):
    gen = iter_process_upload(filename, data, max_files=max_files)
    while True:
        try:
            event = next(gen)
        except StopIteration as done:
            return done.value
        if progress and event.get("type") == "progress":
            progress(event)

def iter_check_parts(parts):
    """Merge uploaded parts, yielding global per-file progress events and
    returning the merged masked report. Global file budget is bounded."""
    parts = parts[:20]
    total_est = sum(_estimate_upload_files(f, d) for f, d in parts)
    merged = {"summary": empty_summary(), "plan_breakdown": {}, "quality_breakdown": {},
              "total": 0, "files": [], "results_txt": ""}
    texts, done_files = [], 0
    for fname, data in parts:
        remaining = MAX_ARCHIVE_FILES - done_files
        if remaining <= 0:
            r = {"error": f"too many files in request (> {MAX_ARCHIVE_FILES})"}
        else:
            gen = iter_process_upload(fname, data, max_files=remaining)
            while True:
                try:
                    event = next(gen)
                except StopIteration as done:
                    r = done.value; break
                if event.get("type") == "progress":
                    yield {"type": "progress",
                           "processed": done_files + event["processed"],
                           "total": max(total_est, done_files + event["total"]),
                           "file": event["file"], "verdict": event["verdict"],
                           "category": event.get("category"), "plan_label": event.get("plan_label"),
                           "summary": {k: merged["summary"].get(k, 0) + event["summary"].get(k, 0)
                                       for k in merged["summary"]}}
                else:
                    yield event
        if "error" in r:
            merged["files"].append(_unknown_result(fname, r["error"]))
            merged["summary"]["unknown"] += 1; merged["total"] += 1
            done_files += 1
            texts.append(f"{_safe_name(fname)} | unknown | {r['error']}")
            yield {"type": "progress", "processed": done_files,
                   "total": max(total_est, done_files), "file": _safe_name(fname),
                   "verdict": "unknown", "summary": dict(merged["summary"])}
        else:
            for k in merged["summary"]:
                merged["summary"][k] += r["summary"].get(k, 0)
            for src, dst in ((r.get("plan_breakdown", {}), merged["plan_breakdown"]),
                             (r.get("quality_breakdown", {}), merged["quality_breakdown"])):
                for k, v in src.items(): dst[k] = dst.get(k, 0) + v
            merged["total"] += r["total"]; merged["files"] += r["files"]
            done_files += r["total"]
            texts.append(r["results_txt"])
    merged["results_txt"] = "\n\n".join(texts)
    merged["note"] = ("valid = Netflix cookie present and not past expiry. Premium/ads/free/plan "
                      "counted only from capture metadata inside files; unknown_plan = no plan in file. "
                      "Cookie values are never stored or returned.")
    return merged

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

def _sign_admin_session(exp):
    secret = (AUTH_SECRET or ADMIN_PANEL_PASSWORD or "no-secret")
    sig = hmac.new(secret.encode(), f"admin.{exp}".encode(), hashlib.sha256).hexdigest()
    return f"admin.{exp}.{sig}"

def validate_admin_session(token):
    try:
        kind, exp, sig = (token or "").split(".", 2)
        if kind != "admin" or int(exp) < int(time.time()): return False
        return hmac.compare_digest(_sign_admin_session(int(exp)).split(".", 2)[2], sig)
    except Exception:
        return False

def key_hash(key):
    return hashlib.sha256((key or "").strip().upper().encode()).hexdigest()

def generate_access_key(label="", days=30, max_uses=1, created_by=None):
    raw = "NEXA-" + "-".join(secrets.token_hex(2).upper() for _ in range(4))
    now = int(time.time())
    expires = now + int(days) * 86400 if int(days) > 0 else None
    conn = db()
    cur = conn.execute(
        "INSERT INTO access_keys(key_hash,key_prefix,label,max_uses,expires_at,created_at,created_by) VALUES(?,?,?,?,?,?,?)",
        (key_hash(raw), raw[:10], str(label)[:120], max(1, int(max_uses)), expires, now, created_by))
    conn.commit()
    return {"id": cur.lastrowid, "key": raw, "label": str(label)[:120],
            "max_uses": max(1, int(max_uses)), "uses": 0, "expires_at": expires, "revoked": 0}

def list_access_keys():
    conn = db(); now = int(time.time())
    rows = conn.execute("SELECT id,key_prefix,label,max_uses,uses,expires_at,revoked,created_at,redeemed_by,redeemed_at FROM access_keys ORDER BY id DESC LIMIT 500").fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["status"] = "revoked" if d["revoked"] else "expired" if d["expires_at"] and d["expires_at"] < now else "used_up" if d["uses"] >= d["max_uses"] else "active"
        d["key_masked"] = d.pop("key_prefix") + "-****-****"
        out.append(d)
    return out

def redeem_access_key(key, user_id=None):
    conn = db(); now = int(time.time())
    row = conn.execute("SELECT * FROM access_keys WHERE key_hash=?", (key_hash(key),)).fetchone()
    if not row: return {"error": "invalid key"}
    if row["revoked"]: return {"error": "key revoked"}
    if row["expires_at"] and row["expires_at"] < now: return {"error": "key expired"}
    if row["uses"] >= row["max_uses"]: return {"error": "key already used"}
    cur = conn.execute("UPDATE access_keys SET uses=uses+1,redeemed_by=?,redeemed_at=? WHERE id=? AND revoked=0 AND uses<max_uses",
                       (user_id, now, row["id"]))
    conn.commit()
    if cur.rowcount != 1: return {"error": "key already used"}
    exp = min(row["expires_at"] or now + 30*86400, now + 30*86400)
    secret = (AUTH_SECRET or ADMIN_PANEL_PASSWORD or "access")
    sig = hmac.new(secret.encode(), f"access.{row['id']}.{exp}".encode(), hashlib.sha256).hexdigest()
    return {"ok": True, "access_token": f"access.{row['id']}.{exp}.{sig}", "expires_at": exp,
            "label": row["label"], "uses_left": row["max_uses"] - row["uses"] - 1}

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
    def is_admin(self, payload=None):
        if validate_admin_session(self.headers.get("X-Admin-Session", "")):
            return True
        if payload and validate_admin_session(payload.get("admin_session", "")):
            return True
        user = self.user(payload)
        return bool(user and user.get("id") in ADMIN_IDS)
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
            return self.send_json({"ok": True, "app": "cookie-miniapp", "version": 5, "upload_progress": True, "login_button": True,
                               "full_result": True, "admin_panel": True,
                               "max_archive_files": MAX_ARCHIVE_FILES,
                               "max_upload_mb": MAX_UPLOAD_BYTES // (1024*1024),
                               "max_uncompressed_mb": MAX_TOTAL_BYTES // (1024*1024)})
        if path == "/api/services":
            return self.send_json({"services": SERVICES})
        if path in ("/admin", "/admin.html"):
            data = (ROOT / "static" / "netpass" / "admin.html").read_bytes()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data); return
        if path == "/api/admin/keys":
            if not self.is_admin(): return self.send_json({"error": "admin unauthorized — open from bot /start signed button or admin login"}, 401)
            return self.send_json({"keys": list_access_keys(),
                                   "storage_note": "Keys stored hashed in SQLite. Render free filesystem is ephemeral; keys may reset on redeploy/restart until durable disk/DB is added."})
        if path == "/api/admin/stats":
            if not self.is_admin(): return self.send_json({"error": "admin unauthorized"}, 401)
            keys = list_access_keys()
            return self.send_json({"keys_total": len(keys),
                                   "keys_active": sum(1 for k in keys if k["status"] == "active"),
                                   "keys_used": sum(k["uses"] for k in keys)})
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
            # ?stream=1 -> NDJSON: stage/progress events per file, then result.
            user = self.user()
            n = int(self.headers.get("Content-Length") or 0)
            if n > MAX_UPLOAD_BYTES + 1024 * 1024:
                return self.send_json(
                    {"error": f"upload too large ({MAX_UPLOAD_BYTES // (1024*1024)}MB limit)"}, 413)
            body = self.rfile.read(n) if n else b""
            ctype = self.headers.get("Content-Type", "")
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if "multipart/form-data" in ctype:
                parts = parse_multipart(body, ctype)
                if not parts:
                    return self.send_json({"error": "no file in upload"}, 400)
            else:
                parts = [(q.get("filename", ["upload.txt"])[0], body)]
            if q.get("stream", ["0"])[0] == "1":
                self.send_response(200)
                self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("X-Accel-Buffering", "no")
                self.end_headers()
                def emit(obj):
                    self.wfile.write((json.dumps(obj) + "\n").encode())
                    self.wfile.flush()
                try:
                    gen = iter_check_parts(parts)
                    while True:
                        try:
                            emit(next(gen))
                        except StopIteration as done:
                            emit({"type": "result", "result": done.value})
                            break
                except (BrokenPipeError, ConnectionResetError):
                    pass
                except Exception:
                    try: emit({"type": "error", "error": "check failed on server"})
                    except Exception: pass
                return
            gen = iter_check_parts(parts)
            while True:
                try:
                    next(gen)
                except StopIteration as done:
                    return self.send_json(done.value)
        payload = self.body_json()
        if path == "/api/admin/login":
            if not ADMIN_PANEL_PASSWORD:
                return self.send_json({"error": "admin password not set on server; open Admin from bot /start signed button"}, 403)
            if not hmac.compare_digest(str(payload.get("password", "")), ADMIN_PANEL_PASSWORD):
                return self.send_json({"error": "wrong admin password"}, 401)
            exp = int(time.time()) + 12 * 3600
            return self.send_json({"ok": True, "admin_session": _sign_admin_session(exp), "expires_at": exp})
        if path == "/api/keys/redeem":
            user0 = self.user(payload)
            result = redeem_access_key(payload.get("key", ""), user0.get("id") if user0 else None)
            return self.send_json(result, 400 if "error" in result else 200)
        if path == "/api/admin/keys":
            if not self.is_admin(payload): return self.send_json({"error": "admin unauthorized"}, 401)
            user0 = self.user(payload)
            count = min(50, max(1, int(payload.get("count") or 1)))
            keys = [generate_access_key(payload.get("label", ""), int(payload.get("days") or 30),
                                        int(payload.get("max_uses") or 1),
                                        user0.get("id") if user0 else None) for _ in range(count)]
            return self.send_json({"keys": keys, "note": "Plain keys shown once only; stored hashed."})
        mrev = re.match(r"^/api/admin/keys/(\d+)/revoke$", path)
        if mrev:
            if not self.is_admin(payload): return self.send_json({"error": "admin unauthorized"}, 401)
            conn0 = db(); conn0.execute("UPDATE access_keys SET revoked=1 WHERE id=?", (int(mrev.group(1)),)); conn0.commit()
            return self.send_json({"ok": True})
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
