import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {sample} from '../src/physics.js'
import {heldInput,pack,inputFromSeat,decode,showFrame,seated,wireEvent,localReview,wireReview} from '../src/wire.js'
const close=(a,b)=>assert(Math.abs(a-b)<.00001,a+' vs '+b)
const copy=v=>JSON.parse(JSON.stringify(v))
const samePoint=(local,server,sign)=>{
 close(local.x,server.x*sign);close(local.z,server.z*sign)
 if(server.y!=null)close(local.y,server.y)
}
test('Both ends receive the same slice, kick, bounce, point history and scores at every seat',()=>{
 let launches=0,points=0,lefty=0
 for(const mode of ['solo','duo']){
  const players=[5,6,8,10],cfg={mode,format:'quick',players,connected:true,moments:false}
  let events=[]
  const m=new Match({...cfg,seed:207,aiOnly:true},e=>events.push(wireEvent(e)))
  const clients=m.actors.map((_,slot)=>new Match({...cfg,players:seated(players,slot)}))
  const last=[]
  for(let k=0;k<95000&&m.phase!=='done';k++){
   m.step(STEP,[])
   if(k%4&&!events.length)continue
   const packet=copy(pack(m,k,events,k===0))
   clients.forEach((q,seat)=>{
    const dir=seat%2?-1:1
    const state=decode(packet,seat,q,last[seat])
    showFrame(q,state,null,k,true)
    last[seat]=state
    assert.equal(m.serving.d.id,q.serving.d.id)
    assert.equal(q.serving.d.hand,m.serving.d.hand)
    assert.equal(q.active.d.id,m.active.d.id)
    assert.equal(q.me.side,1);assert.equal(q.me.human,0)
    for(const p of q.actors){
     const a=m.actors[p.slot^seat]
     assert.equal(a.d.i,p.d.i)
     samePoint(p,a,dir)
     if(a.swing?.hit)samePoint(p.swing.hit,a.swing.hit,dir)
     if(a.plan)close(p.plan.bx,a.plan.bx*dir)
    }
    assert.deepEqual(q.score.pts,seated(m.score.pts,seat%2))
    close(q.winner,m.winner*dir)
    if(packet.f){
     launches++
     const f=m.flight,s=q.flight
     if(m.actors[f.slot].d.hand<0)lefty++
     assert.equal(s.slot,f.slot^seat);assert.equal(s.box,f.box*dir)
     for(const t of [0,.12,f.cross,f.length,f.length+.075,f.second]){
      samePoint(sample(s,t),sample(f,t),dir)
     }
    }
    if(packet.review){
     const r=q.review
     assert.deepEqual(r,localReview(copy(wireReview(m.review)),seat))
     assert.equal(r.winner,m.review.winner*dir)
     assert.equal(r.point.length,m.review.point.length)
     for(const [i,s] of r.point.entries()){
      assert.equal(s.id,s.players[s.slot].id)
      assert.equal(s.players[0].id,q.me.d.i)
      assert.equal(s.side,m.review.point[i].side*dir)
      assert.equal(s.grade.total,m.review.point[i].grade.total)
      assert.equal(s.players[s.slot].human,s.slot===0?0:-1)
     }
     points++
    }
   })
   events=[]
  }
  assert.equal(m.phase,'done')
  for(const q of clients){
   assert.equal(q.score.total,m.score.total)
   assert.equal(q.reviews.length,m.reviews.length)
  }
 }
 assert(launches>45&&points>24&&lefty>0)
})
test('Rotate aim from the far baseline while retaining relative racket shape and one input edge',()=>{
 const tap={press:'slice',held:true,position:true,x:.68,z:.45,aim:{x:-.29,z:.77},
  gesture:{type:'slice',tempo:.71,brush:.32,arc:-.5,dx:.83,swing:true}}
 for(const i of [0,1,2,3]){
  const o=inputFromSeat(tap,i)
  assert.equal(o.press,'slice')
  assert.equal(o.x,i%2?-.68:.68)
  assert.equal(o.aim.z,i%2?-.77:.77)
  assert.deepEqual(o.gesture,tap.gesture)
  heldInput(o)
  assert.equal(o.press,null);assert(!o.position&&o.held)
 }
})
test('Interpolate motion smoothly and dispatch each packet exactly once',()=>{
 const m=new Match(),runs=[]
 const client=new Match({},e=>runs.push(e.name))
 m.phase='live'
 const from=decode(copy(pack(m,11,[{name:'hit',slot:0}],true)),0,client)
 m.me.x+=.15;m.timer+=4*STEP
 const to=decode(copy(pack(m,15)),0,client,from)
 for(let t=11;t<15;t++){
  showFrame(client,from,to,t)
  close(client.me.x,m.me.x-.15*(15-t)/4)
 }
 assert.deepEqual(runs,['reset','hit'])
})
