import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mouse,send,gesture,shapes,result} from '../scripts/stroke-input.mjs'
import {Match,STEP} from '../src/match.js'
import {roster} from '../src/roster.js'
import {rhythmOf} from '../src/movement.js'
import {heldInput,inputFromSeat} from '../src/wire.js'
const tick=(m,input,until)=>{m.step(STEP,input.read(m,until));input.consume()}
const players=id=>[id,(id+1)%11]
const training=id=>new Match({players:players(id),seed:id,drill:'tactics',lesson:0})
test('A held preparation, stationary jitter and a release pause do not change a deliberate stroke',()=>{
 for(const height of [375,900,1440])for(const hz of [24,60,250,1000])for(const dir of [-1,1])for(const shape of shapes){
  const controls=mouse(undefined,height)
  const options={height,hz,dir}
  const a=result(controls,gesture(shape,options))
  const b=result(controls,gesture(shape,{...options,hold:550,wobble:1.65,pause:215}))
  assert.equal(b.g.type,shape[0],shape[1]+' at '+hz+' Hz')
  assert.equal(a.g.swing,b.g.swing)
  assert.equal(a.aim.z,b.aim.z)
  assert.ok(Math.abs(a.g.tempo-b.g.tempo)<.13,shape[1]+' at '+hz+' Hz')
  assert.equal(controls.hands[0].down.size,0)
 }
})
test('Movement at 120 Hz gets the same button edges at any render frequency',()=>{
 const reference=[]
 for(const hz of [24,30,60,90,120,144,165]){
  const m=training(3),input=mouse(m),trace=[]
  const seq=gesture(shapes[3],{hold:487,hz:250,wobble:1.6})
  const start=m.indicator*1000-188-seq.at(-1).timeStamp
  for(const e of seq)e.timeStamp+=start
  m.waiting=false
  let i=0
  for(let frame=1;frame<hz*3&&m.rally===1;frame++){
   const end=1000*frame/hz
   while(seq.length&&seq[0].timeStamp<=end)send(input,seq.shift())
   while((i+1)*STEP*1000<=end+1e-7&&m.rally===1){
    const o=input.read(m,(i+1)*STEP*1000)
    if(o[0].press||o[0].release)trace.push([i,o[0].press,o[0].release])
    m.step(STEP,o);i++;input.consume()
   }
  }
  assert.equal(trace.length,2)
  assert.equal(m.flight.contact.kind,'top')
  assert.ok(m.flight.contact.perfect)
  trace.push(m.flight.aim,m.flight.launch)
  if(!reference.length)reference.push(...trace)
  else assert.deepEqual(trace,reference)
 }
})
test('A held return survives the opponent’s service motion and never repeats itself',()=>{
 for(const {i} of roster){
  const m=new Match({players:players(i),seed:i})
  m.score.pts[0]=1;m.reset()
  const input=mouse(m),seq=gesture(shapes[1])
  assert.equal(m.active,m.me)
  while(m.phase==='serve'&&m.clock<4)tick(m,input)
  send(input,seq[0])
  while(m.phase==='toss'&&m.clock<5)tick(m,input)
  assert.equal(m.phase,'live')
  tick(m,input)
  assert.ok(m.me.charge?.held)
  assert.equal(input.read(m)[0].press,null)
  input.consume()
  assert.equal(input.buffer[0],null)
 }
})
test('An early tap outside the buffer expires. A return lob stays a lob during the opponent’s toss.',()=>{
 const m=new Match({seed:11})
 m.score.pts[0]=1;m.reset()
 const input=mouse(m)
 while(m.phase==='serve'&&m.clock<4)tick(m,input)
 for(const e of gesture(shapes[0]))send(input,e)
 tick(m,input)
 assert.equal(input.buffer[0],null)
 while(m.indicator>.18&&m.clock<5)tick(m,input)
 for(const e of gesture(shapes[4]))send(input,e)
 tick(m,input)
 assert.equal(input.buffer[0].key,'lob')
 while(m.phase==='toss'&&m.clock<5)tick(m,input)
 tick(m,input)
 assert.equal(m.me.charge?.type,'lob')
 assert.equal(m.me.charge.held,false)
})
test('Lost capture, cancellation or blur clears an uncommitted swing, including its network edge',()=>{
 for(const reason of ['pointercancel','lostpointercapture','blur']){
  const m=training(1),input=mouse(m),seq=gesture(shapes[6])
  send(input,seq[0]);tick(m,input)
  assert.ok(m.me.charge?.held)
  if(reason==='blur'){input.reset();input.reset()}
  else send(input,{...seq[1],type:reason})
  const edge=inputFromSeat(input.read(m)[0],1)
  assert.equal(edge.cancel,true)
  heldInput(edge)
  assert.ok(!edge.cancel)
  tick(m,input)
  assert.equal(m.me.charge,null)
  assert.equal(input.buffer[0],null)
  assert.equal(input.hands[0].down.size,0)
  while(m.phase==='live'&&m.clock<4)tick(m,input)
  assert.equal(m.rally,1)
 }
})
test('Changing spin after release never redirects a toss, on either serve',()=>{
 for(const {i,d} of roster)for(const second of [true,false])for(const shot of ['top','slice']){
  const a=new Match({players:players(i),seed:i}),b=new Match({players:players(i),seed:i})
  for(const m of [a,b]){
   if(second)m.reset(true)
   m.step(STEP,[{press:'flat',held:true}])
  }
  while(a.phase==='toss'){
   const change=a.indicator<rhythmOf(a.me.d,second).release-.04
   a.step(STEP,[{held:true}])
   b.step(STEP,[{held:true,gesture:change?{swing:true,type:shot}:null}])
   assert.deepEqual(a.ball,b.ball)
  }
  assert.equal(b.flight.contact.kind,shot==='top'?'kick':'slice')
 }
})
