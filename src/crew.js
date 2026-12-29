// The friends on the sideline are part of the scene, never the simulation.
// One mesh for bodies, props and folding stools, one for all painted heads.
// The same clocks and seat function run during replays, including team rotation.
import * as T from 'three'
import {Model,jersey} from './model.js'
import {fit} from './wardrobe.js'
import {sew,sleeveSweep} from './sewing.js'
import {uniformPrint} from './uniform.js'
import {lineup,roster} from './roster.js'
import {avatarScale} from './movement.js'
import {clamp,ease,lerp} from './physics.js'
import {texture,badgeBox,badgeInk,badgeMap} from './cels.js'
import kits from './kitAtlas.js'
const {sin,cos,PI,abs,atan2,acos,min,max}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const N=7,players=roster.length,FACES=players-2,stride=Math.floor(1024/players)
const paper=0xf6f8fd,charcoal=0x18213a
// One group at the left changeover bench. Leave the doubles alley, ladder,
// service path and floodlights clear. The taller row looks between the stools.
export function gather(seats){
 const low=seats.filter(id=>!stand(id)),high=seats.filter(stand)
 const row=low.map((_,i)=>{
  const u=i/(low.length-1)
  const x=-7.32-.25*(2*u-1)**2+.051*cos(i*3.41)
  const z=-4.78+(i-(low.length-1)/2)*Math.min(.765,6/(low.length-1))
  return [x,z]
 })
 const rear=[[-8.45,-5.88],[-8.39,-1.91],[-8.54,-6.78]]
 const places=seats.map(id=>stand(id)?rear[high.indexOf(id)]:row[low.indexOf(id)])
 return places.map(([x,z],i)=>{
  const next=places.map(([px,pz],j)=>({j,cost:i===j?100:Math.hypot(px-x,pz-z)+.045*cos(i+j)}))
   .sort((a,b)=>a.cost-b.cost)[0].j
  return {x,z,next,group:Math.floor((z+7.61)*.54)}
 })
}
const stand=i=>[2,6,10].includes(i)
const pocket=i=>[0,4,8].includes(i)?'chips':[1,3,7].includes(i)?'water':''
const outfit=(d,alt)=>alt?{...d.kit,...d.alt}:d.kit
// Start from permanent seats for the players outside the rotation. Each
// additional member of a team is seated relative to that team's current hitter.
export function seatOrder(match,actors){
 const active=actors.map(p=>p.d.i)
 if(!match.teamSingles)return lineup.filter(i=>!active.includes(i))
 const members=match.squads.flat(),queue=match.squads.map((team,j)=>{
  const at=team.indexOf(active[j])
  return team.slice(at+1).concat(team.slice(0,at))
 })
 const ids=[]
 for(let j=0;j<queue[0].length;j++)ids.push(queue[0][j],queue[1][j])
 return ids.concat(lineup.filter(i=>!members.includes(i)))
}
function stool(m,c){
 for(const edge of [-1,1]){
  for(const s of [-1,1]){
   const x=.149*s
   m.tube([[x,.017,edge*.155],[x,.371,-edge*.118]],.0134,0x353a44,6)
   m.oval(x,.021,edge*.154,.017,.022,.019,charcoal,6,3)
  }
  m.tube([[-.156,.348,.118*edge],[.156,.348,.118*edge]],.017,0x252c39)
  m.oval(edge*.162,.213,0,.01,.015,.013,0x858d92,5,3)
 }
 m.form([[.331,.149,.135],[.338,.168,.162],[.376,.166,.157],[.38,.155,.123]],c,9)
}
// All leg anchors are in the chair's local coordinate system. They are
// fixed in the world as shoulders lean, heads turn and hands come together.
const tint=(hex,t)=>[16,8,0].map(b=>Math.min(1,((hex>>b)&255)*t/255))
function lower(m,d,k,tall,h){
 const i=d.i,f=fit[i]
 if(!tall)stool(m,[0x151e30,0x28586a,0x8e3929,0x113657][i%4])
 m.fabric=2
 m.form([[h-(tall?.13:.09),.08,.074],[h-.079,.144,.098],[h-.026,.157,.107],[h+.023,.137,.096]],k.shorts,14)
 for(const s of [-1,1]){
  const out=.134+.033*cos(i*3+s)
  const z=tall?s*(.049+.046*sin(i)):.379+.029*s
  const x=s*(out+(tall?0:.026+.022*sin(i*1.8)))
  const fz=z+(tall?.043:s*.067+.025+.088*sin(i*11+1.3*s))
  // Diverse hem lengths and waistbands follow the roster measurements.
  const hem=h-f.short+.035
  const folds=(a,u,j)=>{
   const n=.0021*sin(u*5+.41*j)+.0015*cos(7*u+.11*j)
   a[0]+=n*sin(u);a[2]-=n*cos(u)
   a[1]+=.005*cos(u+d.i*1.62)+.0025*cos(u*4)
  }
  if(tall){
   m.form([[hem,.071,.075,s*.116,z*.62,.58],[hem+.002,.092,.097,s*.116,z*.62,.8],
    [hem+.011,.092,.097,s*.116,z*.61,1.07],[hem+.035,.091,.097,s*.112,z*.57],
    [h-.133,.087,.099,s*.094,z*.24],[h-.093,.091,.098,s*.081,z*.14],
    [h-.05,.091,.093,s*.073,0,.84],[h+.013,.078,.078,s*.059,0,.76]],k.shorts,14,folds)
  }else{
   const t=z*(.597+.48*(f.short-.292)),lx=s*.133
   m.tube([[s*.074,h-.009,-.061],[s*.085,h+.004,.03],[s*.104,h+.006,t*.56],
    [lx,.483,t-.023],[lx,.483,t-.012],[lx,.482,t-.003],[lx,.48,t]],
    [.069,.095,.102,.096,.096,.095,.071],(q,u)=>tint(k.shorts,[.68,.87,1,.97,1.07,.83,.56][q]+.064*sin(u*50+q*.74)),12)
  }
  m.fabric=false
  // One curved contour through kneecap, calf, sock and ankle. No ball joint.
  const leg=.91*f.leg
  const sock=.447+f.sock
  const rows=[[.061,.03,.039,x,fz],[.089,.033,.036,x,fz],[.141,.032,.036,x,fz-.005],
   [.205,.036,.041,x,fz-.01],[.256,.044,.052,x,fz-.013],[.316,.055,.061,x,(z+fz)*.5-.017],
   [.355,.054,.062,x,(z+fz)*.5-.021],[.388,.051,.053,x,z*.8+fz*.2-.014],[.427,.047,.05,x,z+.002],
   [.455,.048,.053,x,z+.007]]
  if(tall)rows.push([.478,.05,.055,x,z+.007],[.503,.049,.051,x,z+.004],[.545,.056,.058,x*.95,z],
   [.619,.068,.071,x*.912,z*.82],[hem+.042,.071,.073,s*.116,z*.59])
  else{
   rows.length-=2
   rows.push([.414,.049,.053,x,z,0])
   for(let n=1;n<=5;n++){
    const a=n*PI/10
    rows.push([.414+.066*sin(a),.049+.013*sin(a),.053+.009*sin(a),x,z-.066*(1-cos(a)),a])
   }
   rows.push([.479,.074,.075,lerp(x,s*.127,.62),z*.619,PI/2],[.48,.063,.066,s*.12,z*.432,PI/2])
  }
  for(let delta of [-.018,-.014,-.004,0,.0012]){
   const y=sock+delta,at=rows.findIndex(r=>r[0]>y)
   if(at<1)continue
   let a=rows[at-1],b=rows[at]
   rows.splice(at,0,a.map((n,j)=>lerp(n,b[j],(y-a[0])/(b[0]-a[0]))))
  }
  m.surface(rows.length,10,(j,v)=>{
   const [y,rx,rz,px,pz,a=0]=rows[j],r=v*PI*2
   const under=y<=sock+.0001,top=sock-y
   const scale=leg*(under?1.066+.032*clamp(1-top/.03):1)
   const warm=1-.145*(tall?clamp((y-.522)*17):clamp((z-.088-pz)*12))-.042*clamp(cos(r))
   const tinting=under?tint(k.sock,top<.003||top>.0138&&top<.0181?.8:1):tint(k.skin,warm)
   const along=-rz*cos(r)*scale
   return [px+rx*sin(r)*scale,y+sin(a)*along,pz+cos(a)*along,tinting]
  })
  // Thin layered court soles, raised heel counter and a laced instep.
  m.form([[.006,.05,.108,x+.014*s,fz+.045,.72],[.012,.054,.122,x+.014*s,fz+.052,.85],
   [.025,.056,.131,x+.014*s,fz+.052],[.034,.055,.13,x+.014*s,fz+.052]],0xe1e8f4,12)
  m.form([[.031,.055,.126,x+.014*s,fz+.052,.76],[.05,.054,.124,x+.013*s,fz+.05],
   [.066,.05,.109,x+.013*s,fz+.04],[.079,.046,.082,x+.006*s,fz+.015],
   [.101,.048,.059,x,fz-.003],[.112,.043,.053,x,fz-.007,.86],[.109,.033,.039,x,fz-.007,.47]],k.shoe,12)
  for(let n=0;n<3;n++)m.tube([[x-.025,.091-.008*n,fz+.046+n*.016],[x+.03,.095-.008*n,fz+.051+n*.016]],.004,0xeaf0f9,4)
  m.tube([[x+s*.047,.086,fz-.041],[x+s*.065,.046,fz+.04],[x+s*.063,.057,fz+.071]],.005,f.trim,4)
  m.fabric=2
 }
 m.fabric=false
}
function upper(m,d,k,alt){
 const {skin}=k
 const f=fit[d.i],link=m.bone
 const [torso,start]=jersey(m,d,k,alt,16,(v,r,i)=>{
  v[0]*=.81;v[2]*=.865
  if(i>11&&i<20)v[1]-=.016*sin(r)**2
  if(i>15)v[1]-=clamp((i-15)/5)*(.009+.013*clamp(cos(r))**2)
 })
 const seam=m.links.length
 sew(m,torso,start,{...f,arm:f.arm*.87,sleeve:f.sleeve*.917},k.shirt,link+1,16)
 // Court rigs face -Z. The changeover bench faces +Z and each forearm
 // immediately follows its upper arm in the packed matrix palette.
 for(let n=torso;n<m.links.length;n++){
  m.pos[n*3]*=-1;m.pos[n*3+2]*=-1
  if(n>=seam){
   m.links[n]=link+(m.links[n]===link+1?3:1)
   m.uv[n*4]*=-1;m.uv[n*4+1]*=-1
  }
 }
 m.form([[.469,.072,.054],[.488,.069,.067,0,.009],[.509,.061,.053,0,.013],[.529,.049,.05,0,.012],
  [.55,.047,.046,0,.015,.84],[.575,.044,.042,0,.021,.72],[.603,.046,.042,0,.022,.68],[.627,.029,.032,0,.021,.68]],skin,12)
 if(!alt&&(d.i===2||d.i===6)){
  for(let s of [-1,1])m.oval(s*.027,.42,.118,.029,.022,.009,d.i===6?0x087d7b:0x102034,8,4)
  m.tube([[0,.498,.086],[0,.43,.121]],.003,charcoal,5)
 }
}
function arm(m,d,k,s,start){
 const f=fit[d.i],length=f.sleeve*.917
 const sleeve=k.sleeve===1?k.shirt:k.sleeve===2||k.sleeve===3&&s<0?paper:k.skin
 const shape=(v,r)=>{v[0]*=f.arm;v[2]*=f.arm}
 m.bone=start
 // Hide the top of the arm inside the fitted sleeve.
 m.form([[.08,.02],[length-.036,.044,.043,0,0,.75],[length,.051,.047,0,0,.76],
  [length+.018,.05,.046],[.224,.045,.042],[.264,.038,.038],[.301,.036,.034],
  [.318,.029,.026],[.328,.011,.016]],sleeve,11,shape)
 m.bone=start+1
 m.form([[-.028,.012,.011],[-.02,.033,.032],[0,.035,.036],[.041,.039,.037],[.075,.042,.039],[.115,.039,.037],
  [.179,.031,.029],[.222,.025,.024],[.244,.024,.021],[.258,.021,.02]],sleeve,10,shape)
 if((s<0&&[0,3,6].includes(d.i))||(s>0&&[5,8,1].includes(d.i)))m.form([[.192,.031],[.196,.033],[.236,.029],[.241,.026]],s<0?paper:charcoal,9)
 m.form([[.237,.023,.02],[.252,.025,.021],[.274,.033,.021],[.294,.034,.019],[.306,.028,.017]],k.skin,10)
 m.oval(-.025*s,.279,.018,.011,.024,.012,k.skin,7,4)
 for(let j=0;j<4;j++){
  const x=s*(j-1.5)*.0145,y=.33-.008*Math.abs(j-1)-.004*j
  m.tube([[x,.296,0],[x*.96,y,.005],[x*.91,y+.004,.016],[x*.85,y-.004,.025]],[.009,.0081,.0076,.005],(q)=>tint(k.skin,[1,.98,.89,.73][q]),6)
 }
}
function provision(m,d){
 if(pocket(d.i)==='water'){
  const tint=[0x2179f2,0x52d8a1,0xff923a][d.i%3]
  m.form([[-.112,.025],[-.1,.036],[.056,.036],[.083,.02],[.111,.018]],0xc2e6ef,9)
  m.form([[-.084,.0365],[-.074,.038],[-.025,.038],[.013,.0366]],tint,9)
  m.form([[.091,.019],[.106,.021],[.116,.018]],0x2d4f78,9)
  m.tube([[-.018,-.055,.035],[.019,-.043,.035]],.006,paper,5)
 }else if(pocket(d.i)==='chips'){
  const tint=[0xd54431,0x344da3,0x12846c][d.i%3]
  m.form([[-.082,.077,.013],[-.072,.077,.025],[-.024,.066,.043],[.025,.06,.039],[.078,.079,.027],[.085,.082,.026]],tint,8)
  m.oval(0,.011,.037,.041,.034,.007,0xffcf56,9,4)
  m.tube([[-.074,.079,.021],[.021,.079,.028],[.077,.077,.02]],.005,0xf3c16e,4)
  for(let x of [-.039,0,.041])m.oval(x,.087+.009*sin(x*94),-.001,.024,.019,.012,0xf2bf55,7,3)
 }
}
// An actor off screen consumes no vertices. Repack the index range only
// when a seat actually enters or leaves the camera frustum.
function silhouettes(m,base,id){
 const h=stand(id)?.942:.475
 m.bone=base
 if(h<.6)m.form([[.02,.167,.122],[.35,.171,.17],[.47,.165,.136]],charcoal,5)
 for(const side of [-1,1]){
  const knee=side*.176,z=h>.6?0:.364
  m.tube([[side*.093,h,0],[knee,.48,z],[knee,.3,z],[knee,.069,z],[knee,.076,z+.139]],[.106,.087,.064,.051,.059],charcoal,5)
 }
 m.bone=base+1
 m.form([[-.068,.171,.127],[.34,.216,.127],[.466,.216,.112],[.529,.077,.082],[.634,.097,.1],[.742,.068,.069]],charcoal,7)
 for(let arm of [2,3,4,5]){
  m.bone=base+arm
  m.form([[0,.058],[.293,.041]],charcoal,5)
 }
}
// At the baseline, shoe laces and cuff stitching are smaller than a pixel.
// Collapse redundant rings for the wide view, retaining the same normals,
// colours, pose, garment silhouette and face. One shared vertex buffer.
class SidelineModel extends Model{
 constructor(){super();this.remap=[]}
 surface(rows,n,fn,closed=true){
  const first=this.links.length
  super.surface(rows,n,fn,closed)
  if(!closed||this.fabric===true)return
  const step=n>=10||n===8?2:1
  const link=this.bone%N
  const trim=link===0||link===2||link===3||link===4||link===5
  let keep=0
  for(let j=0;j<rows;j++){
   const here=first+j*n,last=first+keep*n
   if(trim&&j&&j<rows-1){
    let d=0
    for(let k=0;k<3;k++){
     const delta=this.pos[3*here+k]-this.pos[3*last+k]
     d+=delta*delta
    }
    if(d>.015*.015)keep=j
   }else keep=j
   for(let k=0;k<n;k++)this.remap[here+k]=first+keep*n+k-k%step
  }
 }
 coarse(indices){
  const coarse=new Uint16Array(indices.length)
  let end=0
  for(let i=0;i<indices.length;i+=3){
   const a=this.remap[indices[i]]??indices[i],b=this.remap[indices[i+1]]??indices[i+1],c=this.remap[indices[i+2]]??indices[i+2]
   if(a===b||b===c||a===c)continue
   coarse[end++]=a;coarse[end++]=b;coarse[end++]=c
  }
  return coarse.slice(0,end)
 }
}
function clothes(alt,low=false){
 const m=low?new Model():new SidelineModel(),starts=[]
 for(const d of roster){
  const k=outfit(d,alt),base=d.i*N
  starts.push(m.index.length)
  if(low){silhouettes(m,base,d.i);continue}
  m.bone=base
  lower(m,d,k,stand(d.i),stand(d.i)?.942:.475)
  m.bone=base+1;upper(m,d,k,alt)
  arm(m,d,k,-1,base+2);arm(m,d,k,1,base+4)
  m.bone=base+6;provision(m,d)
 }
 starts.push(m.index.length)
 const geo=m.finish(),index=geo.index
 index.setUsage(T.DynamicDrawUsage)
 const catalog=index.array.slice(),groups=roster.map(d=>catalog.subarray(starts[d.i],starts[d.i+1]))
 const distant=low?groups:groups.map(indices=>m.coarse(indices))
 let last=-1
 geo.userData.visible=(bits,near=0)=>{
  const key=bits+near*4096
  if(key===last)return
  last=key
  let end=0
  for(let i=0;i<groups.length;i++)if(bits&(1<<i)){
   const batch=near&(1<<i)?groups[i]:distant[i]
   index.array.set(batch,end)
   end+=batch.length
  }
  index.needsUpdate=true
  geo.setDrawRange(0,end)
 }
 return geo
}
const printSheets=[]
function prints(alt){
 // One atlas for everyone in the group, using the match shirt artwork.
 const key=Number(alt)
 if(!printSheets[key]){
  const sheet=document.createElement('canvas')
  sheet.width=1024;sheet.height=384
  const ctx=sheet.getContext('2d')
  for(const d of roster){
   const t=uniformPrint({...d,hand:-1},alt,128)
   ctx.drawImage(t.image,(d.i%4)*256,Math.floor(d.i/4)*128)
   t.dispose()
  }
  printSheets[key]=sheet
 }
 return new T.CanvasTexture(printSheets[key])
}
const vs=`
 attribute float skinLink;
 attribute vec3 tint;
 attribute vec4 paint;
 uniform vec4 rows[${players*N*3}];
 uniform vec2 shade;
 varying vec3 cloth;
 varying vec3 n;
 varying vec3 viewDir;
 varying vec4 pattern;
 void main(){
  int idx=int(skinLink+.5)*3;
  vec4 x=rows[idx], y=rows[idx+1], z=rows[idx+2];
  if(y.w < -48.){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec4 p=vec4(position,1.);
  vec3 at=vec3(dot(x,p),dot(y,p),dot(z,p));
  n=vec3(dot(x.xyz,normal),dot(y.xyz,normal),dot(z.xyz,normal));
  cloth=tint;
  viewDir=cameraPosition-at;
  float id=floor((skinLink+.5)/7.);
  float front=step(0.,position.z);
  vec2 uv=clamp(vec2(position.x/.411+.5,(position.y+.05)/.6),.012,.988);
  pattern=vec4((mod(id,4.)*2.+uv.x+front)*.125,(2.-floor(id*.25)+uv.y)/3.,paint.z,position.y);
  #ifdef CAST
   at.xz+=at.y*shade;
   at.y=.012;
  #else
   if(paint.z < -4.5){
    float side=skinLink-7.*id>3.5?1.:-1.;
    int torso=int(id+.5)*21+3;
    vec4 a=rows[torso],b=rows[torso+1],c=rows[torso+2];
    vec3 start=vec3(dot(a,p),dot(b,p),dot(c,p));
    vec3 outward=normalize(vec3(a.x,b.x,c.x))*side,up=normalize(vec3(a.y,b.y,c.y)),back=normalize(vec3(a.z,b.z,c.z));
    vec3 axis=vec3(x.y,y.y,z.y),arm=normalize(axis);
    vec3 shoulder=vec3(x.w,y.w,z.w),socket,normalRig;
    float scale=length(axis);
    ${sleeveSweep}
    at=socket;
    n=normalRig;
    pattern=vec4(.0625+.56*paint.x,t/3.,-3.,t*.21);
   }
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
 }`
const fs=`
 varying vec3 cloth;
 varying vec3 n;
 varying vec3 viewDir;
 varying vec4 pattern;
 uniform vec3 light;
 uniform sampler2D crest;
 uniform sampler2D weave;
 uniform vec3 grade;
 void main(){
  #ifdef CAST
   gl_FragColor=vec4(.02,.042,.104,.36);
  #else
   vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
   float d=dot(normal,light);
   vec3 c=cloth;
   if(pattern.z<-.6){
    vec2 uv=fract(pattern.xy*vec2(8.,3.));
    if(pattern.z< -2.5)uv=vec2(uv.x,pattern.w*2.21);
    float w=texture2D(weave,uv).r;
    c=(c+.022)*(.52+.511*max(w,.15));
    if(pattern.z> -1.5){
     float fold=pattern.w+.031*sin(uv.x*7.4)+.017*cos(uv.x*10.);
     c*=1.-.055*smoothstep(.91,.994,cos(fold*76.))*(1.-smoothstep(.09,.28,pattern.w));
     vec4 ink=texture2D(crest,pattern.xy);
     c=mix(c,ink.rgb,ink.a);
    }
   }
   float aa=min(.18,fwidth(d)*.33);
   float key=.38*smoothstep(-.71,.60,d)+.20*smoothstep(-.485-aa,-.231+aa,d)+.32*smoothstep(-.076-aa,.105+aa,d)+.1*smoothstep(.22,.82,d);
   float warm=smoothstep(.044,.26,c.r-c.b)*smoothstep(.33,.68,c.r);
   vec3 fill=mix(vec3(.627,.63,.761),vec3(.792,.634,.615),warm);
   vec3 color=c*mix(fill,grade,key);
   color+=vec3(.055,.047,.039)*max(0.,normal.y)+vec3(.051,.041,.04)*smoothstep(.69-aa,.93+aa,d);
   float rim=1.-abs(dot(normalize(viewDir),normal));
   color+=smoothstep(.5,.88,rim)*mix(vec3(.018,.039,.081),vec3(.235,.186,.132),smoothstep(.01,.64,d));
   color=mix(color,vec3(.066,.079,.134),.68*smoothstep(.755,.966,rim)*(pattern.z< -2.5?smoothstep(.038,.139,pattern.w):1.));
   gl_FragColor=vec4(color,1.);
  #endif
 }`
const faceVS=`
 attribute vec4 frame;
 attribute vec2 badge;
 varying vec2 badgeUV;
 varying vec2 uvFace;
 void main(){
  vec4 p=viewMatrix*vec4(position,1.);
  p.xy+=frame.xy;
  p.z+=.072;
  uvFace=frame.zw;
  badgeUV=badge;
  gl_Position=projectionMatrix*p;
 }`
const faceFS=`
 ${badgeInk}
 varying vec2 badgeUV;
 varying vec2 uvFace;
 uniform sampler2D atlas;
 uniform vec3 grade;
 void main(){
  vec4 col=texture2D(atlas,uvFace);
  if(col.a<.42)discard;
  gl_FragColor=vec4(capPrint(col.rgb*grade,badgeUV),1.);
 }`
function faceBatch(u){
 const geo=new T.BufferGeometry(),indices=[]
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(FACES*12),3).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('badge',new T.BufferAttribute(new Float32Array(FACES*8),2).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('frame',new T.BufferAttribute(new Float32Array(FACES*16),4).setUsage(T.DynamicDrawUsage))
 for(let i=0;i<FACES*4;i+=4)indices.push(i,i+1,i+2,i+2,i+3,i)
 geo.setIndex(indices)
 return new T.Mesh(geo,new T.ShaderMaterial({uniforms:{capBadge:{value:badgeMap()},atlas:{value:texture('sidelineCels')},grade:u.grade},vertexShader:faceVS,fragmentShader:faceFS,side:T.DoubleSide}))
}
function put(out,index,m){
 const a=m.elements,base=index*12
 for(let j=0;j<3;j++)for(let k=0;k<4;k++)out[base+4*j+k]=a[j+4*k]
}
const bone=new T.Matrix4(),temp=new T.Matrix4(),body=new T.Matrix4(),seat=new T.Matrix4()
const axis=V(),y=V(),x=V(),z=V(),pivot=V(),shoulder=V(),elbow=V(),wrist=V()
const facing=V(),eye=V(),head=V()
const wave=(t,at,duration)=>ease((t-at)/.42)*ease((at+duration-t)/.46)
function link(rows,id,a,b,span){
 y.subVectors(b,a)
 const size=y.length()/span
 y.normalize()
 x.set(0,0,1).cross(y)
 if(x.lengthSq()<.001)x.set(1,0,0)
 x.normalize();z.crossVectors(x,y);y.multiplyScalar(size)
 temp.makeBasis(x,y,z).setPosition(a)
 bone.multiplyMatrices(body,temp);put(rows,id,bone)
}
function hands(rows,id,s,target,actor){
 shoulder.set(s*.167*fit[actor].chest,.426,.004)
 axis.subVectors(target,shoulder)
 const dist=Math.max(.01,axis.length())
 axis.normalize()
 // Reach to the actual prop (or the other palm), keeping both limb
 // lengths constant through the two-link shoulder / elbow solve.
 const reach=clamp(dist,.075,.583)
 const along=(.306*.306-.282*.282+reach*reach)/(2*reach)
 if(actor===2&&target.x*s<0)pivot.set(s*1.1,-.7,.94)
 else pivot.set(s*.305,-1,-.39)
 pivot.addScaledVector(axis,-pivot.dot(axis)).normalize()
 elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pivot,Math.sqrt(Math.max(0,.306*.306-along*along)))
 wrist.copy(shoulder).addScaledVector(axis,reach)
 link(rows,id,shoulder,elbow,.306);link(rows,id+1,elbow,wrist,.282)
}
function heads(geometry,index,d,alt,k,cam,turn,roll,happy,scale){
 head.set(0,.66,.019).applyMatrix4(body)
 facing.set(sin(turn),0,cos(turn))
 eye.copy(cam.position).sub(head);eye.y=0;eye.normalize()
 const view=clamp(facing.dot(eye),-1,1)
 const side=facing.transformDirection(cam.matrixWorldInverse).x
 let j=Math.round(acos(view)/(PI*.25))
 if(happy&&j===0)j=5
 const ratio=kits[d.custom+'Kit'][j][4]
 const h=scale*(d.k.height>1.05?.241:.251)*(k.cap?1.045:1),w=h*ratio
 const i=(alt?6:0)+j
 const {position,frame,badge}=geometry.attributes
 const [cx,cy,bw,bh]=badgeBox(d.i,j,true)
 for(let u=0;u<4;u++){
  const a=u===0||u===3?0:1,b=u<2?0:1
  const dx=(a-.5)*w,dy=(b-.5)*h,flip=(side<0&&j!==0&&j!==4&&j!==5)!==(d.i===6&&j===1)
  position.setXYZ(index*4+u,head.x,head.y,head.z)
  badge.setXY(index*4+u,bw?(a-(flip?1-cx:cx))/bw+.5:-1,bh?(b-cy)/bh+.5:-1)
  frame.setXYZW(index*4+u,cos(roll)*dx-sin(roll)*dy,sin(roll)*dx+cos(roll)*dy,
   (4+85*i+(flip?1-a:a)*78)/1024,1-(3+d.i*stride+(1-b)*(stride-7))/1024)
 }
}

const palm=V(),drink=V()
const bodySize=V()
function poseFriend(rows,geometry,index,d,k,alt,pose,cam,t,reduced,places){
 const id=d.i,start=id*N,{x:sx,z:sz,group:pair,next}=places[index]
 const chair=!stand(id),pref=pocket(id)
 const hand=id%2?1:-1
 const scale=avatarScale(d)
 const side=sx<0?1:-1
 const settled=pose.phase==='break'&&!reduced
 const clap=settled?wave(pose.timer,.08+.064*(id%4),1.84):0
 const gaze=clamp(atan2(side*pose.ball.x-side*sx,pose.ball.z-sz)-PI/2,-1.33,1.33)
 const cycle=(t+index*7.24+id*2.53)%16
 const clock=(t+pair*3.29)%14.4
 const chat=reduced?0:wave(clock,3.5,4.8)*(1-clap)
 const towards=clamp(-atan2(places[next].z-sz,places[next].x-sx),-1.08,1.08)
 const acting=reduced?0:wave(cycle,1,pref==='chips'?1.27:2.16)*(1-clap)
 const food=acting*(pref==='chips'?1:0),bottle=acting*(pref==='water'?1:0)
 const idle=sin(t*2.04+id*1.14)
 const yaw=side*(PI/2-.14*Math.sign(-sz)+.183*sin(id*3.92))
 const twist=side*(.235*gaze+chat*towards*.32+.026*idle+.084*sin(id*5.31))
 // Finish a bite or a sip facing the hand. The eyes return to the rally as
 // the wrist lowers. A hand cannot reach the mouth through a turned cheek.
 const angle=lerp(side*(PI/2+lerp(gaze*.78,towards,chat)),yaw+twist,food+bottle)
 const lean=chair?.165+.103*sin(id*5.38+.6)+.033*idle-.141*bottle-.105*clap+.057*chat:.021+.022*idle-.086*bottle
 const lift=chair?.475:.942
 seat.makeRotationY(yaw).scale(bodySize.setScalar(scale)).setPosition(sx,0,sz)
 put(rows,start,seat)
 temp.makeRotationX(lean);bone.makeRotationY(twist)
 temp.premultiply(bone).setPosition(0,lift+.003*idle,0)
 body.multiplyMatrices(seat,temp)
 put(rows,start+1,body)
 const speed=clap*(.5+.5*cos(pose.timer*19+id*.76))
 const bar=chair?.10+.032*sin(id*3.33+.2)+lean*.244:-.08
 const up=reduced?0:wave(cycle,.46,2.77)*(1-clap)
 const tip=clamp((cycle-.72)*3.6)*clamp((3.56-cycle)*2.9)
 const chip=reduced?0:wave(cycle,.48,.96)*tip*(1-clap)
 const open=chat*(.5+.5*sin(5.5*t+index))
 const neck=.026*idle+.04*open-.046*bottle+.02*food
 heads(geometry,index,d,alt,k,cam,angle,neck,clap>.2||open>.43||food>.74,scale)
 for(const s of [-1,1]){
  const inner=s===hand,provision=inner&&pref
  const appl=pref?0:clap
  const shrug=!pref?chat*(.38+.25*idle):0
  palm.set(s*((chair?.136+.037*sin(id*3.29):.175)+.013*idle),bar+.011*idle,chair?.311-.026*cos(id):.061)
  if(!chair&&id===10)palm.set(s*.157,.106,.062)
  if(!chair&&id===2)palm.set(s*(-.122),.24+.05*s,.216+.021*s)
  if(appl>0){
   palm.x=s*lerp(abs(palm.x),.031+.104*(1-speed),appl)
   palm.y=lerp(palm.y,.346+.053*speed,appl)
   palm.z=lerp(palm.z,.381-.043*speed,appl)
  }else if(provision){
   if(pref==='chips')palm.set(s*.092,bar+.055+.052*up,.281)
   else palm.set(s*lerp(.111,.052,bottle),lerp(bar+.076,.555,bottle),lerp(.289,.202,bottle))
  }else if(pref==='chips'){
   palm.x=lerp(s*.146,hand*.027,chip)
   palm.y=lerp(palm.y,bar+.239,chip)
   palm.z=lerp(palm.z,.339,chip)
   palm.lerp(pivot.set(s*.013,.554,.157),food)
  }else if(shrug){
   palm.x+=s*shrug*.076;palm.y+=shrug*.198;palm.z+=shrug*.045
  }
  hands(rows,start+(s===-1?2:4),s,palm,id)
  if(provision){
   drink.copy(wrist)
   drink.x-=s*(pref==='water'?.032:.056);drink.z+=pref==='chips'?.043:.026
   temp.makeRotationX(-1.38*bottle+.06*idle).setPosition(drink)
   bone.multiplyMatrices(body,temp)
   put(rows,start+6,bone)
  }
 }
}
export function courtside(match,stage){
 const root=new T.Group(),alt=!!match.opts.alt
 const gear=roster.map(d=>outfit(d,alt))
 const rows=new Float32Array(N*players*12),geometry=clothes(alt)
 const [sx,sz]=stage.shadow
 const u={weave:{value:texture('weave')},crest:{value:prints(alt)},rows:{value:rows},grade:{value:new T.Color(stage.sun).convertLinearToSRGB().lerp(new T.Color(0xffffff),.53)},light:{value:V(-sx,1,-sz).normalize()},shade:{value:new T.Vector2(sx,sz)}}
 const main=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,side:T.DoubleSide}))
 const small=clothes(alt,true)
 const shadow=new T.Mesh(small,new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,defines:{CAST:1},uniforms:u,transparent:true,
  depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilFunc:T.NotEqualStencilFunc,stencilRef:1,stencilZPass:T.ReplaceStencilOp}))
 shadow.renderOrder=-5
 const faces=faceBatch(u)
 for(let obj of [main,shadow,faces]){obj.frustumCulled=false;root.add(obj)}
 root.name='Friends on the sideline'
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(V(),1.31)
 let signature=-1,seats=[],places=[],near=0
 return {root,get seats(){return seats},spot(id){
  const place=places[seats.indexOf(id)]
  if(!place)return null
  const scale=avatarScale(roster[id])
  return {...place,y:(stand(id)?1.447:.954)*scale,tall:stand(id)}
 },tick(pose,cam,time,reduced){
  // A reserve who comes in swaps with the outgoing player. Stay independent
  // of current live slots when scrubbing back into a previous point.
  const key=pose.actors.reduce((n,p)=>n*13+p.d.i+1,0)
  if(key!==signature){
   signature=key;seats=seatOrder(match,pose.actors);places=gather(seats)
   for(let j=7;j<rows.length;j+=12)rows[j]=-200
  }
  let bits=0,shade=0
  matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  frustum.setFromProjectionMatrix(matrix)
  for(let j=0;j<seats.length;j++){
   const id=seats[j],{x,z}=places[j]
   bounds.center.set(x,.84,z)
   const present=frustum.intersectsSphere(bounds)
   bounds.center.set(x+.813*sx,.009,z+.813*sz)
   const casts=frustum.intersectsSphere(bounds)
   if(present){
    bits|=1<<id
    const cutoff=cam.projectionMatrix.elements[5]*(near&(1<<id)?6.25:5.75)
    if(cam.position.distanceToSquared(bounds.center)<cutoff*cutoff)near|=1<<id
    else near&=~(1<<id)
   }else near&=~(1<<id)
   if(casts)shade|=1<<id
   if(!present&&!casts){
    for(let k=0;k<4;k++)faces.geometry.attributes.position.setXYZ(j*4+k,0,-200,0)
    continue
   }
   poseFriend(rows,faces.geometry,j,roster[id],gear[id],alt,pose,cam,reduced?0:time,reduced,places)
  }
  faces.geometry.setDrawRange(0,seats.length*6)
  geometry.userData.visible(bits,near);small.userData.visible(shade)
  shadow.visible=!!shade;main.visible=!!bits
  faces.visible=!!bits&&!!faces.material.uniforms.atlas.value.image
  for(const attr of Object.values(faces.geometry.attributes))attr.needsUpdate=true
 }}
}
