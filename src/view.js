import * as T from 'three'
import {aura} from './awakening.js'
import {cut,impactAt} from './finishers.js'
import {impactCamera,drawImpact} from './impact.js'
import {cueWindow} from './timing.js'
import {tickSight,courtSight} from './aim-art.js'
import {eyes,timingDial} from './eyes.js'
import {neighboringCourt} from './neighbors.js'
import {courtside} from './crew.js'
import {CourtLens} from './lens.js'
import {SwingTrail} from './swing-trail.js'
import {Athlete} from './rig.js'
import {replayTrace,traceMesh} from './trace.js'
import {physicalBall,rotateBall} from './ball.js'
import {rhythmOf,tossPeak} from './movement.js'
import {venues} from './roster.js'
import {createStadium,canvasTexture,disposeTree} from './stadium.js'
import {clamp,lerp,smooth,ease,sample,randSeed,legal} from './physics.js'
const P=Math.PI, T2=P*2, v=(...x)=>new T.Vector3(...x)
const ink='#081b37', paper='#fffdf4',volt='#e0ff28',cyan='#5defff'
const palette={serve:'#ffdd56',top:'#ff6e2f',slice:'#54eeff',lob:'#fff8b0',drop:'#a2ff91',smash:'#ff3324',flat:'#eeff77',volley:'#63fff2'}
const vec=v()
const groundMarker=(color,mode)=>{
 const texture=canvasTexture(256,256,(c,w,h)=>{
  c.translate(w/2,h/2)
  c.strokeStyle=color;c.fillStyle=color
  c.lineWidth=6
  if(mode==='shadow'){
   const g=c.createRadialGradient(0,0,0,0,0,126)
   g.addColorStop(0,'#011133a3');g.addColorStop(.5,'#0a12385a');g.addColorStop(1,'#10162f00')
   c.fillStyle=g;c.fillRect(-128,-128,256,256);return
  }
  const circle=(r,f=false)=>{c.beginPath();c.arc(0,0,r,0,T2);f?c.fill():c.stroke()}
  if(mode==='runner'){
   // Keep the footprint readable against the shoe shadows.
   c.lineCap='round'
   for(let i=0;i<4;i++){
    c.beginPath();c.arc(0,0,110,-.55,.55)
    c.strokeStyle='#00133295';c.lineWidth=9;c.stroke()
    c.strokeStyle=color;c.lineWidth=4.5;c.stroke()
    c.rotate(P*.5)
   }
  }else{
   // One low-contrast chalk stroke. The centre stays clear so the
   // ball and its real contact shadow remain distinct at the bounce.
   c.lineCap='round'
   c.lineWidth=mode==='landing'?6:8
   c.globalAlpha=mode==='drill'?.09:.056;circle(103,true)
   c.globalAlpha=1
   for(let j=0;j<4;j++){
    c.beginPath();c.arc(0,0,103,.13,P/2-.13);c.stroke();c.rotate(P/2)
   }
   if(mode!=='landing')circle(10,true)
  }
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
 mesh.rotation.x=-P/2;mesh.renderOrder=2;return mesh
}
function trainingZone([xl,xr,near,far]){
 const map=canvasTexture(512,320,(g,w,h)=>{
  g.fillStyle='#ffd62c29';g.fillRect(0,0,w,h)
  g.fillStyle='#fff89a1a'
  for(let a=-h;a<w;a+=31){
   g.beginPath();g.moveTo(a,0);g.lineTo(a+h,h);g.lineTo(a+h+11,h);g.lineTo(a+11,0);g.fill()
  }
  g.strokeStyle='#ffdb33';g.lineWidth=4;g.strokeRect(4,4,w-8,h-8)
  g.strokeStyle='#ffffaa';g.lineWidth=13
  for(let i=0;i<4;i++){
   g.save();g.translate(i%2?w:0,i>1?h:0);g.scale(i%2?-1:1,i>1?-1:1)
   g.beginPath();g.moveTo(0,54);g.lineTo(0,0);g.lineTo(68,0);g.stroke();g.restore()
  }
 })
 const zone=new T.Mesh(new T.PlaneGeometry(xr-xl,far-near),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 zone.position.set((xl+xr)/2,.009,-(near+far)/2)
 zone.rotation.x=-P/2;zone.renderOrder=1
 return zone
}
function place(mesh,pt,diameter,alpha=1){
 mesh.visible=!!pt
 if(!pt)return
 mesh.position.set(pt.x,.022,pt.z);mesh.scale.setScalar(diameter)
 mesh.material.opacity=alpha
}
import {Film,poseState} from './replay.js'
export class CourtView {
 constructor(canvas,overlay,assets,options){
  this.assets=assets;this.options=options;this.canvas=canvas;this.overlay=overlay
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,stencil:true,alpha:false,powerPreference:'high-performance'})
  this.fx=overlay.getContext('2d')
  this.renderer.autoClear=true
  this.world=new T.Scene()
  this.camera=new T.PerspectiveCamera(37,1,.05,135)
  this.size()
  this.worldUp=v(0,1,0)
  this.roster=[]
  this.effects=[];this.blades=[];this.pulses=[]
  this.shake=0;this.kick=0;this.pull=0
 }
 size(){
  const w=this.width=Math.max(1,innerWidth),h=this.height=Math.max(1,innerHeight)
  const cap=this.options.detail===0?1100000:this.options.detail===2?5100000:2900000
  this.ratio=Math.min(devicePixelRatio||1,2.25,Math.sqrt(cap/(w*h)))
  this.camera.aspect=w/h
  this.renderer.setPixelRatio(this.ratio)
  this.renderer.setSize(w,h,false)
  this.overlay.width=Math.round(w*this.ratio);this.overlay.height=Math.round(h*this.ratio)
  this.fx.setTransform(this.ratio,0,0,this.ratio,0,0)
  this.u=clamp(Math.min(w/1280,h/780),.67,1.85)
  this.inset=null;this.aimMap=null;this.screenBall=null;this.pointerTarget=null
 }
 setup(m){
  this.clear()
  this.size()
  const stage=this.stage=venues[m.opts.stage]
  this.match=m;this.film=new Film()
  this.roster=m.actors.map(p=>new Athlete(p.d,m.opts.alt,stage))
  this.venue=createStadium(stage,m.opts.stage,this.assets,!m.doubles)
  this.crew=courtside(m,stage)
  this.world.add(this.venue.arena,this.crew.root,...this.roster)
  this.neighbors=m.opts.stage===2?neighboringCourt(stage):null
  if(this.neighbors)this.world.add(this.neighbors.root)
  this.lens=new CourtLens(this)
  this.scenic=null;this.parkTime=0
  this.hold=physicalBall();this.world.add(this.hold)
  this.shadow=groundMarker(null,'shadow')
  this.intent={position:v(),visible:false,since:0,locked:false}
  this.bounce=groundMarker('#faffff','landing')
  this.target=groundMarker('#ffca31','drill')
  this.zone=m.retry?.zone?trainingZone(m.retry.zone):m.lesson&&!m.exam?trainingZone(m.lesson.zone):null
  if(this.zone)this.world.add(this.zone)
  this.runners=m.actors.map(p=>groundMarker(p.human===0?volt:p.human===1?cyan:'#fff','runner'))
  this.feet=m.actors.map(p=>groundMarker(null,'shadow'))
  this.world.add(this.shadow,this.bounce,this.target,...this.runners,...this.feet)
  this.sparks=[];this.blades=m.actors.map(()=>new SwingTrail());this.pulses=[]
  this.world.add(...this.blades)
  this.kick=this.shake=this.pull=this.pan=this.extraDepth=this.flash=0
  this.initial=true
  this.eyes=null
  this.closeServe=0
  this.noise=randSeed(4421)
 }
 clear(){
  for(let man of this.roster){this.world.remove(man);man.dispose()}
  if(this.neighbors){this.neighbors.dispose();this.world.remove(this.neighbors.root);this.neighbors=null}
  this.roster=[];this.venue=null;this.match=null;this.crew=null
  this.traceLine=null;this.traceShot=null;this.film=null
  this.lens?.dispose();this.lens=null
  disposeTree(this.world)
  this.renderer.clear()
  this.fx.clearRect(0,0,this.width,this.height)
 }
 project(pt,yOffset=0){
  const a=vec.set(pt.x,pt.y+yOffset,pt.z).project(this.camera)
  return {x:(.5+a.x*.5)*this.width,y:(.5-a.y*.5)*this.height}
 }
 radius(pt,u){
  const dist=this.camera.position.distanceTo(vec.set(pt.x,pt.y,pt.z))
  return u*this.height/(2*Math.tan(this.camera.fov*P/360)*dist)
 }
 notify(e){
  if(!this.match)return
  if(e.name==='reset'){
   this.film.next();this.sparks=[];this.pulses=[]
   for(const b of this.blades)b.clear()
  }
  const motion=this.options.motion
  if(!motion||this.first||this.scenic)return
  if(e.name==='hit'||e.name==='release'){
   const perfect=e.feedback==='Perfect',big=e.name==='release'
   const heavy=e.f.trait==='Heavy drive'&&e.f.mph>63
   const level=big?2.25:heavy?1.67:perfect?1.42:e.stroke==='smash'?1.35:.8
   if(motion){
    this.shake=level*.81;this.kick=level*.61;this.flash=big?.27:perfect?.076:.018
   }
   const tint=big||heavy?e.p.d.ink:perfect?volt:palette[e.f.shot]
   this.burst(e.hit,tint,level)
   this.pulses.push({t:0,p:e.hit,tint,level,hit:true})
  }
  if(e.name==='bounce'){
   const p={x:e.x,y:.03,z:e.z}
   this.pulses.push({t:0,p,tint:'#ffffaf',level:.6})
   if(motion)this.burst(p,volt,.37)
  }
  if(e.name==='dash'||e.name==='brake'){
   this.burst({x:e.p.x,y:.08,z:e.p.z},e.name==='dash'?cyan:'#ffffff',e.name==='dash'?.75:.32)
  }
 }
 burst(p,tint,level){
  const n=Math.round(10*level*(this.options.detail===0?.55:1))
  for(let j=0;j<n;j++){
   const a=this.noise()*T2,s=(1.4+this.noise()*3.8)*level
   this.sparks.push({p:{...p},t:0,ttl:.074+this.noise()*.15,tint:j%3?tint:paper,
    x:Math.cos(a)*s,y:Math.sin(a)*s,z:(this.noise()-.5)*s,w:1+level*this.noise()*2.7})
  }
 }
 // A steady tennis return angle. Frame the player's whole stance and leave
 // a strip of ground between the soles and the transport controls. The
 // camera approaches from the side near the net so the tape cannot hide feet.
 footCamera(pose){
  const f=this.film,c=this.camera,p=pose.actors[f.footMark.receiver],s=p.side
  const base=f.footMark.p,ref=f.clip[f.footMark.index].actors[p.slot]
  const h=clamp(p.d.k.height,.93,1.1),aspect=c.aspect
  const dir=ref.x<-.5?1:ref.x>.5?-1:base.x<0?1:-1
  const net=ease((4.5-Math.abs(p.z))/3.5)
  const turn=dir*(.26+net*1.31)-s*f.orbit
  const dx=Math.sin(turn),dz=-s*Math.cos(turn)
  const edge=(pos,d,a,b)=>Math.abs(d)<1e-5?Infinity:((d>0?b:a)-pos)/d
  const radius=Math.max(1.42,Math.min(4.52,edge(p.x,dx,-7.1,7.35),edge(p.z,dz,-17.24,17.24)))
  const span=Math.max((this.height<425?3.37:this.height<610?3.12:2.98)*h,1.76/aspect)
  const mid=(this.height<610?.786:.843)*h-.32*(f.zoom-1)
  const level=Math.max(.22,.68+net*.47+radius*f.tilt)
  c.position.set(p.x+dx*radius,level,p.z+dz*radius)
  c.lookAt(p.x,mid,p.z)
  c.fov=2*Math.atan(span*.5/(Math.hypot(radius,level-mid)*f.zoom))*180/P
  c.updateProjectionMatrix();c.updateMatrixWorld(true)
  this.venue.track(c,true)
 }
 // All close shots use the recorded pose and world coordinates. Moving the
 // camera cannot change the athlete's grip, meeting point or ball trajectory.
 featureShot(pose,celebrate){
  const f=this.film,c=this.camera,aspect=c.aspect
  const focus=celebrate?null:f.focus
  const p=pose.actors[celebrate?(pose.moment?.slot??this.match.celebrant):focus.slot]
  const s=p.side,h=p.d.hand,scale=p.d.k.height
  const portrait=aspect<1.05,calm=!this.options.motion
  let x=p.x,z=p.z
  if(celebrate){
   const t=ease((pose.timer-.17)/2)
   const span=portrait?2.9:1.86-t*.33
   const radius=3.95-t*.55
   const center=portrait?1.14:1.318*scale
   const shift=portrait?0:Math.min(1,span*aspect*.19)
   const offset=s*h*(.17-.43*t)
   c.position.set(x+offset-s*shift,1.18+t*.32,z-s*radius)
   c.lookAt(x-s*shift,center,z)
   c.fov=2*Math.atan(span*.5/radius)*180/P
  }else{
   const w=focus.p.swing,serve=w.stroke==='serve',high=serve||w.stroke==='smash'
   const d=calm?0:f.delta
   const side=s*h*(high?1:w.wing)
   // The server tosses toward this camera, so leave space for parallax.
   // Return to a closer view by the time the player lands.
   const extra=serve?Math.max(0,tossPeak(p.d,p.second,p.tossKind??p.serveKind)+.68-3.35*scale)*(calm?1:ease((.21-d)/.486)):0
   const spanV=(high?3.86:2.83)*clamp(scale,.94,1.11)+extra
   const radius=5.12-.432*ease((d+.56)/.91)
   const span=Math.max(spanV,(high?2.13:3.28)/aspect)
   const mid=high?1.42*scale+extra*.5:1.008*scale
   // Offset the center toward the ball, easing away from the contact
   // anchor as the player sprints in and recovers.
   const center=ease((Math.abs(d)-.06)/.48)
   const hx=clamp((w.hit.x-focus.p.x)*.44,-.74,.74)
   x=lerp(focus.p.x+hx,x+hx*.47,center)
   z=lerp(focus.p.z,z,center)
   const offset=clamp(x+side*(high?1.52:1.045)*(calm?.72:1-1.42*ease((d+.613)/1.023)),-7.052,7.32)-x
   const lens=Math.sqrt(Math.max(.1,radius*radius-offset*offset))
   const height=Math.abs(p.z)<4.68?2.03:high?1.114:1.38
   if(f.mode===2&&(f.orbit||f.tilt||f.zoom!==1)){
    // Swing the lens around the player. Shorten the boom at the boundary
    // and adjust FOV with it to keep a stationary hitter the same size.
    const angle=Math.atan2(offset,lens)-s*f.orbit
    const dx=Math.sin(angle),dz=-s*Math.cos(angle)
    const edge=(origin,direction,lo,hi)=>Math.abs(direction)<1e-5?Infinity:((direction>0?hi:lo)-origin)/direction
    const boom=Math.max(1.3,Math.min(radius,edge(x,dx,-7.26,7.49),edge(z,dz,-17.4,17.4)))
    const level=Math.max(Math.abs(p.z)<3.8?1.79:.39,mid+boom*((height-mid)/radius+f.tilt))
    c.position.set(x+dx*boom,level,z+dz*boom)
    const targetHeight=mid+(high?.48:.118)*(f.zoom-1)
    c.lookAt(x,targetHeight,z)
    c.fov=2*Math.atan(span*.5/(Math.hypot(boom,level-targetHeight)*f.zoom))*180/P
   }else{
    c.position.set(x+offset,height,z-s*lens)
    c.lookAt(x,mid,z)
    c.fov=2*Math.atan(span*.5/radius)*180/P
   }
  }
  c.updateProjectionMatrix();c.updateMatrixWorld(true)
  this.venue.track(c,true)
 }
 pointCamera(pose,dt,replay){
  const m=this.match,c=this.camera,aspect=c.aspect
  c.near=this.first?.073:.05
  c.userData.eyeView=this.first
  if(this.first){
   this.tight=this.celebrate=false
   eyes(this,pose,dt)
   return
  }
  this.eyes=null
  if(this.scenic){
   this.tight=this.celebrate=false
   const {angle,time}=this.scenic
   const portrait=aspect<.9
   if(angle===3){
    // Bench cam is voluntary and pauses only the local match. It never
    // drives the follow camera, the player positions or the match clock.
    const spot=this.crew.spot(this.scenic.focus)
    const drift=Math.sin(time*.32)*.14
    if(spot){
     const z=spot.z,x=spot.x
     const offset=spot.tall?1.15:0
     c.position.set(x+3,spot.y+.21+offset*.19,z+.41+drift)
     c.lookAt(x+.12,spot.y-.051,z)
     c.fov=2*Math.atan(Math.max(.22,.179/aspect))*180/P
    }else{
     c.position.set(-1.11,1.25,-4.59+drift)
     c.lookAt(-7.5,.92,-4.67)
     c.fov=2*Math.atan(Math.max(.258,.529/aspect))*180/P
    }
    c.updateProjectionMatrix();c.updateMatrixWorld(true)
    this.venue.track(c,true)
    return
   }
   if(this.venue.tour){
    this.venue.tour(c,angle,time)
    c.updateProjectionMatrix();c.updateMatrixWorld(true)
    this.venue.track(c,true)
    return
   }
   const x=angle===1?(portrait?16.91:13.32)+Math.sin(time*.23)*1.07:Math.sin(time*.28)*1.25
   c.position.set(x,angle===1?6.72:5.53,angle===2?-21.74:angle===1?(portrait?26.9:25.1):21.74)
   c.lookAt(angle===1?portrait?18.07:16.72:0,angle===1?.19:.82,angle===1?3.14:0)
   c.fov=(portrait?Math.min(78,33/aspect):angle===1?Math.max(39,53/aspect):40)
   c.updateProjectionMatrix();c.updateMatrixWorld(true)
   this.venue.track(c,true)
   return
  }
  this.celebrate=!replay&&this.options.motion&&pose.phase==='break'&&!m.drill&&pose.timer>=.21
  this.tight=this.celebrate||replay&&this.film.close
  if(replay&&this.film.feet){c.userData.eyeView=true;this.footCamera(pose);return}
  if(this.tight){c.userData.eyeView=true;this.featureShot(pose,this.celebrate);return}
  if(replay){
   const f=this.film
   const d=ease((f.time-(f.marks.at(-1)?.time||0)-.23)/1.4)
   const follow=f.mode===0
   const pan=follow?lerp(-2.65,2.5,ease(f.time/f.duration)):0
   const h=aspect<1.1?17.7:follow?7.75-2.32*d:8.7
   const z=aspect<1.1?21:23.8
   c.position.set(pan,h,z)
   const theta=Math.atan((h-.25)/(z+12))
   const near=Math.atan(h/(z-13.72))
   const angle=lerp(theta,near,.51)
   c.lookAt(follow?pan*.21+pose.ball.x*.28:0,0,z-h/Math.tan(angle))
   c.fov=2*Math.atan(Math.max(.298,Math.tan((near-theta)*.5)/.656,(m.doubles?8.39:7.23)/Math.hypot(z-13.72,h)/aspect))*180/P
   c.updateProjectionMatrix();c.updateMatrixWorld(true)
   this.venue.track(c)
   return
  }
  const fixed=this.options.cam===1||this.options.motion===false||m.mode==='versus'||m.mode==='coop'
  let behind=pose.actors[0],isDoubles=m.doubles
  if(m.doubles&&m.active?.side===1&&m.active.slot===2)behind=pose.actors[2]
  const closeView=aspect>1.14&&!fixed
  const followTall=aspect<1.08&&!fixed
  const serveClose=(closeView||followTall)&&this.options.cam===0&&!isDoubles&&pose.serving===0&&['serve','toss'].includes(pose.phase)
  this.closeServe=this.initial?+serveClose:smooth(this.closeServe,+serveClose,serveClose?4.7:2.88,dt)
  const incoming=(followTall||closeView)&&m.active?.side===1&&m.active.plan&&m.phase==='live'
  const lead=incoming?ease((.86-m.indicator)/.73)*(followTall?.414:.571):0
  const anchor=incoming?lerp(behind.x,m.active.plan.bx,lead):behind.x
  const targetPan=clamp(anchor*(isDoubles?followTall?.205:.295:closeView?.679:followTall?.814:.29)+pose.ball.x*(followTall?.085:.068),-4.26,4.26)
  const depth=Math.max(...pose.actors.map(p=>p.z))
  this.pan=this.initial&&!fixed?targetPan:smooth(this.pan,fixed?0:targetPan,followTall?7.8:closeView?6.57:4.1,dt)
  this.extraDepth=smooth(this.extraDepth,clamp(depth-12.61,0,2.42),5.25,dt)
  const mobile=aspect<1.08,zoom=this.options.cam===2&&!isDoubles&&!mobile&&!fixed
  let dist=(fixed?23.75:zoom?20.78:21.74)+(isDoubles?1.57:0)+this.extraDepth*.91
  let height=(fixed?8.97:zoom?5.27:6.61)+(isDoubles?.65:0)
  const tall=clamp((1.1-aspect)/.62),vert=ease(tall)
  height+=vert*(18.93-height)
  dist-=vert*1.43
  let leftDyn=this.pan*(1-vert*.87)
  const far=Math.atan(height/(dist+11.885)),near=Math.atan(height/(dist-12.32-this.extraDepth*.89))
  const half=(near-far)*.5
  const halfWidth=isDoubles?7.37:6.51
  const t0=far+(near-far)*.38
  const normal=Math.tan(half)/.596
  const wide=Math.min(normal,.64)
  const tanFov=Math.max(wide,halfWidth/(Math.hypot(dist-12.32,height)*.92*aspect))
  const tilt=t0+vert*.094
  const orientation=mobile?0:Math.min(.06,(aspect-1.55)*.08)
  const gamma=tilt+orientation*.21
  c.fov=2*Math.atan(tanFov)*180/P
  let lookX=leftDyn*.34,lookY=0,lookZ=dist-height/Math.tan(gamma)
  if(followTall){
   // A lower baseline camera in portrait gives the character room to
   // animate above the controls. The service view eases out on contact.
   const low=this.options.cam===2&&!isDoubles
   const tight=this.closeServe
   const depth=this.extraDepth*.88
   const baseline=12.42+depth
   dist=22.19+depth-tight*2.09+(isDoubles?1.67:0)
   height=(low?6.35:isDoubles?11.2:8.86)-tight*2.84
   const near=Math.atan2(height,dist-baseline)
   const far=Math.atan2(height,dist+11.9)
   const span=(low?3.75:isDoubles?6.48:4.09)-tight*1.19
   const fill=clamp((.88-aspect)/.409)
   const toes=.504-fill*.124
   const ballAngle=Math.atan2(height-pose.ball.y-.25,dist-pose.ball.z)
   const airSpace=ease((pose.ball.y-3.21)/.83)*Math.tan((near-ballAngle)*.5)/(toes*.5+.337)
   const tangent=Math.max(airSpace,span/(Math.hypot(dist-baseline,height)*aspect*.974),Math.tan((near-far)*.645)/.748)
   c.fov=2*Math.atan(tangent)*180/P
   const theta=near-Math.atan(tangent*toes)
   leftDyn=this.pan
   lookZ=dist-height/Math.tan(Math.max(.035,theta))
   lookX=leftDyn*.71
  }
  if(closeView){
   // Keep the player's eyes below the far baseline during the toss. The
   // follow camera eases out as a return comes back and follows a net rush.
   const nearServe=this.closeServe
   const rush=isDoubles?0:clamp(10.76-behind.z,0,7)*.34
   dist=(zoom?19.97:isDoubles?20.9:19.57)-nearServe*2.11+this.extraDepth*.96-rush
   height=(zoom?2.68:isDoubles?4.86:4.29)-nearServe*1.73+clamp(pose.ball.y-2.95,0,4)*.2
   const angleFar=Math.atan2(height,dist+11.885)
   const angleNear=Math.atan2(height,dist-12.39-this.extraDepth*.92+rush*1.77)
   const gap=angleNear-angleFar
   const fScale=zoom?.325:isDoubles?.365:.335
   // Set the lens before the toss. Spin can still be selected at release,
   // so reserve enough headroom even for the highest kick variation.
   const headroom=clamp((tossPeak(behind.d,behind.second,'kick')-3.035)/.82)
   const minTan=.318+nearServe*(.052+.119*headroom)+(zoom?.027*headroom:0)
   const toes=zoom?.574:isDoubles?.601:.655
   const ballAngle=Math.atan2(height-pose.ball.y-.36,dist-pose.ball.z)
   const airSpace=ease((pose.ball.y-3.18)/.86)*Math.tan((angleNear-ballAngle)*.5)/(toes*.5+.342)
   const tangent=Math.max(minTan,Math.tan(gap*(1-fScale))/.694,airSpace,(isDoubles?6.86:4.77-nearServe*.93)/Math.hypot(dist-12.39-this.extraDepth*.95+rush*1.77,height)/aspect)
   c.fov=2*Math.atan(tangent)*180/P
   const theta=angleNear-Math.atan(tangent*toes)
   lookZ=dist-height/Math.tan(Math.max(.035,theta))
   lookX=leftDyn*(.47-nearServe*.41)
  }
  {
   c.position.set(leftDyn*(followTall?1:closeView?.98:1.17)-this.closeServe*behind.d.hand*(followTall?.23:.72),height,dist)
   c.lookAt(lookX,lookY,lookZ)
   if(m.cut>0&&this.options.motion)c.fov*=1-.055*Math.sin(m.cut/.64*P)
   if(this.options.motion){
    c.fov*=1-.014*this.kick
    c.rotateZ(this.shake*.00084*Math.sin(m.clock*80))
    c.rotateX(this.shake*.00065*Math.sin(m.clock*111))
   }
  }
  c.updateProjectionMatrix();c.updateMatrixWorld(true)
  this.venue.track(c)
 }
 draw(dt=1/60,replay=false){
  const m=this.match
  const pose=replay?this.film.frame(dt):poseState(m)
  const flight=replay?pose.flight:m.flight
  const ball=pose.ball
  const serving=pose.phase==='serve'||pose.phase==='toss'
  this.shake*=Math.exp(-16*dt);this.kick*=Math.exp(-10*dt)
  this.flash=m.phase==='live'?this.flash*Math.exp(-20*dt):0
  if(m.teamSingles){
   // The frame owns its player identities. A replay may show the previous pair.
   for(const [i,p] of pose.actors.entries()){
    const old=this.roster[i]
    if(old.d.i===p.d.i)continue
    this.world.remove(old);old.dispose()
    this.roster[i]=new Athlete(p.d,m.opts.alt,this.stage)
    this.world.add(this.roster[i]);this.blades[i].clear()
    this.initial=true;this.eyes=null
   }
  }
  const burst=!replay&&!this.scenic&&cut(m)
  this.first=!burst&&!replay&&!this.scenic&&!(m.teamSingles&&m.opts.connected&&m.opts.localPlayer!==m.me.d.i)&&this.options.cam===3&&!['versus','coop'].includes(m.mode)
  if(this.first)this.roster[0].pose(pose.actors[0],pose,true)
  if(burst)impactCamera(this,burst)
  else this.pointCamera(pose,dt,replay)
  if(!replay)this.parkTime+=dt
  const parkClock=replay?pose.clock:this.scenic?this.parkTime:pose.clock
  this.venue.tick?.(this.options.motion?parkClock:0,m)
  if(this.neighbors)this.neighbors.tick(replay?pose.clock:this.parkTime,this.camera)
  const bench=this.scenic?.angle===3
  this.crew.tick(bench?{...pose,phase:'watch'}:pose,this.camera,parkClock,!this.options.motion)
  pose.actors.forEach((p,i)=>{
   const a=this.roster[i]
   a.visible=!bench
   const headcam=this.first&&i===0
   // Retime the last fraction of the same swing behind the cut-in.
   // Never rewind an actor in the live simulation or on the network.
   if(burst?.p===p&&!burst.walk&&this.options.motion&&p.swing&&burst.t<impactAt){
    const pre=clamp((impactAt-burst.t)/.36)
    const time=-.193*pre*(1.63-.63*pre)
    a.pose({...p,wind:null,swing:{...p.swing,time,from:null}},pose)
   }else if(!headcam)a.pose(p,pose)
   else a.frameArms(this.camera)
   a.u.firstPerson.value=headcam?1:0
   if(a.cel)a.cel.visible=!headcam
   if(a.print)a.print.visible=headcam||a.bounce.distanceToSquared(this.camera.position)<51
   const action=p.wind||p.swing
   const hitting=action?Math.abs(action.time)<.21:pose.phase==='toss'&&pose.serving===i&&pose.serveStep>.83
   this.blades[i].sample(a,pose.clock,hitting&&this.options.motion&&!this.tight&&!this.first&&!this.scenic&&!replay)
   const hot=(p.slot===m.receiver&&!serving||p.slot===m.server&&serving)
   place(this.runners[i],!burst&&!headcam&&!this.scenic&&!replay&&p.human>=0&&pose.phase!=='break'&&p,1.48,hot?.85:.46)
   place(this.feet[i],!bench&&p,1.32,.42)
  })
  const f=this.film
  const wantTrace=replay&&f.trace&&f.mode===2&&f.focus
  if(wantTrace&&this.traceShot!==f.focus){
   if(this.traceLine){
    this.world.remove(this.traceLine)
    this.traceLine.geometry.dispose();this.traceLine.material.dispose()
   }
   const info=replayTrace(f)
   this.traceShot=f.focus;this.traceLine=info?traceMesh(info):null
   if(this.traceLine)this.world.add(this.traceLine)
  }
  if(this.traceLine){
   this.traceLine.visible=!!wantTrace
   this.traceLine.material.uniforms.tick.value=f.delta
  }
  const server=pose.actors[pose.serving]
  const launch=rhythmOf(server.d,server.second)
  const release=pose.phase==='toss'?(pose.serveStep-1)*launch.windup+launch.release:-1
  // At close range a seam-shaded 3D ball is occluded by the racket and
  // the player's hand. Use the high visibility overlay at broadcast scale.
  const closeBall=this.first&&this.radius(ball,.0335)>=Math.max(3.7,4.85*this.u)
  this.hold.visible=!burst?.walk&&!bench&&!this.celebrate&&(serving&&release<.111||this.tight&&Math.abs(ball.z)<19||closeBall)
  if(this.hold.visible){
   const mix=ease(release/.111)
   if(!serving||release>=.111){
    this.hold.position.copy(ball)
    this.hold.scale.setScalar(1)
    rotateBall(this.hold,flight?.launch,flight?.time??0,flight)
   }else{
   this.hold.position.copy(this.roster[pose.serving].tossHand).lerp(ball,ease(release/.051))
   this.hold.scale.setScalar(this.tight||this.first?1:1+mix*1.12)
   this.hold.rotation.set(.37,.89,.723+mix*.83)
   }
  }
  place(this.shadow,!bench&&!this.celebrate&&ball,.37+ball.y*.054,.96-clamp(.08*ball.y))
  const assist=!burst&&!this.scenic&&!replay&&this.options.hints
  const target=m.active?.charge&&m.active.human>=0&&m.preview(m.active)
  const landing=flight&&!flight.bounced&&flight.side===-1&&legal(flight,m.netWidth)&&{x:flight.x1,z:flight.z1}
  place(this.bounce,assist&&landing,.81,.51)
  if(this.zone)this.zone.visible=!this.scenic&&!replay&&m.phase==='live'&&(m.retry?.zone?m.rally<=m.retry.rally+1:m.rally<3)
  place(this.target,!this.scenic&&!replay&&m.target,m.target?.r*2.46,.67)
  this.screenBall=!burst&&!replay&&!this.scenic&&m.phase==='live'?this.project(ball):null
  this.pointerTarget=!burst&&!replay&&!this.scenic&&!this.celebrate&&this.aimSample?.()
  const ghost=this.pointerTarget
  tickSight(this,m,dt,assist&&!this.celebrate&&(ghost||(serving?m.serving.human>=0&&m.serveTarget:target)))
  this.inkFrame=null
  if(burst&&!burst.walk&&this.options.motion){
   const dif=burst.t-impactAt
   if(dif>=-.307&&dif<.165){
    const mark=this.project(ball)
    this.inkFrame={paper:dif>=-.028&&dif<.067,x:mark.x/this.width,y:mark.y/this.height,slot:burst.p.slot,color:burst.move.ink,flash:1-clamp(Math.abs(dif)*6)}
   }
  }
  this.lens.render(this)
  const ctx=this.fx
  ctx.clearRect(0,0,this.width,this.height)
  this.aimBounds=null;this.aimMap=null;this.cueBounds=null;this.timingWord=null;this.strokeBounds=null
  if(this.first||this.scenic||this.celebrate||replay||!this.options.motion){
   this.sparks.length=this.pulses.length=0
  }
  if(this.scenic)return
  if(burst){
   this.overPad='';this.initial=true
   this.sparks.length=this.pulses.length=0
   drawImpact(this,ctx,burst)
   return
  }
  ctx.save()
  if(!replay&&!this.celebrate)aura(this,ctx,m)
  if(!this.first&&!replay&&!this.celebrate&&this.options.motion)this.drawFX(ctx,dt)
  if(!replay&&!this.celebrate)courtSight(this,ctx,m)
  if(!this.hold.visible&&!this.tight)this.drawBall(ctx,ball,flight,pose)
  this.overPad=''
  if(!replay&&this.width>this.height&&m.phase==='live'&&m.active?.side===1&&m.indicator<.48){
   const pt=this.project(ball)
   if(pt.y>this.height*.485)this.overPad=pt.x>this.width*.703?'right':pt.x<this.width*.24?'left':''
  }
  if(!replay)this.helpers(ctx,m)
  if(!replay&&!this.celebrate&&m.mode!=='versus'&&m.mode!=='coop')timingDial(this,ctx,m)
  if(!this.first&&this.flash>.008&&!replay&&m.phase==='live'){
   ctx.fillStyle='rgba(255,255,246,'+this.flash+')'
   ctx.fillRect(0,0,this.width,this.height)
  }
  ctx.restore()
  this.initial=false
 }

 drawFX(c,dt){
  c.save();c.lineCap='round';c.lineJoin='round'
  const base=this.u
  for(let q of this.sparks){
   q.t+=dt;const r=q.t/q.ttl
   if(r>=1)continue
   const at=t=>this.project({x:q.p.x+q.x*t,y:Math.max(.03,q.p.y+t*q.y-t*t*5),z:q.p.z+t*q.z})
   let a=at(q.t*(1-.34*(1-r))),b=at(q.t)
   c.globalAlpha=1-r*r;c.strokeStyle=q.tint;c.lineWidth=(1-r)*q.w*base
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()
  }
  this.sparks=this.sparks.filter(q=>q.t<q.ttl)
  for(const q of this.pulses){
   q.t+=dt
   const u=q.t/(q.hit?.182:.26)
   if(u>=1)continue
   const a=this.project(q.p),r=(4+Math.pow(u,.62)*37)*base*q.level
   c.globalAlpha=(1-u)**2
   c.lineWidth=base*(1-u)*3;c.strokeStyle=q.tint
   c.beginPath();c.ellipse(a.x,a.y,r,r*(q.hit?.813:.29),q.hit?-.42:0,0,T2);c.stroke()
   if(q.hit){
    const flare=c.createRadialGradient(a.x,a.y,0,a.x,a.y,r*1.48)
    flare.addColorStop(0,'#ffffff');flare.addColorStop(.32,q.tint);flare.addColorStop(1,q.tint+'00')
    c.fillStyle=flare;c.fillRect(a.x-r*1.5,a.y-r*1.5,r*3,r*3)
    c.save();c.translate(a.x,a.y);c.rotate(-.42);c.fillStyle=paper
    for(let j=0;j<8;j++){
     c.rotate(P/4);c.beginPath();c.moveTo(.2*r,3.2*base);c.lineTo(r*(j%2?.82:1.39),0)
     c.lineTo(.21*r,-2.1*base);c.fill()
    }
    c.restore()
   }
  }
  this.pulses=this.pulses.filter(q=>q.t<.32)
  c.restore()
 }
 drawBall(c,pt,f,pose){
  if(this.first&&vec.set(pt.x,pt.y,pt.z).applyMatrix4(this.camera.matrixWorldInverse).z>=-.045)return
  const b=this.project(pt)
  if(Math.abs(pt.z)>19&&pose.phase==='break')return
  const r=this.first?clamp(this.radius(pt,.0335),Math.max(3.7,4.85*this.u),36*this.u):clamp(this.radius(pt,.084),4.91*this.u,14*this.u)
  const drive=f?.trait==='Heavy drive'&&f.mph>63
  const tint=drive?this.match.actors[f.slot].d.ink:f?palette[f.shot]:volt
  c.save()
  if(f&&f.time>.002){
   const tail=this.first?.036:drive?.118:f.shot==='smash'?.115:.071
   let prev=b
   c.lineJoin='round';c.lineCap='round'
   const n=this.options.detail===0?6:13
   for(let i=1;i<=n;i++){
    const u=i/n
    const world=sample(f,Math.max(0,f.time-u*tail))
    if(this.first&&vec.set(world.x,world.y,world.z).applyMatrix4(this.camera.matrixWorldInverse).z>=-.09)break
    const next=this.project(world)
    c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(next.x,next.y)
    c.strokeStyle=tint;c.lineWidth=r*1.78*(1-u*.92)
    c.globalAlpha=(1-u)*.91;c.stroke()
    c.strokeStyle=paper;c.lineWidth=Math.max(.6,c.lineWidth*.37)
    c.globalAlpha=(1-u)*.91;c.stroke()
    prev=next
   }
  }
  c.globalAlpha=1
  c.translate(b.x,b.y)
  c.shadowColor=tint;c.shadowBlur=7*this.u
  const grad=c.createRadialGradient(-r*.4,-r*.45,0,0,0,r)
  grad.addColorStop(0,'#ffffe4');grad.addColorStop(.53,'#edff3a');grad.addColorStop(.96,'#c6ed1b')
  c.fillStyle=grad;c.beginPath();c.arc(0,0,r,0,T2);c.fill()
  c.shadowBlur=0;c.strokeStyle='#4b561c';c.lineWidth=Math.max(.93,r*.108);c.stroke()
  c.rotate(pose.clock*(f?13:1))
  c.lineWidth=r*.175;c.strokeStyle='#ffffec'
  for(let side=0;side<2;side++){
   c.beginPath();c.arc(0,r*1.29,r*.89,-2.421,-.721);c.stroke();c.rotate(P)
  }
  c.restore()
 }
 helpers(c,m){
  const serving=m.phase==='serve'||m.phase==='toss'
  const p=serving?m.serving:m.active
  if(m.phase==='break'||m.phase==='fault'||m.phase==='done'||m.cut>0)return
  const u=this.u,show=this.options.hints
  for(let q of m.actors){
   if(q.human<0||this.first)continue
   let a=this.project({x:q.x,y:q.d.k.height*1.89,z:q.z})
   const active=q===p
   const distance=this.radius({x:q.x,y:1.5,z:q.z},.29)
   c.save();c.translate(a.x,a.y)
   const tint=q.human===0?volt:cyan
   const name=m.doubles||m.mode==='versus'||m.timer<.44&&m.phase==='serve'
   if(active&&q.charge&&show&&!q.charge.motion){
    const pos=this.project({x:q.x,y:1.02,z:q.z})
    const r=Math.max(14*u,distance*1.13)
    c.save();c.translate(pos.x-a.x+r*2.36*(q.x>2?-1:1),pos.y-a.y)
    c.fillStyle=ink+'da';c.beginPath();c.arc(0,0,r*.73,0,T2);c.fill()
    c.strokeStyle='#ffffff61';c.lineWidth=2.3*u;c.beginPath();c.arc(0,0,r*.7,0,T2);c.stroke()
    c.lineWidth=3.7*u;c.strokeStyle=q.charge.perfect?paper:volt
    c.beginPath();c.arc(0,0,r*.7,-P/2,-P/2+T2*q.charge.power);c.stroke()
    c.fillStyle=c.strokeStyle;c.font='italic 800 '+Math.max(11.5*u,r*.73)+'px Game, sans-serif'
    c.textBaseline='middle';c.textAlign='center';c.fillText(q.charge.perfect?'!':Math.round(100*q.charge.power),0,-.8)
    c.restore()
   }
   if((!serving||q!==m.serving)&&!q.swing){
    c.fillStyle=tint;c.strokeStyle=ink;c.lineWidth=1.44*u
    c.beginPath();c.moveTo(-8*u,-11*u);c.lineTo(8*u,-11*u);c.lineTo(0,-3*u);c.closePath();c.stroke();c.fill()
    if(name){
     c.font='italic 800 '+15*u+'px Game,sans-serif';c.textAlign='center'
     c.fillStyle=ink;c.fillRect(-14*u,-33*u,28*u,21*u)
     c.fillStyle=tint;c.fillText('P'+(q.human+1),0,-17*u)
    }
   }
   c.restore()
  }
  if(!show||!p||p.human<0)return
  if(!this.first&&m.phase==='live'&&p.plan&&m.indicator>.02&&m.indicator<.85){
   const count=clamp(m.indicator/.85)
   const x=this.project({x:p.plan.bx,y:.012,z:p.plan.bz})
   const r=this.radius({x:p.plan.bx,y:0,z:p.plan.bz},.26)+22*u*count
   c.save();c.translate(x.x,x.y);c.globalAlpha=.85
   c.lineWidth=2.3*u;c.strokeStyle=m.indicator<cueWindow(m)?volt:paper
   c.beginPath();c.ellipse(0,0,r,r*.43,0,0,T2);c.stroke()
   c.restore()
  }
  if(!this.first&&m.phase==='toss'&&(m.mode==='versus'||m.mode==='coop')){
   const origin=this.project({x:p.x+(p.x>0?-1:1)*1.14,y:1.9,z:p.z})
   const r=clamp(this.radius({x:p.x,y:1.87,z:p.z},.37),24*u,41*u)
   c.save();c.translate(origin.x,origin.y)
   c.lineCap='round';c.lineWidth=10*u;c.strokeStyle=ink+'de'
   c.beginPath();c.arc(0,0,r,0,T2);c.stroke()
   c.lineWidth=6.8*u
   c.strokeStyle=volt;c.beginPath();c.arc(0,0,r,P*.96,P*1.5);c.stroke()
   const a=T2*m.serveStep-P/2
   c.lineWidth=3*u;c.strokeStyle=paper;c.beginPath();c.arc(0,0,r,-P/2,a);c.stroke()
   c.fillStyle=paper;c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a),5*u,0,T2);c.fill()
   if(m.serveBoost){
    c.fillStyle=volt;c.font='italic 800 '+15*u+'px Game,sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.shadowColor=ink;c.shadowBlur=5;c.fillText('MAX',0,0)
   }
   c.restore()
  }
 }
}
