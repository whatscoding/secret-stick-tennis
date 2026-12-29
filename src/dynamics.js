// SI units, court centred on the net. A shot is integrated just once, at
// impact. Ball, shadows, opponents, the line judge and the replay read the
// same immutable path. No trajectory changes after the player lets go.
import {BALL,POST,STICK,clamp,netY,sample,legal,W,DOUBLES} from './physics.js'
const {sin,cos,hypot,sqrt,abs,min,max,PI,exp}=Math
export const HARD=Object.freeze({mass:.0575,air:1.205,cd:.507,friction:.64,restitution:.807,inertia:.59})
export const MPH=.44704, RPM=PI/30, G=9.80665
const air=.5*HARD.air*PI*BALL**2/HARD.mass,drag=air*HARD.cd
const radians=PI/180, hz=180
// Aerodynamic coefficients are mean values. The smooth lift curve is
// an approximation for a fuzzy ball, not a per-ball wind-tunnel fit.
// Force from spin points in the direction omega cross velocity.
function advance(v,h){
 const vx=v.a,vy=v.b,vz=v.c,wx=v.wx,wy=v.wy,wz=v.wz
 const speed=sqrt(vx*vx+vy*vy+vz*vz)
 const cx=wy*vz-wz*vy,cy=wz*vx-wx*vz,cz=wx*vy-wy*vx
 const S=BALL*sqrt(cx*cx+cy*cy+cz*cz)/max(1,speed*speed)
 const lift=air*BALL*.87/(1+.92*S)
 // Trapezoidal position, symmetric drag, midpoint lift and gravity.
 const q=.5*h*drag*speed
 const ax=(lift*cx-drag*speed*vx)/(1+q)
 const ay=(lift*cy-drag*speed*vy-G)/(1+q)
 const az=(lift*cz-drag*speed*vz)/(1+q)
 const mx=vx+.5*h*ax,my=vy+.5*h*ay,mz=vz+.5*h*az
 const d=drag*sqrt(mx*mx+my*my+mz*mz)
 v.a+=h*(lift*(wy*mz-wz*my)-d*mx)
 v.b+=h*(lift*(wz*mx-wx*mz)-d*my-G)
 v.c+=h*(lift*(wx*my-wy*mx)-d*mz)
 v.x+=h*.5*(vx+v.a);v.y+=h*.5*(vy+v.b);v.z+=h*.5*(vz+v.c)
 const decay=1-.035*h
 v.wx*=decay;v.wy*=decay;v.wz*=decay
}
const speed=v=>sqrt(v.a*v.a+v.b*v.b+v.c*v.c)
function launchState(from,angle,heading,s,rpm,curve,twist){
 const x=sin(heading),z=cos(heading)
 const horizontal=s*cos(angle)
 return {x:from.x,y:from.y,z:from.z,a:x*horizontal,b:s*sin(angle),c:z*horizontal,
  wx:RPM*(z*rpm+x*twist),wy:RPM*curve,wz:RPM*(-x*rpm+z*twist)}
}
// Only solve the undisturbed intention. The caller supplies the actual
// face error, timing and pace afterwards. Never lift a ball over the net.
function crossing(from,D,nx,nz,angle,heading,s,rpm,curve,twist){
 const v=launchState(from,angle,heading,s,rpm,curve,twist)
 const dt=1/54
 let d=0,x=from.x,y=from.y,z=from.z
 for(let i=0;i<190;i++){
  advance(v,dt)
  const d2=(v.x-from.x)*nx+(v.z-from.z)*nz
  if(d2>=D){
   const r=(D-d)/(d2-d)
   return {y:y+(v.y-y)*r-BALL,miss:((x+(v.x-x)*r-from.x)*nz-(z+(v.z-z)*r-from.z)*nx)}
  }
  d=d2;x=v.x;y=v.y;z=v.z
 }
 return {y:-50,miss:0}
}
export function solveLaunch({from,to,mph,rpm=0,curve=0,twist=0,shot='flat'}){
 const dx=to.x-from.x,dz=to.z-from.z,D=max(.15,hypot(dx,dz)),nx=dx/D,nz=dz/D
 const lob=shot==='lob'
 // Underpowered shots can fall short. Groundstrokes use the lower arc.
 // A lob comes from a steeper upward swing with its own speed.
 const s=mph*MPH
 const grav=G*(1+drag*D*.817)+air*BALL*.87*RPM*rpm*s
 const slope=(BALL-from.y)/D,term=grav*D/(s*s)
 let pitch=clamp(Math.atan((2*slope+term)/(1+sqrt(max(0,1-term*(term+2*slope))))),-1.24,.64)
 if(lob)pitch=clamp(.751+.034*(21-D),.676,.969)
 let head=Math.atan2(dx,dz)-.5*air*BALL*.79*RPM*curve*D/s
 let velocity=s
 for(let i=0;i<6;i++){
  const q=crossing(from,D,nx,nz,pitch,head,velocity,rpm,curve,twist)
  head-=clamp(q.miss/D,-.15,.15)
  if(abs(q.y)<.0006&&abs(q.miss)<.0006)break
  if(lob){
   const step=.15
   const next=crossing(from,D,nx,nz,pitch,head,velocity+step,rpm,curve,twist)
   velocity=clamp(velocity-clamp(q.y*step/max(.01,next.y-q.y),-3.3,3.3),s*.76,s*1.25)
  }else{
   const step=.0017
   const next=crossing(from,D,nx,nz,pitch+step,head,velocity,rpm,curve,twist)
   pitch=clamp(pitch-clamp(q.y*step/max(.0003,next.y-q.y),-.12,.12),-1.3,.675)
  }
 }
 return {pitch,head,velocity}
}

// Relative speed of the felt touching the court. The impulse either
// grips and starts rolling or is limited by Coulomb sliding friction.
// Linear and angular momentum change together in both horizontal axes.
export function rebound(ball,surface=HARD){
 const sx=ball.a+BALL*ball.wz,sz=ball.c-BALL*ball.wx
 const slip=hypot(sx,sz),vertical=abs(ball.b)
 const cor=clamp(surface.restitution-.0057*(vertical-5.5),.66,.824)
 const normal=vertical*(1+cor)
 const grip=1.061/(1+1/surface.inertia)
 const friction=min(grip,surface.friction*normal/max(.00001,slip))
 const dx=-sx*friction,dz=-sz*friction
 return {...ball,y:BALL,a:ball.a+dx,b:vertical*cor,c:ball.c+dz,
  wx:ball.wx-dz/(surface.inertia*BALL),wz:ball.wz+dx/(surface.inertia*BALL),
  sliding:friction<grip}
}
function segment(source,t,first,singles,f){
 const v={...source},dt=1/hz
 // The float array is shared by all replay frames for this flight.
 const data=new Float32Array(3*hz*6)
 let i=0,duration=0,length=0
 const write=()=>{
  if(i>0)length+=sqrt((v.x-data[i-3])**2+(v.y-data[i-2])**2+(v.z-data[i-1])**2)
  data[i++]=v.x;data[i++]=v.y;data[i++]=v.z}
 write()
 let high=v.y
 for(let j=1;j<hz*6;j++){
  const x=v.x,y=v.y,z=v.z,a=v.a,b=v.b,c=v.c
  advance(v,dt)
  if(first&&!f.net&&v.z*f.side<=0){
   const u=clamp(z/(z-v.z))
   const xNet=x+(v.x-x)*u,yNet=y+(v.y-y)*u
   const limit=singles?STICK:POST
   const gap=yNet-netY(xNet,singles)-BALL
   f.net={x:xNet,y:yNet,z:0}
   f.cross=(j-1+u)*dt;f.clearance=gap
   const beside=abs(xNet)>POST+BALL
   const post=abs(abs(xNet)-limit)<(singles?.02:.056)+BALL&&yNet<1.08+BALL
   const outside=singles&&abs(xNet)>STICK&&abs(xNet)<=POST+BALL
   f.blocked=post||!beside&&gap<=-.024||outside&&gap<=0
   if(!beside&&!f.blocked&&gap<=0){
    // A graze of the cord sheds speed. A serve that still lands in is a let.
    f.tape=true
    const loss=clamp(-gap/.024)
    v.a*=.932-.72*loss;v.c*=.932-.72*loss
    v.b=v.b*(1-loss)**2+loss*1.47
    v.y=netY(xNet,singles)+BALL+.001
   }
  }
  high=max(high,v.y)
  if(v.y<=BALL&&v.b<0){
   const r=clamp((y-BALL)/(y-v.y))
   duration=max(1e-8,(j-1+r)*dt)
   v.x=x+(v.x-x)*r;v.z=z+(v.z-z)*r;v.y=BALL
   v.a=a+(v.a-a)*r;v.b=b+(v.b-b)*r;v.c=c+(v.c-c)*r
   write();break
  }
  duration=j*dt
  write()
 }
 return {path:{t,hz,duration,xyz:data.slice(0,i),count:i/3},v,high,length}
}
export function fly(options){
 const {from,to,side,slot=0,shot='flat',serve=shot==='serve',box=0,rpm=0,curve=0,twist=0,
  elevation=0,azimuth=0,pace=1,quality=1,trait='',doubles=false}=options
 const ideal=solveLaunch(options)
 const v=launchState(from,ideal.pitch+elevation*radians,ideal.head+azimuth*radians,
  ideal.velocity*pace,rpm,curve,twist)
 const f={x0:from.x,y0:from.y,z0:from.z,side,slot,shot,serve,box,quality,trait,
  time:0,bounced:false,crossed:false,blocked:false,tape:false,net:null,clearance:0,
  mph:Math.round(speed(v)/MPH),rpm:Math.round(rpm),curve,twist,launch:{...v},aim:{...to},elevation,azimuth,
  angle:Math.asin(v.b/speed(v))/radians}
 const first=segment(v,0,true,!doubles,f),impact=first.v
 f.x1=impact.x;f.z1=impact.z;f.length=first.path.duration
 f.exit=speed(v)/MPH;f.mean=first.length/(MPH*f.length)
 if(!f.net){f.blocked=true;f.cross=f.length;f.clearance=-netY(impact.x,!doubles)}
 const kicked=rebound(impact)
 const second=segment(kicked,f.length,false,!doubles,f)
 f.post=second.path.duration;f.second=f.length+f.post
 f.path=[first.path,second.path]
 f.reboundSpin={wx:kicked.wx,wy:kicked.wy,wz:kicked.wz}
 f.vx=kicked.a;f.vz=kicked.c;f.bounceH=second.high;f.apex=first.high
 f.arrival=speed(impact)/MPH;f.after=speed(kicked)/MPH;f.sliding=kicked.sliding
 f.printX=.014+.006*min(1,abs(impact.a)/10)
 f.printZ=.015+.009*min(1,abs(impact.c)/18)
 f.let=serve&&f.tape&&legal(f,doubles?DOUBLES:W)
 return f
}
export function velocityAt(f,t){
 const h=1/600
 const lo=clamp(t-h,0,f.second-1e-6),hi=clamp(t+h,lo+1e-6,f.second)
 const a=sample(f,lo),b=sample(f,hi)
 return {x:(b.x-a.x)/(hi-lo),y:(b.y-a.y)/(hi-lo),z:(b.z-a.z)/(hi-lo)}
}

// SwingVision reports average speed from contact to bounce. Infer the
// speed off the strings before applying execution error. For purely axial
// drag the inverse factor is (exp(kL)-1)/(kL). One forward pass accounts
// for gravity, spin and the extra distance travelled in the vertical plane.
// Neither an actual net miss nor an actual out ball is corrected afterwards.
// Sample the intended path at the volleyers' depth. This reads the
// zero-error calibration pass that predates the actual launch, so a frame
// miss changes execution marks without rewriting the tactical decision.
function plannedHeight(f,depth){
 if(f.blocked)return 0
 if(abs(f.z1)<=depth)return BALL
 let lo=f.cross,hi=f.length
 const p={}
 for(let j=0;j<10;j++){
  const t=(lo+hi)/2
  if(abs(sample(f,t,p).z)<depth)lo=t
  else hi=t
 }
 return sample(f,(lo+hi)/2,p).y
}
export function matchFlight(options){
 const {from,to,mph,shot,meanPace=true}=options
 let exit=mph,aimHeight=null
 if(meanPace&&shot!=='lob'&&shot!=='drop'){
  const distance=hypot(to.x-from.x,to.z-from.z,from.y-BALL)
  const k=drag*distance
  exit=mph*(k>.0001?Math.expm1(k)/k:1)
  const ideal=fly({...options,mph:exit,elevation:0,azimuth:0,pace:1})
  if(options.volleyDepth>0)aimHeight=plannedHeight(ideal,options.volleyDepth)
  if(!ideal.tape&&ideal.mean>1)exit*=clamp(mph/ideal.mean,.929,1.077)
 }
 const f=fly({...options,mph:exit})
 if(aimHeight!=null)f.aimHeight=aimHeight
 f.mph=Math.round(f.mean)
 return f
}

// Replay the same initial state locally. The server decides line calls,
// including lets. The reconstructed path is only used for interpolation.
export function rebuildPath(f,doubles){
 const g={side:f.side,net:null}
 const a=segment(f.launch,0,true,!doubles,g)
 const b=segment(rebound(a.v),a.path.duration,false,!doubles,g)
 f.path=[a.path,b.path]
 return f
}

// Reconstruct the last fraction of an incoming ball in Stroke Lab. The
// incoming speed is a reference feed. Integrate the same equations backward
// from a known contact instead of moving the ball at a constant screen speed.
export function incomingSample(at,t,velocity,spin){
 const b={...at,...velocity,...spin}
 let rest=clamp(-t,0,.2)
 while(rest>1e-9){
  const h=Math.min(1/hz,rest)
  advance(b,-h)
  rest-=h
 }
 return b
}
