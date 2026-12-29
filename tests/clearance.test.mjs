import {test} from 'node:test'
import assert from 'node:assert/strict'
import {B,JOINTS,Model} from '../src/model.js'
import {positionBody} from '../src/skeleton.js'
import {previewPose} from '../src/studio.js'
import {buildRacket,equipment} from '../src/gear.js'
import {Matrix4,Vector3} from 'three'
import {STEP} from '../src/match.js'

test('skidding pickups and late reaches keep each actual hoop, grip and string bed above the surface',t=>{
 const rig=Array.from({length:JOINTS},()=>new Matrix4())
 let low=Infinity,near=0,n=0
 for(const g of equipment){
  const mesh=new Model()
  buildRacket(mesh,g.id)
  const xyz=mesh.pos
  for(const kind of ['forehand','backhand','volley','slice'])for(const height of [.07,.25,.48]){
   for(let i=-16;i<=15;i++){
    const {p,state}=previewPose(g.id,kind,i*STEP)
    p.swing.hit.y=height
    // The very low target is a missed stretch, not a legal impact.
    if(height<.16){
     p.swing.hit.z=-1.07
     p.swing.waiting=.08
    }
    const frame=positionBody(p,state,rig)
    const e=rig[B.stick].elements
    if(frame.center.y*frame.sc<.36||e[13]*frame.sc<.2){
     let floor=Infinity
     for(let k=0;k<xyz.length;k+=3){
      const y=xyz[k]*e[1]+xyz[k+1]*e[5]+xyz[k+2]*e[9]+e[13]
      floor=Math.min(floor,y*frame.sc)
     }
     assert.ok(floor>=-1e-6,[g.label,kind,height,i,floor].join(' '))
     if(floor<.01)near++
     low=Math.min(low,floor)
    }
    const grip=new Vector3().setFromMatrixPosition(rig[B.palm+1])
    assert.ok(grip.distanceTo(new Vector3().setFromMatrixPosition(rig[B.stick]))<1e-6)
    n++
   }
  }
 }
 assert.ok(near>4&&low<.01)
 t.diagnostic(n+' poses, '+near+' within one centimetre, minimum '+(1000*low).toFixed(2)+' mm')
})
