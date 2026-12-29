import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP} from '../src/match.js'
import {poseState} from '../src/replay.js'
import {positionBody} from '../src/skeleton.js'
import {B,JOINTS} from '../src/model.js'
import {equipment} from '../src/gear.js'
import {Matrix4,Quaternion,Vector3} from 'three'

// Successful live returns with the largest angular step, preparation speed
// or follow-through speed for each wing. Keep the serve, footwork and
// decision timing in the loop, which an isolated animation scrub misses.
const cases=[
 [[107,106,89],[87,101,90]],
 [[123,88,148],[108,128,111]],
 [[71,145,111],[90,133]],
 [[71,122,112],[118,158,131]],
 [[95,78],[77,108,135]],
 [[131,103,113],[152,71,139]],
 [[97,95,89],[77,155,141]],
 [[97,113,80],[77,148,140]],
 [[83,88,95],[77,133,146]],
 [[105,109,124],[137,156,132]],
 [[73,112,78],[79,100,150]],
 [[107,162,73],[118,117,126]]
]

function returnTempo(id,seed){
 const match=new Match({players:[id,(id+3)%cases.length],mode:'solo',stage:seed%4,alt:false,auto:true,seed,format:'quick'})
 match.score.pts[0]=1
 match.reset(false)
 const rig=Array.from({length:JOINTS},()=>new Matrix4())
 const player=match.me
 const frames=[]
 let contact,stroke,last
 for(let tick=0;tick<850;tick++){
  const reply=match.phase==='live'&&match.active===player&&!player.charge&&match.indicator<.144
  match.step(STEP,reply?[{press:'flat',release:'flat'}]:[])
  if(match.phase!=='live'&&contact===undefined)continue
  if(match.rally===2&&contact===undefined){
   contact=tick
   stroke=player.swing?.stroke
  }
  if(match.rally>2||tick-contact>48)break
  const {tip}=positionBody(player,poseState(match),rig)
  const q=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(rig[B.stick]))
  if(last)frames.push({tick,v:last.tip.distanceTo(tip)/STEP,turn:last.q.angleTo(q)*180/Math.PI})
  last={tip,q}
 }
 const window=frames.filter(f=>Math.abs(f.tick-contact)<=48)
 assert.equal(window.length,97,'missing the 800 ms swing window')
 const peak=window.reduce((a,b)=>b.v>a.v?b:a)
 return {stroke,delta:peak.tick-contact,turn:Math.max(...window.map(f=>f.turn))}
}

test('live returns on both wings accelerate into impact and rotate continuously',()=>{
 cases.forEach((wings,id)=>wings.forEach((seeds,wing)=>{
  for(const seed of seeds){
   const key=`player ${id}, seed ${seed}`
   const {stroke,delta,turn}=returnTempo(id,seed)
   assert.equal(stroke,wing?'backhand':'forehand',key)
   assert.ok(Math.abs(delta)<=3,`${key} peaked ${delta} steps from impact`)
   assert.ok(turn<21,`${key} snapped ${turn}° in one frame`)
  }
 }))
})

test('the hoop rounds the planted knee on a low doubles return',()=>{
 for(const [seed,at] of [[795,3061],[471,4225],[3039,4883],[2751,3268]]){
  const match=new Match({seed:seed+3134,mode:'duo',players:[0,3,5,10].map(i=>(seed+i)%12),aiOnly:true,format:'breaker',signatures:false})
  const rig=Array.from({length:JOINTS},()=>new Matrix4())
  const p=match.actors.find(x=>x.d.i===3)
  const frame=equipment[p.d.i]
  let gap=Infinity,count=0
  for(let i=0;i<=at+5;i++){
   match.step(STEP)
   if(match.phase==='break'||match.phase==='fault'){match.skip();continue}
   if(i<at-5)continue
   const swing=p.wind||p.swing
   assert.ok(swing?.returning&&swing.stroke==='forehand')
   positionBody(p,poseState(match),rig)
   const knee=new Vector3().setFromMatrixPosition(rig[B.shin+1])
   for(let y=frame.center-frame.half;y<frame.center+frame.half;y+=.006){
    const half=frame.width((y-frame.center)/frame.half)+(frame.rim||.01)
    for(const x of [-half,half])gap=Math.min(gap,new Vector3(x,y,0).applyMatrix4(rig[B.stick]).distanceTo(knee))
   }
   count++
  }
  assert.equal(count,11)
  assert.ok(gap>.09,`seed ${seed} passed ${(gap*100).toFixed(1)} cm from knee`)
 }
})


test('a shoulder turn or low stretch never flips the elbow into the opposite bend plane',()=>{
 // Andy's return, Vien and Lance holding the throat, then two stretched pickups.
 for(const [seed,id,tick,arm] of [[1875,6,572,1],[74,5,3959,0],[740,11,3543,0],[1885,6,8209,0],[2290,10,6424,0]]){
  const match=new Match({seed:seed+3134,mode:seed%2?'duo':'solo',players:[0,3,5,10].map(i=>(seed+i)%12),aiOnly:true,format:'breaker',signatures:false})
  const rig=Array.from({length:JOINTS},()=>new Matrix4())
  const p=match.actors.find(x=>x.d.i===id)
  let last,count=0,peak=0
  for(let i=0;i<=tick+12;i++){
   match.step(STEP)
   if(match.phase==='break'||match.phase==='fault'){match.skip();last=null;continue}
   if(i<tick-12)continue
   if(!(p.wind||p.swing)){last=null;continue}
   positionBody(p,poseState(match),rig)
   const elbow=new Vector3().setFromMatrixPosition(rig[B.forearm+arm])
   if(last)peak=Math.max(peak,last.distanceTo(elbow))
   last=elbow
   count++
  }
  assert.ok(count>12,'missing the swing in seed '+seed)
  assert.ok(peak<.13,`seed ${seed} elbow moved ${(peak*100).toFixed(1)} cm in one step`)
 }
})
