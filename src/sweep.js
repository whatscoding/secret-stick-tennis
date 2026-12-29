import {clamp,lerp,ease} from './physics.js'

// Screen-space drawing only. Interpolate by distance so a four-event touch
// stroke leaves the same silhouette as the equivalent 240 Hz mouse stroke.
const tones={
 flat:['#e6ff40','#b2ed08'],top:['#ffbe62','#ff6929'],slice:['#84f6ff','#00bfe8'],
 lob:['#dfbeff','#9765fe'],drop:['#a0ffe4','#33e7b5']
}
export const inkFor=kind=>tones[kind]||tones.flat
export const finishTime=176
export function spine(path,from=0,to=path.length-1){
 if(to<=from)return null
 const length=[0]
 for(let i=from+1;i<=to;i++){
  length.push(length.at(-1)+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y))
 }
 const span=length.at(-1)
 if(span<5)return null
 const n=clamp(Math.ceil(span/4),12,56),v=[],out=[]
 for(let j=0,k=1;j<=n;j++){
  const d=span*j/n
  while(k<to-from&&length[k]<d)k++
  const p=path[from+k-1],q=path[from+k],f=clamp((d-length[k-1])/Math.max(.001,length[k]-length[k-1]))
  v.push({x:lerp(p.x,q.x,f),y:lerp(p.y,q.y,f)})
 }
 // A symmetric filter softens small hand tremors without lagging the tip.
 for(let j=0;j<=n;j++){
  const p=v[Math.max(0,j-1)],q=v[Math.min(n,j+1)],a=v[j]
  const x=j&&j<n?(p.x+2*a.x+q.x)/4:a.x,y=j&&j<n?(p.y+2*a.y+q.y)/4:a.y
  const dx=q.x-p.x,dy=q.y-p.y,r=Math.hypot(dx,dy)
  out.push({x,y,nx:r>0?-dy/r:out.at(-1)?.nx??0,ny:r>0?dx/r:out.at(-1)?.ny??1})
 }
 return {out,n,span}
}
function geometry(h){
 const {path,pivot=0}=h,last=path.at(-1)
 if(h.ink?.end===last&&h.ink.pivot===pivot)return h.ink
 return h.ink={end:last,pivot,back:pivot?spine(path,0,pivot):null,front:spine(path,pivot)}
}
// Two independently tapered edges. All rails use the measured normals,
// including the vertical strokes and the outside of a looping backhand.
function ribbon(c,s,color,lo,hi,width,offset=0,bow=0,bias=.3){
 const {out,n}=s
 const steps=Math.max(5,Math.round(n*(hi-lo)))
 c.beginPath()
 for(const side of [1,-1])for(let j=0;j<=steps;j++){
  const t=side>0?j/steps:1-j/steps
  const u=clamp(lerp(lo,hi,t))*n,k=Math.min(n-1,Math.floor(u)),p=out[k],q=out[k+1]
  const arch=4*t*(1-t),d=offset+arch*(bow+side*width*(1+bias*(2*t-1)))
  const x=lerp(p.x,q.x,u-k)+d*lerp(p.nx,q.nx,u-k)
  const y=lerp(p.y,q.y,u-k)+d*lerp(p.ny,q.ny,u-k)
  if(side>0&&!j)c.moveTo(x,y)
  else c.lineTo(x,y)
 }
 c.closePath();c.fillStyle=color;c.fill()
}
function glint(c,x,y,len,thick,angle,fill){
 c.save();c.translate(x,y);c.rotate(angle)
 c.beginPath();c.moveTo(-len,0)
 c.lineTo(-thick*.46,-thick*.45);c.lineTo(0,-thick*1.9);c.lineTo(thick*.52,-thick*.42)
 c.lineTo(thick*1.72,0);c.lineTo(thick*.43,thick*.45)
 c.lineTo(0,thick*1.8);c.lineTo(-thick*.65,thick*.4);c.closePath()
 c.fillStyle=fill;c.fill();c.restore()
}
function focus(c,a,u,color,held){
 c.save();c.translate(a.x,a.y);c.scale(u,u)
 c.rotate(-.38);c.lineCap='round'
 const r=held?9:7.5
 c.beginPath()
 for(const t of [0,Math.PI]){
  c.moveTo(r*Math.cos(t+.32),r*Math.sin(t+.32));c.arc(0,0,r,t+.32,t+Math.PI-.32)
 }
 c.lineWidth=3.6;c.strokeStyle='#071637bf';c.stroke()
 c.lineWidth=1.65;c.strokeStyle=color;c.stroke()
 c.fillStyle='#081738c8';c.fillRect(-2,-2,4,4)
 c.fillStyle='#fff';c.fillRect(-1.2,-1.2,2.4,2.4);c.restore()
}
export function drawSweep(c,h,a,kind,u,release=0){
 const [color,accent]=inkFor(kind)
 if(!h){focus(c,a,u,color,false);return}
 const {back,front:s}=geometry(h)
 if(back&&!release){
  ribbon(c,back,'#07143490',0,1,2.25*u)
  ribbon(c,back,'#d9f8ffc9',0,1,1.12*u)
  const q=h.path[h.pivot]
  glint(c,q.x,q.y,7*u,3*u,-.65,'#affaff')
 }
 if(!s||s.span<10*u){
  if(!release)focus(c,h.path[h.pivot||0],u,color,true)
  return
 }
 const t=ease(release),start=.81*t
 const sign=kind==='slice'||kind==='drop'?-1:1
 const size=u*(.62+.38*clamp(s.span/65))*(1-t*.39)
 const w=(3.2+2.25*h.value.power)*size
 const dir=s.out.at(-1),angle=Math.atan2(-dir.nx,dir.ny)
 c.save();c.globalAlpha*=1-t*t
 // A fine ink edge reads equally well against red courts and bright sky.
 ribbon(c,s,'#061433ba',start,1,w+1.4*size,0,sign*size)
 ribbon(c,s,accent,start,1,w+.32*size,0,sign*size)
 ribbon(c,s,color,start,1,w*.79,0,sign*.4*size)
 ribbon(c,s,'#fffff9',start+.075*(1-start),1,w*.42,0,-sign*size)
 if(s.span>30*u){
  const heel=sign*w
  ribbon(c,s,'#0a1b3c66',start,.93,1.52*size,heel*.27,heel*1.72,-.22)
  ribbon(c,s,color,start,.93,.96*size,heel*.27,heel*1.72,-.22)
  ribbon(c,s,'#ffffffed',start+.17*(1-start),.98,.77*size,-heel*.19,-heel*1.29)
  if(s.span>61*u)ribbon(c,s,color,.04+.72*t,.48+.48*t,.87*size,-heel*.79,-heel*.92,-.31)
 }
 // The leading point stays on the real input. Flicks leave a very short
 // afterimage so a swipe that ended between two displays still reads.
 const flare=1+.62*Math.sin(Math.PI*t)
 if(h.tip){
  // Rotate the point to the exact filtered bearing used by the resolver.
  c.save();c.translate(dir.x,dir.y);c.rotate(Math.atan2(h.tip.y,h.tip.x))
  c.scale(size,size)
  c.beginPath();c.moveTo(13+3*t,0)
  c.lineTo(-6,6*flare);c.lineTo(-2,0);c.lineTo(-6,-6*flare);c.closePath()
  c.lineWidth=2.4;c.strokeStyle='#051832ed';c.stroke()
  c.fillStyle=color;c.fill()
  c.beginPath();c.moveTo(-4,-3.6);c.lineTo(10,0);c.lineTo(-1,.6)
  c.closePath();c.fillStyle='white';c.fill()
  c.restore()
 }else{
  glint(c,dir.x,dir.y,14*size,3.85*size*flare,angle,accent)
  glint(c,dir.x,dir.y,13*size,2.7*size*flare,angle,'#fff')
 }
 if(s.span>47*u){
  const q=s.out[Math.round(s.n*(.74+.23*t))]
  const z=sign*(w*2.05+7*t*size)
  glint(c,q.x+z*q.nx,q.y+z*q.ny,4.2*size,1.42*size,angle,color)
 }
 c.restore()
}
export function shotBadge(c,x,y,w,u,color,line,power){
 const h=27*u,b=5*u
 c.save();c.translate(x,y)
 c.beginPath();c.moveTo(b,0);c.lineTo(w,0);c.lineTo(w-b,h);c.lineTo(0,h);c.closePath()
 c.fillStyle='#061632f0';c.fill()
 c.strokeStyle='#e4faff75';c.lineWidth=.85*u;c.stroke()
 c.beginPath();c.moveTo(b,0);c.lineTo(b+3*u,0);c.lineTo(3*u,h);c.lineTo(0,h);c.fillStyle=color;c.fill()
 c.fillStyle='#fff';c.textBaseline='middle';c.textAlign='center'
 c.fillText(line,w/2+1.5*u,11.6*u,w-21*u)
 const a=8*u,d=w-18*u
 c.fillStyle='#45577a';c.fillRect(a,h-5*u,d,2.45*u)
 c.fillStyle=color;c.fillRect(a,h-5*u,d*power,2.45*u)
 c.fillStyle='#fff';c.fillRect(a+d*power-u,h-5.5*u,1.55*u,3.45*u)
 c.restore()
}
