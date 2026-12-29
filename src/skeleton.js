import {play,phraseFor,joinPoses} from './sequence.js'
import {splitAction} from './split.js'
import {receivers,returnBase} from './receiving.js'
import {gripTurn,bevelPose,wristOf,racketPose} from './grips.js'
import * as T from 'three'
import {clamp,lerp,ease} from './physics.js'
import {B,JOINTS} from './model.js'
import {landing,serviceFrames,serviceTurn,tossRelease} from './service.js'
import {serviceStudy,serveArms,serveToss,serviceFace,serviceArm,serviceReach} from './serve-delivery.js'
import {strokeForm,hungClock} from './strokes.js'
import {equipment,TIP,rimBelowCenter} from './gear.js'
import {driveCurve,driveTime,driveReach,contactShaft} from './drive.js'
import {westernDrive} from './forehand.js'
import {backhandTakes,avatarScale,rhythmOf,measured,motionKey,servePoint,holdBall,leadTime,finishTime,serveAdvance,cadence,footCycle,netForm,readyForm} from './movement.js'
const {sin,cos,abs,max,min,PI}=Math
const v=(...x)=>new T.Vector3(...x)
const unit=v(1,1,1),down=v(0,-1,0),hidden=v(0,0,0)
const rotation=(pitch=0,yaw=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
function flex(a,b,pole,L,R,soft=false){
 const delta=b.clone().sub(a),d=max(.001,delta.length());delta.multiplyScalar(1/d)
 const mid=clamp((L*L+d*d-R*R)/(2*d),0,d)
 // A tiny residual bend avoids a hard snap at maximum extension.
 // Ease into straight extension over the last few degrees.
 const bend=L*L-mid*mid
 // Smooth the inverse kinematics singularity at full extension. A
 // runner crossing the hitting zone can move the ankle a shoe length
 // in three frames without the knee snapping through lockout.
 const radius=soft?Math.sqrt(.5*(bend+Math.hypot(bend,.018))):Math.sqrt(.00032+(bend>0?bend*bend/(bend+.00129):0))
 pole.addScaledVector(delta,-pole.dot(delta)).normalize()
 return a.clone().addScaledVector(delta,mid).addScaledVector(pole,radius)
}
// Transport the elbow plane with the reaching arm. Projecting a fixed
// world-space pole straight onto the shoulder-to-hand line makes the
// elbow flip when a hand passes that pole on the way out of a finish.
function elbowPole(direction,sign,yaw,trophy,counter,twin){
 const source=v(sign*.204,-.23,-1).applyAxisAngle(v(0,1,0),yaw*.77)
 if(trophy>0)source.lerp(v(.949,.201,-.387),trophy)
 if(counter>0)source.lerp(v(-1,.064,.36),counter)
 source.normalize()
 const plane=v(sign*lerp(.851,.547,twin),-.938,.597)
  .applyAxisAngle(v(0,1,0),yaw*.67)
 if(trophy>0)plane.lerp(v(.472,-.647,1),trophy)
 if(counter>0)plane.lerp(v(-.191,-1,.316),counter)
 plane.addScaledVector(source,-plane.dot(source)).normalize()
 // The pole is perpendicular to the neutral arm. Shortest-arc transport
 // keeps the angle of the bend as the arm rotates around the shoulder.
 return plane.applyQuaternion(new T.Quaternion().setFromUnitVectors(source,direction))
}
// A shoulder blade glides forward on a cross-body reach. An elbow that
// hinges at a fixed lateral point can otherwise disappear into the rib cage.
function shoulderReach(origin,hand,sign,rot){
 const local=hand.clone().sub(origin).applyQuaternion(rot.clone().invert())
 const cross=ease((-.023-sign*local.x)/.419)*ease((.214-local.z)/.338)
 return origin.add(v(-sign*.068,.014,-.136).applyQuaternion(rot).multiplyScalar(cross))
}
function clearArm(elbow,shoulder,direction,plane,sign,center,rot){
 const inverse=rot.clone().invert()
 const end=elbow.clone().sub(center).applyQuaternion(inverse)
 const arm=direction.clone().applyQuaternion(inverse)
 const protectedArc=ease((.81-arm.z)/.822)
 if(protectedArc===0)return elbow
 const risk=ease((.398-end.x*sign)/.21)*ease((.391+end.z)/.207)*ease((.713-end.y)/.246)*protectedArc
 if(risk<.0001)return elbow
 const across=ease((-.06-arm.x*sign)/.621)
 const option=v(sign*(.881+.52*across),-.757+.46*across,0)
 const arc=new T.Quaternion().setFromUnitVectors(v(0,0,-1),arm)
 option.normalize().applyQuaternion(arc).applyQuaternion(rot)
 const bend=elbow.clone().sub(shoulder)
 const projection=bend.dot(direction)
 const radius=Math.sqrt(max(0,bend.lengthSq()-projection*projection))
 if(radius<.001)return elbow
 plane.normalize()
 // Rotate on the actual two-bone circle, keeping wrist and reach fixed.
 const diff=Math.atan2(direction.dot(plane.clone().cross(option)),clamp(plane.dot(option),-1,1))
 plane.applyAxisAngle(direction,diff*risk)
 return shoulder.clone().addScaledVector(direction,projection).addScaledVector(plane,radius)
}
// Interpolate unit shaft directions at a uniform angular rate. Normalizing
// a linear blend of nearly opposed vectors can flip a racket in one tick.
// At the antipode, guide it around the shoulder in a known plane.
function shaftTurn(a,b,t,via){
 if(t<=0)return a
 if(t>=1)return a.copy(b)
 const dot=clamp(a.dot(b),-1,1)
 if(dot>.965)return a.lerp(b,t).normalize()
 const dir=b.clone().addScaledVector(a,-dot)
 if(dot<-.915){
  via.addScaledVector(a,-via.dot(a))
  if(via.lengthSq()<1e-5)via.set(a.z,0,-a.x)
  if(via.lengthSq()<1e-5)via.set(0,0,-1)
  via.normalize()
  if(dir.dot(via)<0)via.negate()
  dir.lerp(via,ease((-.915-dot)/.085))
 }
 const angle=Math.acos(dot)*t
 return a.multiplyScalar(cos(angle)).addScaledVector(dir.normalize(),sin(angle)).normalize()
}
function orient(axis,face=v(0,0,1)){
 axis=axis.clone().normalize()
 const u=axis.clone().cross(face)
 if(u.lengthSq()<.0001)u.set(1,0,0);else u.normalize()
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(u,axis,u.clone().cross(axis)))
}
// Continuous cubic keyframe interpolation. All positions are local to a
// right-handed athlete, mirrored by the root for a left-handed player.
function keys(t,frames){
 let i=0;while(i<frames.length-2&&t>=frames[i+1][0])i++
 const [a,b,c,d]=[max(0,i-1),i,i+1,min(frames.length-1,i+2)].map(n=>frames[n])
 const u=clamp((t-b[0])/(c[0]-b[0])),u2=u*u,u3=u2*u
 const out=[]
 for(let k=1;k<b.length;k++){
  const v0=(c[k]-a[k])*(c[0]-b[0])/(c[0]-a[0]),v1=(d[k]-b[k])*(c[0]-b[0])/(d[0]-b[0])
  out.push((2*u3-3*u2+1)*b[k]+(u3-2*u2+u)*v0+(3*u2-2*u3)*c[k]+(u3-u2)*v1)
 }
 return out
}

// Compute joint transforms in metres before projecting them into either court.
// This function is also the unmodified skeleton used by the stroke viewer and tests.
const during=(t,start,peak,end,stop)=>ease((t-start)/(peak-start))*(1-ease((t-end)/(stop-end)))
const ballAt=(hit,p,h,s,sc)=>v((hit.x-p.x)*s*h/sc,hit.y/sc,(hit.z-p.z)*s/sc)
const compactTiming=(d,bh,ret)=>{
 const compact=d.k.fh_arm==='compact-bent'
 return (bh?d.k.bh_type==='1HBH'?.92:.947:compact?.963:1)*(ret?.942:1)
}
const limit=(point,anchor,maxLength)=>{
 const length=point.distanceTo(anchor)
 if(length>maxLength)point.lerp(anchor,1-maxLength/length)
}
const previousPose=Array.from({length:JOINTS},()=>new T.Matrix4())
export function positionBody(p,state,m,targets=false,firstPerson=false){
 const w=p.wind
 if(!targets&&!w&&p.swing?.from){
  const s=p.swing,t=s.shift+s.time/s.shiftSpan
  if(t<1){
   const prior={...p,swing:{...s,from:null,stroke:s.from}}
   const a=solveBody(prior,state,previousPose,false,firstPerson)
   const b=solveBody(p,state,m,false,firstPerson)
   return joinPoses(m,b,previousPose,a,ease(t),p)
  }
 }
 if(!targets&&w&&(w.from||p.swing&&w.intro<1&&p.swing.time<.617)){
  const prior=w.from?{...p,wind:{...w,from:null,stroke:w.from,wing:w.fromWing??w.wing}}:null
  const last=p.swing&&w.intro<1&&p.swing.time<.617?{...p,wind:null}:null
  if(phraseFor(p)||prior&&phraseFor(prior)||last&&phraseFor(last)){
   const sample=part=>solveBody(part,state,previousPose,false,firstPerson)
   let frame=solveBody({...p,wind:{...w,from:null},swing:null},state,m,false,firstPerson)
   if(prior)frame=joinPoses(m,frame,previousPose,sample({...prior,swing:null}),ease(w.shift),p)
   if(last){
    // A measured wrap already fades to ready in play(). Preserve it
    // when another ball arrives before the racket has settled.
    const take=last.swing.stroke==='backhand'&&backhandTakes[last.d.i]
    const carry=take?ease((.617-last.swing.time)/.036):ease((.617-last.swing.time)/.121)
    const keep=ease(1-w.intro)*carry*ease(-w.time/.046)
    if(keep>0)frame=joinPoses(m,frame,previousPose,sample(last),1-keep,p)
   }
   return frame
  }
 }
 return solveBody(p,state,m,targets,firstPerson)
}
function solveBody(p,state,m,targets,firstPerson){
 // A full-body clip is a single movement above the ready/run cycle.
 // Blending it over an unrelated stroke would add a second recovery.
 if(!targets&&phraseFor(p)){
  const neutral={...p,swing:null,wind:null}
  const base=cyclePose(neutral,state,m,false,firstPerson)
  return play(m,p,state,base,firstPerson)
 }
 return cyclePose(p,state,m,targets,firstPerson)
}
function cyclePose(p,state,m,targets,firstPerson){
 const {d,side:s}=p,k=d.k,h=d.hand,sc=avatarScale(d)
 const rhythm=rhythmOf(d,p.second),gear=equipment[d.i],bed=gear.center/sc
 const swing=p.wind||p.swing,pre=state.serving===p.slot&&state.phase==='serve'
 const tossing=state.serving===p.slot&&state.phase==='toss'
 const stroke=pre||tossing?'serve':swing?.stroke||'idle'
 const time=pre?-rhythm.windup:tossing?(state.serveStep-1)*rhythm.windup:swing?.time??-1
 const serve=stroke==='serve',over=stroke==='smash',slice=stroke==='slice',volley=stroke==='volley'
 const any=stroke!=='idle',bh=!serve&&!over&&swing?.wing===-1,wing=bh?-1:1
 const one=bh&&!slice&&!volley&&k.bh_type==='1HBH'
 const two=bh&&!slice&&!volley&&!one
 const net=netForm[d.i]
 const form=strokeForm[d.i],returning=swing?.returning&&!volley&&!over
 const start=leadTime(d,wing,stroke,returning),end=finishTime(d,wing,stroke)
 // Preserve the racket-release interval in real seconds. A player who
 // abbreviates the return shortens the loop, not the last few centimetres.
 const scale=time<0?.46/start:.61/end
 const through=volley?1.159:over?1:compactTiming(d,bh,returning)
 const progress=clamp((abs(time)-.013)/((time<0?start:end)-.013))
 const t=serve?time:time*lerp(through,scale,progress*(2-progress))
 const phase=serve?'serve':over?'smash':volley?(bh?'volley':'fhVolley'):slice?(bh?'slice':''):!any?'':bh?'bh':'fh'
 const motion=!serve&&phase&&motionKey(d.i,phase,serve?p:swing)
 const track=motion?measured(d.i,motion,returning&&time<0&&motion===phase?time/.789:time):null
 const stepX=p.strideX??p.vx,stepZ=p.strideZ??p.vz
 const speed=Math.hypot(stepX,stepZ),cycle=p.foot
 const pace=cadence(d,speed)
 const run=clamp(speed/4.65),turnRun=clamp((speed-.45)/3.82)
 const movingX=stepX*s*h,movingZ=stepZ*s
 const travelYaw=p.turnBlend??Math.atan2(-movingX,abs(movingZ)+.09)*turnRun
 const travelX=clamp(movingX/5,-1,1),travelZ=clamp(movingZ/5,-1,1)
 // Read the actual support phase. The cadence oscillator and the shoes
 // diverge when a runner takes a short adjustment step or changes direction.
 const soles=p.soles
 const stanceSide=soles?clamp((soles[3]-soles[8])*8,-1,1):0
 const strideBeat=soles?soles[10]:sin(cycle)
 const suspension=soles?ease((abs(strideBeat)-.12)/.88):sin(cycle)**2
 const vertical=suspension*.046-.032
 // Online each viewer sees a different player at slot zero. Keep the
 // breathing and split-step phases on the court's original clock.
 const motionSeat=p.motionSeat??p.slot
 const idle=sin(state.clock*(3.61+.29*k.split_bounce)+motionSeat*1.87)
 const landingBeat=splitAction(p,run),split=landingBeat.up
 // Reactions are choreographed. Separate a winner, a teammate's delayed
 // response and a quiet nod after a miss. Don't apply these during a hit.
 const highlight=state.moment?.slot===p.slot
 const supportWin=state.celebrant!=null&&state.celebrant!==p.slot
 const quiet=state.drill||!highlight&&(supportWin||['Out','Net','Double fault'].includes(state.reason))
 const bigWin=!quiet&&(highlight||state.winner||state.reason==='Ace')
 const beat=(state.timer-(supportWin?.195:.026))*(rhythm.stride*.65+.35)
 const victory=p.emotion===1?ease(beat/(.28+rhythm.drive*.636)):0
 const loss=p.emotion===-1?ease((beat-.025)/.62):0
 const cheer=victory&&!quiet?during(beat,.096,.455,bigWin?.851:.679,bigWin?1.544:1.271):0
 const nod=victory?during(beat,.209,.411,.45,.697):loss?during(beat,.236,.647,.873,1.564):0
 const charge=p.charge?.power||0
 const rest=readyForm[d.i],oneHanded=k.bh_type==='1HBH'
 const bounceK=clamp((k.split_bounce-.4)*1.95)
 const pulse=sin(state.clock*(6.82*rhythm.stride)+motionSeat*2.608+d.i*1.05)
 const sway=sin(state.clock*3.53*rhythm.stride+motionSeat*1.011+d.i*.94)
 const bounce=(.004+.009*bounceK)*pulse*(1-run)
 const receive=ease(p.receive||0)*(1-ease(run*1.8)),station=receivers[d.i]
 const facing=(p.readyAngle||0)*receive,baseWeight=returnBase(p)
 // Keep a unit turn from replacing the return split with the stroke's
 // full stance on the last airborne frame. The step solver takes over
 // after weight acceptance, starting at the same angle and width.
 const landingReturn=!!(p.receive&&!p.soles&&!serve&&(p.split>0||p.absorb>.12))
 // Centre the throat, lower the hips and face the server. Mirror in the
 // athlete's frame so both deuce and ad returns work for a lefty.
 const readyX=lerp(rest.x,.052,receive)+.016*sway,readyY=lerp(1.121-k.crouch*.123+rest.y,.975+station[4]*.67,receive)+idle*.012+bounce,readyZ=lerp(rest.z,-.524,receive)
 const ready=[readyX,readyY,readyZ,rest.tilt,rest.rise,-.44]
 const load=any?during(t,-.46,-.261,.177,.55):0
 const power=any?during(t,-.157,-.012,.032,.276):0
 const hit=swing?.hit
 const aim=servePoint(d,p.tossKind??p.serveKind,p.second)
 const at=hit?ballAt(hit,{x:swing.originX??p.x,z:swing.originZ??p.z},h,s,sc):v(aim.x,aim.y,aim.z)
 if(swing?.waiting){
  const waiting=clamp(swing.waiting)
  at.x=lerp(at.x,over?clamp(at.x,-.244,.51):wing*clamp(wing*at.x,.482,1.072),waiting)
  at.y=lerp(at.y,clamp(at.y,.623,over?2.41:1.548),waiting)
  at.z=lerp(at.z,clamp(at.z,-.696,-.325),waiting)
 }
 const western=d.i===6&&stroke==='forehand'
 const driveStroke=!western&&(stroke==='forehand'||stroke==='backhand')
 const chain=driveStroke?driveTime(d,wing,stroke,returning,time):t
 // The full Western loop can start before a short pass is read. Bring
 // the first frames forward into the available turn, then run the captured
 // acceleration at its own rate from 115 ms before impact.
 const full=hungClock(time,returning)
 const room=Math.max(.152,swing?.turnTime??start)
 const prior=hungClock(-room,returning)
 const westernTime=western&&full<-.115&&prior>-.792?
   full-min(.792+prior,max(0,-prior-.115)*1.48)*ease((-.115-full)/max(.001,-prior-.115)):full
 const amount=western?during(westernTime,-.792,-.642,.308,.514):during(t,-.46,-.254,.365,.603)
 // Both clocks ease the unit turn. Multiplying those ramps holds the
 // hands back and then rushes them around the chest on running slices.
 const intro=ease(swing?.intro??1)
 const blend=serve?1-ease((t-.459)/.158):
   any?min(amount,intro)*(1-ease(swing?.abort||0)):0
 const upper=driveStroke?min(intro,during(chain,-.46,-.26,.336,.61))*(1-ease(swing?.abort||0)):blend
 const baseCrouch=.084*k.crouch+max(0,7-abs(p.courtDepth??p.z))*.008*k.crouch
 let feet=.22+.045*k.crouch+.292*form.width,hips=.95-baseCrouch+idle*.008,yaw=-.074+travelX*-.2,pitch=-.17-k.crouch*.124,roll=-travelX*.119,headTurn=0,jump=split*(.027+.04*k.split_bounce)
 let wx,axis,free,face=v(0,0,1),gait=run,step=0,kick=0,twist=0,lean=0
 let forward=0,offset=0,gripBoth=1,cock=0,lag=0
 let drop=null,rollClock=t,strikeAxis=null
 let handBevel=bevelPose(d,stroke,upper)
 let service=null,study=null,servePlant=0,slide=0,rock=0,unwind=0,heelRise=0,serveFold=0
 let frontDrive=0,backDrive=0,stance=.168
 if(serve){
  const r=rhythm,form=landing(d,t,p.second)
  // Victor's approved capture, ball and rig are deliberately isolated.
  if(d.i!==0)study=serviceStudy(p,r,t)
  stance=clamp(form.stance*.707,.117,.146)
  // Three independently timed segments. The arm can use a longer toss
  // without slowing down the actual racket acceleration to contact.
  const u=t < -r.release?lerp(-1,-.70,clamp((t+r.windup)/(r.windup-r.release))):
   t < -r.drive?lerp(-.70,-.195,(t+r.release)/(r.release-r.drive)):t<0?t*.195/r.drive:t
  const take=during(u,-.989,-.68,-.12,.01)
  const fold=study?.fold??during(u,-.875,-.334,-.208,-.048)
  const extend=during(u,-.197,-.018,.009,.161)
  // Partial flight through impact. Ballistic timing keeps the apex after takeoff.
  const takeoff=d.i===0?(p.second?-.101:-.103):Math.min(-.09,-r.land*.82)
  const flying=clamp((t-takeoff)/(r.land-takeoff))
  const off=4*flying*(1-flying)
  const land=during(t,min(.021,r.land-.118),r.land+.012,max(r.land+.072,form.hold),form.end+.035)
  const done=ease((u-.32)/.291)
  const bend=study?.bend??fold
  service=study?.turn??serviceTurn(p.ad,h,u,fold,done)
  // The toss determines how far the player has to reach. A last-second
  // change to spin turns the string bed without moving the hand in space.
  const across=clamp((r.side-at.x)/.147,-.55,1)
  if(!study){
  const reach=v(clamp((at.x-.066)*.91,-.24,.22),.99,-.058+.022*across).normalize()
  const goal=at.clone().addScaledVector(reach,-bed)
  const guide=keys(u,[
   ...serviceFrames,
   [-.184,.128,1.394,.336,-.671,.046,.731],
   [-.128,.193,1.54,.193,-.594,-.64,.46],
   [-.084,.235,1.774,.026,.042,-.773,.622],
   [-.049,.341,lerp(1.829,goal.y,.5),lerp(-.087,goal.z,.25),.758,-.102,.632],
   [-.021,goal.x+.106,goal.y-.089,goal.z+.214,.613,.59,.549],
   [0,...goal.toArray(),...reach.toArray()],
   [.024,goal.x+.032,goal.y-.119,goal.z-.127,.243,.532,-.824],
   [.056,.133,1.722,-.755,.118,-.264,-.916],
   [.111,-.105,1.306,-.62,-.359,-.78,-.522],
   [.243,-.451,.829,-.38,-.685,-.514,.482],
   [.364,-.361,.841,-.443,-.763,-.342,.159],
   [.416,-.184,.924,-.487,-.587,.263,-.049],[.47,.081,1.023,-.512,.04,.782,-.121],[.613,...ready]
  ])
  wx=v(...guide.slice(0,3));axis=v(...guide.slice(3)).normalize()
  const arc=during(u,-.351,-.121,-.068,-.002)*across
  wx.x-=arc*.049
  wx.z+=arc*.022
  wx.y-=(k.srv_knee-.5)*.18*fold
  axis.x-=arc*.115
  axis.normalize()
  const follow=during(u,.006,.075,.102,.318)*across
  wx.x+=follow*.131
  wx.y+=max(0,follow)*.076
  // Establish hand positions from the actual toss. The fingers release at
  // the same instant the ball goes into free flight in the physics engine.
  const q=holdBall(d,t,r)
  const offArm=keys(u,[[-.70,tossRelease.x,tossRelease.y-.052,tossRelease.z+.015],[-.623,.019,1.822,-.543],[-.542,.019,1.897,-.413],[-.416,.016,1.917,-.322],[-.278,.009,1.846,-.295],[-.155,.039,1.512,-.391],[-.043,-.021,1.226,-.43],[.079,-.165,1.09,-.34],[.228,-.535,.913,.158],[.374,-.486,.982,.094],[.609,-.024,1.024,-.494]])
  free=t < -r.release?v(q.x,q.y-.052,q.z+.015):v(...offArm)
  }
  gripBoth=study?ease((t-.417)/.172):done
  const pass=ease((u+.175)/.234)
  yaw=service.chest
  const early=lerp(-.116,.039,take)
  pitch=lerp(early+fold*(.05+k.srv_arch*.332+max(across,0)*.05)-extend*.076-land*form.pitch,-.247,done)
  roll=lerp(-(k.srv_arch*.389+.187)*fold+.286*extend-.137*land,0,done)
  hips=lerp(.926-bend*(.035+k.srv_knee*.187)+.034*extend-land*.137,.95-baseCrouch,done)
  jump=off*r.lift
  kick=form.kick
  headTurn=-.46*fold-.32*extend+.052*land
  forward=lerp(.027-.098*fold-.216*extend-.09*land,0,done)
  offset=(lerp(.035-.103*fold,-.026,pass)+clamp(at.x-.162,-.3,.146)*.445*extend)*(1-done)
  // Single-view coordinates are useful for timing, but imposing them
  // on the torso or hands would overwrite this side-on address.
  servePlant=1-done
  gait*=done
  serveFold=fold
  rock=during(u,-.991,-.873,-.819,-.588)
  slide=during(u,form.startSlide,form.stopSlide,.037,.291)*(k.srv_stance==='pinpoint'?1:k.srv_stance==='step_up'?.67:0)
  unwind=ease((u+.137)/.308)
  heelRise=during(u,-.335,-.082,.057,.194)
  frontDrive=off*r.lift
  backDrive=off*r.lift+kick*form.rise
  if(k.srv_grounding!=='grounded')backDrive+=.041*during(t,-.051,.027,.091,.166)*r.backKick
  feet=lerp(stance,.34,done)
  cock=during(u,-.72,-.394,-.088,-.022)
  // Keep the hands and ball together at address. Shift weight between
  // planted feet, then blend into the first part of the player's windup.
  const settle=.72*(1-ease((u+1)/.159))
  if(settle){
   const breath=sin(state.clock*3.08*rhythm.stride+d.i*1.37)*settle
   const sway=sin(state.clock*4.24*rhythm.stride+motionSeat+1.14)*settle
   hips+=.005*breath
   pitch+=.012*breath
   roll+=.009*sway
   forward+=.009*sway
   offset+=.006*sway
  }
  if(study){
   const mark=study.frame
   if(mark){
    // Camera lean and rear-heel timing survive retargeting. Keep the
    // prescribed lift and front-foot lock independent from foreshortening.
    const loading=during(t,-r.release-.079,-r.release+.14,-.139,-.068)
    offset+=clamp(mark[7]*.34,-.08,.049)*loading
    const width=.346*(.21+.79*k.width)*cos(pitch)
    const slope=Math.asin(clamp(mark[11]/width,-.683,-.247))
    roll=lerp(roll,slope,during(t,-r.release,-r.release+.132,-.288,-.173))
    const {seen,raised}=study.path.legs
    if(raised)heelRise=lerp(heelRise,study.feet[1],loading)
    if(seen&&k.srv_stance==='pinpoint')slide=lerp(slide,study.feet[0],loading)
   }
   const body=rotation(pitch,yaw,roll)
   const origin=v(offset,hips+jump,forward)
   const joint=s=>v(s*.173*(.21+.79*k.width),.45,0).applyQuaternion(body).add(origin)
   wx=serveArms(study,joint(1),at,bed,ready,across)
   axis=study.axis
   free=serveToss(study,r,holdBall(d,t,r),joint(-1))
   cock=during(t,-r.release+.027,-study.path.trophy-.022,-study.path.drop,-.021)
  }
  rollClock=u
 }else if(any){
  const low=clamp((1.07-at.y)*1.31)
  const oneArm=one||(slice&&bh)
  const compact=!bh&&k.fh_arm==='compact-bent'
  const wiper=!bh&&k.fh_finish.includes('wiper')
  const check=returning?form.block:0
  const lift=bh?(one?.689:.48):form.lift
  const brushing=lift*(swing?.shot==='flat'?.799:swing?.shot==='top'?1.153:1)
  const strikeY=clamp(at.y+(slice?.1:volley?-.146:-.039),.39,1.53)
  const nz=clamp(at.z,-.77,-.23)
  const strike=v(...(over?[.193,clamp(at.y-.435,1.49,2.154),nz+.046]:[clamp(at.x*.482,-.562,.6),strikeY,nz+.083]))
  const headDir=at.clone().sub(strike).normalize()
  if(headDir.lengthSq()<.001)headDir.set(wing,0,-.18)
  if(driveStroke){
   headDir.set(wing,clamp((at.y-1.02)*.39,-.245,.25),-.045).normalize()
   strikeAxis=headDir.clone()
  }
  const grip=at.clone().addScaledVector(headDir,-bed)
  const wrap=two?1.544:one?1.622:form.finish
  const loop=bh?(one?.691:.336):k.fh_loop
  const fast=(compact?.733:1)*(1-check)
  const finishX=two?-.342:one?-.203:compact?-.226:-.403
  const short=k.fh_finish==='short'&&!bh
  // Set the string-bed tangent in the last 20 ms. The wrist accelerates
  // first, the racket releases toward the ball and turns over afterwards.
  // The rotational part shares the live contact axis, so a wide ball has
  // the same snap as a ball fed to the ideal strike zone in the lab.
  const arcKey=(u)=>{
   const extent=(slice?.67:compact?.84:one?.982:1)*(1-.211*check)
   const dir=headDir.clone().applyAxisAngle(v(0,1,0),wing*u*.351*extent)
    .applyAxisAngle(v(0,0,1),wing*u*(slice?-.127:.021+brushing*.207)).normalize()
   return [u*.019,grip.x-(u<0?.028:.048)*wing*u*extent,
    grip.y+(slice?-.059:.024+.082*brushing)*u,grip.z-.128*u*extent,...dir.toArray()]
  }
  const groundKeys=[
   [-.46,...ready],
   [-.34,.254*wing,1.126+(slice?.174:loop*.246),-.248,.398*wing,.795,-.049],
   [-.271,.436*wing,1.069+(slice?.343:loop*.341),.043*fast-.32*check,.641*wing,.701,.265],
   [-.177,(.379+.132*fast)*wing,slice?1.324:1.096-.162*lift,.228*fast-.359*check,.677*wing,slice?.587:.184,.703*fast],
   [-.096,.499*wing,lerp(slice?1.198:.875-.259*brushing,grip.y,.35),-.018-.217*check,.741*wing,slice?.357:-.273,.618*fast],
   [-.045,grip.x+.045*wing,grip.y+(slice?.117:-.053-.157*brushing),grip.z+(slice?.196:.225*fast),.841*wing,slice?.165:-.062-.194*brushing,.438*fast],
   arcKey(-1),[0,...grip.toArray(),...headDir.toArray()],arcKey(1),
   [.045,grip.x-.154*wing,grip.y+(slice?-.109:.075+.225*brushing),grip.z-.193,.631*wing,slice?-.227:.186+.26*brushing,-.686],
   [.088,.104*wing,clamp(grip.y+(slice?-.121:.174+.349*brushing),.618,1.597),-.676,.287*wing,slice?-.128:.542,-.761],
   [.176,(slice?-.396:finishX)*wing,slice?.894:short?1.263:wrap,-.5,-.719*wing,slice?.139:wiper?.31:.517,-.532],
   [.272,(slice?-.515:finishX)*wing,slice?1.079:short?1.287:wiper?1.374:1.544,-.242,-.739*wing,slice?.241:wiper?.006:.413,.61],
   [.41,-.206*wing,1.216,-.396,-.616*wing,.709,.142],[.61,...ready]
  ]
  const singlePath=oneArm?[
   ...groundKeys.filter(k=>k[0]<=.019),
   [.052,grip.x+.153,grip.y+(slice?-.123:.192),grip.z-(slice?.128:.212),-.616,slice?-.12:.426,-.732],
   [.099,-.088,slice?.849:1.343,-.723,-.334,slice?.024:.61,-.843],
   [.167,.294,slice?1.006:1.577,-.46,.627,slice?.124:.683,-.543],
   [.254,slice?.439:.649,slice?1.237:1.628,-.229,.837,slice?.329:.52,-.341],
   [.342,slice?.424:.654,slice?1.262:1.605,-.089,.819,.541,-.237],
   [.454,.321,1.292,-.294,.619,.763,-.19],[.61,...ready]
  ]:groundKeys
  // On a lob over the non-dominant shoulder, reach across during the
  // acceleration phase. Taking every overhead straight up then rotating
  // the whole racket in the last frame makes the tip teleport sideways.
  const overTilt=over?Math.atan2(headDir.x,Math.max(.07,headDir.y)):0
  const overheadArc=(follow,offset,z)=>{
   const theta=overTilt*follow+offset,span=Math.sqrt(1-z*z)
   return [sin(theta)*span,cos(theta)*span,z]
  }
  // A low overhead has no room for a full racket drop. Keep the
  // wrist in front and outside of the shoulder through the shorter arc.
  const rushed=over?1-ease(((swing?.turnTime??.5)-.154)/.19):0
  const abbreviated=over?max(rushed,ease((2.152-at.y)/.367)):0
  // Move to a wide pass with the strings already outside the shoulder.
  // A real stretched volley is mostly a step and a block. A fixed short
  // takeback here would drive the hand through the chest in 40 ms.
  const span=volley?ease((abs(grip.x)-.32)/.61):0
  const blockX=wing*clamp(grip.x*wing,.335,1.002)
  const blockZ=clamp(grip.z-.06,-.607,-.328)
  const path=over?[
   [-.46,...ready],[-.309,.37,1.484,.157,.46,.84,.176],[-.182,.213,1.5,.275,-.535,.193,.722],
   [-.123,.19,1.561,.197,-.551,-.683,.463],[-.078,.214,1.675,.071,.267,-.718,.536],
   [-.043,grip.x+.112+.18*abbreviated,lerp(grip.y-.181,1.638,abbreviated),grip.z+.39-.204*abbreviated,...overheadArc(.54,1.103,.712)],
   [-.019,grip.x+.062+.068*abbreviated,lerp(grip.y-.073,1.548,abbreviated),grip.z+.205-.089*abbreviated,...overheadArc(.887,.283,.502)],
   [0,...grip.toArray(),...headDir.toArray()],
   [.024,grip.x-.039,grip.y-.093,grip.z-.171,...overheadArc(.786,.058,-.75)],
   [.057,.12,1.552,-.722,.008,-.187,-.892],
   [.106,-.121,1.163,-.631,-.473,-.662,-.638],[.251,-.338,.847,-.415,-.733,-.518,.173],[.348,-.114,.872,-.526,-.081,-.767,-.652],[.434,.17,.926,-.406,.819,.142,-.274],[.61,...ready]
  ]:volley?[
   [-.46,...ready],
   [-.235,lerp(.314*wing,blockX,.246*span),1.287-low*.137,-.32,.619*wing,.699,.01],
   [-.155,lerp(.34*wing,blockX,.486*span),lerp(1.234-low*.186,grip.y+.102,.53),-.376,.683*wing,.626,-.05],
   [-.092,lerp(.355*wing,blockX,.773*span),grip.y+.126,lerp(-.349,blockZ,span),.746*wing,.442,-.058],
   [-.036,grip.x+.022*wing,grip.y+.075,grip.z+.127-.131*span,.892*wing,.467-.148*span,-.023],
   [0,...grip.toArray(),...headDir.toArray()],[.048,grip.x-.042*wing*net.punch,grip.y-.058*net.punch,grip.z-.085*net.punch,.89*wing,.177,-.41],
   [.159,lerp(.29*wing,blockX,.44*span),max(.666,grip.y-.124),-.46-.228*net.punch,.775*wing,.144,-.526],[.399,.195*wing,1.096,-.502,.543*wing,.813,-.291],[.61,...ready]
  ]:singlePath
  const frame=keys(t,path)
  wx=v(...frame.slice(0,3));axis=v(...frame.slice(3)).normalize()
  if(abbreviated>0&&t<0){
   // A fast ball at shoulder height calls for a high block volley.
   // Carry the racket up in front instead of circling behind the head.
   const short=abbreviated*(1-ease((t+.091)/.069))
   const reach=ease((t+.301)/.245)
   wx.lerp(v(.235+grip.x*.19,1.222+.322*reach,-.364),short)
   const tip=v(.453,.884,-.048).lerp(headDir,reach*.42).normalize()
   axis.lerp(tip,short).normalize()
  }
  if(over&&grip.x<-.035){
   // A lob over the backhand shoulder needs an earlier turn and a
   // compact high block on that side. Sweep up beside the head and
   // follow through there instead of crossing the face twice.
   const amount=ease((-.035-grip.x)/.477)*during(t,-.37,-.19,.058,.244)
   const lowPoint=v(-.082,1.39,-.388)
   const hand=v(...keys(t,[
    [-.37,...ready.slice(0,3)],[-.243,...lowPoint.toArray()],
    [-.149,grip.x*.43,1.551,-.342],
    [-.078,grip.x*.745,grip.y-.184,min(-.241,grip.z+.038)],
    [-.032,grip.x*.921,grip.y-.055,grip.z-.042],
    [0,...grip.toArray()],[.034,grip.x*.988,grip.y-.161,grip.z-.228],
    [.093,grip.x*.816,1.287,-.536],[.219,-.356,1.061,-.401],
    [.34,-.13,.938,-.524]]))
   wx.lerp(hand,amount)
   const tip=v(-.29,.941,.24).normalize()
   shaftTurn(tip,headDir,ease((t+.154)/.154),v(-1,.6,0))
   shaftTurn(tip,v(-.68,-.21,-.702).normalize(),ease(t/.105),v(-1,0,0))
   shaftTurn(axis,tip,amount,v(-1,0,0))
  }
  if(!bh&&!over&&!volley){
   // Lower the racquet in front of the shoulder on a low running ball.
   // The swing rejoins the exact contact curve before the wrist release.
   const reach=low*ease((-.56-at.z)/.58)*during(t,-.231,-.124,-.062,-.016)
   wx.x+=reach*.198;wx.z-=reach*.184
  }
  const rel=ease((t+(oneArm?.092:bh?.113:.139))/(oneArm?.318:bh?.276:over?.212:.255))
  const prep=(1-rel)*load
  const wrapW=rel*load
  const finishTurn=one?.49:volley?.296:slice?.55:over?.736:wiper?1.059:.931
  const coil=one?1.42:volley?net.turn:two?1.097:slice?1.06:form.turn
  twist=wing*lerp(-coil*(1-check*.49),finishTurn,rel)
  if(oneArm)twist+=.242*during(t,-.113,-.062,.083,.351)
  yaw=lerp(yaw,twist,load*(1-.48*abbreviated))
  pitch=lerp(pitch,over?.031:-(.132+(d.pose?.trunk_lean??10)*.006+low*.396),load)
  roll=lerp(roll,over?.325:(low*-.185+.066)*wing,power)
  const loadLegs=during(t,-.438,-.237,-.144,.034)
  hips-=load*.019+power*low*.13+loadLegs*(form.load-.012)*(1-check*.43)
  if(over)hips+=.055*power
  const drive=during(t,-.108,-.002,.052,.239)
  // A short drive straightens the legs before it can lift the shoes.
  // Reserve flight for an actual jump. Carry the rest in the pelvis.
  const spring=drive*(over?clamp(at.y-2.248,0,.246):volley||slice?0:k.gs_jump*(bh?.074:.19)*clamp(at.y-.35,.58,1.1)*(1-check))
  const extensionY=driveStroke?min(.022,spring):0
  hips+=extensionY
  jump+=spring-extensionY
  feet=lerp(feet,form.width+low*.1,load)
  step=(bh?-form.cross:form.step)*(1-check*.37)*load
  if(volley){
   // The outside knee lowers first. Fold over the plant for a low scoop
   // and keep the chest high when the player is blocking at shoulder level.
   const scoop=low*during(t,-.274,-.063,.088,.359)
   step=wing*(.118*load+.112*power)*net.step
   hips-=.122*scoop;pitch-=.137*scoop;feet+=.041*scoop
  }
  if(oneArm)feet-=.14*load
  offset=clamp(at.x*(bh?.185:compact?.132:.086),-.224,.181)*power
  forward=-(bh?.114:compact?.062:.018)*power-.061*during(t,.015,.145,.237,.391)
  if(oneArm){offset*=.41;forward*=.183}
  if(volley){offset*=.729;forward-=.047*during(t,-.168,-.026,.114,.42)}
  if(!bh&&!over)offset+=.063*prep-.068*wrapW
  gait*=1-load*lerp(.831,.215,clamp(speed/4.81))
  gripBoth=two?1:1-ease((t+.426)/.136)+ease((t-.384)/.218)
  const extension=k.left_arm_point
  const arm=keys(t,[[-.46,-.045,1.063,-.489],[-.325,-.011,over?1.733:1.226,-.451-extension*.173],
   [-.227,over?-.129:.116+extension*.324,over?1.881:1.211+extension*.124,-.567-extension*.128],
   [-.139,over?-.185:.263+extension*.063,over?1.682:1.296,-.648],
   [-.064,-.244,1.314,-.556],[.011,-.452,1.288,-.314],[.119,-.337,1.166,-.049],
   [.251,-.413,1.072,.068],[.443,-.267,1.128,-.118],[.61,-.031,1.026,-.446]])
  free=v(...arm)
  if(oneArm){
   // The non-hitting hand supports the throat through the shoulder turn.
   // Release to the rear, keeping both arms in opposition on the finish.
   gripBoth=1-ease((t+.169)/.122)+ease((t-.414)/.19)
   free=v(...keys(t,[[-.26,-.631,1.342,.129],[-.114,-.514,1.187,.114],[-.048,-.373,1.049,.025],
    [.025,-.352,1.023,.247],[.12,-.626,1.235,.258],[.232,-.812,1.299,.195],
    [.337,-.768,1.26,.156],[.467,-.439,.973,-.134],[.61,-.031,1.026,-.446]]))
  }else if(volley&&bh){
   gripBoth=1-ease((t+.237)/.189)+ease((t-.308)/.244)
   free=v(...keys(t,[[-.289,-.242,1.354,-.294],[-.08,-.519,1.203,-.19],[.137,-.676,1.224,.204],[.369,-.439,1.063,.009],[.61,-.024,1.013,-.445]]))
  }
  if(track){
   const away=1-during(t,-.126,-.045,.027,.143)
   const influence=away*load*track.confidence*(over?.312:1-check*.389)
   const driver=track.turn
   yaw=lerp(yaw,-wing*(.49+.779*driver)*(1-check*.5),prep*(over?.11:volley?.248:oneArm?.304:.484))
   roll=lerp(roll,clamp(track.slope*1.83,-.4,.38),load*.34)
   pitch-=.072*load*(track.bend-.4)
   hips+=clamp((.44-track.bend)*.163,-.079,.043)*load
   feet=lerp(feet,clamp(track.spread*.535,.2,.479),load*.45)
   offset+=load*track.lean*.251
   // Reproject the wrist sweep into a 3D backswing without trusting a single
   // view to estimate the full depth of the hand behind the chest.
   const reach=clamp(track.elbow*1.43-.25,.37,1)
   wx.z*=1+(reach-.73)*.51*prep*away
   wx.y=lerp(wx.y,clamp(hips+track.hy,.609,1.688),influence*.655)
   wx.x=lerp(wx.x,clamp(track.hx,-.625,.625),influence*(bh?.26:.322))
   if(!two&&!oneArm&&!volley){
    const left=track.other*load*away*(over?.112:d.i===7?.222:.475)
    free.x=lerp(free.x,clamp(track.fx,-.664,.671),left)
    free.y=lerp(free.y,clamp(hips+track.fy,.715,1.59),left)
   }
   kick+=d.i===8&&!bh&&!over&&!volley?.47*drive:0
   backDrive=clamp(track.heel,0,.361)*wrapW*.53
   frontDrive=clamp(-track.heel,0,.283)*wrapW*.6
  }
  if(!over&&!volley&&at.y<.72&&t<-.019){
   // Open the approach to a knee-high or lower pickup early, so the
   // grip is not still behind the hips with 60 ms left to the ball.
   const scoop=ease((.72-at.y)/.405)*during(t,-.248,-.11,-.062,-.019)
   const early=clamp((t+.202)/.158)
   const entry=v(grip.x+.115*wing,grip.y+.306*(1-early)+.041,grip.z+.406*(1-early)+.106)
   wx.lerp(entry,scoop*(slice?.54:.767))
  }
  if(oneArm){
   frontDrive+=.081*during(t,-.172,-.034,.133,.257)
   const stepThrough=during(t,.128,.221,.297,.477)
   feet+=.09*stepThrough
  }
  if(volley&&!bh){
   // Split the free arm away on a punched forehand volley. It stays in
   // front of the ribs instead of crossing behind the folded forearm.
   const split=during(t,-.45,-.294,.233,.393)
   free.lerp(v(-.493,1.164,-.351),split)
   // A poach can arrive mid-stride. Skip reaching back to the grip just
   // to let go again when the free hand is already behind the player.
   gripBoth*=1-(p.runBlend??run)*during(t,-.47,-.391,-.308,-.212)
  }
  if(volley&&!bh){
   // Reach away from the racquet for balance. On a low stab the free
   // arm lifts, while on a touch finish it opens to the side.
   const balance=during(t,-.201,.008,.13,.323)
   const span=net.guide
   free.lerp(v(-.597*span,1.237+low*.372,-.092+.124*span),balance)
  }
  if(!bh&&!over&&!volley&&d.i===7){
   // His guide hand points straight across the court before tucking in.
   const guide=during(t,-.35,-.268,-.157,-.05)
   free.lerp(v(.538,1.313,-.644),guide)
   gripBoth*=1-guide
  }
  if(over){
   kick+=.67*during(t,-.04,.111,.197,.335)
   cock=during(t,-.363,-.231,-.118,-.024)
  }
  if(!slice&&!volley&&!over){
   lag=(.27+loop*.61)*during(t,-.231,-.093,-.085,-.006)
   axis.z+=lag*.238
   axis.normalize()
  }
  face.y=(slice?-.413:volley?-.117:swing?.shot==='flat'?.025:.076)*power
  if(western){
   rollClock=westernTime
   drop=westernDrive(rollClock,at,bed,keys,returning,swing?.shot==='flat')
   strikeAxis=drop.intended
   const {weight:w,guideWeight:fg}=drop
   wx.lerp(drop.hand,w)
   axis.lerp(drop.axis,w).normalize()
   free.lerp(drop.guide,fg)
   gripBoth=1-ease((rollClock+.764)/.108)+ease((rollClock-.318)/.177)
   yaw=lerp(yaw,drop.yaw,w)
   roll=lerp(roll,drop.roll,w)
   pitch=lerp(pitch,-.177-drop.bank*.024-.22*low*drop.press,w)
   hips=lerp(hips,drop.hips,w)
   offset=lerp(offset,-.021*drop.press+.037*drop.prep,w)
   forward=lerp(forward,.013*drop.press,w)
   jump*=1-.94*w
   step=lerp(step,drop.stance.step,w)
   feet=lerp(feet,drop.stance.width,w)
   // The live foot solver already schedules the supporting shoe. Only
   // use the study's keyed steps when there is no live plant to follow.
   if(!p.soles){
    frontDrive=.043*during(rollClock,-.63,-.577,-.444,-.295)
    backDrive=.031*during(rollClock,-.749,-.681,-.621,-.497)
   }
  }
  if(driveStroke){
   const drive=driveCurve(d,wing,chain,grip,headDir,ready,keys,track,returning,swing?.shot)
   wx=drive.hand;axis=drive.shaft;free=drive.free
   gripBoth=drive.gripBoth;yaw=drive.yaw;rollClock=chain
   // Load the outside leg, turn through the plant and let the torso
   // travel past it. Hands extend after contact while the hips brake.
   // Keep less travel on a blocked return or an already stretched reach.
   const balanced=1-.59*ease((speed-2.7)/2.72)
   const sit=during(chain,-.399,-.203,-.127,.024)
   const push=during(chain,-.137,.032,.135,.376)
   const unwind=during(chain,-.046,.175,.267,.49)
   hips-=balanced*(.062*sit+.017*during(chain,.182,.328,.391,.54))
   offset+=wing*balanced*(.079*sit-.058*unwind)*(one?.46:1)
   forward+=.028*sit-.042*push-.032*unwind
   pitch-=.076*sit+.037*push+.053*unwind
   roll+=wing*(.102*sit-.037*push+.071*unwind)
   // Turn over the planted leg. Stacking a lunge, forward pitch and
   // shoulder protraction on top of the swing crowds a routine ball.
   const set=during(chain,-.256,-.083,.052,.273)
   const room=clamp((wing*at.x-(bh?.84:.89))*.57,-.09,.153)
   offset=lerp(offset,wing*(room-.041),set)
   forward=lerp(forward,.05-.07*push+(bh?.045:0),set)
   pitch=lerp(pitch,-.142-.43*low-.034*push,set)
   if(!bh){
    // Fold the guide arm toward the opposite pec as the hitting arm
    // passes in front. A world-fixed target leaves the wrist dangling.
    const tuck=during(chain,-.016,.137,.317,.455)
    const chest=v(-.045,.335,-.324).applyQuaternion(rotation(pitch,yaw,roll))
    free.lerp(chest.add(v(offset,hips,forward)),.71*tuck)
   }
   if(one){
    // Step into the one-hander behind a still-closed front shoulder.
    // That leaves wrist angle in reserve as the racket fans out.
    forward-=.063*during(chain,-.196,-.022,.071,.243)
    offset-=.086*during(chain,-.224,-.057,.043,.234)
    roll+=.152*during(chain,.018,.164,.30,.532)
    pitch-=.077*during(chain,-.194,-.046,.284,.507)
   }else{
    const extend=during(chain,-.164,-.044,.061,.235)
    roll+=wing*(.018*extend+.094*during(chain,.052,.154,.297,.542))
   }
  }
  // A shallow punch, rising brush and downward carve share a fixed
  // impact. Change the approach and follow-through tangents on either
  // side of it. The contact sample is never filtered or shifted.
  const slope=swing?.pathTilt||0
  if(slope&&!over){
   const out=time>0
   const span=out?(volley?.215:.278):(volley?.127:.179)
   const u=clamp(abs(time)/span)
   const arc=slope*(out?1:-1)*u*(1-u)*(1-u)*6.75*(western?.51:1)
   wx.y+=arc*(volley?.083:.064)*clamp((wx.y-.23)/.3)
   wx.z+=arc*(volley?.022:.012)
   axis.y+=arc*(volley?.151:.121)
   axis.normalize()
  }
 }
 if(blend<1||landingReturn||upper<1){
  const action={wx,axis,free,gripBoth,yaw,pitch,lean,feet,hips,roll,jump,offset,forward,step}
  // The split happens on the opponent's contact. Keep a planted foot
  // quiet while the weight moves across it. A cut starts in the hips,
  // just before the feet reverse and the racket comes back to neutral.
  const cradleWeight=ease(p.cradle||0)
  const tired=1-(p.stamina??1),sprint=(p.runBlend??run)**1.32*(1-.84*cradleWeight)
  const cut=clamp((p.vx-stepX)*s*h*.76,-1,1)
  const stop=clamp(((stepX-p.vx)*stepX+(stepZ-p.vz)*stepZ)*.212)
  const drive=clamp(-travelZ*cos(travelYaw)-travelX*sin(travelYaw),-1,1)
  const carry=p.soles?.[10]??sin(cycle-.21)*drive,returnStep=(1-run)*(1-split)
  const pump=sprint*rest.pump,reach=carry*pump
  const shift=sway*(.017+.015*bounceK)*returnStep
  yaw=rest.yaw*(1-run)-.081*travelX+travelYaw*.757+.132*carry*run+.032*idle*(1-run)
  feet=.22+.045*k.crouch+.292*form.width+rest.width+split*.054*returnStep
  hips=.95-baseCrouch+idle*.007+bounce-.051*stop-.018*tired
  jump=landingBeat.rise
  hips-=landingBeat.drop
  lean=travelX*.154+shift*2.45+.104*cut
  offset=returnStep*(rest.bank*-.716+.034*sway)+.034*stanceSide*run*cos(travelYaw)
  step=rest.lead*(1-run)
  forward=.031*(1-run)-.034*stanceSide*run*sin(travelYaw)
  roll=-travelX*.098+stanceSide*.062*run+(rest.bank+.03*sway)*returnStep
  pitch=-.187-k.crouch*.148-rest.lean*(1-run)-max(-travelZ,0)*.071-run*.03-tired*.082-landingBeat.drop*1.21
  if(receive){
   feet=lerp(feet,station[2]*cos(p.readyAngle||0),baseWeight)+split*.016*baseWeight
   hips-=station[3]*receive
   pitch=lerp(pitch,-.413-.078*k.crouch-landingBeat.drop,receive)
   roll*=1-.74*receive
   lean*=1-.51*receive
   forward-=.044*receive
   yaw=lerp(yaw,rest.yaw*.26+.013*idle,receive)+facing
   step=lerp(step,rest.lead*.25-station[2]*sin(p.readyAngle||0),baseWeight)
   offset*=1-receive*.67
  }
  // An early lateral pull starts the unit turn in the player's local
  // frame. Let the full stroke take over as its preparation blends in.
  const set=(p.readyWing||0)*(1-sprint)
  yaw-=.32*set
  const shake=vertical*sprint
  // The hitting wrist counters the hitting-side leg. The off hand
  // releases the throat on a full chase and regrips on a shuffle.
  // Swing the hands from the moving shoulders in a running frame.
  // A fixed world-space hand could fold back into its own shoulder when
  // travelling sideways. The free arm and lead leg now oppose each other.
  yaw*=1-.56*cradleWeight
  const runner=rotation(0,yaw,0)
  const torso=rotation(pitch,yaw,roll-lean*.52)
  const pumpArm=(sign,amount)=>{
   const socket=v(sign*.173,.45,0).applyQuaternion(torso)
   socket.y+=hips+jump+shake;socket.x+=lean*.33
   return socket.add(v(sign*(.138-.053*amount),-.265+.114*amount,
     -.252-.181*amount).applyQuaternion(runner))
  }
  const pumping=ease(sprint)
  wx=v(readyX+shift+.23*set,readyY+charge*.052+split*.034-.051*stop+.052*abs(set)-landingBeat.drop*.79,readyZ-.032*charge+.08*abs(set))
  wx.applyQuaternion(rotation(0,travelYaw*.49*(1-.81*cradleWeight)+facing))
  wx.lerp(pumpArm(1,reach),pumping)
  axis=v(lerp(rest.tilt,-.114,receive*.928)+.041*idle+.55*set,lerp(rest.rise,.588,receive*.834)+.076*charge,-.44-.214*receive).normalize()
  if(receive)axis.applyQuaternion(rotation(0,facing))
  axis.lerp(v(.575+.131*reach,.51+.102*reach,-.767).normalize().applyQuaternion(runner),pumping).normalize()
  face.lerp(v(-.31,0,1).applyQuaternion(runner),pumping).normalize()
  free=pumpArm(-1,-carry*rest.pump)
  // Lead the regrip with the spare hand, independently of torso yaw.
  // Moving on an outside arc avoids folding the wrist into the shoulder.
  // A lateral recovery shuffle retains the throat. A running crossover
  // releases it as the arms start pumping past the hips.
  gripBoth=1-ease(((p.runBlend??run)-.51)/.44)*(1-cradleWeight)
  const gather=4*gripBoth*(1-gripBoth)
  free.addScaledVector(v(-.125,-.023,-.094).applyQuaternion(runner),gather)
  if(loss||victory){
   const high=bigWin?.97:k.srv_grounding==='full_jump'?.72:form.lift*.589
   const pen=sin(PI*cheer),power=cheer*high
   const drop=ease((beat-.755)/.891),relax=max(victory,loss)
   const fist=cheer*(1-.28*ease((beat-.53)/.19))
   // Lead with the elbow, turn the trunk into the pump, then exhale.
   yaw=lerp(yaw,loss?.163:quiet?-.179:-.036+.226*cheer-.182*pen,relax)
   pitch+=victory*(.224+.051*power-.051*drop)-loss*(.181-.134*drop)
   roll+=victory*(-.074*cheer+.053*pen)+loss*.055
   const salute=supportWin?victory*during(beat,.125,.551,.69,1.126):0
   wx.lerp(v(.361+.099*pen,.838+.064*power+.3*salute,-.134-.105*salute),relax)
   axis.lerp(v(.762-.292*salute,-.563+1.469*salute,-.187-.311*salute),relax).normalize()
   free.lerp(v(-.32,.822,-.09).lerp(v(-.307-.114*high-.058*pen,1.385+.435*high-.114*(cheer-fist),-.256-.132*pen),cheer),relax)
   gripBoth*=1-relax
   headTurn+=loss*(.216+.235*nod)+victory*((quiet?.334:.127)*nod-.153*cheer)
   // The weight transfer precedes a single settling step, so both shoes
   // don't ice skate inward as the player stands upright.
   if(victory){
    if(highlight){
     const pump=sin(beat*10.9)*power
     free.y+=pump*.064
     yaw-=.124*cheer
     roll-=.044*pump
     if([7,8,9].includes(d.i))wx.lerp(v(.46,1.39,-.28),power*.51)
    }
    const gather=ease((beat-.142)/.396)
    lean+=.053*during(beat,.027,.176,.393,.669)
    frontDrive+=.069*sin(PI*gather)
    backDrive+=.051*sin(PI*ease((beat-.562)/.382))
    hips+=victory*(.05+.019*power)
   }
  }
  if(any){
   const a=action
   const carryTurn=(driveStroke?0:bh&&!over&&!serve?ease((-.04-t)/.167):0)
   // Let the outside hand travel with the shoulders during the unit turn.
   // Both endpoint poses and the entire contact interval are unchanged.
   let turned
   if(carryTurn){
    const yAxis=v(0,1,0),angle=a.yaw-yaw
    turned=wx.clone().applyAxisAngle(yAxis,angle*blend)
     .lerp(a.wx.clone().applyAxisAngle(yAxis,angle*(blend-1)),blend)
   }
   wx.lerp(a.wx,upper)
   if(turned)wx.lerp(turned,carryTurn)
   // Bring the grip in front of the chest to reverse wings. Follow an
   // arc through racket-up even if the two shaft directions are opposed.
   const pass=sin(PI*upper)*(driveStroke?.18:1)
   const reverse=clamp((.47-axis.dot(a.axis))*.773)
   wx.z-=pass*(.116+.116*reverse+.206*(p.runBlend??run))*(over?.29:1)*(1-.74*carryTurn)
   wx.y-=pass*.096*(p.runBlend??run)
   shaftTurn(axis,a.axis,upper,v(0,1,-.16))
   free.lerp(a.free,upper)
   yaw=lerp(yaw,a.yaw,upper);pitch=lerp(pitch,a.pitch,blend);lean=lerp(lean,a.lean,blend)
   const legBlend=landingReturn?0:blend
   hips=lerp(hips,a.hips,blend);roll=lerp(roll,a.roll,blend);feet=lerp(feet,a.feet,legBlend)
   jump=lerp(jump,a.jump,legBlend);gripBoth=lerp(gripBoth,a.gripBoth,upper)
   gait=lerp(run,gait,blend)
   offset=lerp(offset,a.offset,blend);forward=lerp(forward,a.forward,blend)
   step=lerp(step,a.step,legBlend);kick*=legBlend
   frontDrive*=legBlend;backDrive*=legBlend;face.y*=blend;cock*=blend
  }
 }


 // When a player changes their mind about spin during the turn, blend
 // targets before inverse kinematics. Both hands stay on the same grip.
 let linked=two?upper:0
 const separated=bh&&(one||slice||volley)?blend:0
 // Evaluate each arm's cues in that stroke's own clock. When the next
 // backswing starts early, a finishing arm cannot use the next stroke's
 // time to decide whether to counterbalance or return to the throat.
 let throat=(volley?0:during(t,-.422,-.294,-.161,.0)*separated)+(oneHanded?1-blend:0)
 if(study)throat+=.57*during(t,.393,.487,.543,.606)*(1-throat)
 let anchor=during(t,-.247,-.157,.321,.534)*separated
 let cradle=!bh&&!serve&&!over&&!volley?during(t,-.108,.077,.27,.45)*blend:0
 if(drop)cradle*=1-drop.guideWeight
 if(driveStroke){
  anchor=0;cradle=0
  if(one)throat=1-ease((chain+.167)/.142)
 }
 let counter=(serve?during(t,.052,.195,.345,.49):
  bh?during(t,-.153,.035,.314,.535):during(t,-.112,.069,.269,.484))*(blend-linked)
 // The free hand can be expressed as a weighted sum of a court-space
 // target, a point relative to the shoulder and one relative to the chest.
 if(anchor){
  const dir=keys(t,[[-.235,-.299,.151,-.237],[-.152,-.313,.075,-.136],
   [-.075,-.263,-.162,.008],[-.016,-.233,-.252,.189],[.078,-.309,-.196,.344],
   [.17,-.512,-.033,.289],[.258,-.606,.049,.152],[.35,-.584,.011,.105],
   [.459,-.333,-.232,-.077],[.55,-.18,-.133,-.354]])
  if(volley){
   // A volley has a smaller turn than a slice. Extend more laterally to
   // leave the elbow outside the ribs on that open-chested finish.
   const block=during(t,-.139,-.024,.115,.237)*net.guide
   dir[0]-=.184*block;dir[2]*=1-.425*block
  }
  free.lerp(v(...dir).multiplyScalar(volley?.813:1),anchor)
 }
 free.multiplyScalar(1-cradle)
 const arc=sin(PI*upper)*(driveStroke?.21:1)*(p.runBlend??run)*(1-ease((gripBoth-.32)/.68))
 const wrap=t>.2&&!two&&gripBoth<1?sin(gripBoth*PI)*(driveStroke?.19:1):0
 const retreat=v(-.183*arc-.074*wrap,-.162*arc-(bh?.111:.084)*wrap,-.076*wrap)
 // The load on the outside foot lasts through the first part of recovery.
 // Preserve this displacement as well as the arm targets when another
 // ball comes back quickly, especially on successive low volleys.
 const shoulderSpan=.173*(.21+.79*k.width)
 const commitment=(any&&hit)?blend*(1-(swing?.waiting||0)):0
 const contact=during(time,-.129,-.018,.024,.137)*commitment
 const stretch=during(time,-.254,-.029,.054,.271)*(any&&hit?blend*(1-(swing?.miss||0)):0)
 const lunge=v()
 if(stretch>0){
  const projectedHip=hips+vertical*gait+jump
  const shoulder=v(shoulderSpan,.45,0).applyQuaternion(rotation(pitch,yaw,roll-lean*.52))
   .add(v(offset+lean*.33,projectedHip,forward))
  const toBall=at.clone().sub(shoulder)
  const distance=toBall.length()
  if(distance>.598+bed){
   lunge.copy(toBall).multiplyScalar(min(.645,distance-.598-bed)*stretch/distance)
   lunge.y=clamp(lunge.y,-.279,.192)
  }
 }
 if(targets)return {wx,axis,free,face,feet,step,kick,yaw,pitch,roll,hips,jump,offset,forward,gripBoth,handBevel,linked,anchor,cradle,counter,throat,retreat,backDrive,frontDrive,lean,gait,cock,lunge}
 const blendTargets=(old,w)=>{
  const pass=sin(PI*w),opposite=ease((.14-axis.dot(old.axis))/.916)
  wx.lerp(old.wx,w)
  // The racket travels in front of the body on a sudden change of direction.
  // Give opposite axes a visible sweep instead of an instantaneous 180° flip.
  wx.z-=.111*pass*opposite
  shaftTurn(axis,old.axis,w,v(0,.19,-1))
  free.lerp(old.free,w);face.lerp(old.face,w);lunge.lerp(old.lunge,w)
  feet=lerp(feet,old.feet,w);step=lerp(step,old.step,w);kick=lerp(kick,old.kick,w)
  yaw=lerp(yaw,old.yaw,w);pitch=lerp(pitch,old.pitch,w);roll=lerp(roll,old.roll,w)
  hips=lerp(hips,old.hips,w);jump=lerp(jump,old.jump,w)
  offset=lerp(offset,old.offset,w);forward=lerp(forward,old.forward,w)
  gripBoth=lerp(gripBoth,old.gripBoth,w);handBevel=lerp(handBevel,old.handBevel,w)
  linked=lerp(linked,old.linked,w);anchor=lerp(anchor,old.anchor,w)
  cradle=lerp(cradle,old.cradle,w);counter=lerp(counter,old.counter,w)
  throat=lerp(throat,old.throat,w);retreat.lerp(old.retreat,w)
  backDrive=lerp(backDrive,old.backDrive,w);frontDrive=lerp(frontDrive,old.frontDrive,w)
  lean=lerp(lean,old.lean,w);gait=lerp(gait,old.gait,w);cock=lerp(cock,old.cock,w)
 }
 if(p.wind?.from){
  const old=positionBody({...p,wind:{...p.wind,from:null,stroke:p.wind.from,wing:p.wind.fromWing??p.wind.wing}},state,m,true)
  blendTargets(old,ease(1-p.wind.shift))
 }
 // During fast exchanges the opponent's block can arrive before the hitter
 // has finished. Carry the previous follow-through into the next unit turn.
 if(p.wind&&p.swing&&p.wind.intro<1&&p.swing.time<.617){
  const overlap=ease(1-p.wind.intro)*ease((.617-p.swing.time)/.121)*ease(-time/.046)
  if(overlap>0)blendTargets(positionBody({...p,wind:null},state,m,true),overlap)
 }
 hips+=vertical*gait+jump
 wx.y+=gait*.036*(1-power)
 const center=v(offset+lean*.33,hips,forward)
 // The pelvis starts opening before the chest. Preserve the measured
 // service motion and exact timing of the racket through contact.
 const hipLead=driveStroke?wing*upper*(one?.141:.321)*during(chain,-.207,-.084,-.027,.147):0
 const hipRot=rotation(0,(service?.belt??yaw*form.hip)+hipLead+gait*travelYaw*.523,-lean*.282-.041*stanceSide*run*(1-blend))
 const trunkRot=rotation(pitch,yaw,roll-lean*.52)
 const torso=point=>point.applyQuaternion(trunkRot).add(center)
 center.add(lunge)
 const swingReach=strikeAxis?driveReach(d,one,two,at,returning):0
 const plant=strikeAxis?commitment*during(time,-.257,-.069,.046,.24):0
 if(plant>0){
  // Reserve the hitting lane before the forward swing. Keep the shoes
  // on their live marks, shifting weight away from a jammed delivery.
  const slot=at.clone().addScaledVector(strikeAxis,-bed)
  const joint=shoulderReach(torso(v(shoulderSpan,.45,0)),slot,1,trunkRot)
  const gap=slot.sub(joint)
  const depth=max(.15,-gap.z),width=max(.1,wing*gap.x)
  const needed=Math.sqrt(max(.01,swingReach*swingReach-gap.y*gap.y))
  const room=needed-Math.hypot(width,depth)
  // Ease into a wider plant as the shoulder approaches full extension.
  // A little wrist angle remains even when the ball is on the run.
  const space=clamp(room+.037-.047*ease((room+.155)/.18),-.117,.184)*plant
  center.x-=wing*.54*space
  center.z+=.84*space
 }
 m[B.hips].compose(center,hipRot,unit)
 m[B.torso].compose(center,trunkRot,unit)
 const head=torso(v(0,.559,-.037))
 const gaze=clamp((p.x-state.ball.x)*s*h*.161,-.66,.66)*(1-victory)
 const look=serve?-.065+.445*serveFold+.244*power:-.066-.024*load*blend
 // Keep the gaze on the contact area during the early follow-through,
 // even though the ball is already several metres down the court.
 const watch=serve?0:during(t,-.317,-.089,.082,.267)*blend
 const focusYaw=clamp(-Math.atan2(at.x,Math.max(.39,-at.z))*.704,-.968,.968)
 const focusPitch=clamp((at.y-head.y-.09)*.496,-.424,.486)
 // Look toward the ball in the hands, then up into the toss. Avoid
 // snapping back to the player who last hit the ball as the serve begins.
 const address=serve?1-ease((rollClock+1)/.392):0
 const sight=clamp(Math.atan2((p.x-state.ball.x)*s*h,max(.4,(p.z-state.ball.z)*s)),-.74,.74)
 const receiving=receive*(1-upper)
 // As the shoulders unwind the player looks down the shot line, not
 // back over the shoulder with the rotating chest.
 const recover=driveStroke?upper*during(chain,.044,.188,.343,.533):0
 const neutralYaw=lerp(yaw*.493+gaze*.85,gaze*.52,recover)
 const gazeYaw=lerp(lerp(lerp(neutralYaw,focusYaw,watch),-.899,address),sight,receiving)
 const relaxedPitch=look-headTurn*.48+pitch*.285+clamp((1-state.ball.y)*-.052,-.117,.05)
 const gazePitch=lerp(lerp(lerp(relaxedPitch,focusPitch,watch),-.233,address),clamp((state.ball.y-head.y)*.042,-.07,.143),receiving)
 m[B.head].compose(head,rotation(gazePitch,gazeYaw,roll*.453),unit)
 const limb=(i,hinge,root,joint,end,proximal,distal)=>{
  const a=joint.clone().sub(root),b=end.clone().sub(joint)
  const scaleA=a.length()/proximal,scaleB=b.length()/distal
  a.normalize();b.normalize()
  const top=new T.Quaternion().setFromUnitVectors(down,a)
  const bottom=new T.Quaternion().setFromUnitVectors(a,b).multiply(top)
  m[i].compose(root,top,v(1,scaleA,1))
  m[i+2].compose(joint,bottom,v(1,scaleB,1))
  m[hinge].compose(joint,top.slerp(bottom,.5),unit)
 }
 for(let j=0;j<2;j++){
  const sign=j===0?-1:1
  const joint=v(sign*.098,0,0).applyQuaternion(hipRot).add(center)
  const phase=footCycle(cycle+(j?0:PI),gait),up=phase.lift*gait
  const stride=pace>.01?phase.stride/(pace*sc)*min(1,speed/.96)*(run>.001?gait/run:0):0
  const shoeSpread=lerp(feet,.124,ease(gait))
  let shoeYaw=-sign*lerp(rest.toes,.235,blend)*(1-gait*.74)+yaw*.164+travelYaw*gait*.76
  if(!any||landingReturn)shoeYaw+=(p.readyAngle||0)*(baseWeight-.164*receive)
  if(drop&&!landingReturn)shoeYaw+=(drop.stance.toe-j*drop.stance.outward)*blend
  const travel=travelYaw*gait
  const ankle=v(sign*shoeSpread*cos(travel)+movingX*stride,
   .09+up*(.116+.073*gait)*lerp(rest.lift,1,blend)+(serve?0:jump)+(j?backDrive:frontDrive),
   step*sign-sign*shoeSpread*sin(travel)+movingZ*stride)
  if(victory&&!serve){
   const gather=ease((beat-(j?.562:.142))/(j?.382:.396))
   ankle.x-=sign*gather*(j?.085:.148)*(1-blend)
   ankle.z+=sign*gather*.053*(1-blend)
  }
  let toeRoll=phase.push*gait*.87
  // A loaded shot must not detach the sole from the planted court
  // location. Transition from the timed service landing before recovery.
  const hold=p.soles?(serve?1-servePlant:1)*(1-max(victory,loss)):0
  if(hold){
   const u=p.soles,b=j*5
   const place=serve?1:hold
   ankle.x=lerp(ankle.x,u[b],place)
   ankle.z=lerp(ankle.z,u[b+1],place)
   // The tracked heel height is a pivot on the ball of the foot, not
   // an extra step on top of the one already scheduled by the runner.
   const lift=serve?0:jump+(driveStroke?0:j?backDrive:frontDrive)
   ankle.y=lerp(ankle.y,.09+lift+u[b+3],hold)
   shoeYaw=lerp(shoeYaw,u[b+2],place)
   toeRoll=lerp(toeRoll,u[b+4],hold)
  }
  if(!serve&&!victory&&!loss&&split>0)ankle.y+=.019*split*(1-.66*blend)*(1-receive)
  let toeLock=0
  if(serve){
   // Place the front toe first. A pinpoint brings the rear foot next to it.
   // The platform keeps both feet spread until the leg drive.
   // Lock the plant in court coordinates, including root translation.
   // The lead foot travels with a jumping player until the landing frame.
   const r=rhythm
   const airTime=r.lift>0?r.land:0
   const progress=serveAdvance(d,time)/sc,landed=serveAdvance(d,airTime)/sc
   const planted=max(0,progress-landed)
   const transfer=ease((time-.347)/.231)
   // Allow for the scaled shoe and toe pivot on a tall player. Keep
   // the full shoe behind the baseline while the lead foot is down.
   const setback=max(0,.454-.438/sc)
   const frontPos=-.251+setback+planted
   const pivot=ease((min(time,airTime)+.137)/.308)
   const landingYaw=lerp(service.front,.023,pivot),frontYaw=lerp(service.front,.023,unwind)
   // Once down the front shoe pivots about the toe, then steps back
   // under the moving pelvis. Carry the actual displacement of the root.
   const frontX=-stance+.054*pivot+.178*(sin(frontYaw)-sin(landingYaw))
   const frontZ=frontPos-.029*pivot+.178*(cos(frontYaw)-cos(landingYaw))
   const driftX=((p.x-(swing?.originX??p.x))*s*h)/sc
   const driftZ=swing?.originZ==null?0:(p.z-swing.originZ)*s/sc+progress
   if(!j)ankle.y+=.076*sin(PI*transfer)
   const stepThru=d.i===1?.316:d.i===5?.121:0
   const out=d.i===0&&p.second
   const backZ=.212-slide*(.371-setback)+kick*(out?.027:.41+frontDrive*.5)-.067*unwind+planted*.58*(1-transfer)
    -stepThru*during(time,-.029,.258,.335,.518)
   const backX=stance-slide*(stance+.019)+kick*(out?.492:.13)
   const recovery=j?servePlant:1-transfer
   ankle.x=lerp(ankle.x,(j?backX:frontX)-driftX,recovery)
   ankle.z=lerp(ankle.z,(j?backZ:frontZ)-driftZ,recovery)
   const airPoint=frontDrive
   toeRoll+=j?.341*heelRise+.734*kick+min(.55,airPoint*3.55):.221*heelRise-.099*rock+min(.46,airPoint*3.1)
   shoeYaw=lerp(shoeYaw,j?lerp(service.back,-.248,unwind):frontYaw,recovery)
   if(!j)ankle.y+=rock*.014
   toeLock=lerp(j?heelRise*(1-kick):servePlant*(1-transfer),hold,1-servePlant)
   // The rear foot comes through for the recovery step.
   if(j)ankle.y+=.068*sin(PI*recovery)
   ankle.y-=airPoint
  }else{
   // Toe-down in the air, then let the heels settle into bent knees.
   // The outside foot unloads first on the push to the receiver's side.
   const bounce=landingBeat.up*.143+landingBeat.load*.029+landingBeat.sink*.041
   const heel=j?backDrive:frontDrive
   const pivot=driveStroke?min(.52,heel*4.48)*hold:0
   toeRoll+=bounce*(landingReturn?1:1-blend)+max(pivot,(j?max(backDrive*1.36,kick*.853):frontDrive)*.873)
   if(j){
    ankle.z+=kick*.217
    ankle.y+=kick*.194
   }
   toeLock=max(hold,bounce>0?1-blend:0)*clamp(1-3.4*kick)
   const reach=Math.hypot(lunge.x,lunge.z)
   const stretch=1-hold*(1-ease((ankle.y-.105)/.11))
   ankle.x+=lunge.x*(lunge.x*sign>0?.77:.218)*stretch
   ankle.z+=lunge.z*(lunge.z*step*sign>0?.81:.184)*stretch
   feet+=reach*.014
   shoeYaw+=sign*abs(travelZ)*.16*(1-hold)
  }
  // Roll around the toe instead of letting it dig through the surface.
  const tt=max(0,toeRoll)
  const sole=max(.089*cos(tt)+.079*sin(tt),.086*cos(tt)+.141*sin(tt),.07*cos(tt)+.186*sin(tt))
  // Add the step above the pivot, so lifting a heel cannot cancel the
  // vertical motion of a moving shoe and drag its toe along the court.
  if(hold&&driveStroke)ankle.y=max(ankle.y,sole+hold*(jump+p.soles[5*j+3]))
  ankle.y=max(ankle.y,sole)
  if(serve)ankle.y+=frontDrive
  if(toeLock>0){
   const drift=(.178*(1-cos(tt))+.07*sin(tt))*toeLock
   ankle.x-=drift*sin(shoeYaw)
   ankle.z-=drift*cos(shoeYaw)
  }
  // On a long reach, let the outside foot come up and under the hips.
  const leg=ankle.clone().sub(joint),reach=leg.length()
  if(reach>.894){
   const soft=.894+.018*Math.tanh((reach-.894)/.018)
   ankle.copy(joint).addScaledVector(leg,soft/reach)
   ankle.y=max(ankle.y,sole)
  }
  if(serve&&k.srv_grounding==='grounded'&&t<=.037){
   // Pivot on the toes through impact, then allow the first recovery step.
   ankle.y=lerp(sole,ankle.y,ease((t-.002)/.035))
  }
  const lateral=serve&&d.i===0&&p.second&&j?kick:0
  const shinDir=v(-sin(shoeYaw)*.63+travelX*.13+sign*(.04+.125*blend)+.78*lateral,0,-cos(shoeYaw)*.69-.33+.731*lateral)
  if(!serve&&soles){
   // Keep a bent knee over its own toe through the plant. Do not let a
   // reversing shoe turn the unloaded knee in across the planted shin.
   const brace=ease((sign*(ankle.x-joint.x)+.06)/.28)*(1-.65*run)
   shinDir.x+=sign*brace*max(0,.34-sign*shinDir.x)
  }
  const knee=flex(joint,ankle,shinDir,.452,.436,!!(p.soles&&!serve))
  limb(B.thigh+j,B.knee+j,joint,knee,ankle,.46,.44)
  m[B.foot+j].compose(ankle,rotation(-toeRoll,shoeYaw,0),unit)
 }
 const shoulders=[torso(v(-shoulderSpan,.45,0)),torso(v(shoulderSpan,.45,0))]
 if(driveStroke){
  const extension=upper*during(chain,-.102,.036,.117,.328)
  const lift=upper*during(chain,.019,.171,.267,.431)
  shoulders[1].add(v(.012*extension,.036*lift,-.013*extension))
  shoulders[0].add(v(-.012*extension,-.021*lift,(two?-.026:.036)*extension))
 }
 // When the frame wraps behind the left shoulder, both hand and shaft
 // have to pass outside the ribs before coming back into the ready slot.
 let around=0
 if(drop){
  around=blend*during(rollClock,.138,.221,.383,.472)
  if(around>0){
   const f=keys(rollClock,[
    [.132,.111,.762,-.333,-.84,.235,-.454],
    [.167,-.097,.655,-.326,-.549,-.697,-.368],
    [.22,-.318,.461,-.211,-.397,-.865,.266],
    [.272,-.392,.321,-.109,-.108,-.47,.866],
    [.311,-.393,.249,-.058,.026,-.293,.954],
    [.364,-.37,.215,-.112,-.391,.341,.828],
    [.406,-.291,.208,-.264,-.678,.674,.055],
    [.454,-.124,.231,-.421,-.235,.966,-.186],
    [.511,.024,.219,-.457,.215,.877,-.392]])
   wx.lerp(torso(v(...f.slice(0,3))),around)
   axis.lerp(v(...f.slice(3)).applyQuaternion(trunkRot),around).normalize()
  }
 }
 const shoulder=shoulderReach(shoulders[1],wx,1,trunkRot)
 // During the overhead reach the scapula elevates and turns forward.
 // Let the shoulder carry the last few centimetres before tilting the bed.
 if(serve||over){
  const high=during(t,-.162,-.051,.022,.14)*ease((at.y-1.93)/.352)
  const distance=shoulder.distanceTo(wx)
  const excess=distance-.604
  const shift=.5*(excess+Math.sqrt(excess*excess+.000036))
  shoulder.lerp(wx,high*Math.min(.047,shift)/Math.max(.01,distance))
 }
 if(serve&&(d.i===8||d.i===0)){
  const opening=during(t,-rhythm.release-.196,-rhythm.release-.115,-rhythm.release-.056,-rhythm.release+.069)
  shoulder.addScaledVector(v(.023,0,-.017).applyQuaternion(trunkRot),opening*(d.i===8?1:.46))
 }
 if(study)serviceReach(study,shoulder,wx)
 // Keep a folded backswing in front of the hitting shoulder, including
 // the top of a two-handed backhand takeback. The real contact is fixed.
 const across=wx.clone().sub(center).applyQuaternion(trunkRot.clone().invert())
 if(driveStroke&&!bh){
  // A deep finish has to clear the raised hitting shoulder. Guide the
  // butt of the handle outside the collar in the turning chest frame.
  const wrap=upper*during(chain,.099,.19,.329,.456)
  const room=ease((.288-abs(across.x))/.153)*ease((across.y-.345)/.158)
  const shift=max(0,across.z+.179)*wrap*room
  wx.add(v(0,0,-shift).applyQuaternion(trunkRot))
  across.z-=shift
 }
 const safe=(1-around)*ease((.205-across.x)/.261)*ease((.711-across.y)/.182)*ease((.19-across.z)/.21)*(1-contact)
 if(safe>0&&across.z>-.348){
  wx.add(v(0,0,-.348-across.z).applyQuaternion(trunkRot).multiplyScalar(safe*(1-during(t,-.161,-.057,.012,.066)*blend)))
 }
 if(!western&&!serve&&!over&&!bh&&t<-.016){
  // A skidder forces a deep knee bend. Preserve lateral room between elbow
  // and ribs when the grip drops past the lowered shoulder on the way in.
  const gap=wx.distanceTo(shoulder)
  const loose=ease((.337-gap)/.285)*during(t,-.368,-.203,-.108,-.016)
  wx.x+=loose*.174
  wx.z-=loose*.112
 }
 // Lengthen during the drop. Keep swinging on the shoulder arc through
 // contact, then let the elbow fold into the player's own finish.
 const carry=strikeAxis?commitment*during(time,-.158,-.022,one?.11:.042,one?.304:.248):0
 if(carry>0){
  const align=commitment*during(time,-.126,-.017,.017,.124)
  if(align>0){
   const line=contactShaft(at,shoulder,strikeAxis,bed,swingReach,wing)
   const adjust=new T.Quaternion().setFromUnitVectors(strikeAxis,line)
   axis.applyQuaternion(new T.Quaternion().slerp(adjust,align))
   wx.addScaledVector(strikeAxis,bed*align).addScaledVector(line,-bed*align)
  }
  const lever=wx.clone().sub(shoulder)
  const dist=lever.length()
  // Leave the exact intercept alone even at the edge of the reachable
  // volume. Ease back into the natural shoulder radius on either side.
  const arc=carry*ease(abs(time)/.009)
  wx.addScaledVector(lever,arc*(swingReach/max(.001,dist)-1))
 }
 if(one){
  // A one-hander has a longer, open finish. Brake the arm progressively
  // before bringing the hand back to the throat. Without this the IK
  // reaches its stop and takes up the whole bend on the first short key.
  const fan=upper*during(chain,.081,.178,.347,.521)
  if(fan>0){
   const lever=wx.clone().sub(shoulder),length=lever.length()
   const radius=.608-.197*ease((chain-.27)/.197)
   wx.addScaledVector(lever,fan*(radius/max(.001,length)-1))
  }
 }else if(strikeAxis){
  // Let the hand continue around the far shoulder. Pulling the handle
  // directly into the near shoulder pinches the forearm into the biceps.
  const wrap=upper*during(time,.06,.165,.33,.493)
  if(wrap>0){
   if(!western){
    const wind=upper*during(chain,.115,.253,.326,.47)
    wx.x-=wing*(two?.108:.079)*wind
    wx.y-=(two?.029:k.fh_finish==='wiper'?.081:.03)*wind
   }
   const lever=wx.clone().sub(shoulder)
   const length=lever.length()
   const room=(two?.387:.419)-length
   wx.addScaledVector(lever,.5*(room+Math.hypot(room,.024))*wrap/max(.001,length))
  }
 }
 // Retain the clearance displacement as the contact solver engages.
 // At impact it has faded to zero, keeping the target exact.
 if(contact>0){
  const centreGoal=wx.clone().addScaledVector(axis,bed)
  // At contact the centre of the strings has to coincide with the physics
  // ball. Choose the closest feasible racquet angle on the cone about the arm.
  const direct=centreGoal.clone().sub(shoulder),length=max(.001,direct.length())
  direct.divideScalar(length)
  const cosMin=clamp((length*length+bed*bed-.612*.612)/(2*length*bed),-1,1)
  const cosWant=axis.dot(direct)
  if(cosWant<cosMin){
   const across=axis.clone().addScaledVector(direct,-cosWant).normalize()
   const allowed=direct.clone().multiplyScalar(cosMin).addScaledVector(across,Math.sqrt(max(0,1-cosMin*cosMin)))
   axis.lerp(allowed,contact).normalize()
  }
  wx.copy(centreGoal).addScaledVector(axis,-bed)
 }
 // A keyed open palm handles the toss. For a drive the second hand is
 // constrained just above the bottom hand, and turns with it.
 limit(wx,shoulder,.635+.042*contact*during(time,-.03,-.005,.004,.023))
 const q=study?serviceFace(study,axis,p.serveKind,racketPose(axis,stroke,rollClock,wing,0,face,p.serveKind,western)):
  racketPose(axis,stroke,rollClock,wing,upper,face,p.serveKind,western)
 // The ball can be below string-centre height during an unsuccessful
 // reach. Bring the grip and both IK targets up together. Round the last
 // 25 mm of travel so the racket does not stick on the surface.
 const centerY=wx.y*sc+gear.center*axis.y
 if(centerY<.22){
  const x=2*(q.x*q.y+q.z*q.w),y=1-2*(q.x*q.x+q.z*q.z),z=2*(q.y*q.z-q.x*q.w)
  const gap=wx.y*sc+gear.center*y-rimBelowCenter(gear,x,y,z)
  const soft=.025
  const lift=gap<=-soft?-gap:gap<soft?(soft-gap)**2/(4*soft):0
  wx.y+=lift/sc
 }
 const handle=q.clone().multiply(gripTurn(handBevel))
 const eqScale=v(1/sc,1/sc,1/sc)
 m[B.stick].compose(wx,q,eqScale)
 const support=wx.clone().addScaledVector(axis,(lerp(.108,.075,linked)+.071*throat)/sc)
 if(anchor)free.addScaledVector(shoulders[0],anchor)
 if(cradle)free.addScaledVector(torso(v(-.072,.279+.04*form.lift,-.356)),cradle)
 free.lerp(support,clamp(gripBoth)).add(retreat)
 // A single lens cannot see past the guide forearm as two eyes can.
 // In the head camera only, bring the empty hand down and in during
 // the load. Solve its elbow below, with the same anatomical lengths.
 if(firstPerson&&any&&!serve&&!over&&gripBoth<.71){
  const open=1-ease((gripBoth-.025)/.64)
  const clear=blend*open*during(time,-.52,-.31,-.061,.121)
  const across=free.x+.075
  free.x-=.5*(across+Math.hypot(across,.035))*clear
  free.y-=.08*clear
 }
 // The empty hand passes under and ahead of the shoulder when it
 // comes back across during a cut. Near the shoulder the two-bone
 // solution has no stable elbow plane. Round that path before solving.
 if(any&&!serve&&!over&&gripBoth<.94){
  const room=free.distanceTo(shoulders[0])
  const weight=ease((.405-room)/.29)*ease((.94-gripBoth)/.49)
  free.y-=.151*weight
  free.z-=.094*weight
 }
 shoulderReach(shoulders[0],free,-1,trunkRot)
 // Keep the second hand on the bevel even on a running backhand.
 // Slide the off-side shoulder into a wide reach before allowing the
 // hands to separate on recovery.
 const slack=free.distanceTo(shoulders[0])
 if(slack>.611&&linked>0)shoulders[0].lerp(free,Math.min(.127,slack-.611)*linked/slack)
 limit(free,shoulders[0],.657)
 for(let j=0;j<2;j++){
  const sign=j===0?-1:1,a=shoulders[j],w=j?wx:free
  const reach=w.clone().sub(a).normalize()
  const armPlane=elbowPole(reach,sign,yaw,j?cock:0,j?0:counter,linked)
  const overhead=study&&j&&serviceArm(study,armPlane,reach)
  if(driveStroke&&j){
   // Present the hitting elbow to the net as the hand comes across.
   // Its arc leads the forearm on a one-hander and folds over a drive.
   const forward=one?during(chain,-.379,-.258,.138,.348):during(chain,.008,.137,.304,.465)
   // Use a signed roll around the humerus. The shortest route to a fixed
   // world pole changes sign as a straight arm crosses the line to the net.
   const curl=one?-.39:two?-.347:-1.211
   armPlane.applyAxisAngle(reach,curl*upper*forward)
  }
  if(j&&drop){
   const sample=drop.elbow.clone().sub(a)
   sample.addScaledVector(reach,-sample.dot(reach))
   const pull=ease(sample.length()/.15)*drop.weight*blend*.56*(1-ease((rollClock-.045)/.083))
   if(pull>.001)armPlane.lerp(sample.normalize(),pull).normalize()
   // Lead with the elbow on the way up instead of folding it back
   // behind the handle when the two arm segments overlap in the view.
   const lead=during(rollClock,-.105,-.023,.019,.104)*blend
   if(lead>.001)armPlane.lerp(v(.145,-.96,-.322),lead).normalize()
   const finish=during(rollClock,.083,.167,.342,.472)*blend
   if(finish>0){
    const side=v(...keys(rollClock,[[.08,.923,-.13,-.08],[.155,.647,.194,-.68],
     [.24,.168,.195,-.91],[.31,.062,-.133,-.971],[.395,.637,-.362,-.58],[.47,.88,-.43,.163]]))
    armPlane.lerp(side.applyQuaternion(trunkRot),finish).normalize()
   }
  }
  const bent=flex(a,w,armPlane,.321,.294)
  const elbow=clearArm(bent,a,reach,armPlane,sign,center,trunkRot)
  if(overhead)elbow.lerp(bent,overhead)
  // During an approach or release the hand stays open until it can
  // actually close around the handle or throat.
  const open=j===0&&(gripBoth<.71||free.distanceTo(support)>.05)&&cheer<.13
  // Upper hand closes on the opposite face for a two-hander. A slicing
  // backhand carries the throat until the guide hand releases.
  const holding=j?handle:q.clone().multiply(gripTurn(7))
  if(!j&&gripBoth<1)holding.slerp(rotation(serve?.027:-.523,serve?-.021:.17,.459),1-gripBoth)
  const wrist=wristOf(w,holding,elbow,j,j?1:gripBoth)
  limb(B.bicep+j,B.elbow+j,a,elbow,wrist,.31,.273)
  m[B.palm+j].compose(w,holding,open?hidden:unit)
  if(!j){
   const advance=w.clone().sub(elbow).normalize()
   let palm=new T.Quaternion().setFromUnitVectors(v(-.687,.13,-.74).normalize(),advance)
    .multiply(orient(v(-.687,.13,-.74),v(.47,.88,.02)))
   if(driveStroke){
    // The fingers follow the forearm with a soft curl and the heel of
    // the palm facing the court, rather than turning up as the arm opens.
    const spread=one?ease((chain+.184)/.173):ease((chain+.314)/.183)
    const normal=one?v(.57,-.676,.322):v(.81,-.61,-.27).applyAxisAngle(v(0,1,0),yaw*.61)
    const q=orient(advance,normal)
    const amount=upper*spread*ease(normal.clone().cross(advance).length()/.475)
    palm.slerp(q,amount)
   }
   if(!serve&&!victory&&!loss){
    const pump=ease(((p.runBlend??run)-.26)/.59)*(1-upper)*(1-ease(p.cradle||0))
    if(pump>0)palm.slerp(orient(advance,v(-1,.08,.154).applyAxisAngle(v(0,1,0),yaw)),pump)
   }
   if(drop){
    const raised=during(rollClock,-.163,-.053,.038,.107)*blend
    palm.slerp(orient(v(.179,.986,-.153),v(-.26,-.138,-.969)),raised)
    const reach=during(rollClock,-.75,-.568,-.195,-.091)*blend
    const gesture=orient(v(.967,.085,-.291).applyAxisAngle(v(0,1,0),.135),v(.08,.621,-.8))
    palm.slerp(gesture,reach)
   }
   if(serve){
    const angle=ease((time+rhythm.release+.147)/.33)
    const extended=v(-.14,.036,-.98).lerp(v(-.143,.99,-.064),angle).normalize()
    const tossQ=orient(extended,v(.26,.89,.39))
    palm=tossQ.slerp(palm,ease((time+.267)/.183))
   }
   m[B.open].compose(w,palm,open?unit:hidden)
  }
 }
 const held=free.clone().add(v(0,.052,-.015))
 const frame={s,h,sc,handBevel,relax:!serve&&!victory&&!loss?max(ease(((p.runBlend??run)-.26)/.59)*(1-upper),driveStroke?upper*(one?.56:.59+.31*ease((chain+.126)/.18)):0):0,glow:0,happy:!!(bigWin&&cheer>.59||!quiet&&cheer>.76),tip:v(0,TIP,0).applyMatrix4(m[B.stick]),
  center:v(0,gear.center,0).applyMatrix4(m[B.stick]),held}
 // Source-fit comparison is injected only by the offline measurement tool.
 if(serve&&p.reviewCapture)return p.reviewCapture(m,p,Math.max(-rhythm.windup,t),sc,serveAdvance(d,t),limb,gear,frame,rollClock)
 return frame
}
