import {randomBytes,randomInt} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {chooseType,matchTypes,scoringChoices} from '../src/modes.js'
import {Match,STEP} from '../src/match.js'
import {lineup,roster,venues,formats} from '../src/roster.js'
import {protocol,wireEvent,wireReview,inputFromSeat,heldInput,pack} from '../src/wire.js'

import {cpuIndex} from '../src/rally.js'
const id=()=>randomBytes(18).toString('base64url')
const choices=ids=>Array.isArray(ids)&&ids.length===4&&new Set(ids).size===4&&ids.every(n=>lineup.includes(n))
const full=p=>p?.peer?.readyState===1
const send=(peer,msg)=>{
 if(peer?.readyState!==1)return
 if(peer.bufferedAmount>524288){peer.close(1013,'Slow connection');return}
 peer.send(typeof msg==='string'?msg:JSON.stringify(msg))
}
const issue=(peer,code)=>send(peer,{t:'error',code})
const slots=r=>r.seats.filter(Boolean)
const live=r=>slots(r).filter(full)
const host=r=>slots(r).sort((a,b)=>a.order-b.order)[0]
const wave=(r,msg)=>{
 const text=JSON.stringify(msg)
 for(const p of live(r))send(p.peer,text)
}
const voiceSeats=r=>r.seats.map(p=>full(p)?p.voice||null:null)
// An already-open tab may only know the original four backgrounds. All
// stages share the exact same court geometry and simulation. Give that tab
// a supported backdrop instead of an undefined entry or a forced reload.
const setup=(r,viewer)=>({mode:r.doubles&&r.format!=='team'?'duo':'solo',players:r.players,
 stage:viewer&&viewer.courtCount<=r.stage?0:r.stage,format:r.format,auto:r.auto,alt:r.alt,cpu:r.cpu,
 guided:r.guided,signatures:r.signatures,connected:true,moments:false,together:!!r.together})
function cleanInputs(r){
 for(const p of slots(r)){p.input={};p.queue=[]}
}
function status(r){
 const owner=host(r)
 for(const p of live(r))send(p.peer,{t:'room',v:protocol,id:r.id,key:p.key,seat:p.slot,host:owner.slot,phase:r.phase,closed:!!r.closed,link:r.link,
  config:setup(r,p),voices:voiceSeats(r),seats:r.seats.map(p=>p?{here:full(p),ready:p.ready}:null)})
}
function inLobby(r){
 r.phase='lobby';r.m=null;r.by=null;r.events=[];r.ticks=0;r.need=null
 for(const p of slots(r))p.ready=false
 cleanInputs(r)
 status(r)
}
const clearReady=r=>{for(const p of slots(r))p.ready=false}
// The party (rivals or co-op) is independent from the match type. Keep the
// people attached to their own picks, including after swaps and host changes.
function arrange(r,type,pair){
 const people=slots(r).sort((a,b)=>a.order-b.order)
 if((pair||type==='solo')&&people.length>2)return false
 if(type==='solo'||!!r.together!==!!pair){
  for(const [num,q] of people.entries()){
   const index=pair?num*2:num
   if(q.slot===index)continue
   const prior=r.seats[index],src=q.slot
   ;[r.players[index],r.players[src]]=[r.players[src],r.players[index]]
   if(prior)prior.slot=src
   q.slot=index;r.seats[index]=q;r.seats[src]=prior
  }
 }
 chooseType(r,type)
 r.doubles=type!=='solo' // Four seats, even when only two are on court.
 r.together=!!pair
 clearReady(r)
 return true
}
function remove(p){
 const r=p.room
 r.seats[p.slot]=null
 if(p.peer)p.peer.player=null
 p.peer=null
 clearReady(r)
 if(r.phase==='lobby')status(r)
 else if(r.phase!=='result'){wave(r,{t:'stop',why:'left'});inLobby(r)}
 else status(r)
}
function go(r,now,delay=1750){
 r.phase='live';r.by=null
 cleanInputs(r)
 r.start=now+delay
 r.next=r.start
 wave(r,{t:'go',delay})
 wave(r,pack(r.m,r.ticks,[wireEvent({name:'reset',second:r.m.second})],true))
}
function hold(r,seat,reason){
 r.phase='held';r.by=seat
 cleanInputs(r)
 wave(r,{t:'hold',seat,reason})
}
function stage(r,p,restore=false){
 const history=restore?r.m.reviews.map(wireReview):undefined
 const result=restore&&r.phase==='result'?pack(r.m,r.ticks,[],true):undefined
 send(p.peer,{t:'begin',seat:p.slot,config:setup(r,p),epoch:r.epoch,history,result})
}
function begin(r,now){
 r.ticks=0;r.epoch=id()
 r.phase='loading';r.start=now
 r.events=[]
 r.m=new Match({...setup(r),humans:slots(r).map(p=>p.slot),seed:randomInt(0x100000000)})
 r.m.emit=e=>r.events.push(wireEvent(e))
 cleanInputs(r)
 for(const p of slots(r)){p.loaded=false;stage(r,p)}
}
// Voice membership is separate from seats, ready checks and game state.
// Only an opted-in member can signal another opted-in member of this room.
// Voice ids are temporary and are unrelated to the seat recovery keys.
// Public HTTPS matches can opt in to a room relay when direct media fails.
// Each packet is an allowlist of 1 to 3 temporary voice IDs and a 20 ms
// frame of audio. No socket can designate a sender or another room.
function relay(p,raw,now){
 const n=raw.length-640
 if(!p?.voice?.mic||n<24||n>72||n%24)return
 if(!p.audioWindow||now-p.audioWindow>=1000){p.audioWindow=now;p.frames=0}
 if(++p.frames>72)return
 const frame=Buffer.allocUnsafe(664)
 frame.write(p.voice.id,0,24,'ascii')
 raw.copy(frame,24,n)
 for(const q of live(p.room)){
  if(!q.voice||p===q||q.peer.bufferedAmount>32768)continue
  for(let i=0;i<n;i+=24)if(raw.toString('utf8',i,i+24)===q.voice.id){
   q.peer.send(frame);break
  }
 }
}
function voice(p,v,now){
 const r=p.room
 if(!p.voiceWindow||now-p.voiceWindow>1000){p.voiceWindow=now;p.signals=0}
 if(v.t==='voice'){
  if(!['talk','listen','off'].includes(v.mode))return
  if(v.mode==='off')p.voice=null
  else{
   const name=String(typeof v.name==='string'?v.name:'').normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').trim().replace(/\s+/g,' ').slice(0,14)
   p.voice={id:p.voice?.id||id(),mic:v.mode==='talk',name}
  }
  wave(r,{t:'voices',voices:voiceSeats(r)})
  return
 }
 if(!p.voice||v.from!==p.voice.id||++p.signals>100)return
 const q=live(r).find(z=>z.voice&&z.voice.id===v.to)
 if(!q||q===p||!Number.isSafeInteger(v.seq)||v.seq<1)return
 const msg={t:'signal',from:p.voice.id,to:q.voice.id,seq:v.seq,kind:v.kind}
 if(v.kind==='offer'||v.kind==='answer'){
  if((v.kind==='offer')!==(p.voice.id<q.voice.id))return
  const s=v.sdp
  if(typeof s!=='string'||s.length>12000||!s.startsWith('v=0')||
     (s.match(/^m=/gm)||[]).length!==1||!/^m=audio /m.test(s))return
  msg.sdp=s
 }else if(v.kind==='ice'){
  const c=v.candidate
  if(typeof c?.candidate!=='string'||c.candidate.length>1500||
     typeof c.sdpMid!=='string'||c.sdpMid.length>50)return
  msg.candidate={candidate:c.candidate,sdpMid:c.sdpMid,sdpMLineIndex:0}
 }else if(v.kind!=='retry'&&v.kind!=='relay')return
 send(q.peer,msg)
}
function command(p,payload,now){
 const r=p.room,owner=p===host(r),peer=p.peer
 if(payload.t==='leave'){remove(p);return}
 if(payload.t==='voice'||payload.t==='signal')return voice(p,payload,now)
 if(payload.t==='loaded'&&payload.epoch===r.epoch&&r.m){
  p.loaded=true
  if(slots(r).every(q=>full(q)&&q.loaded)){
   if(r.phase==='loading')go(r,now)
   if(r.phase==='held'&&r.by===null)go(r,now,1300)
  }else if(r.phase==='held')send(peer,{t:'hold',seat:r.by,reason:'rejoin'})
  return
 }
 if(r.phase==='loading'||r.phase==='held'||r.phase==='live'){
  if(payload.t==='quit'&&owner){wave(r,{t:'stop',why:'host'});inLobby(r);return}
  if(payload.t==='pause'&&r.phase==='live'){hold(r,p.slot,'pause');return}
  if(payload.t==='resume'&&r.phase==='held'&&slots(r).every(q=>full(q)&&q.loaded)){
   if(p.slot===r.by||owner)go(r,now,1050)
   return
  }
  if(payload.t!=='input'||r.phase!=='live'||now<r.start-70||payload.epoch!==r.epoch)return
  if(r.m.teamSingles&&r.m.actors[p.slot%2]?.seat!==p.slot)return
  const f=inputFromSeat(payload.data,p.slot),last=p.queue.at(-1)
  // Keep press and release edges, coalesce continuous aiming samples.
  if(last&&!last.ignite&&!f.ignite&&!last.press&&!last.release&&!last.position&&!last.cancel&&!f.press&&!f.release&&!f.position&&!f.cancel)p.queue.pop()
  if(p.queue.length<14)p.queue.push(f)
  p.sampled=now
  return
 }
 if(r.phase==='result'){
  if(payload.t==='again'&&owner)inLobby(r)
  return
 }
 const n=payload.value
 switch(payload.t){
  case 'lock':
   if(!owner||typeof n!=='boolean')return
   r.closed=n;break
  case 'pass':
  case 'remove':
  case 'swap':{
   if(!owner||!Number.isInteger(n)||n<0||n>3||n===p.slot)return
   const q=r.seats[n]
   if(!q)return
   if(payload.t==='remove'){
    const gone=q.peer
    r.closed=true
    send(gone,{t:'removed'})
    remove(q);gone?.close(1000);return
   }
   if(!full(q))return
   if(payload.t==='pass'){
    ;[p.order,q.order]=[q.order,p.order]
   }else{
    if(!r.doubles)return
    // Move both people and both characters. In a full room swapping
    // with a rival is the way to change partners.
    const a=p.slot
    ;[r.players[a],r.players[n]]=[r.players[n],r.players[a]]
    r.seats[n]=p;r.seats[a]=q
    p.slot=n;q.slot=a
   }
   clearReady(r);break
  }
  case 'choose':{
   if(!Number.isInteger(n)||!roster[n])return
   const index=r.players.indexOf(n)
   if(index!==p.slot&&r.seats[index])return issue(peer,'taken')
   if(index>=0)r.players[index]=r.players[p.slot]
   r.players[p.slot]=n;p.ready=false
   break
  }
  case 'seat':
   if(!r.doubles||r.together||!Number.isInteger(n)||n<0||n>3||r.seats[n])return
   r.seats[p.slot]=null;r.seats[n]=p
   ;[r.players[p.slot],r.players[n]]=[r.players[n],r.players[p.slot]]
   p.slot=n;clearReady(r);break
  case 'ready':
   p.ready=!!n;break
  case 'together':
  case 'doubles':
  case 'layout':{
   if(!owner)return
   const pair=payload.t==='together'?!!n:payload.t==='doubles'?false:r.together
   const type=payload.t==='layout'?n:payload.t==='doubles'?n?'duo':'solo':
    r.format==='team'?'team':r.doubles||pair?'duo':'solo'
   if(!Object.hasOwn(matchTypes,type)||pair&&type==='solo')return
   if(!arrange(r,type,pair))return issue(peer,'many')
   break
  }
  case 'option':{
   if(!owner)return
   if(payload.field==='stage'&&Number.isInteger(n)&&venues[n])r.stage=n
   else if(payload.field==='format'&&typeof n==='string'&&Object.hasOwn(formats,n)){
    if(n==='team')arrange(r,'team',r.together)
    else if(r.format!=='team'&&Object.hasOwn(scoringChoices,n))r.format=n
    else return
   }
   else if(payload.field==='cpu'&&cpuIndex(n)===n)r.cpu=n
   else if(['auto','alt','guided','signatures'].includes(payload.field)&&typeof n==='boolean')r[payload.field]=n
   else return
   clearReady(r)
   break
  }
  case 'start':
   if(!owner||live(r).length<2||slots(r).some(q=>!full(q)||q!==p&&!q.ready))return issue(peer,'wait')
   begin(r,now);return
  default:return
 }
 status(r)
}
export class Rooms{
 constructor(relayAllowed=false,scope=null){this.all=new Map();this.order=0;this.relayAllowed=relayAllowed;this.scope=scope}
 setLink(link){
  if(this.link===link)return
  this.link=link
  for(const r of this.all.values()){
   r.link=link
   if(r.phase==='lobby')status(r)
  }
 }
 onClient(peer){
  const now=performance.now()
  peer.began=peer.window=now;peer.count=0;peer.valid=now
  peer.on('pong',()=>{peer.valid=performance.now()})
  peer.on('message',(raw,binary)=>{
   const now=performance.now()
   if(now-peer.window>=1000){peer.window=now;peer.count=0}
   if(++peer.count>190||binary&&!this.relayAllowed)return peer.close(1008)
   if(binary)return relay(peer.player,raw,now)
   let v
   try{v=JSON.parse(raw.toString())}catch{return peer.close(1007)}
   if(!v||typeof v.t!=='string'||(raw.length>2048&&v.t!=='signal'))return
   peer.valid=now
   if(v.t==='ping'){if(Number.isFinite(v.n))send(peer,{t:'pong',n:v.n});return}
   if(peer.player)return command(peer.player,v,now)
   if(v.v!==protocol)return issue(peer,'version')
   let room=null
   if(v.t==='make'){
    if(this.scope&&(!peer.create||this.all.size>0))return issue(peer,'missing')
    if(this.all.size>=48)return issue(peer,'busy')
    room={id:this.scope||id(),link:this.link,phase:'lobby',seats:[null,null,null,null],doubles:!!v.doubles,stage:Number.isInteger(v.stage)&&venues[v.stage]?v.stage:0,
     players:choices(v.players)?v.players:lineup.slice(0,4),format:'breaker',alt:!!v.alt,auto:true,cpu:cpuIndex(v.cpu),guided:v.guided!==false,signatures:v.signatures!==false}
    this.all.set(room.id,room)
   }else if(v.t==='join'&&typeof v.id==='string')room=this.all.get(v.id)
   if(!room)return issue(peer,'missing')
   let player=slots(room).find(p=>p.key===v.key&&!full(p))
   const rejoin=!!player
   if(!player){
    if(room.phase!=='lobby')return issue(peer,'playing')
    if(room.closed)return issue(peer,'locked')
    const seat=room.seats.findIndex((p,i)=>!p&&(room.together?i%2===0:i<2||room.doubles))
    if(seat<0)return issue(peer,'full')
    player=room.seats[seat]={slot:seat,room,ready:false,order:++this.order,key:id(),queue:[],input:{}}
    clearReady(room)
   }
   player.courtCount=Number.isInteger(v.courts)&&v.courts>=4?v.courts:4
   player.peer=peer;peer.player=player;player.gone=null;player.voice=null
   status(room)
   if(rejoin&&room.m)stage(room,player,true)
  })
  peer.on('error',()=>{})
  peer.on('close',()=>{
   const p=peer.player
   if(!p||p.peer!==peer)return
   const r=p.room
   p.peer=null;p.loaded=false;p.gone=performance.now();p.voice=null
   if(r.m&&r.phase!=='result')hold(r,null,'rejoin')
   status(r)
  })
 }
 tick(now){
  for(const [id,r] of this.all){
   for(const p of slots(r))if(!full(p)&&p.gone!=null&&now-p.gone>30000)remove(p)
   if(!slots(r).length){this.all.delete(id);continue}
   if(r.phase==='loading'&&now-r.start>40000){wave(r,{t:'stop',why:'loading'});inLobby(r)}
   if(r.phase!=='live'||now<r.next)continue
   // Fixed steps at 120 Hz. Send a pose at 30 Hz and on every event.
   // Bound catch-up after a suspended laptop instead of fast-forwarding.
   if(now-r.next>240)r.next=now
   while(r.next<=now&&r.phase==='live'){
    const inputs=r.seats.map(p=>{
     if(!p)return {}
     if(r.m.teamSingles&&r.m.actors[p.slot%2]?.seat!==p.slot){p.queue.length=0;p.input={};return {}}
     if(p.queue.length)p.input=p.queue.shift()
     if(now-(p.sampled||0)>700)p.input={}
     return p.input
    })
    r.m.step(STEP,inputs)
    for(const p of slots(r))heldInput(p.input)
    r.ticks++;r.next+=STEP*1000
    if(r.ticks%4===0||r.events.length){
     wave(r,pack(r.m,r.ticks,r.events))
     r.events=[]
    }
    if(r.m.phase==='done'){r.phase='result';status(r)}
   }
  }
 }
}
