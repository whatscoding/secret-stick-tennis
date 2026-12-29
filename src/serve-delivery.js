// Renderer-only service study. The toss/ballistic flight, server movement,
// launch and contact time remain authoritative in movement.js and Match.
import {Vector3,Quaternion,Matrix4} from 'three'
import {clamp,ease,lerp} from './physics.js'
import {key} from './timed-rows.js'
import {setGrip,tossRelease} from './service.js'
import {serviceGuides,serviceTakes} from './serve-takes.js'

const {sin,cos,abs,min,max,PI,sqrt,atan2}=Math
const rad=PI/180
const v=(...xyz)=>new Vector3(...xyz)
const up=v(0,1,0)
const unit=(a,b)=>ease(a/b)
const direction=(pitch,yaw)=>{
 const flat=cos(pitch*rad)
 return v(flat*sin(yaw*rad),sin(pitch*rad),-flat*cos(yaw*rad))
}
const vector=(rows,t)=>v(...key(rows,t))

// A string plane must contain its shaft. E.g. a shaft pitched up 80° cannot
// literally have a bed tilted 45° skyward. Project the face cue onto the
// feasible cone, preserving the forearm's side (and hence the leading edge).
function frame(axis,ref,tilt,wrist){
 const z=v(...ref)
 z.addScaledVector(axis,-axis.dot(z)).normalize()
 const lift=up.clone().addScaledVector(axis,-axis.y)
 const radius=lift.length()
 if(radius>.001){
  lift.divideScalar(radius)
  const side=axis.clone().cross(lift)
  if(side.dot(z)<0)side.negate()
  const y=clamp(-sin(rad*tilt)/radius,-.945,.945)
  const wanted=lift.multiplyScalar(y).addScaledVector(side,sqrt(1-y*y))
  // At the near-vertical singularity the signed tilt is a forearm cue.
  // An open waiter tray, a leading edge, and the rollover are independent.
  const weight=unit(radius,.57)*(wrist===1?.54:wrist===3?1:.84)
  z.lerp(wanted,weight).normalize()
 }
 const x=axis.clone().cross(z).normalize()
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,axis,z))
}

// Interpolate vectors through vertical, never Euler yaw across its pole.
// A hidden slot is an interior tangent on the same arc as the last and
// next visible samples. The drop is a pitch minimum from the occlusion note,
// not a switch to another serve. None of the hidden rows reset the wrist.
function orientation(g,sweep,clock,drive){
 const rows=[]
 const put=(u,axis,ref,tilt=0,state=0)=>{
  const q=frame(axis,ref,tilt,state)
  const prev=rows.at(-1)
  const sign=prev&&prev[4]*q.x+prev[5]*q.y+prev[6]*q.z+prev[7]*q.w<0?-1:1
  rows.push([u,...axis.toArray(),...q.toArray().map(k=>sign*k)])
 }
 const cue=(i,ref,u=g[i][0])=>{
  const [,pitch,yaw,tilt,,,,,state]=g[i]
  put(u,direction(pitch,yaw),ref,tilt,state)
 }
 const [,p2,y2,f2]=g[2], [,p3,y3,f3,,,,hidden]=g[3], [,p4,y4,f4]=g[4]
 const compact=!hidden&&g[3][8]===3
 // The live ball rests on the throat before the hands separate.
 put(0,v(...setGrip.slice(3)).normalize(),[1,.39,-.15],-19)
 cue(0,[.85,.21,.56],.098)
 cue(1,[.52,.17,.94])
 if(sweep)put(sweep[0],direction(sweep[1],lerp(g[1][2],y2,.55)),[.72,.02,.74],lerp(g[1][3],f2,.5),g[2][8])
 cue(2,[.95,-.075,.36])
 if(hidden){
  // Continuous shoulder external rotation. Curve around the far shoulder
  // instead of taking the chord from an upright hoop to a hidden hoop.
  const back=180+clamp((p2-25)*.55+(y2-95)*.21,8,42)
  put(.417,direction(lerp(p2,4,.81),back),[.88,.025,.41],lerp(f2,f3,.41),1)
  put(.461,direction(p3*.63,back-4),[.95,.05,.29],lerp(f2,f3,.82),1)
 }
 cue(3,compact?[.71,-.51,.63]:[.94,.06,.32])
 // The rear view fixes horizontal and vertical displacement, not the
 // sign of depth. On the rise the hoop trails the hand. A few slot
 // headings resolve the other way and would make the tip retreat from
 // the net at impact. Choose the trailing branch with identical x and y.
 const trail=abs(y4)<90?(y4<0?-180:180)-y4:y4
 if(!compact){
  // The tip has to go out around the elbow. A shortest great-circle
  // interpolation here sends it through the forearm on the way back up.
  const out=lerp(y3,trail,.47)
  const slot=direction(lerp(p3,p4,.55),out)
  put(.543,slot,[.86,.07,-.31],lerp(f3,f4,.58),1)
 }
 const incoming=direction(p4,trail)
 put(.58,incoming,[.943,.111,-.343],f4,g[4][8])
 // A scalar pitch interpolator stops at the overhead maximum. The
 // physical shaft travels fastest through it. Keep a shared tangent
 // either side of impact, timed to this player's own leg-drive interval.
 const impact=direction(g[5][1],g[5][2])
 const exit=direction(g[6][1],g[6][2])
 const tangent=exit.clone().sub(incoming).add(v(0,0,-.627))
 tangent.addScaledVector(impact,-tangent.dot(impact)).normalize()
 const speed=clamp(9.61/drive,36,51)
 const strikeAxis=t=>impact.clone().multiplyScalar(cos(t*speed)).addScaledVector(tangent,sin(t*speed))
 if(p4<0)put(.605,direction(19,134),[.91,.13,-.36],f4*.77,1)
 put(key(clock,-.01)[0],strikeAxis(-.01),[.5,0,.86],g[5][3],2)
 cue(5,[0,0,1])
 put(key(clock,.012)[0],strikeAxis(.012),[-.5,.31,.8],g[5][3],2)
 put(.704,direction(lerp(82,g[6][1],.455),g[6][2]*.25),[-.66,.51,.66],g[6][3]*.56,2)
 cue(6,[-.955,.28,.17])
 cue(7,[-.27,.19,.97])
 cue(8,[.481,.172,.857])
 return rows
}

// A rotation-minimizing frame preserves the wrist through an upright or
// hidden shaft. Transport out from the square face at impact. Convert the
// ten-fps bed estimates into roll about this shaft, not world pitch. A
// rear silhouette sees both faces as one plane. Resolve that ambiguity
// against a leading edge before the strike and an outward roll after it.
const resolution=200 // all nine source phases sit on this grid
const back=v(0,0,1)
function transport(angle,clock,hiddenSlot){
 const base=Array(resolution+1),index=u=>Math.round(u*resolution)
 const strike=index(.65),at=u=>v(...key(angle,u).slice(0,3)).normalize()
 const target=u=>new Quaternion(...angle.find(row=>row[0]===u).slice(4))
 base[strike]=target(.65)
 for(const sign of [-1,1]){
  let last=at(.65)
  for(let j=strike+sign;j>=0&&j<=resolution;j+=sign){
   const next=at(j/resolution)
   base[j]=new Quaternion().setFromUnitVectors(last,next).multiply(base[j-sign])
   last=next
  }
 }
 const read=u=>{
  const a=back.clone().applyQuaternion(base[index(u)])
  const b=back.clone().applyQuaternion(target(u))
  return atan2(at(u).dot(a.clone().cross(b)),a.dot(b))
 }
 const near=(x,ref,step=PI)=>x+Math.round((ref-x)/step)*step
 const observed=(u,ref,minAngle,maxAngle)=>clamp(near(read(u),ref),minAngle,maxAngle)
 const slot=abs(clock[4][0])
 const drop=observed(.5,1.52,1.06,2.133)
 // In the longer hidden intervals (Pranav and Vien), keep the forearm
 // lagging through the rise. The square face at impact and the time of
 // the deep drop determine the interior roll, with no new visible edge.
 const lower=slot*21,upper=min(1.626,slot*33)
 const edge=hiddenSlot?
  clamp(drop*sqrt(slot/abs(clock[3][0])),lower,upper):
  observed(.58,1.18,lower,upper)
 const load=observed(.36,drop,drop-1.15,drop+1.15)
 const release=near(read(.18),load)
 const start=near(read(0),release,2*PI)
 const sweep=observed(.76,-1.787,-2.26,-1.233)
 const land=near(read(.88),sweep)
 const roll=[
  [clock[0][0],start],
  [lerp(clock[0][0],clock[1][0],.56),near(read(.098),(start+release)*.5)],
  [clock[1][0],release],[clock[2][0],load],
  [clock[3][0],drop],[clock[4][0],edge],[0,0],
  [clock[6][0],sweep],[clock[7][0],land],
  [clock[8][0],near(read(1),land,2*PI)]
 ]
 return {base,roll}
}

function legClock(frames){
 // A rear camera measures the gather best from the deuce court. If the
 // two shoes overlap at address, retain the observed plant timing instead
 // of inferring a large lateral step from a few pixels of separation.
 const prep=frames.slice(0,9)
 const heel0=.5*(prep[0][9]+prep[1][9])
 const rise=Math.max(...prep.map(q=>q[9]))-heel0
 const start=.5*(prep[0][10]+prep[1][10])
 const spread=start-Math.min(...prep.slice(3,8).map(q=>q[10]))
 const seen=spread>116&&spread>start*.58
 let close=0,press=0
 return {
  seen,raised:rise>57,
  steps:prep.map(row=>{
   // The two shoes separate after the gather. Don't reverse the slide
   // when the toes turn or the trailing leg starts to unload.
   if(seen)close=max(close,clamp((start-row[10])/spread))
   if(rise>57)press=max(press,clamp((row[9]-heel0)/rise))
   return [row[0]*.001,close,press]
  })
 }
}
const sequence=new WeakMap()
function curves(take,guide,r){
 // The same take may be the fallback for a second delivery. Its timing
 // and contact velocity still belong to the selected service rhythm.
 if(!sequence.has(r))sequence.set(r,new WeakMap())
 const bank=sequence.get(r)
 const saved=bank.get(take)
 if(saved)return saved
 const [trophy,drop,slot,sweep,land,reset]=take.marks.map(n=>n*.001)
 const time=[-r.windup,-r.release,-trophy,-drop,-slot,0,sweep,land,reset]
 const clock=guide.map((row,i)=>[time[i],row[0]])
 const angle=orientation(guide,take.sweep&&[key(clock,take.sweep[0]*.001)[0],take.sweep[1]],clock,r.drive)
 const rows=take.frames
 // The far-side server is too small for wrists. The other untracked serve
 // is Kevin Fu's. Fit only these to each player's own compact platform cues.
 const arm=rows?rows.slice(0,9).map(a=>[a[0]*.001,...a.slice(1,4).map(x=>.001*x)]):
  take.source==='profile'?
  [[-r.release,.37,-.392,.153],[-.56,.33,-.128,.281],[-trophy,.219,.128,.37],[-.235,.175,.189,.338],[-drop,.149,.233,.279]]:
  [[-r.release,.31,-.386,.224],[-.51,.264,-.192,.344],[-trophy,.101,.102,.413],[-.218,.055,.158,.401],[-drop,.089,.278,.28]]
 const contact=direction(guide[5][1],guide[5][2])
 // Shoulder-relative positions after impact. The two untracked takes use
 // their forearm and angle cues to locate the forward side of the arc.
 const wide=clamp((direction(guide[6][1],guide[6][2]).x+.158)*.358,-.158,.222)
 const after=rows?rows.slice(-3).map(a=>a.slice(1,6).map(x=>x*.001)):
  [[.105+wide,.035,-.559,.152,-.222],[-.102+wide,-.385,-.307,.064,-.305],[-.302,-.385,-.18,.041,-.384]]
 const legs=rows&&legClock(rows)
 const result={clock,angle,arm,contact,trophy,drop,sweep,land,reset,wide,after,legs,...transport(angle,clock,guide[4][7])}
 bank.set(take,result)
 return result
}

// Common contact clock for all joints in the render pass, including the
// pre-serve in a live match, ad court, a second serve and the stroke viewer.
export function serviceStudy(p,r,t){
 const k=p.d.id,bank=serviceTakes[k]
 if(!bank)return null
 const g=serviceGuides[k]
 const take=bank[p.second?'second':p.ad?'ad':'serve']||bank.serve
 const path=curves(take,g,r)
 const u=key(path.clock,t)[0]
 const [ax,ay,az]=key(path.angle,u)
 const axis=v(ax,ay,az).normalize()
 const [, , ,chest,belt,elbow,,,offHand]=key(g,u)
 const frame=take.frames?key(take.frames,1000*t).map(x=>x*.001):null
 const lane=(p.ad?-1:1)*p.d.hand
 const close=(1-ease((u-.256)/.326))*lane
 const set=unit(t+r.release+.183,.382)
 const shoulder=frame?frame[6]:unit(t+r.release+.05,r.release-path.trophy)
 const knee=frame?frame[5]:unit(t+r.release-.031,r.release-path.trophy)
 const extension=1-unit(t+path.drop+.055,path.drop+.051)
 const fold=(.168+.832*shoulder)*set*extension
 const bend=knee*unit(t+r.release+.07,.189)*(1-unit(t+r.drive,r.drive-.012))
 const feet=path.legs&&key(path.legs.steps,t)
 const done=unit(t-.32,.291)
 const turn={
  chest:lerp(lerp(-1.31+.116*lane,-chest*rad+.082*close,set),-.074,done),
  belt:lerp(lerp(-.999+.09*lane,-belt*rad+.066*close,set),-.041,done),
  front:-.424+.086*lane,back:-1.503+.044*lane
 }
 return {axis,turn,u,t,fold,bend,path,frame,elbow,offHand,feet}
}

// Place the arm relative to the loaded shoulder. Its projected wrist and
// elbow depth are per-take measurements until the fast, hidden unwind.
// From then on the same physical ball position constrains every delivery.
export function serveArms(study,shoulder,at,bed,ready,across){
 const {t,path,axis}=study
 const {drop,sweep,land,reset,wide,after}=path
 const pre=path.clock[0][0],release=path.clock[1][0]
 const grip=vector(path.arm,t).add(shoulder)
 const split=unit(t-pre,release-pre+.014)
 // Sweep around the hip on the way to a wide backswing, especially
 // when the hand ends up behind the back in the rear-camera projection.
 const clear=clamp((.15-grip.x)*.435,0,.122)
 grip.lerp(v(...setGrip.slice(0,3)),1-split)
 grip.x+=clear*4*split*(1-split)
 const arc=unit(t+.344,.197)*(1-unit(t+.074,.074))*across
 grip.x-=arc*.042
 grip.z+=arc*.024
 // Let the ball stay fixed even when the toss is changed from flat to kick.
 const reach=path.contact.clone()
 reach.x+=clamp((at.x-.183)*.62,-.125,.105)
 reach.z+=.018*across
 reach.normalize()
 const strike=unit(t+drop,drop)*(1-unit(t,.055))
 axis.addScaledVector(reach.clone().sub(path.contact),strike).normalize()
 const goal=at.clone().addScaledVector(reach,-bed)
 if(t>-drop-.091){
  const [roll,cross,rise]=after
  const dropPoint=path.arm.at(-1)
  const reachT=clamp(.67*drop,.068,.092)
  const finish=vector([
   [-drop-.125,dropPoint[1]*.81,1.289,dropPoint[3]+.202],
   [-drop,goal.x*.641+dropPoint[1]*.609,goal.y-.475,dropPoint[3]-.121],
   [-reachT,goal.x+.109,goal.y-.279,goal.z+.603],
   [-.039,goal.x+.118,goal.y-.121,goal.z+.294],
   [0,...goal.toArray()],
   [.033,goal.x+.012+.17*wide,goal.y-.166,goal.z-.157],
   [sweep+.022,shoulder.x+roll[0]+wide*.39+.073*across,shoulder.y+roll[1]+.061+.051*across,shoulder.z+roll[2]],
   [land,shoulder.x+cross[0]-.118+wide*.24,shoulder.y+cross[1],shoulder.z+cross[2]],
   [lerp(land,reset,.468),-.371+wide*.36,.792+cross[1]*.159,-.482],
   [reset,rise[0]*.566+.058,1.299+rise[1],-.473+rise[2]*.251],
   [lerp(reset,.61,.5),.026,1.029,-.545],
   [.61,...ready.slice(0,3)]
  ],t)
  grip.lerp(finish,unit(t+drop+.091,.101))
 }
 if(t>reset)axis.lerp(v(...ready.slice(3)).normalize(),unit(t-reset,.61-reset)).normalize()
 return grip
}

// The elbow leads the racket. If it remains in the raised trophy
// position while the shaft drops behind the back it folds the frame right
// down the forearm. Instead rotate the bend plane around the upper arm as
// the player coils, leads with the elbow, extends and rolls over the ball.
const arc=[
 [.30,.331,-.937,.525],[.36,.527,-.834,.411],
 [.417,.936,-.201,.094],[.457,.936,.481,-.396],
 [.50,.677,.979,-.557],[.543,.568,.595,-.947],
 [.58,.422,.196,-.973],[.65,.461,-.168,-.675],
 [.724,.943,-.351,-.072],[.83,.783,-.817,.415]
]
export function serviceArm(study,arm,reach){
 const {u}=study
 const lift=unit(u-.292,.093)*(1-unit(u-.662,.091))
 if(!lift)return 0
 const guide=vector(arc,u)
 guide.addScaledVector(reach,-guide.dot(reach))
 arm.lerp(guide.normalize(),lift).normalize()
 // The forearm is above the shoulder here. The general rib-clearance
 // solver has two equivalent arcs on opposite sides of this position.
 return unit(u-.376,.071)*(1-unit(u-.571,.061))
}

export function serviceReach(study,shoulder,hand){
 const {t,elbow}=study
 const loaded=unit(t+study.path.trophy+.123,.123)*(1-unit(t+.021,.019))
 const pass=unit(t,.01)
 const follow=pass*(1-unit(t-.431,.141))
 const extend=unit(t+.041,.035)*(1-pass)
 if(extend){
  const d=hand.distanceTo(shoulder)
  shoulder.lerp(hand,clamp(d-.612,-.016,.016)*extend/max(.01,d))
 }
 const d=hand.distanceTo(shoulder)
 const length=min(.612,sqrt(.321**2+.294**2-2*.321*.294*cos(elbow*rad)))
 if(loaded||follow)hand.lerp(shoulder,(d-length)*(loaded+follow)/max(.01,d))
}

export function serveToss(study,r,ball,shoulder){
 const {t,path,frame,offHand}=study
 if(t< -r.release)return v(ball.x,ball.y-.052,ball.z+.015)
 const {trophy,drop,sweep,land,reset,after}=path
 const hold=clamp(-trophy+.083,-.434,-.281)
 const lateral=frame?clamp((frame[3]-.139)*.758,-.186,.182):.036
 const height=frame?clamp((frame[4]-.503)*.45,-.083,.057):0
 const tucked=unit(offHand-1,.86)
 const [close,down,out]=after
 const hand=vector([
  [-r.release,tossRelease.x,tossRelease.y-.052,tossRelease.z+.015],
  [-r.release+.066,.032+lateral*.39,1.819+height*.41,-.52],
  [-r.release+.205,lateral,1.956+height,-.331+height*.5],
  [hold,lateral*.837,1.905+height,-.329+height*.5],
  [-drop-.055,.053+lateral*.69,1.609+.058*(1-tucked),-.414],
  [-drop*.47,.041,1.237,-.449],
  [.019,-.042,1.169,-.434],
  [sweep+.025,-.332+.59*close[3],1.194+.727*close[4],-.412-.47*close[4]],
  [land+.034,-.464+.46*down[3],1.056+.562*down[4],.022-.34*down[3]],
  [lerp(land,reset,.773),-.398+.37*out[3],1.165+.463*out[4],-.134+.22*out[3]],
  [.474,-.278,1.133,-.379],
  [.609,-.024,1.024,-.494]
 ],t)
 if(frame){
  const lift=unit(t+r.release,.142)*(1-unit(t+.306,.137))
  const high=v(frame[3],frame[4],frame[10]).add(shoulder)
  hand.lerp(high,lift)
 }
 return hand
}

// Parallel transport onto the final IK shaft. No grip change, no Euler roll,
// and no movement of the contact point when the forearm pronates.
export function serviceFace(study,axis,kind,home){
 const {t,u,path}=study
 const pos=clamp(u)*resolution,i=Math.min(resolution-1,Math.floor(pos))
 const orientation=path.base[i].clone().slerp(path.base[i+1],pos-i)
 const q=new Quaternion().setFromUnitVectors(up.clone().applyQuaternion(orientation),axis).multiply(orientation)
 const cut=kind==='slice'?.122:kind==='kick'?-.069:0
 q.multiply(new Quaternion().setFromAxisAngle(up,key(path.roll,t)[0]+cut*(1-unit(abs(t),.046))))
 if(t>study.path.reset)q.slerp(home,unit(t-study.path.reset,.605-study.path.reset))
 return q
}
