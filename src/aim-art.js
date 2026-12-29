// One mark for the point you chose. The ball remains the only solid yellow
// sphere in play. A projected floor ellipse alone disappears at eye height.
import {BASE,W,DOUBLES,SERVICE,clamp,ease} from './physics.js'
const {abs,min,max,PI}=Math
const night='#03122c',haze='#061530cc',white='#f3fcff',ice='#76eaff',volt='#e1ff38'
function path(c,xys){
 c.beginPath();c.moveTo(xys[0],xys[1])
 for(let i=2;i<xys.length;i+=2)c.lineTo(xys[i],xys[i+1])
 c.closePath()
}
function lozenge(c,x,y,r,a){
 path(c,[x,y-r*a,x+r,y,x,y+r*a,x-r,y])
}
function edge(c,shade,fill,size){
 c.lineJoin='round'
 c.strokeStyle=shade;c.lineWidth=size;c.stroke()
 c.fillStyle=fill;c.fill()
}
function tint(c,x,y,r,ink){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,ink+'59');g.addColorStop(.5,ink+'21');g.addColorStop(1,ink+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
// Thick toward the outside, tapering into the two breaks in the rim.
function wing(c,r,h,k,ink){
 c.beginPath()
 c.moveTo(.13*r,-h)
 c.bezierCurveTo(1.29*r,-h,1.29*r,h,.13*r,h)
 c.bezierCurveTo(1.05*r,h-.67*k,1.05*r,-h+.67*k,.13*r,-h)
 c.closePath()
 edge(c,haze,ink,1.9*k)
}
export function sight(c,x,y,r,h,tone='set',snap=0){
 const live=tone==='set',ink=live?volt:tone==='peek'?white:ice
 const k=clamp(r/17,.73,1.38)
 c.save();c.translate(x,y)
 const f=1+.24*snap
 r*=f;h*=f
 c.save();c.scale(1,h/r)
 tint(c,0,0,r*1.44,ink)
 c.restore()
 c.lineCap='round'
 for(let side=0;side<2;side++){
  wing(c,r,h,k,ink)
  if(live){
   c.strokeStyle=white;c.lineWidth=.85*k
   c.beginPath();c.moveTo(.901*r,-h*.24);c.quadraticCurveTo(.948*r,0,.901*r,h*.24);c.stroke()
  }
  c.rotate(PI)
 }
 // A split, downward-pointing nib. Its tip is fixed to the actual court
 // coordinate. Latch only changes the wings, never the position.
 const a=5.35*k,b=8.7*k
 path(c,[-a,-b,0,-b*.78,a,-b,0,-.52*k])
 edge(c,night,ink,2.38*k)
 path(c,[0,-b*.78,a,-b,0,-.52*k])
 c.fillStyle=white;c.fill()
 c.restore()
}
export function tickSight(view,m,dt,goal){
 const mark=view.intent
 mark.visible=!!goal
 if(!goal){mark.locked=false;mark.since=0;return}
 const p=m.phase==='serve'||m.phase==='toss'?m.serving:m.active
 const lock=m.phase==='toss'||!!p?.charge
 if(mark.locked!==lock)mark.since=0
 mark.locked=lock
 mark.since+=dt
 mark.position.set(goal.x,.022,goal.z)
 mark.tone=lock?'set':view.pointerTarget?'peek':'guide'
}
export function courtSight(view,c,m){
 const {intent:g}=view
 if(!g.visible||m.cut>0||m.phase==='break'||m.phase==='fault'||m.phase==='done')return
 const a=view.project(g.position)
 const u=clamp(view.u,.82,1.46)
 const r=clamp(view.radius(g.position,.513),14*u,24*u)
 // Preserve perspective on overhead cameras but keep a readable open
 // centre at net height. No interpolation on the target coordinates.
 const z=view.project({x:g.position.x,y:g.position.y,z:g.position.z+.513})
 const h=clamp(abs(a.y-z.y),r*.274,r*.805)
 const snap=view.options.motion&&g.locked?1-ease(g.since/.126):0
 let alpha=g.locked?1:g.tone==='peek'?.85:.72
 if(m.phase==='live'){
  const ball=view.project(m.ball)
  const gap=Math.hypot(ball.x-a.x,ball.y-a.y)-view.radius(m.ball,.0335)
  alpha*=.12+.88*ease((gap-2*u)/(r*.92))
 }
 c.save();c.globalAlpha*=alpha
 sight(c,a.x,a.y,r,h,g.tone,snap)
 c.restore()
}
// Top-down half court. One transform also drives input hit testing.
export function targetLabel(aim,serve){
 const x=abs(aim.x),z=abs(aim.z)
 if(serve)return (x<1.34?'T':x>2.82?'WIDE':'BODY')+(z>5.58?' · DEEP':z<5.1?' · SHORT':'')
 const lane=x<1?'MID':aim.x<0?'LEFT':'RIGHT'
 return (z>=9.95?'DEEP ':z<=8?'SHORT ':'')+lane
}
function pin(c,x,y,s,ink){
 c.save();c.translate(x,y)
 tint(c,0,0,1.86,ink)
 const r=max(.93,5.4/s)
 for(let i=0;i<2;i++){
  wing(c,r,r,.82/s,ink)
  c.rotate(PI)
 }
 lozenge(c,0,0,r*.38,1.13)
 edge(c,night,ink,1.48/s)
 c.restore()
}
function zone(c,x,y,w,h,tone,s){
 c.fillStyle=tone+'43';c.fillRect(x,y,w,h)
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
 c.lineWidth=.83/s;c.strokeStyle=tone+'63'
 c.beginPath()
 for(let k=-h;k<w;k+=.73){
  c.moveTo(x+k,y+h);c.lineTo(x+k+h,y)
 }
 c.stroke();c.restore()
}
export function aimInset(view,c,m,aim,serve){
 const u=clamp(view.u,.68,1.34)
 const short=view.height<480
 const anchor=view.inset??=document.getElementById('inset-slot')?.getBoundingClientRect()
 const s=u*(short?6.45:7.82),a=DOUBLES,b=BASE,d=W,l=SERVICE
 const edgeX=anchor?.left??view.width-22*u
 const x=edgeX+(edgeX<view.width/2?1:-1)*6.94*s,net=(anchor?.top??82*u)+15.6*s
 view.aimMap={x,net,s,serve}
 view.aimBounds={left:x-6.94*s,right:x+6.94*s,top:net-15.6*s,bottom:net+1.04*s}
 const ink=aim?(view.pointerTarget&&!m.me.charge&&m.phase!=='toss'?white:volt):ice
 c.save();c.translate(x,net);c.scale(s,s)
 // Offset cut corners match the score banner. A light rail separates
 // hitting areas from the two doubles lanes.
 path(c,[-6.88,-14.58,-5.9,-15.56,6.87,-15.56,6.87,.04,5.92,.99,-6.88,.99])
 const plate=c.createLinearGradient(0,-15.6,0,1)
 plate.addColorStop(0,'#132e54f2');plate.addColorStop(.36,'#0a2240eb');plate.addColorStop(1,'#03152be3')
 edge(c,'#acd5ff77',plate,1.27/s)
 path(c,[-6.88,-14.58,-5.9,-15.56,6.87,-15.56,6.87,-13.14,-6.88,-13.14])
 c.fillStyle='#031531d6';c.fill()
 c.fillStyle=ink
 path(c,[-6.87,-14.57,-5.9,-15.56,-4.94,-15.56,-6.87,-13.62]);c.fill()
 // A depth wash carries the player colours with no hard grid.
 const court=c.createLinearGradient(0,-b,0,0)
 court.addColorStop(0,'#2e6887cb');court.addColorStop(1,'#143859c7')
 c.fillStyle=court;const w=m.doubles?a:d
 c.fillRect(-w,-b,2*w,b)
 if(serve)zone(c,m.lane===1?-d:0,-l,d,l,ice,s)
 else if(view.zone?.visible){
  const [xa,xb,near,far]=m.retry?.zone??m.lesson.zone
  zone(c,xa,-far,xb-xa,far-near,'#ffc643',s)
 }
 c.lineJoin='miter';c.lineWidth=1/s
 c.strokeStyle=m.doubles?'#d1f1ffdc':'#a9d1f597'
 c.strokeRect(-a,-b,2*a,b)
 c.beginPath()
 c.rect(-d,-b,2*d,b)
 c.moveTo(-d,-l);c.lineTo(d,-l);c.moveTo(0,-l);c.lineTo(0,0)
 c.moveTo(0,-b);c.lineTo(0,-b+.37)
 c.strokeStyle='#d6f0ffcc';c.stroke()
 c.fillStyle='#f3ffff';c.fillRect(-6.04,-.57/s,12.08,1.65/s)
 for(const p of m.actors)if(p.side<0){
  // Small opposing tabs on the baseline leave the target open.
  const px=clamp(p.x,-6.08,6.08),py=clamp(p.z,-12.35,0)
  path(c,[px-.59,py-.36,px+.59,py-.36,px+.38,py+.18,px,py+.49,px-.38,py+.18])
  edge(c,night,ice,2.1/s)
 }
 if(aim)pin(c,clamp(aim.x,-6,6),clamp(aim.z,-12.31,0),s,ink)
 c.scale(1/s,1/s)
 c.font='italic 800 '+max(10,Math.round(1.97*s))+'px Game,sans-serif'
 c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
 c.fillText(aim?targetLabel(aim,serve):'AIM',0,-14.23*s,10.93*s)
 c.restore()
}
