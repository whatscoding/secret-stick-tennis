import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3} from 'three'
import {B,JOINTS} from '../src/model.js'
import {roster} from '../src/roster.js'
import {positionBody} from '../src/skeleton.js'
import {previewPose} from '../src/studio.js'
import {phraseFor} from '../src/sequence.js'
import {sourceBackhand,sampleBackhand,sourceClock} from '../src/backhands.js'
import {Match,STEP} from '../src/match.js'
import {poseState,Film} from '../src/replay.js'
import {pack,decode,showFrame,seated} from '../src/wire.js'

const shots=['standard','return','wide','source','alternate']
const cast=[[11,1,0],[8,23,20]]
const m=Array.from({length:JOINTS},()=>new Matrix4())
const at=(j,y=0)=>new Vector3(0,y,0).applyMatrix4(m[j])
const degrees=180/Math.PI
const rot=j=>new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m[j]))
const chest=()=>Math.atan2(-m[B.torso].elements[2],m[B.torso].elements[0])*degrees
const elbow=()=>at(B.bicep+1).sub(at(B.forearm+1)).angleTo(at(B.forearm+1,-.273).sub(at(B.forearm+1)))*degrees
function get(id,variant,t){
 const {p,state}=previewPose(id,'backhand',t,variant)
 const frame=positionBody(p,state,m)
 return {p,state,frame}
}
test('Every active player has a direct forehand, drive and backhand slice without a shared wrist template',()=>{
 for(const d of roster)for(const stroke of ['forehand','backhand','slice','volley','serve']){
  const {p}=previewPose(d.i,stroke,0)
  const expected=['forehand','backhand','slice'].includes(stroke)
  const clip=phraseFor(p)
  assert.equal(!!clip?.direct,expected,d.short+' '+stroke)
  if(stroke==='backhand'&&cast.some(([id])=>d.i===id))assert.equal(clip,sourceBackhand(d))
  if(expected){
   assert.equal(clip.take,undefined)
   assert.ok(clip.hit.every(Number.isFinite))
  }
 }
})
test('Both source clocks hit their own phase landmarks and bridge hidden racket motion without flips',()=>{
 for(const [id,primary,alternate] of cast)for(const variant of ['source','alternate']){
  const c=sourceBackhand(roster[id],variant)
  assert.equal(c.clip,variant==='source'?primary:alternate)
  assert.equal(c.clock.length,9)
  for(const [ms,u] of c.clock)assert.ok(Math.abs(sampleBackhand(c,ms).u-u)<1e-7)
  const strike=sampleBackhand(c,0)
  assert.equal(strike.u,.62)
  assert.equal(strike.hold,id===11?0:1)
  assert.equal(sampleBackhand(c,c.clock[2][0]).hold,1)
  for(const span of [495,512,620])for(const ms of [-132,0,88,201])assert.equal(sourceClock(c,ms,span),ms)
  let prev
  for(let f=Math.ceil(c.span[0]*.24);f<=Math.floor(c.span[1]*.24);f++){
   const ms=f*1000/240
   const {u,rot:q,row}=sampleBackhand(c,ms)
   assert.ok(Math.abs(q.length()-1)<1e-7)
   assert.ok(new Vector3(0,1,0).applyQuaternion(q).distanceTo(new Vector3(...row.slice(3,6)))<1e-8)
   if(prev){
    assert.ok(u>=prev.u)
    assert.ok(q.angleTo(prev.q)<.245,[c.clip,ms])
   }
   prev={u,q}
  }
 }
})
test('Side-on one-handed extension and open two-handed wrap stay distinct in game and both reference takes',()=>{
 for(const [id] of cast)for(const variant of shots){
  const key=roster[id].short+' '+variant
  for(let f=-8;f<=8;f++){
   const {state,frame}=get(id,variant,f/240)
   if(f===0){
    const {x,y,z}=state.ball
    assert.ok(frame.center.clone().multiplyScalar(frame.sc).distanceTo(new Vector3(x,y,z))<.001,key+' contact')
    assert.ok(id===11?chest()>64:chest()<44,key+' chest')
   }
   if(id===11){
    assert.ok(elbow()>=165&&elbow()<=175,key+' angle '+elbow())
    assert.ok(at(B.palm).z-at(B.hips).z>.31,key+' counterbalance')
   }
  }
  if(id===8){
   for(let f=-60;f<=74;f++){
    get(id,variant,f/240)
    assert.ok(at(B.palm).distanceTo(at(B.stick,.075))<1e-5,key+' upper grip '+f)
    assert.ok(at(B.palm+1).distanceTo(at(B.stick))<1e-5,key+' lower grip '+f)
    if(f===48){
     assert.ok(chest()<-10,key+' follow-through')
     assert.ok(at(B.palm).y>at(B.bicep+1).y+.06,key+' shoulder')
    }
   }
  }
 }
})
test('Rendered rackets track each source in rear and opposing views, with no sudden jumps during entry or recovery',()=>{
 for(const [id] of cast)for(const variant of shots){
  const c=sourceBackhand(roster[id],variant)
  const recorded=variant==='source'||variant==='alternate'
  let prior
  for(let k=-150;k<=156;k++){
   const t=k/240
   const {p,state}=get(id,variant,t)
   const stick=rot(B.stick),hand=at(B.stick)
   if(recorded)assert.ok(stick.angleTo(sampleBackhand(c,t*1000).rot)<1e-5)
   if(prior){
    assert.ok(stick.angleTo(prior.stick)<.245,[id,variant,k,'rotation'])
    assert.ok(hand.distanceTo(prior.hand)<.065,[id,variant,k,'hand'])
   }
   prior={hand,stick}
   // The far end of the court applies a half-turn in world space.
   // World coordinates reverse. Local handedness must be unchanged.
   if(p.swing&&k%20===0){
    const s=p.swing,h=s.hit
    const far={...p,side:-1,x:-p.x,z:-p.z,swing:{...s,hit:{...h,x:-h.x,z:-h.z}}}
    positionBody(far,{...state,actors:[far]},m)
    assert.ok(rot(B.stick).angleTo(stick)<1e-5)
    assert.ok(at(B.stick).distanceTo(hand)<1e-6)
   }
  }
 }
})
test('Stroke recovery, missed backhands and late reaches keep both arms intact during a live point',()=>{
 // Actual deterministic rally states with a difficult change of direction,
 // a passing ball behind a runner, or the next shot during the previous wrap.
 for(const [seed,end,id] of [[356,3748,11],[1748,1842,11],[1292,5840,11],[3335,862,11],[6025,4928,11],[1445,1894,8],[3303,4384,8],[4179,6022,8],[3428,1405,8]]){
  const players=[0,3,5,10].map(n=>(seed+n)%12)
  const game=new Match({seed:seed+3134,mode:seed%2?'duo':'solo',players,aiOnly:true,format:'breaker',signatures:false})
  let last,count=0
  for(let tick=0;tick<=end+9;tick++){
   game.step(STEP)
   if(game.phase==='break'||game.phase==='fault'){game.skip();last=null;continue}
   if(tick<end-14)continue
   const p=game.actors.find(a=>a.d.i===id)
   const w=p.wind||p.swing
   if(w?.stroke!=='backhand'&&tick!==end){last=null;continue}
   positionBody(p,poseState(game),m)
   const cur={stick:rot(B.stick),hip:at(B.hips),elbow:at(B.forearm),hand:at(B.stick)}
   if(last){
    const msg=[seed,tick].join('/')
    assert.ok(cur.stick.angleTo(last.stick)*degrees<26,msg+' racket')
    assert.ok(cur.hip.distanceTo(last.hip)<.055,msg+' hips')
    assert.ok(cur.hand.distanceTo(last.hand)<.153,msg+' grip')
    assert.ok(cur.elbow.distanceTo(last.elbow)<.137,msg+' elbow')
    for(const i of [B.bicep,B.bicep+1,B.forearm,B.forearm+1]){
     const length=new Vector3().setFromMatrixColumn(m[i],1).length()
     assert.ok(length>.915&&length<1.12,msg+' segment '+length)
    }
    count++
   }
   last=cur
  }
  assert.ok(count>=9,'Missing backhand in seed '+seed)
 }
})
test('A settled heel follows its own film while the toes keep their planted positions',()=>{
 for(const [id,take,roll] of [[11,'source',[43,0]],[11,'alternate',[48,0]],[8,'source',[10,32]],[8,'alternate',[43,1]]]){
  const toe=[]
  for(let f=-13;f<=8;f++){
   const {p,state}=previewPose(id,'backhand',f*STEP)
   p.study=false
   p.soles=[-.21,.15,.46,0,0,.21,-.21,.12,0,0,0]
   const w=p.wind||p.swing
   w.take=take
   positionBody(p,state,m)
   for(const j of [0,1]){
    const foot=m[B.foot+j],u=new Vector3(0,-.07,-.178).applyMatrix4(foot)
    if(!toe[j])toe[j]=u
    assert.ok(Math.hypot(u.x-toe[j].x,u.z-toe[j].z)<.001)
    assert.ok(u.y>=0)
    if(f===0)assert.ok(Math.abs(Math.asin(foot.elements[9])*degrees-roll[j])<1.2)
   }
  }
 }
})

test('High and low drives keep their measured take through contact, the replay and every online seat',()=>{
 for(const [seed,tick,id,clip] of [[3,3215,8,23],[27,1344,8,20],[8,4438,11,1],[11,954,11,0]]){
  const players=[0,3,5,10].map(n=>(seed+n)%12)
  const opts={seed:seed+3134,mode:seed%2?'duo':'solo',players,aiOnly:true,format:'breaker',signatures:false}
  const match=new Match(opts),film=new Film()
  const clients=match.actors.map((_,seat)=>new Match({...opts,players:seated(players,seat)}))
  for(let i=0;i<=tick+20;i++){
   match.step(STEP)
   if(match.phase==='break'||match.phase==='fault'){match.skip();continue}
   if(i<tick-12)continue
   film.take(match)
   if(![tick-10,tick,tick+14].includes(i))continue
   const snapshot=film.now.at(-1)
   const p=match.actors.find(a=>a.d.i===id)
   const pose=positionBody(p,poseState(match),m)
   if(i===tick)assert.equal(p.swing.time,0)
   const original=rot(B.stick)
   const compare=(v,state)=>{
    assert.equal(phraseFor(v)?.clip,clip,'clip '+clip+' on tick '+i)
    const result=positionBody(v,state,m)
    assert.ok(rot(B.stick).angleTo(original)<.001)
    assert.ok(result.center.distanceTo(pose.center)<.001)
   }
   compare(snapshot.actors[p.slot],snapshot)
   const packet=JSON.parse(JSON.stringify(pack(match,i,[],true)))
   clients.forEach((client,seat)=>{
    const frame=decode(packet,seat,client)
    showFrame(client,frame,null,i,false)
    compare(client.actors[p.slot^seat],poseState(client))
   })
  }
 }
})

test('A low running pickup keeps the knee clear and the lead foot stable through a late shuffle',()=>{
 for(const [seed,end,id] of [[2468,5588,8],[4781,1858,8],[5941,4908,11],[3291,3226,8],[4145,4982,8],[4849,4723,11],[2597,3889,8]]){
  const players=[0,3,5,10].map(n=>(seed+n)%12)
  const game=new Match({seed:seed+3134,mode:seed%2?'duo':'solo',players,aiOnly:true,format:'breaker',signatures:false})
  const last=[]
  for(let i=0;i<=end+6;i++){
   game.step(STEP)
   if(game.phase==='break'||game.phase==='fault'){game.skip();continue}
   if(i<end-6)continue
   const p=game.actors.find(x=>x.d.i===id)
   const {sc,s,h}=positionBody(p,poseState(game),m)
   for(const j of [0,1]){
    const ankle=at(B.foot+j)
    const toe=new Vector3(0,-.07,-.178).applyMatrix4(m[B.foot+j])
    const knee=at(B.shin+j),key=seed+' / '+i
    assert.ok(knee.y>.071,key+' knee')
    assert.ok(toe.y>-.002,key+' shoe clearance')
    for(const k of [B.thigh+j,B.shin+j]){
     const ratio=new Vector3().setFromMatrixColumn(m[k],1).length()
     assert.ok(ratio>.91&&ratio<1.12,key+' leg '+ratio)
    }
    ankle.set(p.x+s*h*ankle.x*sc,ankle.y*sc,p.z+s*ankle.z*sc)
    if(last[j])assert.ok(ankle.distanceTo(last[j])<.11,key+' foot')
    last[j]=ankle
   }
  }
 }
})
