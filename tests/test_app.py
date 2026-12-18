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
    r = app.check_cookies("generic", json.dumps([{"name":"sp_dc","value":"abcdef123456","domain":".spotify.com"}]))
    assert r["service"] == "spotify"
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
