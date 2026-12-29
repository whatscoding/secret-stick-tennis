import surfaces from './surface.js'
import {clamp,ease,lerp} from './physics.js'

// Each source quad is cut once per garment edge. Reuse the interpolated
// edge vertices so the same anatomical section continues under the cuff.
function split(points,heights){
 const groups=[]
 let p=points
 for(const y of heights){
  if(!p.length)break
  const below=[],above=[]
  let a=p.at(-1)
  for(const b of p){
   if((a[1]<y)!==(b[1]<y)){
    const t=(y-a[1])/(b[1]-a[1])
    const k=a.map((v,i)=>i===1?y:lerp(v,b[i],t))
    below.push(k);above.push(k)
   }
   ;(b[1]<y?below:above).push(b)
   a=b
  }
  if(below.length>=3)groups.push(below)
  p=above
 }
 if(p.length>=3)groups.push(p)
 return groups
}
const slices=new Map()
export function limb(j,arm,c,size=1,clothed=false,sock=null){
 const rgb=hex=>[(hex>>16)/255,((hex>>8)&255)/255,(hex&255)/255]
 const {v,f}=surfaces[arm?0:1]
 const pro=(arm?9:3)+j,dist=pro+2,L=arm?.31:.46
 const key=arm?'arm':sock.top.toFixed(5)
 if(!slices.has(key)){
  const vs=Array.from({length:v.length/4},(_,i)=>[v[4*i]*.0001,v[4*i+1]*.0001,v[4*i+2]*.0001,v[i*4+3]/255])
  const planes=arm?[-.286,-.272,-.257,-.243]:[-.449,-.429,-.406,-.386,...[-.027,-.021,-.018,-.006,-.002,0].map(y=>y+sock.top)]
  const quads=[]
  for(let k=0;k<f.length;k+=4){
   const ps=f.slice(k,k+4).map(i=>vs[i])
   for(const poly of split(ps,planes)){
    const mid=poly.reduce((t,p)=>t+p[1],0)/poly.length
    if(mid>planes[0])quads.push({poly,mid})
   }
  }
  slices.set(key,quads)
 }
 const ids=new Map(),skin=rgb(c),knit=sock&&rgb(sock.color)
 function add(model,[x,y,z,w],band){
  const id=Math.round(x*1e5)+' '+Math.round(y*1e5)+' '+Math.round(z*1e5)+' '+band
  if(ids.has(id))return ids.get(id)
  const n=model.links.length
  ids.set(id,n)
  const radial=Math.hypot(x,z)||.0001
  const under=arm?ease((y-.143)/.083):ease((y+sock.short-.476)/.064)
  const trim=arm?ease((-.207-y)/.045):ease((-.311-y)/.079)
  const edge=arm?.0275*(1-.60*ease((-.273-y)/.013)):.035
  const w0=size*(1-.953*under)*lerp(arm?1.095:1.00,edge/radial,trim)
  const cuff=band?1+.048+.045*ease((y-sock.top+.028)/.028):1
  const k=arm?1-.025*ease(y/.11):.963
  const color=band?knit:skin
  const shade=band?(band===2?.81:.992):clothed?1:1-.059*z/radial-.15*under
  model.pos.push(x*w0*(j?1:-1)*cuff*k,y-L,z*w0*cuff)
  model.col.push(...color.map((a,i)=>clamp(a*shade)))
  model.links.push(y>0?pro:dist)
  model.uv.push(10+w,0,-4,1)
  return n
 }
 for(const {poly,mid} of slices.get(key)){
  const r=sock?sock.top-mid:-1
  const band=r<0?0:r<.002||r>.018&&r<.021?2:1
  const a=poly.map(p=>add(this,p,band))
  for(let i=2;i<a.length;i++){
   if(j)this.index.push(a[0],a[i-1],a[i])
   else this.index.push(a[0],a[i],a[i-1])
  }
 }
 this.bone=pro
}
