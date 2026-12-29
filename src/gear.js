import {measuredMould,fork} from './moulds.js'
import {paintAt,forkPaint,stencil} from './paint.js'
// The frame is built in physical metres. Index = stable player id, not menu position.
// "fit" gives the dimensions used by the artist for variants the player hasn't confirmed.
//     mould, face (in²), mass (g), mains/crosses, beam (mm), base paint, decals, grip, string bed.
const graphite=0x101523,white=0xf7faff
// All UI, replay and drawing paths use the same model key and variant.
// Humphrey's head size and string pattern remain provisional in the inspector.
const labels=[
 ['Yonex VCORE 98','8th gen',320],['HEAD Gravity MP','2021',325],
 ['Tecnifibre TF-40 305','V1',325],['HEAD Speed Pro Legend','2025',310],
 ['Yonex PERCEPT 97','',310],['HEAD Speed MP','2024',320],
 ['Wilson Blade 100','V9',320],['Mizuno AcroStrike 305','',325],
 ['Babolat Pure Aero 100','2019',320],['HEAD Speed Pro','2024',310],
 ['Wilson Blade 98','V9',320],['Wilson Pro Staff 97','CV',310]
]
const frames=[
 ['vcore',98,305,16,19,23.5,0xcd1031,0xffdf9e,white,0xfffae7,'VCORE 98','Ruby Red',''],
 ['gravity',100,295,16,20,22,0x171920,0x56b6e7,graphite,0xf7fcff,'GRAVITY','Violet / cyan · yellow / green',''],
 ['tf40',98,305,16,19,22,0xf7f6f4,0x1a2c50,graphite,0xebf4ff,'TF-40','White',''],
 ['legend',100,310,18,20,23,0x101219,0xb6ac86,graphite,0xdce6ef,'SPEED PRO LEGEND','Gloss black',''],
 ['percept',97,310,16,19,21,0x418b84,0xe35158,graphite,0xcbff91,'PERCEPT 97','Olive green',''],
 ['speed',100,300,16,19,23,white,0x171c25,graphite,0xeaf3fc,'SPEED MP','Black / white',''],
 ['blade',100,300,16,19,22,0x05706e,0x062836,white,0xfffee4,'BLADE 100','Emerald green',''],
 ['mizuno',98,305,16,19,23,0xa91e3e,0x3c1c2a,graphite,0xc8ff62,'MIZUNO','Red',''],
 ['aero',100,300,16,19,26,0xf3ec5f,0x1a1c22,graphite,0xe2ff3e,'PURE AERO','Black / yellow',''],
 ['speed',100,310,18,20,23,white,0x151921,graphite,0xf7fafc,'SPEED PRO','Black / white',''],
 ['blade',98,305,16,19,21,0x046b65,0x0b3040,graphite,0xfff5ed,'BLADE','Emerald green','98 and pattern assumed'],
 ['prostaff',97,315,16,19,21.5,0x101114,0x35353b,graphite,0xfff8e9,'PRO STAFF 97','Black','CV edition estimated']
]
const square=(x)=>x*x
const {PI,sin,cos,sqrt,abs,pow,sign}=Math
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
const steel=0x4f5c71
const mix=(a,b,t)=>[16,8,0].map(i=>(((a>>i)&255)*(1-t)+((b>>i)&255)*t)/255)
export const GRIP_START=-.064, TIP=GRIP_START+.6858
export const equipment=frames.map((row,id)=>{
 const [label,edition,balance]=labels[id]
 const [mould,area,weight,mains,crosses,beam,paint,decal,wrap,string,script,color,fit]=row
 // Nominal retail sections, from tip toward handle. Interpolate depth
 // independently of the inner string-bed outline and the throat width.
 const profile=({vcore:[23,23.5,22],aero:[23,26,23],mizuno:[21,23,22]})[mould]||[beam]
 const section=x=>{
  const j=clamp(x)*(profile.length-1),a=Math.floor(j),t=j-a
  return profile[a]+(profile[Math.ceil(j)]-profile[a])*t*t*(3-2*t)
 }
 const iso=mould==='percept'||mould==='vcore'
 const {radius,rim,half,code,photo,branches}=measuredMould(id)
 const center=TIP-half-rim-.0014
 // Correct the fitted outline to nominal area without changing its length.
 let integral=0
 for(let i=0;i<600;i++)integral+=radius((i+.5)/300-1)/300
 const breadth=area*square(.0254)/(2*integral*half)
 const width=t=>breadth*radius(t)
 const bounds=x=>{
  let ends=[]
  for(let s of [-1,1]){
   let near=0,far=s
   for(let i=0;i<19;i++){
    const mid=(near+far)/2
    if(width(mid)<abs(x))far=mid
    else near=mid
   }
   ends.push(center+near*half)
  }
  return ends
 }
 const spread=(n,k)=>{const x=(k+.5)*2/n-1;return x*(.895+.092*x*x)}
 const bed=[]
 for(let i=0;i<mains;i++){
  const x=breadth*spread(mains,i),[a,b]=bounds(x)
  bed.push([[x,a-.0033,0],[x,b+.0033,0]])
 }
 for(let i=0;i<crosses;i++){
  const t=spread(crosses,i),y=center+half*t,x=width(t)+.0033
  bed.push([[-x,y,.0006],[x,y,.0006]])
 }
 return {id,label,edition,balance,code,photo,branches,mould,area,weight,mains,crosses,beam,paint,decal,wrap,string,script,color,fit,center,half,rim,breadth,iso,width,bed,section,profile}
})
// Sample the actual silhouette at equal angular intervals. Include the
// rim, bumper and beam when checking a skidder against the court. The
// projected support changes as a player opens or closes the strings.
const outlines=equipment.map(g=>Array.from({length:49},(_,i)=>{
 const t=-cos(i*PI/48)
 return [g.width(t),t*g.half,g.section((1-t)*.461)*.0005]
}))
export function rimBelowCenter(g,xx,yy,zz){
 const x=abs(xx),z=abs(zz)
 let lowest=0
 const hull=outlines[g.id]
 for(let i=0;i<hull.length;i++){
  const s=hull[i]
  lowest=Math.max(lowest,s[0]*x-s[1]*yy+s[2]*z)
 }
 return lowest+Math.hypot(x,yy)*(g.rim+.0014)+.0007
}
// In the inspector each main passes alternately over and under each
// cross. The live match keeps the same count and locations at a lower LOD.
export function stringPath(spec,n){
 const {bed,mains}=spec
 const [start,stop]=bed[n]
 const vertical=n<mains,axis=vertical?1:0
 const out=[start]
 const row=vertical?n:n-mains
 const opposite=vertical?bed.slice(mains):bed.slice(0,mains)
 for(let k=0;k<opposite.length;k++){
  const [a,b]=opposite[k]
  const t=a[axis]
  if(t<=start[axis]+.0033||t>=stop[axis]-.0033)continue
  if(start[1-axis]<=a[1-axis]+.0033||start[1-axis]>=b[1-axis]-.0033)continue
  const height=((row+k)%2?-.000655:.000655)*(vertical?1:-1)
  const corner=vertical?[start[0],t,height]:[t,start[1],height]
  out.push(corner)
 }
 out.push(stop)
 return out
}
// Sample stencil boundaries on the string path without adding faces
// along unpainted straight spans. The in-match budget stays small.
function wired(g,k,study){
 const path=study?stringPath(g,k):g.bed[k]
 const points=[],tints=[]
 const add=q=>{points.push(q);tints.push(stencil(g,q[0],q[1])||g.string)}
 add(path[0])
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],segments=study?5:36
  let prev=a
  for(let n=1;n<segments;n++){
   const v=n/segments,q=[a[0]+v*(b[0]-a[0]),a[1]+v*(b[1]-a[1]),a[2]+v*(b[2]-a[2])]
   if((stencil(g,q[0],q[1])||g.string)!==tints[tints.length-1]){
    if(prev!==points[points.length-1])add(prev)
    add(q)
   }
   prev=q
  }
  add(b)
 }
 return [points,tints]
}
export function buildRacket(m,id,study=false){
 const p=equipment[id],{mould,wrap,decal,paint,center,half,width,rim,section,bed,string}=p
 const n=study?272:96
 const shine=mould==='legend'?.6:.23
 const tint=wrap===white?0xc6ccda:0x3d4552
 // The butt cap, finishing tape and grip all retain their real-scale
 // profile when the camera goes from broadcast to its macro setting.
 const vc=mould==='vcore',blade=mould==='blade',aero=mould==='aero'
 const wrapTint=vc?0x881530:aero?0x262930:graphite
 const butt=vc||mould==='percept'?0x118251:blade?0x181b23:mould==='mizuno'||mould==='tf40'?0x1c1c20:aero?0x181b20:0x23252b
 m.edged=.4
 // Place bevel flats on the axes. Eight points at 0° would put an edge
 // under the knuckle where the flat should be. At every wrap seam follow
 // the same octagon rather than letting it float above the flatter sides.
 const handle=(rows,c)=>m.form(rows,c,8,v=>{
  const x=v[0],z=v[2]
  v[0]=x*.9238795325-z*.3826834324
  v[2]=x*.3826834324+z*.9238795325
 })
 handle([[GRIP_START,.00001],[GRIP_START,.0193],[GRIP_START+.0024,.0213],[GRIP_START+.006,.0218 ]],butt)
 handle([[GRIP_START+.0007,.0192],[GRIP_START+.003,.022],[GRIP_START+.009,.0222],[-.047,.0208],[-.036,.0189],[-.023,.0184],[.119,.01845],[.126,.0176]],wrap)
 m.edged=0
 const wrapPath=[]
 const steps=study?240:86
 for(let j=0;j<=steps;j++){
  const f=j/steps,a=f*19*PI
  const r=(.01835+.00378*(1-clamp(f*6.21))**2)*.9238795325/cos(a-Math.round(a*4/PI)*PI/4)
  wrapPath.push([sin(a)*r,-.053+.175*f,cos(a)*r])
 }
 m.tube(wrapPath,study?.00077:.00093,vc?0xd2d4d9:tint,study?6:4)
 if(study){
  const hi=wrap===white?0xffffff:0x40434a
  m.tube(wrapPath.map(([x,y,z])=>[x,y+.00121,z]),.00047,hi,4)
  for(let j=0;j<12;j++){
   const y=-.032+j*.0123
   if(vc)handle([[y,.01836],[y+.00045,.01836]],0xe3e5e7)
  }
 }
 m.edged=.33
 m.form([[.118,.01865],[.12,.019],[.131,.01847],[.136,.01695]],wrapTint,12)
 m.form([[.121,.01903],[.123,.019]],vc?0xa82d49:0x252a32,12)
 const lower=mould==='speed'?decal:mould==='tf40'?graphite:vc?0xb5112f:mould==='percept'?0x90c4bb:mould==='mizuno'?0x60192e:paint
 const web=({prostaff:.16,vcore:.168,percept:.151,gravity:.154,blade:.163,aero:.18,tf40:.167,speed:.172,legend:.171,mizuno:.156})[mould]
 m.form([[.133,.01677,.016],[.139,.0161,.0138],[.146,.01485,.011],[web-.005,.0124,.0101],[web,.007,.009],[web+.002,.0006,.0006]],lower,14)
 for(const s of [-1,1]){
  const rings=study?78:34
  m.surface(rings+1,study?18:10,(i,v)=>{
   const t=i/rings,a=v*2*PI
   const ref=fork(p,t)
   const squish=aero?.74:blade||mould==='prostaff'||mould==='tf40'?.68:.914
   const loft=x=>sign(x)*pow(abs(x),squish)
   const channel=1-(study?.118:.071)*Math.exp(-((cos(a)-s*.31)**2)/.084)*sin(t*PI)
   return [s*ref.x+loft(cos(a))*ref.radius,ref.y,loft(sin(a))*ref.z*channel,forkPaint(p,t,s,a)]
  })
 }
 // Vary axial beam width separately from the radial wall, including the bumper.
 // Parameterisation starts at the bridge and proceeds towards the right shoulder.
 m.edged=.47
 function point(i){
  const a=2*PI*i/n,u=-cos(a)
  return [width(u)*sign(sin(a)),center+half*u,u]
 }
 function surface(i,v,over=0){
  const [x,y,u]=point(i),[x0,y0]=point(i-1),[x1,y1]=point(i+1)
  const length=Math.hypot(x1-x0,y1-y0)||1
  const box=({prostaff:.64,tf40:.662,percept:.687,blade:.74,gravity:.897})[mould]||1
  const curve=t=>sign(t)*pow(abs(t),box)
  const r=rim*.5*(1+curve(cos(v*2*PI)))+over
  const axial=section((1-u)*.461)*.0005
  const z=axial*curve(sin(v*2*PI))
  let c=paintAt(p,u,x,z,v*2*PI,over)
  if(typeof c==='number'&&abs(sin(v*2*PI))>.84)c=mix(c,0xe5f8ff,shine*(1-.6*abs(u))*(study?.41:.33))
  return [x+r*(y1-y0)/length,y-r*(x1-x0)/length,z,c]
 }
 m.surface(n+1,study?16:10,(i,v)=>surface(i,v))
 m.edged=0
 const start=Math.floor(n*(vc?.312:blade?.312:.329))
 m.surface(n-2*start+1,8,(i,v)=>surface(start+i,(v-.5)*.26,.0014),false)
 // Pale specular tracing on the frame edge, dark recessed string groove.
 if(study){
  for(const s of [-1,1]){
   const side=[]
   for(let i=1;i<n;i++)side.push(surface(i,.25*s,.00005).slice(0,3))
   m.tube(side,.00031,vc?0xf65062:wrap===white?0xc8d6df:0x6d847d,4)
  }
  m.tube(Array.from({length:n+1},(_,i)=>surface(i,0,.0001).slice(0,3)),.00101,vc?0x911127:graphite,5)
 }
 for(let k=0;k<bed.length;k++){
  const [a,b]=bed[k]
  const [path,colors]=wired(p,k,study)
  m.tube(path,study?.000694:.00122,i=>colors[i],study?6:4)
  if(study){
   for(const v of [a,b]){
    const dx=v[0],dy=v[1]-center,l=Math.hypot(dx,dy),u=dx/l,w=dy/l
    const grommet=vc?dy<-.128?0x99e3cd:0xb0112e:blade&&Math.abs(dy)<.025?0x95d339:graphite
    m.tube([[v[0]-.0049*u,v[1]-.0049*w,v[2]],[v[0]+.005*u,v[1]+.005*w,v[2]]],.00186,grommet,7)
    const stem=rim-.0041
    m.oval(v[0]+stem*u,v[1]+stem*w,0,.00166,.00166,.00168,grommet===graphite?steel:grommet,7,4)
   }
  }
 }
 m.edged=true
}
