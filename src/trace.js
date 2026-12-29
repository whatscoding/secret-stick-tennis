import * as T from 'three'
import {positionBody} from './skeleton.js'
import {JOINTS} from './model.js'
import {driveLead,driveFinish} from './movement.js'
import {STEP} from './match.js'

const atStrings=(p,state,matrices)=>{
 const {center,s,sc,h}=positionBody(p,state,matrices)
 return center.multiplyScalar(sc).multiply(new T.Vector3(h*s,1,s)).add(new T.Vector3(p.x,0,p.z))
}

// Record the exact centre of the string bed on a local court. Contact is a
// sample at t=0 for every motion. Do not include camera or Compare offsets.
export function stringTrace(pose,lead,finish,serve){
 const steps=240
 const before=Math.round(Math.min(lead*.94,serve?.622:.453)*steps)
 const after=Math.round(Math.min(finish*.73,serve?.292:.362)*steps)
 const matrices=Array.from({length:JOINTS},()=>new T.Matrix4())
 const pts=[]
 for(let i=-before;i<=after;i++){
  const {p,state}=pose(i/steps)
  pts.push(atStrings(p,state,matrices))
 }
 return {pts,before,after,steps}
}

export function makeTrace(pose,lead,finish,serve){
 return traceMesh(stringTrace(pose,lead,finish,serve))
}

// Live replay tracks use the actual recorded plant, lean and reach. No
// neutral feeds or pose extrapolation, even after a long point wraps.
export function replayTrace(film){
 const {clip,focus}=film
 if(!focus)return null
 const {p,slot,index,stroke}=focus,w=p.swing
 const steps=1/STEP,serve=stroke==='serve'
 const lead=serve?.622:driveLead(p.d,w.wing,stroke,w.returning)*.94
 const finish=serve?.292:driveFinish(p.d,w.wing,stroke)*.73
 let start=Math.max(0,index-Math.round(lead*steps))
 let last=Math.min(clip.length-1,index+Math.round(finish*steps))
 const shots=film.marks,which=shots.indexOf(focus)
 const past=shots.slice(0,which).reverse().find(m=>m.slot===slot)
 const next=shots.slice(which+1).find(m=>m.slot===slot)
 if(past)start=Math.max(start,Math.floor((past.index+index)/2))
 if(next)last=Math.min(last,Math.ceil((next.index+index)/2))
 const matrices=Array.from({length:JOINTS},()=>new T.Matrix4())
 const pts=[]
 for(let j=start;j<=last;j++){
  const state=clip[j]
  pts.push(atStrings(state.actors[slot],state,matrices))
 }
 return pts.length<3?null:{pts,before:index-start,after:last-index,steps}
}

export function traceMesh({pts,before,after,steps}){
 const segments=248,sides=7
 const path=new T.CatmullRomCurve3(pts,false,'catmullrom',.41)
 path.arcLengthDivisions=768
 const geometry=new T.TubeGeometry(path,segments,.0093,sides,false)
 // The geometry is distributed by arc length. Map it back onto the player's
 // own clock so the moving highlight and equal-time marks line up exactly.
 const time=new Float32Array(geometry.attributes.position.count)
 for(let i=0;i<=segments;i++){
  const t=((before+after)*path.getUtoTmapping(i/segments)-before)/steps
  time.fill(t,i*(sides+1),(i+1)*(sides+1))
 }
 geometry.setAttribute('stamp',new T.BufferAttribute(time,1))
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{tick:{value:0}},
  vertexShader:`
   attribute float stamp;
   varying float when;
   void main(){
     when=stamp;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,fragmentShader:`
   varying float when;
   uniform float tick;
   void main(){
    float age=tick-when;
    float reached=smoothstep(-.003,.006,age);
    float glow=1.-smoothstep(.001,.079,abs(age-.012));
    float hit=1.-smoothstep(.001,.007,abs(when));
    float stripe=1.-smoothstep(.001,.0038,abs(fract(when*20.+.5)-.5)/20.);
    vec3 c=mix(vec3(.21,.94,1.),vec3(.98,.92,.19),smoothstep(-.003,.003,when));
    c=mix(c,vec3(1.),max(hit,max(.68*glow,.77*stripe)));
    gl_FragColor=vec4(c,.38+.37*reached+.23*max(stripe,glow));
   }
  `
 })
 const line=new T.Mesh(geometry,material)
 line.renderOrder=21
 return line
}
