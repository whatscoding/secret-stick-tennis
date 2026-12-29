import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {roster} from '../src/roster.js'
import {playerForehand} from '../src/player-forehands.js'
import {phraseFor,studioTake} from '../src/stroke-clips.js'
import {sampleTake} from '../src/backhands.js'
import {key} from '../src/timed-rows.js'
import {previewPose} from '../src/studio.js'
import {positionBody} from '../src/skeleton.js'
import {JOINTS} from '../src/model.js'

const drives=[202,126,79,36,144,194,128,54,22,154,75,4]
const measured=[...drives.map((clip,i)=>[i,'standard',clip]),[1,'return',160],[5,'return',88],[5,'wide',115],[11,'return',6]]

test('forehand sources keep corrected player identities and distinct filmed variants',()=>{
 const takes=new Set()
 for(const [i,variant,clip] of measured){
  const w={returning:variant==='return',wide:variant==='wide'}
  const take=playerForehand(roster[i],w)
  assert.equal(take.clip,clip)
  assert.equal(!!take.inferred,i===9,'Only the approach is tracked for Jefferson')
  assert.equal(playerForehand(roster[i],w),take)
  assert.equal(studioTake(roster[i],'forehand',variant),take)
  assert.ok(take.direct)
  takes.add(take)
 }
 assert.equal(takes.size,measured.length)
 assert.equal(playerForehand(roster[0],{}).video,'VgYZBmMcQnA')
 assert.equal(playerForehand(roster[1],{}).video,'cMADZTLjSC0')
 assert.equal(playerForehand(roster[1],{returning:true}).video,'KsfE7D908tk')
 assert.equal(playerForehand(roster[5],{returning:true}).video,'kv9tPvzg58Q')
 for(const i of [12,13])assert.equal(playerForehand({i},{}),null)
})

test('local drives release the off hand, keep individual clocks and interpolate through occlusion',()=>{
 for(const [i,variant] of measured){
  const c=studioTake(roster[i],'forehand',variant)
  for(const track of [c.hip,c.path,c.left,c.right,c.stroke,c.arms,c.clock,c.bend,c.angles,c.cues]){
   for(const [j,row] of track.entries()){
    assert.ok(row.every(Number.isFinite))
    if(j)assert.ok(row[0]>track[j-1][0])
   }
  }
  const hit=sampleTake(c,0)
  assert.equal(hit.hold,0)
  assert.equal(hit.u,.62)
  let last=sampleTake(c,c.span[0]).rot
  for(let ms=c.span[0];ms<=c.span[1];ms+=1000/120){
   const q=sampleTake(c,ms).rot
   assert.ok(last.angleTo(q)<26*Math.PI/180,'Racket jump in clip '+c.clip+' at '+ms)
   last=q
  }
 }
 const drive=i=>studioTake(roster[i],'forehand')
 assert.ok(drive(10).hit[1]>1.6 && drive(0).hit[1]<1.2,'High and low strike heights preserved')
 assert.ok(sampleTake(drive(6),-136).row[4]<-.85,'Andy turns the tip down before impact')
 assert.ok(sampleTake(drive(11),200).row[1]>76,'Lance finishes high')
})

test('studio paths use world coordinates once and every forehand catches the ball at string centre',()=>{
 const rig=Array.from({length:JOINTS},()=>new Matrix4())
 for(const [id,variant] of measured){
  const {p,state}=previewPose(id,'forehand',0,variant)
  assert.equal(p.source,variant)
  const c=phraseFor(p)
  assert.equal(c,studioTake(p.d,'forehand',variant))
  const early=previewPose(id,'forehand',-.243,variant).p
  assert.deepEqual([early.x,early.z],key(c.path,-243))
  const f=positionBody(p,state,rig)
  const contact=f.center.clone().multiplyScalar(f.sc).multiply(new Vector3(p.d.hand,1,1)).add(new Vector3(p.x,0,p.z))
  const {x,y,z}=p.swing.hit
  assert.equal(Math.sign(x),id===5?-1:1)
  assert.ok(contact.distanceTo(new Vector3(x,y,z))<1e-5,'Off centre in clip '+c.clip)
 }
})
