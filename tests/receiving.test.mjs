import test from 'node:test'
import assert from 'node:assert/strict'
import {roster} from '../src/roster.js'
import {returnStation,returnBase} from '../src/receiving.js'
import {serveSpeed,paceBands} from '../src/strokes.js'
import {BASE,W} from '../src/physics.js'
import {Match,STEP} from '../src/match.js'
import {mouse,gesture,result,shapes,send} from '../scripts/stroke-input.mjs'
import {swingCall} from '../src/gestures.js'
import {nameOf} from '../src/review.js'
import {inputFromSeat} from '../src/wire.js'
test('Returners cover both sides of the service box from individual baseline depths',()=>{
 for(const p of roster)for(const server of roster)for(const lane of [1,-1])for(const second of [false,true]){
  const solo=returnStation(p,server,false,lane,second),pair=returnStation(p,server,true,lane,second)
  const feet=(solo.z-BASE)/.3048
  assert.equal(pair.z,solo.z)
  if(p.i===2)assert(feet>=2&&feet<=4)
  else if(p.i===10&&!second)assert(feet>2)
  else assert(feet>1&&feet<=2)
  assert(solo.x*lane>2.75&&solo.x*lane<3.26)
  assert(pair.x*lane>solo.x*lane&&pair.x*lane<W)
  assert(solo.yaw*lane*p.hand>0)
  if(second)assert(solo.z<returnStation(p,server,false,lane,false).z)
 }
})
test('Ready feet stay planted before the split, then release as the player takes off',()=>{
 assert.equal(returnBase({receive:1,split:0}),1)
 assert.equal(returnBase({receive:1,split:.218}),1)
 assert(returnBase({receive:1,split:.15})<.6)
 assert.equal(returnBase({receive:1,split:.092}),0)
 assert.equal(returnBase({receive:.73,split:0}),0)
 for(const d of roster){
  const m=new Match({seed:d.i+1,players:[d.i,(d.i+1)%11]})
  m.score.pts[0]=1;m.reset()
  assert.equal(m.me,m.active)
  const x=m.me.x,z=m.me.z
  for(let i=0;i<48;i++)m.step(STEP,[{}])
  assert.equal(m.me.x,x);assert.equal(m.me.z,z)
  m.serveAim=.9;m.serveDepth=.3
  m.step(STEP,[{}])
  assert.equal(m.me.x,x)
  for(let i=0;i<26;i++)m.step(STEP,[{x:1}])
  assert(m.me.x>x+.04,'allow a pre-serve shade')
 }
})
test('Speed and travel control power with a short, stationary takeback or a long one',()=>{
 for(const height of [375,900])for(const hz of [24,60,125,500]){
  const input=mouse(undefined,height)
  const swing=(duration,length,hold=0,pause=0)=>result(input,gesture(['flat','speed',duration,length,0,0],{height,hz,hold,pause})).g.power
  assert(swing(115,1)>swing(310,1))
  assert(swing(150,1.4)>swing(150,1))
  assert.equal(swing(100,0,1450),.18)
  assert(Math.abs(swing(140,.96,980,230)-swing(140,.96))<.048)
  for(const shape of shapes){
   const a=result(input,gesture(shape,{height,hz}))
   for(const j of [4,7,38,41]){
    const b=result(input,gesture(shape,{height,hz,hold:580,wobble:1.9,drift:3,pause:190,seed:hz*j+1}))
    assert.equal(b.g.type,a.g.type)
    assert(Math.abs(a.g.power-b.g.power)<.09,shape[1]+' at '+hz+' Hz')
   }
  }
 }
})
test('Serve effort changes the ball inside the selected server’s speed range',()=>{
 for(const d of roster)for(const second of [false,true])for(const kind of ['flat','slice','kick']){
  const {lo,hi}=paceBands(d)[second?3:2]
  const mph=x=>serveSpeed(d,second,true,()=>.5,kind,x)
  assert(mph(.18)<mph(.81))
  assert(mph(.18)>=lo&&mph(1)<=hi)
 }
})
function hit(lesson,shape,y,{player=0,dir=1,seed=43,x=.39}={}){
  const m=new Match({players:[player,(player+7)%roster.length],mode:'solo',drill:'tactics',lesson,seed,auto:true})
  m.waiting=false
  const input=mouse(m),seq=gesture(shape,{x,y,dir,hz:125})
  const start=m.indicator-.112-seq.at(-1).timeStamp*.001
  for(const e of seq)e.timeStamp+=1000*start
  for(let k=0;k<320&&m.rally===1;k++){
   while(seq.length&&seq[0].timeStamp<=(k+1)*1000*STEP)send(input,seq.shift())
   const o=input.read(m)
   if(o[0].gesture)assert.deepEqual(inputFromSeat(o[0],1).gesture,o[0].gesture)
   m.step(STEP,o);input.consume()
  }
  assert.equal(m.rally,2)
  return m.flight
}
test('Bending the middle of the same horizontal path changes spin and volley touch while keeping the target',()=>{
 for(const lesson of [0,8])for(const p of roster)for(const dir of [-1,1]){
  const samples=[-.24,0,.24].map(bend=>hit(lesson,['','',146,.84,0,bend],.42,{player:p.i,x:.36,dir,seed:32}))
  const [lift,level,cut]=samples
  assert.deepEqual(lift.aim,level.aim)
  assert.deepEqual(lift.aim,cut.aim)
  assert.equal(lift.contact.power,cut.contact.power)
  assert(lift.rpm>level.rpm&&level.rpm>cut.rpm)
  if(lesson===8){
   assert(lift.rpm<0)
   assert.deepEqual(samples.map(f=>f.shot),['volley','volley','volley'])
  }else{
   assert(lift.rpm>0&&cut.rpm<0)
   assert.deepEqual(samples.map(f=>f.shot),['top','flat','slice'])
  }
 }
})
test('A shallow feathered cut drops. A firm cut slices. High balls and volleys pick the stroke.',()=>{
 const drop=['slice','short',205,.25,-.31,0],chop=shapes[5]
 assert.equal(hit(0,drop,.818).shot,'drop')
 assert.equal(hit(0,drop,.46).shot,'slice')
 assert.equal(hit(0,chop,.818).shot,'slice')
 const volley=hit(8,chop,.5)
 assert.equal(volley.shot,'volley')
 const punch=hit(8,shapes[1],.5),lift=hit(8,shapes[2],.5)
 assert(volley.rpm<punch.rpm&&punch.rpm<lift.rpm&&lift.rpm<0)
 const label=f=>nameOf({f,shot:f.shot,stroke:f.contact.stroke,contact:f.contact})
 assert.equal(label(volley),'Cut volley')
 assert.equal(label(punch),'Punch volley')
 assert.equal(label(lift),'Lift volley')
 assert.equal(label(hit(8,shapes[0],.5)),'Block volley')
 assert.equal(label(hit(8,shapes[4],.5)),'Lob volley')
 assert.equal(label(hit(8,drop,.818)),'Drop volley')
 assert.deepEqual(punch.aim,volley.aim)
 assert.deepEqual(lift.aim,volley.aim)
 assert.equal(hit(8,shapes[4],.5).shot,'lob')
 assert.equal(hit(8,drop,.818).shot,'drop')
 assert.equal(hit(10,chop,.5).shot,'smash')
 const high=hit(10,shapes[4],.5)
 assert.equal(high.shot,'smash')
 assert.deepEqual(high.aim,hit(10,shapes[1],.5).aim)
})

test('The same finger path has a clear call in each contact situation',()=>{
 for(const [shape,ground,volley] of [
  ['slice','Slice','Cut volley'],['top','Topspin','Lift volley'],['flat','Flat','Punch volley'],
  ['drop','Drop','Drop volley'],['lob','Lob','Lob volley']
 ]){
  assert.equal(swingCall({},shape),ground)
  assert.equal(swingCall({volley:true},shape),volley)
  assert.equal(swingCall({high:true,volley:true},shape),'Overhead')
 }
})
