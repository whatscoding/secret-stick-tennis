import {matchTypes,typeFor,nameFor,scoreInfo,scoringChoices} from './modes.js'
import {cpuLabels} from './rally.js'
import {protocol,inputFromSeat,seated,decode,showFrame,localReview} from './wire.js'
import {CourtVoice} from './voice.js'
import {STEP} from './match.js'
import {lineup,roster,venues,formats} from './roster.js'

const invite=()=>globalThis.gameSite?.room||location.hash.match(/^#court=([A-Za-z0-9_-]{24})$/)?.[1]||''
const storage=id=>'sst-seat-'+id
const error={
 taken:'That player is already on court.',many:'This choice fits two friends. Choose Doubles or Team Singles for three or four.',wait:'Wait for your friends to be ready.',
 playing:'A match has started. Ask the host to reopen the room.',missing:'That room has closed. Ask for a fresh link.',
 full:'The room is full. The host can switch to doubles.',version:'Reload to get the current game.',busy:'Rooms are busy. Try again later.',
 locked:'The host locked this room. Ask them to unlock it and open your invitation again.',
 removed:'The host removed your seat. You can start a separate room while the server is open.',
 lost:'Could not connect. Make sure the host still has the server open.'
}
export class Friends{
 constructor(app){
  this.app=app;this.voice=new CourtVoice(this)
  this.online=globalThis.gameSite?.online
  this.support=!!this.online||!!document.querySelector('meta[name="sst-match"]')&&['http:','https:'].includes(location.protocol)
  this.scope=this.online?'Online':document.querySelector('meta[name="sst-scope"]')?.content||'Local'
  this.desk=document.querySelector('meta[name="sst-desk"]')?.content||''
  this.locked=false;this.wait=0;this.rtt=null
 }
 joinInvitation(){
  const id=invite()
  if(!this.support)return
  if(id||location.hash==='#host')this.connect(id)
 }
 get url(){if(this.online&&this.room)return gameSite.url(this.room.id);return this.room?(document.querySelector('meta[name="sst-invite"]')?.content||location.origin+location.pathname)+'#court='+this.room.id:''}
 get match(){return this.app.match?.opts.connected&&this.app.playing&&!this.app.replaying}
 get owner(){return !!this.room&&this.room.host===this.room.seat}
 // A lobby packet can arrive between pointerdown and click. Swapping the
 // controls out from under that pointer discards the click on both WebKit
 // and Chromium. Keep the latest room data, defer only the panel paint.
 pressPanel(e){
  this.deliveredTap=null
  const el=e.target.closest('[data-do^="net"]')
  if(this.app.popup!=='friends'||!this.room||e.isPrimary===false||!el)return
  // Some mobile WebKit taps after returning to a scrolled lobby end at
  // pointerup. Only recover a deliberate tap on a settings choice. Host
  // management, invites, voice permissions and starting still use click.
  this.panelTap=e.pointerType==='touch'&&!el.disabled&&
   /^net(Mode|Party|Court|Format|Auto|Sign|Guided|Cpu|Kit)-/.test(el.dataset.do)?
   {el,x:e.clientX,y:e.clientY,start:e.timeStamp}:null
  this.panelPointer=e.pointerId
  clearTimeout(this.panelDelay)
  this.panelDelay=setTimeout(()=>this.liftPanel(),2200)
 }
 panelClick(e){
  // If WebKit synthesized a delayed click after recovery, don't toggle
  // the choice twice or touch a new control now under the same finger.
  const tap=this.deliveredTap
  if(tap&&e.detail>0&&performance.now()-tap.at<480&&
     Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<14){
   this.deliveredTap=null
   return false
  }
  if(this.panelPointer!=null){
   const pointer=this.panelPointer
   this.panelTap=null
   queueMicrotask(()=>{if(this.panelPointer===pointer)this.liftPanel()})
  }
  return true
 }
 liftPanel(e){
  if(this.panelPointer==null||e&&this.panelPointer!==e.pointerId)return
  clearTimeout(this.panelDelay)
  if(e?.type==='pointerup'){
   const tap=this.panelTap,x=e.clientX,y=e.clientY
   // Prefer the native click. Recover only stationary, short taps that
   // both started and ended on the same live control in this lobby.
   if(tap&&e.timeStamp-tap.start<500&&Math.hypot(x-tap.x,y-tap.y)<10){
    this.panelDelay=setTimeout(()=>{
     const el=tap.el
     if(this.panelTap===tap&&this.app.popup==='friends'&&this.room?.phase==='lobby'&&
        el.isConnected&&!el.disabled&&el.contains(el.ownerDocument.elementFromPoint(x,y))){
      this.deliveredTap={x,y,at:performance.now()}
      el.click()
     }
     if(this.panelTap===tap)this.liftPanel()
    },100)
   }else this.panelDelay=setTimeout(()=>this.liftPanel(),360)
   return
  }
  this.panelPointer=null
  this.panelTap=null
  const repaint=this.panelDirty
  this.panelDirty=false
  if(repaint&&this.app.popup==='friends'&&this.room?.phase==='lobby')this.panel()
 }
 panel(){
  const a=this.app
  if(a.popup==='friends'&&this.panelPointer!=null&&this.room?.phase==='lobby'){
   this.panelDirty=true;return
  }
  if(a.popup==='friends')a.refreshPopup()
  else if(!a.popup||a.page==='home')a.dialog('friends')
 }
 async connect(id){
  if(this.socket||!this.support||this.opening)return
  const attempt=this.opening={}
  const a=this.app
  this.failure=null;this.connecting=true
  if(!this.match)this.panel()
  let socket
  try{
   if(this.online){
    // A fresh ticket is issued only when someone chooses online play.
    // The public game never contains the server's shared signing secret.
    const cancel=new AbortController()
    attempt.cancel=cancel
    const timeout=setTimeout(()=>cancel.abort(),8500)
    let pass
    try{
     const res=await fetch(this.online.ticket,{method:'POST',body:id||'new',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:cancel.signal})
     if(!res.ok)throw Error('Court unavailable')
     pass=await res.text()
    }finally{clearTimeout(timeout)}
    if(this.opening!==attempt)return
    socket=new WebSocket(this.online.socket,['sst-room',pass])
   }else{
    const url=new URL(location.pathname+'live',location.origin)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    socket=new WebSocket(url)
   }
  }catch{if(this.opening===attempt)this.fail('lost');return}
  this.socket=socket;this.opening=null
  clearTimeout(this.deadline)
  this.deadline=setTimeout(()=>{if(this.socket===socket&&this.connecting)socket.close()},8800)
  socket.binaryType='arraybuffer'
  socket.onopen=()=>{
   if(socket!==this.socket)return
   let key=this.room?.key
   try{key=key||sessionStorage.getItem(storage(id))}catch{}
   if(id)this.send({t:'join',v:protocol,id,key,courts:venues.length})
   else this.send({t:'make',v:protocol,players:a.cfg.players,doubles:false,stage:a.cfg.stage,courts:venues.length,alt:a.cfg.alt,cpu:a.cfg.cpu,guided:a.cfg.guided,signatures:a.cfg.signatures})
   this.heartbeat=setInterval(()=>this.send({t:'ping',n:Math.round(performance.now())}),2400)
  }
  socket.onmessage=event=>{
   if(socket!==this.socket)return
   if(event.data instanceof ArrayBuffer)this.voice.relay.accept(event.data)
   else this.receive(JSON.parse(event.data))
  }
  socket.onclose=()=>{
   if(socket!==this.socket)return
   this.voice.disconnect()
   this.socket=null;clearInterval(this.heartbeat)
   if(this.room&&!this.failure){
    this.locked=true
    if(this.match)this.banner('Reconnecting…')
    if(!this.until)this.until=performance.now()+24000
    if(performance.now()<this.until){this.recover=setTimeout(()=>this.connect(this.room?.id),1180);return}
   }
   this.fail('lost')
  }
 }
 fail(code){
  const a=this.app
  this.disconnect()
  this.failure=this.online&&code==='lost'?'The court didn’t respond. Check your connection and reopen the invitation. Solo play still works.':error[code]||error.lost
  if(!a.playing&&a.popup==='friends'){this.panel();return}
  a.home();a.dialog('friends')
 }
 send(v){
  const s=this.socket
  if(s?.readyState===WebSocket.OPEN)s.send(JSON.stringify(v))
 }
 disconnect(){
  this.voice.disconnect()
  this.send({t:'leave'})
  this.socket?.close();this.socket=null
  this.opening?.cancel?.abort()
  this.opening=null
  clearTimeout(this.deadline);clearTimeout(this.recover);clearInterval(this.heartbeat)
  try{
   if(this.room)sessionStorage.removeItem(storage(this.room.id))
   if(this.online)gameSite.setRoom()
   else if(invite()||location.hash==='#host')history.replaceState(null,'',location.pathname)
  }catch{}
  this.manage=false;this.confirm=null
  this.room=null;this.failure=null;this.connecting=false;this.locked=false;this.until=null;this.rtt=null
  this.queue=[];this.latest=null
 }
 banner(title){
  const bar=document.getElementById('live-hold')
  if(!bar)return
  bar.textContent=title;bar.hidden=!title
 }
 receive(v){
  const a=this.app
  switch(v.t){
   case 'removed':this.fail('removed');return
   case 'error':
    if(this.room&&!this.connecting){a.toast(error[v.code]||'Try again');return}
    this.fail(v.code);return
   case 'voices':
    if(this.room){this.room.voices=v.voices;this.voice.sync(v.voices)}
    return
   case 'signal':this.voice.signal(v);return
   case 'room':
    if(v.v!==protocol)return this.fail('version')
    clearTimeout(this.deadline)
    this.room=v;this.until=null;this.connecting=false
    this.confirm=null
    if(!this.owner||v.phase!=='lobby')this.manage=false
    this.voice.sync(v.voices)
    try{sessionStorage.setItem(storage(v.id),v.key)}catch{}
    if(invite()!==v.id)try{
     if(this.online)gameSite.setRoom(v.id)
     else history.replaceState(null,'','#court='+v.id)
    }catch{}
    if(v.phase==='lobby'){
     if(a.page!=='home')a.home(true)
     this.panel()
    }else if(a.popup==='netHold')a.refreshPopup()
    else if(a.page==='result'&&!a.popup)a.render()
    return
   case 'begin':{
    const team=v.config.format==='team'
    this.seat=team?v.seat%2:v.seat;this.epoch=v.epoch;this.onCourt=null
    this.queue=[];this.latest=null;this.clock=0;this.fraction=0
    this.locked=true;this.wait=0
    a.flow='friends'
    a.begin({...v.config,players:seated(v.config.players,this.seat),localPlayer:v.config.players[v.seat],moments:false})
    if(!this.match)return
    this.voice.quick=false;this.voice.paint()
    a.intro=0;document.querySelector('#intro')?.remove()
    if(v.history?.length){
     a.match.reviews=v.history.map(r=>localReview(r,this.seat))
     a.match.review=a.match.reviews.at(-1)
    }
    if(v.result){
     const last=decode(v.result,this.seat,a.match,null)
     showFrame(a.match,last,null,last.step,false)
     a.finish()
     return
    }
    this.banner('Waiting for players')
    this.send({t:'loaded',epoch:v.epoch})
    return
   }
   case 'go':
    this.locked=false;this.wait=performance.now()+v.delay;this.started=false
    this.latest=null;this.queue=[];this.lastSent=0;this.lastInput=null
    a.close(true);a.inputs.reset()
    this.banner('Get ready')
    return
   case 'hold':
    this.by=v.seat;this.reason=v.reason;this.locked=true
    a.inputs.reset()
    this.banner('')
    if(this.match){
     if(a.popup==='netHold')a.refreshPopup()
     else{a.close(true);a.dialog('netHold')}
    }
    return
   case 'stop':
    if(a.page!=='home')a.home(true)
    a.toast(v.why==='loading'?'Court loading timed out.':v.why==='left'?'A player left the room.':'Back to the room.')
    return
   case 'frame':{
    if(!this.match)return
    const q=decode(v,this.seat,a.match,this.latest)
    if(!this.latest){
     this.firstStep=v.step;this.clock=v.step;this.fraction=0
     showFrame(a.match,q,null,v.step)
     a.hud.score()
     a.view.initial=true
    }
    this.queue.push(q);this.latest=q
    // Don't retain a long backlog in a throttled background tab.
    if(this.queue.length>180){
     const removed=this.queue.splice(0,this.queue.length-80)
     // Do not discard completed points or simulate thousands of stale frames
     // after a tab was suspended. Reload the first remaining snapshot.
     for(const old of removed)if(old.review&&!old.shown)showFrame(a.match,old,null,old.step)
     this.clock=this.queue[0].step;this.fraction=0
     showFrame(a.match,this.queue[0],null,this.clock)
     a.hud.score();a.view.initial=true
    }
    return
   }
   case 'pong':
    this.rtt=Math.round(performance.now()-v.n)
    this.latencyText()
    return
  }
 }
 latencyText(){
  const tag=document.getElementById('live-lag')
  if(tag)tag.textContent=this.rtt===null?'Live':'Live · '+this.rtt+' ms'
 }
 // A room sends a still frame at the start of each countdown, even on
 // resume. Once it advances, do not keep waiting on a delayed local clock.
 countingDown(now){
  return !this.started&&this.latest.step===this.firstStep&&now<this.wait
 }
 get onCourtNow(){
  const m=this.app.match
  return !m.teamSingles||m.opts.localPlayer===m.me.d.i
 }
 get acceptsPlay(){
  if(this.locked||!this.latest||!this.onCourtNow)return false
  // Accept one short anticipation window. The first live step consumes the
  // original press and release together, including the chosen aim.
  return !this.countingDown(performance.now()+180)
 }
 step(dt){
  const a=this.app,m=a.match,now=performance.now()
  if(this.locked||!this.latest)return
  this.latencyText()
  m.inputLead=Math.min(.156,(this.rtt??24)/1000+Math.max(0,this.latest.step-this.clock)*STEP)
  if(this.countingDown(now)){
   this.banner('Ready · '+Math.ceil((this.wait-now)/1000))
   return
  }
  if(!this.started){this.started=true;this.banner('')}
  const onCourt=this.onCourtNow
  if(m.teamSingles&&onCourt!==this.onCourt){
   if(!onCourt)a.inputs.reset()
   this.lastInput=null;this.onCourt=onCourt
  }
  const input=a.inputs.read(m)[0]
  const immediate=input.press||input.release||input.position||input.cancel||input.ignite
  const data=inputFromSeat(input)
  const serial=JSON.stringify(data)
  if(onCourt&&(immediate||now-this.lastSent>215||serial!==this.lastInput&&now-this.lastSent>=12)){
   this.send({t:'input',data,epoch:this.epoch})
   this.lastSent=now;this.lastInput=serial
  }
  a.inputs.consume()
  const end=this.latest.step
  const lag=end-this.clock
  // A one-packet buffer smooths the 30 Hz feed. Keep local input live.
  const goal=Math.min(end,Math.max(end-13,this.clock+this.fraction+dt/STEP*(lag>9?1.075:lag<4?.935:1)))
  const record=()=>{
   const [from,to]=this.queue
   showFrame(m,from,to,this.clock)
   a.view.film.take(m)
  }
  while(this.clock+1<=goal+1e-5&&!a.ended){
   this.clock++
   while(this.queue.length>1&&this.queue[1].step<=this.clock)this.queue.shift()
   record()
  }
  this.fraction=Math.max(0,goal-this.clock)
  // A final packet may arrive alone after the game loop stops.
  if(!a.ended&&end===this.clock&&this.queue.length>1){
   this.queue.splice(0,this.queue.length-1);record()
  }
 }
 async share(){
  if(!navigator.share)return this.copy()
  try{await navigator.share({title:'Secret Stick Tennis',url:this.url})}
  catch(e){if(e.name!=='AbortError')this.copy()}
 }
 async copy(){
  const i=document.getElementById('invite-url')
  try{
   if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(this.url)
   else{i.hidden=false;i?.focus();i?.select();if(!document.execCommand('copy'))throw Error()}
   this.app.toast('Invite copied · Anyone with it can join')
  }catch{if(i){i.hidden=false;i.focus();i.select()}this.app.toast('Select and copy the invitation')}
 }
 action(id,arg){
  if(this.voice.action(id,arg))return true
  const a=this.app
  if(id==='friends'){
   this.failure=null
   if(this.support&&!this.socket)this.connect()
   else this.panel()
   return true
  }
  if(id.startsWith('net')){
   switch(id){
    case 'netCreate':this.failure=null;this.connect();break
    case 'netCopy':this.copy();break
    case 'netShare':this.share();break
    case 'netManage':this.manage=!this.manage;this.confirm=null;this.panel();break
    case 'netLock':this.send({t:'lock',value:!this.room.closed});break
    case 'netSwap':this.send({t:'swap',value:+arg});break
    case 'netPass':
    case 'netRemove':
     if(this.confirm?.id===id&&this.confirm?.seat===+arg){
      this.send({t:id==='netRemove'?'remove':'pass',value:+arg});this.confirm=null
     }else{this.confirm={id,seat:+arg};this.panel()}
     break
    case 'netCancel':this.confirm=null;this.panel();break
    case 'netFormat':this.send({t:'option',field:'format',value:arg});break
    case 'netCourt':this.send({t:'option',field:'stage',value:+arg});break
    case 'netCpu':this.send({t:'option',field:'cpu',value:+arg});break
    case 'netSign':this.send({t:'option',field:'signatures',value:!!+arg});break
    case 'netGuided':this.send({t:'option',field:'guided',value:!!+arg});break
    case 'netAuto':this.send({t:'option',field:'auto',value:!!+arg});break
    case 'netKit':this.send({t:'option',field:'alt',value:!!+arg});break
    case 'netParty':this.send({t:'together',value:arg==='coop'});break
    case 'netMode':this.send({t:'layout',value:arg});break
    case 'netSeat':this.send({t:'seat',value:+arg});break
    case 'netPick':this.send({t:'choose',value:+arg});break
    case 'netStart':this.send({t:'start'});break
    case 'netReady':this.send({t:'ready',value:!this.room.seats[this.room.seat].ready});break
    case 'netAgain':this.send({t:'again'});break
    case 'netResume':this.send({t:'resume'});break
    case 'netLeave':this.disconnect();a.home();break
    case 'netQuit':this.send({t:'quit'});break
   }
   return true
  }
  if(!this.room&&!this.connecting)return false
  if(this.match){
   if(id==='pause'){this.send({t:'pause'});return true}
   if(['nextPoint','replay','restart','restartNow','retryBall','skipIntro'].includes(id))return true
  }
  return false
 }
}

const tally=['A · 1','B · 1','A · 2','B · 2']
export function friendsPanel(a,{icon,portrait,btn,box,big,mini,segments}){
 const f=a.friends,r=f.room
 if(a.popup==='netHold'&&r){
  const missing=r.seats.some(z=>z&&!z.here)||f.reason==='rejoin'
  const can=f.by===r.seat||f.owner
  const title=missing?'Reconnecting':f.by===r.seat?'Paused for everyone':roster[r.config.players[f.by]]?.short+' paused'
  return box('Private match',`<div class="pausehead"><h3>${title}</h3>
  <p>${missing?'Holding the seat for 30 seconds. Reopen the link in the same tab to reconnect.':can?'The match will resume for everyone together.':'Waiting for the other player to resume.'}</p></div>
  ${!missing&&can?big('netResume','Resume match','play',true):''}
  ${f.voice.widget()}
  <div class="pause-options">${mini('settings','Settings','settings')}${mini('how','Controls','book')}
  ${f.owner?mini('netQuit','Return to room','back'):''}${mini('netLeave','Leave match','exit')}</div>`,'paused',missing||!can?null:'netResume')
 }
 if(!f.support)return box('Play friends',`<section class="net-instructions">
  <div class="kicker">${icon('link')} Singles &amp; doubles</div>
  <h3>Host a private court</h3>
  <p><b>1</b> &nbsp; Open <b>Play with Friends.command</b> in the game folder on your Mac. Choose internet or Wi-Fi.</p>
  <p><b>2</b> &nbsp; Open a room and choose singles or doubles. Copy your invite and send it to your friends. They can join in their browser.</p>
  <p><b>3</b> &nbsp; Pick your players and wait for Ready. You can start doubles with two people. The CPU fills any free seats.</p>
  <p>Keep the Mac and Terminal open while you play.</p>
  ${big('close','Got it','check',true)}</section>`,'paused')
 if(f.failure||!r)return box('Play friends',`<div class="net-instructions"><h3>${f.failure?'Couldn’t join':'Opening a court…'}</h3>
 <p>${f.failure||'Connecting to the game server.'}</p>
 ${f.failure?big('netCreate','Create new room','play',true):''}${mini('netLeave','Back','back')}</div>`,'paused','netLeave')
 const {config:c,seat,host,seats}=r
 const people=seats.filter(s=>s?.here).length,rotating=c.format==='team',doubles=c.mode==='duo'||rotating,myPick=c.players[seat]
 const choices=c.together?{duo:matchTypes.duo,team:matchTypes.team}:matchTypes
 const active=doubles?[0,2,1,3]:[0,1]
 const valid=people>=2&&seats.every((p,i)=>!p||p.here&&(i===host||p.ready))
 const teams=active.map(i=>{
  const q=seats[i],p=roster[c.players[i]]
  const label=q?(i===seat?'You':'Friend')+(host===i?' · Host':''):doubles?'CPU':'Open'
  const status=q?(!q.here?'Rejoining':i===host?rotating?(i<2?'Plays first':'On deck'):'Host':q.ready?'Ready':'Choosing'):c.together?(i%2?'Opponent':'Your partner'):doubles?'Take seat':'Waiting'
  return btn('netSeat-'+i,`${portrait(p.i)}<span><small>${tally[i]} &nbsp; ${label}</small><strong>${q||doubles?p.short:'Invite'}</strong><em>${status}</em></span>`,
   'net-seat '+(i%2?'away ':'')+(i===seat?'self':''),q||!doubles||c.together?'disabled':'')
 }).join('')
 const list=lineup.map(id=>{
   const p=roster[id],taken=id!==myPick&&!!seats[c.players.indexOf(id)]
   return btn('netPick-'+id,portrait(id)+'<b>'+p.short+'</b>','net-player','aria-pressed="'+(id===myPick)+'" '+(taken?'disabled':''))
 }).join('')
 const field=(name,v)=>`<div><label>${name}</label>${v}</div>`
 const settings=f.owner?
  field('Court',segments('netCourt',venues.map(v=>v.short),c.stage,'room-courts'))+
  (!rotating?field('Scoring',segments('netFormat',scoringChoices,c.format,'room-formats')):'')+
  field('Footwork',segments('netAuto',['Manual','Assisted'],+c.auto))+
  field('Signature shots',segments('netSign',['Off','On'],+c.signatures))+
  field('Contact assist',segments('netGuided',['Off','On'],+c.guided))+
  (doubles&&people<4?field('CPU difficulty',segments('netCpu',cpuLabels,c.cpu)):'')+
  field('Outfits',segments('netKit',['Group photo','Match'],+c.alt)):''
 const guests=active.filter(i=>i!==seat&&seats[i])
 const warning=f.desk&&({checking:'Checking the public link…',dns:'Public link unverified. This Mac could not look up its address.',offline:'This Mac could not reach the public link.',socket:'The public link failed the live connection check.'})[r.link]
 const controls=f.desk?'<a href="'+f.desk+'" class="net-desk" target="_blank" rel="noopener noreferrer">Mac controls '+icon('link')+'</a>':''
 const manage=f.owner&&f.manage?`<section class="net-management">
 <div><p>${r.closed?'Invitations paused. Current players can rejoin.':'Anyone with your invitation can join a free seat.'}</p>
 ${mini('netLock',r.closed?'Unlock room':'Lock room',r.closed?'link':'lock')}</div>
 ${guests.map(i=>{
   const target=f.confirm?.seat===i&&f.confirm.id,here=seats[i].here
   const name=tally[i]+' &nbsp; '+roster[c.players[i]].short
   if(target)return '<div class="net-confirm"><p>'+(target==='netRemove'?'Remove '+name+' and lock the room?':'Make '+name+' the room host?')+'</p>'+mini('netCancel','Cancel')+mini(target+'-'+i,'Confirm','check')+'</div>'
   return '<div><strong>'+name+'</strong>'+(doubles&&here&&i%2!==seat%2?mini('netSwap-'+i,'Swap seats'):'')+(here?mini('netPass-'+i,'Make host'):'')+mini('netRemove-'+i,'Remove')+'</div>'
 }).join('')}
 <p>${f.online?'Each game runs on a private court. You can pass hosting to another player.':'Room hosts manage one match. This Mac keeps the server running.'}</p></section>`:''
 const action=f.owner?btn('netStart','<span>Start match</span>'+icon('play'),'big',valid?'':'disabled'):
   big('netReady',seats[seat].ready?'Cancel ready':'Ready to play',seats[seat].ready?'prev':'check',true)
 const note=f.owner?(valid?'Everyone is ready.':people===1?r.closed?'Unlock the room to invite a friend.':'Send your invitation to a friend.':'Waiting for your friends to be ready.'):seats[seat].ready?'Waiting for the host.':'Pick a player and tap Ready.'
 return box(f.online?'Online room':'Play friends',`<div class="net-main">
 <div class="net-config">${f.owner?segments('netParty',{vs:'Vs friends',coop:'Co-op vs CPU'},c.together?'coop':'vs','party'):'<h3>'+(c.together?'Co-op':'Vs friends')+'</h3>'}
 <div class="net-copy"><span class="net-status">${r.closed?'Locked':f.scope} · ${people}/${c.together?2:active.length}</span>
 ${f.owner?mini('netManage',f.manage?'Done':'Manage',f.manage?'check':'tune'):''}
 </div></div>
 <input hidden id="invite-url" readonly value="${f.url}" aria-label="Private room invitation" spellcheck="false">
 ${manage}
 <div class="net-choice">${f.owner?segments('netMode',choices,typeFor(c),'court-types'):'<h3>'+nameFor(c)+'</h3>'}<p>${rotating?(c.together?'Take turns against the CPU. ':'')+scoreInfo.team:c.together?'Play side by side against two CPU opponents.':doubles?'Two per side. Tap a CPU seat to change teams.':'One on one against a friend.'}</p></div>
 ${warning?'<span class="net-warning">'+warning+'</span>':''}
 <div class="net-seats ${doubles?'duo':''}">${teams}</div>
 ${f.voice.widget()}
 <div class="net-ready"><p>${note}${c.format==='eleven'?' Groundstrokes only. Win by two.':''}</p>${action}</div>
 <div class="net-head"><small>Choose player</small><span>${venues[c.stage].short} &nbsp; / &nbsp; ${rotating?'First to 21':formats[c.format]} &nbsp; / &nbsp; ${c.auto?'Assisted':'Manual'}</span></div>
 <div class="net-grid">${list}</div>
 <div class="net-settings">${settings}</div>
 <div class="net-bottom">${controls}${mini('settings','My camera & controls','settings')}${mini('netLeave','Leave room','exit')}</div>
 </div>`,'roomBox','netLeave',r.closed?'':'<div class="room-invites">'+mini('netCopy','Copy invite','copy','net-invite')+(navigator.share?btn('netShare',icon('link'),'mini','aria-label="Share invite"'):'')+'</div>')
}
