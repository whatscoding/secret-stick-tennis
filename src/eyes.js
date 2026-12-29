import {aimInset} from './aim-art.js'
export {targetLabel} from './aim-art.js'
import {clamp,ease,lerp,smooth} from './physics.js'
import {avatarScale,rhythmOf} from './movement.js'
import {cueWindow,SERVE_MARK,RALLY_METER,returnOpen,swingCue} from './timing.js'
import {B} from './model.js'
const {abs,atan2,cos,sin,hypot,PI,min,max}=Math
// Eye position is sampled from the animated head with low-amplitude height
// changes. Predict the incoming bounce by a fraction of a step and keep
// the horizon level. No shake or head rotation driven by the swing itself.
export function eyes(view,pose,dt){
 const m=view.match,c=view.camera,a=pose.actors[0],sc=avatarScale(a.d)
 const serving=pose.serving===0&&['serve','toss'].includes(pose.phase)
 const incoming=m.phase==='live'&&m.flight?.side===-1
 const me=view.roster[0]
 const head=me.matrices[B.head].elements
 const toss=serving&&pose.phase==='toss'
 // Aim at the displayed ball, including the short transition from the
 // hand to the free-flight path. Never move the ball to suit the camera.
 let h=pose.ball
 if(serving&&me.tossHand){
  const r=rhythmOf(a.d,a.second),lead=(pose.serveStep-1)*r.windup+r.release
  if(lead<.051)h=me.tossHand.clone().lerp(h,ease(lead/.051))
 }
 const active=incoming&&m.active===m.me&&a.plan
 const moving=view.options.motion!==false
 // Leave room for the tossing forearm, then follow the landing back
 // into the usual rally view. Avoid a lens jump at the strike.
 const windup=serving?1:a.swing?.stroke==='serve'?1-ease(a.swing.time/.45):0
 const x=a.x+head[12]*sc*a.d.hand*lerp(.57,.95,windup)
 const z=a.z+.216+.078*windup+head[14]*sc*lerp(.45,.69,windup)
 const y=clamp((head[13]+.134)*sc,1.16*sc,1.9*sc)
 const memory=view.eyes
 if(memory)dt=clamp(dt||m.clock-memory.time,0,.2)
 const cut=!memory||view.initial||Math.abs(memory.x-x)>2.07||Math.abs(memory.z-z)>2.5||m.clock<memory.time||
  (m.phase==='serve'&&memory.phase!=='serve')
 const move=(key,to,rate)=>cut?to:smooth(memory[key],to,rate,dt)
 const eyeY=move('y',lerp(sc*1.633,y,moving?.64:.29),15.2)
 const eyeX=move('x',x,42),eyeZ=move('z',z,42)
 const dz=max(.21,eyeZ-h.z),dx=h.x-eyeX,dy=h.y-eyeY
 const neutral=atan2(-eyeX,max(6,eyeZ+8))*.86
 const sent=m.phase==='live'&&m.flight?.slot===0
 const partner=m.phase==='live'&&!incoming&&!sent
 let yaw=neutral,pitch=serving?-.284:-.162
 const flying=m.phase==='live'&&dz>.22
 const opponentServe=pose.serving!==0&&(m.phase==='toss'||m.phase==='serve')
 if(toss||flying||opponentServe){
  const close=ease((6-dz)/5)
  const projected=active&&a.plan.bx!=null?atan2(a.plan.bx-eyeX,max(.55,eyeZ-a.plan.bz)):0
  const ballAngle=atan2(dx,dz)
  const focus=active?lerp(ballAngle,projected,.32*ease((3.7-dz)/2.9)):ballAngle
  const interact=toss?.38:incoming?.67:partner?.41*ease((dz-.55)/5):dz<1.7?.41:.71
  yaw=lerp(neutral,focus,interact)
  const raw=atan2(dy,hypot(dx,dz))
  pitch=toss?max(-.284,lerp(-.159,raw,.66)):lerp(-.159,raw,incoming?.76:.62)
  if(toss)yaw=lerp(neutral,yaw,ease(pose.serveStep/.28))
  if(!toss&&!incoming&&close>.38&&a.swing)pitch=lerp(pitch,-.04,ease(a.swing.time/.233)*.58)
 }
 const portrait=c.aspect<.91
 // On a narrow screen a fast cross-court return spans much of the
 // horizontal view in the last 40 ms. Lead the head slightly into the
 // player's prepared contact. Keep the live ball within the frame below.
 if(portrait&&active&&m.indicator>=0&&a.plan.bx!=null){
  const lean=ease((.17-m.indicator)/.14)
  const projected=atan2(a.plan.bx-eyeX,max(.36,eyeZ-a.plan.bz))
  yaw=lerp(yaw,projected*.78,lean*.82)
 }
 const limitYaw=portrait?1.24:.91
 yaw=clamp(yaw,-limitYaw,limitYaw)
 pitch=clamp(pitch,-.825,1.11)
 // Keep high lobs and peripheral balls in view with no abrupt zoom.
 const hfov=portrait?1.21:1.71
 const minY=2*atan2(Math.tan(hfov*.5),c.aspect)
 const vfov=clamp(minY,1.075+.116*windup,1.77)
 const alpha=toss?16:active?20:12
 let pan=move('pan',yaw,alpha),tilt=move('tilt',pitch,alpha)
 // A ball passing behind a net player should not pull the view around.
 // Ease out of the follow as the ball leaves play or crosses behind us.
 const front=eyeZ-h.z
 const track=serving||sent||active&&front>.04
 if(!cut){
  const turn=(moving?5.8:4.24)*Math.min(.049,dt)
  pan=clamp(pan,memory.pan-turn,memory.pan+turn)
  tilt=clamp(tilt,memory.tilt-turn,memory.tilt+turn)
 }
 if(track&&!m.waiting&&front>.04){
  // Project onto the *turned* forward axis before computing elevation.
  // Independent yaw/pitch bounds lose high and wide balls in portrait.
  const tanV=Math.tan(vfov*.5),tanH=tanV*c.aspect
  const angle=atan2(dx,front),radius=hypot(dx,front)
  const capX=Math.atan(tanH*(portrait?.8:.78))
  const capY=Math.atan(tanV*.79)
  const center=clamp(angle,-1.3,1.3)
  pan=clamp(pan,center-capX,center+capX)
  const oldTilt=tilt
  for(let k=0;k<3;k++){
   const delta=angle-pan,forward=radius*cos(delta)
   const target=atan2(dy,forward)
   tilt=clamp(clamp(oldTilt,target-capY,target+capY),-1.03,1.23)
   const depth=forward*cos(tilt)+dy*sin(tilt)
   const across=abs(radius*sin(delta))
   if(across<=.83*tanH*depth||k===2)break
   pan=lerp(pan,center,clamp(1-.8*tanH*depth/across,.09,.86))
  }
 }
 // The ball can pass a player on a wide miss. Never whip the camera
 // behind the body in pursuit of a shot that is already out of reach.
 if(!cut){
  const stretched=active&&hypot(a.plan.bx-eyeX,a.plan.bz-eyeZ)>1.62&&front<2
  const step=(stretched?moving?5.95:4.25:7.6)*Math.min(.045,dt)
  pan=clamp(pan,memory.pan-step,memory.pan+step)
  tilt=clamp(tilt,memory.tilt-step,memory.tilt+step)
 }
 view.eyes={x:eyeX,y:eyeY,z:eyeZ,pan,tilt,time:m.clock,phase:m.phase}
 c.position.set(eyeX,eyeY,eyeZ)
 c.lookAt(eyeX+sin(pan)*cos(tilt),eyeY+sin(tilt),eyeZ-cos(pan)*cos(tilt))
 c.fov=vfov*180/PI
 c.updateProjectionMatrix()
 c.updateMatrixWorld(true)
 view.venue.track(c,true)
}

// Shared with the trajectory visibility check. A projected ball approaching
// the bar fades the entire cue, including the label and both rounded ends.
export function dialPlacement(width,height,scale,word,ball,radius=0){
 const u=clamp(scale,.8,1.34),w=143*u,y=height*(height<480?.792:.729)
 const x=(width-w)*.5
 const bounds={left:x-15*u,top:y-(word?37:14)*u,right:x+w+15*u,bottom:y+14*u}
 let alpha=1
 if(ball){
  const margin=clamp(radius,4,36*u)+3
  const gap=max(bounds.left-ball.x,ball.x-bounds.right,bounds.top-ball.y,ball.y-bounds.bottom)
  alpha=ease((gap-margin)/22)
 }
 return {u,w,x,y,bounds,alpha}
}
export function timingDial(view,c,m){
 if(!view.options.hints||m.cut>0)return
 const serving=(m.phase==='serve'||m.phase==='toss')&&m.serving===m.me
 if(!serving&&view.pointerTarget&&m.active===m.me&&['serve','toss'].includes(m.phase)){
  aimInset(view,c,m,view.pointerTarget,false)
  return
 }
 const rally=m.phase==='live'&&m.active===m.me&&returnOpen(m,m.me)
 if(!serving&&!rally)return
 aimInset(view,c,m,view.pointerTarget||(serving?m.serveTarget:m.preview(m.me)),serving)
 if(m.phase==='serve'||m.waiting)return
 const t=serving?m.serveStep:1-clamp(m.indicator/RALLY_METER)
 const text=swingCue(m,view.phoneCue)
 const {u,w,x,y,bounds,alpha}=dialPlacement(view.width,view.height,view.u,text,
  rally?view.project(m.ball):null,rally?view.radius(m.ball,.0335):0)
 const threshold=serving?(view.phoneCue?.serve??SERVE_MARK):1-(view.phoneCue?.rally??cueWindow(m))/RALLY_METER
 view.cueBounds=bounds
 c.save()
 if(rally)c.globalAlpha=alpha
 const line=(x0,x1,col,size)=>{
  c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.lineWidth=size*u;c.strokeStyle=col;c.stroke()
 }
 c.lineCap='round'
 line(x-4*u,x+w+4*u,'#07152cc2',17)
 line(x,x+w,'#c8d7e399',4)
 line(x+threshold*w,x+w,text==='SET'?'#67e9ff':'#d8fd4e',6)
 c.beginPath();c.arc(x+clamp(t)*w,y,5.5*u,0,Math.PI*2)
 c.fillStyle='#fff';c.fill();c.strokeStyle='#11203c';c.lineWidth=1.6*u;c.stroke()
 if(text){
  // If the ball obscures the dial the bottom prompt carries the action.
  if(c.globalAlpha>=.6)view.timingWord=text
  c.font='italic 800 '+Math.round(18*u)+'px Game,sans-serif'
  c.textAlign='center';c.lineWidth=4*u
  c.strokeText(text,x+w/2,y-16*u);c.fillStyle=text==='SET'?'#90f6ff':'#dbfd4f';c.fillText(text,x+w/2,y-16*u)
 }
 c.restore()
}
