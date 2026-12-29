import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {inputFromSeat} from '../src/wire.js'
import {gesture,send,shapes,mouse} from '../scripts/stroke-input.mjs'
import {fromBall,pickAim,aimAt,pointerAim,onIncoming,canSwingHere} from '../src/placement.js'
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' != '+y)
const caseFor=(lesson=0)=>{
 const m=new Match({players:[0,1,6,5],seed:54,mode:'solo',drill:'tactics',lesson})
 const input=mouse(m,780)
 m.waiting=false
 const a=input.app
 a.pref.ballAim=a.pref.hints=true
 a.inputs=input
 a.view={match:m,width:innerWidth,height:innerHeight,screenBall:{x:innerWidth*.52,y:innerHeight*.46}}
 return {m,input,a}
}
test('Return the diagonal to its source and independently offset either axis in every aspect ratio',()=>{
 for(const [w,h] of [[1366,768],[844,390],[390,844],[320,568],[1920,1080]]){
  for(const x of [.24,.5,.78])for(const z of [.25,.47,.73])for(const from of [-.76,0,.76]){
   const marker={x:w*x,y:h*z},at=(dx,dy)=>fromBall(marker.x+dx,marker.y+dy,w,h,marker,from)
   assert.deepEqual(at(-10,11),{x:from,z:0})
   assert.ok(at(-63,0).x<from&&at(63,0).x>from)
   assert.ok(at(0,-54).z<0&&at(0,54).z>0)
   close(at(37,50).x,at(37,0).x);close(at(-60,-52).z,at(0,-52).z)
   assert.deepEqual(at(w,h),{x:1,z:1})
   assert.deepEqual(at(-w,-h),{x:-1,z:-1})
   let prev=-1
   for(let k=0;k<w;k+=2){
    const cur=at(k-marker.x,0)
    assert.ok(cur.x>=prev&&cur.x<=1)
    prev=cur.x
   }
  }
 }
})
test('The very first rendered ball owns the shot despite motion, frame batching and swing direction',()=>{
 for(const lesson of [0,2,5,8,10,11])for(const i of [1,2,5])for(const dir of [-1,1]){
  const {m,input,a}=caseFor(lesson)
  const x0=m.flight.x0,max=m.aim(m.me,'flat',1,0,true).x
  const samples=gesture(shapes[i],{x:.52,y:.46,height:780,dir,hz:120,hold:120})
  send(input,samples.shift())
  a.view.screenBall={x:117,y:320}
  const held=input.read(m)
  const lock={...held[0].aim}
  close(lock.x*max,Math.max(-max,Math.min(max,x0)))
  close(lock.z,0)
  m.step(STEP,held);input.consume()
  while(m.indicator>.15&&m.rally<2){m.step(STEP,input.read(m));input.consume()}
  for(const ev of samples)send(input,ev)
  const ready=input.read(m)
  assert.deepEqual(ready[0].aim,lock)
  assert.equal(ready[0].gesture.type,shapes[i][0])
  m.step(STEP,ready);input.consume()
  const intent=m.preview(m.me)
  for(let j=0;j<60&&m.rally===1;j++){m.step(STEP,input.read(m));input.consume()}
  assert.equal(m.rally,2)
  close(m.flight.aim.x,intent.x);close(m.flight.aim.z,intent.z)
 }
})
test('A press on the little court resolves safely on both halves for serves, volleys, drives and overheads',()=>{
 for(const lesson of [0,1,8,10]){
  const {m,a}=caseFor(lesson)
  for(const serve of [false,true]){
   if(serve){m.phase='serve';m.server=m.me.slot}
   const spot=serve?(x,z)=>m.serviceSpot(x,z):(x,z)=>m.aim(m.me,'flat',x,z,true)
   a.view.aimMap={serve,s:7,x:75,net:172}
   for(const side of [1,-1])for(const x of [-1,-.39,0,.55,1])for(const y of [-1,-.29,0,.39,1]){
    m.lane=side
    const world=spot(x,y)
    const n=aimAt(spot,world.x,world.z)
    close(n.x,x);close(n.z,-y)
    const pos=pickAim(a,75+7*world.x,172+7*world.z,innerWidth,innerHeight)
    close(pos.x,x);close(pos.z,-y)
    const guest=inputFromSeat({aim:pos},1)
    close(guest.aim.x,-x);close(guest.aim.z,y)
   }
  }
 }
})
test('A low pass accepts both directions in the thumb zone while leaving the bottom corner for movement',()=>{
 const {a,m}=caseFor()
 for(const [w,h] of [[390,844],[844,390],[320,568],[667,375]]){
  const b=a.view.screenBall={x:.289*w,y:.648*h}
  const swing=(x,y)=>canSwingHere(a,x,y,w,h)
  assert.ok(m.me.plan)
  for(const side of [-1,1])assert.equal(swing(b.x+side*47,b.y+11),true)
  assert.equal(swing(b.x,b.y+77),false)
  b.y=h*.86
  assert.equal(swing(w*.12,b.y),false)
  assert.equal(swing(b.x,b.y),true)
  assert.equal(swing(b.x+48,b.y),true)
  a.pref.ballAim=false
  assert.equal(swing(b.x+48,b.y),false)
  a.pref.ballAim=true
 }
})
test('A direct hit takes priority over controls and inset. Absolute aim remains selectable.',()=>{
 const {a}=caseFor()
 a.view.screenBall={x:93,y:630}
 assert.equal(onIncoming(a,90,626),true)
 assert.equal(onIncoming(a,64,580),false)
 a.pref.ballAim=false
 assert.equal(onIncoming(a,90,626),false)
 assert.deepEqual(pickAim(a,90,626,innerWidth,innerHeight),pointerAim(90,626,innerWidth,innerHeight))
})
