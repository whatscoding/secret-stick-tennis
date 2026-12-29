// A player can change pace before a support step is over. Integrate the
// two shoes separately in the athlete's local court frame. A support foot
// stays at the same court position until it lifts. Only a swinging foot
// can retarget. The ball, hip translation and shot timing are independent.
import {receivers,returnBase} from './receiving.js'
import {clamp,ease,lerp} from './physics.js'
import {readyForm,avatarScale,movement,leadTime,finishTime,netForm} from './movement.js'
import {strokeForm,hungFoot,hungClock} from './strokes.js'
const {abs,sin,cos,hypot,min,max}=Math
const shoes=([l,r],beat)=>[l.x,l.z,l.yaw,l.rise,l.roll,r.x,r.z,r.yaw,r.rise,r.roll,beat]
function stance(p){
 const d=p.d
 const r=readyForm[d.i]
 const width=.22+.045*d.k.crouch+.292*strokeForm[d.i].width+r.width
 const a=p.readyAngle||0,t=returnBase(p),w=receivers[d.i][2]
 if(t)return [-1,1].map(sign=>({x:sign*lerp(width,w*cos(a),t),z:sign*lerp(r.lead,r.lead*.25-w*sin(a),t),
   yaw:-sign*r.toes+r.yaw*.164*(1-.74*t)+t*a,air:0,rise:0,roll:0,travel:0,tx:0,tz:0,ty:0}))
 return [-1,1].map(sign=>({x:sign*width,z:sign*r.lead,yaw:-sign*r.toes+r.yaw*.164,
    air:0,rise:0,roll:0,travel:0,tx:0,tz:0,ty:0}))
}
export const copyStep=q=>q?{...q,shoes:q.shoes.map(f=>({...f}))}:null
// Plan for the stance at landing. Blend the desired position of a shoe
// that's airborne, never a planted foot. Fast chases take priority over
// the ideal base, especially on last-second changes of shot type.
function shotBase(d,q,speed,sc){
 if(!q||q.stroke==='serve')return null
 const {stroke,wing,returning}=q
 const bh=wing<0,volley=stroke==='volley',smash=stroke==='smash'
 const start=leadTime(d,wing,stroke,returning),end=finishTime(d,wing,stroke)
 const t=q.time+.09
 const amount=ease((t+start)/(.39*start))*(1-ease((t-.35*end)/(.53*end)))*
  ease(q.intro??1)*(1-ease(q.abort||0))*(1-ease((speed-.59)/3.1))
 if(!amount)return null
 const f=strokeForm[d.i]
 const one=bh&&!volley&&(stroke==='slice'||d.k.bh_type==='1HBH')
 const low=clamp((.872-(q.hit?.y??1)/sc)*1.43)
 let width=f.width+low*(volley?.141:.1)-(one?.14:0)
 let step=volley?wing*.199*netForm[d.i].step:(bh?-f.cross:f.step)*(1-(returning?f.block*.37:0))
 let toe=smash?-.201:(bh?.146:-.143),outward=0
 // Turn the landing mark and the toes into the backhand together.
 // Shoe targets belong to the next step and never drag a support foot.
 if((d.i===11||d.i===8)&&stroke==='backhand'||d.i===5&&bh&&stroke==='slice'){
  const compact=returning?.62:1
  const outside=d.i===8
  const line=outside?-.154:d.i===11?-.08:.046
  width=lerp(width,line,compact)+low*.07
  step=lerp(step,outside?-.307:d.i===11?-.314:-.257,compact)
  toe=lerp(.176,outside?1.30:d.i===11?1.16:1.039,compact)
  outward=outside?.31:.09
 }
 if(d.i===6&&stroke==='forehand'){
  const a=hungFoot(hungClock(t,returning))
  width=a.width;step=a.step;toe+=a.toe;outward=a.outward
 }
 return {amount,width,step,toe,outward}
}
export function stepFeet(p,v,dt,serveReturn=false){
 const q=p.wind||p.swing,shot=q&&q.stroke!=='serve'
 // The first adjustment step follows the split. During a stationary
 // return the two shoes must finish landing before either can replant.
 if(!p.footing&&v<.15&&p.receive&&(p.split>0||p.absorb>.127))return
 if(!p.footing&&v<.15&&!shot)return
 const sc=avatarScale(p.d),sx=p.d.hand*p.side/sc,sz=p.side/sc
 const state=p.footing??={shoes:stance(p),last:-1,elapsed:1,px:p.x-dt*p.vx,pz:p.z-dt*p.vz,beat:0}
 const dx=(p.x-state.px)*sx,dz=(p.z-state.pz)*sz
 state.px=p.x;state.pz=p.z
 state.elapsed+=dt
 // Positions stay local to the rig. Left-handed animation and viewing
 // from the far end both rotate/mirror exactly once in the root matrix.
 const vx=p.vx*sx,vz=p.vz*sz
 const rel=hypot(vx,vz),ux=vx/max(rel,.01),uz=vz/max(rel,.01)
 const stride=movement[p.d.i].stride,rest=readyForm[p.d.i]
 // Keep the shoulders and both feet open for a short lateral adjustment.
 // A wide chase releases into a crossover. Remember the choice through a
 // stride so deceleration can't leave the shins on the wrong side.
 const range=abs((p.plan?.x??p.homeX??p.x)-p.x)
 const sideRun=abs(ux)>.68&&rel>.28
 if(!state.direction||state.direction!==Math.sign(ux)||p.split>0||v<.31){
  state.direction=sideRun?Math.sign(ux):0
  state.chase=range>1.82
 }
 if(range>2.14||v>4.18)state.chase=true
 if(v<1.63&&range<1.34)state.chase=false
 const shuffle=sideRun&&!state.chase&&!(serveReturn||q?.returning||p.receive>.25)&&!(shot&&q.time>-.21&&q.time<.17)?1-ease((v-3.05)/1.18):0
 state.shuffle=lerp(state.shuffle??shuffle,shuffle,1-Math.exp(-31*dt))
 const lateralStep=state.shuffle
 const run=ease((v-.48)/3.82)*(1-.79*lateralStep)
 const turn=Math.atan2(-vx,abs(vz)+.17)*ease((v-.79)/2.69)
 const facing=lerp(p.turnBlend*1.14,turn,.63)*(1-.855*lateralStep)
 const width=.22+.045*p.d.k.crouch+.292*strokeForm[p.d.i].width+rest.width
 const span=lerp(lerp(width,.142,ease((v-.25)/3.78)),min(.352,.242+rel*.044),lateralStep)
 const angle=clamp(facing,-1.52,1.52)
 const base=shotBase(p.d,q,v,sc)
 let lateral=span*cos(angle),depth=rest.lead*(1-run)-span*sin(angle)
 if(base){
  lateral=lerp(lateral,base.width,base.amount)
  depth=lerp(depth,base.step,base.amount)
 }
 const heading=(j,sign)=>{
  const ready=angle-sign*lerp(rest.toes,.071,run)+rest.yaw*.164*(1-run)
  return base?lerp(ready,base.toe-sign*.235-base.outward*j,base.amount):ready
 }
 const period=lerp(lerp(.205,.211,run),clamp(.168-.014*rel,.122,.157),lateralStep)/stride
 const leg=state.shoes
 // Redirect both airborne shoes during the split. The trailing foot
 // catches up to the lead rather than continuing a running cycle through
 // the landing. Never move a supporting foot sideways on the ground.
 if(!p.checkStep&&p.split>.115&&p.split<=.158&&!state.gather&&rel<3.84&&!shot){
  // Service landings have their own recorded transfer of weight.
  state.carry=q?.stroke!=='serve'
  state.gather=p.split+(state.carry?dt:0)
  for(const f of leg){
   // A split can be called while one shoe is still moving quickly.
   // Keep the velocity of that shoe instead of freezing it for a frame.
   f.carryX=f.air?f.speedX||0:0
   f.carryZ=f.air?f.speedZ||0:0
   f.air=0;f.takeX=f.x;f.takeZ=f.z;f.takeYaw=f.yaw;f.takeLift=f.rise;f.takeRoll=f.roll
  }
 }
 if(state.gather){
  const t=clamp(1-(p.split||0)/state.gather),part=ease(t)
  for(const [j,f] of leg.entries()){
   const sign=j?1:-1
   f.takeX-=dx;f.takeZ-=dz
   const drift=clamp(vx*.039,-.135,.135)
   // Cubic endpoint velocities in court space. The plant lands
   // stationary even when the player is moving across the baseline.
   const u=state.carry?state.gather*t*(1-t):0
   f.x=lerp(f.takeX,sign*(width+.023)+drift,part)+u*lerp(f.carryX,vx,t)
   f.z=lerp(f.takeZ,sign*rest.lead+clamp(vz*.032,-.11,.11),part)+u*lerp(f.carryZ,vz,t)
   f.yaw=lerp(f.takeYaw,-sign*rest.toes+rest.yaw*.164,part)
   f.rise=f.takeLift*(1-part);f.roll=f.takeRoll*(1-part)
  }
  state.beat*=1-part
  p.soles=shoes(leg,state.beat)
  if(t===1){state.gather=0;state.elapsed=.46;state.last=-1}
  return
 }
 // Read the last stride into a shot. A runner who reaches the ball
 // early brakes on the outside leg. Someone still chasing a wide ball
 // must be able to run straight through the hit.
 const closing=shot&&p.plan?((p.plan.x-p.x)*sx*ux+(p.plan.z-p.z)*sz*uz):Infinity
 const brake=clamp(((p.strideX-p.vx)*p.vx+(p.strideZ-p.vz)*p.vz)*.284)
 const stopping=shot?max(brake,ease((rel*.185-closing)/.61)*ease((q.time+.48)/.24)):0
 let start=-1,risk=-Infinity
 for(let j=0;j<2;j++){
  const f=leg[j],sign=j?1:-1
  f.x-=dx;f.z-=dz
  const bx=sign*lateral,bz=sign*depth
  const a=heading(j,sign)
  if(f.air>0){
   f.tx-=dx;f.tz-=dz
   const before=f.travel/f.air
   f.travel=min(f.air,f.travel+dt)
   const unit=f.travel/f.air,left=f.air-f.travel
   // Estimate the distance to mid-stance. Ease off when the player is
   // braking. Stop revising the landing a few frames before it happens.
   const lead=min(.128,period-.5*f.air)
   const predict=(left+lead)*(1-.89*brake)
   const ahead=clamp((rel*predict)-max(0,(ux*bx+uz*bz)-.115),0,rel*left+.397)
   const k=(1-Math.exp(-27*dt))*ease((left-.024)/.07)
   const plant=stopping*ease((sign*ux-.12)/.6)
   const distance=clamp(closing+.22,0,rel*left+.24)
   const reach=min(.35+distance,rel*left+.48)
   f.tx=lerp(f.tx,lerp(bx+ahead*ux,sign*reach,plant),k)
   f.tz=lerp(f.tz,lerp(bz+ahead*uz,bz+distance*uz,plant),k)
   // A trailing shuffle closes towards the lead foot. Never stride across
   // it while facing the net. Crossovers remain unrestricted.
   if(lateralStep>.65&&sign*ux<0&&!leg[1-j].air){
    const boundary=leg[1-j].x+sign*.166
    // The same landing commitment applies to a late shuffle.
    // Turning a crossover into a shuffle in its last two frames
    // would otherwise translate a planted toe over ten centimetres.
    if((f.tx-boundary)*sign<0)f.tx=lerp(f.tx,boundary,ease((lateralStep-.65)/.35)*(q?.stroke==='serve'?1:ease((left-.024)/.063)))
   }
   f.ty=lerp(f.ty,lerp(a,-sign*.52,plant),k)
   const e=ease(before),u=(ease(unit)-e)/max(1e-8,1-e)
   f.speedX=(f.tx-f.x)*u/dt;f.speedZ=(f.tz-f.z)*u/dt
   f.x=lerp(f.x,f.tx,u);f.z=lerp(f.z,f.tz,u);f.yaw=lerp(f.yaw,f.ty,u)
   const lift=sin(Math.PI*unit)
   f.roll=f.push*lift*lift*(1.36-.94*unit)
   f.rise=f.high*.86*lift**1.37+.136*f.roll
   if(unit>=1){
    f.rise=0;f.roll=0;f.air=0
   }
   continue
  }
  const err=hypot(f.x-bx,f.z-bz)
  const behind=-(f.x*ux+f.z*uz)
  const outward=hypot(f.x-sign*.1,f.z)
  // Hold a planted base through the turn, even if the ideal toe angle
  // changes. Release promptly if the hips carry past the foot.
  if(shot&&q.time>-.18&&q.time<.092&&v<1.98&&sign*f.x>.125&&outward<.39&&behind<.37)continue
  const need=err>.031||abs(f.yaw-a)>.128||v>.28
  if(!need)continue
  const next=state.last!==j
  const initial=state.elapsed>.42
  // A wide base needs a quick opening step before the crossover. After
  // the first push, shorten the stance when the planted leg trails.
  const late=outward>.321&&behind>.27
  const other=leg[1-j]
  const release=late?lerp(.103,.087,lateralStep):period
  const time=state.elapsed>=release&&(!other.air||other.travel/other.air>(late?.53:.62))
  if(!time||(!next&&other.air))continue
  let weight=err+.26*behind+(next?.525:0)
  if(initial&&v>.17)weight=1+sign*(abs(ux)>.34?ux:1)
  if(weight>risk){risk=weight;start=j}
 }
 if(start>=0){
  const j=start,f=leg[j],sign=j?1:-1,initial=state.elapsed>.42
  const dx=sign*lateral-f.x,dz=sign*depth-f.z
  const travel=hypot(dx,dz)
  const acc=clamp((v-hypot(p.strideX,p.strideZ))*1.81)
  const first=initial&&v<1.75
  f.air=first?.141:clamp(.122+.063*clamp(travel/.37)+.075*run+.032*acc,.122,.275)/stride
  f.air=lerp(f.air,clamp(.151-.004*v,.13,.151)/stride,lateralStep)
  f.travel=0;f.speedX=0;f.speedZ=0
  const gather=1-.58*stopping
  f.high=(.038+.019*lateralStep+(.103*run+.03*acc)*gather)*rest.lift
  f.push=(.045+.54*run+.091*acc)*clamp(-uz*cos(f.yaw)-ux*sin(f.yaw))*gather
  // At toe-off aim a half-step ahead in addition to root travel.
  const lead=rel*(f.air+period*.4)
  f.tx=sign*lateral+lead*ux;f.tz=sign*depth+lead*uz
  f.ty=heading(j,sign)
  state.last=j;state.elapsed=0
 }
 const [l,r]=leg
 const swing=clamp(((l.x-r.x)*ux+(l.z-r.z)*uz)/.698,-1,1)
 state.beat=lerp(state.beat,swing,1-Math.exp(-33*dt))
 // Replace the array each step. Replay frames can refer to this immutable
 // value without retaining the whole step planner or the simulation.
 p.soles=shoes(leg,state.beat)
 if(!shot&&state.elapsed>.75&&v<.03&&!l.air&&!r.air){
  p.soles=null;p.footing=null
 }
}
