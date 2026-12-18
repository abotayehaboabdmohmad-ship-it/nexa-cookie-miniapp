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
    const d = await api("/api/check", {method:"POST", body:JSON.stringify({service:$("cm-service").value, cookies:$("cm-cookies").value, initData, auth})});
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
  let lastResultsTxt = "";
  window.cmCheckFiles = async function(){
    const input = $("cm-files");
    if(!input.files.length){ alert("Choose ZIP/RAR/TXT/JSON file(s) first"); return; }
    $("cm-result").textContent = "Checking files…";
    const fd = new FormData();
    for(const f of input.files) fd.append("files", f);
    const r = await fetch("/api/check-file", {method:"POST", body:fd,
      headers:{"X-Telegram-Init-Data":initData, "X-Miniapp-Auth":auth}});
    const d = await r.json().catch(()=>({error:"bad response"}));
    if(d.error){ $("cm-result").textContent = d.error; return; }
    lastResultsTxt = d.results_txt || "";
    $("cm-result").textContent =
      `✅ valid ${d.summary.valid} • ⌛ expired ${d.summary.expired} • ❔ unknown ${d.summary.unknown} • total ${d.total}\n${d.note||""}\n\n` +
      (d.files||[]).map(f=>`${f.file} | ${f.verdict} | cookies=${f.cookies} netflix=${f.netflix_cookies}${f.error?" | "+f.error:""}`).join("\n");
  };
  window.cmDownloadResults = function(){
    if(!lastResultsTxt){ alert("Check files first"); return; }
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([lastResultsTxt],{type:"text/plain"}));
    a.download="netflix_cookie_results.txt"; a.click();
  };
  loadServices(); cmLoad();
})();
