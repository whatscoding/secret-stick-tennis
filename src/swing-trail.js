import * as T from 'three'
import {ease} from './physics.js'

// Sweep a narrow part of the racket head through its actual path. Use
// court coordinates so the shoulder, net and frame occlude it correctly.
const life=.086,capacity=20
export class SwingTrail extends T.Mesh{
 constructor(){
  const geometry=new T.BufferGeometry(),index=[]
  for(let i=0;i<2*capacity-2;i+=2)index.push(i,i+1,i+2,i+2,i+1,i+3)
  geometry.setIndex(index)
  const buffer=n=>new T.BufferAttribute(new Float32Array(capacity*2*n),n).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',buffer(3))
  geometry.setAttribute('uv',buffer(2))
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`
    varying vec2 streak;
    void main(){
     streak=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec2 streak;
    void main(){
     float edge=smoothstep(.81,.98,streak.x);
     float strength=streak.y*(edge*.39+.21*streak.x);
     gl_FragColor=vec4(mix(vec3(.55,.84,1.),vec3(.96,1.,1.),edge),strength);
    }`
  })
  material.forceSinglePass=true
  super(geometry,material)
  this.frustumCulled=false
  this.points=[]
  this.clear()
 }
 clear(){this.visible=false;this.points.length=0}
 sample(a,time,active){
  if(!active){this.clear();return}
  const points=this.points,last=points.at(-1)
  if(last&&time===last.time)return
  if(last&&(time<last.time||time-last.time>life))this.clear()
  while(points.length&&(time-points[0].time>=life||points.length>=capacity))points.shift()
  const speed=points.length?a.tip.distanceTo(last.tip)/(time-last.time):0
  points.push({tip:a.tip.clone(),center:a.bounce.clone(),time,weight:ease((speed-4)/14)})
  this.visible=points.length>1&&points.some(p=>p.weight>.01)
  if(!this.visible)return
  const {position,uv}=this.geometry.attributes
  for(let j=0;j<points.length;j++){
   const {tip,center,weight,time:t}=points[j]
   const k=1-(time-t)/life,opacity=k*k*weight
   const w=k*.92+.12
   position.setXYZ(2*j,tip.x,tip.y,tip.z)
   position.setXYZ(2*j+1,tip.x+w*(center.x-tip.x),tip.y+w*(center.y-tip.y),tip.z+w*(center.z-tip.z))
   uv.setXY(2*j,1,opacity);uv.setXY(2*j+1,0,opacity)
  }
  this.geometry.setDrawRange(0,(points.length-1)*6)
  position.needsUpdate=uv.needsUpdate=true
 }
}
