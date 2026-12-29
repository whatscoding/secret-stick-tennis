import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BASE,BALL,W,DOUBLES,SERVICE,addScore,scoreboard,serverIndex,inBounds,sample,legal,clears} from '../src/physics.js'
import {fly as launch} from '../src/dynamics.js'
import {Match,STEP} from '../src/match.js'
import {lineup,roster,formats,tour} from '../src/roster.js'
import {pickPattern} from '../src/tactics.js'
const blank=()=>({games:[0,0],pts:[0,0],total:0,tb:false})
const near=(x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps,`${x} ≠ ${y}`)
test('boundary and direction of serve in singles and doubles',()=>{
 for(const s of [-1,1])for(let lane of [1,-1]){
  const box=-lane*s
  assert.ok(inBounds(W*box,-SERVICE*s,s,DOUBLES,true,box))
  assert.ok(!inBounds(-box*1.1,-s*5,s,DOUBLES,true,box))
  assert.ok(!inBounds(box*4.96,-s*4,s,DOUBLES,true,box))
  assert.ok(inBounds(1.3*box,-s*(SERVICE+.020),s,W,true,box))
  assert.ok(!inBounds(1.3*box,-s*(SERVICE+.022),s,W,true,box))
  assert.ok(inBounds(4.88,-s*BASE,s,DOUBLES))
  assert.ok(!inBounds(4.88,-s*BASE,s,W))
  assert.ok(!inBounds(W+2*BALL,-s*BASE,s,W))
  assert.ok(!inBounds(0,s*2,s,W))
 }
})
test('the predicted path, net clearance, bounce and second bounce agree',()=>{
 for(const shot of ['serve','flat','top','slice','drop','lob','smash','volley'])for(const s of [-1,1]){
  const from={x:.94*s,y:shot==='serve'?2.59:shot==='smash'?2.38:1.13,z:(shot==='smash'||shot==='volley'?5.6:11.502)*s}
  const to={x:-3.6*s,z:-s*(shot==='serve'?5.43:shot==='drop'?2.51:10.48)}
  const config={from,to,shot,side:s,slot:0,mph:({serve:80,flat:61,top:68,slice:57,drop:34,lob:42,smash:75,volley:48})[shot],curve:350*s,rpm:({serve:750,flat:660,top:2100,slice:-1650,drop:-1040,lob:1430,smash:970,volley:-740})[shot],serve:shot==='serve',box:-s}
  const f=launch(config)
  assert.ok(legal(f,W));assert.ok(clears(f))
  assert.deepEqual(sample(f,0),from)
  near(sample(f,f.cross).z,0)
  near(sample(f,f.length).y,BALL)
  near(sample(f,f.length).x,to.x,.005);near(sample(f,f.length).z,to.z,.008)
  near(sample(f,f.second).y,BALL)
  near(sample(f,f.length+f.post*.5).y,f.bounceH,.012)
  for(let n=0;n<=150;n++)assert.ok(sample(f,f.second*n/150).y>=BALL-1e-7)
  assert.equal(clears(launch({...config,elevation:-f.angle-20})),false)
 }
})
test('a regulation advantage game can go through multiple deuces',()=>{
 const score=blank(),point=s=>addScore(score,s,'game'),card=()=>scoreboard(score,'game')
 for(let i=0;i<3;i++){point(1);point(-1)}
 for(let i=0;i<4;i++){
  assert.equal(card().signal,'Deuce')
  assert.deepEqual(card().labels,['40','40'])
  assert.equal(point(-1).winner,0);assert.deepEqual(card().labels,['40','AD'])
  assert.equal(card().signal,'Match point');assert.equal(point(1).winner,0)
 }
 point(1);assert.equal(point(1).winner,1)
 assert.deepEqual(score.games,[1,0]);assert.deepEqual(card().labels,['W','40'])
})
test('set at six all starts a tiebreak, rotates every two, finishes by two',()=>{
 const score=blank()
 for(let game=0;game<12;game++){
  for(let p=0;p<4;p++){
   assert.equal(serverIndex(score,'set',4),game%4)
   const r=addScore(score,game%2?-1:1,'set')
   assert.equal(r.game,p===3);assert.equal(r.winner,0)
  }
 }
 assert.ok(score.tb);assert.equal(scoreboard(score,'set').signal,'Tiebreak')
 for(let i=0;i<16;i++){
  assert.equal(serverIndex(score,'set',4),[0,1,1,2,2,3,3,0][i%8])
  assert.equal(addScore(score,i%2?-1:1,'set').winner,0)
 }
 assert.equal(addScore(score,-1,'set').winner,0)
 assert.equal(addScore(score,-1,'set').winner,-1)
 assert.deepEqual(score.games,[6,7])
})
test('quick match is sudden death and the standalone tiebreak is win by two',()=>{
 for(let [format,target] of [['quick',5],['breaker',7]]){
  const s=blank()
  for(let i=0;i<target-1;i++){addScore(s,1,format);addScore(s,-1,format)}
  const first=addScore(s,1,format)
  if(format==='quick')assert.equal(first.winner,1)
  else {assert.equal(first.winner,0);assert.equal(addScore(s,1,format).winner,1)}
 }
})
test('serving and receiving positions follow doubles order and service court',()=>{
 const m=new Match({mode:'coop',players:[8,3,1,4],format:'set',seed:2})
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  m.score.games=[i,0];m.score.pts=[0,j];m.reset()
  assert.equal(m.serving.slot,i)
  assert.equal(m.receiver,1-i%2+(j%2)*2)
  assert.equal(m.actors.filter(p=>p.net).length,2)
  assert.equal(Math.sign(m.serviceSpot().x),Math.sign(m.active.x))
  assert.ok(m.active.z*m.serving.z<0)
  assert.notEqual(m.active.sign,m.serving.sign)
  assert.deepEqual(m.actors.map(p=>p.human),[0,-1,1,-1])
 }
})
test('a first fault repeats on the same side, a second fault scores a point',()=>{
 const m=new Match({seed:7,players:[0,1]})
 const fault=()=>{m.flight=launch({from:m.ball,to:{x:-1,z:-7},serve:true,shot:'serve',side:1,slot:0,mph:50,box:-1});m.finish(-1,'Out')}
 fault();assert.equal(m.phase,'fault');assert.equal(m.score.total,0)
 const first=m.server;m.skip()
 assert.equal(m.server,first);assert.equal(m.second,true)
 assert.equal(m.serving.serveKind,'kick')
 fault();assert.equal(m.phase,'break');assert.equal(m.reason,'Double fault')
 assert.deepEqual(m.score.pts,[0,1]);assert.equal(m.stats[0].faults,2)
})
test('serve practice success and failed target shots each count once',()=>{
 const serve=new Match({seed:1,drill:'serve'})
 const spot=serve.target
 serve.flight=launch({from:{x:1,y:2.55,z:12},to:spot,serve:true,shot:'serve',side:1,box:-1,slot:0,mph:76})
 serve.phase='live'
 for(let n=0;n<800&&serve.phase==='live';n++)serve.step(STEP)
 assert.deepEqual(serve.practice,{streak:1,best:1,attempts:1,targets:1})
 assert.equal(serve.score.total,0)
 const target=new Match({seed:3,drill:'target'})
 target.flight=launch({from:{x:1,y:1,z:12},to:{x:0,z:-13},shot:'flat',side:1,slot:0,mph:60})
 target.finish(-1,'Out');assert.equal(target.practice.attempts,1);assert.equal(target.practice.targets,0)
})
test('key tactical cues activate on the appropriate shots',()=>{
 const p={d:roster[4],plan:{wing:-1,dist:2,bx:3,z:11.4}}
 const choose=(serve=false)=>pickPattern(p,{serve,mph:77},{x:0,depth:0,type:'flat'},()=>.2,1,true,[])
 assert.equal(choose(true).type,'slice')
 p.plan.volley=true;p.plan.z=2.56
 assert.equal(choose().type,'drop')
 p.d=roster[7];assert.equal(choose().type,'flat')
 p.plan={wing:1,wide:true,dist:4,bx:-3,z:10}
 p.d=roster[2];assert.equal(choose().type,'slice')
 p.d=roster[5];assert.equal(choose().type,'top')
})
test('every player can finish, on all courts, with legal scores and complete statistics',()=>{
 const shots=new Set(),featured=new Set()
 assert.deepEqual([...tour.map(t=>t.court)].sort(),[0,1,2,3])
 for(let [i,id] of lineup.entries())for(let mode of ['solo','duo']){
  let contacts=0
  const format=Object.keys(formats)[(i+1)%5]
  const m=new Match({mode,format,players:[id,(id+1)%11,(id+2)%11,(id+3)%11],stage:i%4,seed:280+i,aiOnly:true},e=>{
   if(e.name==='hit'){contacts++;shots.add(e.p.swing.stroke);featured.add(e.p.d.i)}
  })
  for(let n=0;n<225000&&m.phase!=='done';n++){
   m.step(STEP)
   if(m.phase==='break'||m.phase==='fault')m.skip()
  }
  assert.equal(m.phase,'done',mode+' '+format)
  assert.equal(Math.abs(m.winner),1)
  assert.equal(m.stats[0].won+m.stats[1].won,m.score.total)
  assert.equal(m.stats[0].hits+m.stats[1].hits,contacts)
  assert.ok(m.actors.every(p=>Number.isFinite(p.x+p.z)&&p.stamina>=0&&p.stamina<=1))
 }
 assert.equal(featured.size,roster.length)
 assert.equal(shots.size,6)
})
