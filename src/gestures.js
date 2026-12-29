import {clamp} from './physics.js'
import {drawSweep,finishTime,inkFor,shotBadge} from './sweep.js'

import {pickAim,aimMode,trailAim} from './placement.js'
export {pointerAim} from './placement.js'
function showPointer(app,h){
 return app.lastInput==='touch'?app.swipeOn&&!!h:app.lastInput==='mouse'&&app.pref.mouse!==2
}
// Preview the chosen landing intent locally, including the fraction of a
// network round trip before the server echoes a held input. Never change a
// shot by hovering. An active trail updates aim before the next server tick.
export function pointerTarget(ctrl,m){
 const a=ctrl.app,h=ctrl.mouseArm,pos=ctrl.mousePos
 if(!pos||!a.pref.hints||!showPointer(a,h))return null
 const p=m.me
 if(p.charge&&!h)return null
 const serve=m.phase==='serve'||m.phase==='toss'
 const returning=serve&&m.active===p
 if(serve?m.serving!==p&&!returning:m.phase!=='live'||m.active!==p||!p.plan)return null
 if(!h&&!returning&&m.phase==='toss')return null
 const aim=h?.aim??pickAim(a,pos.x,pos.y,innerWidth,innerHeight)
 const kind=h?.value.type??'flat'
 return serve&&!returning?m.serviceSpot(aim.x,-aim.z):m.aim(p,kind,aim.x,-aim.z,true)
}
// Keep both ends of a held swing. Dropping the oldest moves one by one
// erased the brush on mice that deliver many samples between video frames.
export function appendPoint(path,x,y,t){
 const last=path.at(-1)
 if(last&&Math.hypot(last.x-x,last.y-y)<1.6)return false
 if(path.length>=112){
  let n=1
  for(let i=2;i<path.length-1;i+=2)path[n++]=path[i]
  path[n++]=last
  path.length=n
 }
 path.push({x,y,t:Math.max(last?.t??t,t)})
 return true
}

// Timing the middle of the stroke leaves the button hold and release out.
// Estimate the two missing ends from the observed speed. With only two
// points there is no separate onset measurement, so keep the sample times.
function movingTime(path,chord,unit){
 const a=path[0],b=path.at(-1),total=b.t-a.t
 if(path.length<3||chord<.16||total<35)return Math.max(.034,total*.001)
 const radius=Math.min(.23,Math.max(6.8,.08*unit)/(unit*chord))
 const ux=(b.x-a.x)/(chord*unit)**2,uy=(b.y-a.y)/(chord*unit)**2
 let start,end,arrival
 for(const p of path){
  const u=(p.x-a.x)*ux+(p.y-a.y)*uy
  if(!start&&u>radius)start={t:p.t,u}
  if(u<1-radius){end={t:p.t,u};arrival=null}
  else if(!arrival)arrival={t:p.t,u}
 }
 if(!start||!end||end.u-start.u<.27){
  // A brief flick may only produce a midpoint and an endpoint.
  if(start&&arrival&&arrival.u-start.u>.27){
   const span=(arrival.t-start.t)/(arrival.u-start.u)
   // A low-rate mouse may report only one intermediate point on this
   // leg. Use the first sample at the end, ignoring a later release
   // with a few pixels of finger tremor.
   if(start.t-a.t>2*(arrival.t-start.t)||b.t-arrival.t>Math.max(32,span*.32))
    return Math.max(.034,span*.001)
  }
  return Math.max(.034,total*.001)
 }
 const span=(end.t-start.t)/(end.u-start.u)
 // Preserve natural acceleration when the peripheral samples really
 // were part of the stroke, but discard a long stationary interval.
 const begin=Math.max(a.t,start.t-span*start.u)
 const finish=Math.min(b.t,end.t+span*(1-end.u))
 return Math.max(.034,(finish-begin)*.001)
}
// Use two straight legs through the largest deliberate change of direction.
// This measures a backswing as well as a drive, but filters the jitter that
// would accumulate if every polling sample counted as extra travel.
export function strokePower(path){
 const a=path[0],b=path.at(-1)
 const chord=Math.hypot(b.x-a.x,b.y-a.y)
 let length=chord,elbow=0,left=0,right=0
 for(let i=1;i<path.length-1;i++){
  const p=path[i],l=Math.hypot(p.x-a.x,p.y-a.y),r=Math.hypot(p.x-b.x,p.y-b.y)
  if(l+r>length&&Math.min(l,r)>8){length=l+r;elbow=i;left=l;right=r}
 }
 const kink=elbow&&length-chord>Math.max(8,chord*.075)
 const travel=kink?length:chord
 if(travel<=7)return .18
 const time=kink?
  movingTime(path.slice(0,elbow+1),left/80,80)+movingTime(path.slice(elbow),right/80,80):
  movingTime(path,chord/80,80)
 const extent=clamp((travel-7)/119),speed=clamp((travel/time-110)/860)
 return .18+.22*extent+.60*Math.sqrt(extent)*Math.pow(speed,.82)
}
// A physical flick has the same meaning at any window size. Mouse
// coordinates are CSS pixels even on high-density Retina screens.
export function recognize(path,height){
 const a=path[0],b=path.at(-1)
 const unit=100
 const dx=(b.x-a.x)/unit,dy=(a.y-b.y)/unit
 const chord=Math.hypot(dx,dy)
 let bend=0,highest=0,lowest=0,viaX=0,viaY=0,range=0
 for(let i=1;i<path.length;i++){
  const p=path[i],x=(p.x-a.x)/unit,y=(a.y-p.y)/unit
  const off=(x*dy-y*dx)/Math.max(.08,chord)
  if(Math.abs(off)>Math.abs(bend)){bend=off;viaX=x;viaY=y}
  highest=Math.max(highest,y);lowest=Math.min(lowest,y)
  range=Math.max(range,x*x+y*y)
 }
 // Chord plus the strongest bend measures deliberate travel without
 // accumulating noisy sub-pixel steps while the button is held down.
 const dist=range<.132**2?0:Math.max(Math.sqrt(range),Math.hypot(viaX,viaY)+Math.hypot(dx-viaX,dy-viaY))
 const v=movingTime(path,chord,unit)
 const sweep=Math.abs(dx),rise=dy-lowest
 const cut=highest-dy
 const speed=clamp(dist/v/8.4)
 let type='flat'
 if(dist>.132){
  const vertical=dy>Math.max(.5,2.16*sweep)
  // A level end-to-end chord can be a U or an arch. Give the finishing
  // leg priority when it has reversed far enough to see a deliberate turn.
  // The turn must be bigger than mouse tremor and grow with the swing.
  const turns=sweep>.36&&Math.abs(bend)>Math.max(.14,sweep*.104)
  if(vertical&&(v>.159||dy>1.62)&&-lowest<.28)type='lob'
  else if(turns&&bend*dx>0&&rise>Math.max(.061,.28*cut))type='top'
  else if(turns&&bend*dx<0&&cut>Math.max(.061,.28*rise))type='slice'
  else if(rise>Math.max(.204,sweep*.27)&&dy>-.03&&rise>cut+.11)type='top'
  else if(cut>Math.max(.184,sweep*.249)&&cut>rise+.066)type='slice'
 }
 const swing=dist>.16
 const brush=clamp((type==='slice'?cut:rise)*.69+Math.abs(bend)*.48)
 return {type,swing,arc:clamp(bend,-1,1),brush:swing?brush:.5,tempo:swing?speed:.56,dx:clamp(dx,-1,1)}
}
// A deliberate takeback is optional. A plain swipe still works with either
// wing. Detect one predominantly lateral set, then read the *other* leg as
// the shot. This keeps aim, backswing distance and dwell out of spin / pace.
// The side is in the local player's view, including guests at the far end.
export function takeback(path,now=path.at(-1).t){
 const a=path[0]
 let sign=0,pivot=0,extent=0,drift=0
 for(let i=1;i<path.length;i++){
  const p=path[i],dx=p.x-a.x,dy=Math.abs(p.y-a.y)
  if(!sign&&Math.abs(dx)>=8)sign=Math.sign(dx)
  const out=sign*dx
  if(out>extent){pivot=i;extent=out;drift=dy}
  // A U / inverted U, change of height or little loop at the start of
  // a brush must not be mistaken for a separate preparation.
  if(extent<24){
   if(dy>15||out< -5)return
   continue
  }
  if(drift>extent*.43+4)return
  if(extent-out>=Math.min(15,9+.053*extent))
   return {side:sign,pivot}
  if(dy>extent*.52+15&&extent-out<3)return
 }
 // A small hold lets the runner set up before the forward swing starts.
 // The normal stroke is still available if the player simply releases.
 if(extent>=24&&extent<=108&&drift<=extent*.38+4&&now-path[pivot].t>=66)
  return {side:sign,pivot:0}
}
export function readStroke(path,height,now,allowSide=true){
 const take=allowSide&&takeback(path,now)
 const pivot=take?.pivot||0
 const forward=pivot?path.slice(pivot):path
 const g=recognize(forward,height)
 g.power=strokePower(forward)
 if(take)g.setSide=take.side
 return {g,pivot}
}
export const swingLabels={flat:'Flat',top:'Topspin',slice:'Slice',lob:'Lob',drop:'Drop'}
// Use the contact the game is actually planning. An underspin cut can
// take place before or after the bounce without a separate shot binding.
export function swingCall(plan,type,swung=true){
 if(plan?.high)return 'Overhead'
 if(plan?.volley){
  if((plan.drive||plan.driveVolley)&&(type==='flat'||type==='top'))return type==='top'?'Topspin volley':'Drive volley'
  if(type==='flat')return swung?'Punch volley':'Block volley'
  if(type==='top')return 'Lift volley'
  if(type==='slice')return 'Cut volley'
  if(type==='drop')return 'Drop volley'
  if(type==='lob')return 'Lob volley'
  return 'Volley'
 }
 return swingLabels[type]||'Flat'
}
// During a turn, a noisy sample can briefly change the call. Stabilize
// the preview for one frame or two. Release and physics always get the
// exact current path, even when a whole swipe arrived in a single frame.
export function guideCall(current,type,time){
 if(!current||type===current.type||current.type==='flat')return {type}
 const until=current.pending===type?current.until:time+(type==='flat'?38:16)
 return time>=until?{type}:{type:current.type,pending:type,until}
}
// Match and practice pad share the same classifier, direction and depth.
export function readSwing(path,height,time,base,trail=true,serving=false,high=false){
 const {g,pivot}=readStroke(path,height,time,!serving&&!high)
 const {aim,tip}=trail?trailAim(path,pivot,base):{aim:base,tip:null}
 if(serving){
  if(g.type==='lob')g.type='top'
 }else if(g.type==='slice'&&aim.z>.78&&g.power<.38&&(!trail||g.tempo<.44)&&!high){
  g.type='drop'
 }
 return {g,pivot,aim,tip}
}
export class PointerSwing{
 constructor(app,hand,ev){
  this.id=ev.pointerId
  this.path=[];this.app=app;this.hand=hand;this.width=innerWidth;this.height=innerHeight
  this.finger=!!ev.pointerType&&ev.pointerType!=='mouse' // keep the label clear of the thumb
  this.aim=ev.aim??pickAim(app,ev.clientX,ev.clientY,this.width,this.height)
  const m=app.match
  // A second tap on the serve confirms timing and keeps the chosen lane.
  if(m.phase==='toss'&&m.serving===m.me)this.aim={x:m.serveAim,z:-m.serveDepth}
  this.trail=aimMode(app.pref)===0
  this.base=this.aim
  this.add(ev,true)
 }
 add(ev,start=false){
  if(!appendPoint(this.path,ev.clientX,ev.clientY,ev.timeStamp))return
  this.readPath(ev.timeStamp,start)
 }
 settle(now){
  // Once the contact cue is near, resting briefly at the end of a
  // simple punch must not call for a run-around. A reversal still works.
  const m=this.app.match
  if(m.phase==='live'&&m.indicator<.38)return
  if(!this.value.setSide&&!this.checked&&this.path.length>1&&now-this.path.at(-1).t>=66){
   this.checked=true
   if(takeback(this.path,now))this.readPath(now)
  }
 }
 readPath(time,start=false){
  const m=this.app.match
  const serving=m.serving===m.me&&['serve','toss'].includes(m.phase)
  const {g,pivot,aim,tip}=readSwing(this.path,this.height,time,this.base,this.trail,serving,m.me?.plan?.high)
  if(!pivot&&g.setSide&&!this.value?.setSide&&m.phase==='live'&&m.indicator<.38)delete g.setSide
  this.pivot=pivot;this.aim=aim;this.tip=tip
  this.checked=false
  this.value=g
  this.guide=guideCall(this.guide,g.type,time)
  const h=this.hand
  if(start)h.set('mouse',g.type,true)
  else{
   // Update the prepared stroke in place. Re-pressing here would shorten
   // the measured setup time and create unintended serve timing pulses.
   h.down.set('mouse',g.type)
   h.trigger=g.type
   if(h.out.press)h.out.press=g.type
  }
  h.drag=this.aim
  h.out.gesture=g
 }
 get call(){
  return this.guide.until!=null&&performance.now()>=this.guide.until?this.value.type:this.guide.type
 }
 end(ev,cancel=false){
  if(!cancel)this.add(ev)
  this.hand.set('mouse',null,false)
  if(cancel){
   this.hand.out.release=this.hand.out.press=this.hand.out.gesture=null
   this.hand.out.cancel=true
   this.hand.drag=null
  }
 }
}
// Keep the power tag close to the gesture. Avoid the timing cue, the
// placement inset and the ball itself, especially on a narrow phone.
export function strokeTag(view,h,b,w,u,ball,gap){
 const high=27*u,pad=6*u,maxX=view.width-w-8,maxY=view.height-high-8
 const left=b.x-w-14*u,right=b.x+14*u
 const above=b.y-(h.finger?68:41)*u,below=b.y+(h.finger?37:14)*u
 const middle=b.x-w*.5
 const list=[[right,h.finger?above:below],[left,h.finger?above:below],[right,h.finger?below:above],[left,h.finger?below:above]]
 const avoid=[view.cueBounds,view.aimBounds]
 if(ball&&Number.isFinite(ball.x+ball.y))avoid.push({left:ball.x-gap,top:ball.y-gap,right:ball.x+gap,bottom:ball.y+gap})
 for(const r of avoid)if(r)list.push([middle,r.top-high-pad],[middle,r.bottom+pad],[r.left-w-pad,above],[r.right+pad,below])
 let pos,score=Infinity
 list.forEach(([a,d],i)=>{
  const x=clamp(a,8,maxX),y=clamp(d,8,maxY)
  let cost=i*7+Math.hypot(a-x,d-y)*.28
  if(i>3)cost+=Math.hypot(x-middle,y-b.y)
  if(y>view.height*.89||y+high<view.height*.086)cost+=46
  if(h.finger&&y+high>b.y-22*u&&y<b.y+25*u&&x<b.x+24*u&&x+w>b.x-24*u)cost+=180
  for(const r of avoid)if(r&&x+w+pad*.6>r.left&&r.right+pad*.6>x&&y+high+pad*.6>r.top&&r.bottom+pad*.6>y)cost+=3000
  // Keep a leftward swipe visible even if the preferred side would
  // put the label over the path or the tip of a long takeback.
  if(h.path)for(let j=0;j<h.path.length;j+=Math.ceil(h.path.length/10)){
   const p=h.path[j]
   if(p.x>x-pad&&p.x<x+w+pad&&p.y>y-pad&&p.y<y+high+pad){cost+=96;break}
  }
  if(i===h.tagSide)cost-=17
  if(cost<score){score=cost;pos={x,y,index:i}}
 })
 h.tagSide=pos.index
 return pos
}
export function drawGesture(c,ctrl,view,m){
 const h=ctrl.mouseArm,pos=ctrl.mousePos
 const age=ctrl.sweepEnd?(performance.now()-ctrl.sweepEnd.time)/finishTime:1
 if(age>=1||!ctrl.app.pref.motion)ctrl.sweepEnd=null
 if(!pos||(!ctrl.sweepEnd&&!showPointer(ctrl.app,h))||!['live','serve','toss'].includes(m.phase))return
 const visual=h||ctrl.sweepEnd
 const a=visual?.path[0]||pos,b=visual?.path.at(-1)||pos
 const read=h?.call??visual?.value.type
 const u=clamp(view.u,.83,1.5),color=inkFor(read)[0]
 c.save()
 c.lineJoin='round';c.lineCap='round'
 // A stroke crossing the incoming ball must never paint over it.
 const ball=m.phase==='live'?view.project(m.ball):null
 const gap=ball?clamp(view.radius(m.ball,.0335),6*u,37*u)+5*u:0
 if(ball&&Number.isFinite(ball.x+ball.y)){
  c.beginPath();c.rect(0,0,view.width,view.height)
  c.moveTo(ball.x+gap,ball.y);c.arc(ball.x,ball.y,gap,0,2*Math.PI)
  c.clip('evenodd')
 }
 for(const r of [view.aimBounds,view.cueBounds])if(r){
  c.beginPath();c.rect(0,0,view.width,view.height)
  c.rect(r.left,r.top,r.right-r.left,r.bottom-r.top);c.clip('evenodd')
 }
 drawSweep(c,visual,a,read,u,ctrl.sweepEnd?clamp(age):0)
 if(h){
  const server=m.serving===m.me&&m.phase==='toss'
  const side=h.value.setSide,plan=m.me.plan
  const label=side&&!plan?.high?(plan?.blocked?'Auto':(side*m.me.d.hand>0?'Forehand':'Backhand'))+' · ':''
  const text=server?({kick:'Kick serve',slice:'Slice serve',flat:'Flat serve'}[m.serving.serveKind]||'Serve'):
   label+swingCall(m.me.plan,read,h.value.swing)
  c.font='italic 800 '+Math.max(14,Math.round(16*u))+'px Game,sans-serif'
  const line=text.toUpperCase()
  const w=Math.min(view.width-18,c.measureText(line).width+22*u)
  const {x,y}=strokeTag(view,h,b,w,u,ball,gap)
  view.strokeBounds={left:x,right:x+w,top:y,bottom:y+27*u}
  shotBadge(c,x,y,w,u,color,line,h.value.power)
 }
 c.restore()
}
