import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PadRoom} from '../live/pair.mjs'
import {Wrist,strokeAim} from '../src/wrist.js'

test('wrist pad rejects idle handling, interruptions and implausible flicks',()=>{
 const r=new Wrist(),still={alpha:2,beta:-1,gamma:1}
 let t=0
 for(;t<600;t+=16)r.read(still,t)
 assert(r.ready)
 for(let i=0;i<3600;i++){
  const v=r.read({alpha:15*Math.sin(t),beta:4,gamma:17},t+=17)
  assert(!v)
 }
 assert(r.arm(t))
 assert.deepEqual(r.read(still,t+=480),{cancel:true})
 assert(r.arm(t))
 assert.deepEqual(r.read({...still,gamma:901},t+=17),{cancel:true})
 assert(!r.stroke)
})
test('a learned forehand works with either hand, for both sensor conventions',()=>{
 for(const hand of [-1,1])for(const dir of [-1,1])for(const dt of [8.3,16.7,33.3]){
  const r=new Wrist(hand)
  let t=0
  for(;t<650;t+=dt)r.read({alpha:0,beta:0,gamma:0},t)
  function move(x,y){
   assert(r.arm(t))
   for(let j=0;j<32;j++){
    const state=r.read({alpha:x*.43*dir,beta:y,gamma:x*dir},t+=dt)
    if(state)return state
   }
   assert.fail('unrecognized')
  }
  assert(move(195,4).learned)
  for(let i=0;i<10;i++){
   const fore=move(171,6),back=move(-160,74)
   assert.equal(fore.wing,1);assert.equal(fore.type,'flat')
   assert.equal(back.wing,-1);assert.equal(back.type,'top')
   assert.equal(move(-156,-140).type,'slice')
  }
 }
 assert.deepEqual(strokeAim(.5,.5),{x:0,z:0})
})
class Peer{
 constructor(create){this.readyState=1;this.create=create;this.handlers={};this.messages=[]}
 on(k,f){this.handlers[k]=f}
 send(s){this.messages.push(JSON.parse(s))}
 close(){this.readyState=3;this.handlers.close()}
 put(...msg){this.handlers.message(JSON.stringify(msg),false)}
}
test('a phone must match the screen. Commands expire on a change of point and either socket closing revokes the pair',()=>{
 const now=performance.now(),room=new PadRoom('test',now),host=new Peer(true),mobile=new Peer(false)
 assert(!room.join(mobile,now));assert(room.join(host,now));assert(!room.join(new Peer(true),now))
 assert(room.join(mobile,now));assert(!room.join(new Peer(false),now))
 mobile.put('request','2457');host.put('allow','0000');assert(!room.claimed)
 mobile.put('key',1,1,'ignite');assert.equal(host.messages.length,2)
 host.put('allow','2457');assert(room.claimed)
 host.put('hud',2,'set',3,false,-1,false,'extra');assert.equal(mobile.messages.at(-1).length,7)
 const n=host.messages.length
 mobile.put('key',2,1,'ignite')
 mobile.put('key',3,2,'start')
 mobile.put('key',4,2,'up','flat',0,0,100,.5,1,0,0,1,true)
 assert.equal(host.messages.length,n)
 mobile.put('key',5,2,'ignite');mobile.put('key',5,2,'ignite')
 assert.equal(host.messages.length,n+1)
 mobile.close();assert.equal(host.readyState,3)
 assert(!room.join(new Peer(false),now+1))
})
test('expired and declined phone links do not grant control',()=>{
 const now=performance.now(),r=new PadRoom('test',now),host=new Peer(true),p=new Peer(false)
 assert(r.join(host,now));assert(r.join(p,now))
 p.put('request','1267');host.put('deny','1267')
 assert.equal(p.readyState,3);assert.equal(r.code,null)
 assert(!r.join(new Peer(false),now+160000))
 r.tick(now+160000);assert(r.over)
})

test('a calibrated motion controller re-arms on each ball without requiring a new tap or a quick reaction',()=>{
 for(const hz of [30,50,60,90,120]){
  const w=new Wrist(),every=1000/hz
  let clock=0
  const sample=(x=0,y=0)=>w.read({alpha:.42*x,beta:y,gamma:.9*x},clock+=every,w.calibrated)
  for(let i=0;i<hz;i++)sample()
  assert(w.arm(clock))
  let teach
  for(let i=0;i<10&&!teach;i++)teach=sample(185)
  assert(teach.learned)
  for(let k=0;k<40;k++){
   // Simulate over two seconds of idle poses before each moving stroke.
   for(let j=0;j<2.1*hz;j++)assert.equal(sample(14*Math.cos(j*.4),5*Math.sin(j*.9)),undefined)
   const sign=k%2?1:-1
   const pace=[88,123,186,254][k%4]
   let val
   for(let i=0;i<Math.ceil(.17*hz)&&!val;i++)val=sample(pace*sign,k%2?-pace*.64:0)
   assert.equal(val?.type,k%2?'slice':'flat')
   assert.equal(val?.wing,sign)
  }
 }
})
test('phone feedback is game-authored and never accepts arbitrary data from another client',()=>{
 const r=new PadRoom('xy',0),tv=new Peer(true),pad=new Peer(false)
 r.join(tv,0);r.join(pad,1)
 pad.put('request','0008');tv.put('allow','0008')
 tv.put('hud',5,'go',3,false,1)
 tv.put('receipt',5,'hit','top',93,'extra')
 assert.deepEqual(pad.messages.at(-1),['receipt',5,'hit','top',93])
 const n=tv.messages.length
 pad.put('receipt',5,'hit','top',93)
 pad.put('key',2,4,'up','top',0,0,1,1,1,1,1,1,true)
 assert.equal(tv.messages.length,n)
 assert.equal(pad.messages.at(-1)[2],'late')
})


test('the TV dial and controller use the same transit-adjusted cue without altering ordinary input', async()=>{
 const {phoneCue,swingCue,SERVE_MARK,cueWindow,releaseWindow}=await import('../src/timing.js')
 const p={side:1,z:11,plan:{t:1}}
 const m={opts:{guided:true},serving:p,me:p,phase:'toss',duration:1.12}
 for(const ms of [0,20,70,145,410]){
  const cue=phoneCue(m,ms,ms)
  m.phase='toss'
  m.serveStep=cue.serve-.01;assert.equal(swingCue(m,cue),'')
  m.serveStep=cue.serve+.001;assert.equal(swingCue(m,cue),'CONTACT')
  assert.equal(swingCue(m),'')
  assert(cue.serve>SERVE_MARK-.19)
  Object.assign(m,{phase:'live',ball:{z:7},active:p,indicator:cue.rally+.01})
  assert.equal(swingCue(m,cue),'')
  m.indicator=cue.rally-.005;assert.equal(swingCue(m,cue),'SWING')
  assert.equal(swingCue(m),'')
  assert(cue.rally>cueWindow(m)&&cue.rally<=.6)
  assert.equal(releaseWindow(m),.325)
 }
})
