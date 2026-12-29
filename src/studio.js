import * as T from 'three'
import {studioTake} from './stroke-clips.js'
import {key} from './sequence.js'
import {Athlete} from './rig.js'
import {racketGeometry,B,JOINTS} from './model.js'
import {positionBody} from './skeleton.js'
import {equipment} from './gear.js'
import {lettering} from './markings.js'
import {clamp,ease} from './physics.js'
import {physicalBall,rotateBall} from './ball.js'
import flights from './serve-flights.js'
import {studyBall} from './study-ball.js'
import {makeTrace} from './trace.js'
import {stepPose,stepTiming,stepPhase,stepTrace} from './steps.js'
import {spacing} from './strokes.js'
import {roster,venues,lineup} from './roster.js'
import {rhythmOf,tossPeak,avatarScale,serveBall,serveAdvance,driveLead,driveFinish,netForm,secondServe} from './movement.js'
import {GripView} from './grip-view.js'
import {icon} from './icons.js'
const vector=(...r)=>new T.Vector3(...r)
const {sin,cos,PI}=Math
const minutes=ms=>(ms>0?'+':ms<0?'−':'')+Math.round(Math.abs(ms)*1000)+' ms'
export function startStudy(id,gear=false,motion=true){
 const next=lineup[(lineup.indexOf(id)+1)%lineup.length]
 return {ids:[id,next],split:false,wide:false,grip:false,gripZoom:1,gripAngle:.43,gripPitch:-.23,slot:0,variant:'standard',trace:false,stroke:gear?'racket':'serve',paused:!motion,
  rate:.5,angle:gear?0:.43,pitch:.088,zoom:1,elapsed:motion?null:0,spin:0}
}
const sideOf=(shot,variant)=>variant!=='fore'&&['backhand','slice','volley'].includes(shot)?-1:1
function timing(d,shot,variant='standard'){
 if(shot==='footwork')return stepTiming(variant)
 if(shot==='serve')return [rhythmOf(d,variant==='second').windup,d.i===0?.942:.64]
 const c=studioTake(d,shot,variant)
 if(c)return [-c.clock[0][0]*.001,c.clock.at(-1)[0]*.001]
 return [driveLead(d,sideOf(shot,variant),shot,variant==='return'),driveFinish(d,sideOf(shot,variant),shot)]
}
export function duration(st){
 if(st.stroke==='footwork'){const [start,end]=stepTiming(st.variant);return {start,end}}
 const cast=st.ids.slice(0,st.split?2:1).map(i=>timing(roster[i],st.stroke,st.variant))
 const start=Math.max(...cast.map(x=>x[0]))+.065, end=Math.max(...cast.map(x=>x[1]))+.168
 return {start,end}
}
const section=(st,t)=>{
 if(st.stroke==='footwork')return stepPhase(st.ids[st.slot],t,st.variant)
 if(st.stroke==='racket')return ({head:'String bed',shaft:'Throat',grip:'Handle'})[st.variant]||'Frame view'
 if(Math.abs(t)<.005)return 'Contact'
 if(t<0){
  if(st.stroke==='serve'){
   const r=rhythmOf(roster[st.ids[st.slot]],st.variant==='second')
   return t< -r.release?'Toss':t< -r.drive?'Trophy pose':t<-.076?'Racket drop':'Leg drive'
  }
  if(st.stroke==='smash')return t<-.22?'Track lob':t<-.077?'Racket drop':'Reach'
  if(st.stroke==='volley')return t<-.126?'Split step':'Block'
  return t<-.26?'Unit turn':t<-.126?'Load':'Swing'
 }
 if(st.stroke==='serve')return t<.16?'Extension':t<.35?'Landing':'Recovery'
 if((st.stroke==='forehand'||st.stroke==='backhand')&&t<.102)return 'Extension'
 return t<.283?'Finish':'Recovery'
}
function grid(){
 // Calm high-contrast training floor. The moving players are drawn with the
 // exact same rig and textures as in matches, at the same physical scale.
 const g=new T.PlaneGeometry(90,90)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{floorOffset:{value:new T.Vector2()}},
 vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;
 uniform vec2 floorOffset;
 void main(){
    vec2 coord=(p.xz+floorOffset)*2.;
    vec2 line=abs(fract(coord-.5)-.5)/max(vec2(.0001),fwidth(coord));
    float marks=1.-min(1.,min(line.x,line.y));
    float arc=1.-smoothstep(.003,.023,abs(length(p.xz)-1.4));
    float fade=1.-smoothstep(.13,4.,length(p.xz));
    vec3 c=mix(vec3(.09,.33,.51),vec3(.19,.58,.74),fade);
    c+=vec3(.4,.57,.59)*(.4*marks+.77*arc);
    gl_FragColor=vec4(c,fade*.83);
 }`})
 const m=new T.Mesh(g,mat)
 m.rotateX(-PI/2);m.renderOrder=-20
 return m
}
export function displayRacket(id){
 const spec=equipment[id]
 const geo=racketGeometry(id)
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`attribute vec3 tint;varying vec3 colorA,normalA,rigPos;void main(){
 rigPos=position;
 colorA=tint;normalA=normalize(normalMatrix*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 colorA,normalA,rigPos;
 void main(){
   vec3 N=normalize(normalA);
   vec3 L=normalize(vec3(.43,.86,.59));
   float light=dot(L,N);
   float flare=pow(max(0.,dot(reflect(-L,N),vec3(0.,0.,1.))),31.);
   vec3 col=colorA*(.82+light*.374)+.012+flare*vec3(.51,.59,.67);
   if(rigPos.y<.119&&rigPos.y>-.053){
     float angle=atan(rigPos.z,rigPos.x);
     vec2 q=vec2(angle*4.456,rigPos.y*173.5+angle*.54);
     vec2 h=fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5;
     float grain=.75*sin(angle*95.)*sin(rigPos.y*1749.);
     float dotInk=(1.-smoothstep(.065,.163,length(h)))*(1.-smoothstep(.29,.65,fwidth(q.y)));
     col*=1.+.03*grain-.31*dotInk;
   }
   if(rigPos.y>.145&&rigPos.y<.615&&abs(rigPos.z)>.003){
     float sheen=pow(1.-abs(N.z),3.8);
     col+=sheen*vec3(.106,.138,.163);
   }
   gl_FragColor=vec4(col,1.);
 }`})
 const stick=new T.Group()
 stick.add(new T.Mesh(geo,mat),lettering(spec))
 stick.position.y=-.278
 const holder=new T.Group()
 holder.add(stick)
 return holder
}
function disposeStick(group){
 group.traverse(o=>{
  o.geometry?.dispose()
  o.material?.map?.dispose()
  o.material?.dispose()
 })
}
const uniform={...venues[0],shadow:[.52,-.54],sun:'#fffcf6'}
// In the viewer the ball and racket meet at the same instant for both players,
// even when the release times and lengths of their backswings are different.
export function previewPose(id,kind,t,variant='standard'){
 if(kind==='footwork')return stepPose(id,t,variant)
 const d=roster[id],h=d.hand,k=d.k,r=rhythmOf(d,variant==='second')
 const p={d,study:true,slot:0,side:1,human:0,x:0,z:0,vx:0,vz:0,foot:0,stamina:1,split:0,dash:0,emotion:0}
 const serve=kind==='serve',wing=sideOf(kind,variant),bh=wing<0,over=kind==='smash',volley=kind==='volley'
 if(volley)p.split=clamp(-t-.094,0,.24)
 const returning=variant==='return',wide=variant==='wide',highSlice=variant==='high'
 p.ad=variant==='ad';p.second=variant==='second';p.serveKind=serve&&id===0&&!p.ad?flights[+p.second].kind:p.second?secondServe(d):'flat'
 const pos=spacing(d,wing,kind,returning)
 const hit=serve?serveBall(p,0):{x:(pos.across+(wide?.19:0))*h*wing,y:highSlice?1.263*k.height:pos.y,z:-pos.depth}
 if(returning)p.split=clamp(-t-.21,0,.24)
 if(volley)hit.y=netForm[id][bh?'bh':'fh']*k.height
 const tracked=studioTake(d,kind,variant)
 if(tracked){
  p.source=variant
  // The court path is already in world space. The racket is fitted in
  // right-handed coordinates, so mirror the impact once and only once.
  if(tracked.path)[p.x,p.z]=key(tracked.path,t*1000)
  hit.x=tracked.hit[0]*h;hit.y=tracked.hit[1];hit.z=tracked.hit[2]
 }
 const ball={...hit}
 let phase='live',serveStep=0,spin=null
 if(serve&&t<0){
  serveStep=clamp(1+t/r.windup)
  phase='toss';serveBall(p,t,ball)
 }else{
  const [lead,finish]=timing(d,kind,variant)
  if(tracked||(t<=finish+.008||serve&&id===0)&&t>=-lead)p.swing={time:t,stroke:kind,wing,hit,originX:0,originZ:0,shot:kind,returning,wide,highSlice}
  if(serve){
   p.z=-serveAdvance(d,t)
  }
  spin=studyBall(p,kind,variant,hit,wing,t,ball)
 }
 const state={phase,serving:0,serveStep,ball,spin,clock:t+1.23,timer:t+1.24,actors:[p]}
 return {p,state,held:serve&&t<=-r.release,visible:serve&&t<.21||!serve&&t>-.18&&t<.177}
}

// Compute a static volume for each clip, including the player's shoes and
// the entire racket. The camera should never pump in and out during a swing.
const volumes=new Map()
function sweep(id,stroke,variant){
 const key=id+':'+stroke+':'+variant
 if(volumes.has(key))return volumes.get(key)
 const d=roster[id],sc=avatarScale(d)
 const [start,end]=timing(d,stroke,variant)
 const matrices=Array.from({length:JOINTS},()=>new T.Matrix4())
 const pts=[]
 for(let j=-Math.ceil(start*40)*3;j<=Math.ceil(end*120)+3;j+=Math.abs(j)<=14?1:3){
  const t=j/120,{p,state,visible}=previewPose(id,stroke,t,variant)
  const pose=positionBody(p,state,matrices)
  const add=(vec,r)=>pts.push(vec.x*sc*d.hand+(stroke==='footwork'?0:p.x),vec.y*sc,vec.z*sc+(stroke==='footwork'?0:p.z),r)
  add(pose.center,.188)
  add(vector(0,.126,0).applyMatrix4(matrices[B.head]),.176*sc)
  add(vector().applyMatrix4(matrices[B.palm]),.118*sc)
  if(stroke==='footwork')add(vector().applyMatrix4(matrices[B.palm+1]),.107*sc)
  for(const i of [B.foot,B.foot+1]){
   add(vector(0,-.028,-.131).applyMatrix4(matrices[i]),.086*sc)
   add(vector(0,-.034,.025).applyMatrix4(matrices[i]),.077*sc)
  }
  if(visible&&(stroke==='serve'&&t<=0||Math.abs(t)<=.018))
   pts.push(state.ball.x,state.ball.y,state.ball.z,.064)
 }
 const bounds=new Float32Array(pts)
 volumes.set(key,bounds)
 return bounds
}

// In camera coordinates z points back at the observer. Fit the measured
// stroke envelopes to all four edges of the frustum at the current orbit.
// Keep a shared scale in Compare, including the two portrait viewports.
export function studyFrame(st,aspect,stacked=false){
 const ids=st.ids.slice(0,st.split?2:1)
 const paired=st.split&&!stacked,serve=st.stroke==='serve'
 const h=Math.max(...ids.map(i=>roster[i].k.height))
 const mid=serve?.51*Math.max(...ids.map(i=>tossPeak(roster[i],st.variant==='second'))):
  (st.stroke==='smash'?1.289:1.003)*h
 const {pitch,angle}=st,s=sin(angle),c=cos(angle),v=sin(pitch),a=cos(pitch)
 const f=Math.tan(PI*14/180),fx=aspect*f*.934,fy=f*.926
 const rx=Math.sqrt(1+fx*fx),ry=Math.sqrt(1+fy*fy)
 let dist=0,outer=0,inside=0
 for(let j=0;j<ids.length;j++){
  const pts=sweep(ids[j],st.stroke,st.variant)
  let reach=0
  const sign=j?1:-1
  for(let i=0;i<pts.length;i+=4){
   const x=pts[i],y=pts[i+1]-mid,z=pts[i+2],r=pts[i+3]
   const front=s*x-c*z
   const u=-c*x-s*z
   const d=front*a+y*v
   const rise=y*a-front*v
   dist=Math.max(dist,(Math.abs(rise)+r*ry)/fy+d)
   if(paired){
    reach=Math.max(reach,-sign*u+r)
    outer=Math.max(outer,sign*u+fx*d+r*rx)
   }else dist=Math.max(dist,(Math.abs(u)+r*rx)/fx+d)
  }
  inside+=reach*.5
 }
 let gap=0
 if(paired){
  const minGap=Math.max(serve?.905:1.067,inside+.035)
  dist=Math.max(dist,(outer+minGap)/fx)
  gap=Math.max(minGap,Math.min(dist*fx-outer,dist*fx*.473))
 }
 return {mid,dist:dist/st.zoom,gap:gap/st.zoom}
}

export class Studio{
 constructor(assets){
  this.canvas=document.createElement('canvas')
  this.canvas.setAttribute('aria-label','3D stroke viewer. Drag to turn the camera.')
  this.renderer=new T.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,stencil:true})
  this.renderer.setClearColor(0x000000,0)
  this.scene=new T.Scene()
  this.camera=new T.PerspectiveCamera(28,1,.016,90)
  this.ring=grid();this.scene.add(this.ring)
  this.models=[]
  this.gripView=new GripView()
  this.canvas.addEventListener('pointerdown',e=>{
   e.preventDefault()
   const s=this.st,macro=s.grip&&(s.split||e.clientX-this.canvas.getBoundingClientRect().left>=this.w*.5)
   this.drag={x:e.clientX,y:e.clientY,macro,angle:macro?s.gripAngle:s.angle,pitch:macro?s.gripPitch:s.pitch}
   this.canvas.setPointerCapture(e.pointerId)
  })
  this.canvas.addEventListener('pointermove',e=>{
   if(!this.drag||!this.canvas.hasPointerCapture(e.pointerId))return
   const st=this.st
   if(this.drag.macro){
    st.gripAngle=this.drag.angle-(e.clientX-this.drag.x)*.013
    st.gripPitch=clamp(this.drag.pitch+(e.clientY-this.drag.y)*.009,-1.483,1.483)
    return
   }
   st.manualAngle=true
   st.angle=this.drag.angle-(e.clientX-this.drag.x)*.013
   st.pitch=clamp(this.drag.pitch+(e.clientY-this.drag.y)*.006,-.036,.69)
  })
  this.canvas.addEventListener('lostpointercapture',()=>this.drag=null)
  this.canvas.addEventListener('wheel',e=>{
   if(!e.ctrlKey&&e.deltaY){
    e.preventDefault()
    const s=this.st,zoom=s.grip&&(s.split||e.clientX-this.canvas.getBoundingClientRect().left>=this.w*.5)?'gripZoom':'zoom'
    s[zoom]=clamp(s[zoom]-e.deltaY*.0017,.75,1.56)
   }
  },{passive:false})
 }
 mount(st,alt){
  const root=this.root=document.querySelector('.studio')
  this.st=st
  this.indexDots=root.querySelectorAll('[data-index]')
  const zone=this.zone=root.querySelector('.showcourt')
  zone.prepend(this.canvas)
  this.bar=root.querySelector('.rail input')
  const play=root.querySelector('[data-do=runLab]')
  this.updatePlay=()=>{
   if(!play)return
   play.innerHTML=icon(st.paused?'play':'pause')
   play.setAttribute('aria-label',st.paused?'Play':'Pause')
   play.title=st.paused?'Play':'Pause'
  }
  const timing=duration(st)
  this.timing=timing
  if(st.elapsed==null)st.elapsed=-timing.start
  st.elapsed=clamp(st.elapsed,-timing.start,timing.end)
  if(this.bar){
   const marker=timing.start/(timing.start+timing.end)
   this.bar.parentElement.style.setProperty('--at',marker*100+'%')
   this.bar.addEventListener('input',()=>{
    st.elapsed=(+this.bar.value/1000)*(timing.start+timing.end)-timing.start
    if(Math.abs(st.elapsed)<.007)st.elapsed=0
    st.paused=true;this.updatePlay();this.draw(0)
   })
  }
  this.label=root.querySelector('.labstage')
  this.clock=root.querySelector('.labtime')
  this.updatePlay()
  const isGear=st.stroke==='racket'
  this.ring.visible=!isGear
  const ids=st.ids.slice(0,st.split?2:1)
  for(let j=0;j<2;j++){
   const id=ids[j],old=this.models[j]
   if(old&&(old.id!==id||old.alt!==alt||old.isGear!==isGear)){
    this.scene.remove(old.group);this.models[j]=null
    if(old.line)disposeStick(old.line)
    if(old.isGear)disposeStick(old.group)
    else {old.athlete.dispose();old.ball.geometry.dispose();old.ball.material.dispose()}
   }
   if(id===undefined||this.models[j])continue
   if(isGear){
    const group=displayRacket(id)
    this.scene.add(group)
    this.models[j]={id,isGear,alt,group}
   }else{
    const athlete=new Athlete(roster[id],alt,uniform)
    const group=new T.Group(),ball=physicalBall()
    group.add(athlete,ball)
    this.models[j]={id,isGear,alt,group,athlete,ball}
    this.scene.add(group)
   }
  }
  this.syncTrace()
  this.w=0;this.frameKey='';this.separator=-1
  this.draw(0)
 }
 syncTrace(){
  const st=this.st
  for(const model of this.models){
   if(!model||model.isGear)continue
   const {id,group}=model
   const key=st.stroke+'-'+st.variant
   if(st.trace&&model.lineKey!==key){
    if(model.line){group.remove(model.line);disposeStick(model.line)}
    const [lead,finish]=timing(roster[id],st.stroke,st.variant)
    model.line=st.stroke==='footwork'?stepTrace(id,st.variant):makeTrace(t=>previewPose(id,st.stroke,t,st.variant),lead,finish,st.stroke==='serve')
    group.add(model.line)
    model.lineKey=key
   }
   if(model.line)model.line.visible=st.trace
  }
 }
 jog(delta){
  const {start,end}=this.timing
  const st=this.st
  st.paused=true
  st.elapsed=clamp((Math.round(st.elapsed*120)+delta)/120,-start,end)
  this.updatePlay()
  this.draw(0)
 }
 draw(dt){
  const w=this.zone.clientWidth,h=this.zone.clientHeight
  if(!w||!h)return
  const cam=this.camera,st=this.st
  if(w!==this.w||h!==this.h){
   this.w=w;this.h=h
   cam.aspect=w/h
   this.renderer.setPixelRatio(Math.min(2.6,Math.max(1.48,devicePixelRatio||1),Math.sqrt(2700000/(w*h))))
   this.renderer.setSize(w,h,false)
  }
  const gear=st.stroke==='racket'
  const stacked=!!st.wide&&st.split&&w/h<.978
  const compare=st.split&&!stacked
  if(this.stacked!==stacked||this.frameKey==='')this.root.classList.toggle('stacked',stacked)
  this.stacked=stacked
  const bar=stacked?this.root.querySelector('.playerline').offsetHeight:0
  const panelHeight=stacked?Math.floor((h-bar)*.5):h
  if(stacked&&this.separator!==panelHeight){
   this.separator=panelHeight
   this.root.style.setProperty('--divider',panelHeight+'px')
  }
  cam.aspect=(st.grip&&!st.split?Math.floor(w*.5):w)/panelHeight
  const {start,end}=this.timing
  if(!st.paused){
   st.elapsed+=dt*st.rate
   if(st.elapsed>end)st.elapsed=-start
   if(gear)st.spin+=dt*.83
  }
  const t=st.elapsed
  if(this.bar&&document.activeElement!==this.bar||this.bar&&!st.paused)this.bar.value=clamp((start+t)/(start+end))*1000
  this.label.textContent=section(st,t)
  if(this.clock)this.clock.textContent=minutes(t)
  const theta=st.angle,tilt=st.pitch
  const macro=gear&&st.variant!=='standard'
  const heights={head:.482,shaft:.289,grip:.259}
  const height=heights[st.variant]||.834
  const extent=(macro?(st.variant==='head'?.364:st.variant==='shaft'?.259:.148)*(compare?2.138:1):(compare?.967:.553))/cam.aspect
  const key=[cam.aspect,theta,tilt,st.zoom,stacked].join(':')
  if(!gear&&this.frameKey!==key){
   this.frameKey=key
   this.frame=studyFrame(st,cam.aspect,stacked)
  }
  const dist=gear?Math.max(height,extent)*2.07/st.zoom:this.frame.dist
  const mid=gear?0:this.frame.mid,spacingX=gear?(compare?Math.max(.224,cam.aspect*dist*.102):0):this.frame.gap
  cam.position.set(sin(theta)*dist*cos(tilt),mid+sin(tilt)*dist,-cos(theta)*dist*cos(tilt))
  cam.lookAt(0,mid,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const across=vector(1,0,0).applyQuaternion(cam.quaternion)
  const floor=this.ring.material.uniforms.floorOffset.value.set(0,0)
  const calcs=[]
  this.models.forEach((model,j)=>{
   if(!model)return
   const {group,id,athlete,ball}=model
   group.position.copy(across).multiplyScalar((j===0?-1:1)*spacingX)
   if(gear){
    group.rotation.order='ZXY'
    group.rotation.set(.014,PI+(this.drag?0:.31*sin(st.spin)),macro?-.08:compare?-.154:-.369)
    if(macro){
     const focus={head:equipment[id].center,shaft:.211,grip:.025}[st.variant]
     const aim=vector(0,focus-.278,0).applyQuaternion(group.quaternion)
     const gap=({head:.176,shaft:.115,grip:.084})[st.variant]
     group.position.copy(across).multiplyScalar(compare?(j===0?-gap:gap):0).sub(aim)
     group.position.y+=.026*height
    }
   }else{
    const {p,state,held,visible}=previewPose(id,st.stroke,t,st.variant)
    if(st.stroke==='footwork'){
     // Follow each pelvis so the player stays large even on a phone.
     // The grid tracks travelled metres. The shoe marks are in world space.
     group.position.x-=p.x;group.position.z-=p.z
     calcs.push([p.x,p.z])
     floor.x+=p.x/(st.split?2:1);floor.y+=p.z/(st.split?2:1)
     if(j===st.slot){
      const speed=this.root.querySelector('[data-step-speed]')
      if(speed)speed.textContent=Math.hypot(p.vx,p.vz).toFixed(1)+' m/s'
     }
    }
    athlete.pose(p,state)
    if(model.line)model.line.material.uniforms.tick.value=t
    ball.visible=visible
    // The athlete and ball are siblings, so each uses local court coordinates.
    // Applying the hand's world transform would offset the ball twice in Compare.
    ball.position.copy(state.ball)
    rotateBall(ball,state.spin,t)
   }
  })
  const renderer=this.renderer
  if(st.grip){this.gripView.render(this,w,h,panelHeight,stacked);return}
  if(stacked){
   renderer.setScissorTest(true)
   for(let j=0;j<2;j++){
    this.models[0].group.visible=j===0;this.models[1].group.visible=j===1
    if(calcs[j])floor.set(...calcs[j])
    const bottom=j===0?h-panelHeight:0
    renderer.setScissor(0,bottom,w,panelHeight)
    renderer.setViewport(0,bottom,w,panelHeight)
    renderer.render(this.scene,cam)
   }
   this.models[0].group.visible=this.models[1].group.visible=true
   renderer.setScissorTest(false)
   renderer.setViewport(0,0,w,h)
  }else renderer.render(this.scene,cam)
 }
}
