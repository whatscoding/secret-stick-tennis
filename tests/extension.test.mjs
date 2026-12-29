import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {roster} from '../src/roster.js'
import {Match,STEP} from '../src/match.js'
import {B,JOINTS} from '../src/model.js'
import {positionBody} from '../src/skeleton.js'
import {previewPose} from '../src/studio.js'
import {poseState} from '../src/replay.js'

const rig=Array.from({length:JOINTS},()=>new Matrix4())
const joint=(bone,y=0)=>new Vector3(0,y,0).applyMatrix4(rig[bone])
// Use the endpoint of the rendered forearm. The centre of a closed
// fist on an angled handle is several centimetres past that landmark.
function elbow(side=1){
 const shoulder=joint(B.bicep+side),bend=joint(B.forearm+side)
 const wrist=joint(B.forearm+side,-.273)
 return shoulder.sub(bend).angleTo(wrist.sub(bend))*180/Math.PI
}

test('the hand stays out front through the drive and can fold into the finish',()=>{
 for(const d of roster)for(const kind of ['forehand','backhand']){
  const fh=kind==='forehand',two=!fh&&d.k.bh_type==='2HBH'
  for(const variant of fh?['standard','wide','return']:['standard','return']){
   const who=[d.short,kind,variant].join(' ')
   let last
   for(let i=-4;i<=8;i++){
    const {p,state}=previewPose(d.i,kind,i*STEP,variant)
    positionBody(p,state,rig)
    const angle=elbow()
    if(i>=-3){
     assert.ok(angle>(two?140:150)&&angle<177,who+' arm at '+i+' = '+angle)
     assert.ok(Math.abs(angle-last)<7,who+' abrupt bend at '+i)
    }
    if(!i){
     const lead=joint(B.bicep+1).z-joint(B.palm+1).z
     assert.ok(lead>.24,who+' handle behind shoulder')
     const face=new Vector3(0,0,1).applyMatrix4(rig[B.stick]).sub(joint(B.stick)).normalize()
     assert.ok(Math.abs(face.z)>.94,who+' string plane')
     if(two)assert.ok(elbow(0)>150,who+' upper hand')
    }
    last=angle
   }
   const {p,state}=previewPose(d.i,kind,.246,variant)
   positionBody(p,state,rig)
   assert.ok(fh||two?elbow()>64&&elbow()<146:elbow()>145,who+' finish')
  }
 }
})

test('both handednesses and both backhand styles extend through the live return',()=>{
 for(const [id,seed,tick,kind,min] of [[4,78,72,'forehand',150],[10,79,110,'backhand',158],
   [0,80,99,'backhand',141],[5,97,102,'forehand',155]]){
  const m=new Match({players:[id,(id+3)%11],seed,format:'quick',mode:'solo'})
  m.score.pts[0]=1;m.reset()
  for(let i=0;i<480&&m.phase!=='live';i++)m.step(STEP)
  assert.equal(m.phase,'live')
  const p=m.me
  for(let i=1;i<=tick+6;i++){
   m.step(STEP,m.rally===1&&m.indicator<.144&&!p.charge?[{press:'flat',release:'flat'}]:[])
   if(i<tick-2)continue
   const frame=positionBody(p,poseState(m),rig)
   assert.ok(elbow()>min,p.d.short+' at '+(i-tick)+' = '+elbow())
   if(i===tick){
    assert.equal(p.swing.stroke,kind)
    assert.equal(p.swing.time,0)
    const hit=frame.center.multiplyScalar(frame.sc).multiply(new Vector3(p.d.hand*p.side,1,p.side)).add(new Vector3(p.x,0,p.z))
    assert.ok(hit.distanceTo(p.swing.hit)<1e-6,p.d.short+' impact')
   }
  }
 }
})
