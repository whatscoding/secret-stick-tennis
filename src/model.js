import {limb} from './anatomy.js'
import drapeMap from './cut-pattern.js'
import * as T from 'three'
import {sew,shorts} from './sewing.js'
import {buildRacket} from './gear.js'
import {clamp,lerp} from './physics.js'
import {tennisShoe,fit} from './wardrobe.js'
const V=(...x)=>new T.Vector3(...x)
const PI=Math.PI, TAU=PI*2, {cos,sin}=Math
const ink=0x121a32, hair=0x191d32, white=0xfffbef, dim=0x7281a2
const rgb=hex=>[(hex>>16)/255,((hex>>8)&255)/255,(hex&255)/255]
function tone(hex,t){return rgb(hex).map(c=>clamp(c*t))}
export const B={hips:0,torso:1,head:2,thigh:3,shin:5,foot:7,bicep:9,forearm:11,palm:13,stick:15,open:16,elbow:17,knee:19}
export const JOINTS=21
// A single GPU-skinned mesh contains the player's clothing, skin, shoes, hands
// and racket. The two sides have independent shoulder, elbow and knee transforms.
export class Model{
 constructor(){
  this.pos=[];this.col=[];this.links=[];this.uv=[];this.index=[];this.bone=0;this.face=false;this.edged=true;this.fabric=false
 }
 surface(rows,n,fn,closed=true){
  const offset=this.links.length,l=closed?n:n+1
  for(let r=0;r<rows;r++)for(let i=0;i<l;i++){
   const [x,y,z,c]=fn(r,i/n)
   this.pos.push(x,y,z)
   const vertexColor=typeof c==='number'?rgb(c):c
   this.col.push(...vertexColor)
   this.links.push(this.bone)
   this.uv.push(x/.255+.5,y/.303,this.articular?-4:this.face&&z<-.027?1:this.fabric===3?-3:this.fabric===2?-2:this.fabric?-1:0,Number(this.edged))
   if(r&&i<n){
    const a=offset+(r-1)*l+i,b=offset+(r-1)*l+(i+1)%l
    this.index.push(a,a+l,b,b,a+l,b+l)
   }
  }
 }
 form(rows,c,n=16,edit=null){
  this.surface(rows.length,n,(i,u)=>{
   const [y,a,b=a,x=0,z=0,tint=1]=rows[i],rad=TAU*u
   const coords=[x+a*sin(rad),y,z-b*cos(rad),tint===1?c:tone(c,tint)]
   return edit?edit(coords,rad,i)||coords:coords
  })
 }
 // The same rig drives the uniform, detailed skin, hands and shoes.
 limb(j,arm,c,size,clothed,sock){limb.call(this,j,arm,c,size,clothed,sock)}
 oval(x,y,z,rx,ry,rz,c,n=12,k=7){
  const rows=[]
  for(let i=0;i<=k;i++){const a=Math.PI*(i/k-.5);rows.push([y+sin(a)*ry,rx*cos(a),rz*cos(a),x,z])}
  this.form(rows,c,n)
 }
 tube(path,size,c,n=6){
  const pts=path.map(q=>V(...q))
  let axis=V(.04,.03,1)
  const tangents=pts.map((p,i)=>{
   const t=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
   if(Math.abs(t.dot(axis))>.97)axis=V(0,1,.05).normalize()
   const u=axis.clone().addScaledVector(t,-t.dot(axis)).normalize()
   axis=u
   return [u,u.clone().cross(t)]
  })
  this.surface(pts.length,n,(i,j)=>{
   const a=j*TAU,s=typeof size==='number'?size:size[i],d=pts[i].clone().addScaledVector(tangents[i][0],cos(a)*s).addScaledVector(tangents[i][1],sin(a)*s)
   return [d.x,d.y,d.z,typeof c==='function'?c(i,j):c]
  })
 }
 finish(){
  const geo=new T.BufferGeometry()
  for(const [name,array,width] of [['position',this.pos,3],['tint',this.col,3],['skinLink',this.links,1],['paint',this.uv,4]])geo.setAttribute(name,new T.Float32BufferAttribute(array,width))
  geo.setIndex(this.index)
  geo.computeVertexNormals()
  return geo
 }
}
function faceMap(d,k){
 const a=document.createElement('canvas');a.width=a.height=512
 const c=a.getContext('2d')
 c.lineCap='round';c.lineJoin='round'
 const line=(s,color='#291c31',w=6,fill=false)=>{
  const p=new Path2D(s)
  c.lineWidth=w;c.strokeStyle=c.fillStyle=color
  if(fill)c.fill(p);else c.stroke(p)
 }
 const disc=(x,y,rx,ry,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill()}
 const smile=d.i===0||d.i===1||d.i===4||d.i===5
 for(const side of [-1,1]){
  c.save()
  if(side>0){c.translate(512,0);c.scale(-1,1)}
  // Tapered lid, catchlight and floating brow.
  line('M81 236 Q136 219 217 249 Q175 288 116 270Z','#fff6ee',0,true)
  disc(157,250,25,24,'#1b1830');disc(156,257,17,13,'#754432');disc(158,249,12,18,'#100f21')
  disc(147,240,7.1,6.8,'#ffffff');disc(165,259,3,3,'#ffd574')
  line('M70 225 L105 231 Q151 211 220 248 Q165 233 111 243 Z','#1a1428',0,true)
  line('M112 269 Q146 283 183 270','#76382e',3)
  line('M76 202 Q126 162 218 228 L207 209 Q121 151 76 202Z','#231b2b',0,true)
  line('M79 300 l19 -14 M92 309 l19 -15 M107 313 l17 -14 M149 206 Q173 211 184 218','#b5533e99',2.7)
  if(k.glasses){
   const glass='M51 222 Q120 199 218 227 L221 240 Q215 299 150 302 Q65 304 60 261Z'
   if(k.glasses===2){
    const grad=c.createLinearGradient(118,210,127,310);grad.addColorStop(0,'#09233e');grad.addColorStop(.5,'#0790a0');grad.addColorStop(.56,'#61e3dc');grad.addColorStop(.6,'#037b86');grad.addColorStop(1,'#041b29')
    c.fillStyle=grad;c.fill(new Path2D(glass))
    line('M152 223 l-28 63 18 -2 32 -59','#bbffef99',0,true)
   }
   line(glass,'#13152a',k.glasses===2?16:10)
   line('M218 232 Q235 225 259 235 M51 229 L9 213','#121426',13)
  }
  c.restore()
 }
 line('M249 282 l-11 36 15 6','#914132',5)
 line('M261 316 l14 -2','#f9c396',4)
 if(k.beard===2){
  line('M30 262 Q101 422 251 399 Q419 409 481 262 L495 524 L25 520Z','#222032',0,true)
  line('M142 372 Q213 315 257 340 Q316 327 372 371 Q303 349 256 358 Q207 351 142 372','#211e2b',0,true)
 }
 if(smile){
  line('M174 364 Q251 388 330 351 Q259 419 174 364','#4f2632',0,true)
  line('M193 372 Q265 385 314 362 Q257 391 193 372','#fff4e7',0,true)
 }else line('M201 370 Q239 364 313 368','#512431',5)
 line('M245 392 L264 391','#aa5640',4)
 if(k.beard){
  for(let j=0;j<(k.beard===1?55:135);j++){
   const f=k.beard===1?151+((j*89)%217):90+((j*89)%337),x=(f-256)/160,y=428-x*x*52+sin(j*232)*17
   line('M'+f+' '+y+' l'+(-x*5)+' 13','#181729ac',3.2)
  }
 }
 const tex=new T.CanvasTexture(a)
 return tex
}
function makeHead(m,d,k){
 m.bone=B.head
 m.face=true
 m.form([[.003,.008,.01,0,-.043],[.009,.043,.054,0,-.051],[.037,.083,.091,0,-.016],[.086,.118,.112,0,-.005],[.128,.125,.122,0,0],[.184,.127,.123],[.224,.12,.119],[.272,.088,.09],[.294,.041,.04],[.301,.003]],k.skin,32)
 m.face=false
 m.oval(0,.122,-.117,.014,.017,.012,k.skin)
 if(k.beard){
  const beard=k.beard===2
  m.form([[-.012,.024,.031,0,-.049],[.004,.062,.061,0,-.043],[.022,.087,.094,0,-.015],[.044,.102,.1,0,-.007],[beard?.087:.056,.12,.113,0,-.001]],beard?hair:0x453137,20,(v,r,i)=>{
   if(i===4)v[1]-=(.028*Math.pow(Math.max(0,cos(r)),3))
   if(!beard){v[2]*=.87;v[0]*=.89}
  })
 }
 for(const j of [-1,1]){
  m.oval(.124*j,.115,.005,.021,.042,.018,k.skin)
  m.oval(.133*j,.115,-.006,.012,.022,.011,0xce795c)
  if(k.glasses)m.tube([[.109*j,.158,-.07],[.128*j,.144,.01],[.129*j,.136,.04]],.005,0x212036)
 }
 // Hair grows lower over the nape than over the forehead.
 m.form([[.159,.124,.124],[.178,.138,.141],[.236,.135,.141],[.29,.095,.112],[.314,.045,.055],[.32,.002]],hair,26,(v,r,i)=>{
  if(i<3)v[1]+=(cos(r)*.072-.018+sin(r*11)*.009)*[1,.97,.48][i]
 })
 const short=[0,1,4,6].includes(d.i)
 for(let i=0;i<22;i++){
  const rad=i*TAU/22,x=sin(rad),z=-cos(rad)
  let y=.145-.065*z+.018*sin(i*13)
  if(z<-.3&&short)y+=.026
  if(z>=0&&k.cap)y+=.056
  if(z>=0&&!k.cap)y+=.032
  if(z<-.49&&!short&&i%2===1)y-=.012
  if(d.i===3)y-=.025
  m.tube([[.10*x,.232,.103*z],[.121*x,.19-z*.014,.117*z],[.123*x+.012*z,y-.007,.126*z],[.123*x+.029*z,y-.033-.016*sin(i*22),.13*z+.013]], [.025,.026,.011,.0001],i%4===0?0x272b44:hair,6)
 }
 if(k.cap){
  m.form([[.197,.137,.147,0,0,.74],[.207,.145,.155],[.24,.142,.153],[.276,.124,.143],[.308,.091,.11],[.327,.04,.053],[.33,.001,.001]],k.cap,28,(v,t,i)=>{if(i<3)v[1]+=.019*cos(t)})
  m.oval(0,.329,0,.014,.01,.015,k.cap)
  // Visor surface curved over the brow, with contrasting underside.
  const flip=1
  const brim=(t,u)=>{
   const x=(u*2-1),z=-.09+.037*x*x-t*(.161-.089*Math.pow(x,4))
   return [x*(.128+.009*t),.228-.016*t-.04*x*x,z*flip]
  }
  m.surface(6,22,(i,u)=>[...brim(i/5,u),k.cap],false)
  m.surface(6,22,(i,u)=>{const v=brim(i/5,1-u);v[1]-=.006;return [...v,tone(k.cap,.56)]},false)
  const rim=Array.from({length:21},(_,i)=>brim(1,i/20))
  m.tube(rim,.004,k.cap)
  for(let j of [-1,1])m.tube([[j*.093,.219,-.11],[j*.092,.259,-.107],[j*.073,.292,-.094],[j*.02,.328,-.035]],.0016,tone(k.cap,.84))
  m.oval(0,.25,-.151,.016,.01,.004,k.cap===0xffffff?0x263050:white)
  m.tube([[-.049,.20,.14],[0,.201,.15],[.049,.20,.14]],.01,ink)
  m.tube([[-.06,.187,.139],[0,.188,.147],[.06,.187,.139]],.007,k.cap)
 }else{
  // Hand-directed tufts, each tapered along a curved spine.
  const style=[6,8,10].includes(d.i)?2:0
  for(let i=0;i<28;i++){
   const rad=i*2.4,rad2=.11*Math.sqrt((i+.2)/28)
   const x=sin(rad)*rad2,z=cos(rad)*rad2
   const h=.342-(rad2*.53)+.014*cos(i*16)
   m.tube([[x*.81,.211,z*.83],[x,.258,z],[x*1.13-.012,h-.022,z*1.13+.004],[x*1.21-.026,h+.001,z*1.26+.014],[x*1.24-(style===1?.022:.056),h+(style===1?.054:.016),z*1.38+.049]], [.037,.041,.034,.022,.00001],i%5===0?0x323550:hair,7)
  }
 }
}
export function racketGeometry(id){
 const m=new Model()
 buildRacket(m,id,true)
 const geo=m.finish()
 geo.setAttribute('color',geo.getAttribute('tint'))
 return geo
}
// Match and sideline kits share a cut, including the collar, drape,
// athlete measurements and fabric highlights. Only sampling density varies.
export function jersey(m,d,k,alt,sides=40,adjust=null){
 const f=fit[d.i]
 m.fabric=true
 // Draw an athletic, sloped shoulder from the clavicle into the sleeve.
 // The hem has room for movement, while the middle follows the rib cage.
 const body=[
  [-.038,.220,.142],[-.035,.229,.148],[-.028,.228,.148],[-.014,.223,.147],[.009,.216,.142],
  [.034,.202,.135],[.065,.192,.127],[.101,.18,.122],[.147,.175,.119],[.195,.176,.12],
  [.249,.188,.128],[.303,.201,.132],[.345,.211,.139],[.384,.219,.141],[.41,.224,.134],
  [.434,.223,.126],[.457,.211,.115],[.479,.188,.107],[.497,.152,.099],[.513,.118,.088],
  [.521,.102,.084],[.525,.094,.081],[.531,.081,.076],[.531,.075,.074],[.514,.070,.068]
 ]
 const shirt=m.links.length,seam=m.index.length
 m.form(body,k.shirt,sides,(v,r,i)=>{
  const shoulder=clamp((i-9)*.16),hem=1-clamp((i-2)*.14)
  const seam=sin(r*2+d.i*1.6)*.006+sin(r*3+i*.52)*.0035
  // The scan contributes only the garment, sampled onto the moving
  // rings. Keep the opening and waist anchors exactly on the rig.
  const station=clamp((v[1]+.028)/.47)*40,index=Math.min(39,Math.floor(station))
  const col=Math.round(r/TAU*40)%40
  const pleat=lerp(drapeMap[index][col],drapeMap[index+1][col],station-index)
  const drape=(sin(r*9+v[1]*8.4)*.0022+cos(r*7-v[1]*9.6)*.0021)*hem+pleat*.000067
  const width=lerp(f.waist,f.chest,shoulder)
  const core=Math.exp(-(((v[1]-.16)/.138)**2))
  v[0]*=width*(.948-.037*core+.066*shoulder-.101*hem)
  v[2]*=.993-.044*core-.108*hem
  v[0]+=drape*sin(r)*1.24
  v[1]+=seam*(1-shoulder*.62)-.005*hem*cos(r*2.)+.004*hem*sin(r+.81*d.i)
  v[1]-=.012*clamp((i-9)/6)*clamp((20-i)/4)*Math.abs(sin(r))**2
  v[2]=v[2]*(1+(width-1)*.59)-drape*cos(r)*1.24
  v[2]-=.009*Math.exp(-(((v[1]-.35)/.073)**2))*Math.max(0,cos(r))**3
  v[2]+=.008*Math.exp(-(((v[1]-.281)/.13)**2))*clamp(-cos(r))**3
  if(i>15){
   const neck=clamp((i-15)/5),throat=clamp(cos(r))
   v[1]-=.041*throat**2*neck+.008*clamp(-cos(r))*neck
   v[2]-=.008*neck
   if(i>=20)v[3]=tone(alt?k.shirt:f.collar,[.61,.944,1.09,.72,.50][i-20])
  }
  if(i===0||i===3||i===7)v[3]=tone(k.shirt,i===0?.74:i===3?.93:.97)
  if(i===1||i===5||i===13)v[3]=tone(k.shirt,1.055)
  if(adjust)adjust(v,r,i)
 })
 m.fabric=false
 return [shirt,seam]
}
function makeKit(m,d,k,alt){
 const f=fit[d.i]
 shorts(m,f,k.shorts,B.thigh)
 m.bone=B.torso
 const [shirt,seam]=jersey(m,d,k,alt)
 if(k.sleeve!==4)sew(m,shirt,seam,f,k.shirt,B.bicep)
 m.fabric=false
 // A visible neck, separate collar and two bands of cast shadow under
 // the jaw. The base is wide enough to stay inside the shirt in a turn.
 m.form([[.458,.093,.081],[.49,.076,.065,0,-.005],[.512,.072,.067,0,-.009],
  [.53,.065,.064,0,-.012],[.544,.061,.057,0,-.016],[.557,.057,.054,0,-.022],
  [.579,.054,.051,0,-.027],[.595,.053,.049,0,-.031],[.611,.047,.046,0,-.033],[.63,.024,.028,0,-.034]],k.skin,40,
  (v,r,i)=>{
   const throat=clamp(cos(r))
   v[1]+=.009*throat**4*clamp((i-2)/3)
   const tendon=clamp(1-Math.abs(Math.abs(sin(r))-.48-(v[1]-.56)*2.8)*7)
   v[2]-=.0026*tendon*throat
   const under=1-.181*clamp((i-3)/4)
   v[3]=tone(k.skin,under-.104*tendon*throat)
  })
 m.edged=false
 if(alt&&(d.i===2||d.i===6)){
  for(let s of [-1,1])m.oval(s*.03,.432,-.129,.034,.025,.011,d.i===6?0x088c88:0x132131)
  m.tube([[0,.493,-.098],[0,.436,-.139]],.005,ink)
 }
 m.edged=true
 for(let j=0;j<2;j++){
  const sign=j?1:-1
  m.bone=B.thigh+j
  m.limb(j,false,k.skin,f.leg,false,{top:f.sock,color:k.sock,short:f.short})
  m.edged=1
  m.bone=B.shin+j
  if(k.brace){
   m.form([[-.463,.056,.059],[-.42,.056,.059],[-.385,.054,.057],[-.357,.057,.056],[-.338,.06,.061,0,.004]],0x12192d)
   for(const side of [-1,1]){
    m.tube([[.038*side,-.437,-.045],[-.016*side,-.39,-.056],[-.047*side,-.357,-.035]],.006,0x38445b)
   }
  }
  m.bone=B.foot+j
  tennisShoe(m,sign,d,k)
  const sleeve=k.sleeve===1?k.shirt:k.sleeve===2||k.sleeve===3&&j===0?0xf2f4ff:k.skin
  m.bone=B.bicep+j
  m.limb(j,true,sleeve,f.arm,sleeve!==k.skin)
  if(k.sleeve===4)m.oval(0,-.016,0,.089,.10,.094,k.skin)
  m.bone=B.forearm+j
  if((d.i===0||d.i===3)&&j===1){
   m.form([[-.255,.028],[-.255,.037],[-.251,.04],[-.246,.04],[-.244,.039],[-.235,.041],[-.178,.045],[-.174,.044],[-.17,.045],[-.165,.043],[-.165,.036]],0xf9faff,28,(v,r,i)=>{
    v[3]=tone(0xf9faff,(i===0||i===10||i===4||i===7?.72:i===1||i===9?.87:1)+.035*cos(14*r))
   })
   m.tube([[.038,-.224,.014],[.041,-.208,.003],[.038,-.206,-.016]],.0034,ink,5)
  }
  if(j===0&&[5,6].includes(d.i)){
   const strap=d.i===5?ink:white
   m.form([[-.237,.025],[-.237,.034],[-.234,.036],[-.2,.04],[-.197,.039],[-.197,.029]],strap,32,(v,r,i)=>{
    v[3]=tone(strap,[.48,.74,1,1,.71,.57][i])
   })
   m.oval(-.038,-.216,0,.013,.029,.029,ink,28,12)
   m.oval(-.047,-.216,0,.006,.026,.026,0x738698,28,10)
   m.oval(-.05,-.216,0,.005,.0225,.0225,0x10233e,28,10)
   m.tube([[-.055,-.225,-.007],[-.056,-.216,0],[-.055,-.204,-.008]],.00125,0xcffaff,6)
  }
  makeGrip(m,j,k.skin)
 }
 makeOpenPalm(m,k)
}
// Right-handed local frame. The model matrix mirrors the complete grip
// for Vien, including the thumb and index of the supporting hand.
function makeGrip(m,j,c){
 m.bone=B.palm+j
 const sign=j?1:-1
 // Eastern bind pose. The palm pads touch the flat on +Z. Leave the
 // middle of the hand hollow for the physical grip. Separate the trigger
 // finger, and taper its arc as it hooks around the far side of the grip.
 m.edged=.35
 m.form([[-.042,.009,.007,-.005*sign,.028],[-.038,.024,.011,-.005*sign,.027],
  [-.03,.029,.013,-.005*sign,.03],[-.015,.03,.014,-.004*sign,.03],
  [.002,.03,.0135,-.003*sign,.029],[.018,.027,.012,-.003*sign,.028],
  [.026,.022,.009,-.002*sign,.027],[.031,.009,.005,-.002*sign,.025]],c,18,(v,r,i)=>{
   v[2]-=sin(r)**2*.009
   if(i===1)v[3]=tone(c,.94)
 })
 // Separate the pads, keeping the inner curve close to the 34 mm
 // grip flats. The index sits higher and extends past the other three.
 for(let n=0;n<4;n++){
  const level=[-.0265,-.0107,.0057,.022][n]
  const thickness=[.86,.985,1,.91][n]
  const spread=n===3?.0077:n===0?-.0013:0
  const pts=[[-.012,0,.028],[0,.0004,.028],[.014,-.0006,.024],[.023,-.0015,.016],[.0276,-.0018,-.002],
   [.023,-.0016,-.016],[.013,.001,-.024],[-.001,.001,-.025],[-.013,.0006,-.022],[-.02,0,-.015],[-.021,0,-.011]]
  const path=pts.map(([x,y,z],i)=>[sign*x,level+y+spread*clamp((i-1)/5),z])
  m.edged=.25
  const radii=[.0094,.0108,.0103,.0096,.0091,.0089,.0083,.0079,.0074,.0061,.002]
  m.tube(path,radii.map(v=>v*thickness),(i,k)=>tone(c,(i===2?1.072:i===5?.954:1)-.047*clamp(sin(k*TAU))),11)
  m.edged=.05
  m.oval(.003*sign,level,.035,.0074,.0063*thickness,.0039,tone(c,1.064),10,5)
  const fold=path[5]
  m.tube([[fold[0]+.006*sign,fold[1]-.004,-.021],[fold[0]+.0074*sign,fold[1],-.021],[fold[0]+.005*sign,fold[1]+.004,-.023]],[.0001,.00047,.0001],tone(c,.756),5)
 }
 m.edged=.36
 m.tube([[-.009,-.018,.023],[-.022,-.007,.021],[-.028,.005,.012],[-.028,.016,-.001],
  [-.024,.022,-.017],[-.019,.019,-.029],[-.01,.014,-.034],[-.004,.012,-.034],[.002,.011,-.033]].map(([x,y,z])=>[x*sign,y,z]),
  [.016,.015,.013,.0118,.0103,.0099,.0091,.0077,.0018],(i)=>tone(c,i===4?1.06:1),12)
 m.edged=.04
 m.oval(-.009*sign,.014,-.042,.0061,.0046,.0017,tone(c,1.13),10,5)
 m.edged=1
}
function makeOpenPalm(m,k){
 m.bone=B.open
 m.edged=.38
 const color=k.skin
 m.form([[-.044,.013,.013],[-.037,.026,.019],[-.012,.032,.018],[.016,.036,.015],[.032,.035,.013],[.038,.027,.009],[.04,.008,.004]],color,16)
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.0171
  const high=[.081,.099,.108,.101][i]
  const bend=[.018,.013,.007,.0035][i]
  const splay=[1.31,1.26,1.04,1.25][i]
  const tip=x*splay,mid=lerp(x,tip,.46)
  const thickness=[.832,.955,1,.955][i]
  const points=[[x,.027,0],[lerp(x,mid,.36),.04,-.001],[mid,.052,0],
    [lerp(mid,tip,.63),high-.022,bend*.31],[tip,high-.011,bend*.65],
    [tip,high-.004,bend*.91],[tip,high,bend],[tip,high+.001,bend+.0006]]
  m.tube(points,[.0098,.009,.0081,.0083,.0071,.0067,.0047,.0006].map(r=>r*thickness),
   (j,t)=>tone(color,j===3?1.033:j===5?.993:1),10)
 }
 m.tube([[.017,-.021,.003],[.031,.002,.007],[.042,.017,.013],[.052,.028,.021],[.057,.039,.027],[.056,.048,.034],[.055,.052,.036],[.054,.053,.036]],
  [.018,.015,.0113,.0101,.0096,.0077,.0046,.0006],color,10)
 m.edged=1
}
export function createModel(d,alt=false){
 const k=alt?{...d.kit,...d.alt}:d.kit
 const m=new Model()
 makeHead(m,d,k)
 makeKit(m,d,k,alt)
 m.bone=B.stick
 const corner=m.pos.length,triangle=m.index.length
 buildRacket(m,d.i)
 // A left-handed player mirrors the skeleton, never the equipment. The
 // decal matrix receives the same correction when the player is posed.
 if(d.hand<0){
  for(let i=corner;i<m.pos.length;i+=3)m.pos[i]=-m.pos[i]
  for(let i=triangle;i<m.index.length;i+=3){
   const j=m.index[i]
   m.index[i]=m.index[i+1];m.index[i+1]=j
  }
 }
 return {geometry:m.finish(),texture:faceMap(d,k)}
}
