// A shirt made from a rib cage with two armholes and a pair of continuous
// sleeves. The armpit shares its vertices with the body, even at full reach.
// The vertex shader bends the cap and follows the direction of the humerus.
const tint=(c,t)=>[16,8,0].map(i=>Math.min(1,((c>>i)&255)*t/255))
const {sin,cos,PI,abs,atan2}=Math
const lo=11,hi=19
export function sew(m,torso,start,f,color,bicep,width=40){
 const half=width/8
 const strips=m.index.splice(start)
 for(let t=0;t<strips.length;t+=6){
  const q=strips[t]-torso,i=Math.floor(q/width),a=q%width
  if(i>=lo&&i<hi&&abs(a%(width/2)-width/4+.5)<half)continue
  for(let j=0;j<6;j++)m.index.push(strips[t+j])
 }
 for(let j=0;j<2;j++){
  const sign=j?1:-1,side=j?width/4:3*width/4,loop=[]
  const put=(i,r)=>{
   const k=torso+i*width+side+r
   // Round off the corners and tailor the seam over the clavicle.
   const u=(i-15)/4,v=r/half,corner=u*u*v*v
   const y=m.pos[3*k+1]
   m.pos[3*k]+=sign*(.014*corner-.011*Math.max(0,-u)*(1-v*v))
   m.pos[3*k+1]=y-.017*u*corner-.009*Math.max(0,u)*(1-v*v)
   m.pos[3*k+2]*=1-.136*corner
   loop.push({k,r:atan2(sign*u,-sign*v)})
  }
  for(let i=0;i<8;i++)put(lo+i,-half)
  for(let r=-half;r<half;r++)put(hi,r)
  for(let i=0;i<8;i++)put(hi-i,half)
  for(let r=half;r>-half;r--)put(lo,r)
  // Both armholes have outward winding along the body. Ring 0 is the
  // aperture itself. Subsequent rings carry a radial offset and path time.
  const n=loop.length
  let prev=loop.map(a=>a.k)
  for(const [t,rx,shade] of [
   [.038,.077,.977],[.082,.082,1],[.143,.086,1.02],[.226,.086,1],
   [.321,.084,1],[.416,.081,1],[.507,.076,.978],[.596,.073,.948],
   [.686,.071,1.02],[.774,.068,.98],[.87,.07,1],[.925,.071,.951],
   [.948,.071,1.034],[.968,.071,.968],[.982,.071,1.028],[1,.07,.715],[1.003,.058,.54]
  ]){
   if(width<40&&t!==.143&&t!==.321&&t!==.596&&t!==.774&&t!==.948&&t!==1&&t!==1.003)continue
   const curr=[]
   for(const {k,r} of loop){
    const id=m.links.length
    curr.push(id)
    const rad=(rx+.00174*cos(6*r+6*t)+.0017*sin(4*r-11*t))*f.arm
    m.pos.push(...m.pos.slice(3*k,3*k+3))
    m.links.push(bicep+j)
    m.col.push(...tint(color,shade))
    m.uv.push(rad*sin(r),-rad*cos(r)*1.053,-5-t,f.sleeve)
   }
   for(let a=0;a<n;a++){
    const b=(a+1)%n
    m.index.push(prev[a],prev[b],curr[a],prev[b],curr[b],curr[a])
   }
   prev=curr
  }
 }
}
// Shared by live players and the batched sideline renderer. The vertex
// shader supplies a shirt-space base, shoulder, arm axis and frame scale.
export const sleeveSweep=`
   float t=-paint.z-5.;
   float span=length(paint.xy);
   float cap=side*paint.x/max(span,.001);
   vec3 radial=(up*side*paint.x+back*paint.y)/span;
   vec3 diag=outward+arm;
   vec3 turned=normalize(radial-diag*dot(arm,radial)/max(.001,1.+dot(outward,arm)));
   // Cubic sweep. The shoulder cap has more ease than the underarm.
   float top=(cap+1.)*.5;
   vec3 c0=start+outward*mix(.013,.077,top)+up*(.012*cap-.016);
   vec3 c1=shoulder+.082*arm+turned*(span+.013*top);
   float cuff=scale*(paint.w-.013*cap+.0028*cos(cap*6.));
   vec3 finish=shoulder+cuff*arm+turned*span;
   float s=1.-t;
   socket=s*s*s*start+3.*s*s*t*c0+3.*s*t*t*c1+t*t*t*finish;
   vec3 seam=normalize(.517*outward+radial);
   normalRig=normalize(mix(seam,turned,smoothstep(.0,.819,t))-.055*arm);
`
// The waist is one loop. At the rise it branches into two legs that
// share a curved, continuous inseam. Vertices are stored in pelvis space
// so normals cross the seam before the legs move apart on a wide step.
export function shorts(m,f,color,thigh){
 const sat=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t
 const n=40,half=n/2,bridge=[]
 const chain=[0,.074,.144,.213,.278,.347,.416,.49,.573,.657,.74,.828,.892,.926,.95,.964,.979,.993,1,1.012,1.016]
 for(const sign of [-1,1]){
  let prev=[]
  for(const t of chain){
   const ring=[]
   for(let a=0;a<n;a++){
    if(!t&&sign>0&&(a>=half||a===0)){ring.push(bridge[a]);continue}
    const r=a*2*PI/n,s=sin(r),c=cos(r)
    const inner=Math.max(0,-s),out=Math.max(0,s)
    const bottom=t>=1,inside=t>1
    const id=m.links.length
    if(!t)bridge[a]=id
    ring.push(id)
    const k=sat(t),swing=sin(k*PI),round=sat((t-.015)/.81)
    const tension=round*round*(3-2*round)
    const width=mix(f.waist,f.leg,tension)
    const line=.034-.187*inner**.84+.014*c-.016*Math.max(0,-c)
    const vent=out**18
    const hem=-f.short+.007*s-.005*c+.015*vent+.006*inner+.0027*cos(3*r+.5*sign)
    const y=mix(line,hem,k)+(inside?.002:0)+.010*swing*cos(2*r+sign)
    const rad=(.0965-.0068*k+.003*sin(t*2.8))*(bottom?inside?.852:.986:1)
    const x0=.172*out
    const x1=.098+rad*s
    const h=mix(x0,x1,1-(1-k)**1.86)+swing*(.011*out-.003*inner)
    const pull=.0026*sin(5*r+2.9*t-.52*sign)+.0022*cos(8*r-2.6*t)+.0012*sin(13*r+.8*t)
    const dart=.0074*swing*Math.exp(-((abs(s)-(.58+.41*(1-t)))**2)/.014)
    const crease=(.5+.56*swing)*pull*sat(9*t)-dart
    const x=sign*(h*width+s*crease)
    const z=-c*(mix(.108-.011*inner,.097-(inside?.014:0),k)+.01*swing+crease)*width+.0038*swing-.004*c*c
    const edge=1-.23*Math.exp(-((t-.87)**2)/.002)*vent
    const binding=t>=.993?(inside?.60:.78):t>=.964?1.048:t>=.95?.93:1
    const shade=(.796+.21*sat((.017-y)*6.64)-.115*inner**2-.056*sat(-c)*inner)*edge*binding
    const blend=sat(t*(1.29+.11*out))
    m.pos.push(x,y,z)
    m.col.push(...tint(color,shade))
    m.links.push(thigh+(sign>0?1:0))
    m.uv.push((r/(2*PI)+.28)%1,(y+.33)*2.8,-2-.41*blend*blend*(3-2*blend),bottom?.39:.71)
   }
   if(prev.length)for(let a=0;a<n;a++){
    const b=(a+1)%n
    if(sign>0)m.index.push(prev[a],prev[b],ring[a],ring[a],prev[b],ring[b])
    else m.index.push(prev[a],ring[a],prev[b],ring[a],ring[b],prev[b])
   }
   prev=ring
  }
 }
}
