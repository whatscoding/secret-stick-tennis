import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Vector3} from 'three'
import {Match,STEP} from '../src/match.js'
import {B,JOINTS} from '../src/model.js'
import {Film,poseState} from '../src/replay.js'
import {positionBody} from '../src/skeleton.js'
import {showFrame,pack,decode} from '../src/wire.js'
import {SwingTrail} from '../src/swing-trail.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const bones=()=>Array.from({length:JOINTS},()=>new Matrix4())
function backhand(){
 const m=new Match({players:[10,2],seed:79,format:'quick',mode:'solo'})
 m.score.pts[0]=1;m.reset()
 for(let i=0;i<500&&m.phase!=='live';i++)m.step(STEP)
 assert.equal(m.phase,'live')
 return m
}
function advance(m){
 m.step(STEP,m.rally===1&&m.indicator<.144&&!m.me.charge?[{press:'flat',release:'flat'}]:[])
}

test('the outside toe holds through the braking step of a one-handed return',()=>{
 const m=backhand(),links=bones()
 let plant
 for(let i=1;i<=110;i++){
  advance(m)
  if(i<91)continue
  const p=m.me
  const {sc}=positionBody(p,poseState(m),links)
  const toe=new Vector3(0,-.07,-.178).applyMatrix4(links[B.foot]).multiplyScalar(sc)
  toe.x+=p.x;toe.z+=p.z
  plant??=toe
  assert.ok(toe.y<.026,'stance foot came off the court at '+i)
  assert.ok(Math.hypot(toe.x-plant.x,toe.z-plant.z)<.02,'skating at '+i)
 }
 assert.equal(m.me.swing.stroke,'backhand')
 assert.equal(m.me.swing.time,0)
})

test('regripping the throat does not snap the free elbow across the body',()=>{
 const m=new Match({players:[8,10,0,4],mode:'solo',seed:31,aiOnly:false})
 const links=bones()
 let last,peak=0
 for(let i=0;i<=3112;i++){
  const shot=m.phase==='serve'&&m.server===0?'flat':
   m.phase==='live'&&m.active===m.me&&m.me.plan&&m.indicator<.135&&!m.me.charge&&m.rand()>.41?m.rally%4?'flat':'slice':null
  m.step(STEP,[shot?{press:shot}:{}])
  if((m.phase==='fault'||m.phase==='break')&&m.timer>.32)m.skip()
  if(i<3096)continue
  positionBody(m.me,poseState(m),links)
  const elbow=new Vector3().setFromMatrixPosition(links[B.forearm])
  if(last)peak=Math.max(peak,elbow.distanceTo(last))
  last=elbow
 }
 assert.ok(peak<.135,'elbow moved '+peak+' m in a single tick')
})

test('quarter-speed playback moves between ticks without retiming contact or editing the recording',()=>{
 const m=backhand(),film=new Film()
 for(let i=0;i<114;i++){advance(m);film.take(m)}
 film.last=film.now
 assert.ok(film.play())
 const mark=film.marks.at(-1)
 const hit=film.clip[mark.index],prior=film.clip[mark.index-1]
 const saved=JSON.stringify([prior,hit])
 film.jump(film.marks.length-1);film.jog(-1)
 film.paused=false;film.rate=.25
 for(const k of [.25,.5,.75]){
  const s=film.frame(STEP)
  close(s.actors[0].wind.time,prior.actors[0].wind.time*(1-k))
  close(s.clock,prior.clock+k*STEP)
  close(s.ball.z,prior.ball.z*(1-k)+hit.ball.z*k)
  assert.ok(!film.sounded)
 }
 assert.equal(film.frame(STEP),hit)
 assert.equal(film.sounded,mark)
 film.jog(-1)
 assert.equal(film.frame(.2),prior)
 assert.equal(JSON.stringify([prior,hit]),saved)
})

test('between online updates the incoming ball and the winding arm converge on the strike',()=>{
 const m=backhand(),client=backhand()
 for(let i=0;i<106;i++)advance(m)
 const packet=step=>JSON.parse(JSON.stringify(pack(m,step,[],true)))
 const from=decode(packet(106),0,client)
 for(let i=0;i<4;i++)advance(m)
 const to=decode(packet(110),0,client,from)
 for(let i=1;i<=3;i++){
  showFrame(client,from,to,106+i)
  close(client.me.wind.time,from.a[0].wind.time*(1-i/4))
  close(client.ball.z,from.b.z*(1-i/4)+to.b.z*i/4)
 }
 showFrame(client,to,null,110)
 close(client.me.swing.time,0)
 close(client.ball.z,client.me.swing.hit.z)
})

test('the racket trail expires without bridging a camera cut or reappearing after a pause',()=>{
 const t=new SwingTrail(),a={tip:new Vector3(),bounce:new Vector3(0,-.2,0)}
 t.sample(a,1,true)
 a.tip.x=.4;t.sample(a,1.02,true)
 assert.ok(t.visible)
 t.sample(a,1.02,false);assert.ok(!t.visible)
 t.sample(a,1.04,true);assert.ok(!t.visible)
 a.tip.x=.9;t.sample(a,1.06,true);assert.ok(t.visible)
 t.sample(a,2,true);assert.ok(!t.visible)
 t.geometry.dispose();t.material.dispose()
})
