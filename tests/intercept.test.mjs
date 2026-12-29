import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roster} from '../src/roster.js'
import {Film} from '../src/replay.js'
import {Match,STEP} from '../src/match.js'
import {matchFlight} from '../src/dynamics.js'
import {testSwipe,allShapes} from '../scripts/mirror-sim.mjs'
import {acrossDevices} from '../scripts/platform-sim.mjs'
import {findIntercept,airDrive} from '../src/intercept.js'
import {ballSpec} from '../src/realplay.js'
import {nameOf} from '../src/review.js'
import {sample} from '../src/physics.js'

test('identical touch, pen and mouse trajectories give the same shot and flight from either end',()=>{
 for(const id of [5,6])for(const seat of [0,1])for(const dir of [-1,1])for(const feed of [-1,1])
 for(const [lesson,move] of [[0,''],[14,'net'],[4,'net']])for(const i of [0,2,5,6,10]){
  const {err,runs,spread}=acrossDevices({id,seat,dir,feed,lesson,move,shape:allShapes[i],hz:60,x:dir>0?.36:.64})
  assert.deepEqual(err,[]);assert.equal(runs.length,4);assert.ok(spread<.000001)
  const {t,c}=runs[0]
  assert.equal(t.bounced,lesson!==14)
  assert.equal(c.wing,t.hand*feed)
 }
})
test('same deep feed can be a punch, swinging volley, underspin volley or groundstroke',()=>{
 for(const d of roster)for(const feed of [-1,1])for(const [i,move] of [[0,'net'],[2,'net'],[1,'forward'],[5,'net'],[10,'forward'],[2,'']]){
  const t=testSwipe({id:d.i,feed,lesson:14,move,shape:allShapes[i]})
  assert.equal(t.bounced,!move)
  assert.equal(t.contact.volley,!!move)
  assert.equal(t.contact.driveVolley,!!move&&[1,2].includes(i))
  if(t.contact.driveVolley){
   const ground=testSwipe({id:d.i,feed,lesson:14,shape:allShapes[i]})
   assert.equal(nameOf({f:t.flight,stroke:t.stroke,contact:t.contact}),i===2?'Topspin volley':'Drive volley')
   const {band}=t.contact.expected
   assert.equal(band.field,'driveVolley')
   assert.equal(band.observed,false)
   assert.ok(band.hi<ground.contact.expected.band.hi)
   // Hold rebound speed and impact height constant. A higher impact
   // before the bounce can still leave faster than a low groundstroke.
   const f=t.flight,c=t.contact
   const ref=ballSpec(d,{x:f.x0,y:f.y0,z:f.z0},f.aim,c)
   assert.ok(c.expected.mph<=ref.mph*.901)
   assert.ok(f.mean<=band.hi+.5 && f.exit>f.mean)
  }
  assert.equal(t.kind,allShapes[i][0])
  assert.equal(t.wing,d.hand*feed)
  assert.equal(t.stroke,!move||t.contact.driveVolley?t.wing>0?'forehand':'backhand':'volley')
  assert.ok(t.bounced?t.intercept>t.incoming.length:t.intercept<t.incoming.length)
  assert.ok(t.bounced?Math.abs(t.foot)>12:Math.abs(t.foot)<10)
 }
})
test('a running approach can be called off, but the runner cannot reverse time or volley a serve',()=>{
 for(const lesson of [14,4,6]){
  const m=new Match({drill:'tactics',lesson,players:[5,1],seed:77})
  const p=m.me,f=m.flight
  const path=f.path,plan=p.plan
  m.step(STEP,[{position:true,press:'flat',held:true}])
  assert.equal(plan.volley,lesson===14)
  const start=plan.t-p.charge.start
  for(let k=0;k<20;k++)m.step(STEP,[{held:true}])
  m.step(STEP,[{position:true,held:true}])
  assert.ok(!plan.intercept&&!plan.volley&&plan.t>f.length)
  assert.ok(Math.abs(plan.t-p.charge.start-start)<.00001)
  assert.equal(f.path,path)
  assert.ok(!findIntercept(p,{...f,time:plan.t-.03},'close',5,STEP,m.netWidth,true))
  assert.ok(!findIntercept(p,{...f,bounced:true},'close',5,STEP,m.netWidth,true))
  for(let n=0;n<330&&m.rally===1;n++)m.step(STEP,[m.indicator<.12?{release:'flat'}:{held:true}])
  assert.equal(m.rally,2);assert.ok(f.bounced&&!m.flight.contact.volley)
 }
})
test('manual footwork meets a low ball in front with a compact face, with no automatic run',()=>{
 for(const d of roster){
  const m=new Match({drill:'tactics',lesson:14,players:[d.i,(d.i+3)%11],seed:82,auto:false})
  const p=m.me,f=m.flight
  m.waiting=false
  const x=p.x,z=p.z
  for(let k=0;k<300&&m.rally===1&&m.phase==='live';k++){
   if(k===103){assert.equal(x,p.x);assert.equal(z,p.z)}
   const i=k>=103&&k<168?{z:-1,stick:true}:{}
   if(m.indicator<.135&&!p.charge)Object.assign(i,{press:'top',release:'top',gesture:{type:'top',swing:true,power:.91,dx:1,brush:.6,tempo:.9}})
   m.step(STEP,[i])
  }
  assert.equal(m.rally,2);assert.ok(!f.bounced)
  assert.equal(m.flight.contact.stroke,'volley')
  assert.ok(m.flight.contact.height<.8&&!m.flight.contact.driveVolley)
 }
})
test('a timed swing can meet a passing ball without a Net command, with limits on height and pace',()=>{
 const m=new Match({drill:'tactics',lesson:14,players:[5,8]})
 const p=m.me,f=m.flight,g={type:'top',swing:true,power:.86,dx:.92}
 f.time=1.02
 const b=sample(f,1.14)
 p.x=b.x-.78;p.z=b.z+.52
 assert.ok(findIntercept(p,f,'take',4.96,STEP,m.netWidth,true))
 const q=p.plan
 assert.ok(q.volley&&q.t>f.time&&q.t<f.time+.24)
 assert.ok(airDrive(p,f,q,g))
 for(const [ff,qq,gg] of [[{mph:88},{},{}],[{serve:true},{},{}],[{},{high:true},{}],[{},{by:.53},{}],[{},{deficit:.32},{}],[{},{},{power:.25}],[{},{},{type:'slice'}]])
  assert.ok(!airDrive(p,{...f,...ff},{...q,...qq},{...g,...gg}))
})

function duo({id=0,seat=0,x=-2.17,z=9.52,lane=.6,other=true,pace=43,partner=1.4,back=12.2,net=false,serve=false}={}){
 const ids=[id,(id+4)%11,(id+5)%11,(id+8)%11]
 if(seat){ids.reverse();[ids[1],ids[3]]=[ids[3],ids[1]]}
 const m=new Match({players:ids,mode:'duo',humans:other?[seat]:[seat,seat^2],seed:2328})
 const p=m.actors[seat],cpu=m.actors[seat^2],r=m.actors[seat^1],s=p.side
 const from={x:-.14*s,y:serve?2.7:1.275,z:-11.4*s},to={x:lane*s,z:(serve?5.12:10.75)*s}
 Object.assign(p,{x:x*s,z:z*s,homeX:x*s,homeZ:z*s,sign:-s,net})
 Object.assign(cpu,{x:partner*s,z:back*s,homeX:partner*s,homeZ:back*s,sign:s,net:false})
 m.server=r.slot;m.receiver=cpu.slot;m.lane=Math.sign(to.x)
 m.ball={...from}
 const f=matchFlight({meanPace:false,from,to,side:-s,slot:r.slot,shot:serve?'serve':'flat',rpm:540,curve:20,mph:pace,twist:0,serve,box:m.lane,doubles:true})
 f.contact={feed:true,serve,kind:f.shot,wing:1,pressure:0,height:from.y,timing:'Feed',quality:1,stamina:1,cue:''}
 m.swing(r,serve?'serve':'forehand','',f)
 return {m,p,cpu,r,f,s,step:i=>{const inputs=[];inputs[seat]=i;m.step(STEP,inputs)}}
}

test('doubles can cut in ahead of a CPU partner on both sides of the net',()=>{
 for(const d of roster)for(const seat of [0,1])for(const net of [false,true]){
  const {m,p,cpu,f,step}=duo({id:d.i,seat,x:-2.25,z:net?4.55:10.3,lane:.3,net})
  assert.equal(m.active,cpu)
  const on=cpu.plan.t
  const film=new Film()
  film.take(m)
  step(net?{press:'flat',held:true}:{position:true})
  film.take(m)
  assert.equal(m.active,p);assert.ok(p.plan.volley&&!cpu.plan&&!cpu.ai)
  assert.ok(on-p.plan.t>.09)
  const start=p.z
  for(let n=0;n<280&&m.rally===1;n++){
   const ready=m.indicator<.14
   step(ready?{...(!net?{press:'flat'}:{}),release:'flat'}:{held:net})
   film.take(m)
  }
  film.last=film.now
  assert.ok(film.play())
  assert.equal(film.marks.length,2)
  assert.equal(film.clip[film.marks[0].index].receiver,cpu.slot)
  film.watchFeet(film.marks[0])
  assert.equal(film.footPlayer.slot,p.slot,'footwork should follow the poacher')
  assert.equal(m.rally,2);assert.equal(m.last.slot,seat)
  assert.equal(f.bounced,false)
  assert.ok(Math.abs(start-p.z)<on*5.4)
  assert.equal(m.stats[p.team].volleys,1)
 }
})
test('the poach cannot steal a human partner’s ball, cross a serve or reach across the entire court',()=>{
 for(const o of [{other:false},{serve:true,pace:88},{x:-5.38,z:1.43,lane:4.63,pace:61}]){
  const {m,p,cpu,step}=duo({x:-2.25,z:10.3,lane:.3,...o})
  assert.equal(m.active,cpu)
  step({position:true})
  for(let n=0;n<45;n++)step({stick:true,z:-p.side})
  assert.equal(m.active,cpu)
 }
})
