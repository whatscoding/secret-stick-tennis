import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BASE} from '../src/physics.js'
import {Match,STEP} from '../src/match.js'
import {lessons} from '../src/lessons.js'
import {tryTarget,attemptResult,targetZone} from '../src/target-test.js'
import {probeStroke} from '../scripts/drill-patterns.mjs'
function open(j){
 let m=new Match({drill:'tactics',lesson:j,seed:346})
 for(let i=0;i<4000&&m.phase!=='break';i++)m.step(STEP,[{press:i?null:probeStroke(j),position:i===0}])
 let [first,s]=m.review.point
 return [m,s,first]
}

test('every drill replays the original aim with the same ball, opponent read and mark',()=>{
 for(const [j,lesson] of lessons.entries()){
  const [m,s,feed]=open(j)
  const snapshot=()=>JSON.stringify([m.practice,m.rand.state(),s.grade,s.f.aim,s.players,s.window])
  const before=snapshot()
  const test=(x,d)=>tryTarget(s,feed,m.lesson,x,d)
  const q=test(s.f.aim.x,-s.f.aim.z)
  assert(q,lesson.id)
  assert.equal(q.decision,q.original,lesson.id)
  for(const k of ['mph','rpm','x1','z1','clearance','length','tape','blocked','angle']){
   assert.equal(q.path[k],s.f[k],lesson.id+' '+k)
  }
  for(const a of [-1,1]){
   const alt=test(50*a,50*a)
   const [l,r,n,f]=s.window
   assert.deepEqual(alt.to,{x:a<0?l:r,z:a<0?-n:-f})
   assert(alt.decision>=0&&alt.decision<=50)
   const [x,u,d,v]=targetZone(s,alt.to)
   assert(x>=-s.width&&u<=s.width&&d>=0&&v<=BASE&&x<u&&v>d)
   if(alt.crossing){
    assert(alt.crossing.y>0&&alt.crossing.gap>=0)
    assert(alt.crossing.time>=alt.path.cross&&alt.crossing.time<=alt.path.length)
   }
  }
  assert.equal(snapshot(),before)
  assert.equal(tryTarget(s,s,m.lesson,0,7),null)
 }
})
test('the preferred lane switches with a poach or a short ball',()=>{
 for(const [wait,go] of [['stay','go'],['hold','green']]){
  for(const id of [wait,go]){
   const [m,s,feed]=open(lessons.findIndex(l=>l.id===id))
   const a=x=>tryTarget(s,feed,m.lesson,x,10).decision
   assert(id===wait?a(-5)>a(5):a(-5)<a(5),id)
  }
 }
})
test('target practice considers the actual bounce, the white line and the opponent’s volley',()=>{
 const z=[1,2,8,9]
 const s={slot:0,f:{length:1.13,x1:.99,z1:-9.01,printX:.023,printZ:.025},inside:true}
 const call=()=>attemptResult(s,z)
 assert.equal(call(),'Target hit')
 s.f.x1=.9
 assert.equal(call(),'Left of target')
 s.f.x1=2.1
 assert.equal(call(),'Right of target')
 s.f.x1=1.5;s.f.z1=-7
 assert.equal(call(),'Short of target')
 s.f.z1=-10
 assert.equal(call(),'Beyond target')
 s.inside=false
 assert.equal(call(),'Out')
 s.returned=true;s.played=.57
 assert.equal(call(),'Intercepted')
 s.f.blocked=true
 assert.equal(call(),'Net')
 assert.equal(attemptResult(null,z),'No contact')
})
