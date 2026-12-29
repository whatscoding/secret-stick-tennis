import {restoreBank,arm,lineUp,awardContact,advanceWinner,walkTime} from './finishers.js'
import {airDrive,findIntercept,retimeIntercept} from './intercept.js'
import {cpuIndex,cpuStyle,guided} from './rally.js'
import {releaseWindow,LATE_RELEASE,LATE_HIT,SERVE_MARK} from './timing.js'
import {returnStation,serviceOffset} from './receiving.js'
import {advanceSplit,startSplit,splitDelay,beforePush,settleTime} from './split.js'
import {stepFeet} from './footing.js'
import {gradeShot} from './coach.js'
import {attemptResult} from './target-test.js'
import {lessons,setFeed,positionFeed,assessLesson,mixedOrder,readSet,readOrder} from './lessons.js'
import {realServe,realReply,landingIntent,chooseServe,chooseReply} from './realplay.js'
import {captureShot,reviewPoint,rememberFeed,loadFeed} from './review.js'
import {roster} from './roster.js'
import {noteStroke,readPoint} from './moments.js'
import {patterns,closeNet} from './tactics.js'
import {spacing} from './strokes.js'
import {openEleven,playFeed} from './elevens.js'
import {teams,prepareTurn} from './rotation.js'
import {backhandTakes,rhythmOf,serveBall,driveLead,cadence,serveAdvance,secondServe} from './movement.js'
import {W,DOUBLES,SERVICE,BASE,BALL,clamp,ease,lerp,smooth,randSeed,sample,legal,clears,addScore,scoreboard,serverIndex} from './physics.js'

const empty={x:0,z:0}
export const STEP=1/120
export const defaults={mode:'solo',format:'breaker',stage:0,players:[6,1,3,8],auto:true,alt:true,guided:true,cpu:1,drill:null}
const strokes=new Set(['top','flat','slice','lob','drop'])
const makeStats=()=>({won:0,winners:0,aces:0,faults:0,perfect:0,hits:0,serves:0,fastest:0,volleys:0,forced:0,unforced:0,doubleFaults:0,firstIn:0,firstServes:0,secondIn:0,lets:0})

// Both ends use identical movement rules. Reach is anatomical. The
// coverage attribute governs sustained speed and acceleration sets the start.
export const speedOf=p=>4.79+(p.d.a.defensive_coverage-78)*.043
const rateOf=p=>speedOf(p)*(.81+.19*p.stamina)
function targetVelocity(dx,dz,speed,approach,eta){
 const dist=Math.hypot(dx,dz)
 if(dist<=.012)return [0,0]
 const stride=approach?Math.min(speed,Math.max(speed*.4,dist/Math.max(.055,eta*.71-.168))):speed
 const rate=Math.min(stride,dist*(approach?14.2:9.7))
 return [dx/dist*rate,dz/dist*rate]
}
// Limit acceleration in the direction of the velocity change. Plant
// before a reversal and spread the deceleration over the last step.
function accelerate(p,dx,dz,manual,dt){
 const braking=p.vx*dx+p.vz*dz<0
 const hardBrake=braking&&Math.hypot(p.vx,p.vz)>3.29
 const rest=dx===0&&dz===0
 const acc=(braking?31:rest?27.8:manual?25.4:21.7)+(p.d.a.footwork_acceleration-78)*.144
 const a=(braking||rest?22.1:16.8)+(p.d.a.footwork_acceleration-78)*.18
 const u=dx-p.vx,w=dz-p.vz
 const ratio=Math.min(1-Math.exp(-acc*dt),a*dt/Math.max(.00001,Math.hypot(u,w)))
 p.vx+=u*ratio;p.vz+=w*ratio
 return hardBrake
}
const reachOf=p=>1.365*p.d.k.height
// Signed overflow in metres, shared by the actual hit gate and the motion
// planner. An overhead leaves less room for horizontal extension.
function reachError(dx,dz,y,h){
 return Math.max(-.175-dz,Math.hypot(dx,dz)-1.55*h,
  Math.hypot(dx,(dz-.29)*1.21)-1.365*h-.05,
  y>1.82*h?Math.hypot(dx,dz,y-1.49*h)-1.33*h:-Infinity)
}
// Predict the first reachable frame of a stretched return. Starting a
// lunge for that frame avoids jerking the hips to a receding ball as it
// passes the shoulder. A missed ball can't pull the wrist behind the back.
function strikePreview(p,f,eta){
 const q=p.plan,s=p.side,h=p.d.k.height
 const x=p.x+p.vx*Math.max(0,eta)*.92,z=p.z+p.vz*Math.max(0,eta)*.92
 let hit={x:q.bx,y:q.by,z:q.bz},delay=0
 let overflow=reachError(q.bx-x,(z-q.bz)*s,q.by,h)
 const bot=p.human<0
 const tooSoon=(t,dx)=>{
  const reaction=bot?q.react:.114
  return q.t+t<reaction+(q.t+t<f.length?.093:.153)+Math.max(0,Math.abs(dx)-.83)*.086-.00001
 }
 if(eta<.314&&(overflow>0||tooSoon(0,q.bx-x))){
  const until=Math.min(f.second-q.t,p.human<0?.069:LATE_HIT)
  const b={}
  for(let t=STEP;t<=until;t+=STEP){
   sample(f,q.t+t,b)
   const next=reachError(b.x-x-p.vx*t,(z+p.vz*t-b.z)*s,b.y,h)
   if(next<overflow||tooSoon(delay,hit.x-x-p.vx*delay)){
    // Resolve the reach crossing *between* simulation ticks. A full
    // tick is over 20 cm on a fast pass, enough to snap a volley.
    const ready=!tooSoon(t,b.x-x-p.vx*t)
    if(ready&&next<=0&&overflow>0&&!tooSoon(delay,hit.x-x-p.vx*delay)){
     delay=lerp(delay,t,clamp(overflow/(overflow-next)))
     break
    }
    hit={...b};overflow=next;delay=t
    if(overflow<=0&&ready)break
   }else if(next>overflow+.04)break
  }
 }
 const close=1-ease((eta-.048)/.266)
 if(delay){
  const w=ease((.314-eta)/.179)
  delay*=w
  sample(f,q.t+delay,hit)
 }
 const ox=lerp(q.x,x+p.vx*delay,close),oz=lerp(q.z,z+p.vz*delay,close)
 const error=reachError(hit.x-ox,(oz-hit.z)*s,hit.y,h)
 // A near miss is still an attempt. Move the target back into the reach
 // envelope continuously instead of switching to idle on a binary test.
 const range=Math.max(0,error)
 if(range>0){
  const u=range/(range+.63)
  hit.x=lerp(hit.x,ox+q.dir*(q.high?.25:.825),u)
  hit.z=lerp(hit.z,oz-s*.38,u)
  hit.y=lerp(hit.y,clamp(hit.y,.43,q.high?2.45:1.58),u)
 }
 return {hit,originX:ox,originZ:oz,delay,miss:ease(range/.63)}
}
function brushAngle(g){
 if(!g?.swing)return 0
 return g.type==='slice'||g.type==='drop'?-.4-.6*g.brush:g.type==='top'||g.type==='lob'?.36+.64*g.brush:0
}
export const cueSplit=(p,eta)=>{
 // Leave the ground just before the other player strikes, landing in
 // time for the first directional step. The bounce height is personal.
 const wait=splitDelay(p.d)
 if(eta<=.24-wait&&eta>=0)startSplit(p,wait+eta)
}
export class Match{
 constructor(options={},emit=()=>{}){
  this.opts={...defaults,...options}
  this.opts.cpu=cpuIndex(this.opts.cpu)
  this.opts.guided=this.opts.guided!==false
  // Discard retired options from older saved cups and rematches.
  for(const k of ['difficulty','special','sim'])delete this.opts[k]
  this.lesson=this.opts.drill==='tactics'?lessons[this.opts.lesson]||lessons[0]:null
  if(this.lesson)Object.assign(this.opts,{mode:this.lesson.doubles?'duo':'solo',moments:false})
  this.feeding=!!this.opts.drill&&!this.lesson
  this.reviews=[];this.log=[];this.review=null
  this.emit=emit
  this.rand=randSeed(this.opts.seed??(Math.random()*0xffffffff))
  this.readSet=this.lesson&&this.opts.exam==='read'?readSet(this.lesson):null
  this.exam=this.readSet?readOrder(this.rand,this.readSet.indices):this.lesson&&this.opts.exam?mixedOrder(this.rand,this.lesson.doubles):null
  this.drill=this.opts.drill
  this.groundOnly=this.opts.format==='eleven'&&!this.drill&&!this.opts.cup
  this.teamSingles=this.opts.format==='team'&&!this.drill&&!this.opts.cup
  if(this.teamSingles){
   this.squads=teams(this.opts.players,this.opts.reserves)
   this.opts.players=[this.squads[0][0],this.squads[1][0],this.squads[0][1],this.squads[1][1]]
   if(this.opts.mode!=='versus')this.opts.mode='solo'
  }
  this.mode=this.opts.mode
  this.doubles=this.mode==='coop'||this.mode==='duo'
  this.netWidth=this.doubles?DOUBLES:W
  this.score={pts:[0,0],games:[0,0],total:0,tb:false}
  this.stats=[makeStats(),makeStats()]
  this.clock=0;this.best=0;this.winner=0;this.gap=0
  this.momentKeys=new Set()
  this.banks=new Map()
  this.practice={streak:0,best:0,attempts:0,targets:0}
  this.aiOnly=!!this.opts.aiOnly
  this.actors=this.opts.players.slice(0,this.doubles?4:2).map((id,slot)=>{
   const side=slot%2?-1:1
   const human=this.aiOnly?-1:Array.isArray(this.opts.humans)?(this.opts.humans.includes(slot)?slot:-1):slot===0?0:(slot===1&&this.mode==='versus'||slot===2&&this.mode==='coop')?1:-1
   return {slot,side,team:slot%2,human,d:roster[id],x:0,z:0,vx:0,vz:0,foot:slot,stamina:1}
  })
  this.ball={x:0,y:0,z:0}
  this.reset(false)
 }
 event(name,details={}){this.emit({name,...details})}
 get display(){return scoreboard(this.score,this.opts.format)}
 get me(){return this.actors[0]}
 get now(){return this.phase==='live'||this.phase==='toss'}
 get serving(){return this.actors[this.server]}
 get active(){return this.actors[this.receiver]}
 get indicator(){
  if(this.phase==='toss')return this.duration-this.timer
  if(this.phase==='live')return this.active?.plan?this.active.plan.t-this.flight.time:0
  return 0
 }
 get serveStep(){return this.timer/(this.duration||1)}
 reset(second=false){
  if(this.retry){
   loadFeed(this,this.retry);this.rand=randSeed(this.retry.seed)
   this.event('reset',{second:this.second});return
  }
  this.plays=[];this.moment=null
  if(this.exam)this.lesson=lessons[this.exam[Math.min(this.practice.attempts,this.exam.length-1)]]
  if(!second)this.log=[]
  this.phase='serve';this.timer=0;this.flight=null;this.reason='';this.point=0;this.info='';this.rally=0;this.last=null
  this.lastBySide={};this.second=second;this.impact=null;this.dead=null
  if(this.teamSingles)prepareTurn(this)
  const {pts}=this.score
  this.lane=(pts[0]+pts[1])%2?-1:1
  this.server=this.drill?0:serverIndex(this.score,this.opts.format,this.actors.length)
  if(this.drill)this.lane=this.practice.attempts%2?-1:1
  this.receiver=(1-this.server%2)+(this.doubles&&this.lane===-1?2:0)
  const station=returnStation(this.active.d,this.serving.d,this.doubles,this.lane,second)
  for(const p of this.actors){
   restoreBank(this,p)
   const serv=p.slot===this.server,rec=p.slot===this.receiver
   const back=serv||rec
   p.x=p.side*(rec?station.x:this.lane*(serv?serviceOffset(this.doubles):-(p.side===this.serving.side?2.45:2.08)))
   p.z=p.side*(serv?BASE+.46:rec?station.z:p.side===this.serving.side?3.25:SERVICE-.22)
   p.receive=rec?1:0;p.readyAngle=rec?station.yaw:0
   Object.assign(p,{vx:0,vz:0,footing:null,soles:null,strideX:0,strideZ:0,runBlend:0,turnBlend:0,readyWing:0,cradle:0,charge:null,swing:null,plan:null,reserve:null,react:0,split:0,absorb:0,movingSplit:false,checkStep:false,back,sign:p.x>0?1:-1,net:!back,homeX:p.x,homeZ:p.z,ai:null,wind:null,emotion:0,fall:0,cool:0,stepCD:0,recover:0,wantNet:null,manual:0,stickLock:0,lockX:0,lockZ:0,steerX:0,steerZ:0})
   p.stamina=1;p.second=second;p.tossKind=null;p.ad=this.lane===-1;p.serveKind=second?secondServe(p.d):'flat'
  }
  const p=this.serving
  this.duration=rhythmOf(p.d,p.second).windup
  this.readyDelay=second?.49:[1.045,.882,.95,.798,.978,1.04,1.086,.896,1.123,1.027,.814,.965][p.d.i]
  this.tossType='flat';this.serveTiming=0;this.serveBoost=false;this.servePower=null;this.firstDrag=0
  this.serveAim=0;this.serveDepth=0;this.serveTarget=this.serviceSpot()
  this.serveIdle()
  this.target=null
  if(this.drill==='serve')this.target={x:-this.lane*(this.rand()<.5?.63:3.46),z:-5.43,r:1.08}
  if(this.drill==='target')this.chooseTarget()
  if(this.lesson)setFeed(this)
  if(this.groundOnly)openEleven(this)
  this.event('reset',{second})
 }
 chooseTarget(){this.target={x:(this.rand()<.5?1:-1)*(2.31+this.rand()*.91),z:-(7.4+this.rand()*3.1),r:1.7}}
 serveIdle(){
  serveBall(this.serving,-this.duration,this.ball)
 }
 serviceSpot(x=this.serveAim,depth=this.serveDepth){
  const dx=-this.serving.side*this.lane
  return {x:dx*2.08+x*1.69,z:-this.serving.side*(5.36+.6*depth)}
 }
 toss(input){
  const p=this.serving
  this.phase='toss';this.timer=0;this.event('toss',{p})
  this.servePower=input.gesture?.power??null
  this.tossType=strokes.has(input.press)?input.press:'flat'
  if(p.human===-1)chooseServe(this,p)
  else {this.serveAim=input.aim?.x??(input.x||0);this.serveDepth=-(input.aim?.z??(input.z||0))*p.side}
  p.serveKind=this.second?secondServe(p.d):'flat'
  if(!this.second||p.human!==-1){
   if(this.tossType==='top')p.serveKind='kick'
   if(this.tossType==='slice')p.serveKind='slice'
  }
  p.tossKind=p.serveKind
  this.serveTarget=this.serviceSpot()
 }
 serve(dt,inputs){
  const p=this.serving,i=inputs[p.human]||empty,s=p.side,h=p.d.hand,k=p.d.k
  if(this.phase==='serve'){
   this.serveIdle()
   if(i.position&&p.human>=0)p.wantNet=!p.wantNet
   if(p.human===-1?this.timer>=this.readyDelay:strokes.has(i.press))this.toss(i)
   return
  }
  let t=this.serveStep
  if(p.human!==-1){
   if(i.position)p.wantNet=!p.wantNet
   if(i.aim){
    this.serveAim=i.aim.x;this.serveDepth=-i.aim.z*s
   }else if(i.stick||i.x||i.z){
    this.serveAim=smooth(this.serveAim,i.x||0,38,dt)
    this.serveDepth=smooth(this.serveDepth,-(i.z||0)*s,38,dt)
   }
   if(i.press)this.firstDrag=this.servePower??0
   if(i.gesture?.power!=null)this.servePower=Math.max(this.firstDrag,i.gesture.power)
   if(i.gesture&&i.gesture.swing){
    this.tossType=i.gesture.type
    p.serveKind=this.tossType==='slice'?'slice':this.tossType==='top'?'kick':this.second?secondServe(p.d):'flat'
   }
   this.serveTarget=this.serviceSpot()
   if((i.press||i.release)&&t>=SERVE_MARK&&t<=1.01 && !this.serveBoost){
    this.serveBoost=true;this.event('power',{p})
   }
  }
  // The ball is ballistic after leaving the non-racket hand. A player
  // can still change the spin without moving the toss in mid-air.
  if(this.duration-this.timer>=rhythmOf(p.d,p.second).release)p.tossKind=p.serveKind
  for(const q of this.actors)if(q.side!==p.side)cueSplit(q,this.duration-this.timer)
  serveBall(p,this.timer-this.duration,this.ball)
  if(t>=1)realServe(this,p)
 }
 // Look for a physically reachable interception. Prefer a waist-height strike
 // near the current depth and leave space for the racket on the chosen wing.
 planFor(p,f){
  const d=p.d,s=p.side,bot=p.human===-1,hand=d.hand*s
  const reaction=.209+(bot?this.rand()*.083:0)-(d.a.return_consistency-75)*.002
  // Turning to chase a lob takes longer than stepping into a volley.
  const pivot=f.shot==='lob'&&Math.abs(p.z)<7&&Math.abs(f.z1)>Math.abs(p.z)+2
  const turnTime=pivot?.142:0
  // A split step prepares a push. The receiver still needs to read the
  // serve. Allow the wider spread in reaction times on a disguised first
  // ball, particularly when the player is less consistent on return.
  const read=f.serve?(f.contact?.second?.012:.056):.035
  const react=bot?Math.max(.15,reaction+read+cpuStyle(this,p).read)+turnTime:this.opts.auto?Math.max(guided(this,p)?.14:.173,splitDelay(d)+settleTime)+turnTime:0
  const speed=rateOf(p)
  // Attacking intent builds through midcourt. One step across an imaginary
  // line must not change the entire read of the same ball.
  const pressure=ease((9.72-Math.abs(p.z))/2.36)
  const close=patterns[d.i].poach
  const attack=this.doubles&&pressure>0&&!f.serve
  const canReach=reachOf(p)
  const favorFH=this.rand()<d.k.run_bh
  const positions={}
  for(const type of ['smash','volley','forehand','backhand','slice'])positions[type]=spacing(d,type==='backhand'?-1:1,type,f.serve)
  let best=null,score=1e5
  for(let t=Math.max(f.cross+.024,f.serve||this.groundOnly?f.length+.085:0);t<f.second-.02;t+=.014){
   const at=Math.ceil(t/STEP-1e-7)*STEP
   const b=sample(f,at)
   if(b.z*s<.19||b.z*s>15.6||b.y<.225||b.y>(this.groundOnly?1.76:2.57)*d.k.height||Math.abs(b.x)>this.netWidth+2.68)continue
   // A player can be moving in from any depth. Let a reachable ball
   // in front compete with the bounce, even behind the service line.
   const air=at<f.length
   const advancing=clamp(-p.vz*s/2.48)
   const airborneRoom=(p.net?1:advancing)
   const inside=clamp((Math.abs(f.z1)-Math.abs(p.z)+.52)/1.91)
   const pressAir=Math.max(airborneRoom,inside)
   if(air&&!pressure&&b.y<1.9&&pressAir<.01&&Math.abs(p.z-b.z)>1.33)continue
   // A reaction volley is played on the available side. Only run
   // around a backhand if there is room to brake and set the feet.
   const room=clamp((at-react-.225)*speed*.69)
   const running=p.vx*clamp(at,.012,.15)*(1-room)
   const offset=(b.x-p.x-running)*hand
   const wing=offset>-(favorFH&&at>f.length?.86*room:.02)?1:-1
   const dir=wing*hand,high=b.y>1.82*d.k.height
   const pos=high?positions.smash:at<f.length?positions.volley:wing>0?positions.forehand:
    f.serve&&d.k.bh_slice_ratio>.5?positions.slice:positions.backhand
   let x=b.x-dir*pos.across
   let z=clamp(b.z*s+pos.depth,.84,15.2)*s
   const dist=Math.hypot(x-p.x,z-p.z),turn=(x-p.x)*p.vx+(z-p.z)*p.vz
   const start=.15-clamp(turn/Math.max(1,dist),-4,4)*.021
   const span=clamp(at-react-start,0,3)*speed*(z*s-p.z*s>.88?.736:1)
   const deficit=Math.max(0,dist-span-(canReach-1))
   let diff=deficit*4+Math.abs(b.z*s+pos.depth-p.z*s)*.236+Math.abs(b.y-pos.y)*1.4+Math.max(0,at-f.length-.38)
   if(!air)diff+=1.5*pressure
   // Lance steps inside behind a rising bounce. The reach, split and
   // plant constraints stay identical for a hurried or stretched ball.
   if(d.i===11&&!this.drill&&!air&&b.y>.61&&deficit<.16&&f.shot!=='lob'&&(bot||this.opts.auto)){
    const rise=clamp((.48-(at-f.length))/.26)
    diff-=(this.doubles?.18:.56)*rise*clamp((b.y-.61)/.23)*clamp(1-deficit/.16)
   }
   {
    if(air)diff+=1.22*(b.y<.68?1:1-pressure)
    if(air&&b.y<1.9)diff+=(1-pressure)*(1.07-pressAir*3.32)
    if(pivot&&high&&at<f.length)diff+=.73*deficit+Math.max(0,b.y-2.3)*1.7
    if(b.z*s>p.z*s+.5&&at<f.length&&b.y<1.765)diff+=1.82
    if(pressure<1&&!f.serve&&f.mph<61&&b.y>.67&&at>f.length){
     if(bot)diff-=(1-pressure)*clamp((12.42-b.z*s)*.316,0,1.48)
     else if(this.opts.auto&&Math.abs(f.z1)<8.28){
      // Meet a genuinely short ball on the rise. Waiting behind the
      // baseline gives the opponent time to close the open space.
      diff+=(1-pressure)*clamp((b.z*s-8.18)*.512,0,1.92)
     }
    }
    if(air)diff+=pressure*Math.max(0,Math.abs(b.z)-Math.abs(p.z))*.76
    if(at>=f.length&&b.y>1.51)diff+=(b.y-1.51)*1.26
    diff+=Math.max(0,Math.abs(b.z)-13.72)*.355
   }
   if(high&&at>=f.length)diff+=1.15
   if(f.shot==='lob'&&air)diff+=(1-pressure)*.98
   if(at<f.length&&at>f.length-.15&&!high)diff+=1.25
   if(attack&&at<f.length){
    const middle=1-clamp(Math.abs(b.x)/2.77)
    diff-=pressure*close*(.276+middle*.405)
    if(p.net&&b.x*p.sign<-.81)diff+=pressure*(1-close)*.817
   }
   if(diff<score){
    best={t:at,x,z,wide:Math.abs(b.x)>2.438||dist>3.188,highSlice:b.y>1.022,bx:b.x,by:b.y,bz:b.z,wing,dir,high,volley:at<f.length,deficit,dist,react,score:diff+dist*.1}
    score=diff
   }
  }
  return best
 }
 decide(p,f){
  chooseReply(this,p,f)
 }
 // A human can advance to cut off the ball or retreat to play it on
 // the rise. Re-evaluate the intercept against the same flight, using
 // the actual feet. Never snap the runner to a predicted contact point.
 trackBall(p,f,assist){
  const plan=p.plan,s=p.side,d=p.d,eta=plan.t-f.time
  if(eta<.102||f.time<(plan.readAt||0))return
  plan.readAt=f.time+.040
  const oldDepth=(p.z-plan.z)*s
  // With assistance, allow a deliberate early approach, then leave the
  // final plant to the runner. A sideways aim alone cannot trigger one.
  const moveIn=assist&&oldDepth<-.59&&p.steerZ*s<-.33&&!p.charge&&!plan.volley&&eta>.3
  const moveBack=assist&&oldDepth>.54&&p.steerZ*s>.33&&!p.charge&&eta>.31
  if(assist&&!moveIn&&!moveBack&&(f.serve||oldDepth>-.85||p.z*s>8.96||plan.volley||p.steerZ*s>-.36||p.charge))return
  const until=assist&&!moveBack?Math.min(moveIn?f.second-.04:f.length,plan.t-.07):f.second-.013
  let best=null,bestScore=Infinity
  const b={},fwd=-p.vz*s,poseX=p.x,poseZ=p.z*s
  const from=Math.max(f.time+.075,f.cross+.01,f.serve||this.groundOnly?f.length+.033:0)
  // Sample at the physics tick so a predicted return meets the strings.
  for(let k=Math.ceil(from/STEP);k*STEP<until;k+=2){
   const at=k*STEP,lead=at-f.time
   sample(f,at,b)
   if(b.z*s>15.63)break
   if(moveBack&&at<plan.t+.05)continue
   if(b.z*s<.18||b.y<.198||b.y>(this.groundOnly?1.76:2.54)*d.k.height||Math.abs(b.x)>this.netWidth+2.58)continue
   const horizon=Math.min(lead*.82,.155)
   const x=poseX+p.vx*horizon,z=poseZ-fwd*horizon
   const volley=at<f.length,high=b.y>1.82*d.k.height
   if(moveIn&&volley&&b.y<.37&&!high)continue
   const dx=b.x-x,wing=(dx*s*d.hand<0)?-1:1,dir=wing*s*d.hand
   const kind=high?'smash':volley?'volley':wing===1?'forehand':'backhand'
   const pos=spacing(d,wing,kind,f.serve)
   const dz=z-b.z*s,side=Math.abs(dx)-pos.across
   const distance=Math.hypot(side*.69,dz-pos.depth)
   const miss=Math.max(0,distance-speedOf(p)*Math.max(0,lead-horizon-.055)-.43)
   const score=distance+miss*1.8+Math.abs(b.y-pos.y)*.31+
    (volley&&!high&&b.y<.53?.36:0)+Math.max(0,-dz)*1.45+Math.min(.24,Math.abs(at-plan.t))*.35
   if(score<bestScore){
    bestScore=score
    best={t:at,x:b.x-dir*pos.across,z:s*clamp(b.z*s+pos.depth,.84,15.2),wide:Math.abs(b.x)>2.438||plan.wide,
     highSlice:b.y>1.022,bx:b.x,by:b.y,bz:b.z,wing,dir,high,volley,deficit:miss,dist:distance,score}
   }
  }
  if(!best||assist&&(best.deficit>.07||best.by<.54))return
  if(best.wing===plan.wing&&best.volley===plan.volley&&best.high===plan.high&&Math.abs(best.t-plan.t)<STEP*1.6)return
  // Hold an established wing for the forward swing. The actual strike
  // still has to pass the physical height, side and reach checks.
  if(p.wind&&eta<.17&&best.wing!==plan.wing&&Math.abs(best.bx-p.x)<.29)return
  // Pressure uses the approach from the original split, even after a
  // player moves the contact point. Replanning never erases a sprint.
  const startX=plan.startX??p.x,startZ=plan.startZ??p.z
  best.dist=Math.hypot(best.x-startX,best.z-startZ)
  // Keep preparation and release measured in absolute flight time even
  // when the player changes the meeting point mid-swing.
  retimeIntercept(p,plan,{...best,intercept:false,drive:false})
 }
 // The pull is in the player's own view. It can change the route to
 // the ball, never the intercept time or reach. If there is no time to
 // run around it, keep the original wing instead of crossing the arms.
 prepareSide(p,f,assist){
  const c=p.charge,plan=p.plan,side=c?.gesture?.setSide
  if(plan.high||!side){plan.blocked=false;return}
  const wing=side*p.d.hand
  if(wing===plan.wing){plan.blocked=false;return}
  plan.blocked=true
  if(!assist||c.triedSide===side)return
  c.triedSide=side
  const eta=plan.t-f.time
  if(eta<(plan.volley?.174:.235))return
  const type=plan.volley?'volley':(c.type==='slice'||c.type==='drop')?'slice':wing>0?'forehand':'backhand'
  const dir=p.side*side,pos=spacing(p.d,wing,type,f.serve)
  const x=plan.bx-dir*pos.across,z=p.side*clamp(plan.bz*p.side+pos.depth,.84,15.2)
  if(Math.abs(x)>this.netWidth+2.75)return
  // Forecast the same acceleration, braking, stride and boundaries as
  // locomotion. Require an actual plant before committing to a crossover.
  const q={x:p.x,z:p.z,vx:p.vx,vz:p.vz,d:p.d}
  for(let t=eta-beforePush(p);t>.044;t-=STEP){
   const rate=rateOf(p)*((z-q.z)*p.side>.74?.736:1)
   const [vx,vz]=targetVelocity(x-q.x,z-q.z,rate,true,t)
   accelerate(q,vx,vz,false,STEP)
   q.x+=q.vx*STEP;q.z+=q.vz*STEP
  }
  if(Math.hypot(x-q.x,z-q.z)>.234||Math.hypot(q.vx,q.vz)>2.42)return
  const dist=Math.hypot(x-(plan.startX??p.x),z-(plan.startZ??p.z))
  Object.assign(plan,{x,z,wing,dir,dist,deficit:0,wide:Math.abs(plan.bx)>2.438||dist>3.188,intended:null,blocked:false})
 }
 // A sliced ball is usually met farther out and a little farther in front
 // than a two-handed drive. Once the player reads the bounce and commits,
 // move the plant to match the grip. A late change still needs a reach.
 refineSpacing(p,f){
  const plan=p.plan
  if(plan.high||plan.volley)return
  const intent=p.charge?.type||p.ai?.type
  if(!intent)return
  const kind=intent
  const stroke=kind==='slice'||kind==='drop'?'slice':plan.wing<0?'backhand':'forehand'
  if(plan.intended===stroke)return
  plan.intended=stroke
  const scale=ease((plan.t-f.time-.115)/.251)
  const place=spacing(p.d,plan.wing,stroke,f.serve)
  const desiredX=plan.bx-plan.dir*place.across
  const desiredZ=clamp(plan.bz*p.side+place.depth,.84,15.2)*p.side
  plan.x=lerp(plan.x,desiredX,scale)
  plan.z=lerp(plan.z,desiredZ,scale)
 }
 // Commit a strike. An event holds only view state. Ball physics stay deterministic.
 swing(p,stroke,feedback,f){
  const hit={x:this.ball.x,y:this.ball.y,z:this.ball.z}
  const stats=this.stats[p.team]
  this.rally++;stats.hits++;this.lastBySide[p.side]=p.slot
  if(feedback==='Perfect')stats.perfect++
  awardContact(this,p,f,feedback)
  if(stroke==='volley'||stroke==='smash'||f.contact?.driveVolley)stats.volleys++
  const lastPlan=p.plan,prior=this.flight
  if(this.groundOnly&&f.contact?.feed)this.rally-- // Track physical hits, exclude courtesy feeds from rally length.
  if(f.path)captureShot(this,p,stroke,f)
  p.swing={time:0,turnTime:p.wind?.turnTime,wide:!!lastPlan?.wide,highSlice:!!lastPlan?.highSlice,originX:p.x,originZ:p.z,stroke,pathTilt:brushAngle(p.charge?.gesture),returning:!!this.flight?.serve||!!f.contact?.driveVolley,pace:f.mph,wing:lastPlan?.wing??1,hit,shot:f.shot,volley:lastPlan?.volley||false}
  // On a last-moment cut the body finishes transferring weight
  // after contact. Keep this information in replays and network poses.
  const w=p.wind
  if(w?.take)p.swing.take=w.take
  if(w?.from&&w.shift<1&&w.stroke===stroke&&w.wing===w.fromWing&&
     [w.from,stroke].includes('slice')&&[w.from,stroke].some(k=>k==='forehand'||k==='backhand')){
   Object.assign(p.swing,{from:w.from,shift:w.shift,shiftSpan:w.shiftSpan})
  }
  if(!this.drill&&this.opts.moments!==false)this.plays.push(noteStroke(p,f,stroke,prior,hit))
  p.recover=stroke==='serve'?.351:stroke==='volley'?p.d.style.recover*.64:p.d.style.recover+.073+.08*(f.contact?.plant||0)
  if(p.human>=0){
   // A held aim direction isn't a command to sprint away after contact.
   p.stickLock=.174;p.manual=0
   p.lockX=p.steerX||0;p.lockZ=p.steerZ||0
  }
  if(!f.serve){
   const effort=(f.shot==='flat'?.046:f.shot==='top'?.051:.029)*(.52+.48*f.quality)
   p.stamina=clamp(p.stamina-effort*(1.04-(p.d.style.stamina-78)*.018))
  }
  if(this.doubles&&lastPlan?.volley&&p.x*p.sign<-.61){
   for(const q of this.actors)if(q.side===p.side)q.sign*=-1
  }
  this.flight=f;this.phase='live';this.timer=0
  this.impact=hit;this.last={slot:p.slot,stroke,feedback,shot:f.shot,mph:f.mph,...(f.signature?{signature:true}:{})}
  const opp=this.actors.filter(x=>x.side!==p.side)
  const receiver=this.receiver
  let target=null
  for(const q of this.actors){
   q.charge=null;q.ai=null;q.plan=null;q.reserve=null;q.wind=null;q.cool=0
   if(q.side===p.side){
    if(!this.groundOnly&&!this.doubles&&q===p&&!this.feeding&&!f.contact?.feed){
     if(q.human<0){
      q.net=this.rand()<closeNet(q,stroke,f,prior)
     }else q.net=Math.abs(q.z)<6.42
    }
    if(!this.groundOnly&&this.doubles&&q===p&&q.human<0&&q.back&&!q.net){
     const attack=closeNet(q,stroke,f,prior)
     if(this.rand()<attack*.74)q.net=true
    }
    const style=patterns[q.d.i]
    const press=style.poach
    const gap=q.net?2.91-press*.925:2.48
    const shade=q.net?clamp(f.x1*.163,-.554,.554):0
    q.homeX=this.doubles?q.sign*gap+shade:clamp(f.x1*(q.net?.619:.124),q.net?-2.19:-.69,q.net?2.19:.69)
    q.homeZ=q.side*(q.net?3.73-1.129*press:BASE+q.d.k.depth_ft*.26+style.depth)
   }else{
    if(q.split<=0&&!q.absorb)startSplit(q,splitDelay(q.d))
    if(f.signature||f.serve&&q.slot!==receiver||f.contact?.feed&&this.lesson&&q.slot!==0)continue
    const plan=this.planFor(q,f)
    q.plan=plan
    if(!plan)continue
    if(q.human>=0){
     plan.score-=.496
     {plan.startX=q.x;plan.startZ=q.z}
    }
    if(!f.serve&&this.doubles&&q.net&&plan.volley)plan.score-=patterns[q.d.i].poach*.393
    if(!target||plan.score<target.plan.score)target=q
   }
  }
  if(!target)target=opp[0]
  for(const q of opp){
   if(q!==target){
    // A human can still cut in front of a CPU partner. Keep only the
    // initial read and split location, never a prediction of a second hit.
    if(this.doubles&&!f.serve&&q.plan&&q.human>=0&&target.human<0)
     q.reserve={startX:q.x,startZ:q.z,react:q.plan.react,readAt:0}
    q.plan=null
    // On a poach the partner fills the open lane, then both switch.
    const switching=!f.serve&&target.plan?.volley&&target.plan.x*target.sign<-.61
    const next=switching?target.sign:q.sign
    q.homeX=next*2.49
    q.homeZ=q.side*(q.net?3.89-patterns[q.d.i].poach*.816:11.65)
   }
  }
  this.receiver=target.slot
  if(target.plan&&target.human<0)this.decide(target,f)
  if(!f.serve||p.wantNet!=null){
   p.net=(p.wantNet??p.net)&&!this.feeding;p.wantNet=null
   p.homeZ=p.side*(p.net?3.7-patterns[p.d.i].poach*1.08:BASE+p.d.k.depth_ft*.33+patterns[p.d.i].depth)
  }
  if(f.contact?.feed&&this.lesson)positionFeed(this)
  rememberFeed(this)
  if(this.waiting)return
  this.event('hit',{p,hit,f,feedback,stroke})
 }

 aim(p,kind,x,depth,motion){
  return landingIntent(this,p,kind,x,depth,motion)
 }
 preview(p){
  if(!p.charge)return null
  const c=p.charge
  return this.aim(p,c.type,c.x,c.depth)
 }
 charge(p,i,dt,f){
  if(lineUp(this,p,f))return
  const when=p.plan.t-f.time
  const bot=p.human<0
  const window=bot?.115:releaseWindow(this)
  if(!bot){
   if(i.cancel&&p.charge?.held)p.charge=null
   const input=strokes.has(i.press)?i.press:null
   if(input){
    const old=p.charge,neutral=!(i.x||i.z||i.stick||i.aim)
    p.charge={type:input,x:neutral?old?.x??null:i.aim?.x??(i.x||0),depth:neutral?old?.depth||0:-p.side*(i.aim?.z??(i.z||0)),held:true,
     start:Math.max(when,old?.start||0),power:(old?.power||0)*(old?.type===input?1:.76),perfect:when>-LATE_RELEASE&&when<window}
    this.event('prepare',{p})
   }
   let c=p.charge
   if(!c)return
   if(c.held){
    if(i.gesture&&strokes.has(i.gesture.type)){
     c.type=i.gesture.type
     c.gesture=i.gesture
     c.motion=i.gesture.power!=null
    }
    c.power=c.motion?clamp(c.gesture.power):clamp(c.power+dt/(p.d.style.load*(1+.21*(1-p.stamina))))
    if(i.aim){
     c.x=i.aim.x;c.depth=-p.side*i.aim.z;c.dragged=true
    }else if(i.stick||i.x||i.z){
     c.x=smooth(c.x??0,i.x||0,42,dt)
     c.depth=smooth(c.depth,-(i.z||0)*p.side,42,dt)
    }
    if(i.release===c.type||(!i.held&&!input)){
     c.held=false;c.releaseLead=when
     if(!c.motion&&c.gesture?.swing)c.power=clamp(.74*c.power+.26*c.gesture.tempo)
     if(when>=-LATE_RELEASE&&when<window)c.perfect=true
    }
   }
  }else{
   const ai=p.ai
   const lead=ai?.lead??.45
   if(when<=lead&&ai)p.charge={type:ai.type,x:ai.x,depth:ai.depth,power:clamp((lead-when)/p.d.style.load,0,ai.power),perfect:ai.good}
  }
 }
 locomotion(p,i,dt){
  let {plan}=p
  const f=this.flight,bot=p.human<0
  const active=!!plan&&this.active===p
  const assist=bot||this.opts.auto
  let targetX=p.x,targetZ=p.z,dx=0,dz=0,manual=false
  const ix=i.x||0,iz=i.z||0,stick=Math.min(1,Math.hypot(ix,iz))
  p.steerX=ix;p.steerZ=iz
  if(stick===0||Math.hypot(ix-p.lockX,iz-p.lockZ)>.31)p.stickLock=0
  p.stickLock=Math.max(0,p.stickLock-dt)
  p.manual=Math.max(0,p.manual-dt)
  const moving=stick>0&&p.stickLock<=0
  p.stepCD-=dt
  // Commit to a court position. The player must still cover the distance
  // and brake normally. Tapping again calls off the approach.
  if(!this.groundOnly&&!bot&&i.position){
   if(active||(!f&&p.slot===this.receiver))p.wantNet=!(p.wantNet??p.net)
   else{
    p.net=!p.net;p.manual=0;p.homeZ=p.side*(p.net?3.15:12.22)
   }
  }
  if(active){
   if(!bot){
    const forward=moving&&iz*p.side<-.33&&(!p.charge||i.aim)
    const back=moving&&iz*p.side>.33&&(!p.charge||i.aim)
    const mode=i.position?(p.wantNet?'close':'wait'):back?'wait':forward?'close':i.release?'take':null
    // A charge anchors the aim, not the feet. Net and forward movement
    // can still win the race to a ball that was going to bounce.
    const rethink=!this.groundOnly&&mode&&!f.bounced&&!f.serve&&(i.position||i.release||f.time>=(plan.searchAt||0))
    if(rethink){
     findIntercept(p,f,mode,rateOf(p),STEP,this.netWidth,assist)
     plan.searchAt=f.time+.042
    }
    if(!plan.intercept||back||!assist)this.trackBall(p,f,assist)
   }
   this.charge(p,i,dt,f)
   plan.drive=airDrive(p,f,plan,p.charge?.gesture)
   if(!bot)this.prepareSide(p,f,assist)
   if(assist)this.refineSpacing(p,f)
  }
  const set=active&&!plan.high&&!plan.blocked&&p.charge?.gesture?.setSide
  p.readyWing=smooth(p.readyWing??0,set?plan.wing:0,15,dt)
  const eta=active?Math.max(0,plan.t-f.time):0
  let speed=rateOf(p)
  if(active&&assist&&plan.z*p.side-p.z*p.side>.74)speed*=.736
  const grounded=beforePush(p)<=.004
  const approach=active&&assist&&grounded&&(f.time>=plan.react||!bot&&(moving||p.charge))
  const home=!active&&(assist||this.doubles)&&p.recover<=0&&p.manual<=0
  let guide=0
  if(approach){
   targetX=plan.x;targetZ=plan.z
   // Let an early step choose the approach. As we run out of time, curve
   // toward the plant instead of toggling assistance off and on each frame.
   if(!bot&&moving&&!p.charge){
    const dx=targetX-p.x,dz=targetZ-p.z
    const room=(eta-.128)*speed-Math.hypot(dx,dz)
    guide=ease((room+.045)/1.72)*ease((eta-.135)/.24)
   }
  }else if(!bot&&moving&&grounded&&(!p.charge||!assist)){
   manual=true
   p.manual=.26
   if(!this.groundOnly&&!active&&iz&&f){p.net=p.z*p.side<7;p.homeZ=p.side*(p.net?3.15:12.22)}
  }else if(home){
   targetX=p.homeX;targetZ=p.homeZ
   const netRush=p.net&&Math.abs(p.z)>6.41
   // A saved opening keeps the original approach speed and poach line.
   const pattern=this.lesson||this.retry?.pattern
   const attackingLane=pattern&&f?.contact?.feed&&p.side<0&&(Math.abs(p.homeX-p.x)>1.2||pattern.closeFast)
   speed*=(netRush||attackingLane)?.93:.595
  }
  const transferring=p.recover>0&&p.swing?.stroke==='serve'
  if(!manual)[dx,dz]=targetVelocity(targetX-p.x,targetZ-p.z,speed,approach,eta)
  if(manual||guide){
   // Diagonals retain the same speed. A small thumb displacement remains
   // a small velocity, including on the last steps before a stop.
   let gain=speed/Math.max(1,Math.hypot(ix,iz))
   dx=lerp(dx,ix*gain,manual?1:guide);dz=lerp(dz,iz*gain,manual?1:guide)
  }
  const hardBrake=accelerate(p,dx,dz,manual,dt)
  if(transferring){
   const landing=p.swing.originZ-serveAdvance(p.d,p.swing.time)*p.side
   p.vz=(landing-p.z)/dt
  }
  const prevX=p.x,prevZ=p.z
  p.x=clamp(p.x+p.vx*dt,-this.netWidth-2.75,this.netWidth+2.75)
  p.z=p.side*clamp(p.z*p.side+p.vz*dt*p.side,.78,15.4)
  // Don't keep running in place at a boundary.
  if(Math.abs(p.x)>=this.netWidth+2.75)p.vx=(p.x-prevX)/dt
  if(Math.abs(p.z)<=.78||Math.abs(p.z)>=15.4)p.vz=(p.z-prevZ)/dt
  const v=Math.hypot(p.vx,p.vz)
  this.runner(p,v,dt)
  if(hardBrake&&p.stepCD<=0){p.stepCD=.48;this.event('brake',{p})}
  const endurance=p.d.style.stamina
  const fatigue=v<1.55?.024+(endurance-78)*.00086:-(.081-(endurance-78)*.00185)*clamp(v/4.2,.25,1.46)
  p.stamina=clamp(p.stamina+dt*fatigue)
  if(active){
   const eta=plan.t-f.time
   // The same assisted line judgement as tryReturn. Keep the initial
   // read, then check the racket instead of tracking a ball through
   // the body on successive frames of a pass that we will let go.
   if(eta<.164&&!f.bounced&&(bot||this.opts.auto)&&!legal(f,this.netWidth)){
    if(p.wind){
     p.wind.abort=clamp((.164-eta)/.165)
     if(p.wind.abort>=1)p.wind=null
    }
    return
   }
   const shot=p.charge?.type
   const expected=shot||p.ai?.type
   const kind=expected
   // Read the runner's remaining momentum before the forward swing.
   // A blocked run-around often leaves a ball on the other shoulder.
   let wing=plan.wing
   if(!plan.high&&eta<.23){
    const horizon=clamp(eta,0,.136)
    const across=(plan.bx-p.x-p.vx*horizon)*p.side*p.d.hand
    // Ignore tiny changes near the midline while the feet can still
    // adjust. Tighten the early read before the forward swing starts.
    if(Math.abs(across)>.074+.085*ease((eta-.114)/.112))wing=Math.sign(across)
    else wing=p.wind?.wing??plan.wing
   }
   const stroke=plan.high?'smash':plan.volley&&!plan.drive?'volley':(kind==='slice'||kind==='drop')?'slice':wing===1?'forehand':'backhand'
   if(eta<=driveLead(p.d,wing,stroke,f.serve)&&eta>-.262){
    // Start a unit turn while reading the bounce, before the player commits.
    if(p.wind&&eta<-.006){
     const w=p.wind
     const grace=p.human<0?.069:LATE_HIT
     w.abort=clamp((-eta-grace)/(.251-grace))
     // Let the attempted swing continue past the planned intercept.
     // Hold the estimated impact in the athlete's frame until it passes.
     if(w.shot){
      w.time=Math.min(.155,w.time+dt*(w.time>0&&w.stroke==='smash'?.57:1))
      if(-eta<=grace&&w.time>0&&w.miss<.22){
       const dx=this.ball.x-p.x,dz=(p.z-this.ball.z)*p.side
       // Once a drive has missed, continuing to chase an unreachable
       // ball with both hands pulls the arm across the head on exit.
       const overflow=reachError(dx,dz,this.ball.y,p.d.k.height)
       if((w.stroke==='backhand'?overflow<=0:overflow<.049)&&dz>=-.175){
        w.hit={...this.ball};w.originX=p.x;w.originZ=p.z
        w.time=0
       }
      }
     }
     return
    }
    let {hit,originX,originZ,delay,miss}=strikePreview(p,f,eta)
    const last=p.wind
    // Dampen a changing intercept in the moving athlete's space. The
    // filter opens at impact so the sweet spot never trails the ball.
    if(last&&last.wing===wing&&eta>STEP&&
       (last.stroke===stroke||[stroke,last.stroke].includes('slice'))){
     const remaining=stroke==='backhand'&&p.d.k.bh_type==='2HBH'?eta+delay:eta
     const k=lerp(.219,1,ease((.074-remaining)/.066))
     const dx=last.hit.x-last.originX,dz=last.hit.z-last.originZ
     originX=hit.x-lerp(dx,hit.x-originX,k)
     originZ=hit.z-lerp(dz,hit.z-originZ,k)
     hit.y=lerp(last.hit.y,hit.y,k)
     const previous=(last.clockLead??eta+delay+dt)-dt
     delay=lerp(Math.max(0,previous-eta),delay,k)
     miss=lerp(last.miss||0,miss,k)
    }
    const lead=eta+delay
    const ready=shot?ease(clamp((p.charge.start??.54)-eta,0,.08)/Math.max(.018,Math.min(.08,p.charge.start??.54))):0
    // Track an uncommitted short return close enough to the ball to
    // avoid skipping several frames of acceleration on a late gesture.
    const returning=f.serve||plan.drive
    const hold=stroke==='smash'||stroke==='volley'?.067:(backhandTakes[p.d.i]||returning)?.0115:.024
    // Start the measured turn before a stretched intercept is settled.
    // A shrinking prediction must not accelerate the wrist twice. Both
    // clocks still meet at the planned intercept, including a late ball.
    const timing=stroke==='backhand'&&backhandTakes[p.d.i]&&eta>0?
     lead-.76*eta*delay/lead:lead
    const time=lerp(Math.min(-hold,-timing),Math.min(0,-timing),ready)
    const change=last&&(last.stroke!==stroke||last.wing!==wing)
    const from=change?last.stroke:last?.from
    const fromWing=change?last.wing:last?.fromWing
    const cut=change&&last.wing===wing&&[last.stroke,stroke].includes('slice')&&
     [last.stroke,stroke].some(k=>k==='forehand'||k==='backhand')
    const shiftSpan=change?clamp(eta+dt,cut?.105:.027,.113):last?.shiftSpan||.113
    const shift=from?clamp((!change?last.shift||0:0)+dt/shiftSpan):1
    // Fixed transition times prevent the turn from accelerating a
    // second time on the final frames of a short preparation.
    const turnTime=last?.turnTime??Math.max(.025,eta+dt)
    const intro=clamp((last?.intro||0)+dt/Math.min(.153,turnTime))
    p.wind={stroke,wing,time,clockLead:lead,shiftSpan,turnTime,intro,wide:plan.wide,highSlice:plan.highSlice,waiting:(1-ready)*.28+.72*miss,
     pathTilt:smooth(last?.pathTilt||0,brushAngle(p.charge?.gesture),29,dt),miss,
     from:shift<1?from:null,fromWing,shift,
     abort:0,returning,hit,originX,originZ,shot}
    // Select at the first read and hold the take for the entire action.
    // Lance's lower drive and Pranav's high drive are their second clips.
    if(backhandTakes[p.d.i]&&(wing<0||last?.take)){
     // A short compact base works on a lower ball. On a long sprint
     // use the more extended take to carry the hitting shoulder out.
     const chase=Math.hypot(plan.x-p.x,plan.z-p.z)>3.34*Math.max(.12,eta)
     const alternate=p.d.i===11?plan.by<1.21&&!chase:plan.by>1.36
     p.wind.take=last?.take||(alternate?'alternate':'source')
    }else if(p.d.i===7&&(wing<0||last?.take)){
     // Keep the neutral or running backhand even as the last step closes.
     p.wind.take=last?.take||(plan.wide?'wide':'standard')
    }else if(p.d.i===5&&(wing>0||last?.take)){
     p.wind.take=last?.take||(plan.wide?'wide':'standard')
    }
   }else p.wind=null
  }
 }
 runner(p,v,dt){
  const x=p.vx*p.side*p.d.hand,z=p.vz*p.side
  // A change of aim can reverse the root in two frames. Give the legs a
  // short braking step before the next stride, keeping the swing continuous.
  p.strideX=smooth(p.strideX,p.vx,24.5,dt)
  p.strideZ=smooth(p.strideZ,p.vz,24.5,dt)
  p.foot+=cadence(p.d,Math.hypot(p.strideX,p.strideZ))*dt
  // Arms keep their momentum through the first braking step. The shoes
  // and root still respond to velocity immediately.
  p.runBlend=smooth(p.runBlend,clamp(v/5),10.2,dt)
  // Keep the frame in front on a return shuffle. Release it only for
  // a long running chase or when the arm actually starts accelerating.
  const receiving=this.phase==='live'&&this.active===p&&(this.flight.serve||p.plan&&p.plan.t-this.flight.time<.59)
  // Travel to the throat takes a fraction of a stride. A fast exponential
  // here followed by a grip threshold could close both arms in 40 ms.
  p.cradle=clamp((p.cradle||0)+dt*(receiving?4.9:-4.1))
  p.turnBlend=smooth(p.turnBlend,Math.atan2(-x,Math.abs(z)+.1)*ease((v-.9)/4.6),14,dt)
  stepFeet(p,v,dt,this.phase==='live'&&this.flight?.serve&&this.active===p)
 }
 tryReturn(p){
  const plan=p.plan,c=p.charge,f=this.flight
  if(!plan||!c||p.cool>0||(f.serve||this.groundOnly)&&!f.bounced)return
  if(this.groundOnly&&this.ball.y>1.82*p.d.k.height)return
  if(f.time<plan.t-.003||f.time>plan.t+(p.human<0?.069:LATE_HIT))return
  const ball=this.ball,dx=ball.x-p.x,dz=(p.z-ball.z)*p.side
  const dist=Math.hypot(dx,(dz-.29)*1.21)
  const human=p.human>=0
  const reach=reachOf(p)+.05
  if(ball.z*p.side<.024||dist>reach||dz<-.54||dz>1.5||ball.y<.165||ball.y>2.74*p.d.k.height)return
  {
   if(!f.bounced&&!legal(f,this.netWidth)&&(p.human<0||this.opts.auto))return
   if(reachError(dx,dz,ball.y,p.d.k.height)>0)return
   // At full extension very little horizontal reach is left. A player
   // retreating under a lob must get behind it to drive an overhead.
   const h=p.d.k.height
   if(ball.y>1.82*h){
    if(f.shot==='lob'&&p.vz*p.side>1.3&&dz<.17)return
   }
   const reaction=(p.human<0?plan.react:.114)
   const load=(!f.bounced?.093:.153)+Math.max(0,Math.abs(dx)-.83)*.086
   if(f.time<reaction+load)return
   return realReply(this,p)
  }
 }
 poach(f,inputs){
  const mate=this.active
  if(this.groundOnly||f.serve||f.bounced||!mate?.plan||mate.human>=0||mate.plan.t-f.time<.19)return
  const p=this.actors[mate.slot^2],r=p?.reserve
  if(!r)return
  const i=inputs[p.human]
  if(!i||i.cancel)return
  const forward=i.z*p.side<-.33&&(!i.held||i.aim)
  const call=i.position&&!p.net||i.press&&p.net
  if(!call&&!i.release&&(!forward||r.readAt>f.time))return
  r.readAt=f.time+.05
  // Don't take a teammate's ball if we would only arrive alongside or
  // behind them. No forced switching between two human doubles partners.
  const candidate={...r,t:mate.plan.t-.055,volley:false}
  if(!findIntercept(p,f,this.opts.auto&&(forward||call)?'close':'take',rateOf(p),STEP,this.netWidth,this.opts.auto,candidate))return
  if(candidate.deficit>.095||candidate.bz*p.side>mate.plan.bz*p.side-.42)return
  if(Math.hypot(candidate.x-mate.x,candidate.z-mate.z)<1.42)return
  p.plan=candidate;p.reserve=null
  this.receiver=p.slot
  mate.ai=null;mate.charge=null;mate.wind=null;mate.plan=null
  const swap=candidate.x*p.sign<-.61
  mate.homeX=(swap?p.sign:mate.sign)*2.49
  mate.homeZ=mate.side*(mate.net?3.89:11.65)
 }
 rallyStep(dt,inputs){
  const f=this.flight
  f.time+=dt
  sample(f,f.time,this.ball)
  if(this.doubles)this.poach(f,inputs)
  if(this.active?.plan){
   const until=this.active.plan.t-f.time
   for(const p of this.actors)if(p.side===f.side)cueSplit(p,until)
  }
  for(const p of this.actors)this.locomotion(p,inputs[p.human]||empty,dt)
  if(!f.crossed&&f.time>=f.cross){
   f.crossed=true
   if(!clears(f)){this.finish(-f.side,'Net');return}
  }
  if(!f.bounced&&f.time>=f.length){
   f.bounced=true
   this.event('bounce',{x:f.x1,z:f.z1,shot:f.shot,side:f.side})
   if(!legal(f,this.netWidth)){this.finish(-f.side,'Out');return}
   if(f.let){this.finish(0,'Let');return}
   if(this.target&&f.side===1&&(this.drill==='serve'||!f.serve)){
    const good=Math.hypot(f.x1-this.target.x,f.z1-this.target.z)<this.target.r
    if(good)this.practice.targets++
    this.event('target',{good})
    if(this.drill==='target'){
     this.practice.attempts++
     this.practice.streak=good?this.practice.streak+1:0
     this.practice.best=Math.max(this.practice.best,this.practice.streak)
     this.chooseTarget()
    }
    if(this.drill==='serve'){this.finish(good?1:-1,good?'On target':'In play');return}
   }
  }
  if(f.time>=f.second||Math.abs(this.ball.z)>17.95||Math.abs(this.ball.x)>10.5){
   if(!f.bounced){this.finish(-f.side,'Out');return}
   this.finish(f.side,f.serve?'Ace':this.last.stroke==='smash'?'Smash winner':this.last.stroke==='volley'||f.contact?.driveVolley?'Volley winner':'Winner')
   return
  }
  if(f.crossed&&this.active?.plan && (f.bounced||legal(f,this.netWidth)||this.active.human>=0))this.tryReturn(this.active)
 }
 finish(side,why){
  const f=this.flight,stats=this.stats[side===1?0:1],failedServe=f.serve&&(why==='Out'||why==='Net')
  if(this.drill==='target'&&f.side===1&&!f.serve&&(why==='Out'||why==='Net')){
   this.practice.attempts++;this.practice.streak=0
   this.event('target',{good:false})
  }
  this.timer=0;this.flight=null
  this.dead={...this.ball,vx:f.vx*.49,vz:why==='Net'?-f.vz*.032:f.vz*.47,vy:why==='Net'?.34:2.1}
  if(why==='Net')this.dead.z=.12*f.side
  for(const p of this.actors){
   p.charge=null;p.plan=null
   if(p.wind)p.wind={...p.wind,stopped:true}
  }
  if(f.let&&why==='Let'){
   this.stats[f.slot%2].lets++
   this.phase='fault';this.reason='Let'
   this.log.pop()
   this.event('fault',{let:true});return
  }
  if(failedServe){
   this.stats[f.slot%2].faults++
   if(!this.second&&!this.drill){this.phase='fault';this.reason='Fault';this.event('fault',{});return}
   why=this.drill?'Fault':'Double fault'
  }
  this.phase='break'
  this.point=side;this.reason=why
  if(this.log.length&&!this.retry)reviewPoint(this,side,why,f)
  this.moment=this.retry||f.signature?null:readPoint(this,side,why,f)
  if(this.moment)this.momentKeys.add(this.moment.key)
  this.celebrant=side===f.side?f.slot:(this.lastBySide?.[side]??(side===1?0:1))
  this.best=Math.max(this.best,this.rally)
  if(this.retry){
   this.practice.attempts++;if(side===1)this.practice.targets++
   const first=this.log[0],grade=first?.slot===0?gradeShot(first):null
   this.goal={good:side>0,after:side>0?'Point won':'Point lost',result:grade?.call||'No contact',grade}
   if(this.retry.zone){
    const label=attemptResult(first,this.retry.zone)
    this.practice.aimHits=(this.practice.aimHits||0)+(label==='Target hit'?1:0)
    this.goal.result=label+' · '+this.practice.aimHits+' / '+this.practice.attempts
   }
  }else if(this.lesson){
   assessLesson(this,side)
  }else if(!this.drill){
   stats.won++
   if(side===f.side){stats.winners++;if(f.serve)stats.aces++}
   const result=addScore(this.score,side,this.opts.format)
   this.winner=result.winner
   this.info=result.winner?'Match':result.game?'Game':this.display.signal
  }else if(this.drill!=='target'){
   this.practice.attempts++
   this.practice.streak=side===1?this.practice.streak+1:0
   this.practice.best=Math.max(this.practice.streak,this.practice.best)
  }
  for(const p of this.actors)p.emotion=side*p.side
  this.event('point',{side,why,winner:this.winner})
 }
 skip(){
  if(this.phase==='fault')this.reset(this.reason==='Let'?this.second:true)
  else if(this.phase==='break'){
   if(this.winner){this.phase='done';this.event('end',{winner:this.winner})}
   else this.reset()
  }
 }
 step(dt,inputs=[]){
  if(this.phase==='done'||this.phase==='break'&&this.lesson&&this.timer>1.25)return
  if(this.waiting){
   const input=inputs[0]
   if(!input||!(input.feed||input.press||input.position||input.x||input.z))return
   this.waiting=false
   this.event('hit',{p:this.actors[this.flight.slot],f:this.flight,fulfill:true,hit:{...this.ball},feedback:'',stroke:this.last.stroke})
  }
  this.clock+=dt;this.timer+=dt
  if(this.phase==='live'&&this.flight?.signature){advanceWinner(this);return}
  for(const p of this.actors){
   if(inputs[p.human]?.ignite)arm(this,p)
   if(p.receive&&this.phase!=='serve'&&this.phase!=='toss')p.receive=Math.max(0,p.receive-dt/.315)
   p.cool-=dt;p.recover-=dt;advanceSplit(p,dt)
   if(p.swing){p.swing.time+=dt;if(p.swing.time>.64)p.swing=null}
  }
  if(this.phase==='break'||this.phase==='fault'){
   for(const p of this.actors){
    // Brake over the next step. Freezing both feet on a line call snapped
    // the runner back to the neutral stance in a single frame.
    p.readyWing=smooth(p.readyWing??0,0,15,dt)
    const damp=Math.exp(-dt*10.8)
    p.vx*=damp;p.vz*=damp
    p.x=clamp(p.x+p.vx*dt,-this.netWidth-2.75,this.netWidth+2.75)
    p.z=p.side*clamp(p.side*(p.z+p.vz*dt),.78,15.4)
    const v=Math.hypot(p.vx,p.vz)
    this.runner(p,v,dt)
    if(p.wind){
     p.wind.abort+=dt/.223
     if(p.wind.abort>=1)p.wind=null
    }
   }
   const b=this.dead
   b.x+=b.vx*dt;b.z+=b.vz*dt;b.vy-=9.8*dt;b.y+=b.vy*dt
   if(b.y<=BALL){b.y=BALL;b.vy*=-.34;b.vx*=.55;b.vz*=.56}
   Object.assign(this.ball,b)
   const max=this.phase==='fault'?.95:this.retry?2.75:this.lesson?Infinity:this.drill?1.26:this.last?.signature?walkTime+1.52:this.moment?2.72:this.winner?2.19:2.07
   if(this.lesson&&this.timer>1.25)return
   if(this.timer>=max)this.skip()
  }else if(this.phase==='feed')playFeed(this)
  else if(this.phase==='live')this.rallyStep(dt,inputs)
  else{
   // Let a returner shade toward a serve before the ball leaves the strings.
   for(const p of this.actors)if(p.human>=0&&p.side!==this.serving.side){
    this.locomotion(p,inputs[p.human]||empty,dt)
    p.z=p.side*clamp(p.z*p.side,p.net?1.1:8.15,15.4)
    // A chosen return position survives a released movement key.
    if(p.slot===this.receiver&&p.manual>0){p.homeX=p.x;p.homeZ=p.z}
   }
   this.serve(dt,inputs)
  }
 }
}
