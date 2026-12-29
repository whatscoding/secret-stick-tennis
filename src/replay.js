import {clamp,ease,lerp} from './physics.js'
import {STEP} from './match.js'
import {footClock,interpolatePlayer,tween} from './interpolate.js'

// The renderer only needs these properties. A recording never retains a Match,
// a controller, live AI plans, scene objects or transient input buffers.
function snapshot(p){
 const {slot,d,side,human,x,z,vx,vz,strideX,strideZ,foot,soles,runBlend,turnBlend,readyWing,cradle,dash,split,absorb,checkStep,emotion,stamina,
        serveKind,tossKind,second,ad,receive,readyAngle,charge,swing,wind}=p
 return {slot,motionSeat:p.motionSeat,d,side,human,x,z,vx,vz,strideX,strideZ,foot,soles,runBlend,turnBlend,readyWing,cradle,dash,split,absorb,checkStep,emotion,stamina,
         serveKind,tossKind,second,ad,receive,readyAngle,charge:charge&&{power:charge.power},
         swing:swing&&{...swing},wind:wind&&{...wind}}
}
export const poseState=m=>({serving:m.server,phase:m.phase,celebrant:m.celebrant,moment:m.moment,reason:m.reason,winner:m.winner,drill:m.drill,timer:m.timer,clock:m.clock,serveStep:m.serveStep,ball:m.ball,actors:m.actors})
const capacity=Math.round(15/STEP)
// At 0.21x a 120 Hz recording would otherwise hold each pose for two
// or three refreshes. Sample between ticks only during playback. Manual
// scrubbing and frame stepping still return the recorded contact exactly.
function between(a,b,k){
 const s={...a,ball:{...a.ball}}
 tween(s.ball,a.ball,b.ball,k,['x','y','z'])
 s.clock=lerp(a.clock,b.clock,k)
 const strike=b.flight&&b.actors[b.flight.slot]?.swing?.time===0
 s.timer=lerp(a.timer,a.phase===b.phase&&!strike?b.timer:a.timer+STEP,k)
 if(a.phase==='toss')s.serveStep=lerp(a.serveStep,strike?1:b.serveStep,k)
 if(a.flight&&b.flight&&!strike)s.flight={...a.flight,time:lerp(a.flight.time,b.flight.time,k)}
 const span=b.clock-a.clock
 s.actors=a.actors.map((p,i)=>{
  const next=b.actors[i],pose=interpolatePlayer({...p},p,next,k)
  footClock(pose,next,k*span,span)
  return pose
 })
 return s
}
export class Film{
 constructor(){
  this.last=[];this.best=[];this.longest=0;this.call=null;this.callClip=null
  this.playing=false;this.paused=false;this.time=0
  this.next()
 }
 next(){this.now=[];this.prev=-Infinity}
 take(m){
  if(m.clock-this.prev<STEP*.5||m.phase==='serve'||m.phase==='fault'||m.phase==='done')return
  if(m.phase==='break'&&m.timer>.36)return
  this.prev=m.clock
  const s=poseState(m)
  s.actors=s.actors.map(snapshot)
  s.ball={...s.ball}
  s.flight=m.flight?{...m.flight}:null
  s.rally=m.rally
  s.receiver=m.active?.slot??null
  this.now.push(s)
  if(this.now.length>capacity)this.now.shift()
  if(m.phase==='break'){
   this.last=this.now
   // Retain one standout moment alongside the longest rally. Reuse the
   // same captured frames and keep the more specific highlight.
   if(m.moment&&(!this.call||m.moment.priority>=this.call.priority)){
    this.call=m.moment;this.callClip=this.last
   }
   if(m.rally>=this.longest){this.best=this.last;this.longest=m.rally}
  }
 }
 play(best=false,motion=true){
  this.clip=best==='moment'&&this.callClip?this.callClip:best?this.best:this.last
  if(this.clip.length<3)return false
  this.playing=true;this.paused=false;this.manual=false;this.hold=0
  this.time=0;this.rate=0;this.mode=motion?0:1;this.sounded=null
  this.trace=false;this.footMark=null;this.centerView()
  this.duration=(this.clip.length-1)*STEP
  this.marks=[]
  for(let i=0;i<this.clip.length;i++){
   const frame=this.clip[i]
   if(!frame.flight)continue
   const p=frame.actors[frame.flight.slot]
   // Network snapshots can arrive a few ticks after contact. Keep just
   // one marker per strike even if a held pose spans several packets.
   const prev=this.clip[i-1]
   const first=frame.flight.slot!==prev?.flight?.slot||frame.rally!==prev?.rally
   if(p.swing&&(p.swing.time===0||first&&p.swing.time>=0&&p.swing.time<.06)&&this.marks.at(-1)?.rally!==frame.rally)
    this.marks.push({time:i*STEP,index:i,slot:p.slot,p,stroke:p.swing.stroke,rally:frame.rally})
  }
  for(const [i,mark] of this.marks.entries()){
   const frame=this.clip[mark.index],reply=this.marks[i+1]?.slot,other=slot=>frame.actors[slot]?.side===-mark.p.side
   // An actual poach takes precedence over the initial doubles assignment.
   mark.receiver=other(reply)?reply:other(frame.receiver)?frame.receiver:frame.actors.find(p=>p.side===-mark.p.side)?.slot
  }
  this.seek(0,false)
  return true
 }
 seek(time,manual=true){
  if(manual){this.paused=true;this.manual=true}
  this.hold=0
  this.time=clamp(time,0,this.duration)
  this.index=clamp(Math.round(this.time/STEP),0,this.clip.length-1)
  const snapped=this.index*STEP
  const nearest=this.marks.reduce((a,b)=>Math.abs(a.time-snapped)<Math.abs(b.time-snapped)?a:b,nullMark)
  this.focus=nearest===nullMark?null:nearest
  this.delta=this.focus?snapped-this.focus.time:0
  this.sounded=null
  return this.clip[this.index]
 }
 centerView(){
  this.orbit=0;this.tilt=0;this.zoom=1
 }
 // The close-up stays on one receiver past their hit to show the recovery.
 // Jumping to a diamond chooses the receiver of that particular ball.
 get feet(){return this.mode===3&&this.footMark!=null}
 get footPlayer(){return this.feet?this.clip[this.index]?.actors[this.footMark.receiver]:null}
 get footReference(){
  // Reset the displayed time at the next opposition strike, while keeping
  // the chosen player in shot when a second rally exchange starts.
  if(!this.feet)return null
  const player=this.footPlayer,at=this.index
  let mark=this.footMark
  for(const hit of this.marks){
   if(hit.index<=mark.index||hit.p.side===player.side||hit.index-at>Math.round(.24/STEP))continue
   mark=hit
  }
  return mark
 }
 get footCue(){
  const p=this.footPlayer
  if(!p)return ''
  const speed=Math.hypot(p.vx,p.vz)
  if(p.checkStep&&(p.split>0||p.absorb>.09))return 'Check step'
  if(p.split>.158)return 'Load'
  if(p.split>0)return 'Split step'
  if(p.absorb>.127)return 'Landing'
  if(p.absorb>0)return speed>.06?'Push off':'Set'
  if(p.swing?.stroke==='serve')return 'Serve'
  if(p.swing&&p.swing.time<.14)return 'Contact'
  if(speed>.32&&Math.hypot(p.strideX,p.strideZ)-speed>.24)return 'Brake'
  if(p.swing||this.clip[this.index].flight?.side===p.side)return speed>.32?'Recover':'Set'
  if(speed>3.3)return 'Run'
  if(speed>.28)return 'Adjust'
  return p.wind?'Set':'Ready'
 }
 watchFeet(mark=this.focus,play=true){
  if(!mark||mark.receiver==null)return
  this.mode=3;this.footMark=mark;this.trace=false
  this.centerView()
  this.seek(mark.time-(play ? .31 : 0))
  if(play){this.paused=false;this.rate=0}
 }
 toggleFeet(){
  if(!this.feet){this.watchFeet();return}
  this.mode=2;this.footMark=null;this.centerView()
 }
 showPath(){
  if(!this.focus)return
  if(this.feet)this.toggleFeet()
  if(this.mode!==2)this.jump(this.marks.indexOf(this.focus))
  this.trace=!this.trace
 }
 jump(index){
  const mark=this.marks[index]
  if(!mark)return
  if(this.feet)return this.watchFeet(mark,false)
  this.mode=2
  this.seek(mark.time)
 }
 jog(dir){
  this.seek((this.index+dir)*STEP)
 }
 pause(){
  if(this.index>=this.clip.length-1)this.seek(0)
  this.paused=!this.paused
  this.manual=true
 }
 get close(){
  if(!this.focus||this.mode===1)return false
  if(this.mode===2||this.feet)return true
  if(this.focus!==this.marks.at(-1))return false
  const lead=this.focus.stroke==='serve'?1.5:.58
  return this.delta>=-lead&&this.delta<.34
 }
 get speed(){
  if(this.rate)return this.rate
  if(!this.focus)return 1
  if(this.feet){
   const p=this.footPlayer
   if(p.split>0||p.absorb>0)return .22
   if(p.swing?.time<=.19||p.wind&&p.wind.time>-.2)return .34
   return .58
  }
  const last=this.focus===this.marks.at(-1)
  if(this.mode!==2&&!last)return 1.08
  const d=this.delta
  const off=ease((Math.abs(d)-.072)/(d<0?.42:.34))
  return .21+.73*off
 }
 frame(dt){
  this.sounded=null
  if(this.paused)return this.clip[this.index]
  if(this.time>=this.duration){
   this.hold+=dt
   if(this.hold>.35){
    if(this.manual)this.paused=true
    else this.playing=false
   }
   return this.clip.at(-1)
  }
  const old=this.time
  this.seek(old+Math.max(dt,0)*this.speed,false)
  this.sounded=this.marks.find(k=>k.time>old&&k.time<=this.time)
  if(this.focus)this.delta=this.time-this.focus.time
  const i=Math.floor(this.time/STEP),fraction=this.time/STEP-i
  if(fraction<1e-8||fraction>1-1e-8||i>=this.clip.length-1)return this.clip[this.index]
  return between(this.clip[i],this.clip[i+1],fraction)
 }
}
const nullMark={time:-Infinity}
