import {sample,clamp} from './physics.js'
const {sin,cos,PI}=Math
const motifs=['flare','crystal','bolt','wave','jade','comet','blink','split','thunder','flash','fang','facet']
// Use the real curved path, including the bounce. All ornaments live behind
// the ball, and none of the ribbons feed back into the physics predictor.
export function signaturePath(view,c,f,r,subject){
 const motif=motifs[subject.i],t=f.time,ink=subject.ink,scale=view.u
 const count=view.options.detail===0?11:22
 const span=Math.min(t,.308)
 const line=Array.from({length:count+1},(_,i)=>view.project(sample(f,t-span*i/count)))
 const a=line[0],b=line[count]
 const length=Math.hypot(a.x-b.x,a.y-b.y)
 if(t<.012||length<2.2)return
 const angle=Math.atan2(a.y-b.y,a.x-b.x)
 const dx=-sin(angle),dy=cos(angle),tint=motif==='flare'?'#ffbc3c':motif==='fang'?'#ff9da2':motif==='crystal'?'#a1ffff':'#fffdf8'
 const size=Math.min(2.28*r,11.1*scale)*Math.min(1,length/38)
 const drift=(k)=>Math.sin(k*9.271+15.386)*Math.cos(k*2.53-1.14)
 function point(i,offset){
  const q=line[i]
  return [q.x+offset*dx*size,q.y+offset*dy*size]
 }
 function arc(fn,col,width,alpha){
  const grad=c.createLinearGradient(a.x,a.y,b.x,b.y)
  grad.addColorStop(0,col);grad.addColorStop(.38,col+'e5');grad.addColorStop(1,col+'00')
  c.globalAlpha=alpha;c.strokeStyle=grad;c.lineWidth=Math.max(.83,width*size)
  c.beginPath()
  for(let i=0;i<=count;i++){
   const u=i/count,pt=point(i,fn(u,i)*Math.min(1,5*u))
   if(i)c.lineTo(...pt);else c.moveTo(...pt)
  }
  c.stroke()
 }
 function shard(i,off,amount,col,tilt,ratio=3){
  c.save();c.translate(...point(i,off));c.rotate(angle+tilt)
  const x=size*amount,y=x/ratio
  c.globalAlpha=.87*(1-i/count*.73);c.fillStyle=col
  c.beginPath();c.moveTo(x,0);c.lineTo(-x*.16,y);c.lineTo(-x*1.6,0);c.lineTo(-x*.16,-y);c.closePath();c.fill()
  c.restore()
 }
 c.save();c.lineJoin='round';c.lineCap='round'
 const glow=c.createRadialGradient(a.x,a.y,0,a.x,a.y,size*3.8)
 glow.addColorStop(0,'#fffff5d4');glow.addColorStop(.26,ink+'a9');glow.addColorStop(1,ink+'00')
 c.fillStyle=glow;c.fillRect(a.x-size*4,a.y-size*4,size*8,size*8)
 arc(()=>0,ink,1.66,.62)
 switch(motif){
  case 'facet':
   for(const s of [-1,1]){
    arc((u,i)=>s*(.21+.95*u+.64*Math.abs((i%6)-3)/3),ink,.46,.89)
    for(let i=3;i<count;i+=4)shard(i,s*.92,.84,tint,s*.46,2)
   }
   break
  case 'bolt':
   for(const k of [1,-1]){
    const fn=(u,i)=>k*(.48+1.29*drift(i*1.18+Math.floor(t*14)+k*.4))
    arc(fn,ink,.54,.9);arc(fn,tint,.139,1)
   }
   break
  case 'thunder':{
   // Spreading shock cones around a straight, fast core.
   arc(()=>0,'#ff780e',1.5,.83)
   arc(()=>0,tint,.46,1)
   for(const s of [-1,1]){
    arc((u,i)=>s*(1.08+u*1.38+.53*drift(i+(t*24|0))),ink,.29,.96)
    for(let i=1;i<count;i+=3)shard(i,s*(.72+.9*Math.abs(drift(i))),.34,ink,s*.17,8.8)
   }
   break
  }
  case 'wave':case 'comet':{
   const wave=motif==='wave',left=motif==='comet'
   for(let j=0;j<3;j++){
    const phase=t*15+(j*2*PI/3),cycles=left?6.2:wave?9.5:17.9
    const fn=u=>(left?-1.05:1)*sin(cycles*u+phase)*(.44+1.23*u)
    arc(fn,j===1?tint:wave&&j===2?'#23fafb':ink,j===1?.16:.48,.97)
   }
   break
  }
  case 'jade':case 'crystal':case 'flash':{
   const wide=motif==='flash'
   for(let i=1;i<count;i+=2){
    const side=drift(i+3)>0?1:-1,fat=motif==='jade'
    const spread=(.5+1.56*i/count)*(.93+.51*sin(5*i+t*7))
    shard(i,side*spread,.32+.51*Math.abs(drift(i)),i%4===1?tint:ink,side*(fat?.49:.25),fat?3.52:1.91)
    if(wide&&i%4!==1)shard(i,side*spread,.36,tint,1.49,6.7)
   }
   break
  }
  case 'flare':
   for(const side of [1,-1]){
    arc((u,i)=>side*(.37+u*1.48+.435*drift(i+t*10)),tint,.24,.98)
    for(let i=1;i<count;i+=3)shard(i,side*(1.19+.88*drift(i+t*5)),.58+Math.abs(drift(i*6)),i%2?tint:ink,side*.31,5.9)
   }
   break
  case 'blink':
   for(let i=2;i<count;i+=4){
    const u=1-i/count
    c.globalAlpha=.86*u;c.beginPath();c.arc(...point(i,0),r*(.57+u*.51),0,PI*2)
    c.fillStyle=ink;c.fill();c.lineWidth=.18*size;c.strokeStyle=tint;c.stroke()
   }
   break
  case 'split':case 'fang':{
   const fang=motif==='fang'
   for(const side of [-1,1]){
    const fn=u=>side*(.52+(fang?Math.sin(u*2.94)*.77:2.36*u))
    arc(fn,ink,.42,.92);arc(fn,tint,.125,.92)
    if(!fang)arc(u=>side*(1+1.62*u),tint,.075,.87)
   }
   if(!fang)for(const i of [4,9]){
    if(i>=count)continue
    c.save();c.translate(...point(i,0));c.rotate(angle)
    c.strokeStyle=tint;c.globalAlpha=.75;c.lineWidth=.14*size
    c.beginPath();c.ellipse(0,0,.54*size,size*(i===4?1.89:2.55),0,0,2*PI);c.stroke();c.restore()
   }
  }
 }
 c.restore()
}
