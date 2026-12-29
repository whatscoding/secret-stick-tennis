import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3} from 'three'
import {CourtView} from '../src/view.js'
import {B,JOINTS} from '../src/model.js'
import {positionBody} from '../src/skeleton.js'
import {Match,STEP} from '../src/match.js'
import {roster} from '../src/roster.js'
import {Film} from '../src/replay.js'
import {splitAction} from '../src/split.js'
import {pack,decode,showFrame} from '../src/wire.js'

test('A 30 Hz room stream preserves a single split and its landing',t=>{
 let worst=0,flashes=0,splits=0,missed=0,checked=0
 for(const d of roster){
  const opts={mode:'solo',players:[(d.i+2)%11,d.i],connected:true}
  const server=new Match({...opts,seed:d.i+20,aiOnly:true}),client=new Match(opts)
  let prev=null,ref=[],after=0
  for(let i=0;i<680;i++){
   server.step(STEP)
   const p=server.actors[1]
   if(server.phase==='live')after++
   const beat=splitAction(p,0)
   ref.push({beat,split:p.split,absorb:p.absorb})
   if(i%4)continue
   const next=decode(JSON.parse(JSON.stringify(pack(server,i,[],!i))),0,client,prev)
   if(prev)for(let j=i-3;j<i;j++){
    showFrame(client,prev,next,j,false)
    const a=client.actors[1],r=ref[j],shown=splitAction(a,0)
    checked++
    if(!r.split&&shown.rise>.004)flashes++
    if(r.beat.rise>.002)splits++
    if(r.absorb>.125&&a.absorb<=.125)missed++
    worst=Math.max(worst,Math.abs(shown.rise-r.beat.rise))
   }
   prev=next
   if(after>=46)break
  }
 }
 t.diagnostic([checked+' samples',splits+' in flight',flashes+' early hops',missed+' missed landings',Math.round(worst*1000)+' mm worst lift error'].join(', '))
 assert(splits>110)
 assert.equal(flashes,0)
 assert.equal(missed,0)
 assert(worst<.002)
})

test('Footwork pins the actual receiver, clears the replay rail and never changes the point',t=>{
 const rig=Array.from({length:JOINTS},()=>new Matrix4())
 let hits=0,samples=0,worst=0,who=''
 for(const d of roster)for(const mode of ['solo','duo']){
  const players=[d.i+2,d.i,d.i+4,d.i+7].map(k=>k%roster.length)
  const m=new Match({mode,players,aiOnly:true,auto:true,seed:d.i+76})
  const f=new Film()
  for(let i=0;i<2400;i++){
   m.step(STEP)
   f.take(m)
   if(m.phase==='fault'){f.next();continue}
   if(m.phase==='break'&&m.timer>.27)break
  }
  if(!f.play()||!f.marks.length)continue
  const state=JSON.stringify([m.actors,m.score,m.ball,m.clock])
  const screens=[[1920,1080],[844,390],[568,320],[390,844],[320,568]].map(([width,height])=>Object.assign(Object.create(CourtView.prototype),{width,height,camera:new PerspectiveCamera(40,width/height,.05,135),options:{motion:true},venue:{track(){}},initial:true,match:m,film:f}))
  for(const [idx,mark] of f.marks.entries()){
   f.watchFeet(mark)
   assert(!f.paused&&f.feet)
   const receiver=f.footPlayer
   assert(receiver&&receiver.side===-mark.p.side)
   const reply=f.marks[idx+1]
   if(reply){
    assert.equal(receiver.slot,reply.slot)
   }
   if(idx===0&&mark.stroke==='serve'){
    f.seek(mark.time+.055)
    assert.equal(f.footCue,'Split step')
    f.seek(mark.time+.151)
    assert(['Landing','Push off','Set'].includes(f.footCue),f.footCue)
   }
   hits++
   for(let k=-32;k<=150;k+=5){
    const pose=f.seek(mark.time+k*STEP),p=f.footPlayer
    assert.equal(p.slot,receiver.slot)
    const {s,h,sc}=positionBody(p,pose,rig)
    for(const view of screens){
     view.pointCamera(pose,STEP,true)
     for(let leg=0;leg<2;leg++){
      const q=new Vector3(0,-.085,-.138).applyMatrix4(rig[B.foot+leg])
      const xy=view.project({x:p.x+q.x*sc*h*s,y:q.y*sc,z:p.z+q.z*sc*s})
      const margin=view.height-xy.y
      const error=(view.width<=570&&view.height>420?101:view.height<=425?59:75)-margin
      if(error>worst){worst=error;who=[p.d.short,view.width,view.height,mark.stroke,k].join(' ')}
      samples++
     }
    }
   }
   f.jump(idx);assert(f.feet&&f.paused&&f.index===mark.index)
   f.showPath()
   assert(f.trace&&f.mode===2)
  }
  assert.equal(JSON.stringify([m.actors,m.score,m.ball,m.clock]),state)
 }
 t.diagnostic([hits+' shots',samples+' projections',worst.toFixed(1)+' px worst overlap '+who].join(' · '))
 assert(hits>40)
 assert(worst<1,who+' bar overlap '+worst)
})
