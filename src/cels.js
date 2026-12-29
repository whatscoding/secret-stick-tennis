import * as T from 'three'
import kits from './kitAtlas.js'
import {emblem} from './brands.js'
// Inked views sit on a rounded head. Turn the surface through the space
// between the artist's views so the gaze can follow small changes in play.
const sheets=new Map()
export function texture(name){
 if(!sheets.has(name)){
  const t=new T.TextureLoader().load(globalThis.GAME_ASSETS?.[name]||'../assets/art/'+name+'.webp')
  t.anisotropy=2
  sheets.set(name,t)
 }
 return sheets.get(name)
}
// The front marks that can be read in the group photograph. This decal
// is applied after the yaw reflection, so lettering never reads backwards.
let capBadge
export function badgeMap(){
 if(!capBadge){
  const canvas=document.createElement('canvas')
  canvas.width=128;canvas.height=64
  emblem(canvas.getContext('2d'),'nike',64,32,121,52,'#ffffff')
  capBadge=new T.CanvasTexture(canvas)
  capBadge.anisotropy=2
 }
 return capBadge
}
const noBadge=[0,0,0,0],front=[.5,.901,.235,.062],quarter=[.645,.897,.174,.054]
const lucasFront=[.486,.901,.225,.06],lucasQuarter=[.617,.907,.176,.052]
export function badgeBox(id,angle,alt){
 if(alt||id!==2&&id!==7)return noBadge
 if(angle===0||angle===5)return id===7?lucasFront:front
 return angle===1?(id===7?lucasQuarter:quarter):noBadge
}
export const badgeInk=`
 uniform sampler2D capBadge;
 vec3 capPrint(vec3 rgb,vec2 uv){
   if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return rgb;
   return mix(rgb,vec3(.075,.091,.151),texture2D(capBadge,uv).a);
 }`
const vs=`
  uniform vec2 dimensions;
  uniform float roll;
  uniform float shift;
  uniform vec2 turn;
  uniform float chinDepth;
  varying vec2 tex;
  varying float curvature;
  varying vec3 capNormal;
  void main(){
   tex=uv;
   vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
   vec2 plane=position.xy*dimensions;
   mat2 bank=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
   float bulge=max(0.,1.-dot(position.xy,position.xy)*3.55);
   // The crown, brow and cheekbones are closer to the camera than
   // the ears. Use this same relief when projecting adjacent views.
   float cheek=max(0.,1.-dot(position.xy*vec2(1.7,1.1),position.xy*vec2(1.7,1.1)));
   float nose=max(0.,1.-length((position.xy+vec2(0.,.163))*vec2(5.6,7.1)));
   curvature=.56*bulge+.44*cheek+.121*nose;
   vec3 shell=vec3(plane,.069*curvature);
   shell.xz=mat2(cos(turn.x),-sin(turn.x),sin(turn.x),cos(turn.x))*shell.xz;
   shell.yz=mat2(cos(turn.y),-sin(turn.y),sin(turn.y),cos(turn.y))*shell.yz;
   center.xy+=bank*shell.xy;
   center.x+=shift;
   capNormal=vec3(bank*shell.xy,.021+.081*bulge);
   float bump=.033+shell.z;
   center.z+=bump;
   // Viewed from below, a pitched-back head puts the chin nearer to
   // the lens than the plane through the ears. Correct depth only.
   float chin=max(0.,chinDepth-bump)*smoothstep(.02,.31,-position.y);
   center.xyz*=1.-min(.43,chin/max(.1,-center.z));
   gl_Position=projectionMatrix*center;
  }`
const fs=`
  ${badgeInk}
  uniform vec4 badge;
  uniform float loaded;
  uniform vec4 cell;
  uniform sampler2D sheet;
  uniform vec4 nextCell;
  uniform vec4 nextBadge;
  uniform sampler2D nextSheet;
  uniform vec4 angles;
  uniform vec3 grade;
  uniform vec3 key;
  varying vec2 tex;
  varying float curvature;
  varying vec3 capNormal;
  vec4 ink(sampler2D atlas,vec4 frame,vec4 mark,float flip,float offset){
   vec2 v=tex;
   v.x+=curvature*offset;
   if(flip<0.)v.x=1.-v.x;
   vec4 pigment=texture2D(atlas,frame.xy+frame.zw*clamp(v,0.,1.));
   if(v.x<0.||v.x>1.)pigment.a=0.;
   if(mark.z>.0){
    vec2 badgeUV=(v-mark.xy)/mark.zw;
    if(flip<0.)badgeUV.x*=-1.;
    pigment.rgb=capPrint(pigment.rgb,badgeUV+.5);
   }
   return pigment;
  }
  void main(){
   if(loaded<.5)discard;
   float w=angles.z;
   vec4 pigment=ink(sheet,cell,badge,angles.x,-w*angles.w);
   if(w>0.){
    vec4 other=ink(nextSheet,nextCell,nextBadge,angles.y,(1.-w)*angles.w);
    // As the head turns, expose the ear and temple before the nose.
    // Keep an eye or mouth on one projection at a time. A broad
    // crossfade duplicates these features in a paused close-up.
    float edge=.48+sign(angles.w)*(tex.x-.5)*.49+.09*(tex.y-.5);
    // The back view has no visible eyes. At this boundary move the
    // whole cheek together and keep the silhouette independent of ink.
    if(abs(angles.w)>.29)edge=.46+.083*(tex.y-.5);
    float feather=.032+min(.05,.9*fwidth(tex.x));
    float local=smoothstep(edge-feather,edge+feather,w);
    float alpha=mix(pigment.a,other.a,local);
    pigment.rgb=mix(pigment.rgb,other.rgb,other.a*local/max(.001,alpha));
    pigment.a=mix(pigment.a,other.a,w);
   }
   if(pigment.a<.43)discard;
   vec3 color=pigment.rgb*grade;
   float warm=smoothstep(.035,.24,color.r-color.b)*smoothstep(.2,.62,color.r);
   color+=vec3(.009,.027,.026)*warm;
   vec3 n=normalize(capNormal);
   float direct=dot(n,key);
   float diffuse=smoothstep(-.24,.35,direct);
   float rim=smoothstep(.47,.9,1.-n.z);
   color*=mix(vec3(.795,.708,.807),vec3(1.074,1.037,1.012),diffuse);
   float edge=smoothstep(.425,.72,1.-n.z);
   color+=edge*vec3(.14,.115,.086)*diffuse;
   color*=1.-.114*(1.-smoothstep(.01,.166,tex.y));
   color+=rim*mix(vec3(.044,.067,.105),vec3(.268,.224,.155),diffuse);
   gl_FragColor=vec4(color,1.);
  }`
const dir=new T.Vector3(),up=new T.Vector3(),c=new T.Vector3(),rot=new T.Matrix4()
export function makeCel(actor,stage,alt=false){
 const {d,scaleK}=actor
 const key=d.custom+'Kit',cells=kits[key],sheet=texture(key)
 const cap=d.kit.cap
 const u={capBadge:{value:badgeMap()},badge:{value:new T.Vector4()},shift:{value:0},chinDepth:{value:0},dimensions:{value:new T.Vector2()},cell:{value:new T.Vector4()},sheet:{value:null},roll:{value:0},grade:{value:new T.Color(stage.sun).convertLinearToSRGB().lerp(new T.Color(0xffffff),.49)}}
 u.turn={value:new T.Vector2()}
 u.nextSheet={value:sheet};u.nextCell={value:new T.Vector4()}
 u.nextBadge={value:new T.Vector4()};u.angles={value:new T.Vector4()}
 u.key={value:new T.Vector3()}
 const surface=new T.Mesh(new T.PlaneGeometry(1,1,24,24),new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,side:T.DoubleSide}))
 actor.add(surface)
 surface.frustumCulled=false
 actor.u.drawing.value=sheet.image?1:0
 // Use the sculpted head on the first draw while the cel sheet decodes.
 actor.ink.onBeforeRender=actor.main.onBeforeRender=()=>{
  actor.u.drawing.value=sheet.image?1:0
  u.loaded.value=actor.u.drawing.value
 }
 u.loaded={value:actor.u.drawing.value}
 surface.onBeforeRender=(_,scene,cam)=>{
  rot.multiplyMatrices(actor.matrixWorld,actor.matrices[2])
  dir.set(0,0,-1).transformDirection(rot)
  up.set(0,1,0).transformDirection(rot).transformDirection(cam.matrixWorldInverse)
  c.setFromMatrixPosition(rot).sub(cam.position).normalize()
  // Select by horizontal yaw. An overhead camera does not turn a front view into a profile.
  const facing=-(dir.x*c.x+dir.z*c.z)/Math.max(.0001,Math.hypot(dir.x,dir.z)*Math.hypot(c.x,c.z))
  const angle=Math.acos(Math.max(-1,Math.min(1,facing)))/(Math.PI*.25)
  // Project the two closest drawings onto one continuous curved head.
  // Pick the same view for a given pose when playing backwards or seeking.
  const a=Math.min(3,Math.floor(angle)),b=a+1
  const t=T.MathUtils.smoothstep(angle-a,.216,.784)
  const side=Math.sign(dir.z*c.x-dir.x*c.z)||1
  const focused=actor.focused
  const view=i=>cells[focused&&i<3?6+i:actor.happy&&!i?5:i]
  const flip=i=>i===0||i===4?1:side*(d.i===6&&i===1?-1:1)
  const start=view(a),end=view(b)
  const aspect=start[4]+(end[4]-start[4])*t
  u.angles.value.set(flip(a),flip(b),t,side*(a===0?.264:a===1?.208:a===2?.297:.237))
  u.turn.value.set(side*(angle-a-t)*(a<2?.66:.47),Math.max(-.38,Math.min(.38,-up.z*.53)))
  u.key.value.copy(actor.u.sun.value).transformDirection(cam.matrixWorldInverse)
  u.chinDepth.value=scaleK*(.074+.142*Math.max(0,-up.z))
  u.roll.value=Math.max(-.72,Math.min(.72,Math.atan2(-up.x,Math.max(.03,up.y))))
  // Nominal 7½ heads standing. The brim and crown of a cap add a
  // little height without pushing the chin into the collar.
  const height=scaleK*(d.k.height>1.05?.244:.253)*(cap?1.041:1)*(d.i===3?1.028:1)
  u.shift.value=.012*Math.sin(angle*Math.PI*.25)*side*(cap?1.58:1)
  u.dimensions.value.set(height*aspect,height)
  u.cell.value.fromArray(start);u.nextCell.value.fromArray(end)
  u.badge.value.fromArray(noBadge)
  u.nextBadge.value.fromArray(noBadge)
  u.sheet.value=sheet
  u.nextSheet.value=sheet
 }
 return surface
}
