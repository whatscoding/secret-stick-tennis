import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,STEP} from '../src/match.js'
import {W,BASE,legal} from '../src/physics.js'
import {lessons,forcedLowVolley} from '../src/lessons.js'
import {roster} from '../src/roster.js'
import {pointerAim,recognize,PointerSwing} from '../src/gestures.js'
import {marks,gradeShot,readPlay,coachingReport,practicePick} from '../src/coach.js'

const shot=(x,z,kind,setup={})=>{
 const s={width:W,slot:0,side:1,players:[{slot:0,x:3,z:12,side:1,vx:0,vz:0},{slot:1,x:0,z:-12,side:-1,vx:0,vz:0}],
  contact:{kind,power:.77,pressure:.2,stretch:0,scramble:0,timingCost:0,plant:0,available:.83},
  f:{aim:{x,z:-z},x1:x,z1:-z,length:.88},shot:kind,at:{x:3.8,y:.96,z:12},inside:true,...setup}
 s.read=readPlay(s)
 return s
}
test('A sound choice that misses is distinguished from a poor choice that lands',()=>{
 const s=shot(-2.4,9.7,'top')
 const base=gradeShot(s)
 assert.equal(base.total,100)
 const poor=gradeShot(shot(4,11.74,'flat'))
 assert(poor.strategy<base.strategy&&poor.choice<base.choice)
 assert.equal(poor.place,base.place)
 for(const blocked of [true,false]){
  s.inside=false
  Object.assign(s.f,{x1:5.8,z1:-13,blocked})
  assert.deepEqual(readPlay(s),s.read)
  assert.deepEqual(gradeShot(s).parts,[25,25,0,20])
 }
 s.contact.timingCost=.76;s.contact.plant=1
 assert(gradeShot(s).contact<base.contact)
})
test('a balanced midcourt swinging volley earns full shot credit, with no bonus for a risky drive at the feet',()=>{
 const contact={kind:'top',driveVolley:true,volley:true,power:.9,available:.8,pressure:.25,stretch:.11,scramble:.12}
 const at={x:1.2,y:1.15,z:8.27}
 for(const kind of ['flat','top']){
  const s=shot(-2.98,9.6,kind,{at,contact:{...contact,kind}})
  assert.equal(s.read.code,'driveVolley')
  assert.equal(s.read.choice,25)
  assert.ok(s.read.strategy>21)
  const close=shot(-2.98,4,kind,{at,contact})
  assert.ok(close.read.strategy<s.read.strategy)
  const off=shot(-2.98,9.6,kind,{at,contact:{...contact,stretch:.95}})
  assert.ok(off.read.choice<20)
  const low=shot(-2.98,9.6,kind,{at:{...at,y:.78},contact})
  assert.equal(low.read.code,'lowVolley')
  assert.ok(low.read.choice<12)
 }
})
test('A volley before a landing earns no placement grade, even for projected errors',()=>{
 const s=shot(-2.4,9.7,'top')
 s.f.z1=-14;s.inside=false;s.played=.53;s.returned=true
 const g=s.grade=gradeShot(s)
 assert.deepEqual(g.parts,[25,25,null,20]);assert.equal(g.possible,70)
 s.feed=null
 const p=shot(-2.4,9.7,'top');p.grade=gradeShot(p)
 const points=[{winner:-1,point:[s]},{winner:1,point:[p]},{winner:-1,point:[]}]
 const r=coachingReport(points)
 assert.deepEqual(r.possible,[50,50,30,40]);assert.deepEqual(r.earned,r.possible)
 assert.equal(r.won,1);assert.equal(r.ungraded,1)
})
test('Several high-margin defenses are valid and targets rotate with court end',()=>{
 const x=shot(0,10,'slice'),y=shot(-2.55,9.77,'top')
 assert(x.read.strategy>=23&&x.read.choice===25)
 assert(y.read.strategy>=23&&y.read.choice===25)
 for(const s of [x,y,shot(3.88,8.1,'flat')]){
  const flip=p=>{for(const k of ['x','z','vx','vz','side'])if(k in p)p[k]*=-1}
  flip(s);flip(s.at);flip(s.f.aim);s.players.forEach(flip)
  assert.deepEqual(readPlay(s),s.read)
 }
 const lob=shot(0,10.64,'lob')
 lob.players[1].z=-2.9
 assert.equal(readPlay(lob).code,'pass');assert.equal(readPlay(lob).choice,25)
 const serv=shot(-.76,5.31,'flat');serv.f.serve=true
 assert.equal(readPlay(serv).code,'first')
 serv.second=true;const b=readPlay(serv)
 assert.equal(b.code,'second')
 serv.contact.kind='kick';assert(readPlay(serv).choice>b.choice)
})
test('Mouse gestures distinguish height, cut and curve with one button in either direction at 3 scales',()=>{
 for(const height of [405,820,1440])for(const dir of [-1,1]){
  const d=Math.min(154,Math.max(54,height*.144))
  const motion=(px,b=0,mode=0)=>recognize(px.map(([x,y,t])=>({x:201+x*dir*d,y:237-y*d,t})),height,b,mode)
  const flat=[[0,0,0],[1,.03,131]],kick=[[0,0,0],[.8,.6,105]]
  assert.equal(motion(flat).type,'flat')
  assert.equal(motion(kick).type,'top')
  assert.equal(motion([[0,0,0],[1,-.66,118]]).type,'slice')
  assert.equal(motion([[0,0,0],[.09,.95,236]]).type,'lob')
  assert.equal(motion([[0,0,0],[.04,.94,89]]).type,'top')
  assert.equal(motion([[0,0,0],[.5,-.39,82],[1,0,162]]).type,'top')
  assert.equal(motion([[0,0,0],[.5,.39,82],[1,0,162]]).type,'slice')
  assert.equal(motion([[0,0,0],[.31,-.072,64]]).type,'flat')
  assert.equal(motion([[0,0,0],[.04,0,39]]).swing,false)
 }
 assert.deepEqual(pointerAim(490,514,1000,1000),{x:0,z:0})
 assert.deepEqual(pointerAim(0,0,1000,1000),{x:-1,z:-1})
})
test('All 12 players can execute and score a reply to all 48 situations, in singles or doubles',()=>{
 let tested=0
 for(let lesson=0;lesson<lessons.length;lesson++){
  for(const d of roster){
   const players=[0,2,5,8].map(n=>(n+d.i)%roster.length)
   const m=new Match({players,drill:'tactics',lesson,seed:lesson*99+d.i+1})
   assert(m.waiting&&m.active===m.me&&m.me.plan)
   assert.equal(m.doubles,!!lessons[lesson].doubles)
   assert(legal(m.flight,W)&&!m.flight.blocked)
   const kind=['top','flat','slice','lob','top','slice','top','flat','flat','flat','flat','top','top','top','flat'][lesson]||({lob:'lob',defLob:'lob',smash:'flat',punch:'flat',volley:'flat',block:'slice',chip:'slice'})[m.lesson.plan]||'top'
   const goal=m.lesson.zone
   const x=(goal[0]+goal[1])/2/m.netWidth
   for(let i=0;i<2000&&m.phase!=='break';i++)m.step(STEP,[{press:i?null:kind,position:i===0&&!!m.lesson.intercept,held:true,x,z:-.33}])
   assert.equal(m.phase,'break')
   assert(m.goal?.grade,[d.name,lesson,m.goal?.result].join(' '))
   const g=m.goal.grade
   assert(g.parts.every((q,i)=>q===null&&i===2||Number.isInteger(q)&&q>=0&&q<=marks[i][1]))
   assert(g.total<=g.possible&&g.total>0)
   const pick=practicePick(m.reviews,coachingReport(m.reviews).categories)
   assert.equal(pick.index,1)
   assert.equal(m.review.point[0].grade,null)
   assert.equal(m.review.point[1].grade,g)
   assert.equal(m.review.point[0].feed.actors[0].d.i,d.i)
   tested++
  }
 }
 assert.equal(tested,12*48)
})
test('A mixed set hides the order and cycles through 13 different singles situations',()=>{
 const run=seed=>new Match({drill:'tactics',exam:true,seed}).exam
 assert.equal(run(34).length,13);assert.equal(new Set(run(34)).size,13)
 assert(run(34).every(k=>!lessons[k].doubles))
 assert.deepEqual(run(34),run(34));assert.notDeepEqual(run(34),run(35))
})

test('Making the pair hit up counts for the seam exercise, with placement still ungraded',()=>{
 const l=lessons.find(q=>q.seam)
 const a=shot(-.83,7,'top')
 a.played=.66;a.returned=true
 const opponent={side:-1,contact:{volley:true},at:{x:.52,z:-2.11,y:.76}}
 assert(forcedLowVolley(l,a,opponent))
 assert.equal(gradeShot(a).place,null)
 assert(!forcedLowVolley(lessons[0],a,opponent))
 for(const at of [{x:2.1},{y:1.02},{z:.3}])assert(!forcedLowVolley(l,a,{...opponent,at:{...opponent.at,...at}}))
 assert(!forcedLowVolley(l,a,{...opponent,side:1}))
 assert(!forcedLowVolley(l,a,{...opponent,contact:{high:true}}))
 a.played=a.f.length;assert(!forcedLowVolley(l,a,opponent))
})
test('A dipping shot through two net players is more useful than a sitter at the same angle',()=>{
 const s=shot(-.78,7,'top')
 s.players[1].x=-2.4;s.players[1].z=-3
 s.players.push({slot:3,x:2.4,z:-3.4,side:-1,vx:0,vz:0})
 s.f.aimHeight=.72
 const low=readPlay(s)
 assert.equal(low.code,'twoUp')
 s.f.y1=0;s.f.net={x:2.8,y:2.6};s.f.x1=-5.8
 assert.deepEqual(readPlay(s),low)
 s.f.aimHeight=1.82
 const sitter=readPlay(s)
 assert.ok(sitter.choice<low.choice&&sitter.strategy<low.strategy)
 s.shot='lob';s.f.aim.z=-10.1
 assert.ok(readPlay(s).choice>sitter.choice)
})
