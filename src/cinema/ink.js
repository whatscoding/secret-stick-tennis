// Frame-rate independent animation tools for the signature cutscenes.
// Pixels below refer to a film gate with a 1000-unit short edge.
import {clamp,ease} from '../physics.js'
export const {min,max,sin,cos,pow,hypot,PI,abs,atan2,sqrt}=Math
export const tau=PI*2,fract=x=>x-Math.floor(x),rand=n=>fract(sin(n*168.317+29.47)*4851.93123)
export const span=(t,a,b)=>clamp((t-a)/(b-a)),curve=(t,a,b)=>ease((t-a)/(b-a))
export const out=(t,a,b)=>1-(1-span(t,a,b))**3
export const night='#07071a',milk='#ffffef'
export const inks=[
 ['#240512','#692012','#ff5d11','#ffc331','#fff8bd'], // sun dragon
 ['#061939','#044463','#07b790','#8affdb','#ecffff'],
 ['#071135','#103783','#176df3','#61deff','#efffff'],
 ['#100928','#561979','#a056ff','#ffc763','#fffacf'],
 ['#0c1935','#09495c','#1dd4ac','#ff95ce','#fff698'],
 ['#070b2c','#241c73','#4149ed','#4fcdfc','#f0ffff'],
 ['#190627','#661371','#c028f8','#ff8ded','#fff7fa'],
 ['#080e29','#163697','#1c88ed','#ffaa3c','#fffdc7'],
 ['#200817','#77122a','#f73419','#ff9220','#fffac6'],
 ['#140d24','#633019','#f48d15','#ffe732','#fffed3'],
 ['#190417','#6b101c','#fa1d0f','#ff8423','#fff8bd'],
 ['#06102a','#102571','#0084fb','#4beaff','#faffff']
]
export function layer(c,alpha,paint){
 if(alpha<=.001)return
 c.save();c.globalAlpha*=min(1,alpha);paint();c.restore()
}
export function gradient(c,x,y,X,Y,colors){
 const g=c.createLinearGradient(x,y,X,Y)
 for(let i=0;i<colors.length;i++){
  const v=colors[i]
  if(Array.isArray(v))g.addColorStop(v[0],v[1]);else g.addColorStop(i/(colors.length-1),v)
 }
 return g
}
export function light(c,x,y,r,ink,a=.7){
 if(!(r>0&&a>.003))return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,ink);g.addColorStop(.21,ink+'94');g.addColorStop(.56,ink+'37');g.addColorStop(1,ink+'00')
 const op=c.globalAlpha
 c.globalAlpha=op*min(1,a);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 c.globalAlpha=op
}
export function paint(c,fill,stroke,w){
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
export function polygon(c,a,fill,stroke,w){
 c.beginPath();c.moveTo(a[0],a[1])
 for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
 c.closePath()
 paint(c,fill,stroke,w)
}
export function oval(c,x,y,r,h,col,rot=0,edge,line=1){
 if(!(r>0&&h>0))return
 c.beginPath();c.ellipse(x,y,r,h,rot,0,tau)
 paint(c,col,edge,line)
}
const cache=new Map()
export function draw(c,svg,col,edge,width=1){
 let p=cache.get(svg)
 if(!p){p=new Path2D(svg);cache.set(svg,p)}
 if(col){c.fillStyle=col;c.fill(p)}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
export function line(c,x,y,X,Y,w,ink){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);paint(c,null,ink,w)
}
export function needle(c,x,y,X,Y,r,ink,balance=.22){
 const dx=X-x,dy=Y-y,h=r/(hypot(dx,dy)||1)
 const a=x+dx*balance,b=y+dy*balance
 polygon(c,[x,y,a-dy*h,b+dx*h,X,Y,a+dy*h,b-dx*h],ink)
}
export function glint(c,x,y,size,tilt,hot,a=1){
 if(size<1)return
 c.save();c.translate(x,y);c.rotate(tilt);c.globalAlpha*=min(1,max(0,a))
 c.globalCompositeOperation='lighter'
 light(c,0,0,size*.292,hot,.91)
 for(let i=0;i<2;i++){
  const len=size*(i?.182:1)
  needle(c,-len,0,len,0,size*(i?.016:.009),hot,.5)
  needle(c,-len*.56,0,len*.56,0,size*.0037,milk,.5)
  c.rotate(PI/2)
 }
 c.restore()
}
export function ribbon(c,x,y,X,Y,j,k,r,ink,edge){
 const width=r*.5,angle=atan2(Y-y,X-x),a=-sin(angle)*width,b=cos(angle)*width
 c.beginPath();c.moveTo(x,y)
 c.quadraticCurveTo(j+a,k+b,X,Y);c.quadraticCurveTo(j-a,k-b,x,y)
 paint(c,ink,edge,r*.013)
}
export function burst(c,x,y,r,shrink,rot,ink,age,seed=1){
 if(r<1)return
 c.save();c.translate(x,y);c.rotate(rot);c.scale(r,r*shrink)
 for(let i=0;i<23;i++){
  const n=seed+i*20,a=rand(n)*tau+age*(rand(n+2)-.5)*1.56
  const b=a+.07+rand(n+1)**2*1.76
  const R=.82+rand(n+3)*.24,l=.01+rand(n+9)**3*.065
  c.beginPath()
  c.arc(0,0,R,a,b)
  c.arc(0,0,R-l,b,a+.16*(b-a),true)
  c.closePath();paint(c,i%3?ink:milk)
 }
 c.restore()
}
export function rush(c,x,y,w,h,t,amt,tint,epic=false){
 const R=hypot(w,h)
 if(!(amt>.001))return
 c.save()
 const op=c.globalAlpha
 for(let i=0;i<(epic?203:100);i++){
  const n=i*77+11,a=rand(n)*tau
  const d=fract(rand(n+1)+t*(.8+.86*rand(n+2)))
  const base=(epic?42:152)+rand(n+4)**2*560
  const r=base+pow(d,3)*R*.83
  const k=cos(a),s=sin(a),end=r*(1.1+rand(n+5)**2*3.5)
  c.globalAlpha=op*min(1,amt*(.08+.84*rand(n+3))*min(1,8*d))
  needle(c,x+r*k,y+r*s,x+end*k,y+end*s,.42+rand(n+6)**5*(epic?14:6),i%3?tint:milk,.64)
 }
 c.restore()
}
// Split arcs, furrows & highlights on the ball rotate about the launch axis.
export function fireball(c,x,y,r,t,P,spin=1){
 if(r<.1)return
 c.save();c.translate(x,y)
 light(c,0,0,r*5.3,P[2],.79);light(c,0,0,r*2.6,P[3],.9)
 c.rotate(spin*t*11)
 const g=c.createRadialGradient(-r*.33,-r*.32,0,0,0,r)
 for(const [stop,col] of [[0,'#fff'],[.47,'#fffdda'],[.73,'#eafb4d'],[.91,P[3]],[1,'#ffffea']])g.addColorStop(stop,col)
 oval(c,0,0,r,r,g,0,P[4],r*.081)
 c.save();c.clip()
 const m=.82*sin(t*8)
 for(let k=0;k<2;k++){
  c.beginPath();c.moveTo(-r,-r*.87);c.bezierCurveTo(-r*.49,r*(-.122+m*.65),r*.49,r*(-.122+m*.65),r,-r*.87)
  paint(c,null,'#8c4c1a80',r*.113);paint(c,null,milk,r*.066)
  c.rotate(PI)
 }
 c.restore()
 for(let k=0;k<7;k++){
  c.rotate(2.3999);const a=r*(1.19+.5*rand(k))
  c.beginPath();c.arc(0,0,a,0,PI*(.13+.45*rand(k+5)));paint(c,null,k%2?P[4]:P[3],r*(.02+.072*rand(k+4)))
 }
 c.restore()
}
