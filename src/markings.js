import * as T from 'three'
import {emblem,maker} from './brands.js'
import {GRIP_START} from './gear.js'
import {fork} from './moulds.js'
// All views share the lettering that follows the outer beam,
// including the fillets and the string channel, on both sides of the hoop.
const legends={
 vcore:['YONEX','#ffe3a4',.122,.0141],
 speed:['HEAD','#a5a6ae',.102,.0141],
 gravity:['HEAD','#a59472',.094,.012],
 legend:['HEAD','#937c54',.109,.012],
 tf40:['FOAM INSIDE','#383934',.074,.0062],
 prostaff:['PRO STAFF 97','#57585d',.091,.007],
 blade:['BLADE','#072d31',.084,.008],
 percept:['YONEX','#ea6c72',.089,.0078],
 mizuno:['ACROSTRIKE','#f32648',.111,.011],
 aero:['Babolat','#16191d',.097,.016]
}
function decal(w,h,paint,geo){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const ctx=c.getContext('2d')
 ctx.textAlign='center';ctx.textBaseline='middle'
 paint(ctx,w/2,h/2)
 const map=new T.CanvasTexture(c)
 map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
 return new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}))
}
function nameOnRim(g,side){
 const [name,color,w,h]=legends[g.mould]
 const geo=new T.PlaneGeometry(w,h,60,8),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const y=pos.getX(i)*side+(g.mould==='speed'?.09:g.mould==='aero'?.078:g.mould==='vcore'?-.018:0)
  const z=pos.getY(i),u=y/g.half
  const dy=.0001,dx=g.width(u+dy)-g.width(u-dy)
  const nz=z/(g.section((1-u)*.461)*.0005)
  const x=g.width(u)+(1+Math.sqrt(Math.max(.03,1-nz*nz)))*g.rim*.5*Math.hypot(1,dx/(dy*g.half*2))
  pos.setXYZ(i,side*(x+.00174),g.center+y,z)
 }
 return decal(512,80,(c,x,y)=>{
  c.fillStyle=color
  if(name==='HEAD')headType(c,498,70)
  else if(name==='YONEX'){
   emblem(c,'yonex',67,y,116,60,color)
   word(c,name,318,y,361,60,'900 80px Arial')
  }else word(c,name,x,y,493,65,name==='ACROSTRIKE'?'italic 800 80px Arial':'900 80px Arial')
 },geo)
}
// Cap shape, insert, relief and orientation come from the handle-end
// photographs. Don't imply a grip size with the molded size numbers.
const caps={
 yonex:['#007f50','#005729','#f6f4f3',59,107,0],
 head:['#252628','#080a10','#ced1d8',96,90,0],
 wilson:['#202029','#d62735','#101119',105,91,0],
 tecnifibre:['#1d1c1f','#eceef1','#132374',104,78,Math.PI/2],
 babolat:['#18181b','#131419','#dde0e7',117,70,0],
 mizuno:['#191b21','#073573','#d9dcdf',114,47,Math.PI/2],
}
function buttCap(g){
 const key=maker(g),[ring,inside,mark,w,h,rot]=caps[key]
 const geo=new T.CircleGeometry(.01928,8,Math.PI/8)
 const cap=decal(200,200,(c,x,y)=>{
  function plate(r,fill,stroke,line=2){
   c.beginPath()
   if(key==='head'&&r<94)c.ellipse(x,y,r*.98,r*.95,0,0,2*Math.PI)
   else for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI/4
    c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
   }
   c.closePath();c.fillStyle=fill;c.fill()
   c.lineWidth=line;c.strokeStyle=stroke;c.stroke()
  }
  plate(100,ring,'#161822')
  plate(84,'#121419','#f1fcff3f',1.8)
  const reflect=c.createLinearGradient(0,7,90,192)
  reflect.addColorStop(0,key==='yonex'?'#0aaf73':inside)
  reflect.addColorStop(.62,inside)
  reflect.addColorStop(1,ring)
  plate(key==='tecnifibre'?67:79,reflect,'#0a0d11aa',3)
  if(key!=='head'){
   c.save();c.translate(x,y);c.rotate(rot);c.fillStyle='#121318';c.fillRect(-7,68,14,9);c.restore()
  }
  c.shadowOffsetY=2;c.shadowBlur=2;c.shadowColor='#0006'
  emblem(c,key,x,y,w,h,mark,key==='tecnifibre'?'#dd0920':mark,rot)
 },geo)
 cap.rotation.x=Math.PI/2
 cap.position.y=GRIP_START-.0003
 return cap
}
const collar={
 vcore:[.145,.0158,.0091,'#f5cb8a'],
 percept:[.142,.011,.0064,'#263d3b'],
 speed:[.145,.011,.0098,'#edeef2'],
 gravity:[.143,.0101,.0082,'#ceed5d'],
 legend:[.145,.0126,.0108,'#d3b667'],
 tf40:[.144,.0144,.0104,'#faf9f5'],
}
function throatLogo(g,face){
 const [at,w,h,ink]=collar[g.mould]
 const geo=new T.PlaneGeometry(w,h,10,8),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i)*face,y=pos.getY(i)+at
  const ref=fork(g,(y-.136)/(g.center-g.half*.564-.136))
  const power=g.mould==='tf40'?.68:.914
  const t=(y-.139)/.007,body=.0138-.0028*Math.min(1,t)
  const z=Math.max(body*Math.sqrt(Math.max(0,1-(x/.0149)**2)),ref.z*Math.pow(Math.max(0,1-Math.pow(Math.abs((Math.abs(x)-ref.x)/ref.radius),2/power)),power*.5))
  pos.setXYZ(i,x,y,(z+.00042)*face)
 }
 return decal(172,104,(c,x,y)=>maker(g)==='yonex'?emblem(c,'yonex',x,y,100,164,ink,ink,-Math.PI/2):emblem(c,maker(g),x,y,164,100,ink),geo)
}
// Frame decals follow the narrow fork rather than hovering on a flat
// card. Keep lettering proportions independent of fonts used in the UI.
function word(c,title,x,y,w,h,style='700 84px Arial',tracking=0){
 c.save()
 c.textAlign='left';c.textBaseline='alphabetic';c.font=style
 const m=c.measureText(title),asc=m.actualBoundingBoxAscent,desc=m.actualBoundingBoxDescent
 const width=tracking?Array.from(title).reduce((r,s)=>r+c.measureText(s).width,0)+tracking*(title.length-1):m.width
 c.translate(x-w/2,y-h/2)
 c.scale(w/Math.max(width,1),h/Math.max(asc+desc,1))
 if(!tracking)c.fillText(title,0,asc)
 else{
  let offset=0
  for(const s of title){
   c.fillText(s,offset,asc)
   offset+=c.measureText(s).width+tracking
  }
 }
 c.restore()
}
function headType(c,w,h){
 c.save();c.translate(256-w/2,40-h/2);c.scale(w/456,h/72)
 c.fill(new Path2D('M0 0 H31 V25 H75 V0 H106 V72 H75 V46 H31 V72 H0 Z M116 0 H214 V18 H147 V27 H207 V44 H147 V54 H213 V72 H116 Z M217 72 L260 0 H301 L344 72 H307 L301 60 H257 L251 72 Z M266 43 H292 L279 17 Z M348 0 H413 C440 0 456 11 456 36 C456 62 440 72 413 72 H348 Z M379 19 V53 H405 Q425 53 425 36 Q425 19 405 19 Z'),'evenodd')
 c.restore()
}
function stamp(gear,side,face=1){
 const c=document.createElement('canvas');c.width=512;c.height=84
 const ctx=c.getContext('2d')
 const colors={prostaff:'#47484d',vcore:'#ffe5a0',tf40:side>0?'#f3f3f5':'#616269',legend:'#d0ac63',speed:'#eae8e5',aero:'#13151a',gravity:side>0?'#eef6ff':'#aa9976',blade:'#051f29',percept:'#aa2739',mizuno:'#ebe4e7'}
 ctx.fillStyle=colors[gear.mould]
 switch(gear.mould){
  case 'vcore':
   if(side>0){
    word(ctx,'VCORE',196,42,327,52,'500 80px Arial',4)
    word(ctx,'98',407,55,61,27)
    ctx.fillStyle='#94dfce';ctx.fillRect(463,0,8,84)
   }else{
    emblem(ctx,'yonex',72,42,86,46,ctx.fillStyle)
    word(ctx,'YONEX',303,42,351,45,'900 80px Arial')
   }
   break
  case 'speed':
   if(side>0){
    word(ctx,'SPEED',184,42,276,29,'500 80px Arial',27)
    word(ctx,gear.id===9?'PRO':'MP',409,42,106,28)
   }else headType(ctx,291,41)
   break
  case 'legend':
   if(side>0)word(ctx,'SPEED',102,42,156,21,'400 80px Arial',13)
   else word(ctx,'LEGEND',386,42,196,22,'700 80px Arial',12)
   break
  case 'aero':
   if(side>0)word(ctx,'PURE AERO',245,43,306,37,'italic 700 80px Arial')
   else{
    ctx.transform(1,0,-.67,1,39,0)
    for(const x of [108,254,400])ctx.fillRect(x-39,0,70,84)
   }
   break
  case 'tf40':
   if(side>0)word(ctx,'Tecnifibre',256,42,483,68,'800 80px Arial',-3)
   else{
    word(ctx,'TF-40',191,42,182,20,'400 80px Arial',12)
    ctx.fillStyle='#ed1c34';ctx.fillRect(318,42,41,4);ctx.fillStyle='#142b73';ctx.fillRect(381,42,41,4)
   }
   break
  case 'gravity':
   if(side>0)word(ctx,'GRAVITY',256,41,468,58,'italic 800 80px Arial',-4)
   else headType(ctx,152,24)
   break
  case 'prostaff':
   if(side<0){
    emblem(ctx,'wilson',71,42,110,70,ctx.fillStyle)
    word(ctx,'ilson',307,42,346,70,'900 80px Georgia',-5)
   }else word(ctx,'PRO STAFF 97',256,42,454,38,'800 80px Arial',4)
   break
  case 'blade':
   if(side<0){
    emblem(ctx,'wilson',71,42,110,70,ctx.fillStyle)
    word(ctx,'ilson',307,42,346,70,'900 80px Georgia',-5)
   }else{
    word(ctx,'BLADE',223,42,306,31,'800 80px Arial',13)
    ctx.fillStyle='#c44319';word(ctx,'V9',417,42,45,22)
   }
   break
  case 'mizuno':
   if(side>0){
    word(ctx,'ACROSTRIKE',201,42,351,45,'italic 700 80px Arial',5)
    ctx.fillStyle='#ff2353';word(ctx,'305',438,42,98,43,'italic 700 80px Arial')
   }else{
    emblem(ctx,'mizuno',148,42,102,40,ctx.fillStyle)
    word(ctx,'MIZUNO',293,42,173,25,'italic 700 80px Arial')
   }
   break
  case 'percept':
   if(side<0){
    emblem(ctx,'yonex',95,42,124,66,ctx.fillStyle)
    word(ctx,'YONEX',330,42,317,61,'900 80px Arial')
   }else{
    ctx.fillStyle='#155e5e';word(ctx,'PERCEPT 97',256,42,370,28,'600 80px Arial',15)
   }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})
 const slim=gear.mould==='speed'
 const tall=gear.mould==='tf40'||gear.mould==='blade'||gear.mould==='prostaff'
 const geo=new T.PlaneGeometry(slim?.054:tall?.112:.091,tall?.0124:.0104,56,8)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const y=(slim?.174:.223)+pos.getX(i)*side*face
  const t=(y-.136)/(gear.center-gear.half*.564-.136)
  const ref=fork(gear,t),u=pos.getY(i)/ref.radius
  const exp=gear.mould==='aero'?.74:gear.mould==='blade'||gear.mould==='prostaff'||gear.mould==='tf40'?.68:.914
  const z=ref.z*Math.pow(Math.max(.02,1-Math.pow(Math.abs(u),2/exp)),exp*.5)
  pos.setXYZ(i,side*(ref.x-pos.getY(i)),y,(z+.0004)*face)
 }
 const mesh=new T.Mesh(geo,mat)
 return mesh
}
// Bake all curved surfaces into a single, small, indexed draw. This
// keeps the lettering inexpensive on mobile and aligned at grip rotation.
export function lettering(g){
 const parts=[stamp(g,1),stamp(g,-1),stamp(g,1,-1),stamp(g,-1,-1),nameOnRim(g,1),nameOnRim(g,-1),buttCap(g)]
 const canvas=document.createElement('canvas')
 if(collar[g.mould])parts.push(throatLogo(g,1),throatLogo(g,-1))
 canvas.width=512;canvas.height=parts.reduce((h,p)=>h+p.material.map.image.height+8,4)
 const ink=canvas.getContext('2d')
 const geo=new T.BufferGeometry(),vertices=[],tex=[],indices=[]
 let y=4
 for(const child of parts){
  child.updateMatrix()
  const {geometry,material}=child,src=material.map.image
  ink.drawImage(src,0,y)
  geometry.applyMatrix4(child.matrix)
  const offset=vertices.length/3
  const {position,uv}=geometry.attributes
  for(let k=0;k<position.count;k++){
   vertices.push(position.getX(k),position.getY(k),position.getZ(k))
   tex.push(uv.getX(k)*src.width/canvas.width,1-(y+(1-uv.getY(k))*src.height)/canvas.height)
  }
  for(let k=0;k<geometry.index.count;k++)indices.push(offset+geometry.index.getX(k))
  geometry.dispose();material.map.dispose();material.dispose()
  y+=src.height+8
 }
 geo.setIndex(indices)
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 const map=new T.CanvasTexture(canvas)
 map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})
 return new T.Mesh(geo,mat)
}
