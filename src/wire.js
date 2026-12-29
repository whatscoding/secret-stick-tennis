// Real-time play protocol. The server sends poses and shot launch states.
// These functions deliberately have no DOM, storage or socket dependency.
import {clamp,lerp,sample} from './physics.js'
import {rebuildPath} from './dynamics.js'
import {footClock,interpolatePlayer,tween} from './interpolate.js'
import {roster} from './roster.js'
export const protocol=8
const hitKinds=new Set(['top','slice','flat','lob','drop'])
const axis=v=>Number.isFinite(v)?clamp(v,-1,1):0
const force=v=>Number.isFinite(v)?clamp(v):0
const hit=v=>hitKinds.has(v)?v:null
export function inputFromSeat(v={},seat=0){
 const side=seat%2?-1:1,g=v?.gesture
 const vec=q=>({x:side*axis(q?.x),z:side*axis(q?.z)})
 return {...vec(v),...v?.ignite===true?{ignite:true}:{},press:hit(v?.press),release:hit(v?.release),held:!!v?.held,position:!!v?.position,stick:!!v?.stick,
   aim:v?.aim?vec(v.aim):null,cancel:!!v?.cancel,
   gesture:hit(g?.type)?{type:g.type,swing:!!g.swing,brush:force(g.brush),tempo:force(g.tempo),...g.setSide===1||g.setSide===-1?{setSide:g.setSide}:{},...Number.isFinite(g.power)?{power:force(g.power)}:{},dx:axis(g.dx),arc:axis(g.arc)}:null}
}
const select=(p,names)=>Object.fromEntries(names.filter(k=>p[k]!=null).map(k=>[k,p[k]]))
const pick=keys=>keys.split(' ')
const fields=pick('x z vx vz strideX strideZ foot runBlend turnBlend split absorb emotion stamina net wantNet serveKind second ad soles tossKind receive readyAngle readyWing checkStep cradle stars armed')
const planKeys=pick('x z bx by bz t volley drive intercept wing high deficit dist react wide highSlice blocked')
const aimKeys=pick('x depth type power held perfect motion special')
const meta=pick('clock timer phase server receiver rally duration reason winner info best point second lane serveAim serveDepth serveBoost servePower serveTarget last celebrant moment tossType')
const change=pick('press release position cancel ignite')
export function heldInput(input){
 if(!input)return {}
 for(const field of change)input[field]=null
 return input
}
function shotMeta(f){
 if(!f)return null
 const {path,contact,...remaining}=f
 return remaining
}
function wireActor(p){
 return {id:p.d.i,pose:fields.map(k=>k==='soles'?p.soles?.map(v=>Math.round(v*10000)/10000)??null:p[k]??null),s:p.swing,w:p.wind,p:p.plan&&select(p.plan,planKeys),c:p.charge&&select(p.charge,aimKeys)}
}
export function wireReview(r){
 const point=r.point.map(({feed,f,...s})=>({...s,f:shotMeta(f)}))
 return {...r,point}
}
export function wireEvent(e){
 const {name,p,hit,stroke,feedback,x,z,shot,side,winner,second}=e
 return {name,slot:p?.slot,hit,stroke,feedback,x,z,shot,side,winner,let:e.let,second}
}
export function pack(m,step,events=[],force=false){
 const labels=events.map(e=>e.name)
 const update=force||labels.some(n=>['end','point','fault','reset'].includes(n))
 return {t:'frame',step,h:select(m,meta),b:{...m.ball},a:m.actors.map(wireActor),e:events,
  f:m.flight&&(force||labels.includes('hit'))?shotMeta(m.flight):undefined,
  time:m.flight?.time,score:update?m.score:undefined,stats:update?m.stats:undefined,
  review:(force||labels.includes('point'))&&m.review?wireReview(m.review):undefined}
}
// 180 degree rotation for the far end, never a reflection. The player
// holds the correct racket in the correct hand on both screens.
export const seated=(a,seat)=>a.map((_,i)=>a[i^seat])
const xz=pick('x z vx vz bx bz x0 z0 x1 z1 originX originZ strideX strideZ side')
const vector=(q,dir,keys=xz)=>{
 if(!q)return q
 const p={...q}
 if(dir<0)for(const k of keys)if(p[k]!=null)p[k]*=-1
 return p
}
const sideOf=seat=>seat%2?-1:1
const convert=(f,seat,doubles)=>{
 const dir=sideOf(seat),q=vector(f,dir)
 q.slot=f.slot^seat
 q.box*=dir
 q.net=vector(f.net,dir)
 q.aim=vector(f.aim,dir)
 q.reboundSpin=vector(f.reboundSpin,dir,['wx','wz'])
 q.launch=vector(f.launch,dir,['x','z','a','c','wx','wz'])
 return rebuildPath(q,doubles)
}
const localPlayer=(p,seat)=>{
 const a=vector(p,sideOf(seat))
 a.slot^=seat
 if(a.human!=null)a.human=a.slot===0?0:-1
 return a
}
export const localReview=(r,seat)=>{
 const dir=sideOf(seat),q=vector(r,dir,['winner','receiverX','receiverZ'])
 if(q.receiver!=null)q.receiver^=seat
 q.point=r.point.map(s=>{
  const p=localPlayer(s,seat)
  p.f=convert(s.f,seat,r.doubles)
  p.f.contact=p.contact
  p.at=vector(s.at,dir)
  p.players=seated(s.players,seat).map(k=>localPlayer(k,seat))
  return p
 })
 q.final=seated(r.final,seat).map(k=>localPlayer(k,seat))
 return q
}
function stroke(s,dir){
 if(!s)return null
 return {...vector(s,dir),hit:vector(s.hit,dir)}
}
export function decode(packet,seat,m,last){
 const dir=sideOf(seat),a=seated(packet.a,seat).map(({id,pose,s,w,p,c},local)=>{
   const q=Object.fromEntries(fields.map((k,i)=>[k,pose[i]]))
   return {...vector(q,dir),motionSeat:local^seat,...(m.teamSingles&&roster[id]?{d:roster[id]}:{}),swing:stroke(s,dir),wind:stroke(w,dir),plan:vector(p,dir),charge:vector(c,dir,['x'])}
 })
 const h=vector(packet.h,dir,['point','winner','serveAim'])
 h.last=h.last?{...h.last,slot:h.last.slot^seat}:null
 h.moment=h.moment?{...h.moment,slot:h.moment.slot^seat}:null
 if(h.celebrant!=null)h.celebrant^=seat
 h.server^=seat;h.receiver^=seat
 h.serveTarget=vector(h.serveTarget,dir)
 const v=packet.score
 if(v)h.score={...v,pts:seated(v.pts,seat%2),games:seated(v.games,seat%2)}
 if(packet.stats)h.stats=seated(packet.stats,seat%2)
 const f=packet.f?convert(packet.f,seat,m.doubles):packet.time!=null?last?.f:null
 const events=packet.e.map(e=>{
   const q=vector(e,dir,['x','z','side','winner'])
   if(q.slot!=null)q.p=m.actors[q.slot^seat]
   q.hit=vector(q.hit,dir)
   return q
 })
 return {step:packet.step,h,a,f,b:vector(packet.b,dir),time:packet.time,events,review:packet.review?localReview(packet.review,seat):null}
}
// Keep simulation and presentation separate. Clients cannot move players,
// change lifetimes or report hits or points to the server.
export function showFrame(m,from,to,step,emit=true){
 const h=from.h
 Object.assign(m,h)
 const k=to&&to.step>from.step?clamp((step-from.step)/(to.step-from.step)):0
 const strike=k>0&&to.h.phase==='live'&&to.f&&to.f!==from.f&&to.a[to.f.slot]?.swing?.time===0
 const blend=k>0&&(to.h.phase===h.phase||h.phase==='toss'&&strike)
 if(blend){
  tween(m,h,to.h,k,['clock','serveAim','serveDepth'])
  m.timer=lerp(h.timer,strike?(h.phase==='toss'?h.duration:h.timer+to.h.clock-h.clock):to.h.timer,k)
 }
 from.a.forEach((v,i)=>{
  const p=m.actors[i]
  Object.assign(p,v)
  if(m.teamSingles)p.seat=m.opts.players.indexOf(p.d.i)
  if(k>0){
   const span=to.h.clock-h.clock
   footClock(p,to.a[i],span*k,span)
  }
  if(blend)interpolatePlayer(p,v,to.a[i],k)
 })
 Object.assign(m.ball,from.b)
 if(blend)tween(m.ball,from.b,to.b,k,['x','y','z'])
 if(from.f){
  const span=blend&&to.f===from.f?lerp(from.time,to.time,k):from.time
  m.flight={...from.f,time:span,bounced:span>=from.f.length,crossed:span>=from.f.cross}
  if(!blend||to.f===from.f)Object.assign(m.ball,sample(m.flight,span))
 }else m.flight=null
 if(!emit||from.shown)return
 from.shown=true
 if(from.review&&from.review.no!==m.review?.no){
  m.review=from.review
  m.reviews.push(m.review)
  if(m.reviews.length>24)m.reviews.shift()
 }
 for(const e of from.events)m.emit({...e,f:e.name==='hit'?m.flight:undefined})
}
