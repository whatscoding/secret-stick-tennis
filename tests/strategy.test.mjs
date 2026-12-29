import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {underPressure,takeAway,compare,alternatives,retryFeed} from '../src/review.js'
import {assessContact,uncertainty} from '../src/realplay.js'
import {shotMap} from '../src/shotmap.js'
import {lessons} from '../src/lessons.js'
import {shotTraits} from '../src/styles.js'
import {roster} from '../src/roster.js'
import {legal,sample,W} from '../src/physics.js'
import {spacing} from '../src/strokes.js'
import {fly} from '../src/dynamics.js'
import {stickVector,aimVector} from '../src/controls.js'

function endMatch(m){
 for(let k=0;k<180000&&m.phase!=='done';k++){
  m.step(STEP)
  if(m.phase==='fault'||m.phase==='break')m.skip()
 }
 assert(m.winner)
 return m
}
function reply(m,type='top',x=-.65,z=-.16){
 if(m.phase==='serve'&&m.serving===m.me)return {press:'top'}
 const u={}
 if(m.phase==='live'&&m.active===m.me&&m.me.plan){
  if(!m.me.charge)u.press=type
  u.aim={x,z};u.held=m.indicator>.157
  if(!u.held)u.release=type
 }
 return u
}
const rosterFor=i=>[i%11,(i+1+Math.floor(i/11)%10)%11]
test('pressure and placement reduce margin independently of the outcome',()=>{
 const d=roster[3],wing=1,stroke='forehand'
 const b=fly({from:{x:.58,y:1.12,z:-12},to:{x:3.1,z:9.8},side:-1,shot:'top',mph:64,rpm:2760})
 b.time=b.length+.19;b.bounced=true
 const hit=sample(b,b.time),pref=spacing(d,wing,stroke,false)
 const choice={wing,stroke,shot:'flat',high:false,volley:false}
 const p={d,x:hit.x-pref.across,z:hit.z+pref.depth,side:1,stamina:1,vx:0,vz:0,plan:{dist:1.2,t:b.time,react:.18,deficit:0}}
 const settled=assessContact(p,b,hit,{power:.57,start:.63},choice)
 const scrambled=assessContact({...p,vx:4.92,x:p.x-.48,stamina:.62,plan:{...p.plan,dist:5.69,deficit:.24}},b,hit,{power:.98,start:.13},choice)
 assert(underPressure(scrambled))
 assert(!underPressure(settled))
 assert(scrambled.quality+.24<settled.quality)
 const trait=shotTraits(d,1,'forehand','flat',b)
 const error=(state,x)=>uncertainty(d,hit,{x,z:-10.71},state,trait,80,1).amount
 assert(error(scrambled,3.5)>error(settled,3.5)*1.65)
 assert(error(settled,3.5)>error(settled,-2.4))
 assert(error({...settled,stamina:.2},-2.4)>error(settled,-2.4))
})
test('statistics, return counts and map filters agree across singles and doubles teams, all courts and serve rotations',()=>{
 let points=0,count=0,forced=0,free=0,longest=0,serves=0,firsts=0,second=0,lets=0
 const covered=new Set()
 for(let i=0;i<66;i++){
  const players=[0,1,2,3].map(j=>(i+(1+Math.floor(i/11)%10)*j)%11)
  const m=endMatch(new Match({mode:i%2?'solo':'duo',players,stage:Math.floor(i/2)%4,aiOnly:true,seed:624+i}))
  assert.equal(m.drill,null);assert.equal(m.reviews.length,m.score.total)
  for(const [j,s] of m.stats.entries()){
   const v=shotMap(m.reviews,j?-1:1),q=v.total
   const kinds=[1,2,3].map(k=>shotMap(m.reviews,j?-1:1,k))
   assert.equal(v.shots.length,kinds.reduce((sum,a)=>sum+a.shots.length,0))
   assert.equal(v.shots.filter(z=>z.type==='winner').length,s.winners)
   assert.equal(q.serving,s.firstServes);assert.equal(q.serving-q.second,s.firstIn)
   assert.equal(q.second-s.doubleFaults,s.secondIn)
   assert.equal(q.serving+q.second,s.serves)
   assert.equal(q.won,s.won);assert.equal(q.doubles,s.doubleFaults)
   assert.equal(q.forced,s.forced);assert.equal(q.gifts,s.unforced)
   assert.equal(q.winners,s.winners);assert.equal(q.aces,s.aces)
   assert.equal(q.created,m.stats[1-j].forced)
   assert.equal(q.won,q.winners+q.created+m.stats[1-j].unforced+m.stats[1-j].doubleFaults)
   assert.equal(q.serving+q.returns+m.stats[1-j].doubleFaults,q.points)
   assert(q.kept<=q.pressure&&q.returned<=q.returns)
   assert(q.firstWon<=s.firstIn&&q.secondWon<=s.secondIn)
   forced+=q.forced;free+=q.gifts;serves+=q.serving;firsts+=s.firstIn;second+=s.secondIn;lets+=s.lets
   for(const {x,depth} of v.shots)assert(Number.isFinite(x+depth))
  }
  for(const r of m.reviews){
   const last=r.point.at(-1)
   points++;count+=last.pass;longest=Math.max(longest,last.pass)
   for(let k=0;k<r.point.length;k++){
    const s=r.point[k]
    assert(s.f.path&&s.contact)
    covered.add(s.shot)
    if(s.f.serve&&!s.inside&&k===0&&!s.second)assert(r.point[1].second)
    if(i<18)for(let j=0;j<alternatives(s).length;j++){
     const f=compare(s,j,r.point[k-1]?.f)
     assert(!/undefined|NaN/.test(takeAway(r,k,j)))
     assert(Number.isFinite(f.mph+f.x1+f.z1+f.clearance+f.angle+f.length))
     if(j===0)assert.equal(f,s.f)
    }
   }
  }
 }
 assert.equal(serves,points)
 assert(firsts/serves>.52&&firsts/serves<.84)
 assert(second/(serves-firsts)>.77&&second<serves-firsts)
 assert(forced>points*.1&&free>points*.13&&forced+free<points*.86)
 assert(count/points>3.2&&count/points<10.4&&longest<88)
 for(const t of ['serve','top','slice','flat','drop','lob','smash','volley'])assert(covered.has(t),t)
 assert(lets>0)
})
test('court review only retains the 24 most recent points in a longer set',()=>{
 const m=endMatch(new Match({mode:'solo',format:'set',seed:475,aiOnly:true,players:[3,8]}))
 assert(m.score.total>24);assert.equal(m.reviews.length,24)
 assert.equal(m.reviews[0].no,m.score.total-23)
 assert.equal(m.reviews.at(-1).no,m.score.total)
})
test('practice uses the exact checkpoint and normalized swing errors without changing the original point',()=>{
 const m=new Match({players:[8,5],seed:20771})
 let r,feed
 for(let k=0;k<26000&&!feed;k++){
  m.step(STEP,[reply(m)])
  if(m.phase==='fault')m.skip()
  if(m.phase==='break'){
   r=m.review
   const index=r.point.findIndex(s=>s.feed)
   if(index>=0)feed=retryFeed(r,index)
   else m.skip()
  }
 }
 assert(feed)
 const original=[m.rand.state(),m.clock,m.score.total,JSON.stringify(m.stats),JSON.stringify(feed)]
 function play(type){
  const trial=new Match({...m.opts,seed:feed.seed})
  trial.retry=feed;trial.reset()
  assert(trial.waiting);assert.notEqual(trial.actors[0],feed.actors[0]);assert.notEqual(trial.me.plan,feed.actors[0].plan)
  const t=trial.clock
  for(let k=0;k<85;k++)trial.step(STEP,[{}])
  assert.equal(trial.clock,t);assert.equal(trial.flight.time,0)
  for(let k=0;k<12000&&trial.phase!=='break';k++)trial.step(STEP,[reply(trial,type)])
  assert.equal(trial.practice.attempts,1);assert.equal(trial.score.total,0)
  return trial.log.map(s=>[s.at,s.f.x1,s.f.z1,s.f.mph,s.f.rpm])
 }
 const one=play('top')
 assert(one.length>0)
 assert.deepEqual(one,play('top'));assert.notDeepEqual(one,play('slice'))
 assert.deepEqual(original,[m.rand.state(),m.clock,m.score.total,JSON.stringify(m.stats),JSON.stringify(feed)])
})
test('four foundational tactical feeds are reachable, repeatable, and judged independently of winning the point',()=>{
 const firstShots=['top','flat','slice','lob']
 let wonWhileMissing=0,lostWhileSuccessful=0
 for(let lesson=0;lesson<firstShots.length;lesson++){
  const counts=[0,0]
  for(let i=0;i<22;i++)for(let correct=0;correct<=1;correct++){
   const m=new Match({drill:'tactics',sim:false,mode:'duo',lesson,players:rosterFor(i),seed:99+i})
   assert(m.waiting&&m.lesson===lessons[lesson]&&!m.doubles&&m.me.plan)
   assert(legal(m.flight,W)&&!m.flight.blocked)
   const first=m.flight
   for(let k=0;k<20000&&m.phase!=='break';k++){
    const u=m.rally===1?reply(m,correct?firstShots[lesson]:'flat',
      correct?[-.72,.75,0,.29][lesson]:[.9,-.96,.975,0][lesson],[-.11,0,-.31,0][lesson]):
     reply(m,'top',-.71*Math.sign(m.me.plan?.bx||1),-.1)
    m.step(STEP,[u])
   }
   assert(m.goal);assert.equal(m.score.total,0)
   assert.equal(m.practice.attempts,1);assert.equal(+m.goal.good,m.practice.targets)
   if(m.goal.good){counts[correct]++;lostWhileSuccessful+=m.point<0}
   else wonWhileMissing+=m.point>0
   m.skip();assert(m.waiting)
   assert.equal(m.flight.x1,first.x1);assert.equal(m.flight.z1,first.z1)
   assert.equal(m.flight.length,first.length)
  }
  assert(counts[1]>=6&&counts[1]>counts[0]+4,JSON.stringify([lesson,counts]))
 }
 assert(wonWhileMissing&&lostWhileSuccessful)
})
test('legacy settings cannot switch off realistic rules, shot reviews or the physics solver',()=>{
 const legacy=endMatch(new Match({sim:false,difficulty:2,special:true,aiOnly:true,seed:610}))
 assert(legacy.reviews.length>0)
 assert(legacy.stats[0].hits>0)
 const real=endMatch(new Match({sim:true,aiOnly:true,seed:610}))
 assert.deepEqual(real.opts,legacy.opts)
 assert.deepEqual(real.stats,legacy.stats)
 assert.deepEqual(real.score,legacy.score)
 for(let r of real.reviews)for(let s of r.point)assert.equal(s.f.path[0].hz,180)
})
test('two-dimensional thumb targets, slow shuffles and dead zone are continuous',()=>{
 assert.deepEqual(stickVector(.025,-.05),[0,0])
 assert.equal(stickVector(.96,.04)[1],0)
 const n=t=>Math.hypot(...stickVector(t,0))
 assert(n(.092)<.01&&n(.25)<.25&&n(.8)>.6)
 assert(Math.abs(Math.hypot(...stickVector(.8,.8))-1)<1e-8)
 const aim=aimVector(53,-55,41)
 assert.equal(aim.x,1);assert.equal(aim.z,-1)
 assert.equal(aimVector(3,1,41).x,0)
})
