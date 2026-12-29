// Run the same input through every athlete's movement system. This is an
// isolated shadow exercise. No synthetic keep-up ball or pose time warping.
import * as T from 'three'
import {roster} from './roster.js'
import {Match,STEP,cueSplit} from './match.js'
import {advanceSplit,splitDelay,settleTime} from './split.js'
import {clamp,lerp} from './physics.js'
import {B,JOINTS} from './model.js'
import {positionBody} from './skeleton.js'
const clips=new Map()
export const stepTiming=(variant)=>variant==='shuffle'?[.575,1.91]:variant==='wide'?[.575,2.375]:variant==='close'?[.575,1.65]:[.75,.825]
const data=['x','z','vx','vz','strideX','strideZ','turnBlend','runBlend','foot','stamina','split','absorb','checkStep']
function simulate(id,variant){
 const m=new Match({players:[id,(id+1)%roster.length],seed:47,auto:true})
 const p=m.me,base=12.25
 p.x=p.homeX=0
 p.z=p.homeZ=base
 m.phase='live'
 const [start,end]=stepTiming(variant)
 const first=-Math.round(start/STEP),last=Math.round(end/STEP)
 const support=[]
 const tape=new Float64Array(data.length*(last-first+1))
 for(let frame=first;frame<=last;frame++){
  const t=frame*STEP
  advanceSplit(p,STEP)
  cueSplit(p,-t)
  const push=t>=splitDelay(p.d)+settleTime&&t<.65
  // Let go after the same number of steps. Automatic recovery uses
  // the player's actual braking, stamina and normal home position.
  const input={x:variant==='wide'&&push?1:variant==='shuffle'&&push?.47:0}
  if(variant==='close'&&t>=splitDelay(p.d)+settleTime){
   p.net=true
   p.homeZ=base-3.76
   cueSplit(p,136*STEP-t)
  }
  m.locomotion(p,input,STEP)
  support.push(p.soles)
  for(let k=0;k<data.length;k++){
   const name=data[k]
   tape[(frame-first)*data.length+k]=p[name]-(name==='z'?base:0)
  }
 }
 return {tape,first,last,support,d:p.d}
}
export function stepPose(id,t,variant='standard'){
 const key=id+'-'+variant
 if(!clips.has(key))clips.set(key,simulate(id,variant))
 const {tape,first,last,d,support}=clips.get(key),at=clamp(t/STEP,first,last)-first
 const n=Math.floor(at),u=at-n,w=data.length
 const p={d,study:true,slot:0,side:1,human:0,dash:0,emotion:0}
 for(let k=0;k<w;k++){
  const a=tape[n*w+k]
  p[data[k]]=u===0?a:lerp(a,tape[(n+1)*w+k],u)
 }
 p.courtDepth=p.z+12.25
 const from=support[n],to=support[n+1]
 p.soles=u&&from&&to?from.map((x,k)=>lerp(x,to[k],u)):from
 const state={phase:'live',serving:1,ball:{x:variant==='wide'?2.7*clamp(t/.5):variant==='shuffle'?1.1*clamp(t/.55):0,y:1,z:-11},spin:null,clock:t+1.44,timer:t+1.44,actors:[p]}
 return {p,state,visible:false,held:false}
}
export function stepPhase(id,t,variant){
 const {p}=stepPose(id,t,variant)
 if(t<-.157)return 'Ready'
 if(Math.abs(t)<.005)return 'Opponent hits'
 if(variant==='close'&&Math.abs(t-136*STEP)<.005)return 'Split again'
 if(p.split>.171)return 'Load'
 if(p.split>.147)return 'Takeoff'
 if(p.split>0)return 'Split step'
 if(p.absorb>.125)return 'Land'
 const speed=Math.hypot(p.vx,p.vz)
 if(speed<.076&&variant!=='standard')return variant==='wide'&&t<1?'Plant':'Set'
 if(variant==='standard')return 'Ready'
 if(variant==='shuffle')return p.vx<0?'Shuffle back':t<.32?'Push off':t>.65?'Brake':'Shuffle'
 if(variant==='wide'&&p.vx<0)return 'Recovery'
 if(variant==='wide'&&t>.377&&t<.65)return 'Crossover'
 if(variant==='wide'&&t>=.65||variant==='close'&&p.z<-3.18)return 'Brake'
 return t<.32?'First step':variant==='close'?'Close in':'Chase'
}

// Shoe soles on the pitch, measured from the identical matrices used by
// the renderer. A dot in the air tracks a toe, a print records a landing.
export function shoePaths(id,variant){
 const m=Array.from({length:JOINTS},()=>new T.Matrix4())
 const paths=[[],[]]
 const [lead,end]=stepTiming(variant)
 for(let i=-Math.round(lead/STEP);i<=Math.round(end/STEP);i++){
  const t=i*STEP,{p,state}=stepPose(id,t,variant)
  const {sc,h}=positionBody(p,state,m)
  for(const j of [0,1]){
   const matrix=m[B.foot+j]
   const point=(y,z)=>{
    const a=new T.Vector3(0,y,z).applyMatrix4(matrix)
    return a.set(p.x+sc*h*a.x,sc*a.y,p.z+sc*a.z)
   }
   const toe=point(-.07,-.178),heel=point(-.086,.046)
   const down=Math.min(toe.y,heel.y,point(-.089,-.068).y,point(-.085,-.135).y)<.012
   const front=toe.clone().sub(heel);front.y=0;front.normalize()
   const side=h===1?j:1-j
   paths[side].push({t,toe,heel,front,down})
  }
 }
 return paths
}

export function stepTrace(id,variant){
 const pos=[],uv=[],stamp=[],color=[],indices=[],kind=[]
 const add=(x,y,z,u,w,front,t,side,shape)=>{
  const i=stamp.length
  for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
   pos.push(x+front.x*b*w-front.z*a*u,y,z+front.z*b*w+front.x*a*u)
   uv.push(a,b);stamp.push(t);color.push(side);kind.push(shape)
  }
  indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 shoePaths(id,variant).forEach((path,side)=>{
  let grounded=false
  for(let i=0;i<path.length;i++){
   const {t,toe,heel,front,down}=path[i]
   if(down&&!grounded){
    const center=heel.clone().lerp(toe,.47)
    add(center.x,.016,center.z,.078,.161,front,t,side,1)
   }
   if(!down&&i%2===0){
    const p=heel.clone().lerp(toe,.68)
    add(p.x,p.y+.026,p.z,.026,.026,front,t,side,0)
   }
   grounded=down
  }
 })
 const geo=new T.BufferGeometry()
 for(const [name,array,size] of [['position',pos,3],['uv',uv,2],['stamp',stamp,1],['foot',color,1],['mark',kind,1]])geo.setAttribute(name,new T.Float32BufferAttribute(array,size))
 geo.setIndex(indices)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{tick:{value:0}},
  vertexShader:`
   attribute float stamp,foot,mark;
   varying float when,side,printType;
   varying vec2 q;
   void main(){
    when=stamp;side=foot;printType=mark;q=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    if(mark<.5){
     p.y+=uv.y*.020;
    }
    gl_Position=projectionMatrix*p;
   }
  `,fragmentShader:`
   uniform float tick;
   varying float when,side,printType;
   varying vec2 q;
   void main(){
    float elapsed=tick-when;
    vec3 col=mix(vec3(.21,.98,1.),vec3(1.,.9,.15),side);
    float a=0.;
    if(printType>.5){
     float toe=length((q-vec2(0.,.36))/vec2(.853,.57));
     float heel=length((q+vec2(0.,.54))/vec2(.742,.395));
     float d=min(toe,heel);
     a=1.-smoothstep(.86,1.,d);
     col*=.81+.19*smoothstep(.37,.49,fract(q.y*8.+abs(q.x)*.42));
     a*=elapsed<0.?.19*(1.-smoothstep(.08,.38,-elapsed)):1.-smoothstep(.29,.86,elapsed);
    }else{
     a=(1.-smoothstep(.53,1.,length(q)))*smoothstep(-.2,-.01,elapsed)*(1.-smoothstep(.1,.33,elapsed));
    }
    if(a<.013)discard;
    gl_FragColor=vec4(col,a*.93);
   }
  `
 })
 const obj=new T.Mesh(geo,mat)
 obj.renderOrder=20
 return obj
}
