export const dashboard = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#090d16">
  <title>TrueNAS Monitor</title>
  <style>
    :root{color-scheme:dark;--bg:#090d16;--panel:#111827;--muted:#93a0b5;--text:#eef3fb;--line:#253044;--cyan:#4de0cf;--blue:#69a5ff;--green:#57d69a;--red:#ff667a;--amber:#f4c56a}
    *{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 75% -20%,#172841 0,transparent 45%),var(--bg);color:var(--text);font:15px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    main{max-width:1180px;margin:auto;padding:36px 24px 60px}.top{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:26px}.eyebrow{color:var(--cyan);font-size:12px;font-weight:700;letter-spacing:.15em;text-transform:uppercase}.title{font-size:28px;letter-spacing:-.04em;margin:3px 0}.subtitle{color:var(--muted);font-size:13px}.online{display:flex;align-items:center;gap:9px;padding:8px 13px;border:1px solid var(--line);border-radius:999px;color:var(--muted);font-size:13px}.dot{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 12px currentColor}.stale .dot{background:var(--amber);color:var(--amber)}.offline .dot{background:var(--red);color:var(--red)}
    .grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}.card{background:linear-gradient(145deg,rgba(20,29,44,.96),rgba(14,20,32,.96));border:1px solid rgba(123,147,180,.14);border-radius:16px;padding:20px;box-shadow:0 12px 35px #0002}.span-4{grid-column:span 4}.span-6{grid-column:span 6}.span-8{grid-column:span 8}.span-12{grid-column:span 12}.section-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:15px}.section-title{font-size:14px;font-weight:650;margin:0}.label{color:var(--muted);font-size:12px}.gauge-wrap{display:flex;align-items:center;justify-content:center;min-height:188px}.gauge{width:178px;height:178px;position:relative}.gauge svg{width:100%;height:100%;transform:rotate(-90deg)}.gauge circle{fill:none;stroke-width:11;stroke-linecap:round}.gauge .track{stroke:#263147}.gauge .value{stroke:var(--cyan);stroke-dasharray:314;stroke-dashoffset:314;transition:stroke-dashoffset .6s ease}.gauge.memory .value{stroke:var(--blue)}.gauge-copy{position:absolute;inset:0;display:grid;place-content:center;text-align:center}.gauge-num{font-size:37px;font-weight:700;letter-spacing:-.06em;line-height:1}.gauge-unit{font-size:13px;color:var(--muted);margin-top:7px}.gauge-name{color:var(--muted);font-size:12px;margin-top:3px}.stat-row{display:flex;gap:12px;margin-top:10px}.stat{flex:1;padding:13px 15px;border-radius:11px;background:#0b1220;border:1px solid #202c40}.stat-label{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.08em}.stat-value{font-size:17px;font-weight:650;margin-top:3px}.chart-card{min-height:300px}.chart{width:100%;height:208px;display:block}.ranges{display:flex;gap:5px;padding:3px;background:#0b1220;border:1px solid #202c40;border-radius:9px}.ranges button{border:0;background:transparent;color:var(--muted);padding:6px 9px;border-radius:6px;font:inherit;font-size:12px;cursor:pointer}.ranges button[aria-pressed=true]{color:var(--text);background:#26334a}.legend{display:flex;gap:15px;color:var(--muted);font-size:11px}.legend span{display:flex;align-items:center;gap:6px}.key{width:8px;height:8px;border-radius:50%;background:var(--cyan)}.key.mem{background:var(--blue)}
    .pool-list,.alert-list{display:grid;gap:11px}.pool{padding:14px;background:#0c1320;border:1px solid #202c40;border-radius:11px}.pool-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.pool-name{font-weight:600;overflow-wrap:anywhere}.badge{font-size:11px;padding:3px 8px;border-radius:99px;background:#183326;color:var(--green);white-space:nowrap}.badge.warn{background:#332916;color:var(--amber)}.badge.bad{background:#361b24;color:var(--red)}.pool-meta{font-size:12px;color:var(--muted);margin:7px 0 9px}.bar{height:6px;background:#253044;border-radius:6px;overflow:hidden}.bar>i{height:100%;display:block;background:linear-gradient(90deg,var(--cyan),var(--blue));border-radius:inherit}.empty{color:var(--muted);font-size:13px;padding:16px 0}.alert{display:flex;gap:10px;padding:12px;background:#0c1320;border:1px solid #202c40;border-left:3px solid var(--amber);border-radius:9px}.alert.critical{border-left-color:var(--red)}.alert-text{min-width:0}.alert-level{font-size:11px;text-transform:uppercase;color:var(--amber);font-weight:700}.critical .alert-level{color:var(--red)}.alert-message{font-size:13px;overflow-wrap:anywhere}.alert-time{font-size:11px;color:var(--muted);margin-top:3px}.footer{color:#69778d;text-align:center;font-size:11px;margin-top:19px}
    @media(max-width:800px){main{padding:24px 16px 42px}.span-4,.span-6,.span-8{grid-column:span 6}.span-12{grid-column:span 12}.span-8.chart-card{grid-column:span 12}.span-4.chart-card{grid-column:span 12}}
    @media(max-width:520px){.top{align-items:flex-start;flex-direction:column}.span-4,.span-6,.span-8,.span-12{grid-column:span 12}.card{padding:16px}.section-head{align-items:flex-start;flex-wrap:wrap}.ranges{max-width:100%;overflow:auto}.ranges button{padding:6px 7px}}
  </style>
</head>
<body>
<main>
  <header class="top">
    <div><div class="eyebrow">Infrastructure / NAS</div><h1 class="title">TrueNAS Monitor</h1><div id="updated" class="subtitle">Waiting for the first snapshot…</div></div>
    <div id="connection" class="online offline"><i class="dot"></i><span id="connectionText">Waiting for data</span></div>
  </header>
  <div class="grid">
    <section class="card span-4"><div class="section-head"><h2 class="section-title">CPU usage</h2><span class="label">current</span></div><div class="gauge-wrap"><div class="gauge"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="50"/><circle id="cpuArc" class="value" cx="60" cy="60" r="50"/></svg><div class="gauge-copy"><div id="cpuValue" class="gauge-num">—</div><div class="gauge-unit">percent</div><div class="gauge-name">CPU</div></div></div></div></section>
    <section class="card span-4"><div class="section-head"><h2 class="section-title">Memory usage</h2><span class="label">current</span></div><div class="gauge-wrap"><div class="gauge memory"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="50"/><circle id="memoryArc" class="value" cx="60" cy="60" r="50"/></svg><div class="gauge-copy"><div id="memoryValue" class="gauge-num">—</div><div class="gauge-unit">percent</div><div class="gauge-name">Memory</div></div></div></div></section>
    <section class="card span-4"><div class="section-head"><h2 class="section-title">System</h2><span class="label">latest snapshot</span></div><div class="stat-row"><div class="stat"><div class="stat-label">Load average</div><div id="loadValue" class="stat-value">—</div></div></div><div class="stat-row"><div class="stat"><div class="stat-label">Uptime</div><div id="uptimeValue" class="stat-value">—</div></div></div><div class="stat-row"><div class="stat"><div class="stat-label">Pools</div><div id="poolCount" class="stat-value">—</div></div><div class="stat"><div class="stat-label">Alerts</div><div id="alertCount" class="stat-value">—</div></div></div></section>
    <section class="card span-6 chart-card"><div class="section-head"><h2 class="section-title">CPU trend</h2><div class="ranges" role="group" aria-label="Chart range"><button data-range="1h">1h</button><button data-range="24h" aria-pressed="true">24h</button><button data-range="7d">7d</button><button data-range="30d">30d</button><button data-range="90d">90d</button><button data-range="180d">6m</button></div></div><canvas id="cpuChart" class="chart" aria-label="CPU history chart"></canvas><div class="legend"><span><i class="key"></i>Average CPU</span></div></section>
    <section class="card span-6 chart-card"><div class="section-head"><h2 class="section-title">Memory trend</h2><div class="legend"><span><i class="key mem"></i>Average memory</span></div></div><canvas id="memoryChart" class="chart" aria-label="Memory history chart"></canvas><div id="chartNote" class="label">Min / max bands show variation within each rollup interval.</div></section>
    <section class="card span-6"><div class="section-head"><h2 class="section-title">Storage pools</h2><span class="label">capacity & health</span></div><div id="pools" class="pool-list"><div class="empty">No snapshot available.</div></div></section>
    <section class="card span-6"><div class="section-head"><h2 class="section-title">Active alerts</h2><span class="label">from TrueNAS</span></div><div id="alerts" class="alert-list"><div class="empty">No snapshot available.</div></div></section>
  </div>
  <div class="footer">Auto-refreshes every 30 seconds · Data stored for up to 180 days</div>
</main>
<script>
(() => {
  const circumference = 314;
  let selectedRange = "24h";
  let requestInFlight = false;
  const fmtBytes = bytes => { if (bytes == null || !Number.isFinite(bytes)) return "—"; const units = ["B","KB","MB","GB","TB","PB"]; let n=bytes, i=0; while(n>=1024 && i<units.length-1){n/=1024;i++;} return n.toFixed(i===0?0:2)+" "+units[i]; };
  const fmtDuration = value => { if(value==null) return "—"; let n=Math.floor(value); const d=Math.floor(n/86400); n%=86400; const h=Math.floor(n/3600); n%=3600; const m=Math.floor(n/60); return (d?d+"d ":"")+(h?h+"h ":"")+(m||(!d&&!h)?m+"m":""); };
  const setGauge = (valueId, arcId, value) => { const v=document.getElementById(valueId); const arc=document.getElementById(arcId); v.textContent=value==null?"—":Math.round(value)+"%"; arc.style.strokeDashoffset=String(circumference*(1-Math.max(0,Math.min(value||0,100))/100)); };
  const escapeText = value => String(value ?? "");
  const renderPools = pools => {
    const root=document.getElementById("pools");
    if(!pools.length){root.innerHTML='<div class="empty">No storage pools reported.</div>';return;}
    root.replaceChildren(...pools.map(pool=>{
      const used=pool.usedBytes, total=pool.totalBytes, pct=used!=null&&total>0?Math.max(0,Math.min(100,used/total*100)):null;
      const card=document.createElement("div");card.className="pool";
      const top=document.createElement("div");top.className="pool-top";
      const name=document.createElement("span");name.className="pool-name";name.textContent=escapeText(pool.name);
      const badge=document.createElement("span");badge.className="badge"+(/ONLINE|HEALTHY/i.test(pool.health)?"":/DEGRADED|WARN/i.test(pool.health)?" warn":" bad");badge.textContent=escapeText(pool.health);
      top.append(name,badge);card.append(top);
      const meta=document.createElement("div");meta.className="pool-meta";meta.textContent=fmtBytes(used)+" used / "+fmtBytes(total)+(pct==null?"":" · "+pct.toFixed(1)+"%");card.append(meta);
      if(pct!=null){const bar=document.createElement("div");bar.className="bar";const fill=document.createElement("i");fill.style.width=pct+"%";bar.append(fill);card.append(bar);}
      return card;
    }));
  };
  const renderAlerts = alerts => {
    const root=document.getElementById("alerts");
    if(!alerts.length){root.innerHTML='<div class="empty">No active alerts.</div>';return;}
    root.replaceChildren(...alerts.map(alert=>{
      const critical=/critical|error|fatal/i.test(alert.level);
      const item=document.createElement("div");item.className="alert"+(critical?" critical":"");
      const text=document.createElement("div");text.className="alert-text";
      const level=document.createElement("div");level.className="alert-level";level.textContent=escapeText(alert.level);
      const msg=document.createElement("div");msg.className="alert-message";msg.textContent=escapeText(alert.message);
      text.append(level,msg);
      if(alert.datetime){const time=document.createElement("div");time.className="alert-time";time.textContent=escapeText(alert.datetime);text.append(time);}
      item.append(text);return item;
    }));
  };
  const draw = (canvas, points, metric, color) => {
    const rect=canvas.getBoundingClientRect(), ratio=window.devicePixelRatio||1;
    canvas.width=Math.max(1,rect.width*ratio);canvas.height=Math.max(1,rect.height*ratio);
    const ctx=canvas.getContext("2d");ctx.scale(ratio,ratio);
    const w=rect.width,h=rect.height,p={l:34,r:8,t:13,b:23}, iw=w-p.l-p.r, ih=h-p.t-p.b;
    ctx.clearRect(0,0,w,h);ctx.font="10px system-ui";ctx.fillStyle="#8290a6";ctx.strokeStyle="#263147";ctx.lineWidth=1;
    for(let i=0;i<=4;i++){const y=p.t+ih*i/4;ctx.beginPath();ctx.moveTo(p.l,y);ctx.lineTo(w-p.r,y);ctx.stroke();ctx.fillText(Math.round(100-i*25)+"%",1,y+3);}
    const valid=points.filter(v=>v[metric+"_avg"]!=null);
    if(!valid.length){ctx.fillStyle="#93a0b5";ctx.textAlign="center";ctx.fillText("No data in this range",w/2,h/2);ctx.textAlign="left";return;}
    const minT=points[0].timestamp,maxT=points[points.length-1].timestamp,span=Math.max(1,maxT-minT);
    const x=t=>p.l+(t-minT)/span*iw, y=v=>p.t+(100-Math.max(0,Math.min(100,v)))/100*ih;
    ctx.beginPath();valid.forEach((v,i)=>{const xx=x(v.timestamp), yy=y(v[metric+"_max"]??v[metric+"_avg"]);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});
    for(let i=valid.length-1;i>=0;i--){const v=valid[i];ctx.lineTo(x(v.timestamp),y(v[metric+"_min"]??v[metric+"_avg"]));}
    ctx.closePath();ctx.fillStyle=color+"20";ctx.fill();
    ctx.beginPath();valid.forEach((v,i)=>{const xx=x(v.timestamp),yy=y(v[metric+"_avg"]);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
    const first=new Date(minT*1000),last=new Date(maxT*1000);
    const label=d=>selectedRange.endsWith("h")?d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):d.toLocaleDateString([],{month:"short",day:"numeric"});
    ctx.fillStyle="#8290a6";ctx.fillText(label(first),p.l,h-5);const end=label(last);ctx.fillText(end,w-p.r-ctx.measureText(end).width,h-5);
  };
  const loadMetrics = async () => {
    const response=await fetch("/api/metrics?range="+selectedRange,{cache:"no-store"});
    if(!response.ok) throw new Error("Metrics request failed ("+response.status+")");
    const data=await response.json();
    draw(document.getElementById("cpuChart"),data.points,"cpu","#4de0cf");
    draw(document.getElementById("memoryChart"),data.points,"memory","#69a5ff");
  };
  const loadStatus = async () => {
    const response=await fetch("/api/status",{cache:"no-store"});
    if(!response.ok) throw new Error("Status request failed ("+response.status+")");
    const data=await response.json(), snap=data.snapshot;
    const connection=document.getElementById("connection");
    connection.className="online "+(data.stale?"stale":"");
    document.getElementById("connectionText").textContent=data.stale?"Stale snapshot":"System online";
    if(!snap){connection.className="online offline";document.getElementById("connectionText").textContent="Waiting for data";return;}
    setGauge("cpuValue","cpuArc",snap.cpu_pct);setGauge("memoryValue","memoryArc",snap.memory_pct);
    document.getElementById("loadValue").textContent=snap.load_avg==null?"—":Number(snap.load_avg).toFixed(2);
    document.getElementById("uptimeValue").textContent=fmtDuration(snap.uptime_seconds);
    document.getElementById("poolCount").textContent=data.pools.length;
    document.getElementById("alertCount").textContent=data.alerts.length;
    document.getElementById("updated").textContent="Last update "+new Date(snap.recorded_at*1000).toLocaleString();
    renderPools(data.pools);renderAlerts(data.alerts);
  };
  const refresh = async () => {
    if(requestInFlight)return;requestInFlight=true;
    try { await Promise.all([loadStatus(),loadMetrics()]); }
    catch(error){const c=document.getElementById("connection");c.className="online offline";document.getElementById("connectionText").textContent="Connection error";console.error(error);}
    finally{requestInFlight=false;}
  };
  document.querySelectorAll(".ranges button").forEach(button=>button.addEventListener("click",()=>{
    selectedRange=button.dataset.range;
    document.querySelectorAll(".ranges button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    loadMetrics().catch(error=>console.error(error));
  }));
  window.addEventListener("resize",()=>loadMetrics().catch(error=>console.error(error)));
  refresh();setInterval(refresh,30000);
})();
</script>
</body>
</html>`;
