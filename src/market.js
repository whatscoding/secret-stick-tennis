// A regulation roll-out court after closing time at Milpitas Square.
// Build each bank of cases in its own local frame (+Z points into the store).
// Colored faces, shelf stock and signs are batched by material within a bank.
// No scene traversals, Canvas draws or per-product draw calls in the rally loop.
import * as T from 'three'
import {scoreboard} from './physics.js'
import {ranchMark} from './market-brand.js'
const PI=Math.PI,TAU=PI*2
const steel=0x9fb2b8,rim=0xe7f2ee,ink=0x142733,black=0x091621,gold=0xffc461,claret=0x9f1526
// The padded tennis mat remains 18.68 x 36.74 m. A full cross aisle fits
// between every service counter and its edge, even at the live tanks.
const side=17,end=25.5,serviceBay=12.85,roofLift=1.8
const sheet=(x,y,w,h,p=2)=>[(x+p)/2048,1-(y+h-p)/2048,(x+w-p)/2048,1-(y+p)/2048]
const dept=i=>sheet(1024*(i%2),320+192*(i>>1),1024,192,4)
const ticket=i=>sheet(i%8*256,896+168*(i>>3),256,168)
const board=i=>sheet(512*i,1712,512,168)
const strip=(row,l=0,r=1)=>[l+(l>r?-.002:.002),1-(row+1)*.25+.007,r+(l>r?.002:-.002),1-row*.25-.007]
const color=new T.Color()
class Bank{
 constructor(scene,maps,name,x=0,z=0,rot=0){
  this.root=new T.Group();this.root.name=name;this.root.position.set(x,0,z);this.root.rotation.y=rot
  scene.add(this.root);this.layers=new Map();this.maps=maps
 }
 face(points,col=0xffffff,light=1,material='solid',uv){
  let b=this.layers.get(material)
  if(!b){b={p:[],c:[],uv:[],i:[]};this.layers.set(material,b)}
  const k=b.p.length/3
  color.set(col)
  for(let i=0;i<4;i++){
   b.p.push(...points[i])
   const v=typeof light==='number'?light:light[i]
   b.c.push(v*color.r,v*color.g,v*color.b)
  }
  b.i.push(k,k+1,k+2,k,k+2,k+3)
  if(uv){
   const [a,bottom,d,top]=uv
   b.uv.push(a,bottom,d,bottom,d,top,a,top)
  }
 }
 // Planar prints and slanted display beds use the same winding and atlas.
 panel(id,uv,x,y,z,w,h,d=0,light=1){
  const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2,u=z+d/2,v=z-d/2
  this.face([[l,b,u],[r,b,u],[r,t,v],[l,t,v]],0xffffff,light,id,uv)
 }
 box(col,x,y,z,w,h,d,light=1){
  const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2,f=z+d/2,a=z-d/2
  const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f],E=[l,b,a],F=[r,b,a],G=[r,t,a],H=[l,t,a]
  const lo=.74*light,hi=1.06*light
  this.face([A,B,C,D],col,[lo,lo,hi,hi])
  this.face([B,F,G,C],col,.59*light);this.face([E,A,D,H],col,.86*light)
  this.face([D,C,G,H],col,1.2*light);this.face([E,F,B,A],col,.43*light)
  this.face([F,E,H,G],col,.68*light)
 }
 rod(c,a,b,r,n=6){
  const start=new T.Vector3(...a),finish=new T.Vector3(...b),axis=finish.clone().sub(start).normalize()
  const u=new T.Vector3(0,Math.abs(axis.y)<.96?1:0,Math.abs(axis.y)<.96?0:1).cross(axis).normalize()
  const v=axis.clone().cross(u),point=(o,i)=>o.clone().addScaledVector(u,r*Math.cos(TAU*i/n)).addScaledVector(v,r*Math.sin(TAU*i/n)).toArray()
  for(let i=0;i<n;i++)this.face([point(start,i),point(start,i+1),point(finish,i+1),point(finish,i)],c,.77+.29*Math.cos(TAU*(i+.5)/n-.7))
 }
 sign(uv,x,y,z,w,h){this.panel('signs',uv,x,y,z,w,h)}
 footprint(x,z,w,d){
  // One feathered contact shadow per fixture, batched with its whole aisle.
  const l=x-w*.57,r=x+w*.57,f=z+d*.64,a=z-d*.64,y=.008
  this.face([[l,y,f],[r,y,f],[r,y,a],[l,y,a]],0xffffff,1,'shade',[0,0,1,1])
 }
 label(i,x,y,z,w=.32){
  this.box(ink,x,y,z-.015,w+.016,w*.666+.014,.026)
  this.sign(ticket(i),x,y,z,w,w*.666)
 }
 finish(){
  for(const [key,b] of this.layers){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
   if(b.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
   g.setIndex(b.i)
   const mesh=new T.Mesh(g,this.maps[key])
   mesh.name=this.root.name+' • '+key;this.root.add(mesh)
  }
  this.layers.clear()
  return this.root
 }
}
function tiledWall(b,width){
 // Cooler shadows under the cornice, warmer light on the tilework.
 b.box(0x8f817a,0,5.92,-.26,width+.45,12,.47)
 // Extra height is visible only when the virtual broadcast crane is raised.
 b.box(0x534947,0,18.62,-.293,width+1,14,.4)
 b.box(0xe1c9a9,0,4.46,.02,width,3.6,.081)
 b.box(0xcfc8b9,0,1.41,.04,width,2.89,.2)
 for(let x=-width/2;x<=width/2;x+=.55)b.box(0x998f84,x,1.46,.145,.011,2.92,.014)
 for(let i=1;i<=8;i++)b.box(0xb0a794,0,i*.36,.145,width,.012,.014)
 for(const [y,h,d,col] of [[.14,.28,.38,ink],[2.83,.24,.36,0x5a3434],[2.98,.071,.38,gold],[5.85,.07,.36,gold],[6.04,.27,.51,claret],[6.26,.13,.59,0x483433],[7.4,.21,.72,0x62413b]]){
  b.box(col,0,y,.12,width,h,d)
 }
 for(let i=-Math.floor(width/8);i<=Math.floor(width/8);i++){
  const x=i*4
  b.box(0x4e3d36,x,7.12,.22,1.61,.57,.35)
  for(let j=-2;j<=2;j++)b.box(0x292e31,x,7.12+.095*j,.413,1.49,.033,.062)
  b.box(0x876f60,x,8.9,.16,.24,3.14,.35)
  b.box(0x6e625f,x,17.22,.042,.21,13.65,.22)
  // Perforated clerestory and horizontal mullions under the roof frame.
  if(Math.abs(x)+2<=width/2){
   b.box(0x5c5350,x,8.933,.367,3.882,2.28,.154)
   for(let k=-1;k<=1;k++){
    const q=x+k*1.256
    b.box(0x9ba6ad,q,8.924,.451,1.184,2.119,.051)
    b.box(0xd2d3ce,q,8.924,.486,1.146,2.078,.037)
    b.box(0x756e68,q,8.586,.518,1.245,.062,.025)
   }
  }
 }
 for(let y=10.37;y<21;y+=2.45){
  b.box(0x312e30,0,y,.164,width,.148,.35)
  b.box(0x90765f,0,y+.103,.162,width,.083,.292)
 }
 // Cased overhead PA units sit just below the long return vents.
 for(const s of [-1,1]){
  const x=s*(width>40?7.12:side-1.18)
  b.box(0x302c2e,x,5.651,.546,.558,.787,.482)
  b.box(0x101d27,x,5.677,.789,.468,.668,.039)
  for(let i=0;i<=9;i++)b.box(0x555553,x,5.42+.056*i,.817,.389,.019,.028)
  b.box(0xffc146,x,5.373,.828,.119,.027,.018)
 }
}
function department(b,i,x,w=8.26){
 const y=4.36
 b.box(0x664538,x,y-.14,.18,w+.24,1.76,.3)
 b.box(0xefcb85,x,y,.33,w+.09,1.68,.36)
 b.sign(dept(i),x,y,.516,w,1.58)
 for(const s of [-1,1]){
  const a=x+s*(w/2+.47)
  b.box(0x873d2b,a,4.47,.14,.32,2.84,.22)
  b.box(gold,a,4.47,.27,.059,2.83,.046)
 }
}
// Fluted paper lanterns are surfaces of revolution with light baked into
// the individual ribs. Their cords hang outside the doubles run-off.
function lantern(b,x,y,z,sz=1){
 const bands=14,n=20
 const point=(i,j)=>{
  const theta=TAU*i/n,a=(j/bands-.5)*2.42
  const r=(.48*Math.cos(a)**.82+(j%2?.015:-.009))*sz
  return [x+r*Math.cos(theta),y+sz*.58*Math.sin(a),z+r*Math.sin(theta)]
 }
 for(let j=0;j<bands;j++)for(let i=0;i<n;i++){
  const light=(.86+.14*Math.cos(TAU*(i+.5)/n-1))*(j%2?.82:1)
  const c=[0x891328,0xcb1325,0xeb291d,0xff421e,0xff5a27,0xff6932,0xff7439]
  b.face([point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)],c[Math.min(j,bands-1-j)],light)
 }
 for(const a of [-1,1]){
  const v=y+a*.56*sz
  b.rod(0x772714,[x,v-.056*sz,z],[x,v+.056*sz,z],.221*sz,12)
  b.rod(gold,[x,v-.026*sz,z],[x,v+.026*sz,z],.226*sz,12)
 }
 b.rod(ink,[x,y+.58*sz,z],[x,8.82+roofLift,z],.013)
 b.rod(0xe4942b,[x,y-.88*sz,z],[x,y-.57*sz,z],.04*sz)
 for(let i=-2;i<=2;i++){
  b.rod(i%2?0xc62416:0xf38023,[x,y-.82*sz,z],[x+i*.032*sz,y-1.13*sz,z],.016*sz,4)
 }
}
function ceiling(b){
 const w=2*side+1
 b.box(0x988779,0,10.25,0,60,.25,86)
 for(let j=-end;j<=end;j+=.8)b.box(0xbeb2a0,0,9.98,j,w,.15,.07)
 for(let j=-24;j<=24;j+=4){
  b.box(0xd0c6ae,0,9.76,j,w,.34,.16)
  b.box(0x9d9789,0,8.78,j,w,.14,.14)
  for(let x=-16.5;x<16.5;x+=1.5)b.rod(0xb7ada1,[x,x%3?9.66:8.81,j],[x+1.5,x%3?8.81:9.66,j],.056,4)
  for(let i=-3;i<=3;i++){
   const x=i*5.5
   for(let s of [-1,1])b.box(0x524e48,x,8.59,j+s*1.15,.033,.75,.033)
   b.box(0x9f9d95,x,8.29,j,.62,.157,3.36)
   for(let s of [-1,1])b.box(0xfffffc,x+s*.148,8.187,j,.222,.067,3.24,2.48)
  }
 }
 for(let i of [-1,1]){
  b.box(0x692627,8.4*i,8.8,0,.14,.12,end*2)
  for(let x of [3.65,4.18,9.61,15.6])b.rod(x>4?0x904435:0x565555,[i*x,9.48,-end],[i*x,9.48,end],x===3.65?.21:.086,10)
 }
 b.finish()
}
// The refrigerated islands have a chilled slanted bed under a glass guard.
// The upper rails and the scale sit in front of the merchandise.
function counter(b,x,w,kind){
 const meat=kind==='meat',fruit=kind==='fruit',veg=kind==='green',bakery=kind==='buns'
 const produce=fruit||veg
 const col=meat?0x773132:produce?0x235444:bakery?0x9e4f28:0x376175
 const depth=produce?2.1:2.58
 b.footprint(x,depth-1.1,w,2.45)
 b.box(black,x,.117,depth-.59,w,.226,1.08)
 b.box(col,x,.46,depth-.61,w,.58,1.21)
 b.box(steel,x,.2,depth,w,.087,.085)
 b.box(produce?0x85613f:steel,x,.697,depth-.04,w,.12,.22)
 b.box(0x293c46,x,.372,depth,w,.13,.086)
 if(!produce)for(let j=0;j<4;j++)b.box(0x849495,x,.331+.026*j,depth+.046,w,.007,.009)
 const id=meat||kind==='ice'?'fresh':'stock'
 const row=meat?2:veg?1:fruit?2:bakery?3:0
 const reverse=!produce&&x>serviceBay*Math.sign(x)
 b.panel(id,strip(row,reverse?1:0,reverse?0:1),x,.84,depth-.643,w-.054,produce?.25:.245,1.07,[.71,.71,1.05,1.05])
 const items=meat?[8,9,10,11]:veg?[15,12,13,14]:fruit?[16,17,18,19]:bakery?[20,22,21]:[4,5,6]
 const centers=meat?[.12,.32,.506,.83]:veg?[.065,.216,.413,.705]:fruit?[.105,.313,.469,.671]:bakery?[.099,.319,.535]:[.439,.723,.889]
 for(let i=0;i<items.length;i++)b.label(items[i],x+w*(centers[i]-.5)*(reverse?-1:1),.684,depth+.088,.273)
 if(!produce){
  b.panel('glass',[0,0,1,1],x,1.05,depth-.19,w,.583,.32)
  b.box(steel,x,1.34,depth-.469,w,.046,.31)
  b.box(rim,x,1.305,depth-.49,w-.071,.028,.049)
  for(let i=-1;i<=1;i++)b.rod(steel,[x+i*(w-.04)/2,.749,depth-.015],[x+i*(w-.04)/2,1.34,depth-.35],.023)
 }
}
// Water is a single draw across the entire row of live tanks. The waterline,
// pump bubbles and soft caustics use the visible match or replay clock.
function water(clock){
 return new T.ShaderMaterial({uniforms:{clock},vertexShader:`
  varying vec2 st;
  void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
  varying vec2 st;
  uniform float clock;
  void main(){
   vec2 p=st;
   float y=p.y+.009*sin(31.*p.x+2.5*clock)+.004*cos(93.*p.x-3.1*clock);
   vec3 c=mix(vec3(.026,.15,.21),vec3(.098,.677,.666),y);
   float shimmer=sin(27.*p.x+sin(17.*p.x+clock)+y*3.-clock)*cos(p.x*47.-4.*y+clock);
   c+=vec3(.03,.17,.145)*pow(.001+abs(shimmer),3.)*y;
   c*=.66+.34*smoothstep(.0,.12,min(p.x,1.-p.x));
   c+=vec3(.34,.66,.61)*smoothstep(.93,.96,y);
   if(y>.97)c=vec3(.08,.14,.17);
   gl_FragColor=vec4(c,1.);
  }
 `})
}
function tankGlass(clock){
 return new T.ShaderMaterial({uniforms:{clock},transparent:true,depthWrite:false,vertexShader:`
  varying vec2 st;
  void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
  varying vec2 st;
  uniform float clock;
  void main(){
   vec2 p=st;
   float t=.31*clock;
   float glint=mod(.41+p.x+.092*p.y,.72);
   float a=.045+.077*(1.-smoothstep(.0,.046,glint))+.064*step(.67,glint);
   for(int i=0;i<2;i++){
    float f=float(i);
    vec2 q=vec2((p.x-.135-.046*f-.009*cos(21.*p.y+t*6.+f*3.))*2.36,fract((p.y-t*(1.+.17*f))*6.+f*.4)/6.-.083);
    float radius=.012+.007*f+.003*cos(t+54.*p.y);
    a+=.74*(1.-smoothstep(.002,.008,abs(length(q)-radius)))*smoothstep(.0,.14,p.y);
   }
   gl_FragColor=vec4(.68,.92,.97,a);
  }
 `})
}
// Silver live bass. A single static silhouette mesh carries its own vertex
// displacement for a small tail beat and a slow pass across the glass.
function fishSchool(parent,tanks,clock){
 const geometry=[],tint=[],motions=[]
 function tri(a,b,c,col){
  geometry.push(...a,...b,...c);color.set(col).convertLinearToSRGB()
  for(let i=0;i<3;i++)tint.push(color.r,color.g,color.b)
 }
 const fish=(cx,cy,z,size,direction,phase)=>{
  const first=geometry.length,pt=(x,y,d=0)=>[cx+size*direction*x,cy+size*y,z+d*size]
  const head=pt(.56,-.02),belly=pt(.04,-.192),back=pt(.006,.197),gill=pt(.279,.022,.114),tail=pt(-.414,-.022),mid=pt(-.09,.004,.108)
  tri(head,gill,belly,0x9cbcb0);tri(head,gill,back,0x46746f);tri(tail,back,mid,0x416363)
  tri(tail,mid,belly,0xa3c6b3);tri(mid,back,gill,0x668975);tri(mid,belly,gill,0x8ba699)
  tri(pt(-.36,-.028),pt(-.643,.123),pt(-.603,-.013),0x2b5652)
  tri(pt(-.36,-.028),pt(-.603,-.013),pt(-.647,-.17),0x385651)
  tri(pt(-.27,.036),pt(.09,.13),pt(-.126,.233),0x1c494f)
  tri(pt(.198,.009,.131),pt(.035,-.115,.132),pt(.062,.017,.141),0x28504c)
  for(let k=0;k<7;k++){
   const q=i=>pt(.361+.039*Math.cos(TAU*i/7),.034+.039*Math.sin(TAU*i/7),.127)
   tri(pt(.36,.033,.128),q(k),q(k+1),k===1?0xfdfff5:0x072229)
  }
  for(let j=first;j<geometry.length;j+=3)motions.push((geometry[j]-cx)*direction/size,phase,direction,size)
 }
 for(const [i,[x,y,z]] of tanks.entries())for(let j=0;j<4;j++){
  const phase=17.7*i+j*8.2+4.3
  fish(x+[-.59,-.16,.21,.59][j],y+.137*(j%2?1:-1)+.045*Math.cos(phase),z+.03*j,.35+.061*Math.sin(phase),Math.cos(phase+.83)>0?1:-1,phase)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(geometry,3))
 g.setAttribute('shade',new T.Float32BufferAttribute(tint,3))
 g.setAttribute('swim',new T.Float32BufferAttribute(motions,4))
 const m=new T.ShaderMaterial({uniforms:{clock},side:T.DoubleSide,vertexShader:`
  uniform float clock;attribute vec3 shade;attribute vec4 swim;varying vec3 tint;
  void main(){
   float t=clock*(.52+swim.w*.5)+swim.y;
   vec3 p=position;float tail=max(0.,-swim.x-.23);
   p.x+=.108*sin(t)*swim.z;
   p.y+=.033*sin(t*1.6)+tail*.034*cos(8.*t);
   p.z+=.025*cos(t)+tail*.10*sin(8.*t);
   tint=shade*(.88+.16*sin(16.*p.x-8.*p.y+t));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,fragmentShader:'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'})
 const school=new T.Mesh(g,m);school.name='Live bass';parent.add(school)
}
function seafood(b,x,clock){
 department(b,0,x,9.15)
 const tanks=[]
 for(let j=-2;j<=2;j++){
  const a=x+j*1.91
  b.box(0x182b38,a,1.63,.436,1.905,2.976,.52)
  for(let k=0;k<3;k++){
   const y=1.34+k*.689
   if(k===0)b.panel('fresh',strip(1,j%2?.5:0,j%2?1:.5),a,y,.76,1.87,.624,0,.61)
   else {
    b.panel('water',[0,0,1,1],a,y,.75,1.88,.626)
    tanks.push([a,y,.871])
   }
   b.panel('aquaria',[0,0,1,1],a,y,1.09,1.88,.626)
   b.box(steel,a,y+.341,.873,1.91,.088,.54)
   b.box(rim,a,y+.336,1.146,1.9,.018,.04)
   b.box(0x6c878a,a,y+.308,1.135,1.91,.025,.052)
   b.box(steel,a-.943,y,1.08,.052,.689,.14)
   b.box(rim,a-.915,y,1.15,.009,.661,.012)
   b.label((k===0?2:0)+Math.abs((j+k)%2),a+.49,y+.253,1.17,.353)
  }
 }
 b.box(steel,x+4.757,2.029,1.099,.075,2.09,.118)
 fishSchool(b.root,tanks,clock)
 for(let s of [-1,1])counter(b,x+2.31*s,4.59,'ice')
 b.sign(board(3),x,3.239,1.175,1.368,.435)
}
function butcher(b,x){
 department(b,1,x,9.15)
 // A service opening between two tall cases full of sliced hot-pot beef.
 for(const s of [-1,1]){
  const a=x+s*3.05
  b.box(ink,a,1.29,.343,3.3,2.46,.349)
  for(let i=0;i<3;i++){
   const v=.46+.747*i
   const sliced=(i===1&&s>0)||(i===0&&s<0)
   b.panel('fresh',sliced?strip(2,.009,.988):strip(3),a,v+.16,.76,3.18,.67,.46,[.67,.67,.98,.98])
   b.box(steel,a,v-.187,.997,3.25,.073,.137)
   b.box(rim,a,v+.51,.959,3.18,.043,.12)
   for(let j=-1;j<=1;j++)b.label(sliced?10+j:11,a+j*.884,v-.15,1.065,.182)
  }
  b.box(0xb72225,a,2.53,.59,3.38,.218,1.01)
  b.box(rim,a,2.393,.99,3.22,.037,.18)
  counter(b,x+s*2.31,4.59,'meat')
 }
 b.box(steel,x,.715,.704,2.77,1.17,.82)
 b.box(rim,x,1.337,.69,2.77,.074,.85)
 b.sign(board(2),x,2.367,.168,1.8,.588)
 // Butcher paper, cutting boards and the pole display of the deli scale.
 b.box(0xa12827,x-.496,1.397,.83,.89,.046,.417)
 b.rod(0xfff6e6,[x+.241,1.519,.86],[x+.811,1.519,.86],.14,12)
 for(let s of [-1,1]){
  const a=x+1.5*s
  b.box(steel,a,1.219,1.375,.55,.191,.414)
  b.box(rim,a,1.342,1.391,.59,.056,.455)
  b.box(ink,a,1.535,1.27,.04,.5,.042)
  b.box(black,a,1.799,1.265,.48,.174,.095)
  b.box(0x488374,a,1.81,1.318,.36,.083,.012)
  for(let j=0;j<3;j++)b.box(0x6dffb1,a+.053*j,1.809,1.327,.031,.053,.01)
 }
}
function produce(b,x){
 department(b,2,x,9.15)
 for(let s of [-1,1]){
  const a=x+2.31*s,isLeaf=s===-1
  b.box(0x16423d,a,1.43,.378,4.56,2.357,.514)
  for(let i=0;i<3;i++){
   const y=.707+i*.623
   for(let j of [-1,1]){
    const shift=(s===j)!==(i===2)
    b.panel('stock',strip(isLeaf?1:2,shift?0:1,shift?1:0),a+j*1.122,y+.214,.907,2.264,.585,.467,[.67,.67,1,1])
   }
   b.box(ink,a,y-.08,1.146,4.54,.07,.127)
   b.box(steel,a,y-.08,1.21,4.514,.046,.015)
   for(let j=0;j<7;j++)b.label((isLeaf?12:16)+j%4,a+(j-3)*.638,y-.057,1.232,.162)
  }
  b.box(0x15554c,a,2.673,.62,4.6,.21,1.101)
  b.box(0xf9ffed,a,2.543,1.03,4.537,.057,.193)
  counter(b,a,4.58,isLeaf?'green':'fruit')
  b.label(isLeaf?12:16,a,2.417,1.271,.544)
 }
}
function bakery(b,x){
 department(b,3,x,9.15)
 for(let j=-1;j<=1;j++){
  const a=x+3.08*j
  b.box(0x57311c,a,1.27,.55,3.074,2.5,.83)
  for(let i=0;i<3;i++){
   const y=.616+i*.655
   // Sample one row per shelf. Two rows together squash the buns flat.
   const variety=(j+i+1)%3
   const tray=[[.003,.125,.607,.24],[.205,.125,.813,.24],[.411,.008,.997,.109]][variety]
   b.panel('stock',tray,a,y,.973,2.99,.638,0,[.79,.79,1,1])
   b.box(0xb17342,a,y-.327,.961,3.043,.073,.342)
   b.box(0xffbe56,a,y+.276,1.08,2.977,.033,.056)
   b.label(variety===0?20:variety===1?21:22,a+(variety===0?-1:0),y-.297,1.149,.202)
  }
  b.box(0xc75d1d,a,2.462,.819,3.074,.262,1.076)
  for(let i=-4;i<=4;i++)b.box(i%2?0xcef4da:0xbe3023,a+.34*i,2.514,1.18,.334,.42,.54)
 }
 for(let s of [-1,1])counter(b,x+2.31*s,4.59,'buns')
}
function grocery(b,x,y,z,width=3.15,aisle=0){
 const n=4
 // Whole grains, sauces, cans and fresh noodles have different silhouettes.
 // Do not repeat one packet on every facing or put tea under the rice card.
 const shelves=[
  [3,3,4,3],[2,2,2,2],[1,1,1,1],[0,0,3,0],[4,4,4,4],[2,2,3,2],[3,3,0,3],[1,1,1,1]
 ][aisle]
 const bounds=[[.764,.993],[.507,.747],[.297,.494],[.008,.284],[.757,.994]]
 b.footprint(x,z,width,1.37)
 b.box(0x202836,x,y+1.19,z,width,2.34,.86)
 const w=(width-.06)
 for(let i=0;i<n;i++){
  const t=y+.417+i*.514
  const j=shelves[i],flip=(i+aisle)%2
  b.panel(j===4?'stock':'aisle',[flip?.997:.003,bounds[j][0],flip?.003:.997,bounds[j][1]],x,t,z+.448,w,.508,0,[.61,.61,.93,.93])
  for(const s of [-1,1])b.box(0x2c3638,x+s*w*.5,t,z+.475,.034,.531,.125)
  b.box(0xb6392d,x,t-.248,z+.466,width,.069,.114)
  for(let j=-2;j<=2;j++)b.box(0xffefbe,x+j*width/5,t-.248,z+.531,.153,.058,.018)
 }
 b.box(0xe4be8e,x,y+.169+n*.514,z+.399,width,.064,.25)
}
function checkout(b,x,i){
 const z=1.55
 b.footprint(x,z,1.93,3.03)
 b.box(ink,x,.19,z,1.572,.322,2.46)
 b.box(0xab1c27,x,.516,z,1.628,.564,2.616)
 b.box(steel,x,.858,z,1.704,.142,2.76)
 b.box(black,x+.23,.955,z,1.137,.075,2.67)
 b.box(0xcc2631,x-.563,1.026,z+.16,.459,.268,1.27)
 b.box(ink,x-.535,1.23,z+.39,.065,.57,.062)
 b.box(0x1b242c,x-.528,1.54,z+.441,.685,.411,.162)
 b.panel('led',[0,0,1,1],x-.528,1.54,z+.53,.625,.32)
 b.box(0x3a3637,x-.601,1.971,z-.527,.064,2.07,.064)
 b.box(steel,x-.601,2.988,z-.528,.852,.854,.22)
 b.sign(sheet(304*i,1400,304,308),x-.601,2.988,z-.413,.832,.834)
 for(let j=0;j<3;j++){
  const xx=x+j*.216
  b.box(0x942a22,xx,1.117,z+.257,.204,.299,.127)
  b.panel('stock',[.006,.893,.105,.998],xx,1.117,z+.323,.203,.294)
 }
 // Aisle impulse rack. One upright kraft bag on the end of the belt.
 if(i%2===1){
  b.box(0xc6965c,x+.32,1.192,z+.914,.446,.427,.242)
  b.box(0x946432,x+.32,1.398,z+.914,.425,.019,.226)
  for(const dz of [-.068,.068]){
   b.rod(0xdcb888,[x+.198,1.391,z+.914+dz],[x+.219,1.54,z+.914+dz],.009)
   b.rod(0xdcb888,[x+.421,1.391,z+.914+dz],[x+.404,1.54,z+.914+dz],.009)
   b.rod(0xdcb888,[x+.219,1.54,z+.914+dz],[x+.404,1.54,z+.914+dz],.009)
  }
  b.sign(sheet(0,0,320,320),x+.321,1.221,z+1.041,.274,.274)
 }
}
function cart(b,x,z){
 // A red-handled wire cart waiting under the register light.
 b.footprint(x,z,.77,1.04)
 for(let s of [-1,1]){
  const a=x+s*.291
  b.rod(steel,[a,.12,z-.35],[a,.12,z+.402],.025)
  b.rod(steel,[a,.12,z-.35],[a,1.025,z-.502],.02)
  b.rod(steel,[a,.12,z+.374],[a,.454,z+.207],.017)
  for(let j of [-1,1])b.rod(ink,[a-.037,.066,z+j*.332],[a+.037,.066,z+j*.332],.067,8)
  for(let j=0;j<=9;j++)b.box(steel,a,.666,z-.37+.086*j,.012,.44,.012)
  for(let y of [.458,.65,.873]){
   b.box(y>.75?claret:steel,a,y,z+.022,.025,.027,.924)
   b.box(steel,x,y,z+s*.46+.02,.586,.018,.02)
  }
 }
 for(let j=-5;j<=5;j++)b.box(steel,x+j*.054,.665,z+.482,.013,.426,.013)
 b.box(ink,x,.438,z,.59,.02,.888)
 b.box(claret,x,1.014,z-.516,.677,.064,.069)
}
function totals(canvasTexture){
 const map=canvasTexture(640,224,()=>{})
 const ctx=map.image.getContext('2d')
 let last=''
 return {map,update(m){
  const score=m.score
  const id=[...score.pts,...score.games,score.tb,m.opts.format,!!m.drill].join('/')
  if(id===last)return
  last=id
  const {labels,signal,games,isSet}=scoreboard(score,m.opts.format)
  ctx.fillStyle='#081e22';ctx.fillRect(0,0,640,224)
  ctx.textAlign='center';ctx.fillStyle='#63c3a1';ctx.font='bold 27px monospace'
  ctx.fillText(m.drill?'PRACTICE  /  LANE 09':(signal.toUpperCase()||'EXPRESS CHECKOUT'),320,39,598)
  ctx.fillStyle='#ffe18a';ctx.font='bold 102px monospace'
  const rendered=m.drill?'OPEN':labels.join(' – ')
  ctx.fillText(rendered,320,146,589)
  ctx.font='bold 26px monospace';ctx.fillStyle='#85edc0'
  ctx.fillText(isSet?'GAMES    '+games.join(' : '):'THANK YOU FOR SHOPPING',320,202,596)
  map.needsUpdate=true
 }}
}
// Raised channel lettering and a soft offset cast on the stucco gable.
// Tessellate once at load, then draw all contours in the wall's solid batch.
function channelLetters(b){
 const batch=b.layers.get('solid'),scale=.0198
 ranchMark((rings,leaf)=>{
  const outline=rings.map((r,i)=>{
   const poly=r.map(([x,y])=>new T.Vector2((x-38)*scale,6.834-y*scale))
   if(T.ShapeUtils.isClockWise(poly)!==(i>0))poly.reverse()
   return poly
  })
  const faces=T.ShapeUtils.triangulateShape(outline[0],outline.slice(1))
  const points=outline.flat(),z=leaf?1.116:1.087
  const cap=(dx,dy,depth,col)=>{
   const index=batch.p.length/3
   color.set(col)
   for(const v of points){
    batch.p.push(v.x+dx,v.y+dy,depth)
    const shine=.87+.28*(v.y-3.34)/3.46
    batch.c.push(color.r*shine,color.g*shine,color.b*shine)
   }
   for(const [a,b,c] of faces)batch.i.push(index+a,index+b,index+c)
  }
  cap(.068,-.096,.902,0xb28862)
  cap(.043,-.062,.908,0x805233)
  cap(0,0,z,leaf?0x00846e:0xe51b37)
  for(const path of outline){
   for(let i=0;i<path.length;i++){
    const a=path[i],c=path[(i+1)%path.length]
    const top=(a.x-c.x)/Math.max(.0001,a.distanceTo(c))
    const col=top>.17?(leaf?0x6ec9a6:0xff8374):(leaf?0x004644:0x851f27)
    b.face([[a.x,a.y,.921],[c.x,c.y,.921],[c.x,c.y,z],[a.x,a.y,z]],col,.79+.22*top)
   }
  }
 },true)
}
function storefront(b){
 const w=11.03,top=8.758,eave=5.565
 b.box(0x734632,0,4.202,.438,2*w+.17,2.982,.618)
 b.box(0xdec29a,0,4.21,.655,2*w,2.79,.48)
 // The shallow triangular roof, tan wall and lighting echo Barber Lane.
 for(const s of [-1,1]){
  const x=w*s
  const shape=[[0,5.58,.895],[x,5.58,.895],[x,eave+.09,.895],[0,top,.895]]
  if(s<0)shape.reverse()
  b.face(shape,0xdec29a,s>0?[1.06,1.06,1.06,.88]:[.88,1.06,1.06,1.06])
  for(const [y,r,z,c] of [[-.12,.105,.911,0x775740],[0,.099,.934,0xede5cf],[.106,.065,.944,0xa39380]]){
   b.rod(c,[x,eave+y,z],[0,top+y,z],r,6)
  }
  for(let j=0;j<=3;j++){
   const k=(j+.51)/4.08,xx=x*k,yy=top+(eave-top)*k
   b.box(ink,xx,yy+.106,1.015,.175,.133,.39)
   b.box(0xfff1c7,xx,yy+.013,1.203,.152,.063,.11,1.7)
  }
  const p=s*(w-.113)
  b.box(0x744234,p,1.399,.506,.674,2.8,.904)
  b.box(0xf6dbb2,p,2.704,.511,.837,.236,1.081)
  b.box(0xb26549,p,1.277,.924,.609,2.52,.094)
  for(let j=1;j<=7;j++)b.box(0x974a37,p,j*.322,.976,.609,.013,.023)
 }
 b.box(0x773722,0,2.852,.784,2*w,.22,.411)
 b.box(0xf7d195,0,2.994,.793,2*w,.109,.441)
 channelLetters(b)
}
function endWall(b,near){
 tiledWall(b,side*2)
 storefront(b)
 // A dark, continuous padded wall behind each baseline keeps the ball clear.
 b.box(0x0a2932,0,1.372,.497,16.67,2.74,.767)
 for(let j=-7;j<=7;j++){
  b.box(0x164348,1.109*j,1.37,.872,1.102,2.56,.043)
  b.box(0x0f363b,1.109*j,.27,.904,1.1,.35,.022)
 }
 b.box(0x225651,0,2.684,.917,16.72,.079,.143)
 b.box(0x102d2f,0,2.75,.892,16.74,.042,.177)
 for(const s of [-1,1]){
  b.box(0x052f36,s*8.31,1.37,.892,.21,2.74,.214)
  b.sign(sheet(320,0,320,320),s*6.946,1.49,.928,1.719,1.719)
  b.sign(board(s<0?0:1),s*4.135,1.523,.923,2.441,.81)
  b.box(0x6e3728,13.771*s,4.49,.444,4.892,1.33,.213)
  b.sign(dept(near?4:5),13.771*s,4.49,.56,4.808,.941)
  if(near){
   for(let i=0;i<2;i++){
    const x=s*(10.25+i*3.51)
    grocery(b,x,.02,1,3.48,i+(s<0?3:0))
    b.sign(sheet(256*(i+(s<0?3:0)),1888,256,160),x,2.864,1.29,1.38,.864)
   }
  }else{
   checkout(b,s*9.842,s<0?0:3);checkout(b,s*13.634,s<0?1:2)
   cart(b,s*11.81,2.514)
   cart(b,s*15.24,2.01)
  }
  lantern(b,s*11.24,5.911,1.94,.85)
 }
 b.box(0x08212b,0,1.54,.955,4.76,1.742,.147)
 b.box(0xc7944f,0,1.54,1.024,4.68,1.664,.05)
 b.panel('led',[0,0,1,1],0,1.54,1.057,4.61,1.615)
 b.finish()
}
function sideWall(b,right,clock){
 tiledWall(b,end*2)
 if(right){seafood(b,-serviceBay,clock);butcher(b,serviceBay)}
 else {produce(b,serviceBay);bakery(b,-serviceBay)}
 department(b,4,0)
 for(let i=-2;i<=2;i++){
  const x=i*2.65
  grocery(b,x,0,.684,2.64,i+(right?2:5))
  b.sign(sheet((i+(right?2:5))*256,1888,256,160),x,2.64,1.224,1.016,.638)
 }
 for(const s of [-1,1]){
  b.box(0x974638,6.847*s,2.819,.358,.354,5.68,.61)
  b.box(0xd8c9b2,18.473*s,3.028,.42,.493,6.06,.8)
  for(let j=0;j<2;j++)grocery(b,s*(19.975+j*2.56),0,.72,2.54,right?4-j:1+j)
  b.box(0x543a2e,21.213*s,4.266,.387,4.73,1.53,.379)
  b.sign(sheet(960,0,1088,320),21.213*s,4.29,.594,4.627,1.362)
 }
 for(let j=-3;j<=3;j++){
  const x=j*6.39
  if(j%2===0)lantern(b,j===0?0:Math.sign(j)*8.29,5.658,2.275,.751)
  else{
   const k=(j+3)%4?1:0
   for(let s of [-1,1])b.box(ink,x+s*.435,7.39,2.606,.021,6.46,.021)
   b.box(claret,x,3.814,2.606,1.106,.847,.057)
   b.sign(sheet(1216+k*416,1400,416,308),x,3.819,2.647,1.083,.814)
  }
 }
 b.finish()
}
export function marketCourt(arena,canvasTexture,plate){
 const clock={value:0}
 const pos=totals(canvasTexture)
 const paper=map=>new T.MeshBasicMaterial({map,vertexColors:true})
 const load=key=>{
  const t=plate(key);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return paper(t)
 }
 const footprint=canvasTexture(128,128,ctx=>{
  ctx.shadowBlur=10;ctx.shadowColor='#18202c'
  ctx.fillStyle='#18202c';ctx.fillRect(12,14,104,100)
 })
 const maps={solid:new T.MeshBasicMaterial({vertexColors:true}),stock:load('marketStock'),aisle:load('marketAisle'),fresh:load('marketFresh'),
  shade:new T.MeshBasicMaterial({map:footprint,transparent:true,depthWrite:false,opacity:.51}),
  signs:load('marketSigns'),led:paper(pos.map),water:water(clock),aquaria:tankGlass(clock),
  glass:new T.MeshBasicMaterial({color:0xadf5ff,transparent:true,opacity:.112,depthWrite:false,side:T.DoubleSide})}
 const back=new Bank(arena,maps,'Checkout',0,-end)
 const front=new Bank(arena,maps,'Grocery',0,end,PI)
 const left=new Bank(arena,maps,'Produce and bakery',-side,0,PI/2)
 const right=new Bank(arena,maps,'Live seafood and butcher',side,0,-PI/2)
 const roof=new Bank(arena,maps,'Skylights')
 endWall(back,false);endWall(front,true);sideWall(left,false,clock);sideWall(right,true,clock);ceiling(roof)
 return {arena,
  track(c){
   // Broadcast cameras can be above or outside the building. Cut away
   // only the nearest bank and ceiling, never the distant shopfront.
   const {x,y,z}=c.position
   back.root.visible=z>3.44-end;front.root.visible=z<end-3.44
   left.root.visible=x>3-side;right.root.visible=x<side-3
   // Keep the immersive roof above phone portrait's steep camera as well
   // as the high-angle replay. Culling the entire roof leaves a black band.
   roof.root.position.y=Math.max(roofLift,y-7.75)
  },
  tick(t,m){clock.value=t;pos.update(m)},
  tour(c,id,t){
   const portrait=c.aspect<.9,wave=Math.sin(t*.23)
   if(id===0){
    c.position.set((portrait?1.4:4.15)+wave*.69,5.3,16.16)
    c.lookAt(0,1.58,-4.87);c.fov=portrait?72:47
   }else if(id===6){
    c.position.set(8.11+.55*wave,1.81,8.63-end)
    c.lookAt(11.35,2.08,1.21-end);c.fov=portrait?72:53
   }else{
    const s=id===1||id===2?1:-1,local=id===1||id===5?-serviceBay:serviceBay
    c.position.set(s*(side-(portrait?9.08:7.555)),id===1?2.85:2.48,s*(local-1.42+wave*.74))
    c.lookAt(s*(side-.99),2.417,s*(local+.047))
    c.fov=portrait?Math.min(88,47/c.aspect):Math.max(55,Math.min(76,104/c.aspect))
   }
  }
 }
}
