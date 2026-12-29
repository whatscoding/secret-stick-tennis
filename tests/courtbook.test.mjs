import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,STEP} from '../src/match.js'
import {BASE,DOUBLES,W} from '../src/physics.js'
import {lessons,singles,doubles,pairIndex,readSet,forcedRetreat,forcedLowVolley} from '../src/lessons.js'
import {courses,liveReads} from '../src/courtbook.js'
import {familyScores} from '../src/coach-ui.js'
import {patternRead} from '../src/drill-read.js'
import {gradeShot} from '../src/coach.js'
import {retryFeed} from '../src/review.js'

const byId=id=>lessons.findIndex(l=>l.id===id)
const game=(id,exam=false,seed=346)=>new Match({drill:'tactics',lesson:byId(id),exam,seed})
function first(m,kind='top',x=-.28,z=-.35){
 for(let i=0;i<5000&&m.phase!=='break';i++)
  m.step(STEP,[{press:i?null:kind,held:true,x,z}])
 assert.equal(m.phase,'break')
 return m.log[m.retry?0:1]
}
test('Court IQ splits into two complete, navigable courses and seven distinct decision pairs',()=>{
 assert.equal(new Set(lessons.map(l=>l.id)).size,48)
 for(const [key,pool] of Object.entries({singles,doubles})){
  assert.equal(pool.length,24)
  const w=pool===doubles?DOUBLES:W
  for(const l of pool){
   const [a,b,c,d]=l.zone
   assert(a>=-w&&a<b&&b<=w&&c>=0&&c<d&&d<=BASE,l.name)
   assert(courses[key][l.group]&&l.aim&&l.read&&l.command&&l.cue,l.name)
   if(l.twin){
    const peer=lessons[pairIndex(l)]
    assert(pool.includes(peer)&&peer!==l&&peer.twin===l.id)
    assert.deepEqual(readSet(l),readSet(peer))
    assert(readSet(l)?.labels.length===2)
   }else assert.equal(readSet(l),null)
  }
  const seen=new Set()
  for(let i=0;i<100;i++){
   const m=game(pool[0].id,true,i+102)
   assert.equal(new Set(m.exam).size,13)
   const counts=Object.fromEntries(Object.keys(courses[key]).map(s=>[s,0]))
   for(const index of m.exam){
    seen.add(index)
    const l=lessons[index]
    assert(pool.includes(l))
    counts[l.group]++
   }
   assert.deepEqual(Object.values(counts).sort(),[3,3,3,4])
  }
  assert.equal(seen.size,24)
 }
 assert.equal(lessons.filter(l=>l.twin).length,14)
 assert.equal(Object.keys(liveReads).length,7)
})
test('Reactive sessions interleave both sides of a decision, without teaching an alternating rhythm',()=>{
 for(const id of Object.keys(liveReads)){
  const orders=new Set()
  for(let seed=3;seed<83;seed++){
   const {exam,readSet:r}=game(id,'read',seed*264487)
   assert.equal(exam.length,6)
   assert(exam.every(n=>r.indices.includes(n)))
   const order=exam.map(i=>r.indices.indexOf(i)).join('')
   for(const n of r.indices)assert(exam.filter(i=>i===n).length>=2)
   assert.doesNotMatch(order,/0000|1111/)
   orders.add(order)
  }
  assert(orders.size>16,id)
 }
})
test('The recommended decision changes with the live cue in each of the seven pairs',()=>{
 // Same intended ball applied to both snapshots of each pair. Compare the
 // tactical half of the mark only. Several plays can still earn good credit.
 const left=[-2.84,10],right=[2.84,10],lob=[-1.71,10,'lob']
 const looks={hold:[left,right],serveOpen:[right,left],pass:[[0,5.8],lob],stay:[left,right],
  middle:[[0,10],[2.2,5.8]],deepVolley:[left,[2.2,5.8]],noSeam:[right,lob]}
 for(const [id,options] of Object.entries(looks)){
  const set=readSet(lessons[byId(id)])
  for(const [n,index] of set.indices.entries()){
   const l=lessons[index],m=game(l.id)
   const s=first(m,l.net?'flat':'top')
   const marks=options.map(([x,depth,shot='top'])=>{
    const intent={...s,shot,f:{...s.f,aim:{x,z:-depth},aimHeight:depth>7?1.7:.6}}
    const r=patternRead(l,intent,s.read)
    assert(r.evidence&&!/NaN|undefined/.test(r.evidence))
    assert.deepEqual(patternRead(l,{...intent,inside:false,returned:true,played:0,
     f:{...intent.f,x1:19,z1:22,blocked:true}},s.read),r)
    return r.strategy+r.choice
   })
   assert(marks[n]>marks[1-n],l.id+' '+marks)
  }
 }
})
test('One serve, two different poach reads. The report separates first choices from misses and late rallies',()=>{
 const m=game('stay','read',214)
 const serve=[],grading=[]
 for(let k=0;k<6;k++){
  serve.push([m.flight.x0,m.flight.x1,m.flight.z1,m.flight.mph])
  const s=first(m,'top',-.81)
  grading.push([m.lesson.id,s.grade.strategy])
  assert.equal(s.slot,0)
  assert.equal(m.review.lesson,lessons.indexOf(m.lesson))
  assert.equal(m.complete,k===5)
  if(!m.complete)m.reset()
 }
 assert(serve.every(s=>s.join()===serve[0].join()))
 const [stay,go]=familyScores(m.reviews,true,m.readSet)
 assert.equal(stay.total+go.total,6)
 assert(stay.score>go.score+22,JSON.stringify(grading))
 const review=m.reviews.find(r=>lessons[r.lesson].id==='go')
 const addition={...review,point:[review.point[0]]}
 const later={...review,point:[...review.point,{...review.point[1],grade:{strategy:25,choice:25}}]}
 const updated=familyScores([...m.reviews.map(r=>r===review?later:r),addition],true,m.readSet)[1]
 assert.deepEqual(updated,{...go,total:go.total+1})
})
test('A replay retains the initial formation, intended volley height and tactical assessment',()=>{
 for(const {id} of lessons){
  const m=game(id),l=m.lesson
  const choice=l.plan==='lob'||l.plan==='defLob'?'lob':l.net||l.intercept?'flat':'top'
  const before=first(m,choice),feed=retryFeed(m.review,1)
  assert.equal(feed.pattern,l)
  const backup=JSON.stringify(feed)
  const trial=new Match({...m.opts,drill:null,seed:feed.seed})
  trial.retry=feed
  trial.reset()
  const after=first(trial,choice)
  assert.deepEqual(after.players,before.players,id)
  assert.deepEqual(after.f.aim,before.f.aim,id)
  if(l.plan==='dip')assert.equal(typeof after.f.aimHeight,'number')
  assert.equal(after.f.aimHeight,before.f.aimHeight)
  assert.deepEqual(after.read,before.read,id)
  assert.deepEqual(trial.goal.grade,gradeShot(before),id)
  assert.equal(JSON.stringify(feed),backup)
 }
})
test('A lob or dip intercepted before the bounce can earn a tactical target but never fake placement',()=>{
 const l=lessons[byId('lob')],m=game('lob'),s=first(m,'lob')
 const struck={...s,returned:true,played:.17,f:{...s.f,blocked:false}}
 const reply={side:-1,slot:1,contact:{high:true,volley:true},at:{x:-1.8,y:2.2,z:-8.6}}
 assert(forcedRetreat(l,struck,reply))
 assert.equal(gradeShot(struck).place,null)
 for(const change of [{side:1},{slot:7},{at:{...reply.at,z:-5}},{at:{...reply.at,x:6}},{contact:{high:false}}])
  assert(!forcedRetreat(l,struck,{...reply,...change}))
 for(const change of [{shot:'flat'},{returned:false},{played:99},{f:{...struck.f,blocked:true}}])
  assert(!forcedRetreat(l,{...struck,...change},reply))
 const target=lessons[byId('feet')],foot={side:-1,slot:3,contact:{volley:true},at:{x:2.2,y:.46,z:-5.2}}
 assert(forcedLowVolley(target,{...struck,shot:'top'},foot))
 assert(!forcedLowVolley(target,struck,{...foot,at:{...foot.at,y:1.3}}))
})
