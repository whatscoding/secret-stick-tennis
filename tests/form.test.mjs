import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {roster} from '../src/roster.js'
import {Match} from '../src/match.js'
import {poseState} from '../src/replay.js'
import {B,JOINTS,Model} from '../src/model.js'
import {tennisShoe} from '../src/wardrobe.js'
import {previewPose} from '../src/studio.js'
import {positionBody} from '../src/skeleton.js'
import {rhythmOf,avatarScale} from '../src/movement.js'
import {BASE} from '../src/physics.js'

const m=Array.from({length:JOINTS},()=>new Matrix4())
const at=(i,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(m[i])
const yaw=i=>{const dir=at(i,0,0,-1).sub(at(i));return Math.atan2(dir.x,-dir.z)}
const bend=(a,b,c)=>at(a).sub(at(b)).angleTo(at(c).sub(at(b)))*180/Math.PI
const game=(id,returning,lane,doubles=false)=>{
 const n=new Match({seed:43,players:[0,1,2,3].map(x=>(id+x)%11),format:'set',mode:doubles?'duo':'solo'})
 n.score.games[0]=+returning
 n.score.pts[0]=lane
 n.reset()
 return n
}
test('Both serve boxes use a closed stance, staggered feet and a ball at the racket throat',()=>{
 for(const d of roster)for(let lane of [0,1]){
  const g=game(d.i,false,lane)
  const f=positionBody(g.me,poseState(g),m)
  assert.equal(f.s,1)
  assert.equal(f.h,d.hand)
  assert(yaw(B.torso)>1.11&&yaw(B.torso)<1.62)
  assert(yaw(B.hips)>.81&&yaw(B.hips)<yaw(B.torso))
  assert(yaw(B.head)>.58&&yaw(B.head)<yaw(B.torso))
  assert(at(B.foot+1).z-at(B.foot).z>.36)
  assert(yaw(B.foot)>.25&&yaw(B.foot)<.68)
  assert(yaw(B.foot+1)>1.36&&yaw(B.foot+1)<1.68)
  assert(f.held.distanceTo(at(B.stick,0,.245))<.105)
 }
})
test('A loaded hitting arm bends before extending and the front shoe stays behind the baseline until liftoff',()=>{
 for(const d of roster){
  const shoe=new Model()
  tennisShoe(shoe,-1,d,d.kit)
  const vertices=shoe.links.map((_,j)=>new Vector3(shoe.pos[j*3]*.895*.824,shoe.pos[3*j+1],shoe.pos[j*3+2]*.895*.955))
  const scale=avatarScale(d)
  const baseline=game(d.i,false,0).me.z-BASE
  for(const variant of ['standard','ad','second']){
   const r=rhythmOf(d,variant==='second')
   const strike=t=>{
    const {p,state}=previewPose(d.i,'serve',t,variant)
    positionBody(p,state,m)
    return bend(B.bicep+1,B.forearm+1,B.palm+1)
   }
   const trophy=strike(-r.drive-(r.release-r.drive)*.27)
   assert(trophy>70&&trophy<112,d.short+' '+variant+' elbow '+trophy)
   assert(at(B.bicep).y>at(B.bicep+1).y+.066)
   assert(at(B.open).y>at(B.head).y+.27)
   assert(strike(0)>139)
   for(let j=-Math.ceil(r.windup*120);j<=0;j++){
    strike(j/120)
    const matrix=m[B.foot].elements
    let y=Infinity,z=Infinity
    for(const pt of vertices){
     y=Math.min(y,pt.x*matrix[1]+pt.y*matrix[5]+pt.z*matrix[9]+matrix[13])
     z=Math.min(z,pt.x*matrix[2]+pt.y*matrix[6]+pt.z*matrix[10]+matrix[14])
    }
    if(y<.01)assert(baseline+z*scale>0,d.short+' foot fault '+j)
   }
  }
 }
})
test('Return stance faces the server, with loaded knees and a two-hand ready position in front',()=>{
 for(const d of roster)for(let lane of [0,1])for(const doubles of [false,true]){
  const g=game(d.i,true,lane,doubles)
  assert.equal(g.doubles,doubles)
  const p=g.active
  const f=positionBody(p,poseState(g),m)
  const aim=Math.atan2((g.ball.x-p.x)*p.side*p.d.hand,(p.z-g.ball.z)*p.side)
  assert(Math.abs(yaw(B.head)-aim)<.03)
  assert(Math.abs(yaw(B.torso)-aim)<.141)
  for(let h=0;h<2;h++){
   const knee=bend(B.thigh+h,B.knee+h,B.foot+h)
   assert(knee>104&&knee<158,d.short+' knee '+knee)
   assert(at(B.palm+h).z<at(B.bicep+h).z-.166)
  }
  assert(f.center.z<-.674)
  assert(f.center.y>1.03&&f.center.y<1.41)
  assert(at(B.foot).distanceTo(at(B.foot+1))>.616)
 }
})
