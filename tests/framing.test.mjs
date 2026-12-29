import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CourtView} from '../src/view.js'
import {Match,STEP} from '../src/match.js'
import {poseState,Film} from '../src/replay.js'
import {PerspectiveCamera} from 'three'
import {lineup,roster} from '../src/roster.js'
const angles=[.46,1.04,1.2,1.5,1.79,2.18]
const makeView=(cam,aspect,motion=true)=>Object.assign(Object.create(CourtView.prototype),{
 width:aspect*1000,height:1000,camera:new PerspectiveCamera(37,aspect,.05,135),
 options:{motion,cam},venue:{track(){}},initial:true,pan:0,extraDepth:0,shake:0,kick:0,closeServe:0
})
const margin=(v,b)=>(v.project(b).y-v.radius(b,.07))/v.height
test('the highest toss stays visible on all three cameras from both serving lanes',t=>{
 let gap=1,info='',toe=0,n=0
 const views=[0,1,2].flatMap(cam=>angles.map(aspect=>makeView(cam,aspect)))
 for(const id of lineup)for(const second of [false,true])for(const lane of [0,1])for(const press of ['flat','top','slice']){
  const m=new Match({players:[id,(id+1)%roster.length],format:'game',seed:5})
  m.score.pts[0]=lane;m.reset(second)
  for(const v of views)Object.assign(v,{match:m,initial:true,pan:0,extraDepth:0,shake:0,kick:0,closeServe:0})
  m.step(STEP,[{press}])
  assert.equal(m.server,0)
  while(m.phase==='toss'){
   const pose=poseState(m)
   for(const v of views){
    v.pointCamera(pose,STEP,false);v.initial=false
    const y=margin(v,m.ball)
    if(y<gap){info=`${roster[id].short} ${m.serving.serveKind}, camera ${v.options.cam} at ${v.camera.aspect}`;gap=y}
    toe=Math.max(v.project({...m.me,y:0,z:m.me.z+.351}).y/v.height,toe)
   }
   m.step(STEP)
  }
  n+=views.length
 }
 t.diagnostic(`${n} serves, minimum toss margin ${(gap*100).toFixed(1)}% for ${info}`)
 assert.ok(gap>.045,info)
 assert.ok(toe<.935)
})
test('the close replay camera keeps the upward flight in view',t=>{
 let gap=1,foot=0,info=''
 for(const id of lineup)for(const second of [false,true])for(const press of ['flat','top','slice']){
  const m=new Match({players:[id,(id+1)%roster.length],format:'game',seed:5})
  const f=new Film()
  m.reset(second)
  m.step(STEP,[{press}])
  do{f.take(m);m.step(STEP)}while(m.phase==='toss')
  f.take(m);f.last=f.now
  assert.ok(f.play())
  f.jump(0)
  const views=[true,false].flatMap(motion=>[.46,1.5,2.1].map(a=>Object.assign(makeView(0,a,motion),{match:m,film:f})))
  for(let i=0;i<=f.duration;i+=STEP){
   const pose=f.seek(i)
   for(const v of views){
    v.featureShot(pose,false)
    const y=margin(v,pose.ball)
    if(y<gap){info=`${roster[id].short} ${m.serving.serveKind} ${f.delta.toFixed(3)}s`;gap=y}
    foot=Math.max(v.project({...pose.actors[0],y:0}).y/v.height,foot)
   }
  }
 }
 t.diagnostic(`minimum replay margin ${(gap*100).toFixed(1)}% for ${info} · feet at ${(foot*100).toFixed(1)}%`)
 assert.ok(gap>.025,info)
 assert.ok(foot<.98)
})


import {Vector3,Matrix4} from 'three'
import {startStudy,previewPose,studyFrame,duration} from '../src/studio.js'
import {B,JOINTS} from '../src/model.js'
import {positionBody} from '../src/skeleton.js'
import {equipment} from '../src/gear.js'

// Check sampled 3D points against independent Three.js projection at 120 Hz.
// The camera uses a sparser envelope and should still bound the intervening frames.
test('Stroke Lab fits all 156 actions at normal zoom including a running strike, wide backhand and high toss',t=>{
 const shots={serve:['standard','ad','second'],forehand:['standard','return','wide'],
  backhand:['standard','return'],slice:['standard','high'],volley:['standard','fore'],smash:['standard']}
 const matrices=Array.from({length:JOINTS},()=>new Matrix4())
 const point=new Vector3(),shift=new Vector3()
 let worst=0,witness='',count=0
 for(const id of lineup)for(const [stroke,variants] of Object.entries(shots))for(const variant of variants){
  const st=Object.assign(startStudy(id),{stroke,variant,split:true})
  const {start,end}=duration(st),g=equipment[id]
  const views=[[.43,1.42,0],[-1.57,2.29,1],[3.14,1.12,0],[.43,1.12,2],[0,.56,3]].map(([angle,aspect,which])=>{
   st.angle=angle;st.split=which!==3
   st.ids=which===1?[(id+1)%roster.length,id]:[id,(id+1)%roster.length]
   const {dist,mid,gap}=studyFrame(st,aspect,which===2)
   const c=new PerspectiveCamera(28,aspect,.016,90)
   const l=dist*Math.cos(st.pitch)
   c.position.set(Math.sin(angle)*l,mid+Math.sin(st.pitch)*dist,-Math.cos(angle)*l)
   c.lookAt(0,mid,0);c.updateMatrixWorld()
   const delta=shift.set(which===1?gap:-gap,0,0).applyQuaternion(c.quaternion).clone()
   return {c,delta,which}
  })
  for(let i=-Math.ceil(120*start);i<=Math.ceil(120*end);i++){
   const {p,state}=previewPose(id,stroke,i/120,variant)
   const q=positionBody(p,state,matrices)
   const testPoint=(pt,key)=>{
    for(let {c,delta,which} of views){
     const v=point.copy(pt).add(delta).project(c)
     const size=Math.max(Math.abs(v.x),Math.abs(v.y))
     if(size>worst){worst=size;witness=[p.d.short,stroke,variant,key,i,which].join(' ')}
    }
   }
   const local=(i,x,y,z)=>new Vector3(x,y,z).applyMatrix4(matrices[i])
     .multiplyScalar(q.sc).multiply(new Vector3(p.d.hand,1,1)).add(new Vector3(p.x,0,p.z))
   testPoint(local(B.stick,0,.6218,0),'tip')
   testPoint(local(B.head,0,.284,0),'head')
   for(const sign of [-1,1]){
    testPoint(local(B.stick,sign*(g.breadth+g.rim),g.center,0),'rim')
    testPoint(local(B.foot+(sign+1)/2,0,-.071,-.149),'foot')
   }
   if(stroke==='serve'&&i<=0)testPoint(state.ball,'toss')
  }
  count++
 }
 t.diagnostic(`closest edge ${(50*(1-worst)).toFixed(2)}% for ${witness}`)
 assert.equal(count,156)
 assert.ok(worst<.985,witness)
})
