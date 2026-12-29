import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3} from 'three'
import {B,JOINTS,Model} from '../src/model.js'
import {tennisShoe} from '../src/wardrobe.js'
import {previewPose} from '../src/studio.js'
import {positionBody} from '../src/skeleton.js'
import {roster} from '../src/roster.js'
import {rhythmOf,serveBall,avatarScale} from '../src/movement.js'
import {serviceStudy} from '../src/serve-delivery.js'
import {serviceGuides,serviceTakes,reservedServiceGuides} from '../src/serve-takes.js'

const active=roster.filter(p=>p.id!=='victor_nguyen')
const bones=Array.from({length:JOINTS},()=>new Matrix4())
const point=i=>new Vector3().setFromMatrixPosition(bones[i])
const degrees=180/Math.PI
const variants=['standard','ad','second']
function sample(d,t,variant){
 const {p,state}=previewPose(d.i,'serve',t,variant)
 const rendered=positionBody(p,state,bones)
 const arm=point(B.bicep+1),hinge=point(B.forearm+1),grip=point(B.palm+1)
 const axis=new Vector3(0,1,0).transformDirection(bones[B.stick])
 const pitch=Math.asin(axis.y)*degrees,yaw=Math.atan2(axis.x,-axis.z)*degrees
 const elbow=arm.sub(hinge).angleTo(grip.clone().sub(hinge))*degrees
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(bones[B.stick]))
 return {grip,hinge,axis,pitch,yaw,elbow,q,center:rendered.center}
}

test('Reviewed serve identities and reserved angle guides stay separate from the playing roster',()=>{
 assert.equal(serviceStudy({d:roster[0]},rhythmOf(roster[0]),0),null)
 assert.equal(serviceGuides.victor_nguyen,undefined)
 assert.equal(serviceTakes.vien_duong_dinh.ad.source,'95r')
 assert.equal(serviceTakes.kevin_fu.serve.source,'profile')
 assert.equal(serviceTakes.jefferson_ly.serve.frames,undefined)
 assert.deepEqual(Object.keys(reservedServiceGuides),[])
 for(const id of [...Object.keys(serviceGuides),...Object.keys(serviceTakes)]){
  assert(roster.some(d=>d.id===id))
 }
})

test('Each delivery uses its own load, hidden drop, rising elbow and follow-through',()=>{
 for(const d of active)for(const variant of variants){
  const second=variant==='second',ad=variant==='ad'
  const r=rhythmOf(d,second)
  const take=serviceTakes[d.id]
  const source=(second?take.second:ad?take.ad:null)||take.serve
  const guide=serviceGuides[d.id]
  const clock=[-r.windup,-r.release,...source.marks.slice(0,3).map(t=>-t*.001),0,...source.marks.slice(3).map(t=>t*.001)]
  assert(guide[3][7])
  for(let i=1;i<clock.length;i++){
   const t=clock[i]
   const study=serviceStudy({d,second,ad},r,t)
   const [u,pitch,yaw,,,,elbow]=guide[i]
   const pose=sample(d,t,variant)
   const id=[d.id,variant,u].join(' ')
   assert(Math.abs(study.u-u)<1e-7,id+' clock')
   // The rear projection has two possible depths in the upward slot.
   // A kick toss also moves the strike axis slightly to the other side.
   assert(Math.abs(pose.pitch-pitch)<2.5,id+' pitch')
   if(i!==4&&i!==5)assert(Math.abs(pose.yaw-yaw)<1,id+' yaw')
   if(i>=2&&i<=7&&i!==5)assert(Math.abs(pose.elbow-elbow)<3,id+' elbow')
   if(i===5)assert(pose.elbow>166&&pose.elbow<180,id+' reach')
  }
 }
 // A reconstructed second serve still needs its own clock and drive.
 const d=active.find(p=>p.id==='kevin_fu')
 const probe=second=>serviceStudy({d,second},rhythmOf(d,second),-.009).axis
 const kick=probe(true),first=probe(false)
 assert(first.angleTo(kick)>.04)
 assert(probe(true).distanceTo(kick)<1e-10)
})

test('Early and delayed sets remain visibly different at the same time before impact',()=>{
 const at=id=>sample(active.find(p=>p.id===id),-.53,'standard')
 const high=at('humphrey_huang'),pendulum=at('lance_nguyen'),late=at('pranav_mani')
 assert(high.pitch-pendulum.pitch>70)
 assert(high.pitch-late.pitch>65)
 assert(high.grip.distanceTo(late.grip)>.38)
 assert(high.grip.distanceTo(pendulum.grip)>.3)
})

test('The rendered shoes follow the measured grounding in either service box and on second serve',()=>{
 for(const d of active)for(const side of [0,1]){
  const shoe=new Model()
  tennisShoe(shoe,side?1:-1,d,d.kit)
  for(const variant of variants){
   sample(d,0,variant)
   const m=bones[B.foot+side].elements
   let ground=Infinity
   for(let i=0;i<shoe.pos.length;i+=3){
    const h=m[1]*shoe.pos[i]*.895*.824+m[5]*shoe.pos[i+1]+m[9]*shoe.pos[i+2]*.895*.955+m[13]
    ground=Math.min(ground,h)
   }
   const lift=rhythmOf(d,variant==='second').lift
   assert(Math.abs(ground-lift)<.008,d.short+' '+variant+' shoe '+side)
   if(d.k.srv_grounding==='grounded')assert(ground<.006)
   if(d.k.srv_grounding==='low_lift')assert(ground>.03&&ground<.09)
   if(d.k.srv_grounding==='full_jump')assert(ground>.11)
  }
 }
})

test('Wrist and elbow stay continuous around the hidden slot and the strings accelerate through impact',()=>{
 for(const d of active)for(const variant of variants){
  const id=d.short+' '+variant
  let previous
  for(let j=-79;j<=41;j++){
   const now=sample(d,j/240,variant)
   if(previous){
    const rotational=new Quaternion().setFromUnitVectors(previous.axis,now.axis).multiply(previous.q)
    assert(now.q.angleTo(rotational)<.221,id+' roll '+j)
    assert(now.q.angleTo(previous.q)<.33,id+' wrist '+j)
    assert(now.hinge.distanceTo(previous.hinge)*240<14,id+' elbow '+j)
    if(!j)assert(now.center.distanceTo(previous.center)*240>18,id+' paused at impact')
   }
   const forearm=now.grip.sub(now.hinge)
   assert(forearm.angleTo(now.axis)*degrees<124,id+' folded back '+j)
   previous=now
  }
 }
})

test('Late spin choices keep the string bed on the actual toss, including Vien on the far side',()=>{
 for(const d of active)for(const variant of variants)for(const side of [-1,1])for(const toss of ['flat','kick','slice']){
  const {p,state}=previewPose(d.i,'serve',0,variant)
  p.side=side
  p.tossKind=toss
  const ball=serveBall(p,0)
  p.swing.hit=ball
  state.ball=ball
  for(const kind of ['flat','kick','slice']){
   p.serveKind=kind
   const f=positionBody(p,state,bones)
   const center=f.center.clone().multiplyScalar(avatarScale(d)).multiply(new Vector3(side*d.hand,1,side))
   assert(center.distanceTo(ball)<.0001,[d.short,variant,side,toss,kind].join(' '))
   assert(point(B.stick).distanceTo(point(B.palm+1))<1e-7)
  }
 }
})
