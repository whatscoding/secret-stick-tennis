// Hand-drawn impact keyframes with real-time camera motion, particle
// trajectories, perspective shock fronts and trails driven by the actual ball.
import {clamp,ease,lerp} from './physics.js'
import {impactAt,landingAt,fullCharge,specials} from './finishers.js'
const {PI,sin,cos,abs,hypot,min,max,exp,pow}=Math
const tau=PI*2
const fract=n=>n-Math.floor(n)
const rand=i=>fract(5187.314*sin(i*17.193+6.317))
const seeds=Array.from({length:164},(_,i)=>[rand(i+78),rand(i+391),rand(i+1317),rand(i+2981)])
const cells=new Map()

// Leave the string bed and the incoming ball unobstructed. Each ember
// follows a point on the projected hoop, including in the head camera.
export function aura(v,c,m){
 if(!v.options.motion||!m.opts.signatures||m.drill||m.retry||m.winner)return
 const u=min(v.width,v.height)
 for(const p of m.actors){
  if(p.stars!==fullCharge)continue
  const player=v.roster[p.slot],move=specials[p.d.i]
  if(!player?.visible||!move)continue
  const r=clamp(v.radius(player.bounce,.205),3,u*.138)
  const {x,y}=v.project(player.bounce)
  if(!Number.isFinite(x+y)||x<-r||y<-r||x>v.width+r||y>v.height+r)continue
  const t=m.clock*(p.armed?1.68:1)
  const tx=v.project(player.tip),rot=Math.atan2(tx.y-y,tx.x-x)
  c.save()
  c.translate(x,y);c.rotate(rot)
  const visibility=(p.armed?.84:.48)*(p.human<0?.72:1)
  const size=clamp(hypot(tx.x-x,tx.y-y),r*.6,r*1.28)
  for(let j=0;j<3;j++){
   const a=2.9*t+j*tau/3,k=1+.123*sin(j*2+t*5)
   c.strokeStyle=j===0?'#fff':j===1?move.light:move.ink
   c.globalAlpha=visibility
   c.lineWidth=clamp(.038*r,1,3)
   c.beginPath();c.ellipse(0,0,size*k,r*.82*k,0,a,a+(p.armed?1.56:1.03));c.stroke()
   const sx=size*k*cos(a),sy=r*.82*k*sin(a)
   flare(c,sx,sy,r*.43+2.1,move.light,.86)
  }
  for(let i=0;i<18;i++){
   const [a,g,z]=seeds[i],b=a*tau+t*1.05,age=fract(t*(.91+g*.48)+z),d=1+.7*age
   c.globalAlpha=visibility*(1-age)
   streak(c,size*d*cos(b),r*d*.82*sin(b),b+.149,r*(.03+z*.18),max(1,r*.025),i%3?move.light:'#fff')
  }
  c.restore()
 }
}

// Keep decoded artwork for the active players only. In a team match the
// atlas is requested on approach to full charge, before a user arms it.
function asset(key){
 if(typeof Image==='undefined')return
 let image=cells.get(key)
 if(image){cells.delete(key);cells.set(key,image);return image}
 const source=globalThis.GAME_ASSETS?.[key]
 if(!source)return
 image=new Image()
 image.decoding='async';image.src=source
 cells.set(key,image)
 if(cells.size>10)cells.delete(cells.keys().next().value)
 image.decode?.().catch(()=>{})
 return image
}
export function preheat(d){
 asset('awakening'+d.i)
 asset(d.custom+'Art')
}
function sprite(key){
 const im=asset(key)
 return im?.complete&&im.naturalWidth?im:null
}
function fill(c,x,y,w,h,color){
 c.fillStyle=color;c.fillRect(x,y,w,h)
}
function streak(c,x,y,angle,length,width,color,tail=.19){
 const dx=cos(angle),dy=sin(angle)
 const mid=length*tail
 c.fillStyle=color
 c.beginPath()
 c.moveTo(x,y)
 c.lineTo(x+dx*mid-width*dy,y+dy*mid+width*dx)
 c.lineTo(x+dx*length,y+dy*length)
 c.lineTo(x+dx*mid+width*dy,y+dy*mid-width*dx)
 c.closePath();c.fill()
}
function flare(c,x,y,r,color,alpha){
 if(!alpha||r<1)return
 c.save()
 c.globalAlpha*=clamp(alpha)
 const fg=c.createRadialGradient(x,y,0,x,y,r)
 fg.addColorStop(0,'white');fg.addColorStop(.09,color);fg.addColorStop(.35,color+'70');fg.addColorStop(1,color+'00')
 fill(c,x-r,y-r,r*2,r*2,fg)
 c.restore()
}
function cell(c,im,index,w,h,zoom=1,cx=.5,cy=.5){
 const sizeX=im.naturalWidth/2,sizeY=im.naturalHeight/2
 const ratio=max(w/(sizeX-6),h/(sizeY-6))*zoom
 const sw=w/ratio,sh=h/ratio
 const x=(index%2)*sizeX+clamp(cx*sizeX-sw*.5,3,sizeX-sw-3)
 const y=(index>>1)*sizeY+clamp(cy*sizeY-sh*.5,3,sizeY-sh-3)
 c.drawImage(im,x,y,sw,sh,0,0,w,h)
}
function path(c,pts){
 c.beginPath()
 for(let i=0;i<pts.length;i+=2)i?c.lineTo(pts[i],pts[i+1]):c.moveTo(pts[i],pts[i+1])
 c.closePath()
}
// Lines and flecks travel from the vanishing point towards the lens.
// Each follows a fixed world path, including on slow devices and in replay.
function rush(c,move,w,h,x,y,t,force=1,black=false){
 const u=min(w,h),d=hypot(w,h)
 c.save()
 const opacity=c.globalAlpha
 for(let i=0;i<119;i++){
  const [a,r,g,v]=seeds[i],k=a*tau
  const z=1-fract(r+t*(.67+v*.59))
  const distance=u*(.125+.27*g)/(.16+z)
  if(distance>d)continue
  const x0=x+cos(k)*distance,y0=y+sin(k)*distance
  c.globalAlpha=opacity*force*(.16+.74*g)*ease((1-z)*4)
  streak(c,x0,y0,k,(.14+g**4*1.8)*distance,u*(.0005+v**6*.009),black?'#050921':i%3===0?move.light:'#fff',.74)
 }
 c.restore()
}
function shock(c,x,y,r,tilt,roll,move,opacity){
 c.save()
 c.translate(x,y);c.rotate(roll)
 const initial=c.globalAlpha
 c.globalAlpha=initial*opacity
 for(let i=0;i<11;i++){
  const [a,b,d]=seeds[19+i]
  const size=r*(1+a*.12)
  c.beginPath()
  c.ellipse(0,0,size,size*tilt,0,b*tau,b*tau+.44+d*2)
  c.strokeStyle=i%3===0?'#fff':i%2?move.light:move.ink
  c.lineWidth=max(.74,r*(i%3?.008:.021));c.stroke()
 }
 c.restore()
}
function fallout(c,move,w,h,x,y,t,scale=1){
 const u=min(w,h),pollen=move.id===4,water=[1,2,5].includes(move.id)
 const strength=move.id===8?1.45:move.id===4?.82:1
 c.save()
 const original=c.globalAlpha
 for(let i=0;i<122;i++){
  const [a,g,r,k]=seeds[i]
  const age=t*(.68+g*.91)
  const z=1.42-k*.42-age*.42
  if(z<.128)continue
  const theta=tau*a+move.id
  const vx=cos(theta)*(.33+r*.75),vy=sin(theta)*(.29+g*.98)-.5
  const px=x+u*age*(vx+(pollen?.18*sin(4*age+theta):0))/z
  const py=y+u*age*(vy+age*.485)/z
  const size=u*(.002+g**6*.024)*strength*scale/z
  if(px<-size*3||py<-size*3||px>w+size*3||py>h+size*3)continue
  c.globalAlpha=original*clamp(t*12)*clamp(z*3)
  const color=i%4===1?'#fffded':i%3===1?move.ink:move.light
  if(i%5<2){streak(c,px,py,theta,size*3.8,size*.18,color);continue}
  c.save();c.translate(px,py);c.rotate(theta+age*(.9+k*5))
  c.scale(max(.08,abs(cos(age*4+theta))),1)
  if(pollen){
   c.fillStyle=i%2?'#ffe9eb':'#fd8aaf'
   c.beginPath();c.moveTo(0,-size);c.bezierCurveTo(-2*size,0,0,size*2,size,size*.42);c.quadraticCurveTo(size,-size,0,-size);c.fill()
  }else{
   const s=size
   path(c,[-s,-s*.26,-s*.42,-s,s*.88,-s*.67,s*.73,s*.3,-s*.62,s])
   c.fillStyle=water?move.ink+'cc':'#191126';c.fill()
   path(c,[-s,-s*.26,-s*.42,-s,s*.88,-s*.67,-s*.26,-s*.421,-s*.62,s])
   c.fillStyle=color;c.fill()
  }
  c.restore()
 }
 c.restore()
}
// The eye and the protagonist use the actual portrait loaded by selection.
// Two diagonal shutters pull apart. Keep all crops in source proportions.
function duel(c,im,beat,w,h,t){
 const {p,move}=beat,face=sprite(p.d.custom+'Art')
 const u=min(w,h),tall=h>w
 const open=ease((t-.035)/.134),close=ease((t-.435)/.1)
 const q=ease(t/.511),tilt=u*.148
 const split=tall?h*.464:w*.51
 const d=split*(.23+.77*open)-split*close
 c.save()
 fill(c,0,0,w,h,'#07091a')
 if(face&&d>0){
  c.save()
  path(c,tall?[0,0,w,0,w,d-tilt,0,d+tilt]:[0,0,d+tilt,0,d-tilt,h,0,h])
  c.clip()
  const pw=face.naturalWidth*.496,ph=face.naturalHeight
  const scale=tall?max(w*1.58/pw,.88*h/ph):max(1.1*w/pw,1.65*h/ph)
  const eyeY=([.295,.27,.276,.283,.304,.279,.275,.282,.301,.277,.278,.297][move.id])*ph
  const centerX=(tall?.51:.274)*w-.12*u*(1-open)-.08*u*close
  const centerY=h*(tall?.212:.46)-h*.22*close
  const sx=scale*(1.08-q*.08)
  c.drawImage(face,0,0,pw,ph,centerX-pw*.511*sx,centerY-eyeY*sx,pw*sx,ph*sx)
  const v=c.createLinearGradient(0,0,0,tall?d:h)
  v.addColorStop(0,'#000b24a5');v.addColorStop(.33,'#00092500');v.addColorStop(.6,'#00092500');v.addColorStop(1,'#000417cc')
  fill(c,0,0,w,h,v)
  c.restore()
 }
 c.save()
 path(c,tall?[0,d+tilt,w,d-tilt,w,h,0,h]:[d+tilt,0,w,0,w,h,d-tilt,h])
 c.clip()
 const dx=tall?0:d-tilt,dy=tall?d-tilt:0
 c.translate(dx,dy)
 cell(c,im,0,w-dx,h-dy,1.06+q*.119,tall?.51:.44,tall?.42:.5)
 c.restore()
 const ax=tall?0:d+tilt,ay=tall?d+tilt:0,bx=tall?w:d-tilt,by=tall?d-tilt:h
 c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by)
 for(const [thick,col] of [[.037,'#060b18'],[.019,move.ink],[.006,'#fff']]){
  c.strokeStyle=col;c.lineWidth=u*thick;c.stroke()
 }
 flare(c,lerp(ax,bx,q),lerp(ay,by,q),u*.38,move.light,1)
 c.restore()
}
function shade(c,w,h,start,end,col){
 const gradient=c.createLinearGradient(0,h*start,0,h*end)
 gradient.addColorStop(0,col+'00');gradient.addColorStop(1,col+'ee')
 fill(c,0,0,w,h,gradient)
}
// The supporting artwork is never attached to the ball or used in place
// of an athlete. Return control to the 3D renderer before the strike.
export function overture(v,c,beat,type){
 const {p,move,t}=beat,im=sprite('awakening'+move.id)
 if(!v.options.motion||!im||t>impactAt-.20)return false
 const {width:w,height:h}=v,u=min(w,h),tall=h>w
 const opacity=ease(t/.085)*(1-ease((t-impactAt+.30)/.10))
 c.save();c.globalAlpha*=opacity
 if(t<.512){
  duel(c,im,beat,w,h,t)
  rush(c,move,w,h,w*.48,h*.46,t,.42)
 }else{
  const attack=t>.946
  const q=clamp((t-(attack?.946:.512))/(attack?.32:.434))
  const settle=1-pow(1-q,4)
  // Distinct key drawings, illustrated at three focal lengths. Let the
  // landscape read before the foreground motion accelerates.
  const framing=attack?.45:.498
  cell(c,im,attack?2:1,w,h,attack?1.01+.17*q*q:1.11-.1*settle,.5,framing+.04*(q-.5))
  const x=w*.49,y=h*(attack?.41:.44)
  rush(c,move,w,h,x,y,t*(attack?2:1),attack?.83:.34)
  if(attack){
   shock(c,x,y,u*(.15+q*.79),.88,-.54,move,(1-q)*.83)
   fallout(c,move,w,h,x,y,q*.33,.6)
  }
 }
 const nameSize=min(w*.154,h*.179),left=w*.064
 const y=tall?h*.792:h*.875
 const entry=ease((t-.114)/.17),sweep=ease((t-.5)/.161)
 shade(c,w,h,tall?.553:.57,tall?.87:1,'#050b1c')
 if(t<.55){
  const x=left-(1-entry)*w*.64
  type(c,p.d.name,x,y,min(u*.135,w*.13),w*.835,'#ffffff','Title',true)
  streak(c,x-u*.02,y+.035*u,-.046,w*.74*entry,u*.009,move.light,.33)
 }else{
  const size=nameSize*(1+.10*(1-sweep)),x=left+(1-sweep)*w*.354
  type(c,move.name,x,y,size,w*.85,'white','Title',true)
  type(c,p.d.short,x+.008*u,y-size*1.036,max(15,size*.309),w*.58,move.light,'Game',true)
  streak(c,left*.74,y+.039*u,-.028,w*.899*sweep,u*.012,move.light,.35)
 }
 c.restore()
 return true
}
// Each move breaks the picture with its own geometry. Pressure fronts
// expand in the plane normal to the 3-D track as the camera chases it.
function cutLines(c,x,y,u,move,t,opacity){
 const id=move.id,n=id===10?3:id===2||id===9||id===11?2:1
 const l=u*(.19+1.84*ease(t*3))
 const a=[-1.42,-.86,-.89,.12,.33,-.53,.25,-1.57,.63,-.78,-.87,-.32][id]
 c.save();c.globalAlpha*=opacity
 if(id===3||id===4||id===5||id===6||id===7){
  for(let i=0;i<3;i++)shock(c,x,y,l*(.37+.09*i),.19+.056*i,a+(id===6?sin(i*3)*1.17:t*.56),move,1)
 }else{
  for(let i=0;i<n;i++){
   const d=(i-(n-1)*.5)*u*(id===10?.081:.134)
   const dir=id===9&&i===1?-a:id===11&&i?-.91:a
   const offset=id===9||id===11?0:d
   const sx=x-sin(dir)*offset,sy=y+cos(dir)*offset
   for(let j=0;j<2;j++){
    const angle=dir+PI*j
    if(id===11&&i!==j)continue
    streak(c,sx,sy,angle,l,.033*u,move.ink,.074)
    streak(c,sx,sy,angle,l,.016*u,move.light,.054)
    streak(c,sx,sy,angle,l,.009*u,'white',.045)
   }
  }
 }
 c.restore()
}
export function collision(v,c,beat,mark){
 const {move,t}=beat,{width:w,height:h}=v,u=min(w,h)
 const x=mark.x,y=mark.y,impact=t-impactAt
 const q=clamp((impact+.248)/.248),burst=clamp(impact/.24)
 const onPaper=impact>=-.028&&impact<.067
 c.save()
 if(impact<.067){
  rush(c,move,w,h,x,y,impact*1.7,.53+q*.35,onPaper)
  if(!onPaper){
   shock(c,x,y,u*(.49-.44*q),.71,.12+q*.92,move,.91)
   flare(c,x,y,u*(.031+.089*q),move.light,.94)
  }else{
   // Dense irregular brush marks alternate in width, not luminance.
   for(let i=0;i<88;i++){
    const [a,b,d,k]=seeds[i],theta=a*tau
    const length=u*(.09+.64*b**3)
    const dist=u*(.031+k*.054)
    streak(c,x+dist*cos(theta),y+dist*sin(theta),theta,length,u*(.002+d**4*.014),'#090919')
   }
   flare(c,x,y,u*.127,move.light,.94)
  }
 }
 if(impact>-.045&&impact<.27){
  const f=clamp((impact+.045)/.31)
  cutLines(c,x,y,u,move,f,1-ease((f-.38)/.62))
  if(!onPaper){
   shock(c,x,y,(.16+burst*1.29)*u,.73,-.37,move,1-burst)
   fallout(c,move,w,h,x,y,impact*1.67,.86)
  }
 }
 c.restore()
}
// Sample the recorded world-space flight, with twin tracks, ion jets,
// claws and ribbons around a single sweet spot. No changes to the shot.
export function jet(v,c,beat,mark,sample){
 const {move,t}=beat,{width:w,height:h}=v,u=min(w,h)
 const f=v.match.flight
 if(!f?.length||!mark||!Number.isFinite(mark.x+mark.y))return
 const s=f.time,now=clamp((t-impactAt)/(landingAt-impactAt))
 const b=v.match.ball
 const radius=max(v.radius(b,.0335),u*.013)
 const id=move.id,N=id===10?3:id===2||id===6||id===11?2:1
 const x=mark.x,y=mark.y
 const dx=f.x1-f.x0,dz=f.z1-f.z0,d=hypot(dx,dz)||1
 c.save()
 rush(c,move,w,h,x,y,t*1.51,.41)
 for(let k=0;k<5;k++){
  const q=fract(now*3.36+k/5)
  shock(c,x,y,u*(.089+1.03*q*q),.81,.13*(k-2),move,(1-q)*.47)
 }
 const pt={}
 // Avoid the near plane when looking straight back through the trail.
 const limit=min(s,2.25/max(4,d/f.length))
 const paths=Array.from({length:N},()=>[])
 for(let j=0;j<=25;j++){
  const q=j/25,time=s-limit*q
  sample(f,time,pt)
  const base=v.project(pt)
  if(!base||abs(base.x)>w*3||abs(base.y)>h*3||!Number.isFinite(base.y))break
  for(let k=0;k<N;k++){
   const angle=(id===6?27:14)*q+now*17+k*tau/N
   const width=(id===6?.074:.043)*u*q
   const wave=id===5||id===6||id===4||id===3
   const side=k-(N-1)*.5
   const tx=wave?cos(angle)*width:width*side
   const ty=wave?sin(angle)*width:width*side*1.56
   paths[k].push({x:base.x+tx,y:base.y+ty})
  }
 }
 c.lineJoin='round';c.lineCap='round'
 for(const points of paths){
  // Paint each layer continuously from the tail. Drawing four layers per
  // segment put dark circles on top of the core at every joint.
  for(const [size,col,alpha] of [[3.48,move.ink,.39],[1.72,move.ink,.89],[1.01,move.light,1],[.424,'white',1]]){
   c.strokeStyle=col
   for(let j=points.length-1;j>=1;j--){
    const m=points[j],n=points[j-1],q=j/points.length
    c.beginPath();c.moveTo(m.x,m.y);c.lineTo(n.x,n.y)
    c.lineWidth=max(.72,radius*(1.08-.77*q)*size)
    c.globalAlpha=(1-ease((q-.38)/.62))*alpha;c.stroke()
   }
  }
 }
 // Fragments peel off in the direction of the flight. The front of the ball
 // stays clear and the brightest particles stay within the wake.
 const trail=paths[0]
 for(let j=0;j<18&&trail.length>5;j++){
  const q=fract(j*.618+now*1.71),i=1+Math.floor(q*(trail.length-2))
  const o=trail[i],b=trail[i+1],a=trail[i-1]
  const vx=b.x-a.x,vy=b.y-a.y,len=hypot(vx,vy)
  if(len<.5)continue
  const dir=j%2?1:-1,drift=dir*(.36+.72*fract(j*3.74))*q
  const off=drift*u*.117/len
  const nx=o.x-vy*off,ny=o.y+vx*off
  const dx=vx/len,dy=vy/len
  const span=u*(.007+.043*fract(j*1.81))*sin(Math.PI*q)
  const spread=min(radius*.14,span*.17)
  c.globalAlpha=.88*(1-q)
  path(c,[nx-dx*span,ny-dy*span,nx-dy*spread,ny+dx*spread,nx+dx*span*.38,ny+dy*span*.38,nx+dy*spread,ny-dx*spread])
  c.fillStyle=j%4?move.light:'#fff';c.fill()
 }
 c.globalAlpha=1
 flare(c,x,y,radius*5.1,move.light,.65)
 c.strokeStyle='#fff';c.lineWidth=radius*.156
 c.beginPath();c.arc(x,y,radius*1.18,0,tau);c.stroke()
 if(now>.877){
  const a=clamp((now-.877)/.123)
  cutLines(c,x,y,u,move,a,a*a)
  flare(c,x,y,u*(.12+.77*a*a),move.light,a)
  shock(c,x,y,u*.68*a,.18,0,move,a)
 }
 c.restore()
}
export function blast(v,c,beat){
 const {move,t}=beat,{width:w,height:h}=v
 const im=sprite('awakening'+move.id)
 if(!im)return false
 const dt=v.options.motion?t:1.12
 const u=min(w,h),open=ease(dt/.63)
 const x=w*.5,y=h*.53
 cell(c,im,3,w,h,1.06-.05*open,.5,move.id===6?.683:move.id===0?.49:.56)
 if(!v.options.motion)return true
 flare(c,x,y,u*1.04,move.light,1-ease(dt/.378))
 if(dt<.735){
  cutLines(c,x,y,u,move,dt*.78,1-ease(dt/.572))
  rush(c,move,w,h,x,y,dt*1.5,.75*(1-open))
  shock(c,x,y,u*(.16+dt*2.18),.355,-.089,move,1-open)
 }
 fallout(c,move,w,h,x,y,dt,1)
 return true
}
