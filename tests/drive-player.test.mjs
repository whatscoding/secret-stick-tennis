import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3} from 'three'
import {roster} from '../src/roster.js'
import {equipment} from '../src/gear.js'
import {playerDrive} from '../src/player-drives.js'
import {B,JOINTS} from '../src/model.js'
import {positionBody} from '../src/skeleton.js'
import {previewPose} from '../src/studio.js'
import {phraseFor,key} from '../src/sequence.js'
import {sampleTake} from '../src/backhands.js'
import {Match,STEP} from '../src/match.js'
import {Film,poseState} from '../src/replay.js'
import {decode,pack,seated,showFrame} from '../src/wire.js'

const film={victor_nguyen:202,kevin_t_nguyen:77,jimmy_nguyen:34,vien_duong_dinh:191,andy_hung:124,lucas_cao:50,humphrey_huang:183}
const steps={kevin_fu:160,kelvin_nguyen:138,jefferson_ly:154}
const cast=Object.keys({...film,...steps}).map(id=>roster.find(d=>d.id===id))
const m=Array.from({length:JOINTS},()=>new Matrix4())
const at=(j,y=0)=>new Vector3(0,y,0).applyMatrix4(m[j])
const angle=()=>Math.atan2(-m[B.torso].elements[2],m[B.torso].elements[0])*180/Math.PI
const elbow=()=>at(B.bicep+1).sub(at(B.forearm+1)).angleTo(at(B.forearm+1,-.273).sub(at(B.forearm+1)))*180/Math.PI
const pose=(d,t,variant='standard')=>{
 const {p,state}=previewPose(d.i,'backhand',t,variant)
 return {p,state,frame:positionBody(p,state,m)}
}

test('Drive tracks keep their own clocks and world travel, with reconstructions separate from observed drives',()=>{
 for(const d of roster.filter(d=>!cast.includes(d)))assert.equal(playerDrive(d),null)
 for(const d of cast){
  const {p}=pose(d,0),c=phraseFor(p)
  assert.equal(c,playerDrive(d))
  assert.equal(c.direct,true)
  if(film[d.id]){
   assert.equal(c.basis,'film')
   assert.equal(c.clip,film[d.id])
   assert.ok(c.video&&c.impact>0&&c.path.length>2)
   if(d.id==='victor_nguyen')assert.equal(c.video,'VgYZBmMcQnA')
   const trace=pose(d,-.12).p
   assert.deepEqual([trace.x,trace.z],key(c.path,-120))
   assert.equal(Math.sign(p.swing.hit.x),-d.hand)
  }else{
   assert.equal(c.basis,'profile')
   assert.equal(c.footage,steps[d.id])
   assert.ok(!c.path&&!c.video)
  }
  for(const rows of [c.clock,c.angles,c.bend,c.hip,c.left,c.right,c.cues,c.stroke,c.arms]){
   for(const [i,row] of rows.entries())assert.ok(row.every(Number.isFinite)&&(!i||row[0]>rows[i-1][0]),d.id)
  }
  for(const [ms,u] of c.clock)assert.ok(Math.abs(sampleTake(c,ms).u-u)<1e-6)
  assert.equal(sampleTake(c,0).u,.62)
 }
})

test('The tracked takebacks and weight transfers remain visibly different after retargeting',()=>{
 const takes=Object.fromEntries(cast.map(d=>[d.id,phraseFor(pose(d,0).p)]))
 const pitch=c=>key(c.angles,.3)[0]
 const lift=c=>key(c.left,200)[3]
 assert.ok(pitch(takes.lucas_cao)>pitch(takes.kevin_t_nguyen)+35)
 assert.ok(pitch(takes.vien_duong_dinh)>pitch(takes.humphrey_huang)+12)
 assert.ok(lift(takes.vien_duong_dinh)>lift(takes.humphrey_huang)+15)
 assert.ok(lift(takes.victor_nguyen)>lift(takes.andy_hung)+10)
 // Compare actual wrist speed at the same moment in the downswing. Vien
 // has released the turn while Andy is still gathering on his outside leg.
 const speed=(name,t)=>{
  const d=cast.find(d=>d.id===name)
  pose(d,t-.004)
  const hand=at(B.stick)
  pose(d,t+.004)
  return hand.distanceTo(at(B.stick))/.008
 }
 assert.ok(speed('vien_duong_dinh',-.09)>speed('andy_hung',-.09)+4)
 assert.ok(speed('lucas_cao',-.09)>speed('jimmy_nguyen',-.09)+2)
 assert.ok(speed('kevin_t_nguyen',0)>speed('kevin_fu',0)+2)
})

test('One-hand counterbalance and two-hand grip hold through centered, wide and return backhands',()=>{
 for(const d of cast)for(const variant of ['standard','wide','return']){
  const tag=d.id+' '+variant
  const single=d.id==='vien_duong_dinh'||d.id==='humphrey_huang'
  for(let f=-60;f<=74;f++){
   const {frame,state}=pose(d,f/240,variant)
   if(!f){
    const {x,y,z}=state.ball
    assert.ok(frame.center.clone().multiplyScalar(frame.sc).distanceTo(new Vector3(x*d.hand,y,z))<.001,tag+' impact')
    assert.ok(single?angle()>65:angle()<44,tag+' chest')
   }
   assert.ok(at(B.palm+1).distanceTo(at(B.stick))<1e-5,tag+' grip')
   if(single){
    if(Math.abs(f)<=8){
     assert.ok(elbow()>=165&&elbow()<=175,tag+' extension')
     assert.ok(at(B.palm).z-at(B.hips).z>.31,tag+' counterbalance')
    }
   }else{
    assert.ok(at(B.palm).distanceTo(at(B.stick,.075))<1e-5,tag+' guide hand')
    if(f===48)assert.ok(angle()<-10&&at(B.palm).y>at(B.bicep+1).y+.06,tag+' wrap')
   }
  }
 }
})

// Sample the shaft, throat, frame edges and strings in the head's own
// coordinate space. A centerline check misses the rim during a high wrap.
const probe=new Vector3()
function clearHead(d){
 const g=equipment[d.i]
 const relative=m[B.head].clone().invert().multiply(m[B.stick])
 for(let i=-6;i<=62;i++){
  const y=i*.01,t=(y-g.center)/g.half
  const width=Math.abs(t)<=1?g.width(t)+(g.rim||.01):y<.122?.019:y<.275?.014+(y-.113)*.254:.011
  const cols=width>.042?3:1
  for(let j=-cols;j<=cols;j++){
   probe.set(j*width/cols,y,0).applyMatrix4(relative)
   if((probe.x/.153)**2+((probe.y-.16)/.18)**2+(probe.z/.167)**2<1)return false
   if(!d.kit.cap||probe.z>-.09||probe.z<-.26||Math.abs(probe.x)>.14)continue
   // Match the swept brim from model.js, including the downward curve
   // at both ends. The racket can miss the entire head and hit this edge.
   const side=probe.x/.137
   const ratio=(-probe.z-.09+.037*side**2)/(.161-.089*side**4)
   if(ratio<0||ratio>1)continue
   const brim=.225-.016*ratio-.04*side**2
   if(Math.abs(probe.y-brim)<.018)return false
  }
 }
 return true
}
test('The racket clears the head and never flips or teleports at occlusions and recovery',()=>{
 for(const d of cast)for(const variant of ['standard','wide','return']){
  const startPose=pose(d,0,variant).p
  const c=phraseFor(startPose)
  const [start,end]=startPose.source?c.span.map(ms=>Math.round(ms*.24)):[-130,120]
  let prev
  for(let f=start;f<=end;f++){
   const {p}=pose(d,f/240,variant)
   if(!p.swing)continue
   const tag=d.id+' '+variant+' '+f
   const q=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m[B.stick]))
   const hand=at(B.stick)
   if(prev){
    assert.ok(q.angleTo(prev.q)<.245,tag+' rotation')
    assert.ok(hand.distanceTo(prev.hand)<.065,tag+' palm speed')
   }
   assert.ok(clearHead(d),tag+' head clearance')
   prev={q,hand}
  }
 }
})

test('A loaded shoe pivots on the court as the filmed pelvis travels past it',()=>{
 // Confirmed portions of the front-foot plants, in ms relative to impact.
 // Jimmy lands after contact. Humphrey releases the heel before contact.
 const supports={50:[-180,180],202:[-180,40],77:[-150,120],34:[60,190],191:[-150,180],124:[-120,180],51:[-160,180],183:[-240,-80]}
 for(const [id,n] of [...Object.entries(film),['lucas_cao',51]]){
  const d=cast.find(d=>d.id===id)
  const [start,end]=supports[n]
  const planted=[]
  for(let ms=start;ms<=end;ms+=1000/240){
   const {frame,p}=pose(d,ms*.001,n===51?'wide':'standard')
   const toe=new Vector3(0,-.07,-.178).applyMatrix4(m[B.foot+1]).multiplyScalar(frame.sc)
   toe.x=toe.x*d.hand+p.x
   toe.z+=p.z
   for(const prev of planted)assert.ok(toe.distanceTo(prev)<.035,d.id+' front foot slide')
   planted.push(toe)
  }
 }
})

function rally(seed,id,tick,window,check){
 const players=[0,3,5,10].map(n=>(seed+n)%12)
 const options={seed:seed+3134,mode:seed%2?'duo':'solo',players,aiOnly:true,format:'breaker',signatures:false}
 const match=new Match(options)
 let samples=0
 for(let i=0;i<=tick+window;i++){
  match.step(STEP)
  if(match.phase==='break'||match.phase==='fault'){match.skip();continue}
  if(i<tick-window)continue
  const p=match.actors.find(a=>a.d.i===id)
  if((p.wind||p.swing)?.stroke!=='backhand')continue
  check(match,p,i-tick,options)
  samples++
 }
 assert.ok(samples>window,'missing backhand in seed '+seed)
}

test('High wraps, late returns and the early left-handed turn clear hair and cap during live rallies',()=>{
 for(const [seed,id,tick] of [[19,0,4239],[327,1,5092],[191,4,4816],[134,5,5336],[49,6,2164],[378,6,1093],[697,6,2463]]){
  rally(seed,id,tick,7,(match,p,i)=>{
   positionBody(p,poseState(match),m)
   assert.ok(clearHead(p.d),p.d.short+' seed '+seed+' tick '+(tick+i))
  })
 }
})

test('On crowded drives the hands lead through impact and a missed reach unwinds cleanly',()=>{
 for(const [seed,id,tick] of [[1445,5,1399],[873,9,1245],[38,2,4172],[997,6,2167],[1259,4,3729],[1240,7,4497],[981,2,5762]]){
  let previous,seen=false
  rally(seed,id,tick,10,(match,p,i)=>{
   const tag=p.d.short+' seed '+seed+' tick '+(tick+i)
   const f=positionBody(p,poseState(match),m),hand=at(B.stick)
   if(previous)assert.ok(hand.distanceTo(previous)<.145,tag+' hand jump')
   previous=hand
   assert.ok(clearHead(p.d),tag+' rim')
   if(i)return
   seen=true
   if(seed===1259||seed===1240||seed===981){
    assert.ok(p.wind&&!p.swing,tag+' expected a checked swing')
    return
   }
   assert.equal(p.swing?.time,0,tag)
   const {x,y,z}=p.swing.hit
   const hit=new Vector3((x-p.x)*f.s*f.h,y,(z-p.z)*f.s)
   assert.ok(hit.distanceTo(f.center.clone().multiplyScalar(f.sc))<.0001,tag+' impact')
   assert.ok(at(B.bicep+1).z-hand.z>.025,tag+' grip behind the shoulder')
   if(p.d.k.bh_type==='1HBH')assert.ok(Math.abs(elbow()-170)<=5,tag+' one-handed reach')
   else{
    assert.ok(elbow()>140,tag+' two-handed reach')
    assert.ok(at(B.palm).distanceTo(at(B.stick,.075))<.0001,tag+' second hand')
   }
  })
  assert.ok(seen,'missing drive in seed '+seed)
 }
})

test('Neutral, wide, left-handed and reconstructed drives keep the same grip across replays and online seats',()=>{
 for(const [seed,id,tick,clip] of [[7,7,1268,50],[4,7,1648,51],[2,5,3338,191],[1,1,524,'profile:160']]){
  const replay=new Film()
  let checks=0
  rally(seed,id,tick,14,(match,p,i,options)=>{
   replay.take(match)
   if(![-10,0,14].includes(i))return
   if(i===0)assert.equal(p.swing.time,0)
   const reference=positionBody(p,poseState(match),m).center.clone()
   const axis=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m[B.stick]))
   function compare(player,state){
    assert.equal(phraseFor(player).clip,clip)
    const {center}=positionBody(player,state,m)
    const q=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m[B.stick]))
    assert.ok(q.angleTo(axis)<.001&&center.distanceTo(reference)<.001,p.d.short+' frame '+i)
   }
   const snapshot=replay.now.at(-1)
   compare(snapshot.actors[p.slot],snapshot)
   const packet=JSON.parse(JSON.stringify(pack(match,tick+i,[],true)))
   for(const actor of match.actors){
    const seat=actor.slot
    const client=new Match({...options,players:seated(options.players,seat)})
    showFrame(client,decode(packet,seat,client),null,tick+i,false)
    compare(client.actors[p.slot^seat],poseState(client))
   }
   checks++
  })
  assert.equal(checks,3)
 }
})

test('The two new one-handers release from the throat on their own clocks',()=>{
 for(const d of cast.filter(d=>d.k.bh_type==='1HBH')){
  const c=phraseFor(pose(d,0).p)
  pose(d,c.clock[2][0]*.001)
  assert.ok(at(B.palm).distanceTo(at(B.stick,.149))<1e-5,d.id+' preparation')
  const atBottom=sampleTake(c,c.clock[3][0])
  if(d.id==='humphrey_huang')assert.ok(atBottom.hold>0&&atBottom.hold<1)
  else assert.equal(atBottom.hold,1)
  assert.equal(sampleTake(c,0).hold,0)
 }
})


test('Lucas has a neutral drive and a separate filmed wide drive pinned through a changing read',()=>{
 const d=roster.find(d=>d.id==='lucas_cao')
 const neutral=phraseFor(pose(d,0).p)
 const chase=phraseFor(pose(d,0,'wide').p)
 assert.equal(neutral.clip,50)
 assert.equal(chase.clip,51)
 assert.equal(neutral.video,chase.video)
 assert.notDeepEqual(neutral.clock,chase.clock)
 assert.equal(playerDrive(d,{take:'standard',wide:true}),neutral)
 assert.equal(playerDrive(d,{take:'wide',wide:false}),chase)
 assert.ok(key(chase.left,200)[3]>key(neutral.left,200)[3]+6)
})
