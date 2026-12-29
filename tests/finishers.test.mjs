import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {arm,awardContact,fullCharge,hasSpecials,lineUp,finishShot,cut,specials,impactAt,landingAt,walkTime} from '../src/finishers.js'
import {showcase} from '../src/showcase.js'
import {legal} from '../src/physics.js'
import {heldInput,inputFromSeat,pack,decode,showFrame,seated} from '../src/wire.js'
import {roster} from '../src/roster.js'

const config={mode:'solo',players:[0,11,8,5],format:'breaker',signatures:true,auto:true,seed:129}
const legalDrive={x1:1,z1:-8,side:1,contact:{}}
const count=(m,p,n=1)=>{for(let j=0;j<n;j++)awardContact(m,p,{...legalDrive,side:p.side,z1:-8*p.side},'Perfect')}
const tick=(m,until)=>{for(let j=0;j<600&&m.timer+STEP*.25<until;j++)m.step(STEP)}

test('Only five legal perfect shots fill a meter. A person must arm it, and only a host spends it.',()=>{
 const m=new Match(config),p=m.me,cpu=m.actors[1]
 assert.equal(fullCharge,5)
 for(const patch of [{x1:6},{z1:-15},{blocked:true},{contact:{feed:true}},{let:true}]){
  awardContact(m,p,{...legalDrive,...patch},'Perfect')
 }
 for(const timing of ['Good','Early','Late',''])awardContact(m,p,legalDrive,timing)
 assert.equal(p.stars,0)
 count(m,p,4);arm(m,p);assert.equal(p.armed,false)
 count(m,p,3)
 assert.equal(p.stars,5);assert.equal(p.armed,false)
 assert.equal(cpu.stars,0)
 const command=inputFromSeat({ignite:true,stars:23,armed:true,signature:true},0)
 for(const forbidden of ['stars','armed','signature'])assert(!Object.hasOwn(command,forbidden))
 m.step(STEP,[command]);assert(p.armed)
 m.step(STEP,[heldInput(command)]);assert(p.armed)
 m.step(STEP,[{ignite:true}]);assert(!p.armed)
 count(m,cpu,5);assert(cpu.armed)
 m.reset(true);assert.equal(p.stars,5);assert.equal(cpu.stars,5)
 const again=new Match(config)
 assert.equal(again.me.stars,0)
 for(const plain of [new Match({...config,signatures:false}),new Match({...config,drill:'tactics',lesson:2})]){
  assert.equal(hasSpecials(plain),false)
  count(plain,plain.me,5);assert.equal(plain.me.stars,0)
 }
})
test('Team Singles rotates the losing side without transferring stored shots',()=>{
 const m=new Match({...config,format:'team'}),p=m.me
 count(m,p,5);arm(m,p)
 m.score.pts[1]=1;m.reset(false)
 assert.equal(p.d.i,8);assert.equal(p.stars,0);assert(!p.armed)
 count(m,p,2);m.score.pts[1]++;m.reset(false)
 assert.equal(p.d.i,0);assert.equal(p.stars,5);assert(p.armed)
 m.score.pts[1]++;m.reset(false);assert.equal(p.stars,2)
})
test('Wrong wing, high ball and incompatible volley all keep a charged backhand in reserve',()=>{
 const m=new Match({...config,players:[11,0],auto:false}),p=m.me
 count(m,p,5);arm(m,p)
 for(const v of [{wing:1},{wing:-1,high:true},{wing:-1,volley:true}]){
  p.plan={by:1,...v}
  assert(!lineUp(m,p,{}));assert(!finishShot(m,p,v,{}))
  assert(p.armed);assert.equal(p.stars,5)
 }
 p.plan={wing:-1,by:1}
 assert(lineUp(m,p,{}));assert.equal(p.charge.special,true)
 arm(m,p);assert(!p.charge);assert.equal(p.stars,5)
})
test('Every player has a different grounded winner or ace. The point is awarded exactly once, on the bounce.',()=>{
 assert.equal(specials.length,roster.length)
 assert.equal(new Set(specials.map(v=>v.name)).size,roster.length)
 assert.equal(new Set(specials.map(v=>v.sheet+'-'+v.tile)).size,roster.length)
 for(const d of roster){
  const calls=[],m=showcase(d.i,d.i%4,false,e=>calls.push(e.name)),p=m.me,f=m.flight
  assert(f.signature&&legal(f,m.netWidth)&&!f.blocked&&f.clearance>0,d.short)
  assert.equal(cut(m).move.id,d.i);assert.equal(m.last.slot,p.slot)
  assert.equal(p.stars,0);assert(!p.armed)
  if(d.i===0){assert.equal(f.shot,'slice');assert(f.x1*f.x0>0)}
  if(d.i===7)assert(f.serve)
  if(d.i===11){assert(f.x1*f.x0<0);assert(Math.abs(f.z1)<6.4)}
  tick(m,impactAt-.02);assert(f.time<=.012);assert.equal(m.score.total,0)
  tick(m,landingAt-.03);assert.equal(m.score.total,0);assert.equal(m.phase,'live')
  for(let i=0;i<7;i++)m.step(STEP,[{ignite:true}])
  assert.equal(m.phase,'break');assert.equal(m.score.total,1);assert(cut(m).walk)
  assert.equal(m.stats[0].winners,1);assert.equal(m.stats[0].aces,d.i===7?1:0)
  assert.deepEqual(m.score.pts,[1,0]);assert.equal(calls.filter(t=>t==='bounce').length,1)
  tick(m,walkTime+.08);assert.equal(cut(m),null)
  m.skip();assert.equal(m.score.total,1);assert.equal(m.me.stars,0)
 }
})
test('Far-side decoding keeps the player identity, shot clock, winner and direction together',()=>{
 for(const id of [0,5,7,8,11]){
  const m=showcase(id,0,false)
  const opp=new Match({...config,players:seated(m.opts.players,1)})
  const walkStep=Math.ceil((landingAt+.18)/STEP)
  for(const j of [12,Math.floor(impactAt/STEP)-1,Math.ceil(impactAt/STEP)+3,Math.floor((landingAt-.06)/STEP),walkStep]){
   const dt=j-(m.prev??0);m.prev=j
   for(let i=0;i<dt;i++){
    m.step(STEP)
    for(const person of m.actors)for(const key of ['x','z','vx','vz'])assert(Number.isFinite(person[key]),person.d.short+' '+key+' '+i)
   }
   const frame=decode(JSON.parse(JSON.stringify(pack(m,j,[],true))),1,opp)
   showFrame(opp,frame,null,j,false)
   assert.equal(cut(opp).p.d.i,id)
   assert.equal(cut(opp).p.side,-1);assert.equal(cut(opp).walk,j===walkStep)
   assert.equal(opp.ball.x,-m.ball.x);assert.equal(opp.ball.z,-m.ball.z)
   assert.equal(opp.timer,m.timer)
   if(j===walkStep)assert.deepEqual(opp.score.pts,[0,1])
  }
 }
})
