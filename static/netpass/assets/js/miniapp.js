// Cookie Checker + Link Manager integrated into My NetPass src.
(function(){
  const tg = window.Telegram && window.Telegram.WebApp;
  if(tg){ tg.ready(); tg.expand(); }
  const initData = tg ? tg.initData || "" : "";
  const auth = new URLSearchParams(location.search).get("auth") || localStorage.getItem("miniapp_auth") || "";
  if(auth) localStorage.setItem("miniapp_auth", auth);
  const headers = {"Content-Type":"application/json","X-Telegram-Init-Data":initData,"X-Miniapp-Auth":auth};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function api(path, opt={}){
    const r = await fetch(path, {...opt, headers:{...headers, ...(opt.headers||{})}});
    const t = await r.text(); try{ return JSON.parse(t); }catch(e){ return {error:t}; }
  }
  async function loadServices(){
    const d = await api("/api/services");
    if(d.services) $("cm-service").innerHTML = d.services.map(s=>`<option>${esc(s)}</option>`).join("");
  }
  window.cmCheck = async function(){
    $("cm-result").textContent = "Checking…";
    let d;
    try{ d = await api("/api/check", {method:"POST", body:JSON.stringify({service:$("cm-service").value, cookies:$("cm-cookies").value, initData, auth})}); }
    catch(e){ $("cm-result").textContent="Network error. Retry; open from bot /start if unauthorized."; return; }
    $("cm-result").textContent = `${d.verdict||"error"} • ${d.service||""}\n${d.summary||d.error||""}\n\n` +
      (d.cookies||[]).map(c=>`${c.name} | ${c.domain||"-"} | ${c.value_masked} | ${c.expired?"expired":"ok"}`).join("\n");
  };
  window.cmSave = async function(){
    const d = await api("/api/links", {method:"POST", body:JSON.stringify({title:$("cm-title").value, url:$("cm-url").value, tags:$("cm-tags").value, note:$("cm-note").value, initData, auth})});
    if(d.error) return alert(d.error);
    $("cm-title").value=$("cm-url").value=$("cm-tags").value=$("cm-note").value="";
    cmLoad();
  };
  window.cmLoad = async function(){
    const d = await api("/api/links?q=" + encodeURIComponent($("cm-search").value || ""));
    if(d.error){ $("cm-links").innerHTML = `<p>${esc(d.error)} — open from bot /start for signed login.</p>`; return; }
    $("cm-links").innerHTML = (d.links||[]).map(l=>`<div class="cm-link">
      <b>${esc(l.title)}</b><div class="cm-url">${esc(l.url)}</div>
      <span class="cm-pill">${esc(l.status)}${l.http_status?" "+l.http_status:""}</span>
      ${(l.tags||"").split(",").filter(Boolean).map(t=>`<span class="cm-pill">${esc(t.trim())}</span>`).join("")}
      <div class="cm-row"><button onclick="cmOpen('${encodeURIComponent(l.url)}')">Open</button>
      <button onclick="cmRecheck(${l.id})">Recheck</button>
      <button onclick="cmEdit(${l.id},'${encodeURIComponent(l.title)}','${encodeURIComponent(l.url)}','${encodeURIComponent(l.tags||"")}')">Edit</button>
      <button onclick="cmDelete(${l.id})">Delete</button></div></div>`).join("") || "<p>No links yet.</p>";
  };
  window.cmOpen = u => { const url=decodeURIComponent(u); if(tg && tg.openLink) tg.openLink(url); else window.open(url,"_blank"); };
  window.cmRecheck = async id => { await api(`/api/links/${id}/recheck`,{method:"POST",body:JSON.stringify({initData,auth})}); cmLoad(); };
  window.cmDelete = async id => { if(confirm("Delete link?")){ await api(`/api/links/${id}`,{method:"DELETE"}); cmLoad(); } };
  window.cmEdit = async (id,t,u,tags) => {
    const title=prompt("Title",decodeURIComponent(t)); if(title===null)return;
    const url=prompt("URL",decodeURIComponent(u)); if(url===null)return;
    const tg2=prompt("Tags",decodeURIComponent(tags)); if(tg2===null)return;
    await api(`/api/links/${id}`,{method:"POST",body:JSON.stringify({title,url,tags:tg2,initData,auth})}); cmLoad();
  };
  window.cmExport = async function(){
    const r = await fetch("/api/export",{headers}); const blob=await r.blob();
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="links.txt"; a.click();
  };
  let lastResultsTxt = "", lastFiles = [], cmPage = 0;
  window.cmPage = 0;
  function stat(label, value){ return `<div class="cm-stat"><b>${value||0}</b>${esc(label)}</div>`; }
  window.cmRenderSummary = function(d){
    const s=d.summary||{};
    $("cm-summary").innerHTML = `<div class="cm-grid">`+
      stat("📦 Total", d.total)+stat("✅ Valid", s.valid)+stat("👑 Premium", s.premium)+
      stat("🎬 Premium 4K", s.premium_4k)+stat("📺 With Ads", s.ads)+stat("🆓 Free", s.free)+
      stat("⭐ Standard", s.standard)+stat("🔹 Basic", s.basic)+stat("❓ Unknown plan", s.unknown_plan)+
      stat("⌛ Expired", s.expired)+stat("❔ Unknown", s.unknown)+`</div>`+
      `<div class="cm-card"><b>Plan breakdown</b><br>`+
      (Object.entries(d.plan_breakdown||{}).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="cm-pill">${esc(k)}: ${v}</span>`).join("")||"No plan metadata in files")+
      `<br><b>Quality</b><br>`+
      (Object.entries(d.quality_breakdown||{}).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="cm-pill">${esc(k)}: ${v}</span>`).join("")||"-")+
      `<p style="opacity:.75">${esc(d.note||"")}</p></div>`;
  };
  window.cmRenderFiles = function(page){
    const filter=($("cm-filter")||{}).value||"";
    let files=lastFiles.filter(f=>!filter || f.verdict===filter || f.category===filter ||
      (filter==="premium" && (f.category==="premium"||f.category==="premium_4k")));
    const per=50, pages=Math.max(1,Math.ceil(files.length/per));
    cmPage=window.cmPage=Math.max(0,Math.min(page||0,pages-1));
    const slice=files.slice(cmPage*per,cmPage*per+per);
    $("cm-files-list").innerHTML = `<p>Showing ${slice.length} of ${files.length} • page ${cmPage+1}/${pages}</p>`+
      slice.map(f=>`<div class="cm-file"><b>${esc(f.file)}</b><br>`+
        `<span class="cm-pill">${esc(f.verdict)}</span><span class="cm-pill">${esc(f.category||"")}</span>`+
        `<span class="cm-pill">Plan: ${esc(f.plan_label||"Unknown plan")}</span>`+
        `<span class="cm-pill">Quality: ${esc(f.quality||"Unknown")}</span>`+
        `<span class="cm-pill">Ads: ${f.ads===null||f.ads===undefined?"unknown":f.ads?"yes":"no"}</span>`+
        `<span class="cm-pill">Country: ${esc(f.country||"Unknown")}</span>`+
        `<span class="cm-pill">cookies=${f.cookies} netflix=${f.netflix_cookies}</span>`+
        (f.error?`<br>⚠️ ${esc(f.error)}`:"")+`</div>`).join("");
  };
  window.cmRedeem = async function(){
    const d=await api("/api/keys/redeem",{method:"POST",body:JSON.stringify({key:$("cm-key").value,initData,auth})});
    if(d.error){ $("cm-key-msg").textContent="❌ "+d.error; return; }
    localStorage.setItem("access_token", d.access_token);
    $("cm-key-msg").textContent=`✅ Access active until ${new Date(d.expires_at*1000).toLocaleString()} • uses left ${d.uses_left}`;
  };
  const fmtBytes = n => n<1024 ? n+" B" : n<1048576 ? (n/1024).toFixed(1)+" KB" : (n/1048576).toFixed(2)+" MB";
  function setProgress(pct, text){
    const box=$("cm-progress"), bar=$("cm-progress-bar"), label=$("cm-progress-text");
    if(!box||!bar||!label) return;
    box.style.display="block";
    bar.style.width=Math.max(0,Math.min(100,pct))+"%";
    label.textContent=text;
  }
  window.cmFilesChanged = function(){
    const files=[...$("cm-files").files];
    const total=files.reduce((a,f)=>a+f.size,0);
    $("cm-selected").textContent = files.length
      ? `${files.length} file(s) selected • ${fmtBytes(total)} total • ${files.map(f=>f.name).join(", ")}`
      : "No files selected. Max 25MB total, up to 5000 cookie files per archive.";
    setProgress(0, files.length ? "Ready to upload" : "Ready");
  };
  window.cmCheckFiles = function(){
    const input = $("cm-files"), btn = $("cm-check-files-btn");
    const files=[...input.files];
    if(!files.length){ alert("Choose ZIP/RAR/TXT/JSON file(s) first"); return; }
    const total=files.reduce((a,f)=>a+f.size,0);
    if(total > 25*1024*1024){
      setProgress(0, `❌ Too large: ${fmtBytes(total)} — max 25MB total`);
      $("cm-result").textContent="Upload too large. Send ZIP/RAR/TXT/JSON up to 25MB total, 5000 files/archive.";
      return;
    }
    const bad=files.filter(f=>!/\.(zip|rar|txt|json|cookie|cookies)$/i.test(f.name));
    if(bad.length){
      setProgress(0, "❌ Unsupported: "+bad.map(f=>f.name).join(", "));
      $("cm-result").textContent="Unsupported file type. Send ZIP, RAR, TXT or JSON.";
      return;
    }
    const fd = new FormData();
    for(const f of files) fd.append("files", f, f.name);
    const xhr = new XMLHttpRequest();
    let started=Date.now();
    btn.disabled=true; btn.textContent="⏳ Uploading…";
    $("cm-result").textContent="Uploading files…";
    setProgress(1, `Uploading 0% • 0 / ${fmtBytes(total)}`);
    xhr.open("POST", "/api/check-file?stream=1", true);
    xhr.timeout = 300000;
    if(initData) xhr.setRequestHeader("X-Telegram-Init-Data", initData);
    if(auth) xhr.setRequestHeader("X-Miniapp-Auth", auth);
    xhr.upload.onprogress = e => {
      if(e.lengthComputable){
        const pct=Math.round(e.loaded/e.total*100);
        // Reserve last 20% for per-file server checking progress.
        setProgress(Math.min(80, Math.round(pct*0.8)),
          `Uploading ${pct}% • ${fmtBytes(e.loaded)} / ${fmtBytes(e.total)}`);
      } else {
        setProgress(45, `Uploading… ${fmtBytes(e.loaded)} sent`);
      }
    };
    xhr.upload.onload = () => {
      btn.textContent="🔍 Checking…";
      setProgress(82, "Upload complete • Checking cookies on server…");
      $("cm-result").textContent="Checking cookies…";
    };
    const finish = () => { btn.disabled=false; btn.textContent="📁 Check uploaded files"; };
    xhr.onerror = () => { finish(); setProgress(0,"❌ Network error — check connection and retry");
      $("cm-result").textContent="Network error during upload. Retry; if Render was sleeping, second try works."; };
    xhr.ontimeout = () => { finish(); setProgress(0,"❌ Timed out after 300s — retry smaller file");
      $("cm-result").textContent="Upload/check timed out. Retry with a smaller ZIP (max 25MB)."; };
    xhr.onabort = () => { finish(); setProgress(0,"Upload cancelled"); };
    xhr.onload = () => {
      finish();
      xhr.onprogress();
      if(ndjsonBuf.trim()){ try{ handleEvent(JSON.parse(ndjsonBuf.trim())); }catch(e){} }
      let d=ndjsonResult||{};
      if(!ndjsonResult){
        try{ d=JSON.parse(xhr.responseText||"{}"); }catch(e){ d={error:ndjsonError||"Bad server response"}; }
        if(ndjsonError && !d.error) d={error:ndjsonError};
      }
      if(xhr.status<200 || xhr.status>=300 || d.error){
        const msg=d.error || ("HTTP "+xhr.status);
        setProgress(0, "❌ "+msg);
        $("cm-result").textContent = xhr.status===401
          ? "Unauthorized. Open the app from bot /start button, then retry."
          : xhr.status===413 ? "Upload too large (25MB limit)."
          : msg;
        return;
      }
      lastResultsTxt = d.results_txt || "";
      lastFiles = d.files || [];
      const secs=((Date.now()-started)/1000).toFixed(1);
      setProgress(100, `✅ Done in ${secs}s • total ${d.total} • valid ${d.summary.valid} • premium ${d.summary.premium||0} • 4K ${d.summary.premium_4k||0} • ads ${d.summary.ads||0} • free ${d.summary.free||0} • expired ${d.summary.expired} • unknown ${d.summary.unknown}`);
      cmRenderSummary(d); cmRenderFiles(0);
      $("cm-result").textContent =
        `FULL RESULT\nTotal ${d.total} • Valid ${d.summary.valid} • Premium ${d.summary.premium||0} • Premium 4K ${d.summary.premium_4k||0} • Ads ${d.summary.ads||0} • Free ${d.summary.free||0} • Unknown plan ${d.summary.unknown_plan||0} • Expired ${d.summary.expired} • Unknown ${d.summary.unknown}\n`+
        `Plans: ${Object.entries(d.plan_breakdown||{}).map(([k,v])=>k+"="+v).join(", ")||"none"}\n${d.note||""}\n\nUse filter + Prev/Next above for every file, or Download full results.`;
    };
    let ndjsonBuf="", ndjsonResult=null, ndjsonError="";
    const handleEvent = ev => {
      if(ev.type==="progress"){
        const pct = ev.total ? Math.round(ev.processed/ev.total*100) : 0;
        setProgress(82 + Math.min(17, Math.round(pct*0.17)),
          `Checking file ${ev.processed}/${ev.total} (${pct}%) • ${ev.file} • valid ${ev.summary.valid} • premium ${ev.summary.premium||0} • 4K ${ev.summary.premium_4k||0} • ads ${ev.summary.ads||0} • free ${ev.summary.free||0} • expired ${ev.summary.expired} • unknown ${ev.summary.unknown}`);
        btn.textContent=`🔍 Checking ${ev.processed}/${ev.total}…`;
      } else if(ev.type==="stage"){
        setProgress(82, ev.stage==="extracting" ? `Extracting ${ev.file}…` : `Checking ${ev.total} file(s) in ${ev.file}…`);
      } else if(ev.type==="result"){ ndjsonResult=ev.result; }
      else if(ev.type==="error"){ ndjsonError=ev.error||"check failed"; }
    };
    xhr.onprogress = () => {
      ndjsonBuf += xhr.responseText.slice(xhr._seen||0);
      xhr._seen = xhr.responseText.length;
      let idx;
      while((idx=ndjsonBuf.indexOf("\n"))>=0){
        const line=ndjsonBuf.slice(0,idx).trim(); ndjsonBuf=ndjsonBuf.slice(idx+1);
        if(line){ try{ handleEvent(JSON.parse(line)); }catch(e){} }
      }
    };
    xhr.send(fd);
  };
  window.cmDownloadResults = function(){
    if(!lastResultsTxt){ alert("Check files first"); return; }
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([lastResultsTxt],{type:"text/plain"}));
    a.download="netflix_cookie_results.txt"; a.click();
  };
  loadServices(); cmLoad();
})();
