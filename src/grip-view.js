import * as T from 'three'
import {B} from './model.js'
import {gripFor} from './grips.js'
import {roster} from './roster.js'

const tau=2*Math.PI
const position=(n,r)=>[50+r*Math.sin(n*tau/8),50-r*Math.cos(n*tau/8)].map(x=>x.toFixed(2))
export function gripLegend(id,shot){
 const d=roster[id],g=gripFor(d,shot),main=d.hand===1?'R':'L'
 const bevels=Array.from({length:8},(_,n)=>{
  const [x,y]=position(n,29)
  const paint=n+1===g.primary?'main':n+1===g.secondary?'top':''
  const polygon=[position(n-.5,43),position(n+.5,43),position(n+.5,18),position(n-.5,18)].join(' ')
  return '<g class="'+paint+'"><polygon points="'+polygon+'"/><text x="'+x+'" y="'+y+'">'+(n+1)+'</text></g>'
 }).join('')
 const label=main+' '+g.primary+(g.secondary?'  /  '+(main==='R'?'L':'R')+' '+g.secondary:'')
 return '<div class="hold-legend" data-hand="'+id+'"><svg viewBox="0 0 100 100" aria-hidden="true">'+bevels+
  '<path d="M50 38V62" stroke="#9ac3ec" stroke-width="3"/><circle data-index fill="#fff" cx="50" cy="5" r="4.8" stroke="#041932" stroke-width="2"/></svg>'+
  '<div><strong>'+g.name+'</strong><span>Bevel &nbsp; '+label+'</span></div></div>'
}

export function gripNotes(d,shot){
 const g=gripFor(d,shot)
 const lead=(d.hand>0?'Right':'Left')+' hand on bevel '+g.primary
 const top=g.secondary?' and '+(d.hand>0?'left':'right')+' on '+g.secondary:''
 const detail=shot==='serve'?'The racket turns with the arm during delivery. The hand stays in Continental.':
  d.i===6&&shot==='forehand'?'The hand moves under the handle as the racket drops. The exact face angle is estimated.':
   'The grip is estimated from the stroke profile.'
 return {label:g.name,text:lead+top+'. '+detail,
  help:'Viewed from the butt cap. White follows the base knuckle of the index finger. Lime marks its target.'+(top?' Cyan marks the upper hand.':'')}
}

// Isolate the very same hand, string bed and handle used for the full pose.
// Cancel the shaft transform, including the lefty reflection. No second rig.
export class GripView{
 constructor(){
  this.cam=new T.PerspectiveCamera(30,1,.01,2)
  this.temp=new T.Matrix4()
  this.origin=new T.Vector3()
 }
 render(stage,w,h,panelHeight,stacked){
  const {renderer:r,scene,st,models}=stage
  const cam=this.cam
  const single=!st.split
  const half=Math.floor(w*.5)
  r.setScissorTest(true)
  if(single){
   r.setViewport(0,0,half,h);r.setScissor(0,0,half,h)
   r.render(scene,stage.camera)
  }
  stage.ring.visible=false
  for(const model of models)if(model)model.group.visible=false
  for(let i=0;i<(single?1:2);i++){
   const {athlete:a,group,ball,line,id}=models[i]
   const d=roster[id],legend=stage.indexDots[i]
   const mark=d.hand<0?10-a.handBevel:a.handBevel
   legend.setAttribute('transform','rotate('+((mark-1)*45)+' 50 50)')
   const x=single||(!stacked&&i)?half:0,y=stacked&&!i?h-panelHeight:0
   const width=stacked?w:x?w-half:half,height=stacked?panelHeight:h
   cam.aspect=width/height
   const double=st.stroke==='backhand'&&d.k.bh_type==='2HBH'
   const stick=a.matrices[B.stick]
   const q=group.quaternion.setFromRotationMatrix(this.temp.extractRotation(stick)).invert()
   if(d.hand<0){q.y*=-1;q.z*=-1}
   group.visible=true
   group.position.copy(this.origin.set(0,double?.032:-.003,0).applyMatrix4(stick).applyMatrix4(a.matrix).applyQuaternion(q)).negate()
   const dist=Math.max(double?.62:.477,(double?.29:.255)/cam.aspect)/st.gripZoom
   // The heel pad moves to the opposite side of the grip for western
   // forehands. Start on the finger side of the racket so the forearm
   // doesn't cover the hand. Keep the same relative view for both players.
   const pitch=st.gripPitch,angle=st.gripAngle+(st.stroke==='forehand'?3.69:0)
   cam.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(dist)
   cam.lookAt(0,0,0);cam.rotateZ(.288*d.hand)
   cam.updateProjectionMatrix()
   const visible=ball.visible
   a.u.gripStudy.value=1
   if(a.cel)a.cel.visible=false
   a.shadow.visible=ball.visible=false
   if(line)line.visible=false
   r.setViewport(x,y,width,height);r.setScissor(x,y,width,height)
   r.render(scene,cam)
   a.u.gripStudy.value=0
   if(a.cel)a.cel.visible=true
   a.shadow.visible=true;ball.visible=visible
   if(line)line.visible=st.trace
   group.visible=false
   group.position.set(0,0,0);q.identity()
  }
  stage.ring.visible=true
  for(const model of models)if(model)model.group.visible=true
  r.setScissorTest(false)
  r.setViewport(0,0,w,h)
 }
}
