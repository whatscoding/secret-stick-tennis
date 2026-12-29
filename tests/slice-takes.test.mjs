import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3} from 'three'
import {B,JOINTS} from '../src/model.js'
import {roster} from '../src/roster.js'
import {previewPose} from '../src/studio.js'
import {positionBody} from '../src/skeleton.js'
import {phraseFor,studioTake} from '../src/stroke-clips.js'
import {sampleTake} from '../src/backhands.js'

const film={kelvin_nguyen:138,vien_duong_dinh:113,lucas_cao:52,pranav_mani:21,humphrey_huang:64,lance_nguyen:2}
const matrices=Array.from({length:JOINTS},()=>new Matrix4())
const at=(j,y=0)=>new Vector3(0,y,0).applyMatrix4(matrices[j])
const racket=()=>new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrices[B.stick]))
const elbow=()=>at(B.bicep+1).sub(at(B.forearm+1)).angleTo(at(B.forearm+1,-.273).sub(at(B.forearm+1)))*180/Math.PI
const yaw=()=>Math.atan2(-matrices[B.torso].elements[2],matrices[B.torso].elements[0])*180/Math.PI

test('Each of the twelve cuts uses its own clock, with measured and estimated origins kept distinct',()=>{
 const all=new Set(),clocks=new Set()
 for(const d of roster){
  const c=studioTake(d,'slice')
  assert.ok(c?.direct,d.id)
  assert.equal(c.basis,d.id in film?'film':'profile',d.id)
  assert.equal(c.clip,film[d.id]??'profile:'+d.id)
  all.add(c)
  clocks.add(JSON.stringify(c.clock))
  for(const [ms,u] of c.clock)assert.ok(Math.abs(sampleTake(c,ms).u-u)<1e-7,d.id)
  const hit=sampleTake(c,0)
  assert.equal(hit.u,.62)
  assert.equal(sampleTake(c,-400).hold,1)
  assert.equal(hit.hold,0)
  assert.equal(sampleTake(c,80).hold,0)
  assert.equal(d.hand,d.id==='vien_duong_dinh'?-1:1)
  assert.equal(d.k.bh_type==='1HBH',['vien_duong_dinh','lance_nguyen','humphrey_huang'].includes(d.id))
 }
 assert.equal(all.size,12)
 assert.equal(clocks.size,12)
})

test('Even two-handed drivers separate their arms on a slice, in the lab and on adjusted balls',()=>{
 for(const d of roster)for(const variant of ['standard','wide','return','high']){
  const {p,state}=previewPose(d.i,'slice',0,variant)
  const tag=d.id+' '+variant
  const frame=positionBody(p,state,matrices)
  const hand=at(B.palm+1)
  assert.equal(phraseFor(p),studioTake(d,'slice'))
  assert.equal(p.swing.wing,-1)
  assert.equal(frame.handBevel,2,tag+' continental')
  assert.ok(hand.distanceTo(at(B.stick))<.0001,tag+' grip')
  assert.ok(at(B.palm).distanceTo(at(B.stick,.075))>.18,tag+' release')
  assert.ok(elbow()>157&&elbow()<176,tag+' elbow '+elbow())
  assert.ok(yaw()>55&&yaw()<96,tag+' turn '+yaw())
  const {x,y,z}=state.ball
  assert.ok(x*d.hand<0,tag+' side')
  assert.ok(frame.center.clone().multiplyScalar(frame.sc).distanceTo(new Vector3(x*d.hand,y,z))<.001,tag+' center')
  if(variant==='standard'){
   const guide=sampleTake(phraseFor(p),0)
   assert.ok(racket().angleTo(guide.rot)<.0001,tag+' pitch, face and yaw')
  }
 }
})

test('Slice recovery, racket occlusions and knee bends stay continuous through each native take',()=>{
 for(const d of roster){
  const c=studioTake(d,'slice')
  let last
  for(let f=Math.ceil(c.span[0]*.24);f<=Math.floor(c.span[1]*.24);f++){
   const t=f/240,tag=d.id+' frame '+f
   const {p,state}=previewPose(d.i,'slice',t,'standard')
   positionBody(p,state,matrices)
   const guide=sampleTake(c,t*1000)
   const q=racket()
   assert.ok(Math.abs(q.length()-1)<1e-5,tag)
   const joints=[B.palm+1,B.palm,B.shin,B.shin+1,B.foot,B.foot+1].map(j=>at(j))
   for(let arm=0;arm<=1;arm++)assert.ok(at(B.bicep+arm).distanceTo(at(B.palm+arm))<.65,tag+' reach')
   if(last){
    assert.ok(guide.u>=last.u,tag+' clock')
    assert.ok(last.q.angleTo(q)<.155,tag+' orientation')
    const limits=[.04,.06,.04,.04,.04,.04]
    joints.forEach((x,i)=>assert.ok(last.joints[i].distanceTo(x)<limits[i],tag+' joint '+i))
   }
   last={u:guide.u,q,joints}
  }
 }
})
