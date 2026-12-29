import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {roster,lineup} from '../src/roster.js'
import {teams,nextMember} from '../src/rotation.js'
import {addScore,scoreboard,serverIndex} from '../src/physics.js'
import {pack,decode,seated,showFrame} from '../src/wire.js'

const ids=lineup.slice(0,4)
const fixture=(n,over={})=>new Match({mode:'duo',players:ids,reserves:lineup.slice(4,n*2),format:'team',seed:145,...over})
const current=m=>m.actors.map(p=>p.d.i)

test('11s and team singles use a one-serve opening and two-serve turns, with a two-point margin',()=>{
 for(const [format,n] of [['eleven',11],['team',21],['breaker',7]]){
  const score={pts:[0,0],games:[0,0],total:0,tb:false}
  assert.deepEqual(Array.from({length:9},(_,i)=>serverIndex({...score,pts:[i,0]},format,2)),[0,1,1,0,0,1,1,0,0])
  for(let i=0;i<n;i++){
   assert.equal(addScore(score,1,format).winner,0)
   assert.equal(addScore(score,-1,format).winner,0)
  }
  assert.deepEqual(scoreboard(score,format).labels,[String(n),String(n)])
  assert.equal(scoreboard(score,format).signal,'')
  assert.equal(addScore(score,-1,format).winner,0)
  assert.equal(scoreboard(score,format).signal,'Match point')
  assert.equal(addScore(score,-1,format).winner,-1)
 }
})

test('Only the loser steps off. Repeated lets, first faults and replays leave the queue in place',()=>{
 for(let n=2;n<=6;n++){
  const m=fixture(n)
  assert.equal(m.doubles,false)
  assert.equal(m.actors.length,2)
  const order=m.squads.map(s=>s.slice())
  assert.equal(new Set(order.flat()).size,2*n)
  assert.deepEqual(current(m),ids.slice(0,2))
  for(let i=0;i<38;i++){
   const before=current(m),win=(i%4===1||i%4===2)?0:1,loss=1-win
   for(const reason of ['Let','First fault','Let']){
    m.phase='fault';m.reason=reason;m.skip()
    assert.deepEqual(current(m),before)
   }
   const next=nextMember(m,loss,1)
   addScore(m.score,win?-1:1,m.opts.format)
   m.phase='break';m.reset()
   order[loss].push(order[loss].shift())
   assert.equal(m.actors[loss].d.i,next)
   assert.equal(m.actors[win].d.i,before[win])
   assert.deepEqual(current(m),order.map(q=>q[0]))
   assert.equal(m.actors[0].human,0)
   assert.equal(m.actors[1].human,-1)
   assert.equal(m.active.receive,1)
   assert.equal(m.serving.receive,0)
  }
 }
})

test('Every online seat recovers both identities and mirrored scores from a single snapshot',()=>{
 const m=fixture(2,{humans:[0,2,3],connected:true})
 const client=[0,1,2,3].map(i=>fixture(2,{players:seated(ids,i%2),localPlayer:ids[i],connected:true}))
 for(let k=0;k<20;k++){
  for(const a of m.actors){
   assert.equal(a.d.i,ids[a.seat])
   assert.equal(a.human,a.seat===1?-1:a.seat)
  }
  const msg=JSON.parse(JSON.stringify(pack(m,k,[],true)))
  for(const [seat,c] of client.entries()){
   const side=seat%2
   const snap=decode(msg,side,c,null)
   showFrame(c,snap,null,k,false)
   assert.equal(c.me.d,m.actors[side].d)
   assert.deepEqual(c.score.pts,seated(m.score.pts,side))
   assert.equal(c.serving.d,m.serving.d)
   assert.equal(c.me.d.i===c.opts.localPlayer,m.actors[side].seat===seat)
  }
  addScore(m.score,k%3===1?1:-1,'team')
  m.reset()
 }
})

test('Rotating a full ten-person lineup completes a simulated match with no duplicate active players',()=>{
 const m=fixture(5,{aiOnly:true})
 const seen=new Set()
 for(let t=0;t<120*900&&!m.winner;t++){
  m.step(STEP)
  if(m.phase!=='serve')continue
  for(const p of m.actors){
   assert.equal(p.human,-1)
   assert.ok(roster[p.d.i])
   seen.add(p.d.i)
  }
  assert.notEqual(m.me.d,m.actors[1].d)
 }
 assert.ok(m.winner)
 assert.ok(Math.max(...m.score.pts)>=21)
 assert.equal(seen.size,10)
 assert.deepEqual(m.stats.map(s=>s.won),m.score.pts)
 assert.deepEqual(teams([ids[1],ids[1],-1,Infinity]).flat().length,4)
})


test('Both default play and the default score open with a regular tiebreak',()=>{
 const m=new Match()
 assert.equal(m.opts.format,'breaker')
 assert.equal(m.phase,'serve')
 for(let i=0;i<6;i++)assert.equal(addScore(m.score,1,m.opts.format).winner,0)
 assert.equal(addScore(m.score,1,m.opts.format).winner,1)
})

test('11s has a bounce feed, no toss, no volleys, no overheads and no service credit',()=>{
 for(const mode of ['solo','duo']){
  const seen=new Set(),feeds=[],m=new Match({mode,format:'eleven',seed:1404,aiOnly:true})
  let previous
  m.emit=e=>{
   if(e.name==='toss')assert.fail('No serving during 11s')
   if(e.name!=='hit')return
   seen.add(e.stroke)
   if(e.f.contact?.feed){
    assert.equal(e.f.serve,false)
    assert.ok(!e.f.blocked&&Math.abs(e.f.z1)<11.88)
    feeds.push(e.p.team)
   }else assert.equal(previous.bounced,true)
   previous=e.f
  }
  for(let k=0;k<120*660&&!m.winner;k++){
   if(m.phase==='feed')assert.equal(m.actors.every(p=>!p.net),true)
   m.step(STEP)
   for(const a of m.actors)if(a.plan)assert.ok(!a.plan.high&&!a.plan.volley)
  }
  assert.ok(m.winner&&Math.max(...m.score.pts)>=11&&Math.abs(m.score.pts[0]-m.score.pts[1])>=2)
  assert.equal(m.score.total,feeds.length)
  assert.deepEqual(feeds.slice(0,5),[0,1,1,0,0])
  assert.ok(seen.has('forehand')&&seen.has('backhand'))
  for(const k of seen)assert.ok(['forehand','backhand','slice'].includes(k))
  for(const a of m.stats)assert.equal(a.aces+a.serves+a.volleys+a.faults,0)
 }
})
