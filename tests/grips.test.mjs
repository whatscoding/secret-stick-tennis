import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Vector3,Quaternion} from 'three'
import {previewPose} from '../src/studio.js'
import {positionBody} from '../src/skeleton.js'
import {B,JOINTS} from '../src/model.js'
import {gripFor} from '../src/grips.js'
import {roster} from '../src/roster.js'

const bones=Array.from({length:JOINTS},()=>new Matrix4())
const point=(i)=>new Vector3().setFromMatrixPosition(bones[i])
const orient=(i)=>new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(bones[i]))
const strokes={serve:['standard','ad','second'],forehand:['standard','return','wide'],backhand:['standard','return'],slice:['standard','high'],volley:['standard','fore'],smash:['standard']}
function pose(i,kind,t,variant){
 const {p,state}=previewPose(i,kind,t,variant)
 const frame=positionBody(p,state,bones)
 const racket=orient(B.stick),shaft=new Vector3(0,1,0).applyQuaternion(racket)
 return {frame,racket,shaft}
}
// Calculate the bevel from the actual palm and butt-cap coordinate systems,
// independently of the per-player table used to display the labels.
function checkHand(player,hand,target){
 const relative=orient(B.stick).invert().multiply(orient(hand))
 const pad=new Vector3(0,0,1).applyQuaternion(relative)
 // Reorient the mirrored butt cap with bevel 1 up. Bevel 3 and
 // bevel 7 exchange sides, while 1 and 5 remain on the vertical.
 const angle=Math.atan2(pad.x,pad.z*player.hand)
 assert.ok(Math.abs(pad.y)<1e-6)
 assert.ok(Math.cos(angle-(target-3)*Math.PI/4)>.99999, [player.name,hand,target,angle].join(' '))
}

test('index base stays on the specified bevel through contact, including the mirrored left hand',()=>{
 for(const d of roster)for(const [stroke,variants] of Object.entries(strokes)){
  const bh=stroke==='backhand',fh=stroke==='forehand',left=d.i===5,one=bh&&[5,10,11].includes(d.i)
  const primary=one?1:fh?d.i===6?5:left?6:4:left?8:2
  const secondary=bh&&!one?(left?3:7):null
  const spec=gripFor(d,stroke)
  assert.equal(spec.primary,primary)
  assert.equal(spec.secondary,secondary)
  for(const variant of variants)for(const t of stroke==='serve'?[-.7,-.174,-.037,0,.042,.189]:[-.081,0,.059]){
   pose(d.i,stroke,t,variant)
   checkHand(d,B.palm+1,primary)
   assert.ok(point(B.palm+1).distanceTo(point(B.stick))<1e-6)
   if(secondary){
    checkHand(d,B.palm,secondary)
    const pos=point(B.palm).applyMatrix4(bones[B.stick].clone().invert())
    assert.ok(pos.distanceTo(new Vector3(0,.075,0))<.002,d.name+' upper hand '+pos.toArray()+' at '+t)
   }
  }
 }
})

test('no abrupt rotation of the string bed during delivery, cuts or drives',()=>{
 const tick=240
 for(const d of roster)for(const [shot,variants] of Object.entries(strokes))for(const variant of variants){
  let last
  for(let j=-(shot==='serve'?375:189);j<166;j++){
   const t=j/tick,now=pose(d.i,shot,t,variant)
   if(last){
    const straight=new Quaternion().setFromUnitVectors(last.shaft,now.shaft).multiply(last.racket)
    const twist=now.racket.angleTo(straight),total=now.racket.angleTo(last.racket)
    if(!(twist<.321&&total<.372))assert.fail([d.name,shot,variant,t,twist,total].join(' '))
   }
   last=now
  }
 }
})

test('the racket avoids the torso while wrapping around the shoulder and coming back to ready',()=>{
 const v=new Vector3()
 for(const d of roster)for(const shot of Object.keys(strokes)){
  for(let k=shot==='serve'?-179:-103;k<=76;k++){
   pose(d.i,shot,k/120,'standard')
   const transform=bones[B.torso].clone().invert().multiply(bones[B.stick])
   // Conservative elliptical envelope through the hips and chest. Sample
   // the shaft, throat and both sides of the hoop at ~1 cm intervals.
   for(let j=0;j<66;j++){
    const y=j*.0095
    const width=y>.285?Math.sqrt(Math.max(0,1-((y-.445)/.17)**2))*.141:y>.113?.014+(y-.113)*.255:.021
    for(let kx=-1;kx<=1;kx++){
     v.set(width*kx,y,0).applyMatrix4(transform)
     if(v.y>.58||v.y<-.075)continue
     const d2=(v.x/(v.y<.25?.166:.182))**2+(v.z/(v.y<.25?.112:.126))**2
     if(d2<.999)assert.fail([d.name,shot,k/120,d2].join(' '))
    }
   }
  }
 }
})
