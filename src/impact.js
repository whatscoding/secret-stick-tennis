// A tennis point still owns the ball. The match clock cuts from a real
// contact, to the live flight, to a front-facing illustrated winner panel.
import {overture,collision,jet,blast,preheat} from './awakening.js'
import {roster} from './roster.js'
import {sample,clamp,ease,lerp} from './physics.js'
import {specials,impactAt,landingAt,walkTime} from './finishers.js'
const {sin,cos,PI,min,max,abs}=Math
const sheets=new Map()
export function preloadImpact(id){
 if(typeof Image==='undefined')return
 preheat(roster[id])
 const {sheet}=specials[id]
 const url=globalThis.GAME_ASSETS?.['walk'+sheet]
 if(!url||sheets.has(sheet))return
 const img=new Image()
 img.decoding='async';img.src=url;sheets.set(sheet,img)
 img.decode?.().catch(()=>{})
}
function art(move){
 preloadImpact(move.id)
 const im=sheets.get(move.sheet)
 if(!im?.naturalWidth||!im.complete)return null
 const [xm,ym]=[[0,0],[561,701],[561,696],[561,742]][move.sheet]
 const x=move.tile%2?xm:0,y=move.tile>1?ym:0
 return [im,x,y,(x?im.naturalWidth-x:xm)-1,(y?im.naturalHeight-y:ym)-1]
}
export function impactCamera(v,beat){
 const {p,t,walk}=beat,c=v.camera,m=v.match,s=p.side,b=m.ball
 const f=m.flight,portrait=c.aspect<1,quiet=!v.options.motion
 v.eyes=null;v.celebrate=false;v.tight=true;v.closeServe=false
 c.near=.042;c.userData.eyeView=false
 if(walk){
  c.position.set(p.x+2*s,1.42,p.z-4*s)
  c.lookAt(p.x,1.26,p.z);c.fov=37
 }else if(t<impactAt+.165||quiet){
  const u=quiet?0:ease((t-impactAt+.371)/.562)
  const tx=lerp(p.x,f.x0,portrait?.47:.39)
  const ty=lerp(1.12,f.y0,f.serve?.47:.25)
  const tz=lerp(p.z,f.z0,.42)
  const dir=Math.sign(f.x0-p.x)||p.d.hand*s
  const angle=(.36-.53*u)*dir*s
  const r=4.56-.50*u
  c.position.set(tx+sin(angle)*s*r,ty+.05-.36*u,tz-cos(angle)*s*r)
  c.lookAt(tx,ty,tz)
  const span=max(f.serve?3.64:2.54,(abs(f.x0-p.x)+1.39)/c.aspect)
  c.fov=2*Math.atan(span/(2*4.32))*180/PI
  if(quiet&&t>=impactAt){
   c.position.set(0,7.5,22*s);c.lookAt(0,.9,1.85*s);c.fov=max(40,min(87,39/c.aspect))
  }
 }else{
  const u=ease((t-impactAt)/(landingAt-impactAt))
  const dx=f.x1-f.x0,dz=f.z1-f.z0,n=Math.hypot(dx,dz)||1
  const far=1.95+1.03*u
  const offset=(.38+.22*sin(u*PI))*Math.sign(f.x1*s||1)
  c.position.set(b.x-(dx*far+dz*offset)/n,b.y+.49+u*1.71,b.z-(dz*far-dx*offset)/n)
  c.lookAt(b.x+.19*dx/n,b.y+.066,b.z+.19*dz/n)
  c.fov=portrait?58:44
 }
 c.updateProjectionMatrix();c.updateMatrixWorld(true);v.venue.track(c,true)
}
const frac=x=>x-Math.floor(x)
const noise=i=>frac(sin(129.7*i+24.7)*21892.839)
function shard(c,x,y,r,tip,a,base,wide=0){
 const dx=cos(a),dy=sin(a)
 c.beginPath();c.moveTo(x+dx*r+dy*wide,y+dy*r-dx*wide)
 c.lineTo(x+dx*tip+dy*base,y+dy*tip-dx*base)
 c.lineTo(x+dx*tip-dy*base,y+dy*tip+dx*base)
 c.lineTo(x+dx*r-dy*wide,y+dy*r+dx*wide);c.closePath();c.fill()
}
function rays(c,x,y,w,h,move,t,impact=0){
 const unit=min(w,h),length=Math.hypot(w,h)
 c.save()
 for(let i=0;i<98;i++){
  const q=noise(i+17),a=i*2.399963
  const r=(.39+.47*q+.17*frac(i*.3+t*2.1))*(1-.65*impact)
  const edge=min(w/(.1+abs(cos(a))),h/(.1+abs(sin(a))))
  c.fillStyle=i%3===0?move.light:i%3===1?move.ink:'#fff'
  c.globalAlpha=(.10+q*.41)*(.62+impact*.35)
  shard(c,x,y,r*edge*.62,length,a,unit*(i%4?.002:.011))
 }
 c.restore()
}
function poly(c,a,fill){
 c.fillStyle=fill;c.beginPath();c.moveTo(a[0],a[1])
 for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
 c.closePath();c.fill()
}
function type(c,title,x,y,size,maxWidth,fill,style='Title',edge=false){
 c.save();c.translate(x,y)
 if(style==='Title')c.transform(1,0,-.154,1,0,0)
 c.font=(style==='Game'?'italic 800 ':'400 ')+size+'px '+style+', sans-serif'
 c.textAlign='left';c.textBaseline='alphabetic'
 const message=title.toUpperCase()
 const scale=min(1,maxWidth/(c.measureText(message).width||1))
 c.scale(scale,1)
 if(edge){
  c.lineJoin='round';c.lineWidth=size*.132;c.strokeStyle='#06132d';c.strokeText(message,.012*size,.065*size);c.strokeText(message,0,0)
 }
 c.fillStyle=fill;c.fillText(message,0,0);c.restore()
}
function finishPanel(v,c,beat,img){
 const {p,move,t}=beat,{width:w,height:h}=v,unit=min(w,h),tall=w/h<.97
 const q=v.options.motion?clamp((t-.375)/(walkTime-.375)):.52,open=ease(q/.163)
 const x=tall?w*.493:w*.77,y=tall?h*.32:h*.40
 const size=Math.hypot(w,h)
 c.save()
 c.globalAlpha*=1-ease((t-walkTime+.155)/.155)
 const scene=blast(v,c,beat)
 if(!scene){
  const bg=c.createLinearGradient(0,0,w,h)
  bg.addColorStop(0,'#030c25');bg.addColorStop(1,move.ink)
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  rays(c,x,y,w,h,move,q,.75)
 }
 if(q===0){c.restore();return}
 c.globalAlpha*=ease(q/.088)
 const dir=c.createLinearGradient(0,h*.41,tall?0:w*.88,tall?h:h*.31)
 dir.addColorStop(0,tall?'#00122c00':'#021431ec');dir.addColorStop(1,tall?'#030e26ef':'#03122b00')
 c.fillStyle=dir;c.fillRect(0,0,w,h)
 let fadeAt=h*.74
 if(img){
  const [im,sx,sy,sw,sh]=img
  const H=min(tall?h*.77:h*1.09,w*(tall?1.14:.66)*sh/sw)
  const W=H*sw/sh
  const top=(tall?min(h*.135,max(h*.036,h*.65-H*.875)):h*.034)+(1-open)*unit*.08
  const left=x-W*.5+(tall?0:unit*.146)*(1-open)
  c.save()
  // Feather the illustration into the nameplate before its crop ends.
  if(tall)fadeAt=min(fadeAt,top+H-2)
  c.shadowColor='#05123395';c.shadowBlur=unit*.026
  // The two lower portraits on page three start next to a wrist above.
  // Trim just this sliver so a neighbour never appears during the walk.
  if(move.sheet===3&&sy>0){
   c.beginPath();c.moveTo(left,top);c.lineTo(left+W*.77,top)
   c.lineTo(left+W,top+H*.095);c.lineTo(left+W,top+H)
   c.lineTo(left,top+H);c.closePath();c.clip()
  }
  c.drawImage(im,sx,sy,sw,sh,left,top,W,H)
  c.restore()
 }
 const start=tall?fadeAt-min(h*.235,unit*.39):h*.74
 const cover=c.createLinearGradient(0,start,0,h)
 cover.addColorStop(0,'#02173200');cover.addColorStop(tall?(fadeAt-start)/(h-start):.54,tall?'#021431':'#06132d40');cover.addColorStop(1,tall?'#020c21':'#020c21f7')
 c.fillStyle=cover;c.fillRect(0,0,w,h)
 for(let i=0;i<36;i++){
  const a=i*.7,r=.24+frac(q*.67+noise(i))
  c.fillStyle=i%3?move.light:'#fff'
  shard(c,x,y,r*unit,r*unit+unit*(.008+noise(i+12)*.055),a,unit*.003)
 }
 const margin=max(22,w*.051),labelW=tall?w-margin*2:w*.55,base=tall?h*.749:h*.49
 const font=min(tall?unit*.163:h*.153,labelW*.194)
 const anchor=margin-(1-open)*labelW*.44
 const sub=clamp(font*.275,14,43),ey=base-font*1.13
 poly(c,[anchor+6,ey-sub*1.26,anchor+labelW*.704,ey-sub*1.26,anchor+labelW*.704-10,ey+sub*.142,anchor,ey+sub*.142],move.light)
 type(c,p.d.name,anchor+sub*.53,ey-sub*.199,sub,labelW*.63,'#04132b','Game')
 type(c,move.name,anchor,base,font,labelW,'#fff','Title',true)
 type(c,move.shotName,anchor+3,base+sub*1.6,sub*1.063,labelW*.95,move.light,'Game')
 const bottom=tall?h*.925:h*.875,fh=clamp(unit*.046,14,41)
 type(c,beat.p.side>0?'Point won':'Point lost',margin,bottom,fh*1.12,w*.353,'#fff','Title',true)
 type(c,'+1',margin+fh*5.4,bottom,fh*1.1,w*.17,move.light,'Title',true)

 c.restore()
}
export function drawImpact(v,c,beat){
 const {t,walk,move,p}=beat,im=art(move),{width:w,height:h}=v
 if(walk){finishPanel(v,c,beat,im);return}
 const mark=v.project(v.match.ball)
 if(overture(v,c,beat,type))return
 c.save()
 if(v.options.motion){
  if(t<impactAt+.27)collision(v,c,beat,mark)
  if(t>=impactAt+.165)jet(v,c,beat,mark,sample)
 }else if(t<impactAt){
  const base=min(w*.117,h*.142)
  type(c,p.d.short,w*.067,h*.86-base*1.09,base*.33,w*.77,move.light,'Game',true)
  type(c,move.name,w*.061,h*.86,base,w*.87,'white','Title',true)
 }
 c.restore()
}
