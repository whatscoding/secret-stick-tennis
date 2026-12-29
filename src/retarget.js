import {Quaternion as Q,Vector3 as V,Matrix4 as M} from 'three'
import {capturePoint} from './capture.js'
import {B} from './model.js'
import {ease} from './physics.js'
import {gripTurn,wristOf,racketPose} from './grips.js'
import {TIP} from './gear.js'

const v=(...x)=>new V(...x),q=()=>new Q(),up=v(0,1,0),down=v(0,-1,0),one=v(1,1,1)
const basis=(X,Y)=>{
 const y=Y.clone().normalize(),z=X.clone().cross(y).normalize(),x=y.clone().cross(z).normalize()
 return new Q().setFromRotationMatrix(new M().makeBasis(x,y,z))
}
// Match the fitted body to the anime rig. Endpoints are in local actor space.
// The racket is a rigid body with a fixed grip and fixed string offset. The
// arm and leg bend plane follows the measured elbow and knee, even in depth.
export function applyCapture(m,p,t,sc,advance,limb,gear,frame,rollClock){
 const second=!!p.second
 const mix=p.study?1:1-ease((t-.427)/.182)
 if(mix<=0)return frame
 const point=i=>{
  const o=capturePoint(second,t,i,v())
  o.z+=advance
  return o.divideScalar(sc)
 }
 const j=Array.from({length:16},(_,i)=>point(i))
 const center=j[6].clone().lerp(j[7],.5)
 const chest=j[0].clone().lerp(j[1],.5)
 const spine=chest.clone().sub(center)
 const trunk=basis(j[1].clone().sub(j[0]),spine)
 const pelvis=basis(j[7].clone().sub(j[6]),up.clone().lerp(spine.clone().normalize(),.17))
 const loc=i=>v().setFromMatrixPosition(m[i])
 const dir=i=>q().setFromRotationMatrix(new M().extractRotation(m[i]))
 const move=(i,o)=>mix===1?o:loc(i).lerp(o,mix)
 const rotate=(i,r)=>mix===1?r:dir(i).slerp(r,mix)
 const pivot=move(B.hips,center)
 const torsoQ=rotate(B.torso,trunk),hipQ=rotate(B.hips,pelvis)
 m[B.torso].compose(pivot,torsoQ,one)
 m[B.hips].compose(pivot,hipQ,one)
 const head=v(0,.559,-.037).applyQuaternion(torsoQ).add(pivot)
 m[B.head].setPosition(head)
 // The shoulder blades have depth that the stick fit cannot see. Ease
 // the whole racket away from the shirt at the bottom of the drop.
 const behind=ease((t+.15)/.052)*(1-ease((t+.086)/.046))
 const clearance=v(.041,0,.046).applyQuaternion(torsoQ).multiplyScalar(behind)
 const shaft=j[15].clone().sub(j[5]).normalize()
 // One camera measures the shaft line but cannot resolve rotation about
 // it. Apply the same continental delivery used for all other servers.
 const swing=racketPose(shaft,'serve',rollClock,1,1,v(0,0,1),p.serveKind)
 const racketQ=rotate(B.stick,swing)
 const grip=move(B.stick,j[15].clone().add(clearance).addScaledVector(shaft,-gear.center/sc))
 m[B.stick].compose(grip,racketQ,v(1/sc,1/sc,1/sc))
 const handle=racketQ.clone().multiply(gripTurn(2))
 m[B.palm+1].compose(grip,handle,one)
 const free=move(B.open,j[4])
 m[B.open].setPosition(free)
 m[B.palm].setPosition(free)
 for(let h=0;h<2;h++){
  const side=h?1:-1
  const hip=v(.098*side,0,0).applyQuaternion(hipQ).add(pivot)
  const anchor=j[10+h].clone()
  if(!p.study&&p.swing?.originZ!=null){
   // Before the recovery step, keep the landing in its original court
   // coordinates even if the root has already started back to center.
   anchor.x-=(p.x-p.swing.originX)*p.side/sc
   anchor.z-=((p.z-p.swing.originZ)*p.side+advance)/sc
  }
  const ankle=move(B.foot+h,anchor)
  const foot=j[12+h].clone().sub(j[10+h]).normalize()
  const shoe=dir(B.foot+h)
  const soleAxis=v(0,-.067,-.17).normalize().applyQuaternion(shoe)
  const footQ=q().setFromUnitVectors(soleAxis,foot).multiply(shoe.clone())
  // Do not bank the shoe under the surface on the planted frames.
  const planted=1-ease((j[12+h].y-.016)/.103)
  const blendQ=shoe.slerp(footQ,mix*(.77-.37*planted))
  let floor=.081
  for(const x of [-.045,.045])for(const [y,z] of [[-.088,.077],[-.086,-.141],[-.065,-.186]]){
   floor=Math.max(floor,-v(x,y,z).applyQuaternion(blendQ).y)
  }
  ankle.y=Math.max(floor,ankle.y+(floor-ankle.y)*planted*mix)
  if(!p.study)ankle.y+=.059*Math.sin(mix*Math.PI)
  m[B.foot+h].compose(ankle,blendQ,one)
  const knee=move(B.shin+h,j[8+h])
  limb(B.thigh+h,B.knee+h,hip,knee,ankle,.46,.44)
  const a=move(B.bicep+h,j[h])
  const elbow=move(B.forearm+h,j[2+h])
  const wrist=h?wristOf(grip,handle,elbow,true):free.clone().lerp(elbow,.103)
  limb(B.bicep+h,B.elbow+h,a,elbow,wrist,.31,.273)
 }
 frame.held=free.clone().add(v(0,.052,-.015))
 frame.tip=v(0,TIP,0).applyMatrix4(m[B.stick])
 frame.center=v(0,gear.center,0).applyMatrix4(m[B.stick])
 return frame
}
