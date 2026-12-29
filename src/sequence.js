import {Vector3,Quaternion,Matrix4,Euler} from 'three'
import {B} from './model.js'
import {clamp,lerp,ease} from './physics.js'
import {equipment,TIP,rimBelowCenter} from './gear.js'
import {gripTurn,wristOf,racketPose,bevelPose} from './grips.js'
import {avatarScale,driveLead,driveFinish} from './movement.js'
import {phraseFor} from './stroke-clips.js'
export {phraseFor}
const {sin,cos,abs,min,max,hypot,PI}=Math
const deg=PI/180
const v=(...r)=>new Vector3(...r),q=()=>new Quaternion()
const down=v(0,-1,0),up=v(0,1,0),one=v(1,1,1),zero=v()
const identity=q()
const turn=(yaw=0,pitch=0,bank=0)=>q().setFromEuler(new Euler(pitch*deg,yaw*deg,bank*deg,'YXZ'))
const pt=(m,i)=>v().setFromMatrixPosition(m[i])
const rot=(m,i)=>q().setFromRotationMatrix(new Matrix4().extractRotation(m[i]))
const fade=(t,a,b)=>ease((t-a)/(b-a))
const phase=(t,a,b,c,d)=>fade(t,a,b)*fade(t,d,c)
import {key} from './timed-rows.js'
import {sampleTake,sourceClock} from './backhands.js'
export {key}
const metric=(a,i=0)=>v(a[i],a[i+1],a[i+2]).multiplyScalar(.01)
function limb(m,i,hinge,origin,bend,end,a,b){
 const l=bend.clone().sub(origin),r=end.clone().sub(bend)
 const x=l.length()/a,y=r.length()/b
 l.normalize();r.normalize()
 const top=q().setFromUnitVectors(down,l)
 const bottom=q().setFromUnitVectors(l,r).multiply(top)
 m[i].compose(origin,top,v(1,x,1))
 m[i+2].compose(bend,bottom,v(1,y,1))
 m[hinge].compose(bend,top.slerp(bottom,.5),one)
}
function hinge(a,b,pole,A,B,force=0,angle=164,soft=false){
 const u=b.clone().sub(a),length=max(.001,u.length())
 u.divideScalar(length)
 const channel=clamp((A*A+length*length-B*B)/(2*length),0,length)
 const h=A*A-channel*channel
 const auto=soft?Math.sqrt(.5*(h+hypot(h,.018))):Math.sqrt(.00041+(h>0?h*h/(h+.00164):0))
 const mid=lerp(channel,length*A/(A+B),force)
 const radius=lerp(auto,length*.5*Math.tan(.5*deg*(180-angle)),force)
 pole.addScaledVector(u,-u.dot(pole))
 if(pole.lengthSq()<.0001)pole.crossVectors(u,v(1,0,0))
 return a.clone().addScaledVector(u,mid).addScaledVector(pole.normalize(),radius)
}
// Solve for the bend on the two arm segments, whose lengths are unequal.
// With a flexed elbow a midpoint hinge lengthens the forearm at the wrap.
// Let the collar travel a small distance first, then relax angular fidelity
// on a difficult reach instead of stretching a locked hand off the handle.
function trackedArm(start,wrist,pole,force,theta,trust,exact){
 const a=.31,b=.273
 const ray=wrist.clone().sub(start)
 let r=max(.001,ray.length())
 ray.divideScalar(r)
 const limit=Math.sqrt(a*a+b*b-2*a*b*cos(theta*deg))
 const shift=.034*Math.tanh((r-lerp(min(.576,r),limit,force))/.043)*trust-(exact?.022*ease((.55-r)/.048)*trust:0)
 start.addScaledVector(ray,shift)
 r-=shift
 // Gradually take up the guide arm's last few millimetres of reach.
 // A hard length stop makes the elbow accelerate as the arm straightens.
 const straight=r/.579
 const soft=exact?max(1,straight):.5*(1+straight+Math.hypot(1-straight,.051))
 const scale=lerp(soft,r/limit,force)
 // Never shorten a limb to hold a contact angle while the player is
 // transitioning back to ready. The elbow is free to fold on a miss.
 const fit=clamp(scale,max(.954,r/.58),max(1.046,r/.58))
 // With very little room between hip and ball the elbow has to bend.
 // Do not shorten the humerus and forearm to mimic a straight drive.
 const adjusted=exact?lerp(fit,max(.951,scale),fade(trust,.76,1)):fit
 const center=clamp((r*r+(a*a-b*b)*adjusted*adjusted)/(2*r),.001,r)
 const radius=Math.sqrt(max(.0001,a*a*adjusted*adjusted-center*center))
 pole.addScaledVector(ray,-ray.dot(pole))
 if(pole.lengthSq()<.0001)pole.crossVectors(ray,v(1,0,0))
 return start.clone().addScaledVector(ray,center).addScaledVector(pole.normalize(),radius)
}
const shoeHeight=a=>max(.089*cos(a)+.079*sin(a),.086*cos(a)+.141*sin(a),.07*cos(a)+.186*sin(a))
function footing(clip,t,j){
 const [x,z,yaw,elevation,heel]=key(j?clip.right:clip.left,t)
 const a=heel*deg,b=yaw*deg
 const ground=shoeHeight(a)
 // Rotate around the actual ball of the shoe. A locked toe contributes
 // no translation until its heel leaves the floor.
 const shift=.178*(1-cos(a))+.07*sin(a)
 return {end:v(x*.01-sin(b)*shift,ground+elevation*.01,z*.01-cos(b)*shift),
  pose:turn(yaw,-heel),toe:b,roll:a,rise:elevation*.01}
}
// Cushion a very deep lunge before the knee reaches court level.
// The hinge can point straight down in the middle of a crossover.
// Fade out the lateral correction there so the knee never switches
// abruptly between the two sides of the leg.
function supportKnee(start,ankle,knee,trust){
 const margin=max(0,.135-knee.y)
 if(!margin)return
 const axis=ankle.clone().sub(start).normalize()
 const base=start.clone().addScaledVector(axis,axis.dot(knee.clone().sub(start)))
 const dir=knee.clone().sub(base),radius=dir.length()
 const lift=up.clone().addScaledVector(axis,-axis.y)
 const limit=lift.length()*radius
 if(limit<.001)return
 lift.normalize()
 const across=axis.clone().cross(lift)
 const shift=margin*margin/(margin+.122)*trust
 const h=clamp((knee.y+shift-base.y)/limit,-1,1)
 const width=radius*Math.sqrt(max(0,1-h*h)),prev=dir.dot(across)
 const weight=ease(abs(prev)/.265)*Math.sign(prev)
 knee.copy(base).addScaledVector(lift,h*radius).addScaledVector(across,prev+weight*(width-abs(prev)))
}
function followFoot(f,p,i,t){
 // Only a player who has arrived in time can copy the filmed heel
 // rise. Keep a running step or an active split under the foot planner.
 const sole=p.soles
 if(!sole)return
 const settled=fade(hypot(p.vx,p.vz),3.25,.61)*(1-phase(p.split||0,0,.077,.158,.244))
 const use=settled*fade(sole[5*i+3],.095,.008)*phase(t,-300,-138,201,430)
 if(!(use>0))return
 // Transfer rotation about the toe, not the ankle. The other foot must
 // be on the court before we allow an extra lift on the free side.
 const roll=Math.asin(clamp(v(0,0,1).applyQuaternion(f.pose).y,-1,1))
 const turn=use*max(0,f.roll-roll)
 const pitch=roll+turn
 const pivot=v(0,-.07,-.178)
 const anchor=pivot.clone().applyQuaternion(f.pose)
 f.pose.multiply(q().setFromAxisAngle(v(1,0,0),-turn))
 const delta=anchor.sub(pivot.applyQuaternion(f.pose))
 f.end.x+=delta.x;f.end.z+=delta.z
 const available=max(0,f.end.y-shoeHeight(roll))
 const free=fade(sole[5*(1-i)+3],.074,.012)
 // Preserve the current air gap on a landing step. Rotating a shoe
 // cannot plant it while the locomotion controller is still moving it.
 f.end.y=shoeHeight(pitch)+max(available,use*free*f.rise)
}
function basis(axis,normal){
 const x=axis.clone().cross(normal)
 if(x.lengthSq()<1e-5)x.set(1,0,0)
 x.normalize()
 return q().setFromRotationMatrix(new Matrix4().makeBasis(x,axis,x.clone().cross(axis)))
}
// During the loop the racket can point over 180° away from its ready
// position. Follow the take's continuous rotation, including that extra
// turn. The high setup of a cut shares the same reference as the ready grip.
const setup=new Quaternion(-.42,.86,.08,.08)
function startSide(q){
 if(q.dot(setup)<0)q.set(-q.x,-q.y,-q.z,-q.w)
 return q
}
function arc(a,b,t){
 if(a.dot(b)>=0)return a.slerp(b,t)
 const mid=new Quaternion(a.x+b.x,a.y+b.y,a.z+b.z,a.w+b.w).normalize()
 return t<.5?a.slerp(mid,t*2):mid.slerp(b,t*2-1)
}
// Animate the whole unit before locking the frame to a particular ball.
// Only the final corrections are shared by the strokes.
export function play(m,p,state,frame,first=false,clip=phraseFor(p)){
 if(!clip)return frame
 const {d,side:s}=p,w=p.wind||p.swing,h=d.hand,sc=avatarScale(d)
 const hit=w.hit,wing=w.wing,kind=w.stroke
 const back=wing<0,slice=kind==='slice',single=back&&(slice||d.k.bh_type==='1HBH'),both=back&&!single
 const weapon=equipment[d.i],bed=weapon.center/sc
 const origin=v((hit.x-(w.originX??p.x))*s*h,hit.y,(hit.z-(w.originZ??p.z))*s).divideScalar(sc)
 const begin=driveLead(d,wing,kind,w.returning),end=driveFinish(d,wing,kind)
 const entry=clip.hip[0][0],exit=clip.hip.at(-1)[0],ms=w.time*1e3
 const span=ms<0?begin*1e3:end*1e3
 const k=clamp((abs(ms)-100)/(span-100))
 const direct=!!clip.direct,recorded=direct&&p.study&&!!p.source
 const tracked=clip.measured&&p.study||recorded
 // Let the live split step replace the idle frames before a return.
 // The contact, supporting hand and foot plants keep their own clocks.
 const compact=direct&&!recorded&&w.returning&&!slice
 let t=tracked||(compact&&ms<0)?ms:direct?sourceClock(clip,ms,span,compact&&back?136:Infinity):ms+(ms<0?entry+span:exit-span)*k*k
 if(direct&&!recorded){
  if(compact){
   // Shorten the hand loop before a forehand return and slow its
   // wrap. The frame still has to accelerate through the strike.
   if(t<0&&!back)t-=.312*t*fade(t,-318,-96)
   if(t>0&&!back)t-=.20*t*phase(t,24,181,206,477)
   if(single)t+=.061*t*Math.exp(-((t/42)**2))
  }
  // A ball that has already passed the runner cannot pull the grip
  // behind the hips. For a whiff let the forearm decelerate and reset.
  const miss=w.miss||0
  if(miss>0){
   origin.z=lerp(origin.z,min(origin.z,-.528),miss)
   // When a late attempt passes behind the back hip, let it run past
   // the strings. Tracking it through the abdomen inverts the swing.
   const lost=fade(miss,0,.032)*fade(origin.z,-.19,.128)*fade(abs(origin.x),.7,.34)
   origin.z=lerp(origin.z,-.557,lost)
   origin.x=lerp(origin.x,wing*max(.669,wing*origin.x),lost)
  }
  if(p.wind&&t>32)t=32+27*Math.tanh((t-32)/27)
  // On a stretched or jammed ball the exit takes a longer arc.
  // Delay the follow-through peak without changing impact or recovery.
  if(t>0&&both){
   const extension=fade(-origin.x,1.03,1.35)
   const extra=abs(origin.x-clip.hit[0]/sc)+abs(origin.z-clip.hit[2]/sc)
   const high=fade(clip.hit[1],1.28,1.45)*fade(extra,.028,.184)
   t-=max(extension*.17,high*.139)*t*fade(t,395,153)*fade(t,0,53)
  }
 }
 // Give both hands time to settle on the handle by 250 ms before impact.
 const enter=compact?min(244,begin*1000-251):160
 const envelope=direct?phase(ms,-begin*1000,-begin*1000+enter,end*1000-189,end*1000):phase(t,entry,entry+167,exit-188,exit)
 // A live preparation already has its own read window. Applying that
 // fade twice would compress the loop into a flick at the end of setup.
 const read=min(1,ease(w.intro??1)+fade(ms,-91,0))
 const trust=tracked?1:(direct?min(envelope,read):envelope*read)*ease(1-(w.abort||0))
 if(trust<1e-5)return frame
 const crowd=direct&&!recorded&&kind==='forehand'?fade(origin.z,-.55,-.18)*fade(origin.y,.58,.31)*fade(origin.x,.65,.36):0
 // A low pickup inside the stance needs time to turn up around the leg.
 if(crowd&&t>0)t-=.32*crowd*t*fade(t,320,50)
 if(direct&&kind==='forehand'&&!recorded&&t>11){
  // A wide, low pickup needs another step to carry the racket
  // across the body. Leave the swing through contact untouched.
  const running=fade(origin.x,1.11,1.39)*fade(origin.y,.787,.36)
  t-=.42*running*(t-11)*fade(t,11,44)*fade(t,432,139)
 }
 const racketTime=compact&&t<0&&!back?ms:t
 const measured=direct?sampleTake(clip,t,compact,racketTime):null
 // Let a low, stretched ball shape more of the approach and the exit.
 // The captured take itself has no contact correction.
 const at=direct?phase(t,-233,-33,23,243):phase(t,-190,-42,41,192)
 const wide=clamp(wing*origin.x-(direct?wing*clip.hit[0]/sc:clip.measured?clip.hit[0]/sc:slice?.998:single?.964:.841),-.24,.3)
 const duck=clamp((direct||clip.measured?clip.hit[1]/sc:slice?.79:.92)-origin.y,-.64,.71)
 const follow=phase(t,-274,-91,58,235)
 const data=key(clip.hip,t),standardRoot=metric(data)
 // These are differences from the nominal rig measured in each player's
 // own footage. Read on the source clock, before fitting the intercepted
 // ball. Missing or occluded joints don't supply a correction.
 const tape=clip.take?key(clip.take,ms):null
 const amount=w.returning&&d.i!==11?.59:1
 if(tape){
  const gain=amount
  data[0]+=tape[0]*gain*.1;data[1]+=tape[1]*gain*.1
  data[3]+=tape[2]*gain*.048;data[4]+=tape[2]*gain*.1
  data[6]+=tape[3]*gain*.1
 }
 const feet=[footing(clip,t,0),footing(clip,t,1)]
 const knees=clip.knees?key(clip.knees,t):null
 const root=metric(data)
 const ducking=max(0,duck)
 root.x+=wing*.63*wide*follow
 root.y-=follow*(ducking*.31+min(0,duck)*.124)
 root.z+=follow*clamp(origin.z+(direct||clip.measured?-clip.hit[2]/sc:slice||single?.69:.58),-.22,.19)*(direct&&both?.44:.60)
 const bodyQ=turn(data[4],data[5]-ducking*19*follow,data[6]-5.8*follow*duck)
 const belt=turn(data[3])
 if(slice&&back&&!direct){
  root.x-=.078*follow
  root.z-=.033*follow
  root.y-=.014*follow
 }
 const reach=phase(t,-220,-108,102,226)
 const steer=!p.study||p.soles
 if(steer){
  // Gameplay owns the plant locations and the global court translation.
  // Do not add a second stride on top of a moving athlete.
  const run=fade(hypot(p.vx,p.vz),1.66,4.3)
  root.x*=.44+.56*reach
  root.z*=.49+.51*reach
  // The foot planner owns plant positions, split steps and braking.
  root.lerp(pt(m,B.hips),(1-.72*reach)*run*.74)
  if(p.split>0&&!p.checkStep)root.y=lerp(root.y,pt(m,B.hips).y,phase(p.split,0,.053,.145,.215))
  for(let i=0;i<2;i++){
   const f=feet[i],j=B.foot+i
   f.end.copy(pt(m,j));f.pose=rot(m,j)
   f.toe=Math.atan2(2*(f.pose.x*f.pose.z+f.pose.w*f.pose.y),1-2*(f.pose.x*f.pose.x+f.pose.y*f.pose.y))
   if(direct)followFoot(f,p,i,t)
  }
 }
 // If a low skid gets inside the stance, unload the outside hip.
 // The planted shoes stay where the running controller put them.
 // The player can lean back from a short, late slice. Rotate the
 // legs clear before the racket arrives, preserving both shoe plants.
 const pickup=steer&&direct&&back&&slice
 const cramped=pickup?fade(origin.z,-.43,.045)*phase(origin.y,.30,.43,.48,.95)*fade(origin.x,-.70,-.39)*phase(t,-225,-89,70,212):0
 root.z+=.13*cramped
 root.x+=.061*cramped
 const pivot=pickup?phase(origin.z,-.43,-.124,-.105,.012)*fade(origin.y,.47,.295)*fade(origin.x,-.69,-.455)*phase(t,-195,-59,99,240):0
 const tucked=direct&&!recorded&&kind==='forehand'?fade(origin.z,-.48,-.29)*fade(origin.y,.911,.64)*fade(origin.x,.53,.31):0
 const jam=steer?max(crowd,tucked)*phase(t,-198,-88,44,181):0
 root.x-=jam*.142
 // A wide chase needs weight outside the loaded shoe. Borrow reach
 // first from the spine and the hip, never a longer arm. Start the
 // lunge before impact so that the shoulder does not jump to the ball.
 const shoulder=.173*(.21+.79*d.k.width)
 // An inside drive needs a little shoulder space for the hand to lead.
 if(direct&&back&&!slice&&!recorded){
  const late=fade(origin.z,-.31,.08)*phase(t,-226,-81,51,203)
  root.z+=.077*late
  bodyQ.premultiply(q().setFromAxisAngle(v(1,0,0),.182*late))
 }
 const reachVector=origin.clone().sub(root).sub(v(both?.045:shoulder,.45,0).applyQuaternion(bodyQ))
 const distant=reachVector.length(),neutral=both?1.022:1.049
 const excess=min(.5,max(0,distant-neutral))
 if(excess>0){
  const u=excess*excess/(excess+.014)*(direct?phase(t,-269,-49,55,221):phase(t,-224,-49,55,221))
  const dir=reachVector.multiplyScalar(1/distant)
  const bend=(direct?1.415:1.58)*u
  const lean=q().setFromEuler(new Euler(bend*dir.z,0,-bend*dir.x,'ZXY'))
  bodyQ.premultiply(lean)
  root.addScaledVector(dir,.435*u)
  root.y-=max(0,-dir.y)*u*.19
 }
 // Lower the pelvis to the support arc instead of dragging a planted shoe.
 const support=[-1,1].map(j=>v(j*.098,0,0).applyQuaternion(belt))
 for(let j=0;j<2;j++){
  const delta=root.clone().add(support[j]).sub(feet[j].end)
  if(steer||(!recorded&&knees)){
   // Project onto each leg's reach sphere. Solving the vertical
   // component alone goes singular on a long running crossover.
   const distance=delta.length(),extra=distance-.881-.043*fade(feet[j].end.y,.105,.189)
   const relief=.5*(extra+Math.hypot(extra,.064))
   const normal=delta.clone().multiply(v(1,1.48,1))
   root.addScaledVector(normal,-relief*distance/max(.08,normal.dot(delta)))
   continue
  }
  const limit=Math.sqrt(max(.19,.887**2-delta.x**2-delta.z**2))
  const high=feet[j].end.y+limit
  const bend=.5*(root.y-high+Math.hypot(.012,root.y-high))
  // A long running crossover with an unloaded trailing foot can crowd
  // the support arc. Ease the pelvis toward that foot before lowering it.
  const away=clamp((feet[j].end.y-.115)/.094)*fade(bend,0,.18)
  root.x-=delta.x*.11*away;root.z-=delta.z*.11*away
  root.y-=bend*(1-.31*away)
 }
 if(direct&&steer){
  // A deep running pickup still needs room for the folded shin.
  // Carry the upper body through the reach instead of sitting back.
  const headroom=fade(origin.y,.181,.298)
  const squat=max(0,.564+.109*headroom-root.y)
  root.y+=fade(origin.y,.134,.249)*squat*squat/(squat+.456)
 }
 const hip=pt(m,B.hips).lerp(root,trust)
 const hips=rot(m,B.hips).slerp(belt,trust),chest=rot(m,B.torso).slerp(bodyQ,trust)
 const torso=(x,y,z)=>v(x,y,z).applyQuaternion(chest).add(hip)
 m[B.hips].compose(hip,hips,one);m[B.torso].compose(hip,chest,one)
 for(let j=0;j<2;j++){
  const sign=2*j-1
  const start=v(.098*sign,0,0).applyQuaternion(hips).add(hip)
  const f=feet[j]
  const goal=pt(m,B.foot+j).lerp(f.end,trust)
  const ankle=rot(m,B.foot+j).slerp(f.pose,trust)
  const kneePole=v(-sin(f.toe)*.67+.102*sign,.07,-cos(f.toe)*.67).add(v(0,0,-.33).applyQuaternion(hips))
  if(direct&&steer){
   // In a deep lunge the moving foot travels much lower under the hip.
   // Keep the planned shoe clearance and the stance leg independent.
   const angle=Math.asin(clamp(v(0,0,1).applyQuaternion(ankle).y,-1,1))
   const rest=shoeHeight(angle)
   const lower=fade(start.y,.78,.48)*trust
   goal.y-=max(0,goal.y-rest-.025)*lower*.897
   // The knee tracks the toe in a plant. The outside hip opens on the
   // move so a tightly folded knee doesn't turn under the shin.
   if(j)kneePole.x-=jam*.79
   // On a late pickup, turn both knees away from the ball.
   if(!j)kneePole.x+=1.35*cramped
   else kneePole.x+=.97*cramped+.75*pivot
   kneePole.z-=lower*.44
   kneePole.y+=lower*.315
  }
  if(knees){
   // A crossing step foreshortens the rear leg. Rotate its bend plane
   // without stretching either segment or dragging the planted foot.
   const axis=goal.clone().sub(start).normalize()
   const share=steer?.32*fade(hypot(p.vx,p.vz),3.45,.8):1
   kneePole.applyAxisAngle(axis,deg*knees[j]*share*trust)
  }
  if(direct&&trust<1){
   // Carry the running knee around the new hip-to-ankle line. Blending
   // the two knee positions shortens both bones during a missed swing.
   const origin=pt(m,B.thigh+j)
   const from=pt(m,B.foot+j).sub(origin).normalize()
   const to=goal.clone().sub(start).normalize()
   const bend=pt(m,B.shin+j).sub(origin)
   bend.addScaledVector(from,-bend.dot(from)).normalize()
   bend.applyQuaternion(q().setFromUnitVectors(from,to))
   kneePole.addScaledVector(to,-to.dot(kneePole)).normalize()
   kneePole.lerp(bend,1-trust)
  }
  let knee=hinge(start,goal,kneePole,.452,.436,0,164,direct&&steer)
  if(direct&&steer)supportKnee(start,goal,knee,trust)
  else if(!direct&&trust<1)knee=pt(m,B.shin+j).lerp(knee,trust)
  limb(m,B.thigh+j,B.knee+j,start,knee,goal,.46,.44)
  m[B.foot+j].compose(goal,ankle,one)
 }
 const neck=torso(0,.559,-.037).lerp(pt(m,B.head),1-trust)
 const track=origin.clone().sub(neck)
 const angle=clamp(Math.atan2(-track.x,max(.18,-track.z))/deg,-76,76)
 const drop=clamp(Math.atan2(track.y-.075,hypot(track.x,track.z))/deg,-48,36)
 const watch=phase(t,-293,-43,75,single?261:191)
 // Counter-roll as the shoulders load. Set the eyes first and hold
 // through contact, with the chin following the ball out of the turn.
 const watchYaw=clamp(angle,-61,61)
 const look=turn(lerp(data[4]*clamp(.37-t*.001,.03,.43),watchYaw,watch),lerp(-6,drop*.83,watch),.16*data[6])
 m[B.head].compose(neck,rot(m,B.head).slerp(look,trust),one)
 const joints=[torso(-shoulder,.45,0),torso(shoulder,.45,0)]
 const oldJoints=joints.map((_,j)=>pt(m,B.bicep+j))
 const row=measured?.row??key(clip.stroke,t),anchor=clip.mark.slice(1)
 const point=metric(row).add(hip)
 const shaft=v(...row.slice(3,6)).normalize()
 const target=v(...anchor.slice(3,6)).normalize()
 if(tape){
  point.addScaledVector(v(...tape.slice(4,7)),amount*.001)
  shaft.addScaledVector(v(...tape.slice(10,13)),amount*.001).normalize()
 }
 // Track vertical placement through the hand and shoulder rather than
 // tipping the entire frame toward the court on low groundstrokes.
 if(direct){
  const slope=Math.asin(clamp(target.y,-1,1))-clamp(duck,-.58,.74)
  target.setY(0).normalize().multiplyScalar(cos(slope)).setY(sin(slope))
 }else{
  target.y-=duck*.7;target.normalize()
 }
 if(jam>0)target.applyAxisAngle(v(0,0,1),-.122*jam)
 const scoop=direct&&back&&slice&&!recorded?fade(origin.z,-.49,.053)*fade(origin.y,.63,.316):0
 if(scoop){
  // For a late pickup the grip leads the ball. Let the heel of the
  // racket trail it through the low slot between the two knees.
  const xz=target.clone().setY(0)
  const angle=Math.atan2(xz.z,-xz.x)
  target.applyAxisAngle(v(0,1,0),scoop*max(0,.72-angle))
 }
 if(direct&&back&&!slice&&!recorded){
  // A jammed ball can place the grip at the elbow. Turn the hoop
  // around the ball until the hands lead and the hitting arm unfolds.
  const delta=origin.clone().sub(joints[1])
  const r=delta.clone().addScaledVector(target,-bed).length()
  const lead=bed*target.z-delta.z
  const extra=phase(t,-125,-28,48,157)*max(fade(r,single?.612:.57,single?.557:.475),fade(lead,.10,-.02))
  if(extra>0){
   const plane=hypot(delta.x,delta.z)
   const radius=single?.607:.579
   const coeff=(delta.lengthSq()+bed*bed-radius*radius)/(2*bed)
   const flat=Math.sqrt(max(.001,1-target.y**2))
   const beta=Math.acos(clamp((coeff-delta.y*target.y)/max(.001,plane*flat),-1,1))
   const phi0=Math.atan2(delta.z,max(.001,-delta.x))
   const desired=max(phi0+beta, Math.asin(clamp((.185+delta.z)/max(.001,bed*flat),-1,1)))
   const phi=Math.atan2(target.z,-target.x)
   target.applyAxisAngle(up,extra*max(0,min(1.12,desired)-phi))
  }
 }
 const direction=origin.clone().sub(joints[1])
 const shift=direction.length()
 if(direct&&!recorded){
  // A lower or wider live ball changes the reach triangle. Turn the
  // hoop just enough to leave a feasible grip point on each arm's arc.
  // Using the known sweet-spot distance keeps the ball on the strings.
  for(let hand=1;hand>=(both?0:1);hand--){
   const delta=origin.clone().sub(joints[hand]),length=delta.length()
   const head=bed-(hand?0:.075/sc),limit=hand?.649:.679
   const reach=delta.clone().addScaledVector(target,-head).length()
   if(single&&reach<.594&&length>.25){
    // For a ball crowding a one-handed drive, lead the grip slightly
    // farther in front of the hoop. Keep the strings on the intercept.
    const theta=delta.angleTo(target)
    const need=Math.acos(clamp((length*length+head*head-.571**2)/(2*length*head),-1,1))
    const open=phase(t,-93,-39,48,127)*fade(reach,.594,.533)*max(0,need-theta)
    const pole=delta.clone().normalize().cross(target)
    pole.y+=.018
    target.applyAxisAngle(pole.normalize(),min(open,slice?.392:.274))
   }
   if(reach<limit-.025||length<.25)continue
   // Smooth the cone where its two roots meet at maximum reach.
   const gap=1-(length*length+head*head-limit*limit)/(2*length*head)
   const allowed=Math.acos(clamp(1-.5*(gap+Math.hypot(gap,.036)),-1,1))
   const angle=delta.angleTo(target)
   const change=Math.max(0,angle-allowed)
   const share=Math.min(1,change/Math.max(.001,angle))*fade(reach,limit-.025,limit+.025)
   target.applyQuaternion(identity.clone().slerp(q().setFromUnitVectors(target,delta.normalize()),share))
  }
 }else if(!recorded&&shift>.992){
  const pull=lerp(ease((shift-.992)/.44)*.72,ease((shift-.992)/.154)*.985,fade(distant,1.148,1.325))
  target.lerp(direction.normalize(),pull).normalize()
 }
 const planned=metric(anchor).add(metric(key(clip.hip,0)))
 const ideal=origin.clone().addScaledVector(target,-bed)
 const offset=ideal.clone().sub(planned)
 point.addScaledVector(offset,at)
 // Do not add the pelvis adaptation twice through the stroke.
 point.sub(hip.clone().sub(standardRoot).multiplyScalar(at))
 if(direct&&single&&!recorded){
  // Drop the head clear of the outside hip before reaching into court.
  // A deep, low contact should not pull the loaded frame across the belt.
  const pass=at*phase(t,-248,-144,-110,-37)
  point.x-=max(0,offset.x-hip.x+standardRoot.x)*pass
  point.z-=min(0,offset.z-hip.z+standardRoot.z)*pass
  if(slice){
   // A very low ball drops the frame level with the bent lead knee.
   // Leave a channel outside the thigh before opening the face.
   const edge=phase(t,-193,-127,-92,-25)*fade(origin.y,.57,.27)
   point.x-=.084*edge*fade(shaft.z,.38,.87)
  }
 }
 shaft.applyQuaternion(identity.clone().slerp(q().setFromUnitVectors(v(...anchor.slice(3,6)).normalize(),target),direct&&single?phase(t,-204,-33,23,243):direct&&kind==='forehand'?phase(t,-99,-24,25,243):at))
 const full=phase(t,-112,-31,79,152)
 const maintain=single&&!slice?phase(t,21,97,299,481):0
 const extension=max(full,maintain)
 const desired=single?.595:both?.582:.59
 // A single camera can put the hoop on the wrong side of the ribs
 // when it passes behind the back. Carry the grip around the outside
 // shoulder while keeping the chest turn and the contact frame intact.
 if(clip.measured){
  const finish=fade(t,93,256)
  point.addScaledVector(v(-.308,.028,.142).applyQuaternion(chest),finish)
 }
 if(clip.clearance){
  const [x,y,z,prep]=clip.clearance
  const arc=prep?phase(ms,-313,-208,-154,-82):phase(ms,130,214,345,472)
  point.addScaledVector(v(x,y,z).applyQuaternion(chest),arc)
 }
 const active=point.clone().sub(joints[1]),length=active.length()
 if(tape){
  // Keep the hand outside the collar on a compact finish. Move along
  // the shoulder-to-hand ray rather than changing the racket direction.
  const minimum=.39*phase(t,70,151,322,447)
  if(length<minimum)point.addScaledVector(active,(minimum-length)/max(.01,length))
 }
 const align=clip.measured?0:phase(t,single?-84:-69,-38,50,118)
 const wrap=!back?phase(t,112,208,322,429):0
 const reachDist=direct?lerp(clamp(length,.296,.636),.611*sin(.5*deg*measured.angle),phase(t,-416,-285,205,331)):clip.measured?min(.655,length):lerp(min(.657-wrap*.12,length),desired,extension)
 const fit=fade(abs(t),0,compact&&!back&&t<0?91:39)
 point.addScaledVector(active,(reachDist-length)/max(length,.01)*fit)
 // During the drop, the outside thigh of a moving player can be
 // where the racket head passed in the film. Round that knee on
 // the loaded side, then return to the fitted contact triangle.
 if(direct&&back&&!slice&&!recorded&&t<0){
  const knee=pt(m,B.shin)
  const height=knee.y+.24-point.y-(both?.5*(shaft.y-hypot(shaft.y,.153)):min(0,shaft.y))*bed
  const across=single?fade(shaft.x,-.16,.53)*fade(shaft.y,.16,-.47):0
  const risk=max(fade(height,both?-.442:-.25,.183),.83*across*fade(height,-.42,-.11))
  const free=phase(t,-204,-119,-46,-4)*risk
  const inside=fade(point.x-knee.x,-.39,.13)
  const turn=fade(shaft.z,-.29,.65)
  const tuck=free*(.39+.67*inside)
  const ray=point.clone().sub(joints[1]),r=ray.length()
  ray.x-=.232*tuck
  ray.y+=(.12+.109*fade(point.y-knee.y,.22,.04))*tuck
  ray.z-=.061*tuck
  if(both)ray.z-=.092*phase(t,-102,-39,-16,0)*fade(origin.x,-.645,-.38)*fade(origin.y,1,.71)
  point.copy(joints[1]).addScaledVector(ray,(r+.053*tuck*fade(r,.645,.58))/max(.05,ray.length()))
  shaft.applyAxisAngle(v(0,1,0),-free*turn*(.55+.43*across))
 }
 if(direct&&back&&slice&&!recorded){
  // Let the hoop pass outside the releasing forearm. Lift the grip
  // back over the lead knee after cutting through a low ball.
  const close=phase(t,-230,-151,-92,-18)*fade(shaft.z,.35,.92)*fade(point.y,.99,.66)
  shaft.applyAxisAngle(up,-.205*close-.27*fade(origin.z,.09,-.155)*phase(t,-145,-68,-50,-9)*fade(origin.y,.46,.29)*fade(shaft.z,.27,.84))
  const drop=phase(t,-152,-80,-62,-17)*fade(origin.y,.55,.26)
  point.y+=.034*close-.019*drop
  const low=phase(t,0,43,100,184)*fade(point.y-hip.y,.29,-.09)
  point.y+=.133*low*fade(origin.y,.24,.35)
  point.z-=.113*low*fade(origin.y,.42,.30)*fade(origin.x,-.40,-.74)*fade(origin.z,-.20,-.395)
  point.z-=.061*pivot*phase(t,0,36,71,166)
 }
 if(t>0&&scoop){
  const edge=scoop*phase(t,0,58,119,245)
  point.z-=.159*edge
  // Scoop out past the shin when the ball arrives between the feet.
  point.x+=.179*scoop*phase(t,0,41,62,171)*fade(-origin.x,.59,.34)
 }
 // Leave room for the string bed beside the planted knee during a
 // deep forehand drop. Preserve arm reach and release before contact.
 if(direct&&kind==='forehand'&&!recorded&&t<0){
  const knee=pt(m,B.shin+1)
  const besideShoe=jam*phase(t,-110,-39,-17,0)
  point.x+=.102*besideShoe
  const body=fade(origin.z,-.46,-.17)*fade(origin.x,.70,.48)*fade(origin.y,.84,.56)*phase(t,-139,-48,-26,-2)
  point.x+=.145*body
  point.y+=.109*body
  shaft.applyAxisAngle(v(0,0,1),.31*besideShoe)
  // A compact return shortens the windup. The knee stays planted
  // on the match clock, so keep clearance until the leg unloads.
  const plant=fade(t,-434,-247)*fade(compact?ms:t,-16,-76)
  const low=fade(point.y+Math.min(0,shaft.y)*bed-hip.y,.09,-.267)
  if(plant*low>0){
   const lowShoe=fade(point.y+Math.min(0,shaft.y)*bed,.49,.21)
   const width=max(knee.x,pt(m,B.foot+1).x,lowShoe*pt(m,B.foot).x)
   const gap=width+.167-point.x
   const arc=plant*low
   const shift=arc*.20*Math.tanh(.5*(gap+Math.hypot(gap,.037))/.13)
   const ray=point.clone().sub(joints[1]),before=ray.length()
   ray.x+=shift*1.83
   point.copy(joints[1]).addScaledVector(ray,before/max(.05,ray.length()))
   const tip=width+.229+.074*lowShoe-point.x-shaft.x*bed
   // When the frame trails behind the heel keep the tip outside.
   const reverse=fade(shaft.x,-.18,-.56)*fade(shaft.z,.19,.66)*arc
   shaft.applyAxisAngle(up,.312*reverse)
   const lift=arc*(.345+.118*lowShoe)*Math.tanh(.5*(tip+Math.hypot(tip,.05))/.265)
   shaft.applyAxisAngle(v(0,0,1),lift)
  }
 }
 const take=min(.091,max(0,joints[1].distanceTo(point)-desired))
 joints[1].lerp(point,take/max(.1,joints[1].distanceTo(point)))
 const goal=pt(m,B.stick).lerp(point,trust)
 // Round the outside hip during the wind-up, where a straight path
 // from ready to a deep forehand takeback would cross the torso.
 if(direct&&kind==='forehand'&&trust<1&&ms<0)goal.x+=.31*4*trust*(1-trust)*fade(point.z-hip.z,-.22,.3)
 if(direct&&single&&trust<1&&ms<0&&w.abort){
  // On an abandoned high takeback come back on the *outside* of the
  // head. Taking a shortcut across the face traps the left elbow.
  const swing=4*trust*(1-trust)*fade(ms,-76,-145)
  goal.x-=.254*swing
  goal.z-=.063*swing
  const dir=goal.clone().sub(joints[1]),arm=dir.length()
  if(arm>.612)goal.addScaledVector(dir,-((arm-.612)**2)/((arm-.566)*arm))
 }
 // Clear the shoulder on a two-handed check swing, even before the drop.
 if(direct&&both&&w.abort&&trust<1){
  const k=4*trust*(1-trust)
  const load=fade(ms,-76,-155)
  goal.x-=.2*k*load
  goal.z-=.25*k*load
  const high=fade(ms,22,69)*fade(origin.y,1.14,1.49)
  goal.x-=.20*k*high
  goal.z-=.17*k*high
 }
 if(direct&&both&&trust<1&&ms<0&&!w.abort){
  // On the initial read, take the butt cap around the waist.
  const k=4*trust*(1-trust)*fade(ms,-76,-155)
  goal.x-=.111*k
  goal.z-=.121*k
 }
 if(direct&&p.wind&&w.miss>0){
  // At full stretch a player may reach the ball a fraction late.
  // Ease the grip at the limit of reach until there is a real hit.
  const arm=goal.clone().sub(joints[1])
  const distance=arm.length(),extra=max(0,distance-.634)
  goal.addScaledVector(arm,-extra*extra/((extra+.012)*max(.1,distance))*ease(w.miss/.006))
 }
 const face=v(0,slice?-.365:.047,1)
 const twist=direct?q().setFromUnitVectors(up.clone().applyQuaternion(measured.rot),shaft).multiply(measured.rot):racketPose(shaft,kind,t*.001,wing,1,face,p.serveKind,false)
 const rest=rot(m,B.stick)
 let rotation=direct&&ms<0?arc(startSide(rest.clone()),twist,trust):rest.clone().slerp(twist,trust)
 if(direct&&both&&t>170&&trust<1){
  // Travel around the outside of the shoulder instead of blending the
  // final two turns through a 180-degree shortest-arc discontinuity.
  const high=turn(-174,0,0)
  rotation=twist.clone().slerp(high,fade(trust,1,.59))
  rotation.slerp(rest,fade(trust,.64,0))
 }
 const axis=up.clone().applyQuaternion(rotation)
 if(goal.y*sc+weapon.center*axis.y<.29){
  const e=new Matrix4().makeRotationFromQuaternion(rotation).elements
  const gap=goal.y*sc+weapon.center*axis.y-rimBelowCenter(weapon,e[1],e[5],e[9])
  const lift=gap<-.025?-gap:gap<.025?(.025-gap)**2/.1:0
  goal.y+=lift/sc
 }
 const handBevel=lerp(frame.handBevel,bevelPose(d,kind,1),trust)
 if(direct&&both){
  // Once contact is past, move the handle and both palms as one unit.
  // Keep an outstretched guide arm within its reach during the wrap.
  const d=goal.clone().addScaledVector(axis,.075/sc).sub(joints[0])
  const len=d.length(),extra=max(0,len-.675)
  goal.addScaledVector(d,-extra*extra/((extra+.027)*max(.1,len))*trust*fade(abs(t),32,109))
 }
 const supporting=goal.clone().addScaledVector(axis,(both?.075:.149)/sc)
 const guide=metric(row,6).add(hip)
 if(direct&&single){
  const back=phase(measured.u,.408,.613,.851,.962)
  const dir=guide.clone().sub(joints[0])
  const radius=dir.length()
  const open=slice?back*fade(radius,.182,.474):back
  guide.addScaledVector(dir,open*(.576/max(.13,radius)-1))
 }
 if(tape&&!both)guide.addScaledVector(v(...tape.slice(7,10)),.001*amount)
 // As the hitting shoulder passes the ball, open the free arm behind
 // the ribcage. Lift the wrist gradually without pulling the throat off line.
 if(single&&!direct){
  const open=phase(t,-93,107,260,475)*(slice?.61:d.i===11?1:d.i===10?.848:.72)
  guide.x-=open*.15
  guide.y+=open*(slice?.19:.246)
  guide.z+=open*.054
 }
 if(!back&&!slice&&!clip.measured&&!direct){
  const balance=phase(t,-128,-18,45,171)
  guide.x-=.055*balance
  guide.z-=.065*balance
 }
 if(clip.measured){
  // The off hand is occluded by the chest in the side view. Leave
  // enough space for the fingertips as the elbow folds for the finish.
  const clearance=phase(t,-193,-80,143,274)
  guide.addScaledVector(v(-.059,.087,-.069).applyQuaternion(chest),clearance)
 }
 const closed=both?1:row[9]
 guide.lerp(supporting,closed)
 const baseSupport=pt(m,B.palm)
 const off=baseSupport.lerp(guide,trust)
 if(both&&trust>.999)off.copy(supporting)
 // At a full low reach, the torso can fold over the free arm.
 // Let that arm clear the ribs once the fingers leave the racket.
 const stretch=direct&&!both&&!recorded?fade(origin.y,.465,.23)*fade(abs(origin.x),.81,1.15):0
 if(stretch){
  const fold=fade(off.distanceTo(joints[0]),.43,.168)*trust*(1-closed)*phase(t,-252,-144,-44,78)
  if(slice)off.addScaledVector(v(-.129,.09,0),stretch*fold)
  if(!back)off.addScaledVector(v(-.15,-.156,-.023),stretch*fold)
 }
 if(direct&&single&&t<0&&w.abort){
  const around=4*trust*(1-trust)*fade(ms,-55,-130)
  off.x-=.096*around
  off.z-=.108*around
 }
 if(direct&&single&&t>0&&w.abort){
  // The counterbalancing arm returns around the left side of the
  // ribs instead of crossing the body when a stretched shot misses.
  const around=4*trust*(1-trust)
  off.x-=.245*around;off.y-=.172*around
 }
 const previousOpen=v().setFromMatrixColumn(m[B.open],1).length()>.5
 const showOpen=trust<.49?previousOpen:closed<.62||(!both&&trust<.83&&previousOpen)
 for(let j=0;j<2;j++){
  const sign=j?1:-1
  const start=joints[j],palm=j?goal:off
  const grip=rotation.clone().multiply(gripTurn(j?handBevel:7))
  const required=palm.distanceTo(start)
  if(!j&&required>.615){
   const slack=min(both?.119:.082,required-.606)
   start.lerp(palm,slack/required)
   if(!both&&required>.685)palm.lerp(start,(required-.685)/required*(direct?trust:1))
  }
  start.lerp(oldJoints[j],1-trust)
  // Transport the hinge plane with the arm. Projecting a fixed elbow cue
  // onto a changing hand direction becomes singular when they coincide.
  const width=j?.73:1.02
  const local=j?v(.38,-.48,-.79):v(-.66,-.64,-.40)
  const directAxis=palm.clone().sub(start).normalize()
  const from=local.normalize().applyQuaternion(chest)
  const carry=q().setFromUnitVectors(from,directAxis)
  const cue=v(sign*width,-1,.45).applyQuaternion(chest).applyQuaternion(carry)
  // Preserve elbow bend direction as the hands go from low to high.
  const curl=phase(t,28,184,281,434)
  if(both)cue.lerp(v(j?.64:-.97,-.17,-1.23),curl)
  else if(j)cue.lerp(v(.44,-.96,-.41),curl)
  else cue.lerp(v(-.63,-.27,.15).applyQuaternion(chest).applyQuaternion(carry),phase(t,-86,29,331,484)*.31)
  if(clip.arms){
   const a=key(clip.arms,t)
   const measured=v(...a.slice(3*j,3*j+3)).normalize()
   // Suppress axial noise as the upper arm, forearm and grip line up.
   cue.normalize().lerp(measured,clamp((1-Math.abs(directAxis.dot(measured)))*5)*.94)
  }
  if(direct&&!j&&single){
   const balance=phase(measured.u,.215,.34,.929,.995)
   cue.lerp(v(.34,-.28,1.18),balance)
   if(slice)cue.lerp(v(-.41,-1,.115),.86*closed*balance)
  }
  if(direct&&j){
   // Wrist set changes the forearm plane, never the string position.
   cue.applyAxisAngle(directAxis,measured.roll).addScaledVector(axis,measured.flex)
  }
  // Keep the support elbow down during the early throat hold. Its
  // wrist passes close to the shoulder as the upper body turns.
  if(direct&&!j&&single&&!slice)cue.lerp(v(-.14,-1,.13),.916*closed*phase(t,-534,-405,-219,-107))
  if(stretch&&!j&&!back)cue.lerp(v(-.16,-.25,.88),.86*stretch*fade(required,.401,.228)*phase(t,-192,-94,-39,34))
  const extra=j?(measured?.angle??clip.angle):159
  const keep=j?(measured?phase(measured.u,.19,.428,.87,.97):max(align,maintain)):both?align:0
  const first=hinge(start,palm,cue.clone(),.319,.294,keep,extra)
  const wrist=wristOf(palm,grip,first,j,j?1:closed)
  if(trust<.34){
   // Match the ready grip at both ends of an abandoned swing, including
   // an open counterbalance hand changing to a closed throat grip.
   const rest=v(0,-.273,0).applyMatrix4(m[B.forearm+j]).sub(pt(m,B.palm+j))
   wrist.lerp(rest.add(palm),ease(1-trust/.34))
  }
  let elbow=trackedArm(start,wrist,cue,keep,extra,trust,direct&&j&&single)
  if(trust<1){
   // The endpoint can cross from behind a shoulder to well in front of
   // it. Carry the previous pole into that new direction before blending.
   const lastJoint=pt(m,B.forearm+j)
   const before=v(0,-.273,0).applyMatrix4(m[B.forearm+j]).sub(oldJoints[j]).normalize()
   const normal=wrist.clone().sub(start).normalize()
   const delta=lastJoint.clone().sub(oldJoints[j])
   delta.addScaledVector(before,-delta.dot(before))
   const plane=delta.applyQuaternion(q().setFromUnitVectors(before,normal)).normalize()
   const mid=elbow.clone().sub(start).dot(normal)
   const center=start.clone().addScaledVector(normal,mid)
   const dir=elbow.clone().sub(center)
   const angle=Math.atan2(plane.clone().cross(dir).dot(normal),plane.dot(dir))
   // A free hand returning from behind the shoulder sweeps past the
   // opposite bend plane. Wait for it to come around the side before
   // turning the elbow, avoiding a half-turn on the shortest-arc seam.
   const folding=!j&&single&&w.abort&&ms>0
   // A forehand can take the racket behind the elbow. Complete the
   // handoff before the two bend directions become opposite.
   const winding=direct&&j&&!back&&ms<0&&!w.abort
   const release=folding?ease(1-trust/.674):(1-trust)*(winding?fade(trust,.724,.32):1)
   elbow=center.add(dir.applyAxisAngle(normal,-angle*release))
   {
    // A hinge returns along an arc. A straight-line interpolation
    // between elbow positions can cut the forearm short on recovery.
    const settle=ease(1-trust/.32)
    const prevA=lastJoint.distanceTo(oldJoints[j])
    const prevB=pt(m,B.forearm+j).distanceTo(v(0,-.273,0).applyMatrix4(m[B.forearm+j]))
    const a=lerp(elbow.distanceTo(start),prevA,settle)
    const b=lerp(elbow.distanceTo(wrist),prevB,settle)
    const r=max(.0001,wrist.distanceTo(start))
    const along=(a*a-b*b+r*r)/(2*r)
    const radius=Math.sqrt(max(0,a*a-along*along))
    elbow.copy(start).addScaledVector(normal,along)
    elbow.addScaledVector(dir,radius/max(.0001,dir.length()))
   }
  }
  limb(m,B.bicep+j,B.elbow+j,start,elbow,wrist,.31,.273)
  m[B.palm+j].compose(palm,grip,j||!showOpen?one:zero)
  if(!j){
   const fingers=palm.clone().sub(elbow).normalize()
   const normal=v(.32,-.34,-.93).applyQuaternion(chest)
   m[B.open].compose(palm,basis(fingers,normal),showOpen?one:zero)
  }
 }
 m[B.stick].compose(goal,rotation,v(1/sc,1/sc,1/sc))
 return {...frame,handBevel,loop:direct&&ms<0?rotation:null,relax:both?.06:.47,tip:v(0,TIP,0).applyMatrix4(m[B.stick]),
  center:v(0,weapon.center,0).applyMatrix4(m[B.stick]),held:off}
}

// A late gesture can change a drive to a cut, or an advancing player can
// take the ball in the air. Solve both actions at the same intercept, then
// transition between them in court space. Interpolating matrix components
// would shrink the racket and open the elbow seams halfway through a turn.
export function joinPoses(m,to,old,from,mix,player){
 const at=i=>pt(old,i).lerp(pt(m,i),mix)
 const turnAt=i=>rot(old,i).slerp(rot(m,i),mix)
 const grip=at(B.stick),spec=equipment[player.d.i]
 const w=player.wind||player.swing
 const cut=w.from&&w.wing===-1&&w.time<-.085&&[w.from,w.stroke].includes('slice')
 const rotation=cut&&(to.loop||from.loop)?
  arc(from.loop||startSide(rot(old,B.stick)),to.loop||startSide(rot(m,B.stick)),mix):turnAt(B.stick)
 // Pivot about the sweet spot so changing shots cannot move impact.
 const center=from.center.clone().lerp(to.center,mix)
 const correction=center.sub(grip).addScaledVector(up.clone().applyQuaternion(rotation),-spec.center/to.sc)
 correction.multiplyScalar(phase((player.wind||player.swing).time,-.079,-.008,.008,.082))
 grip.add(correction)
 const height=grip.y*to.sc+spec.center*up.clone().applyQuaternion(rotation).y
 if(height<.31){
  const e=new Matrix4().makeRotationFromQuaternion(rotation).elements
  const lift=max(0,rimBelowCenter(spec,e[1],e[5],e[9])-height)/to.sc
  grip.y+=lift;correction.y+=lift
 }
 const blendLimb=(i,hingeAt,upper,lower)=>{
  const a=at(i),k=at(i+2)
  const end=b=>v(0,-lower,0).applyMatrix4(b[i+2])
  const w=end(old).lerp(end(m),mix)
  if(i===B.bicep+1)w.add(correction)
  const line=w.clone().sub(a),len=line.length()
  if(len>.001){
   line.divideScalar(len)
   const axis=k.clone().sub(a)
   const pole=axis.addScaledVector(line,-line.dot(axis))
   // Maintain bend as the hand crosses the body. Keep a soft pole
   // through a straight-arm extension where the bend is ambiguous.
   const size=pole.length()
   if(size>.002){
    const l=j=>lerp(v().setFromMatrixColumn(old[j],1).length(),v().setFromMatrixColumn(m[j],1).length(),mix)
    const u=upper*l(i),v2=lower*l(i+2)
    const mid=clamp((u*u-v2*v2+len*len)/(2*len),0,len)
    const radius=Math.sqrt(max(0,u*u-mid*mid))
    k.lerp(a.clone().addScaledVector(line,mid).addScaledVector(pole,radius/size),fade(size,.002,.075))
   }
  }
  limb(m,i,hingeAt,a,k,w,upper,lower)
 }
 for(const i of [B.hips,B.torso,B.head,B.foot,B.foot+1])m[i].compose(at(i),turnAt(i),one)
 for(let j=0;j<2;j++){
  blendLimb(B.thigh+j,B.knee+j,.46,.44)
  blendLimb(B.bicep+j,B.elbow+j,.31,.273)
 }
 const other=at(B.palm)
 for(const i of [B.palm,B.open]){
  // Hidden meshes have zero scale. Their rotations are undefined.
  const a=v().setFromMatrixColumn(old[i],1).length()>.5
  const b=v().setFromMatrixColumn(m[i],1).length()>.5
  const pose=a&&b?turnAt(i):a?rot(old,i):b?rot(m,i):identity
  m[i].compose(other,pose,(mix<.5?a:b)?one:zero)
 }
 const bevel=lerp(from.handBevel,to.handBevel,mix)
 m[B.stick].compose(grip,rotation,v().setScalar(1/to.sc))
 m[B.palm+1].compose(grip,rotation.multiply(gripTurn(bevel)),one)
 return {...to,handBevel:bevel,relax:lerp(from.relax,to.relax,mix),
  tip:v(0,TIP,0).applyMatrix4(m[B.stick]),center:v(0,spec.center,0).applyMatrix4(m[B.stick]),
  held:from.held.clone().lerp(to.held,mix)}
}
