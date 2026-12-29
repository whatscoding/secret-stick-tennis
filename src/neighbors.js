// Riverview's second court has an independent doubles rally. They share only the
// pose solver and the world clock with the match. No calls to the match RNG.
import * as T from 'three'
import {Athlete} from './rig.js'
import {Model,B} from './model.js'
import {roster} from './roster.js'
import {equipment} from './gear.js'
import {sample,ease,clamp,lerp} from './physics.js'
import {spacing} from './strokes.js'
import {fly} from './dynamics.js'

const tau=2*Math.PI
// Simple jointed models for people seen at a distance. Omit lettering,
// shoe details, 3D strings and portraits here.
function parkPlayer(i,slot){
 const m=new Model(),white=0xfaf7f6
 const shirt=[0x38cbbc,0x1857d1,0xf05d36,0xfff8df][slot],navy=[0x142037,0x15233e,0x232633,0x163366][slot]
 const skin=[0xe2a16a,0xb06c42,0xd78456,0xf3ae73][slot]
 m.bone=B.torso
 m.form([[-.075,.17,.118],[-.02,.18,.12],[.12,.165,.094],[.32,.207,.13],[.43,.231,.107],[.49,.165,.086],[.53,.053]],shirt,12)
 m.oval(0,.54,-.022,.068,.115,.071,skin,8,4)
 m.bone=B.hips
 m.oval(0,.002,0,.186,.13,.126,navy,10,4)
 m.bone=B.head
 m.oval(0,.125,-.006,.093,.122,.102,skin,11,6)
 const cap=slot%2===0,top=slot===2?white:0x171c2b
 m.oval(0,.179,.01,.103,.093,.114,top,11,5)
 if(cap)m.oval(0,.179,-.103,.098,.013,.079,top,9,4)
 else m.oval(.027,.221,-.028,.087,.057,.093,top,9,4)
 m.oval(0,.138,-.102,.075,.012,.008,0x131b27,8,4)
 for(let j=0;j<2;j++){
  m.bone=B.thigh+j
  m.form([[-.51,.041],[-.41,.083],[-.14,.119],[.016,.087]],skin,8)
  m.form([[-.242,.103,.104],[-.128,.11,.119],[.029,.111,.106]],navy,9)
  m.bone=B.shin+j
  m.form([[-.46,.038],[-.24,.055],[-.135,.081],[-.015,.074],[.046,.03]],skin,8)
  m.form([[-.46,.047],[-.265,.062]],white,7)
  m.bone=B.foot+j
  m.oval(0,-.038,-.053,.072,.068,.15,white,8,4)
  m.bone=B.bicep+j
  m.form([[-.37,.03],[-.27,.065],[-.061,.078],[.02,.057]],skin,8)
  m.form([[-.191,.10],[-.021,.113],[.078,.088],[.099,.01]],shirt,8)
  m.bone=B.forearm+j
  m.form([[-.282,.029],[-.167,.041],[-.102,.059],[.035,.051]],skin,7)
  m.bone=B.palm+j
  m.oval(0,0,0,.044,.056,.038,skin,7,4)
 }
 m.bone=B.open
 m.oval(0,.016,0,.047,.091,.028,skin,7,4)
 m.bone=B.stick
 const e=equipment[i],color=[0xff5751,0x9fd748,0x2c93f4,0x323e4b][slot]
 m.form([[-.067,.022],[.16,.016]],white,6)
 for(let s of [-1,1])m.tube([[0,.16,0],[s*.096,.319,0]],.012,navy,5)
 m.tube(Array.from({length:21},(_,j)=>[.137*Math.cos(tau*j/20),e.center+.167*Math.sin(tau*j/20),0]),.012,color,5)
 for(let k=-3;k<4;k++){
  const half=Math.sqrt(1-k*k/16)
  m.tube([[k*.034,e.center-.167*half,0],[k*.034,e.center+.167*half,0]],.00155,white,3)
  m.tube([[.137*half,e.center+.042*k,0],[-.137*half,e.center+.042*k,0]],.00155,white,3)
 }
 const texture=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
 texture.needsUpdate=true
 return {geometry:m.finish(),texture}
}

// Each pair defends diagonally. Baseliners exchange crosscourts and the
// net players cut across to volley. Sample real hard-court flight up to the
// hand-off plane. Repeating two lead-in cycles settles the first bounce.
const peopleIds=[3,7,4,9]
const route=[
 // Hitter, x at the strings, distance from the net, outgoing pace.
 [0, 3.43,11.75,56],[1,-3.58,11.38,61],[2,-1.26,3.1,42],[1,-1.13,10.88,56],
 [0, 1.19,11.57,64],[3, 2.95,3.25,41],[0,3.91,10.68,54],[1,-2.84,11.54,57],
 [0, 2.36,11.41,64],[3, .81,2.81,41],[0,1.04,10.97,53],[1,-3.91,11.47,62],
 [2,-2.95,3.53,43],[1,-2.39,11.07,51]
]
export function neighborsRally(){
 let hit={x:route[0][1],y:.82,z:route[0][2]},time=0
 const shots=[]
 for(let i=0;i<route.length*3;i++){
  const [slot,,,mph]=route[i%route.length]
  const [target,x,z]=route[(i+1)%route.length]
  const side=slot%2?-1:1,net=slot>=2
  const depth=target>=2?7.51:8.73-.22*(i%2)
  const to={x:hit.x+(x-hit.x)*(Math.abs(hit.z)+depth)/(Math.abs(hit.z)+z),z:-side*depth}
  const f=fly({from:hit,to,mph,shot:net?'flat':'top',rpm:net?-473:1450,side,slot,doubles:true})
  let lo=f.cross,hi=target>=2?f.length:f.second
  for(let n=0;n<13;n++){
   const t=(lo+hi)*.5
   if(-side*sample(f,t).z<z)lo=t
   else hi=t
  }
  if(i>=route.length*2){
   const wing=side*(hit.x-(net?-1:1)*side*2.27)>0?1:-1
   const stroke=net?'volley':wing<0?'backhand':'forehand'
   const r=spacing(roster[peopleIds[slot]],wing,stroke)
   shots.push({slot,hit,x:hit.x-side*wing*r.across,z:hit.z+side*r.depth,wing,stroke,f,end:hi,time})
   time+=hi
  }
  hit=sample(f,hi)
 }
 return {shots,period:time}
}
export function neighboringCourt(stage){
 const root=new T.Group()
 root.position.x=18.25
 const {shots,period}=neighborsRally()
 const people=peopleIds.map((i,j)=>{
  const model=new Athlete(roster[i],false,stage,parkPlayer(i,j))
  root.add(model)
  return {model,side:j%2?-1:1,d:roster[i],slot:j,human:-1,stamina:1,split:0,dash:0,emotion:0,second:false,serveKind:'flat',plays:shots.filter(a=>a.slot===j)}
 })
 const ball=new T.Mesh(new T.SphereGeometry(.044,10,8),new T.MeshBasicMaterial({color:0xecfc4b}))
 root.add(ball)
 const frustum=new T.Frustum(),mat=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),2.34)
 function tick(t,cam){
  const now=((t%period)+period)%period
  const a=shots.find(q=>now<q.time+q.end)||shots[0]
  const b=sample(a.f,now-a.time)
  ball.position.set(b.x,b.y,b.z)
  frustum.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  for(const p of people){
   const n=p.plays.length
   let i=p.plays.findIndex(q=>q.time>now)
   if(i<0)i=0
   const prev=p.plays[(i+n-1)%n],next=p.plays[i]
   const dt=(now-prev.time+period)%period,total=(next.time-prev.time+period)%period
   const duration=total-.652,u=clamp((dt-.23)/duration),v=6*u*(1-u)/duration
   // Recover across the middle on longer waits. A split precedes
   // each opponent's contact, including when a partner takes the shot.
   const sign=p.side*(p.slot>=2?-1:1)
   const recover=(2.03*sign-(prev.x+next.x)*.5)*clamp((total-1.5)*.53)
   p.x=lerp(prev.x,next.x,ease(u))+recover*Math.sin(Math.PI*u)**2
   p.z=lerp(prev.z,next.z,ease(u))
   p.vx=(next.x-prev.x)*v+recover*Math.PI*Math.sin(tau*u)/duration
   p.vz=(next.z-prev.z)*v
   sphere.center.set(p.x+root.position.x,1,p.z)
   p.model.visible=frustum.intersectsSphere(sphere)
   if(!p.model.visible)continue
   p.foot=tau*(dt/total)*Math.ceil(total*.98)
   p.runBlend=clamp(Math.hypot(p.vx,p.vz)/4)
   const near=dt<.617?prev:dt>total-.49?next:null
   const since=now-a.time
   p.split=a.f.side===p.side?clamp(.133+a.end-since,0,.224)*ease((.137-a.end+since)/.04):Math.max(0,.133-since)
   p.swing=near&&{time:near===prev?dt:dt-total,wing:near.wing,hit:near.hit,originX:near.x,originZ:near.z,stroke:near.stroke,shot:near.f.shot,pace:near.f.mph}
   p.model.pose(p,{phase:'live',clock:t,timer:dt,ball:b,serving:-1})
  }
 }
 return {root,tick,dispose(){
  for(const p of people){p.model.dispose();root.remove(p.model)}
  ball.geometry.dispose();ball.material.dispose();root.clear()
 }}
}
