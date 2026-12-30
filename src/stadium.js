import * as T from 'three'
import {marketCourt} from './market.js'
import {emblem} from './brands.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {netY,POST,STICK} from './physics.js'
const P=Math.PI,vec=(x,y,z)=>new T.Vector3(x,y,z)
const flat=(color)=>new T.MeshBasicMaterial({color})
const toRGB=c=>new T.Color(c).convertLinearToSRGB()
export function canvasTexture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
export function disposeTree(root) {
 const trash=new Set()
 root.traverse(item=>{
  if(item.geometry)trash.add(item.geometry)
  if(!item.material)return
  const mats=Array.isArray(item.material)?item.material:[item.material]
  for(const m of mats){
   trash.add(m)
   for(const v of Object.values(m))if(v?.isTexture)trash.add(v)
   if(m.uniforms)for(const u of Object.values(m.uniforms))if(u.value?.isTexture)trash.add(u.value)
  }
 })
 trash.forEach(v=>v.dispose())
 root.clear()
}
const standard=`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const groundVertex=`
 varying vec2 coord;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  coord=p.xz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`
// Court stripes are measured analytically and antialiased in screen space.
const groundFragment=`
 uniform vec3 court,apron,white;
 uniform vec2 shade;
 uniform float night;
 uniform float single,school,park,indoor;
 varying vec2 coord;
 float noise(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float line(float x,float width){
  float aa=max(fwidth(x)*.71,.0005);
  return 1.-smoothstep(width-aa,width+aa,abs(x));
 }
 float smoothNoise(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
  return mix(mix(noise(p),noise(p+vec2(1.,0.)),f.x),mix(noise(p+vec2(0.,1.)),noise(p+1.),f.x),f.y);
 }
 void main(){
  vec2 uv=coord;
  if(school>.5)uv.x+=17.48*clamp(floor(-coord.x/17.48+.5),0.,2.);
  if(park>2.5)uv.x-=18.25*clamp(floor(coord.x/18.25+.5),0.,1.);
  else if(park>.5)uv.x-=18.25*clamp(floor(coord.x/18.25+.5),-1.,park>1.5?0.:2.);
  float x=abs(uv.x),z=abs(uv.y);
  float xmax=5.485;
  float edg=max(x-xmax,z-11.885);
  vec3 base=mix(court,apron,step(0.,edg));
  float lane=step(x,5.485)*step(z,11.885)*step(4.115,x);
  base*=1.-single*lane*.059;
  // Measurements terminate at the outside edge of each painted line.
  float service=max(line(z-6.375,.025)*step(x,4.115),line(x,.025)*step(z,6.40));
  float border=max(line(x-(xmax-.025),.025),line(x-4.09,.025))*step(z,11.885);
  border=max(border,line(z-11.835,.05)*step(x,xmax));
  float mark=line(x,.025)*step(11.685,z)*step(z,11.785);
  float lines=max(max(service,border),mark);
  vec3 c=mix(base,white,lines);
  // A resilient roll-out hard court over the polished shop floor.
  // Use precisely the same line masks and dimensions as the outdoor venues.
  if(indoor>.5){
   float rim=max(x-9.34,z-18.37);
   float halo=cos(1.1424*x)*.014+cos(.7854*z)*.018;
   float occlusion=smoothstep(7.1,10.2,x)+smoothstep(16.5,20.,z);
   c*=1.055+halo-.134*occlusion;
   c+=.019*(smoothNoise(uv*1.5)-.5)+.037*(noise(floor(uv*270.))-.5);
   // Satin highlights from the long ceiling fixtures seen at grazing angles.
   vec3 viewRay=vec3(coord.x-cameraPosition.x,-cameraPosition.y,coord.y-cameraPosition.z);
   vec2 mirror=coord+viewRay.xz*10./max(.5,cameraPosition.y);
   float tubes=1.-smoothstep(.04,.9,abs(mod(mirror.x+2.75,5.5)-2.75));
   tubes*=1.-smoothstep(1.05,1.97,abs(mod(mirror.y+2.,4.)-2.));
   float glow=tubes*clamp(1.-fwidth(mirror.x)*.45,0.,1.);
   if(rim>0.){
    vec2 seams=abs(mod(coord+.32,.64)-.32);
    float grout=max(line(seams.x,.006),line(seams.y,.006));
    float trim=1.-smoothstep(0.,.33,rim);
    c=vec3(.79,.748,.662)*(.988-.068*grout-.041*noise(floor(uv/.64))-.106*occlusion-.17*trim);
    c+=.146*glow;
    // The colored glow stops well outside the run-off. The four bays
    // face one another across two independent through aisles.
    vec3 bay=uv.x>0.?(uv.y<0.?vec3(-.15,.10,.17):vec3(.19,-.09,-.075))
                    :(uv.y<0.?vec3(-.12,.13,.01):vec3(.177,.041,-.08));
    float spill=smoothstep(10.,14.8,x)*(1.-smoothstep(3.86,6.4,abs(z-12.85)));
    c+=bay*spill;
   }else{
    c+=vec3(.029,.04,.05)*glow;
    c=mix(c,vec3(.96,.719,.319),.78*line(rim+.12,.018));
    c*=1.-.29*(1.-smoothstep(0.,.17,z))*step(x,6.39);
   }
   gl_FragColor=vec4(c,1.);
   return;
  }
  float checker=smoothNoise(uv*.11);
  float edge=clamp((x-5.)*.14,0.,1.)+clamp((z-14.)*.18,0.,1.);
  float skyLight=1.12-.073*(uv.y/14.)-.093*(uv.x/8.)*sign(shade.x)+.038*checker-.145*edge;
  vec2 q=vec2((uv.x+.32*uv.y)*.32,uv.y*.34);
  float leaves=smoothNoise(q*2.)+.56*smoothNoise(q*4.3)+.28*smoothNoise(q*11.)+.17*smoothNoise(q*29.);
  float shadow=smoothstep(.84,1.1,leaves)*smoothstep(4.95,8.95,x+.48*sin(uv.y*.81)+.08*z);
  float fac=1.-smoothstep(-18.45,-14.9,uv.y);
  float dampen=clamp((shadow*.62+fac*.82)*(1.-night),0.,1.);
  c*=mix(vec3(skyLight),vec3(.51,.62,.81),dampen);
  if(school>.5){
   float wall=smoothstep(-.038,.038,coord.x-3.36-.042*coord.y);
   float fence=1.-smoothstep(-18.7,-16.85,coord.y);
   float ambient=1.02+.04*smoothNoise(coord*.13)-.018*coord.x/9.+.03*coord.y/15.;
   c=mix(base,white,lines)*ambient;
   c=mix(c,c*vec3(.39,.435,.56)+vec3(.005,.028,.08),wall*.98);
   c*=1.-fence*.36;
   float pole=coord.x+8.63;
   float start=step(pole,0.)*step(-4.9,pole);
   float post=line(uv.y-pole*.49,.055);
   c*=1.-.28*post*start;
   float outside=smoothstep(6.,8.7,abs(coord.x));
   c*=1.-outside*.075;
  }
  if(park>.5){
   float daylight=.99+.042*smoothNoise(uv*.18);
   float borderShade=1.-smoothstep(12.4,18.45,z);
   c=mix(base,white,lines)*daylight*(.92+.08*borderShade);
   if(park>2.5){
    // Early light throws the edge of the windscreen across the apron.
    float bank=mod(coord.x+9.125,18.25);
    float weave=step(.84,abs(sin(coord.y*35.-bank*26.))*abs(cos(coord.y*23.+bank*24.)));
    float edge=smoothstep(3.48,3.57,bank+coord.y*.052);
    c*=.70+.30*edge-weave*(1.-edge)*.09;
    for(int k=0;k<3;k++){
     vec2 q=vec2(bank,coord.y-11.*(float(k)-1.));
     float mast=(1.-smoothstep(.062,.13,abs(q.y+q.x*.436)))*step(q.x,6.3);
     float arm=(1.-smoothstep(.09,.14,abs(q.x-6.15)))*step(abs(q.y+2.76),.76);
     c*=1.-.24*max(mast,arm);
    }
   }else if(park>1.5){
    float leaves=smoothNoise(coord*1.67)+smoothNoise(coord*.41)+smoothNoise(coord*5.41)*.29;
    float d=coord.y-12.1+max(0.,coord.x-2.);
    c*=1.-.16*smoothstep(4.3,7.1,d+leaves*3.);
   }
   if(z>19.22)discard;
   if(z>18.35||coord.x<(park>2.5?-9.125:-27.375)||coord.x>(park>2.5?27.375:park>1.5?9.125:45.625))
    c=(park>1.5?vec3(.316,.511,.248):vec3(.176,.297,.243))*daylight;
  }
  if(night>.5){
   float pool=pow(max(0.,1.-length(uv*vec2(.073,.037))),1.75);
   c+=pool*vec3(.018,.11,.153);
  }
  float net=uv.y/shade.y;
  float top=.914+.156*pow(min(1.,abs(uv.x-net*shade.x)/mix(6.399,5.029,single)),2.);
  float under=step(0.,net)*step(net,top)*step(abs(uv.x-net*shade.x),6.399);
  float netline=line(net-top+.035,.035);
  c*=1.-under*(.14+.21*netline);
  float grain=noise(floor(uv*317.))-.5;
  c+=grain*.048;
  c+=.021*(smoothNoise(uv*9.)-.53);
  c*=1.-(1.-school)*step(park,.5)*.12*smoothstep(6.35,8.55,x);
  gl_FragColor=vec4(c,1.);
 }`
class Fixtures{
 constructor(){this.list=[]}
 add(g,c,x,y,z,a=0,b=0,r=0){
  if(a||b||r)g.rotateX(a).rotateY(b).rotateZ(r)
  g.translate(x,y,z)
  const arr=new Float32Array(g.attributes.position.count*3)
  const col=new T.Color(c)
  for(let i=0;i<arr.length;i+=3)col.toArray(arr,i)
  g.setAttribute('color',new T.BufferAttribute(arr,3))
  this.list.push(g.index?g.toNonIndexed():g)
  return this
 }
 block(c,x,y,z,w,h,d,...args){return this.add(new T.BoxGeometry(w,h,d),c,x,y,z,...args)}
 rod(c,x,y,z,u,v,w,r,n=7){
  const a=vec(x,y,z),b=vec(u,v,w),l=b.clone().sub(a),g=new T.CylinderGeometry(r,r,l.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),l.normalize()))
  return this.add(g,c,(x+u)/2,(y+v)/2,(z+w)/2)
 }
 drop(c,x,y,z,w,h,d,rot=0){return this.add(new T.SphereGeometry(1,9,6).scale(w,h,d),c,x,y,z,0,0,rot)}
 // Sideline equipment is baked into the same mesh as the fixtures.
 bag(x,z,c,upright=false){
  const dark=0x101628
  this.drop(0x393b43,x-.093,.009,z-.04,.335,.01,upright?.318:.552)
  if(upright){
   for(const k of [-1,1])this.drop(k>0?c:dark,x,.437,z+.068*k,.178,.453,.164,-.151)
   this.rod(0xe7e4d6,x-.205,.181,z+.11,x-.126,.699,z+.11,.015)
   this.rod(dark,x+.036,.794,z-.105,x+.041,.928,z+.071,.027)
  }else{
   for(const k of [-1,1])this.drop(k<0?c:dark,x+k*.059,.176,z,.14,.179,.484)
   this.rod(0xf8f5e9,x-.181,.247,z-.323,x-.181,.247,z+.311,.016)
   this.rod(dark,x,.336,z-.133,x,.407,z-.07,.019)
   this.rod(dark,x,.407,z-.07,x,.407,z+.07,.019)
   this.rod(dark,x,.407,z+.07,x,.336,z+.133,.019)
  }
 }
 bottle(x,y,z,c){
  this.rod(c,x,y,z,x,y+.264,z,.057,10)
  this.rod(0x1e2632,x,y+.261,z,x,y+.308,z,.046,9)
 }
 speaker(x,y,z,ring){
  const body=0x0c1221
  this.block(body,x,y+.153,z,.247,.306,.579)
  for(let i of [-1,1]){
   const a=z+i*.144
   this.rod(body,x,y+.28,a,x,y+.39,a,.018)
   for(let side of [-1,1]){
    const off=x+side*.124
    this.rod(ring,off,y+.153,a,off+.009*side,y+.153,a,.116,16)
    this.rod(0x1e293d,off+.009*side,y+.153,a,off+.016*side,y+.153,a,.1,16)
    this.rod(body,off+.016*side,y+.153,a,off+.022*side,y+.153,a,.054,12)
   }
  }
  this.rod(body,x,y+.389,z-.145,x,y+.389,z+.145,.02)
  this.block(ring,x,y+.308,z,.028,.01,.061)
 }
 build(){
  const g=mergeGeometries(this.list)
  this.list.forEach(x=>x.dispose());this.list=[]
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
 }
}
function logo(ctx,x,y,r,c){
 ctx.save();ctx.translate(x,y);ctx.rotate(-.53)
 ctx.beginPath();ctx.arc(0,0,r,0,P*2);ctx.clip()
 ctx.fillStyle=c;ctx.fillRect(-r,-r,r*2,r*2)
 ctx.globalCompositeOperation='destination-out';ctx.lineWidth=r*.153
 for(let s of [-1,1]){
  ctx.beginPath();ctx.arc(1.46*r*s,0,1.09*r,0,P*2);ctx.stroke()
 }
 ctx.restore()
}
function lettering(title,fg,ball=false,w=1024,h=176){
 return canvasTexture(w,h,(c,w,h)=>{
  c.fillStyle=fg;c.textBaseline='middle';c.textAlign='center'
  c.font='italic 800 '+(h*.85)+'px Game, sans-serif'
  const wid=Math.min(c.measureText(title).width,w*(ball?.76:.95))
  if(ball)logo(c,w*.47-wid*.5-h*.31,h*.51,h*.33,fg)
  c.fillText(title,w*.5+(ball?h*.423:0),h*.48,wid)
 })
}
function fencingTexture(color){
 return canvasTexture(1024,256,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,color);g.addColorStop(.64,color);g.addColorStop(1,'#081a33')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let j=0;j<8;j++){
   c.fillStyle='rgba(255,255,255,.024)'
   c.fillRect(j*128,0,126,256)
  }
  for(let y=3;y<256;y+=4){
   c.fillStyle='rgba(0,0,0,.094)';c.fillRect(0,y,w,.9)
  }
  c.strokeStyle='#020d2759';c.lineWidth=2
  for(let x=0;x<1024;x+=256){
   c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()
   for(let j=0;j<12;j++){
    c.fillStyle='rgba(203,223,230,.38)';c.fillRect(x+3,j*22,2.5,2.5)
   }
  }
 })
}
function chainlink(){
 return canvasTexture(256,256,(c,w,h)=>{
  c.strokeStyle='#03152eda';c.lineWidth=1.7
  for(let i=-15;i<32;i++){
   c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16+256,256);c.moveTo(i*16,0);c.lineTo(i*16-256,256);c.stroke()
  }
 })
}
function buildNet(arena,fix,col,singles=false){
 const make=(v1,v2,y,m)=>{
  const n=64,g=new T.PlaneGeometry(POST*2,1,n,1)
  let p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=netY(x,singles),top=p.getY(i)>.1
   p.setY(i,(top?v1:v2)*z+y)
  }
  const obj=new T.Mesh(g,m);obj.renderOrder=4;obj.userData.netStrands=m.transparent;arena.add(obj)
 }
 const strands=new T.ShaderMaterial({vertexShader:standard,fragmentShader:`varying vec2 coord;
 void main(){
  vec2 uv=coord*vec2(270.,20.);
  vec2 delta=fwidth(uv);
  vec2 edge=abs(fract(uv-.5)-.5);
  vec2 line=1.-smoothstep(vec2(.045)-delta*.41,vec2(.045)+delta*.41,edge);
  line=mix(line,vec2(.152),smoothstep(.48,1.,delta));
  float a=(line.x+line.y-line.x*line.y);
  gl_FragColor=vec4(.017,.044,.098,a*.76+.075);
 }`,transparent:true,side:T.DoubleSide,depthWrite:false})
 make(.946,.01,.001,strands)
 const tape=new T.MeshBasicMaterial({color:0xfff9eb,side:T.DoubleSide})
 make(1,.933,0,tape);make(.937,.923,0,new T.MeshBasicMaterial({color:0x9facba,side:T.DoubleSide}))
 fix.block(0xf5f5f4,0,.46,0,.049,.912,.035)
 for(const s of [-1,1]){
  const x=POST*s
  if(singles)fix.rod(0xf2f5ff,STICK*s,0,0,STICK*s,1.07,0,.019,10)
  fix.rod(0x0a182a,x,0,0,x,1.094,0,.05,12)
  fix.rod(0x37465c,x,1.074,0,x,1.094,0,.057,12)
  fix.rod(0x122543,x,.008,0,x,.93,0,.065,12)
  fix.rod(col,x,.81,0,x,.85,0,.068,12)
  fix.block(0x050c19,x,.04,0,.36,.08,.32)
  fix.rod(0x16263c,x,.89,0,x+.232*s,.89,0,.025)
 }
}
function courtside(fix,index){
 const dark=0x0d2039,metal=0x8999af,pale=0xd9e7f1,accent=[0xb92039,0xf59c3d,0x189383,0x795cd5][index]
 for(const s of [-1,1]){
  const x=7.8*s
  for(const z of [-4.42,4.42]){
   for(let k=0;k<4;k++)fix.block(dark,x+k*.108*s,.477,z,.094,.078,2.71)
   for(let k=0;k<3;k++)fix.block(dark,x+.388*s,.663+k*.114,z,.056,.1,2.67)
   for(const a of [-1,1]){
    const u=z+a*1.08
    fix.rod(metal,x,.027,u,x,.456,u,.042)
    fix.rod(metal,x+.398*s,.03,u,x+.398*s,.917,u,.042)
    fix.rod(metal,x,.421,u,x+.387*s,.421,u,.052)
   }
   fix.block(0x243044,x+.26*s,.016,z,.669,.014,2.64)
   fix.drop(accent,x+.164*s,.661,z-.643,.208,.228,.588)
   fix.drop(dark,x+.101*s,.671,z-.644,.188,.179,.542)
   fix.block(pale,x-.085*s,.657,z-.643,.016,.065,.73)
   fix.rod(pale,x+.131*s,.523,z+.751,x+.131*s,.87,z+.751,.069)
   fix.rod(accent,x+.131*s,.832,z+.751,x+.131*s,.903,z+.751,.043)
   fix.block(0xe8f2ff,x+.31*s,.928,z+.357,.24,.051,.385)
   fix.block(0xd1dfea,x+.214*s,.766,z+.357,.049,.34,.385)
  }
  for(let z of [-15.8,-7.1,8.68]){
   const tx=s*8.93,cap=index===3?0xcceaff:0xdee3e0
   fix.rod(0x58657a,tx,0,z,tx,8.22,z,.074)
   fix.rod(0x434f66,tx,8.21,z-.811,tx,8.21,z+.811,.046)
   for(let a of [-1,1]){
    fix.block(0x283647,tx,8.23,z+a*.44,.396,.414,.841,0,.17,-s*.47)
    fix.block(cap,tx-.22*s,8.087,z+a*.44,.079,.336,.738,0,.17,-s*.47)
   }
  }
 }
 // High umpire's chair and rail at the net.
 const x=-7.47
 for(let s of [-1,1]){
  const z=s*.39
  fix.rod(pale,x-.538,0,z,x-.305,2.43,z,.036)
  fix.rod(pale,x+.618,0,z,x+.211,2.425,z,.036)
  fix.rod(pale,x-.307,2.43,z,x+.211,2.43,z,.035)
  fix.rod(pale,x-.437,.961,z,x+.45,.961,z,.029)
 }
 for(let i=0;i<7;i++)fix.block(0xe7eaf0,x+.579-i*.051,.228+i*.242,0,.184,.04,.795)
 fix.block(accent,x,1.991,0,.695,.14,.849)
 fix.block(accent,x-.326,2.318,0,.107,.572,.839)
 fix.block(0x182f53,x,1.382,.401,.698,.902,.021)
  for(let s of [-1,1])for(let n=0;n<9;n++){
   const x=(n-4)*2.2
   fix.drop(0x153932,11.4*s,1.68,x,2.18,1.98,1.81)
  }
}

const plates=new Map()
export async function preloadCourt(key,src){
 const img=new Image()
 img.src=src
 await img.decode()
 plates.set(key,img)
}
function plate(key,src){
 const cached=plates.get(key)
 if(!cached)return new T.TextureLoader().load(src)
 const tex=new T.Texture(cached);tex.needsUpdate=true
 return tex
}
export function createStadium(stage,index,urls,singles){
 const arena=new T.Group(),fix=new Fixtures(),night=!!stage.night,park=index===1?1:index===3?2:index===2?3:0
 const surface=new T.Mesh(stage.indoor?new T.PlaneGeometry(80,90):new T.PlaneGeometry(park?102:78,park?91:79).translate(park?9:-7,park?0:-20.5,0),new T.ShaderMaterial({
  uniforms:{indoor:{value:+!!stage.indoor},park:{value:park},school:{value:index===0?1:0},court:{value:toRGB(stage.court)},apron:{value:toRGB(stage.outer)},white:{value:toRGB(stage.line)},shade:{value:new T.Vector2(...stage.shadow)},night:{value:night?1:0},single:{value:singles?1:0}},
  vertexShader:groundVertex,fragmentShader:groundFragment
 }))
 surface.rotation.x=-P/2;arena.add(surface)
 const sun=new T.DirectionalLight(stage.sun,2.21)
 sun.position.set(-stage.shadow[0]*5,6,-stage.shadow[1]*5)
 arena.add(sun,new T.HemisphereLight(night?0xa2ceff:0xeaf4ff,0x8391c3,1.67))
 buildNet(arena,fix,stage.accent,singles)
 if(stage.indoor){
  arena.add(fix.build())
  return marketCourt(arena,canvasTexture,key=>plate(key,urls[key]))
 }
 const pano=plate(stage.art,urls[stage.art])
 pano.colorSpace=T.NoColorSpace
 const skyU={eye:{value:0},venue:{value:index},sky:{value:pano},base:{value:.81},h:{value:.36},school:{value:index===0||park?1:0},width:{value:.9},pan:{value:0}}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:skyU,depthWrite:false,depthTest:false,vertexShader:`varying vec2 coord;varying vec3 ray;
 void main(){
  coord=uv;
  ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,.99999,1.);
 }`,
  fragmentShader:`varying vec2 coord;uniform sampler2D sky;uniform float base,h,width,pan,school,venue,eye; varying vec3 ray;
  // Pale blue-green glazing and dark gray solar louvres. Keep the blue
  // sky out of the window tint, and keep the warm piers and trees intact.
  vec3 campusLight(vec3 p,float y){
    float glass=smoothstep(.07,.29,p.b-p.r)*smoothstep(.11,.21,y)*(1.-smoothstep(.55,.61,y));
    float grey=dot(p,vec3(.27,.59,.14));
    vec3 windowColor=vec3(.31,.368,.388)+(grey-.42)*vec3(.43,.44,.43);
    vec3 base=mix(p,windowColor,glass*.93);
    float daylight=smoothstep(.67,.78,y);
    return mix(mix(vec3(grey),base,.82),mix(p,vec3(.43,.715,.95),.31),daylight);
  }
  void main(){
    // A fixed distant panorama for eye-height play. It must stay still
    // relative to the net while the head turns to track a high ball.
    if(school>.5&&eye>.5){
      vec3 dir=normalize(ray);
      bool campus=venue<.5;
      // Intersect rays with an enclosure so the horizon stays level even
      // when looking along the fence or orbiting through a reverse angle.
      float dist=campus?29.:32.;
      float span=campus?53.:78.;
      vec2 wall=vec2(dir.x<0.?-span*.60:span*.60,dir.z<0.?-dist:dist);
      vec2 travel=abs(wall-cameraPosition.xz)/max(abs(dir.xz),vec2(.0001));
      vec3 pt=cameraPosition+min(travel.x,travel.y)*dir;
      float baseY=campus?1.82:0.;
      float alt=(pt.y-baseY)/(campus?13.94:venue<1.5?24.:25.);
      float across=pt.x;
      if(travel.x<travel.y)across=wall.x+sign(wall.x)*(pt.z+dist)*(.4*span/dist);
      else if(dir.z>0.)across=2.*span-pt.x;
      float u=(campus?.548:.5)+across/span;
      vec3 detail=texture2D(sky,vec2(1.-abs(mod(u,2.)-1.),clamp(abs(alt),.003,.999))).rgb;
      if(campus)detail=campusLight(detail,alt);
      detail=mix(vec3(.057,.149,.136),detail,smoothstep(-.08,.018,alt));
      vec3 high=campus?vec3(.162,.47,.854):venue<1.5?vec3(.33,.59,.88):vec3(.18,.49,.82);
      vec3 zenith=mix(high,high*vec3(.65,.74,.91),smoothstep(.50,.99,dir.y));
      gl_FragColor=vec4(mix(detail,zenith,smoothstep(.82,1.055,alt)),1.);
      return;
    }
    if(school>.5){
      vec2 uv=vec2((coord.x-.5)*width+.57+pan,(coord.y-base)/h);
      vec3 col=texture2D(sky,vec2(uv.x,clamp(uv.y,.004,.999))).rgb;
      if(venue<.5)col=campusLight(col,uv.y);
      gl_FragColor=vec4(col,1.);
      return;
    }
    float edge=smoothstep(.189,.543,abs(coord.x-.5))*smoothstep(.48,.86,width)*.108;
    vec2 uv=vec2((coord.x-.5)*width+.5+pan,(coord.y-base+edge)/(h+edge));
    vec3 col=texture2D(sky,clamp(vec2(uv.x,abs(uv.y)),0.,1.)).rgb;
    gl_FragColor=vec4(mix(vec3(.09,.22,.23),col,smoothstep(-.23,.035,uv.y)),1.);
  }`
 }))
 sky.renderOrder=-999;sky.frustumCulled=false;arena.add(sky)
 if(!park&&index!==0)courtside(fix,index)
 const wind=fencingTexture(stage.fence),mesh=chainlink()
 wind.wrapS=mesh.wrapS=T.RepeatWrapping
 wind.repeat.x=2;mesh.repeat.x=14
 const fenceMat=new T.MeshBasicMaterial({map:wind,side:T.DoubleSide})
 const linkMat=new T.MeshBasicMaterial({map:mesh,side:T.DoubleSide,transparent:true,opacity:.66,depthWrite:false})
 const edges=0x34455b,trim=0x627985
 const put=(mat,x,y,z,w,h,angle=0,tilt=0)=>{
  let b=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  b.position.set(x,y,z);b.rotation.y=angle;b.rotation.x=tilt
  arena.add(b);return b
 }
 const sign=(c,x,y,z,w,h,alpha=1,angle=0)=>{
  const mat=new T.MeshBasicMaterial({map:c,side:T.DoubleSide,transparent:true,opacity:alpha,depthWrite:false})
  return put(mat,x,y,z,w,h,angle)
 }
 // Behind the normal broadcast lens. A separate fence group lets the
 // reverse angle look toward the near baseline without blocking live play.
 if(park){
  const trail=park===3?plate('trail',urls.trail):null
  if(trail){
   trail.wrapS=T.MirroredRepeatWrapping;trail.colorSpace=T.NoColorSpace
   // Both ends share one shader. Keep each texture reachable at disposal.
   skyU.northEnd={value:pano};skyU.southEnd={value:trail}
  }
  return parkCourt({arena,fix,mesh,wind,pano,skyU,put,sign,stage,schoolSide:park===2,trail})
 }
 const reverse=new T.Group(),posts=new Fixtures()
 arena.add(reverse)
 const rearWidth=index===0?52.45:18.34,rx=index===0?-17.48:0
 const rearWind=wind.clone()
 rearWind.repeat.x=rearWidth/9;rearWind.needsUpdate=true
 const backMat=new T.MeshBasicMaterial({map:rearWind,side:T.DoubleSide})
 reverse.add(put(backMat,rx,1.42,18.4,rearWidth,2.84,P))
 const span=index===0?18:6
 for(let j=0;j<=span;j++){
  const x=rx+rearWidth*(.5-j/span)
  posts.rod(0x1c2b39,x,0,18.454,x,3.67,18.454,.046)
 }
 posts.rod(0x212d3a,rx-rearWidth*.5,3.64,18.454,rx+rearWidth*.5,3.64,18.454,.045)
 posts.rod(0x293448,rx-rearWidth*.5,2.81,18.397,rx+rearWidth*.5,2.81,18.397,.035)
 const rearMesh=mesh.clone()
 rearMesh.repeat.set(rearWidth*1.03,.76);rearMesh.needsUpdate=true
 reverse.add(put(new T.MeshBasicMaterial({map:rearMesh,side:T.DoubleSide,transparent:true,opacity:.62}),rx,3.229,18.434,rearWidth,.835,P))
 reverse.add(posts.build())
 reverse.visible=false
 if(index===0)return schoolCourt({arena,fix,mesh,pano,skyU,put,sign,linkMat,stage,reverse})
 const label=lettering(stage.banner,'#f3f7ff',false,1600,180)
 const team=lettering('SECRET STICK','#f1f7fe',true,1280,180)
 const brand=lettering('SST','#f3f7ff',true,576,176)
 const courtNum=lettering('0'+(index+1),'#ffffff',false,220,200)
 const banner=canvasTexture(128,256,(c,w,h)=>{
  c.fillStyle=stage.accent;c.fillRect(0,0,w,h)
  c.translate(64,162)
  logo(c,0,-6,43,'#fff')
  c.fillStyle='#fff'
  for(let i=-1;i<2;i++){c.beginPath();c.moveTo(i*21-10,-53);c.lineTo(i*21+3,-146+(i*i*28));c.lineTo(i*21+4,-54);c.fill()}
 })
 for(const s of [-1,1]){
  const z=18.45*s,angle=s===-1?0:P
  if(s<0){
  put(fenceMat,0,1.25,z,25,2.5,angle)
  put(linkMat,0,3.03,z,25,1.18,angle)
  fix.rod(trim,-12.5,3.614,z,12.5,3.614,z,.036)
  fix.rod(edges,-12.5,2.41,z,12.5,2.41,z,.043)
  for(let i=-5;i<=5;i++)fix.rod(edges,i*2.5,0,z,i*2.5,3.64,z,.043)
  sign(label,0,1.329,z-.11*s,7.4,.86,.94,angle)
  sign(brand,0,.606,z-.12*s,1.483,.438,.85,angle)
  for(let u of [-1,1]){
   sign(team,u*7.44,1.31,z-.111*s,4.18,.703,.77,angle)
   fix.block(stage.accent,u*4.29,1.29,z-.086*s,.058,1.07,.04)
   fix.block(stage.accent,u*10.33,1.56,z-.066*s,.89,.82,.07)
   sign(courtNum,u*10.33,1.56,z-.138*s,.698,.688,1,angle)
   const px=u*9.37
   fix.rod(trim,px,0,z,px,5.215,z,.032)
   fix.rod(trim,px,5.164,z,px+u*.93,5.164,z,.019)
   sign(banner,px+u*.47,4.102,z-s*.16,.899,2.05,1,angle)
  }
  }
  const x=9.16*s
   put(fenceMat,x,1.094,0,36.88,2.18,-P/2*s)
   put(linkMat,x,2.86,0,36.88,1.43,-P/2*s)
   fix.rod(edges,x,3.59,-18.45,x,3.59,18.45,.047)
  for(let i=-6;i<=6;i++)fix.rod(edges,x,0,i*3.075,x,3.61,i*3.075,.037)
  for(let z of [-11,0,11])sign(team,x-.07*s,1.17,z,4,.607,.84,-P/2*s)
 }
 const floorLogo=lettering('SECRET STICK TENNIS','#edfaff',true,1976,156)
 const decal=sign(floorLogo,0,.018,-14.62,8.07,.802,.78)
 decal.rotation.x=-P/2;decal.renderOrder=1
 const fixtures=fix.build();arena.add(fixtures)
 // Subtle lens blooms at the throw lights at dusk.
 const bloom=canvasTexture(256,256,(c,w)=>{
  const g=c.createRadialGradient(128,128,0,128,128,w*.5)
  g.addColorStop(0,'#ffffff');g.addColorStop(.1,'#b9deffff');g.addColorStop(.22,'#91c5ff90');g.addColorStop(.6,'#65c7ff1f');g.addColorStop(1,'#1d65ff00')
  c.fillStyle=g;c.fillRect(0,0,256,256)
 })
 const lampMat=new T.SpriteMaterial({map:bloom,blending:T.AdditiveBlending,depthWrite:false,opacity:night?.97:.32})
 for(const side of [-1,1]){
  for(let z of [-15.8,-7.1]){
   const lamp=new T.Sprite(lampMat);lamp.position.set(side*8.58,8.09,z)
   lamp.scale.setScalar(night?4.45:2.75);arena.add(lamp)
  }
  if(night){
   const x=side*6.5
   fix.rod(0x243655,x,0,-18.35,x,5.27,-18.35,.061)
   fix.block(0x132941,x,5.29,-18.35,1.43,.471,.315)
   for(let j=-1;j<=1;j++)fix.block(0xe7ffff,x+j*.47,5.27,-18.162,.429,.32,.17)
   const lamp=new T.Sprite(lampMat);lamp.position.set(x,5.26,-17.974);lamp.scale.setScalar(4.41);arena.add(lamp)
  }
 }
 if(fix.list.length)arena.add(fix.build())
 const pos=vec(0,0,0)
 function track(cam,close=false){
  skyU.eye.value=cam.userData.eyeView||close&&(cam.position.y<2.16||Math.abs(cam.matrixWorld.elements[10])<.72)?1:0
  reverse.visible=close&&cam.position.z<18.34
  const off=cam.matrixWorld.elements[10]>=0?-1:1
  pos.set(0,1.32,18.4*off).project(cam)
  skyU.base.value=Math.min(.89,pos.y*.5+.5-.022)
  skyU.h.value=Math.max(.235,(1-skyU.base.value)*1.43)
  skyU.width.value=Math.min(.958,Math.max(.45,cam.aspect*.542))
  skyU.pan.value=Math.min(.024,Math.max(-.024,cam.position.x*-.0041))
 }
 return {arena,track}
}


// Degheri's sixth court looks onto the glass front of the sports building.
// The neighbouring court is part of the scene, not a reflection of the match.
function schoolCourt({arena,fix,mesh,pano,skyU,put,sign,linkMat,stage,reverse}){
 const adjacent=new T.Group(),neighbor=new Fixtures()
 buildNet(adjacent,neighbor,stage.accent)
 adjacent.add(neighbor.build());adjacent.position.x=-17.48;arena.add(adjacent)
 const other=adjacent.clone();other.position.x=-34.96;arena.add(other)
 const z=-18.34
 const charcoal=0x222637,iron=0x151922,silver=0xaab3ba,cream=0xe2e2de
 const tarpaulin=canvasTexture(2048,384,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#555456');g.addColorStop(.22,'#43454b');g.addColorStop(.87,'#36393e');g.addColorStop(1,'#292f36')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.lineWidth=1.25
  for(let j=0;j<w;j+=7){
   c.strokeStyle='#11132030'
   c.beginPath();c.moveTo(j,0);c.lineTo(j-37,h);c.stroke()
  }
  c.globalAlpha=.071
  for(let i=0;i<39;i++){
   const x=(i*719)%w,angle=Math.cos(i*10)*89
   c.fillStyle=i%2?'#eaf4fa':'#030814'
   c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x+angle*.17,h*.34,x+angle,(i%3+1)*h*.29)
   c.quadraticCurveTo(x+angle*.49,h*.42,x+(i%5)*6,0);c.fill()
  }
  c.globalAlpha=1
  for(let j=0;j<6;j++){
   const x=j*w/6
   c.fillStyle='#34363e';c.fillRect(x,0,3.5,h)
   c.fillStyle='#919291';c.fillRect(x,0,1,h)
   for(let y=8;y<h;y+=31){c.fillStyle='#999fa2';c.fillRect(x+6,y,3,2)}
  }
 })
 const scMark=canvasTexture(480,512,(c,w,h)=>{
  emblem(c,'broncos',w/2,h/2,370,486,'#ba303c')
 })
 const cloth=new T.MeshBasicMaterial({map:tarpaulin,side:T.DoubleSide})
 const count=(s)=>canvasTexture(768,148,(c,w,h)=>{
  c.fillStyle='#ece6d9';c.textAlign='center';c.textBaseline='middle'
  c.font='800 105px Body,Arial,sans-serif';c.fillText(s,w/2,h/2)
 })
 for(let i=0;i<3;i++){
  const x=-17.48*i
  put(cloth,x,1.59,z,17.49,3.08)
  sign(scMark,x,1.606,z+.041,2.24,2.36,.88)
  sign(count('COURT '+(6-i)),x-5.85,2.785,z+.05,2.31,.49,.91)
  for(let k=0;k<6;k++){
   const a=x+8.74-k*17.48/6
   fix.rod(charcoal,a,0,z-.05,a,3.23,z-.05,.048)
   fix.rod(silver,a,3.115,z,a,3.158,z,.05)
  }
 }
 fix.rod(charcoal,-43.7,3.14,z,8.9,3.14,z,.035)
 fix.rod(iron,-43.7,.052,z,8.9,.052,z,.046)
 // The orbiting replay can see across Courts 5 and 4 to the perimeter.
 for(const half of [-1,1])put(cloth,-43.7,1.59,half*9.17,18.34,3.08,P/2)
 for(let j=0;j<=12;j++)fix.rod(iron,-43.64,0,z+j*36.68/12,-43.64,3.15,z+j*36.68/12,.039)
 fix.rod(iron,-43.68,3.14,z,-43.68,3.14,18.34,.038)
 // Structural wall in shadow behind the single boundary fence on the right.
 const stucco=canvasTexture(1792,560,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#dda085');g.addColorStop(.32,'#b17c6f');g.addColorStop(.79,'#8b6664');g.addColorStop(1,'#64505a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.fillStyle='#260e2338'
  for(let x=0;x<w;x+=278)c.fillRect(x,0,1.8,h)
  for(let y=42;y<h;y+=132)c.fillRect(0,y,w,1.9)
  for(let j=0;j<4;j++){
   const x=498+j*486
   c.fillStyle='#5f3f4a70';c.fillRect(x,0,31,h)
   c.fillStyle='#cf9584';c.fillRect(x+31,0,53,h)
   if(j===0){
    c.fillStyle='#332d3c';c.fillRect(x+113,8,278,123)
    c.fillStyle='#536274';c.fillRect(x+120,15,265,113)
    for(let u=0;u<4;u++){c.fillStyle='#362b38';c.fillRect(x+116+67*u,13,4,113)}
   }
  }
 })
 put(new T.MeshBasicMaterial({map:stucco,side:T.DoubleSide}),11.05,6.85,-1.65,44.4,13.7,-P/2)
 fix.block(0x936258,11.19,6.9,-23.84,.32,13.8,.13)
 fix.block(0x633f42,11.12,13.694,-1.65,.25,.17,44.4)
 const sx=8.79
 mesh.wrapT=T.RepeatWrapping;mesh.repeat.set(24,2.55)
 linkMat.opacity=.83
 put(linkMat,sx,1.793,0,36.69,3.57,-P/2)
 for(let i=0;i<13;i++){
  const t=z+3.057*i
  fix.rod(iron,sx,0,t,sx,3.63,t,.04)
  fix.rod(charcoal,sx,3.57,t,sx,3.64,t,.058)
 }
 for(let y of [.072,3.614])fix.rod(iron,sx,y,z,sx,y,18.36,.042)
 for(let [x,sgn] of [[-8.66,-1],[9.37,1],[-26.31,-1]]){
  for(let t of [-15.95,-8.37,0,8.8,16.2]){
   if(sgn<0&&t!==0&&Math.abs(t)<14)continue
   fix.rod(iron,x,0,t,x,8.45,t,.062,10)
   fix.rod(charcoal,x,8.37,t,x-sgn*1.19,8.37,t,.069)
   fix.block(iron,x-sgn*1.24,8.4,t,.824,.134,.614)
   fix.block(0x435064,x-sgn*1.24,8.319,t,.706,.059,.506)
   fix.block(iron,x,.154,t,.245,.306,.245)
   if(sgn===-1){
    fix.rod(charcoal,x,8.37,t,x-1.02,8.37,t,.069)
    fix.block(iron,x-1.24,8.4,t,.823,.131,.62)
   }
  }
 }
 // Black bench and an empty folding umpire chair between courts 5 and 6.
 for(let t of [-3.67,4.68]){
  const x=-8.04
  for(let j=0;j<4;j++)fix.block(0x292f32,x-.121*j,.49,t,.108,.067,2.45)
  for(let j=0;j<3;j++)fix.block(0x292e32,x-.46-.036*j,.599+j*.135,t,.068,.115,2.44,0,0,.17)
  for(let s of [-1,1]){
   const d=t+s*.95
   fix.rod(iron,x-.055,.029,d,x-.076,.46,d,.049)
   fix.rod(iron,x-.412,.013,d,x-.533,.961,d,.043)
   fix.rod(iron,x-.46,.42,d,x,.42,d,.05)
  }
  fix.block(0x656371,x-.453,.014,t-.1,.876,.013,2.56)
 }
 for(let s of [-1,1]){
  let t=s*.39-.61
  fix.rod(silver,-7.33,0,t,-7.96,2.21,t,.036)
  fix.rod(silver,-8.71,0,t,-8.27,2.21,t,.035)
  fix.rod(cream,-7.95,2.204,t,-8.27,2.213,t,.038)
  fix.rod(cream,-7.63,1,t,-8.5,1,t,.027)
  for(let x of [-7.33,-8.71])fix.drop(iron,x,.069,t,.079,.079,.069)
 }
 for(let j=0;j<8;j++)fix.block(cream,-7.417-j*.069,.244*(j+1),-.61,.194,.045,.843)
 fix.block(0x4e515a,-8.14,2.067,-.61,.603,.081,.793)
 fix.block(0x353641,-8.382,2.302,-.61,.08,.521,.818)
 fix.bag(-8.34,1.27,0xcb2227,true);fix.bag(-7.98,1.39,0x151d31);fix.bag(-7.42,1.72,0xaf2436)
 fix.bag(8.23,-5.94,0x1d344e);fix.bag(8.18,-4.44,0x421d38,true);fix.bag(8.06,4.23,0x141a29)
 for(const [x,t] of [[-7.62,1],[-7.2,2.29],[8.11,-3.17],[8.14,-3.58],[8.38,3.38]])fix.bottle(x,0,t,0xb5cedc)
 for(let [x,t] of [[-7.49,1],[-7.78,1.14],[-7.6,.982],[-7.78,.913],[-7.69,1.104]])fix.drop(0xdfed22,x,.047,t,.047,.047,.047)
 arena.add(fix.build())
 pano.wrapS=T.MirroredRepeatWrapping;pano.anisotropy=12
 const point=vec(0,0,0)
 function track(cam,close=false){
  skyU.eye.value=cam.userData.eyeView||close&&(cam.position.y<2.16||Math.abs(cam.matrixWorld.elements[10])<.72)?1:0
  reverse.visible=close&&cam.position.z<18.34
  const facing=cam.matrixWorld.elements[10]
  point.set(0,2.96,facing>=0?z:-z).project(cam)
  const base=skyU.base.value=Math.min(.941,.5+.5*point.y)
  skyU.h.value=Math.max(.16,(1.-base)*1.084)
  skyU.width.value=Math.max(.36,Math.min(1.76,1.188*cam.aspect/1.777))
  skyU.pan.value=-.023-point.x*.5*skyU.width.value
  if(close){
   skyU.width.value=Math.max(.26,Math.min(.91,cam.aspect*cam.fov*.008))
   skyU.pan.value=Math.max(-.071,Math.min(.071,-point.x*.38*skyU.width.value))
  }
 }
 return {arena,track}
}


// Four parallel courts facing Garden Street and a pair against the trees
// at Encinal. Both enclosures sit in world space so every line and
// adjacent net shares the same vanishing point in replays.
function parkCourt({arena,fix,mesh,wind,pano,skyU,put,sign,stage,schoolSide:encinal,trail}){
 const river=!!trail
 const spacing=18.25,back=18.35,a=(river?-.5:-1.5)*spacing,b=(river?1.5:encinal?.5:2.5)*spacing
 const mid=(a+b)*.5,span=b-a,iron=river?0x131e27:encinal?0x707c87:0x142d28
 const rear=new T.Group(),fence=new Fixtures()
 arena.add(rear)
 for(const lane of river?[1]:encinal?[-1]:[-1,1,2]){
  const side=new T.Group(),kit=new Fixtures()
  buildNet(side,kit,stage.accent)
  side.add(kit.build());side.position.x=lane*spacing
  arena.add(side)
 }
 const chain=(x,z,w,h,angle=0)=>{
  const t=mesh.clone()
  t.repeat.set(w/1.27,h/1.27);t.wrapT=t.wrapS=T.RepeatWrapping;t.needsUpdate=true
  const wire=new T.MeshBasicMaterial({map:t,transparent:true,opacity:river?.35:encinal?.49:.58,depthWrite:false,side:T.DoubleSide})
  return put(wire,x,h*.5,z,w,h,angle)
 }
 const end=(z,posts,group)=>{
  const n=Math.round(span/3.04)
  const h=3.61
  group.add(chain(mid,z,span,h))
  for(let i=0;i<=n;i++){
   const x=a+span*i/n
   posts.rod(iron,x,0,z,x,h+.038,z,.044)
   posts.rod(iron,x,h,z,x,h+.067,z,.052)
  }
  for(const y of [.05,h])posts.rod(iron,a,y,z,b,y,z,.037)
  if(encinal||river){
   const screen=wind.clone()
   screen.repeat.x=span/9;screen.needsUpdate=true
   const cloth=put(new T.MeshBasicMaterial({map:screen,side:T.DoubleSide,transparent:river,opacity:river?.88:1}),mid,river?1.88:1.31,z-Math.sign(z)*.029,span,river?3.18:2.43)
   if(river){
    // Slack dark screens with a shallow scallop between cable ties.
    cloth.geometry.dispose()
    const sheet=cloth.geometry=new T.PlaneGeometry(span,3.19,144,3)
    const pos=sheet.attributes.position
    for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i)
     pos.setY(i,y+(.65-y*.39)*.086*Math.cos(x*P*2/6.083))
    }
   }
   group.add(cloth)
  }
 }
 const front=new T.Group(),north=new Fixtures()
 end(-back,north,front);end(back,fence,rear)
 front.add(north.build());arena.add(front)
 for(const x of [a,b]){
  chain(x,0,back*2,3.62,P/2)
  for(let j=-6;j<=6;j++)fix.rod(iron,x,0,j*back/6,x,3.66,j*back/6,.043)
  for(const y of [.05,3.61])fix.rod(iron,x,y,-back,x,y,back,.041)
  if(encinal||river){
   const screen=wind.clone();screen.repeat.x=4;screen.needsUpdate=true
   put(new T.MeshBasicMaterial({map:screen,side:T.DoubleSide}),x-Math.sign(x)*.03,river?1.88:1.31,0,back*2,river?3.23:2.43,P/2)
  }
 }
 if(river){
  const x=spacing*.5
  // A divider between the two courts, with a short dark valance
  // that still leaves the doubles rally next door visible.
  const divider=chain(x,0,back*2,3.62,P/2)
  divider.material.opacity=.22
  for(let j=-6;j<=6;j++)fix.rod(iron,x,0,j*back/6,x,3.64,j*back/6,.034,7)
  for(let y of [.049,3.593])fix.rod(iron,x,y,-back,x,y,back,.033,7)
  const screen=wind.clone();screen.repeat.x=4;screen.needsUpdate=true
  put(new T.MeshBasicMaterial({map:screen,side:T.DoubleSide,transparent:true,opacity:.35,depthWrite:false}),x+.027,.501,0,back*2,.917,P/2)
  // The four regulars leave their gear by the centre divider. Both
  // speakers face out along the benches, well outside the doubles alley.
  for(const side of [-1,1]){
   const z=side*4.76,seat=x+.635,tint=side>0?0x50ebdd:0xff994e
   fix.block(0x273448,seat,.48,z,.536,.078,2.46)
   for(const dz of [-.92,.92]){
    fix.block(iron,seat,.241,z+dz,.364,.474,.078)
    fix.rod(iron,seat-.246,.441,z+dz,seat-.266,.908,z+dz,.034)
   }
   for(const h of [.674,.829])fix.block(0x273448,seat-.261,h,z,.062,.102,2.45)
   fix.speaker(seat+.079,.519,z+.118*side,tint)
   fix.bag(seat,z+1.57*side,side>0?0xd3442d:0x317fcb,true)
   fix.bag(seat+.519,z-.504*side,side>0?0x224ca6:0xe3ab2a)
   fix.bottle(seat+.093,.519,z-.514*side,0xdce4e7)
   fix.bottle(seat+.054,.519,z+.738*side,tint)
   // A folded towel over the bench, with a contrasting edge stripe.
   fix.block(0xfbf6ea,seat+.072,.553,z-.94*side,.458,.072,.309)
   fix.block(tint,seat+.075,.591,z-1.031*side,.458,.006,.036)
   fix.block(0xdbe6f2,seat+.299,.435,z-.94*side,.032,.265,.309)
   const bagZ=z+1.52*side
   for(let j=0;j<2;j++){
    const gripZ=bagZ+side*(j?.147:-.089)
    fix.rod(0x1b2435,seat,.724,gripZ,seat+.076,.942,gripZ+.036,.015)
    fix.rod(j?0xfaf8e7:0x21273b,seat+.076,.942,gripZ+.036,seat+.142,1.12,gripZ+.061,.022)
   }
   for(let j=0;j<3;j++)fix.drop(0xd7e735,seat+.49+.06*Math.sin(6*j),.037,z-.87*side+j*.136,.037,.037,.037)
  }
  for(let s of [-1,1]){
   const x=b+9,z=13*s
   fix.rod(iron,x,0,z,x,3.55,z,.077,9)
   fix.block(0xbad0d5,x,3.49,z-.42*s,1.79,1.05,.069)
   fix.block(0xea743d,x,3.05,z-.72*s,.503,.058,.477)
  }
 }
 // Concrete footings and the low-profile rectangular light heads.
 const pole=encinal?0x798698:0x171e27
 function light(x,z,arms){
  const top=river?5.67:encinal?9.8:10.09
  fix.rod(0xa6acaa,x,.01,z,x,.71,z,.206,9)
  fix.rod(pole,x,.65,z,x,top,z,.073,9)
  for(let j=0;j<arms;j++){
   const turn=j*P*2/arms+P/4
   const u=x+.56*Math.cos(turn),v=z+.56*Math.sin(turn)
   fix.rod(pole,x,top-.21,z,u,top-.05,v,.039)
   fix.block(0x222d39,u,top,v,.617,.117,.365,-.11,turn,0)
   fix.block(0x879295,u,top-.058,v,.53,.025,.297,-.11,turn,0)
  }
 }
 if(!encinal){
  for(let i=river?0:-1;i<=(river?2:3);i++){
   const x=(i-.5)*spacing
   light(x,0,river||i===-1||i===3?2:4)
   for(const s of [-1,1])light(x,s*(river?11:11.71),2)
  }
  // A narrow hedge along the perimeter, immediately outside the mesh.
  const leaves=canvasTexture(2048,132,(g,w,h)=>{
   let seed=17
   const next=()=>((seed=(seed*16807)%2147483647)/2147483647)
   const grad=g.createLinearGradient(0,0,0,h)
   grad.addColorStop(0,'#457945');grad.addColorStop(1,'#132f2d')
   g.fillStyle=grad;g.fillRect(0,36,w,h)
   for(let j=0;j<12400;j++){
    const x=next()*w,y=14+next()*119+8*Math.sin(x*.032)*Math.cos(x*.163)
    const hue=89+next()*52,l=12+next()*29+Math.max(0,24-y*.48)
    g.fillStyle='hsl('+hue+' 34% '+l+'%)'
    g.beginPath();g.ellipse(x,y,1.1+next()*3.2,2.1+next()*4.2,next()*P,0,P*2);g.fill()
   }
  })
  leaves.wrapS=T.RepeatWrapping;leaves.repeat.x=5
  for(const s of [-1,1]){
   const hedge=put(new T.MeshBasicMaterial({map:leaves,alphaTest:.42,side:T.DoubleSide}),mid,.61,s*(back+.37),span+4,1.26)
   if(s>0)rear.add(hedge);else front.add(hedge)
  }
 }else{
  for(const x of [a,-spacing*.5,b]){
   for(const z of [-12.92,1.19,12.64])light(x-.288,z,x===-spacing*.5?2:1)
  }
  // Entrance at the corner, a green rules panel and the metal gate.
  const door=b-1.51
  for(const x of [door-.767,door-.659,door+.653,door+.767])fix.rod(iron,x,0,-back+.091,x,3.74,-back+.091,.043)
  for(const y of [.12,1.34,3.55])fix.rod(iron,door-.711,y,-back+.091,door+.711,y,-back+.091,.041)
  const plate=canvasTexture(384,242,(c,w,h)=>{
   c.fillStyle='#135d4d';c.fillRect(0,0,w,h);c.lineWidth=6;c.strokeStyle='#cfebd0';c.strokeRect(8,8,w-16,h-16)
   c.fillStyle='#f4ffea';c.font='italic 800 35px Game,sans-serif';c.textAlign='center'
   c.fillText('ENCINAL PARK',192,66);c.fillText('TENNIS COURTS',192,112)
   for(let j=0;j<7;j++)c.fillRect(47,141+j*10,278-(j%3)*32,3)
  })
  sign(plate,door,2.94,-back+.156,1.23,.791)
  fix.block(0xf7f7f6,door,1.86,-back+.175,.42,.527,.018)
  fix.rod(0x84858a,door-.992,0,-back-.32,door-.992,1.153,-back-.32,.385,9)
  fix.drop(0x2b3f42,door-.992,1.122,-back-.32,.293,.326,.29)
  // Basketball hoop beyond the dividing windscreen.
  fix.rod(0x656d6f,5,0,-back-2,5,3.42,-back-2,.063)
  fix.drop(0xe7f5eb,5,3.395,-back-1.97,.85,.493,.041)
  fix.block(0x874834,5,3.05,-back-1.733,.53,.065,.42)
  for(const s of [-1,1]){
   fix.block(0x8b9283,-9.1,.461,s*14.5,2.17,.079,.412)
   for(const r of [-.71,.71])fix.block(iron,-9.1+r,.226,s*14.5,.088,.48,.281)
  }
 }
 rear.add(fence.build());arena.add(fix.build())
 pano.wrapS=T.MirroredRepeatWrapping
 const point=new T.Vector3()
 // Project the base and top of the painted street panorama through the
 // same camera. The scene stays attached to the fence during a pan.
 function track(cam,close=false){
  skyU.eye.value=cam.userData.eyeView||close&&(cam.position.y<2.16||Math.abs(cam.matrixWorld.elements[10])<.72)?1:0
  rear.visible=close&&cam.position.z<back
  front.visible=cam.position.z> -back
  const facing=cam.matrixWorld.elements[10]>=0?-1:1
  const south=river&&facing>0
  if(river)skyU.sky.value=south?trail:pano
  const base=point.set(0,south?.14:-.082,back*facing).project(cam)
  const x=.5*base.x,low=.5+.5*base.y
  const top=point.set(0,south?11.32:river?16.32:encinal?14.8:13.84,back*facing).project(cam)
  skyU.base.value=low
  skyU.h.value=Math.max(.19,.5+.5*top.y-low,(1-low)*1.035)
  skyU.width.value=Math.min(1.22,Math.max(.23,cam.aspect/skyU.h.value*.378))
  if(river){
   skyU.width.value=Math.min(.998,skyU.width.value)
   const space=.499-skyU.width.value*.5
   skyU.pan.value=-.07+Math.max(-space,Math.min(space,-x*skyU.width.value))
  }else skyU.pan.value=-x*skyU.width.value+(encinal?-.029:.007)
 }
 return {arena,track}
}
