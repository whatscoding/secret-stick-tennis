// Served only by the Mac's controller on the loopback interface.
export function hostPage(guard,ready){
 const icon=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Host a match · Secret Stick Tennis</title>
 <style>
 @font-face{font-family:Game;src:url(fonts/game.woff2);font-weight:800;font-style:italic}
 @font-face{font-family:Body;src:url(fonts/body.woff2);font-weight:600}
 *{box-sizing:border-box} [hidden]{display:none!important}
 body{margin:0;background:#061537;color:#f4faff;font:600 17px/1.37 Body,system-ui;min-height:100svh;display:flex;align-items:center;justify-content:center;padding:clamp(16px,4vw,72px);position:relative}
 body:before{content:"";position:fixed;inset:0;background:linear-gradient(88deg,#020b24fa 3%,#041638ec 34%,#061c4899 63%,#061d481a 95%),url(art/coverCourt.webp) center/cover;z-index:-2}
 body:after{content:"";position:fixed;inset:0;background:linear-gradient(0deg,#020820ac,transparent 60%);z-index:-1}
 main{width:min(1280px,100%)}header{display:flex;align-items:center;gap:18px;margin-bottom:25px}img{width:202px;margin-left:-9px}header span{padding-left:18px;border-left:1px solid #879ddd}
 header span,.eyebrow,small{font:800 italic 18px/1.2 Game,Impact;letter-spacing:.06em;text-transform:uppercase;color:#83e5ff}
 section{width:min(640px,100%)}
 h1,h2,p{margin:0}h1,h2,button strong,.cta{font:italic 800 clamp(52px,6vw,84px)/1 Game,Impact;text-transform:uppercase;letter-spacing:.015em}
 h1,h2{text-shadow:0 4px #000d29;margin:.18em 0}h2{font-size:clamp(39px,5vw,63px)}
 p{color:#d2e2fa;max-width:55ch}#choices{margin:26px 0 17px;display:grid;gap:12px}
 button,a{font:inherit;cursor:pointer;text-decoration:none;color:inherit}button{border:0}button:focus-visible,a:focus-visible{outline:#fff 3px solid;outline-offset:4px}
 button:disabled{opacity:.54;cursor:wait}
 .card{padding:19px 24px 19px 20px;background:linear-gradient(105deg,#13417e,#071d49);border:1px solid #5494c8;border-radius:10px;position:relative;display:grid;grid-template-columns:54px 1fr 24px;gap:14px;text-align:left;align-items:center;transition:transform .17s,filter .17s}
 .card:hover,.cta:hover{transform:translateX(4px);filter:brightness(1.09)}
 .card strong,.cta{font-size:clamp(23px,3vw,31px)}
 .card span{display:block;line-height:1.2}.card svg{width:42px;color:#75eeff}.card b{font-size:32px}
 .hot,.cta{background:#e4ff34;color:#061836;border-color:#efff87}.hot svg{color:#143c63}
 .fine{color:#a6c1ed;font-size:14px}.fine code{color:#fff}#feedback{color:#fbec9c;font-size:16px;margin-top:12px}
 .active{background:linear-gradient(125deg,#0d3670f7,#061c45fa);padding:clamp(20px,4vw,36px);border:1px solid #4789bf;border-radius:14px;box-shadow:0 20px 56px #0011384a;border-top:4px solid #65daff}
 .eyebrow{color:#ddff55}.eyebrow:before{content:'';display:inline-block;width:10px;height:10px;margin-right:10px;border-radius:50%;background:currentColor;box-shadow:0 0 12px currentColor}
 .readout{padding:19px 0;margin:21px 0;display:flex;justify-content:space-between;border-block:1px solid #6e96d080}
 .readout b{font:800 italic 32px/1.1 Game;display:block}small{font-size:15px}
 .cta{padding:16px 25px;border-radius:6px;display:flex;align-items:center;justify-content:space-between;transition:transform .17s}
 summary{color:#a8eaff;cursor:pointer;width:fit-content;font-weight:700}details{margin:12px 0}details[open] summary{margin-bottom:7px}
 #backup{background:#103971;border:1px solid #639ed6;padding:10px 16px;border-radius:6px;margin-top:10px}#backup:hover{background:#195396}
 #stop{background:#020c25a1;border:1px solid #72a3df88;border-radius:6px;padding:11px;width:100%;margin:12px 0}
 #stop:hover{background:#852b42}
 @media(max-width:700px){body:before{background-position:64% center}body{background:#041639}section{padding:16px;background:#05183ccd;border-radius:12px}.card{padding:14px;grid-template-columns:28px 1fr 10px;gap:10px}.card svg{width:26px}.card span{font-size:14px}img{width:142px}header{margin-bottom:10px}.readout b{font-size:27px}small{font-size:13px}p{font-size:16px}#choices{margin-top:18px}}
 </style></head>
 <body><main><header><img src="logo.svg" alt="Secret Stick Tennis"><span>Host controls</span></header>
 <section id="setup"><h1>Host a match</h1><p>Run the court from this Mac. Up to four players can join each room from a browser.</p>
 <div id="choices">
 <button id="internet" class="card hot">${icon('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>')}<span><strong>Play over the internet</strong><span>Friends can join from anywhere with your link.</span></span><b>›</b></button>
 <button id="wifi" class="card">${icon('<path d="M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16"/><circle cx="12" cy="20" r="1"/>')}<span><strong>Play on Wi-Fi</strong><span>For devices on the same local network.</span></span><b>›</b></button>
 </div>
 <p class="fine">Internet sessions use a temporary Cloudflare link. Anyone with the full link can access the game, names and artwork. Share it only with friends. Sessions end after two hours or when you stop hosting.</p>
 <p class="fine" id="install" ${ready?'hidden':''}>Install the main relay with <code>brew install cloudflared</code> or use More options.</p>
 <details><summary>More options</summary><p class="fine">If the Cloudflare link fails, localhost.run can carry the game through a different temporary link. It shares the same game, names and artwork with anyone who has the full link. Connections may be slower.</p>
 <button id="backup">Use localhost.run</button></details>
 </section>
 <section class="active" id="active" hidden><div class="eyebrow" id="mode"></div><h2 id="headline">Server is live</h2>
 <p>Open a room, choose singles or doubles and copy the invitation inside the game. Keep Terminal open while you play.</p>
 <div class="readout"><div><small>Time left</small><b id="time"></b></div><div><small>Rooms</small><b id="rooms"></b></div><div><small>Players</small><b id="players"></b></div></div>
 <a id="open" class="cta" target="_blank" rel="noopener">Open a room <span>↗</span></a>
 <button id="stop">Stop hosting</button>
 <p class="fine">Keep this page for server controls. Stopping ends every match and expires all invitations.</p></section>
 <p id="feedback" role="status" aria-live="polite"></p>
 </main><script nonce="${guard}">
 const el=id=>document.getElementById(id)
 let pending=false,opened=false,rooms=0
 function draw(s){
  el('setup').hidden=!!s.url
  el('active').hidden=!s.url
  el('install').hidden=s.canHost
  el('mode').textContent=s.mode+' · This Mac'
  const warnings={checking:'Checking the public address and real-time connection…',dns:'This Mac can’t resolve the temporary address. Ask a friend to try the link on cellular. If it fails, stop hosting and switch relays under More options.',offline:'This Mac couldn’t reach the public address. Try a fresh link or use Wi-Fi.',socket:'This Mac could load the page, but the live game connection failed. Stop and try Wi-Fi.'}
  el('headline').textContent=!s.url?'Server offline':s.link==='ready'?'Internet link ready':s.link==='local'?'Server is live':s.link==='checking'?'Opening the court':'Public link unverified'
  el('feedback').textContent=s.opening?'Starting the server…':s.last||warnings[s.link]||''
  for(const k of ['rooms','players'])el(k).textContent=s[k]
  rooms=s.players
  if(s.url)el('open').href=s.url
  const t=Math.ceil(s.remaining/1000)
  el('time').textContent=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>('0'+n).slice(-2)).join(':')
  for(const b of document.querySelectorAll('button'))b.disabled=s.opening
 }
 async function request(action='status'){
  if(pending)return
  const write=action!=='status'
  if(write){
   if(action==='stop'&&rooms&&!confirm('End all matches and disconnect every player?'))return
   for(const b of document.querySelectorAll('button'))b.disabled=true
   el('feedback').textContent=action==='stop'?'Stopping…':action==='internet'?'Connecting to Cloudflare…':action==='backup'?'Connecting to localhost.run…':'Starting Wi-Fi…'
  }
  pending=true
  try{
   const res=await fetch(action,write?{method:'POST',headers:{'X-Court':'${guard}'}}:{})
   draw(await res.json())
  }catch{
   el('feedback').textContent='Host controls disconnected. Open Play with Friends.command to start again.'
   el('open').removeAttribute('href')
  }finally{pending=false}
 }
 for(const b of document.querySelectorAll('button'))b.onclick=()=>request(b.id)
 request();setInterval(()=>request(),1200)
 </script></body></html>`
}
