import {B} from './model.js'
import {avatarScale} from './movement.js'
import {VoiceRelay} from './voice-relay.js'
import {VoicePeer} from './voice-peer.js'
import {icon} from './icons.js'
import {roster} from './roster.js'

// Room metadata is display-only. No raw nickname or server text is HTML.
const escapeName=value=>String(value||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const $=s=>document.querySelector(s)
const button=(cmd,name,sym='')=>`<button class="voiceAction" type="button" data-do="${cmd}">${sym?icon(sym):''}${name}</button>`
const bars='<i class="vbars"><i></i><i></i><i></i><i></i></i>'
const stop=s=>s?.getTracks().forEach(t=>t.stop())

// Hysteresis and a short release avoid flashing between syllables. A
// persistent noise floor is measured independently for each stream.
export function speechLevel(probe,level,t){
 const noise=probe.floor??.0018
 const open=level>Math.max(.009,noise*3.2)
 if(!open)probe.floor=noise*.95+Math.min(level,.011)*.05
 if(open)probe.until=t+235
 probe.strength=Math.min(1,level*8)
 return (probe.until||0)>t
}

export class CourtVoice{
 constructor(friends){
  this.friends=friends;this.audio=friends.app.audio
  this.peers=new Map();this.seats=[];this.name='';this.error=''
  this.speakers=new Set();this.ticket=0;this.expanded=false
  this.relay=new VoiceRelay(this)
  this.enabled=typeof RTCPeerConnection==='function'||this.relay.available
  this.capture=!!(this.enabled&&window.isSecureContext&&navigator.mediaDevices?.getUserMedia)
  this.shortcut=e=>{
   if(!this.joined||e.code!=='KeyV'||e.altKey||e.metaKey||e.ctrlKey||e.repeat||
    e.target?.closest?.('input,textarea,select,[contenteditable]')||this.friends.app.replaying)return
   e.preventDefault()
   if(this.track)this.toggle()
  }
  addEventListener('keydown',this.shortcut)
  addEventListener('pagehide',()=>this.leave())
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){
    if(this.pending)this.cancel()
    if(this.mic)this.mute()
   }
  })
  document.addEventListener('input',e=>{
   if(e.target.matches('[data-voice-name]'))this.name=e.target.value.slice(0,14)
  })
 }
 get ctx(){return this.audio.context}
 get mic(){return !!(this.track?.enabled&&this.track.readyState==='live')}
 get self(){return this.seats[this.friends.room?.seat]}
 get count(){return this.seats.filter(Boolean).length}
 get blocked(){
  if(!this.enabled)return 'Voice needs a browser with WebRTC.'
  if(!this.capture)return !window.isSecureContext?'This Wi-Fi link supports listening. To use your mic, open the game with HTTPS or on the host Mac.':'Microphone access is unavailable in this browser.'
  return ''
 }
 identity(i){
  const name=this.seats[i]?.name||'P'+(i+1)
  const player=roster[this.friends.room?.config.players[i]]?.short||''
  return {name,player,local:i===this.friends.room?.seat}
 }
 tell(){
  this.relay.update()
  if(this.joined)this.friends.send({t:'voice',mode:this.mic?'talk':'listen',name:this.name})
 }
 cancel(){this.ticket++;this.pending=false;this.paint()}
 async join(mic){
  if(!this.enabled||!this.friends.room||this.pending||this.friends.connecting)return
  this.audio.unlock()
  if(!this.ctx){this.error='Sound unavailable. Try a different browser.';this.paint();return}
  this.error=''
  if(mic&&!this.capture){this.error=this.blocked;this.paint();return}
  if(mic){
   const ticket=++this.ticket
   this.pending=true;this.paint()
   try{
    const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,autoGainControl:true,noiseSuppression:true,channelCount:{ideal:1}}})
    if(this.ticket!==ticket||!this.friends.room||document.hidden){stop(stream);return}
    const track=stream.getAudioTracks()[0]
    if(!track||track.readyState!=='live'){stop(stream);throw Error()}
    this.track=track;this.local=this.attach(stream,false)
    track.onended=()=>{
     if(this.track!==track)return
     this.dropMic();this.error='Microphone disconnected. Listening only.'
     this.tell();this.paint()
    }
    for(const p of this.peers.values())p.enqueue(()=>p.replace())
   }catch(e){
    if(ticket!==this.ticket)return
    this.dropMic()
    this.error=e.name==='NotAllowedError'?'Mic blocked. Allow microphone access in the browser or choose Listen only.':'No microphone available. Try Listen only.'
    return
   }finally{if(this.ticket===ticket){this.pending=false;this.paint()}}
  }
  this.joined=true;this.quick=false
  this.timer??=setInterval(()=>this.levels(),48)
  this.tell();this.paint()
 }
 attach(stream,remote,quiet=false){
  const ctx=this.ctx
  const input=ctx.createMediaStreamSource(stream),meter=ctx.createAnalyser()
  meter.fftSize=1024
  input.connect(meter)
  // Keep the WebRTC playout clock active on Chromium. Only the Web Audio
  // route reaches the speakers. The local stream has NO output route.
  let output,audio
  if(remote){
   audio=new Audio();audio.muted=true;audio.autoplay=true;audio.playsInline=true
   audio.srcObject=stream;audio.play().catch(()=>{})
   output=ctx.createGain();output.gain.value=quiet?0:1
   meter.connect(output);output.connect(this.audio.main)
  }
  return {input,meter,output,bytes:new Float32Array(meter.fftSize),close(){
   input.disconnect();meter.disconnect();output?.disconnect()
   if(audio){audio.pause();audio.srcObject=null}
   stop(stream)
  }}
 }
 toggle(){
  if(this.pending){this.cancel();return}
  if(this.mic){this.mute();return}
  if(!this.track){this.join(true);return}
  this.audio.unlock();this.track.enabled=true;this.tell();this.paint()
 }
 mute(){
  if(this.track)this.track.enabled=false
  this.tell();this.levels();this.paint()
 }
 dropMic(){
  this.relay.stop()
  if(this.track){this.track.onended=null;this.track.stop();this.track=null}
  this.local?.close();this.local=null
  for(const p of this.peers.values())p.enqueue(()=>p.replace())
 }
 leave(notify=true){
  if(notify&&this.joined)this.friends.send({t:'voice',mode:'off'})
  clearInterval(this.timer);this.timer=null
  this.ticket++;this.pending=this.joined=this.quick=false
  for(const p of this.peers.values())p.close()
  this.peers.clear()
  this.dropMic()
  this.speakers.clear();this.audio.speech(false)
  this.error=''
  if(this.self)this.seats[this.friends.room.seat]=null
  this.paint()
 }
 disconnect(){
  this.leave(false);this.seats=[];this.expanded=false;this.name=''
 }
 sync(list){
  this.seats=list||[]
  if(this.joined&&this.self){
   const wanted=new Set(this.seats.filter(v=>v&&v!==this.self).map(v=>v.id))
   for(const [id,p] of this.peers)if(!wanted.has(id)||p.from!==this.self.id){
    p.close();this.peers.delete(id)
   }
   for(const id of wanted)if(!this.peers.has(id)){
    const p=new VoicePeer(this,id);this.peers.set(id,p);p.start()
   }
  }
  this.relay.update()
  this.levels();this.paint()
 }
 signal(msg){
  if(this.joined&&msg.to===this.self?.id)this.peers.get(msg.from)?.receive(msg)
 }
 levels(){
  const active=new Set(),time=performance.now()
  if(this.joined&&!document.hidden)this.seats.forEach((v,i)=>{
   if(!v?.mic)return
   const self=i===this.friends.room?.seat,p=this.peers.get(v.id)
   if(self?!this.mic:p?.quiet)return
   const q=self?this.local:p?.meter
   if(!q||this.ctx.state!=='running')return
   q.meter.getFloatTimeDomainData(q.bytes)
   let sum=0
   for(let j=0;j<q.bytes.length;j++)sum+=q.bytes[j]*q.bytes[j]
   if(speechLevel(q,Math.sqrt(sum/q.bytes.length),time))active.add(i)
  })
  this.audio.speech(active.size>0)
  if(active.size===this.speakers.size&&[...active].every(i=>this.speakers.has(i)))return
  this.speakers=active;this.paintLevels()
 }

 action(cmd,arg){
  switch(cmd){
   case 'netVoice':this.expanded=!this.expanded;this.paint();break
   case 'netTalk':this.join(true);break
   case 'netListen':this.join(false);break
   case 'netCancel':this.cancel();break
   case 'netMic':
    if(this.track)this.toggle()
    else{this.quick=!this.quick;this.paint()}
    break
   case 'netToggle':this.toggle();break
   case 'netQuiet':{
    const peer=this.peers.get(this.seats[+arg]?.id)
    peer?.mute();this.levels();this.paint();break
   }
   case 'netHang':this.leave();break
   default:return false
  }
  return true
 }
 get micIcon(){return this.mic?'mic':this.joined?'micOff':'headset'}
 get summary(){
  return this.mic?'Mic on':this.track?'Muted':this.joined?'Listening':this.pending?'Requesting mic':'Voice chat'
 }
 get micTitle(){return this.track?(this.mic?'Mute mic (V)':'Unmute mic (V)'):'Voice chat'}
 widget(){
  return `<div class="voiceBox" data-voice>
   <button type="button" data-do="netVoice" class="voiceSummary"></button>
   <div class="voiceDrawer" hidden>
    <input data-voice-name placeholder="Your name (optional)" value="${escapeName(this.name)}" aria-label="Name for this room" maxlength="14" autocomplete="off" spellcheck="false">
    <div class="voiceControls"></div>
   </div></div>`
 }
 tools(compact=false){
  let controls=''
  if(this.pending)controls=button('netCancel','Cancel')
  else if(this.enabled){
   if(this.capture)controls+=this.track?button('netToggle',this.mic?'Mute mic':'Unmute mic',this.micIcon):button('netTalk','Join with mic','mic')
   controls+=this.joined?button('netHang','Leave voice','exit'):button('netListen','Listen only','headset')
  }
  const info=this.error||this.blocked||(this.pending?'Allow microphone access in the browser.':
   this.track?'V toggles your mic. Leave voice to release it.':'Everyone in voice can hear you when your mic is on.')
  const routing=!this.relay.available?'':Array.from(this.peers.values()).some(p=>p.relay)?
   ' The room server is forwarding some audio.':' The room server can forward audio if a direct call fails.'
  const rows=[]
  this.seats.forEach((v,i)=>{
   if(!v)return
   const {name,player,local}=this.identity(i)
   const peer=this.peers.get(v.id)
   const tag=local?'You':!this.joined?'In voice':peer?.state==='Connected'?(peer.quiet?'Unmute':'Mute'):peer?.state||'Connecting'
   const attr=peer?' data-do="netQuiet-'+i+'" title="'+(peer.quiet?'Unmute':'Mute')+' for me"':' disabled'
   rows.push(`<button type="button" class="peerLine" data-voice-seat="${i}"${attr}>${icon(peer?.quiet?'mute':v.mic?'mic':'headset')}<b>${escapeName(name)}</b><span>${player}</span>${bars}<small>${tag}</small></button>`)
  })
  return `<div class="voiceKeys">${controls}</div><p>${info}${routing}</p>${compact?'':`<div class="voiceList">${rows.join('')}</div>`}`
 }
 paint(){
  for(const box of document.querySelectorAll('[data-voice]')){
   const btn=box.querySelector('.voiceSummary')
   if(!btn)continue
   btn.setAttribute('aria-expanded',this.expanded)
   btn.innerHTML=icon(this.micIcon)+'<b>'+this.summary+'</b><span>'+(this.count?this.count+' in voice':'Optional')+'</span>'+bars+icon('arrow')
   box.querySelector('.voiceDrawer').hidden=!this.expanded
   box.querySelector('input').hidden=this.joined||this.pending
   if(this.expanded)box.querySelector('.voiceControls').innerHTML=this.tools()
  }
  for(const el of document.querySelectorAll('[data-do="netMic"]')){
   el.innerHTML=icon(this.micIcon)
   el.title=this.micTitle;el.setAttribute('aria-label',el.title)
   el.classList.toggle('micOn',this.mic)
  }
  const quick=$('#voiceQuick')
  if(quick){
   quick.hidden=!this.quick
   if(this.quick)quick.innerHTML=this.tools(true)
  }
  this.paintLevels()
 }
 paintLevels(){
  for(const line of document.querySelectorAll('[data-voice-seat]'))line.classList.toggle('speaking',this.speakers.has(+line.dataset.voiceSeat))
  const own=this.friends.room?.seat
  for(const el of document.querySelectorAll('.voiceSummary,[data-do="netMic"]'))
   el.classList.toggle('speaking',this.speakers.has(own))
  const calls=$('#calls'),tags=$('#voiceTags')
  if(!calls||!tags){this.labels=this.rail=this.layout=null;return}
  const names=[],labels=[]
  for(const i of this.speakers){
   const {name,player,local}=this.identity(i)
   const text=local?'You':escapeName(name)
   const away=(i^own)%2?'away':'ally'
   names.push(`<div class="voiceCall ${away}">${bars}<b>${text}</b><span>${player}</span></div>`)
   labels.push(`<div class="voiceTag ${away}" hidden data-seat="${i}" data-slot="${i^own}">${bars}<b>${text}</b><span>${player}</span></div>`)
  }
  calls.innerHTML=names.join('')
  tags.innerHTML=labels.join('')
  this.labels=Array.from(tags.children)
  this.rail=Array.from(calls.children)
  this.layout=null
 }
 // Attach bubbles to animated head bones, not a fixed height above the
 // baseline. Screen-edge and local speakers stay in the scoreboard rail.
 draw(view,m){
  if(!this.speakers.size||!this.labels?.length)return
  const {width,height,camera}=view,front=camera.matrixWorld.elements
  const ball=view.project(m.ball),margin=Math.max(12,view.radius(m.ball,.0335)+7)
  // Measure once when a voice joins or the viewport changes. Keep layout
  // reads out of the animation loop and let transforms follow the players.
  if(this.layout?.width!==width||this.layout?.height!==height){
   const bounds=s=>$(s)?.getBoundingClientRect()
   const score=bounds('.scorebug'),bar=bounds('.play-actions')
   const sizes=this.labels.map(label=>{
    label.hidden=false
    return {w:label.offsetWidth,h:label.offsetHeight}
   })
   const stamina=bounds('.focus-block')
   this.layout={width,height,sizes,score,bar,stamina,calls:$('#calls')}
  }
  const {score,bar,sizes,calls,stamina}=this.layout
  const edge=score?.bottom||0
  const map=view.aimBounds
  const top=Math.max(edge,map&&map.left<width*.4?map.bottom+4:0,
   stamina?.left<width*.35&&stamina.top<height*.44?stamina.bottom+4:0)
  if(this.layout.y!==top){calls.style.marginTop=Math.ceil(top-edge)+'px';this.layout.y=top}
  const used=[]
  for(const [i,label] of this.labels.entries()){
   const old=label.hidden
   const rail=this.rail[i]
   // Reserve the rail for off-screen speakers and the first-person player.
   const hide=()=>{if(!old)label.hidden=true;if(rail.hidden)rail.hidden=false}
   const seat=+label.dataset.seat
   const slot=m.teamSingles?m.actors.findIndex(q=>q.d.i===this.friends.room?.config.players[seat]):+label.dataset.slot,p=m.actors[slot]
   if(!p||!slot&&view.first){hide();continue}
   const head=view.roster[slot].matrices[B.head].elements,u=avatarScale(p.d)
   const pos={x:p.x+head[12]*u*p.d.hand*p.side,y:(head[13]+.34)*u,z:p.z+head[14]*u*p.side}
   const frontZ=(pos.x-front[12])*front[8]+(pos.y-front[13])*front[9]+(pos.z-front[14])*front[10]
   const q=view.project(pos)
   if(frontZ>-.25||q.x<0||q.x>width||q.y<35||q.y>height){hide();continue}
   const {w,h}=sizes[i]
   const x=Math.max(6,Math.min(width-w-6,q.x-w/2))
   let y=q.y-h-7
   for(const r of used)if(x<r.x+r.w+3&&x+w+3>r.x&&Math.abs(y-r.y)<h+6)y=r.y-h-7
   if(y<8||score&&x<score.right+5&&y<top+this.labels.length*(h+6)||
      bar&&x+w>Math.min(bar.left,width-142)-4&&y<Math.max(bar.bottom,height<560?124:194)||
      ball.x>x-margin&&ball.x<x+w+margin&&ball.y>y-margin&&ball.y<y+h+margin){
    hide();continue
   }
   if(old)label.hidden=false
   if(!rail.hidden)rail.hidden=true
   used.push({x,y,w,h})
   label.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'
  }
 }
}
