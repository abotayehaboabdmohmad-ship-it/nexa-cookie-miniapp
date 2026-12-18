import hashlib, hmac, json, os, sys, time, urllib.parse
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ["COOKIE_MINIAPP_DB"] = "/tmp/cookie_miniapp_test.db"
import app

def test_parse_netscape_masked():
    r = app.check_cookies("netflix", ".netflix.com\tTRUE\t/\tTRUE\t9999999999\tNetflixId\tsecretvalue123")
    assert r["service"] == "netflix"
    assert r["cookies"][0]["value_masked"] != "secretvalue123"
    assert "secretvalue123" not in json.dumps(r)

def test_parse_json_and_detect():
    r = app.check_cookies("generic", json.dumps([{"name":"session","value":"abcdef123456","domain":".example.com"}]))
    assert r["service"] == "generic"
    assert app.SERVICES == ["netflix", "generic"]
    assert r["verdict"] == "parsed"

def test_init_data_validation(monkeypatch):
    monkeypatch.setattr(app, "BOT_TOKEN", "123:test")
    user = json.dumps({"id": 42, "first_name": "M"})
    pairs = {"auth_date": str(int(time.time())), "query_id": "x", "user": user}
    check = "\n".join(f"{k}={pairs[k]}" for k in sorted(pairs))
    secret = hmac.new(b"WebAppData", b"123:test", hashlib.sha256).digest()
    pairs["hash"] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    init = urllib.parse.urlencode(pairs)
    assert app.validate_init_data(init)["id"] == 42
    assert app.validate_init_data(init + "x") is None

def test_ssrf_guard():
    assert app.public_url_ok("http://127.0.0.1/admin") is False
    assert app.public_url_ok("file:///etc/passwd") is False

def test_upload_zip_txt_json_rar():
    import io, zipfile
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("good.txt", ".netflix.com\tTRUE\t/\tTRUE\t9999999999\tNetflixId\tsecretvalue123")
        z.writestr("../evil.txt", ".netflix.com\tTRUE\t/\tTRUE\t1000000000\tNetflixId\toldsecret123")
        z.writestr("other.json", json.dumps([{"name":"x","value":"y123456789","domain":".example.com"}]))
        z.writestr("skip.exe", "MZ")
    r = app.process_upload("cookies.zip", buf.getvalue())
    assert r["summary"]["valid"] == 1 and r["summary"]["expired"] == 1 and r["summary"]["unknown"] == 1, r
    assert "secretvalue123" not in json.dumps(r)
    assert all("/" not in f["file"] and ".." not in f["file"] for f in r["files"])
    r2 = app.process_upload("one.txt", b"NetflixId=abc123456789; SecureNetflixId=def123456789")
    assert r2["summary"]["valid"] == 1
    r3 = app.process_upload("x.rar", b"Rar!fake")
    assert "error" in r3  # no rar tool locally, or invalid rar with tool
    assert "error" in app.process_upload("x.exe", b"MZ")

def test_upload_large_archive_872_and_progress():
    import io, zipfile
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for i in range(872):
            exp = 9999999999 if i % 2 == 0 else 1000000000
            z.writestr(f"c{i}.txt", f".netflix.com\tTRUE\t/\tTRUE\t{exp}\tNetflixId\tsecretvalue{i}")
    events = []
    r = app.process_upload("big.zip", buf.getvalue(), progress=events.append)
    assert r["total"] == 872 and r["summary"]["valid"] == 436 and r["summary"]["expired"] == 436 and r["summary"]["unknown"] == 0, r["summary"]
    assert len(events) == 872 and events[-1]["processed"] == 872 and events[-1]["total"] == 872
    assert "secretvalue0" not in r["results_txt"]
    assert app.MAX_ARCHIVE_FILES >= 2000

def test_upload_zip_bomb_ratio_guard():
    import io, zipfile
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr("bomb.txt", "A" * (30 * 1024 * 1024))
    r = app.process_upload("bomb.zip", buf.getvalue())
    assert "error" in r and ("ratio" in r["error"] or "size" in r["error"]), r

def test_iter_check_parts_streaming_events():
    import io, zipfile
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for i in range(5):
            z.writestr(f"c{i}.txt", ".netflix.com\tTRUE\t/\tTRUE\t9999999999\tNetflixId\tsecretvalue123")
    gen = app.iter_check_parts([("a.zip", buf.getvalue())])
    events = []
    while True:
        try:
            events.append(next(gen))
        except StopIteration as done:
            result = done.value; break
    progress = [e for e in events if e["type"] == "progress"]
    assert [e["processed"] for e in progress] == [1, 2, 3, 4, 5]
    assert result["summary"]["valid"] == 5 and "secretvalue123" not in result["results_txt"]


def test_full_result_plan_breakdown():
    import io, zipfile
    buf = io.BytesIO()
    cookie = ".netflix.com\tTRUE\t/\tTRUE\t9999999999\tNetflixId\tsecretvalue123\n"
    with zipfile.ZipFile(buf, "w") as z:
        for i in range(5): z.writestr(f"p{i}.txt", "Plan: Premium\nQuality: 4K\n" + cookie)
        for i in range(2): z.writestr(f"a{i}.txt", "Plan: Standard with ads\n" + cookie)
        z.writestr("f.txt", "Plan: Free\n" + cookie)
        z.writestr("u.txt", cookie)
    r = app.process_upload("plans.zip", buf.getvalue())
    assert r["total"] == 9 and r["summary"]["valid"] == 9
    assert r["summary"]["premium"] == 5 and r["summary"]["premium_4k"] == 5
    assert r["summary"]["ads"] == 2 and r["summary"]["free"] == 1 and r["summary"]["unknown_plan"] == 1
    assert r["plan_breakdown"]["Premium 4K"] == 5
    assert "secretvalue123" not in r["results_txt"]

def test_admin_keys_generate_redeem_revoke():
    if os.path.exists("/tmp/cookie_miniapp_test.db"): os.remove("/tmp/cookie_miniapp_test.db")
    k = app.generate_access_key("buyer", days=30, max_uses=1, created_by=8550198013)
    assert k["key"].startswith("NEXA-")
    listed = app.list_access_keys()
    assert listed and k["key"] not in json.dumps(listed)
    ok = app.redeem_access_key(k["key"], user_id=42)
    assert ok["ok"] and ok["uses_left"] == 0
    assert "error" in app.redeem_access_key(k["key"], user_id=42)
    k2 = app.generate_access_key("revoke", days=30, max_uses=1)
    conn = app.db(); conn.execute("UPDATE access_keys SET revoked=1 WHERE id=?", (k2["id"],)); conn.commit()
    assert app.redeem_access_key(k2["key"])["error"] == "key revoked"

def test_login_button_src_ui():
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    html = (root / "static/netpass/index.html").read_text()
    js = (root / "static/netpass/assets/js/app.js").read_text()
    assert 'id="loginBtn"' in html and ">Login</span>" in html
    assert "Login — Reveal My Access" in html
    assert '<button id="revealBtn" type="submit" disabled' not in html
    assert 'act === "login"' in js and '"/api/keys/redeem"' in js
    assert 'location.href = "/admin"' in js
    assert 'id="keysSlot"' in html  # My Keys src slot
