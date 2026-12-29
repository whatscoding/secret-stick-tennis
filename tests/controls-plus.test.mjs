import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,STEP} from '../src/match.js'
import {roster} from '../src/roster.js'
import {releaseWindow,cueWindow} from '../src/timing.js'
import {cpuStyle} from '../src/rally.js'
import {allShapes,compareSides} from '../scripts/mirror-sim.mjs'
import {exchange} from '../scripts/side-sim.mjs'
import {splitCheck} from '../scripts/split-check.mjs'
import {beforePush,splitAction,splitDelay} from '../src/split.js'

test('mirroring a swipe on either wing preserves spin, speed, aim and landing at both ends',()=>{
 for(const id of [0,5,6,10])for(const feed of [-1,1])for(const seat of [0,1])
 for(const lesson of [0,4,8])for(const shape of allShapes){
  const o={id,lesson,feed,seat,shape,hz:125,height:820,seed:310+id+lesson,x:seat?.615:.385}
  const {a,b,err,drift}=compareSides(o)
  assert.deepEqual(err,[],JSON.stringify(o))
  assert.ok(drift<.00001)
  assert.equal(a.wing,feed*roster[id].hand)
  assert.equal(b.wing,a.wing)
 }
})
test('a deliberate preparation respects handedness, keeps aim and yields to an unreachable crossover',()=>{
 let switched=0,blocked=0,smash=0
 for(const d of roster)for(const side of [-1,1])for(const lesson of [0,1,2,4,8,10]){
  const {g,wing,step,initial,stroke,blocked:fallback,aim}=exchange({id:d.i,side,lesson,wire:true})
  assert.ok(stroke&&step<.052)
  if(lesson===10){
   assert.equal(g.setSide,undefined)
   assert.equal(stroke,'smash')
   smash++
   continue
  }
  assert.equal(g.setSide,side)
  assert.ok(Math.abs(aim.x+.02/.354)<1e-5)
  if(fallback){blocked++;continue}
  assert.equal(wing,d.hand*side)
  if(wing!==initial)switched++
 }
 assert.ok(switched>5&&blocked>5&&smash===2*roster.length)
})
test('every receiver dips, clears the surface, lands on bent knees and pushes after contact',()=>{
 for(const d of roster)for(const second of [false,true])for(const cpu of [false,true]){
  const {values:v,track}=splitCheck(d.i,second,cpu)
  const label=d.short+' '+JSON.stringify(v)
  assert.ok(v.dip>.008&&v.sink>.035,label)
  assert.ok(v.takeoff>=-.055&&v.takeoff<0,label)
  assert.ok(v.floor>-.002&&v.peak>.016&&v.peak<.038,label)
  assert.ok(Math.abs(v.land-splitDelay(d))<.012,label)
  assert.ok(v.push>=v.land+.019&&v.push<(cpu?.342:.195),label)
  assert.ok(track.every(f=>f.t>v.land||f.speed<.01),label)
  const jump=track.reduce((max,f,i)=>i&&f.t>-.04&&f.t<=.16?
   Math.max(max,...f.feet.map((v,j)=>v.distanceTo(track[i-1].feet[j]))):max,0)
  assert.ok(jump<.035,label+' foot discontinuity '+jump)
  assert.equal(beforePush({vx:3,vz:0,split:.08}),0)
  assert.ok(splitAction({split:.08,d},.92).rise<.005)
 }
})
test('reversing the stick on an incoming shot stays a grounded cut through zero velocity',()=>{
 const m=new Match({players:[8,5],auto:false,seed:4,drill:'rally'})
 const p=m.me
 m.step(STEP);m.step(STEP,[{press:'flat',release:'flat'}])
 for(let k=0;k<300&&!(m.rally===1&&m.timer>.39);k++)m.step(STEP)
 let crossing=false
 for(let i=0;i<=76;i++){
  const x=i<17?.27:i<38?1:-1
  m.step(STEP,[{x,stick:true}])
  if(i===37)assert.ok(p.vx>4)
  if((p.split||p.absorb)&&Math.abs(p.vx)<.5){
   assert.ok(p.checkStep);assert.equal(beforePush(p),0)
   assert.equal(splitAction(p,0).rise,0)
   crossing=true
  }
 }
 assert.equal(m.rally,2)
 assert.ok(crossing && p.vx<-2.1)
 for(let i=0;i<32;i++)m.step(STEP)
 assert.equal(p.checkStep,false)
})
test('difficulty is independent of contact assist and never adjusts a human teammate',()=>{
 const states=[0,1,2].map(cpu=>new Match({cpu,mode:'duo',players:[6,1,10,5],guided:true,humans:[0,2]}))
 const [e,n,h]=states.map(m=>cpuStyle(m,m.actors[1]))
 assert.ok(e.read>n.read&&n.read>h.read)
 assert.ok(e.spread>n.spread&&n.spread>h.spread)
 for(const slot of [0,2]){
  assert.deepEqual(cpuStyle(states[0],states[0].actors[slot]),cpuStyle(states[2],states[2].actors[slot]))
 }
 for(const m of states)assert.equal(releaseWindow(m),.325)
 const fallback=new Match({cpu:'easy',guided:false,connected:true})
 assert.equal(fallback.opts.cpu,1)
 assert.equal(releaseWindow(fallback),.205)
 fallback.inputLead=.075
 assert.ok(Math.abs(cueWindow(fallback)-.28)<1e-7)
})
