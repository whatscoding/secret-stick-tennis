import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,Matrix4} from 'three'
import {Match,STEP} from '../src/match.js'
import {previewPose} from '../src/studio.js'
import {roster,lineup} from '../src/roster.js'
import {samples,sources} from '../src/tracks.js'
import {movement,rhythmOf,tossPeak,secondServe,measured,motionKey,serveBall,avatarScale,serveAdvance,footCycle} from '../src/movement.js'
import {positionBody} from '../src/skeleton.js'
import {tennisShoe} from '../src/wardrobe.js'
import {studyFlight} from '../src/study-ball.js'
import {B,JOINTS,Model} from '../src/model.js'
import {Film,poseState} from '../src/replay.js'
const matrices=Array.from({length:JOINTS},()=>new Matrix4())
const at=(i,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(matrices[i])
const world=(local,p)=>new Vector3(p.x,0,p.z).add(local.clone().multiplyScalar(avatarScale(p.d)).multiply(new Vector3(p.side*p.d.hand,1,p.side)))
const kinds={serve:['standard','ad','second'],forehand:['standard','return','wide'],backhand:['standard','return'],slice:['standard','high'],volley:['standard','fore'],smash:['standard']}
const close=(n,m,tol=.000001)=>assert.ok(Math.abs(n-m)<tol,`${n} differs from ${m} by more than ${tol}`)
test('all measured tracks have finite samples, ordered time and a match link',()=>{
 let n=0,t=0
 for(let d of roster){
  for(let [stroke,track] of Object.entries(samples[d.i])){
   n++
   assert.ok(track.length>=6)
   assert.ok(track[0][0]<0&&track.at(-1)[0]>0)
   let prior=-Infinity
   for(let row of track){
    t++
    assert.ok(row[0]>prior)
    prior=row[0]
    assert.ok(row.every(Number.isFinite))
    assert.ok(Object.values(measured(d.i,stroke,prior*.001)).every(Number.isFinite))
   }
   assert.ok(sources[d.i][stroke][2]);assert.ok(sources[d.i][stroke][0].length===11)
  }
 }
 assert.equal(n,63);assert.equal(t,2050)
 assert.equal(sources[9].serve[2],false)
 assert.equal(motionKey(3,'serve',{ad:true}),'ad')
 assert.equal(motionKey(4,'serve',{ad:true}),'ad')
 assert.equal(motionKey(0,'serve',{second:true}),'second')
 assert.equal(motionKey(1,'bh',{returning:true}),'bh')
 assert.equal(motionKey(5,'fh',{returning:true}),'returnFH')
 assert.equal(motionKey(5,'serve',{ad:true}),'ad')
 assert.equal(motionKey(5,'fh',{wide:true}),'wideFH')
 assert.equal(motionKey(5,'slice',{highSlice:true}),'slice')
 assert.equal(sources[5].slice[1],68.61)
 assert.equal(sources[5].bh[1],82.97)
 assert.ok(sources[9].approach&&!sources[9].approach[2])
 assert.deepEqual(Object.keys(sources[9]),['serve','approach'])
 assert.equal(motionKey(8,'bh',{alternate:true}),'alternateBH')
 assert.equal(motionKey(11,'bh',{alternate:true}),'alternateBH')
 assert.equal(motionKey(5,'bh',{alternate:true}),'bh')
 assert.equal(motionKey(3,'serve',{second:true}),'second')
 assert.equal(motionKey(5,'serve',{second:true}),'serve')
 assert.ok(samples[10].fhVolley&&!samples[10].volley)
 // The orange-shirt volley and the light-green-shirt smash failed
 // the owner's attribution review. No fallback clip may carry their tag.
 assert.ok(!samples[0].volley&&!samples[0].fhVolley)
 assert.ok(!sources[9].smash)
 for(const key of ['fh','bh'])assert.equal(sources[0][key][0],'VgYZBmMcQnA')
 for(const key of ['serve','second'])assert.equal(sources[0][key][0],'K3IZ30pD-3Q')
 assert.equal(motionKey(1,'fh',{returning:true}),'returnFH')
 assert.equal(sources[1].returnFH[0],'KsfE7D908tk')
 assert.ok(!Object.values(sources[1]).some(([id])=>id==='kv9tPvzg58Q'))
})
test('every lab stroke has a stable skeleton and meets the ball at the strings',()=>{
 let cases=0
 for(let id of lineup)for(let [kind,variants] of Object.entries(kinds))for(let variant of variants){
  cases++
  let prev=null
  for(let j=kind==='serve'?-178:-69;j<=82;j++){
   const {p,state,held}=previewPose(id,kind,j*STEP,variant)
   const q=positionBody(p,state,matrices)
   for(let m of matrices)assert.ok(m.elements.every(Number.isFinite))
   const tip=world(q.center,p)
   if(j===0){
    close(tip.distanceTo(state.ball),0)
    if(kind==='backhand'&&p.d.k.bh_type==='2HBH')close(at(13).distanceTo(at(B.stick,0,.075)),0,.001)
    if(kind==='backhand'&&p.d.k.bh_type==='1HBH')assert.ok(at(13).distanceTo(at(B.palm+1))>.18)
   }
   if(held)close(world(q.held,p).distanceTo(state.ball),0,.003)
   if(prev)assert.ok(prev.distanceTo(tip)<.64,`${p.d.short} ${kind} ${variant} at ${j}`)
   prev=tip
  }
 }
 assert.equal(cases,156)
})
test('grounded serves, jumps and opposite hands persist at different contact heights',()=>{
 const jumps=[]
 for(let id of lineup){
  let {p,state}=previewPose(id,'serve',0)
  const q=positionBody(p,state,matrices)
  const lift=Math.min(at(B.foot).y,at(B.foot+1).y)
  jumps.push(lift)
  if(p.d.k.srv_grounding==='grounded')assert.ok(lift<.156)
  if(p.d.k.srv_grounding==='full_jump')assert.ok(lift>.168)
  const end=serveBall(p,0)
  assert.ok(end.y>2.28&&end.y<3.31)
  if(id===0)assert.ok(end.x<0,'The measured first toss travels left with the body')
  else assert.equal(Math.sign(end.x),p.d.hand)
  const rise=movement[id].release
  assert.ok(serveBall(p,-rise*.35).y>end.y)
  assert.ok(serveAdvance(p.d,.38)>serveAdvance(p.d,.19))
  assert.equal(q.h,p.d.hand)
 }
 assert.ok(Math.max(...jumps)-Math.min(...jumps)>.11)
 assert.ok(movement[5].windup<movement[7].windup)
 for(let u of [-.56,0,.61]){
  const delta=footCycle(u+.0001,.94).stride-footCycle(u,.94).stride
  close(delta,-.0001)
 }
})
test('live ball meets the strings on both sides in 44 seeded matches',t=>{
 let hits=0,worst=0,styles=new Set(),hands=0,one=0
 for(let seed=0;seed<44;seed++){
  const m=new Match({seed:seed+23,mode:seed%2?'duo':'solo',players:[seed%11,(seed+2)%11,(seed+3)%11,(seed+7)%11],aiOnly:true},e=>{
   if(!['hit','special'].includes(e.name))return
   const p=e.p
   const pose=positionBody(p,poseState(m),matrices)
   const gap=world(pose.center,p).distanceTo(m.ball)
   worst=Math.max(worst,gap)
   if(p.swing.stroke==='backhand'){
    if(p.d.k.bh_type==='2HBH'){
     close(at(B.palm).distanceTo(at(B.stick,0,.075)),0,.012)
     hands++
    }else one++
   }
   styles.add(p.swing.stroke)
   hits++
  })
  for(let n=0;n<60000&&m.phase!=='done';n++){
   m.step(STEP)
   if(m.phase==='break'||m.phase==='fault')m.skip()
  }
  assert.equal(m.phase,'done')
 }
 assert.equal(styles.size,6)
 assert.ok(hands>100&&one>1)
 assert.ok(hits>1000)
 assert.ok(worst<.00001,'worst gap '+worst)
 t.diagnostic(`${hits} contacts, largest string-centre error ${worst} metres${', '}${hands} two-handed drives, ${one} one-handed drives`)
})
test('replay captures actual physics ticks, retains contact times and cannot advance a match',()=>{
 const m=new Match({aiOnly:true,players:[7,5],seed:5}),f=new Film()
 m.emit=e=>{if(e.name==='reset')f.next()}
 for(let i=0;i<10000&&m.phase!=='break';i++){
  m.step(STEP);f.take(m)
 }
 assert.equal(m.phase,'break')
 assert.ok(f.play())
 assert.ok(f.clip.length<=1800)
 for(let j=1;j<f.clip.length;j++)close(f.clip[j].clock-f.clip[j-1].clock,STEP)
 const snapshot=JSON.stringify([m.ball,m.actors,m.timer,m.score,m.clock])
 f.marks.forEach((k,j)=>{
  f.jump(j)
  assert.ok(f.paused);assert.equal(f.delta,0)
  const s=f.frame(.06),p=s.actors[k.slot]
  close(world(positionBody(p,s,matrices).center,p).distanceTo(s.ball),0)
  f.jog(1);close(f.delta,STEP)
  f.jog(-1);close(f.delta,0)
 })
 assert.equal(JSON.stringify([m.ball,m.actors,m.timer,m.score,m.clock]),snapshot)
 const old=JSON.stringify(f.clip.at(-1).actors)
 m.skip()
 assert.equal(JSON.stringify(f.last.at(-1).actors),old)
 assert.ok(f.play(true,false));assert.ok(!f.close)
 for(let i=0;i<3000&&f.playing;i++)f.frame(1/60)
 assert.ok(!f.playing)
})


import {stringTrace,makeTrace} from '../src/trace.js'
import {leadTime,finishTime} from '../src/movement.js'
import {spacing} from '../src/strokes.js'

test('the path across all 156 shots is sampled from the string centre and passes through the ball',()=>{
 for(let id of lineup)for(let [kind,variants] of Object.entries(kinds))for(let variant of variants){
  const pose=t=>previewPose(id,kind,t,variant)
  const {p,state}=pose(0)
  const w=p.swing,serve=kind==='serve'
  const start=serve?rhythmOf(p.d,p.second).windup:leadTime(p.d,w.wing,kind,w.returning)
  const end=serve?.64:finishTime(p.d,w.wing,kind)
  const {pts,before,after,steps}=stringTrace(pose,start,end,serve)
  close(pts[before].distanceTo(state.ball),0,.00001)
  for(let j of [-before,-6,6,after]){
   const {p,state}=pose(j/steps)
   const q=positionBody(p,state,matrices)
   close(pts[j+before].distanceTo(world(q.center,p)),0)
  }
  if(id===5){
   const line=makeTrace(pose,start,end,serve)
   const stamps=line.geometry.attributes.stamp.array
   assert.ok(stamps.every((x,j)=>Number.isFinite(x)&&(!j||x>=stamps[j-1])))
   line.geometry.dispose();line.material.dispose()
  }
 }
})

test('a quick block after a smash carries the finishing hand into the volley',()=>{
 for(let id of lineup){
  const prev=previewPose(id,'smash',.214)
  const pending=previewPose(id,'volley',-.28)
  const old=positionBody(prev.p,prev.state,matrices)
  const hand=at(B.palm+1)
  const blended={...prev.p,wind:{...pending.p.swing,intro:.073,waiting:0}}
  const next=positionBody(blended,prev.state,matrices)
  assert.ok(hand.distanceTo(at(B.palm+1))<.044)
  assert.ok(old.center.distanceTo(next.center)<.075)
 }
})

test('the CPU sets up farther from a slice than a drive and late decisions stay reachable',()=>{
 const m=new Match({aiOnly:true,seed:339})
 for(let side of [-1,1])for(let d of roster){
  const before=spacing(d,-1,'backhand')
  const dir=-side*d.hand
  const p={side,d,plan:{wing:-1,bx:0,bz:9*side,x:-dir*before.across,z:side*(9+before.depth),dir,t:1.12},ai:{type:'slice'}}
  const q=structuredClone(p.plan)
  m.refineSpacing(p,{time:.4})
  const cut=spacing(d,-1,'slice')
  close(p.plan.x,-dir*cut.across)
  close(p.plan.z,side*(9+cut.depth))
  p.ai.type='flat'
  m.refineSpacing(p,{time:.55})
  close(p.plan.x,q.x)
  close(p.plan.z,q.z)
  p.ai.type='drop'
  m.refineSpacing(p,{time:1.08})
  close(p.plan.x,q.x)
  close(p.plan.z,q.z)
 }
})


import {motionRefs} from '../src/movement.js'
test('Film Room and Stroke Lab open the very same selected strokes',()=>{
 let count=0
 for(const i of lineup){
  const linked=motionRefs(i)
  assert.equal(linked.length,Object.keys(sources[i]).length)
  if(i===10){
   assert.ok(linked.some(q=>q.key==='bh'&&q.measured))
   assert.ok(measured(i,'bh',0))
  }
  for(const clip of linked){
   const u=new URL(clip.href)
   assert.equal(u.origin,'https://www.youtube.com')
   assert.equal(u.searchParams.get('v'),sources[i][clip.key][0])
   assert.notEqual(u.searchParams.get('v'),'-gAkVtobcY4')
   const lead=clip.at-parseInt(u.searchParams.get('t'),10)
   assert.ok(lead>=0&&lead<2.71)
   assert.equal(clip.measured,!!samples[i][clip.key])
   count++
  }
 }
 assert.equal(count,65)
})

import {replayTrace} from '../src/trace.js'
test('on-court traces pass through the actual ball on each side without altering the replay',()=>{
 const m=new Match({mode:'duo',seed:33,players:[4,5,7,10],aiOnly:true})
 const film=new Film()
 m.emit=e=>{if(e.name==='reset')film.next()}
 const ids=new Set()
 let total=0
 for(let j=0;j<60000&&m.phase!=='done';j++){
  m.step(STEP);film.take(m)
  if(m.phase==='fault'){m.skip();continue}
  if(m.phase!=='break')continue
  assert.ok(film.play())
  const record=JSON.stringify(film.clip.map(c=>[c.clock,c.ball]))
  for(let i=0;i<film.marks.length;i++){
   film.jump(i)
   const ref=film.focus,frame=film.clip[ref.index]
   const {pts,before,after,steps}=replayTrace(film)
   close(pts[before].distanceTo(frame.ball),0,.00001)
   assert.equal(steps,120)
   assert.equal(pts.length,before+after+1)
   ids.add(ref.p.side)
   film.showPath()
   assert.ok(film.trace)
   film.orbit=.583;film.tilt=.041;film.zoom=1.12
   film.centerView();film.showPath()
   assert.equal(film.zoom,1)
   assert.equal(film.delta,0)
   total++
  }
  assert.equal(JSON.stringify(film.clip.map(c=>[c.clock,c.ball])),record)
  m.skip()
 }
 assert.equal(ids.size,2)
 assert.ok(total>=12)
})

test('first and second serves keep the toss, hand and contact clock in sync in the lab and in a match',()=>{
 let custom=0
 for(const id of lineup)for(const second of [false,true]){
  const d=roster[id],r=rhythmOf(d,second)
  if(second&&r!==movement[id])custom++
  const variant=second?'second':'standard'
  const m=new Match({players:[id,(id+1)%11],seed:4})
  m.reset(second);m.step(STEP,[{press:'flat'}])
  assert.equal(m.serving.serveKind,second?secondServe(d):'flat')
  close(m.duration,r.windup)
  assert.ok(r.windup>r.release&&r.release>r.drive)
  let peak=0,release=0
  while(m.phase==='toss'){
   const relative=m.timer-m.duration
   const {p,state,held}=previewPose(id,'serve',relative,variant)
   const ball=state.ball,server=m.serving
   close(m.ball.x-server.x,ball.x)
   close(m.ball.z-server.z,ball.z)
   close(m.ball.y,ball.y)
   close(m.serveStep,state.serveStep)
   const sim=positionBody(server,poseState(m),matrices)
   const demo=positionBody(p,state,matrices)
   close(sim.center.distanceTo(demo.center),0,.002)
   if(held)release=-relative
   peak=Math.max(peak,ball.y)
   m.step(STEP)
  }
  close(peak,tossPeak(d,second),.0001)
  close(release,r.release,STEP)
 }
 assert.equal(custom,10)
})
test('tapping for power during a toss preserves the selected spin',()=>{
 for(const id of lineup)for(const second of [false,true])for(const press of ['slice','top']){
  const m=new Match({players:[id,(id+1)%11],seed:4})
  m.reset(second)
  m.step(STEP,[{press}])
  const kind=press==='slice'?'slice':'kick'
  assert.equal(m.serving.serveKind,kind)
  while(m.serveStep<.82)m.step(STEP)
  m.step(STEP,[{press:press==='top'?'slice':'top'}])
  assert.ok(m.serveBoost)
  assert.equal(m.serving.serveKind,kind)
  while(m.phase==='toss')m.step(STEP)
  const goal=serveBall(m.serving,0)
  close(new Vector3().copy(m.serving.swing.hit).distanceTo(goal),0)
 }
})
test('the support arm follows through smoothly between rapid volleys on opposite wings',t=>{
 let worst=0
 for(const id of lineup)for(const fore of [false,true])for(const time of [.156,.2,.244]){
  const prev=previewPose(id,'volley',time,fore?'fore':'standard')
  const next=previewPose(id,'volley',-.158,fore?'standard':'fore')
  positionBody(prev.p,prev.state,matrices)
  const free=at(B.palm)
  const blended={...prev.p,wind:{...next.p.swing,intro:.072,waiting:0}}
  positionBody(blended,prev.state,matrices)
  worst=Math.max(worst,free.distanceTo(at(B.palm)))
 }
 t.diagnostic(`maximum hand displacement ${(worst*100).toFixed(2)} cm`)
 assert.ok(worst<.08)
})


test('Victor closes a pinpoint stance, lifts off, then lands left with two distinct rear leg paths',()=>{
 const d=roster[0]
 assert.equal(d.k.srv_stance,'pinpoint')
 assert.equal(d.k.srv_grounding,'low_lift')
 for(const kit of [d.kit,d.alt])assert.equal(kit.cap,0xffffff)
 const shoes=[0,1].map(i=>{
  const m=new Model()
  tennisShoe(m,i?1:-1,d,d.kit)
  // Match the two width factors applied by the renderer to each shoe.
  return m.links.map((_,j)=>new Vector3(m.pos[3*j]*.895*.824,m.pos[3*j+1],m.pos[3*j+2]*.895*.955))
 })
 for(const v of ['standard','second']){
  const pose=t=>{
   const {p,state}=previewPose(0,'serve',t,v)
   const q=positionBody(p,state,matrices)
   const sole=shoes.map((s,i)=>Math.min(...s.map(x=>world(x.clone().applyMatrix4(matrices[B.foot+i]),p).y)))
   return {p,state,sole,q,gap:at(7).distanceTo(at(8)),kick:at(8).sub(at(0))}
  }
  const ready=pose(-.86),trophy=pose(-.29),impact=pose(0),land=pose(.23)
  assert.ok(ready.gap>.38&&trophy.gap<.175)
  assert.ok(Math.max(...trophy.sole)<.015)
  assert.ok(impact.sole[0]>.015&&impact.sole[0]<.09&&impact.sole[1]>.05)
  assert.ok(Math.abs(land.sole[0])<.012&&land.sole[1]>.29)
  if(v==='second')assert.ok(land.kick.x>Math.abs(land.kick.z)*2)
  else assert.ok(land.kick.z>Math.abs(land.kick.x)*1.2)
  close(world(impact.q.center,impact.p).distanceTo(impact.state.ball),0)
  const trial=studyFlight(impact.p,'serve',v,impact.state.ball,1)
  assert(trial.fit)
  const frame=(v==='second'?136:158)+trial.f.length*60
  assert(v==='second'?frame>=171&&frame<=172:frame>=190&&frame<=191,'Bounce frame '+frame)
  close(previewPose(0,'serve',trial.f.length,v).state.ball.y,.0335,.003)
 }
})
