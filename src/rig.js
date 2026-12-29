import {sleeveSweep} from './sewing.js'
import * as T from 'three'
import {clamp,lerp,ease} from './physics.js'
import {makeCel,texture} from './cels.js'
import {uniformPrint} from './uniform.js'
import {B,createModel,JOINTS} from './model.js'
import {avatarScale} from './movement.js'
import {lettering} from './markings.js'
import {equipment} from './gear.js'
import {positionBody} from './skeleton.js'
import {bodyLight,contactShadows} from './player-light.js'
const v=(...x)=>new T.Vector3(...x)
const weaveMap=()=>texture("weave"),clothTexture=texture
const vert=`
 attribute vec3 tint;
 attribute float skinLink;
 attribute vec4 paint;
 uniform mat4 links[${JOINTS}];
 uniform float drawing;
 uniform float firstPerson;
 uniform float gripStudy;
 uniform float relax;
 uniform vec3 cloth;
 varying float nearArm;
 uniform vec2 castDir;
 varying vec3 c, n, cameraDir;
 varying vec3 face;
 varying mediump vec3 suit;
 ${bodyLight}
 void main(){
  nearArm=firstPerson>.5&&skinLink>=8.5&&skinLink<10.5?1.:0.;
  if(gripStudy>.5&&(skinLink<10.5||skinLink>16.5)){gl_Position=vec4(8.,8.,8.,1.);return;}
  mat4 bone=links[int(skinLink+.5)];
  if((abs(skinLink-13.)<.1||abs(skinLink-16.)<.1)&&dot(bone[0].xyz,bone[0].xyz)<.00001){gl_Position=vec4(8.,8.,8.,1.);return;}
  #ifndef SHADOWMODE
    if(firstPerson>.5&&(paint.z< -4.5||skinLink<8.5||skinLink>18.5||(nearArm>.5&&paint.z>=-3.5))){gl_Position=vec4(8.,8.,8.,1.);return;}
    if(drawing>.5&&abs(skinLink-2.)<.1){gl_Position=vec4(8.,8.,8.,1.);return;}
  #endif
  vec3 vertex=position;
  if(abs(skinLink-2.)<.1){vertex*=vec3(.685,.778,.713);vertex.y+=.019;}
  if(abs(skinLink-16.)<.1&&relax>0.){
   float l=max(0.,vertex.y-.039),curl=l*16.*relax;
   vertex.z+=.40*l*curl;vertex.y-=.147*l*curl*curl;
   vertex.x*=1.-relax*min(.30,l*4.8);
  }
  if(paint.z< -3.5&&paint.z> -4.5){
   if(skinLink>18.5||(skinLink>4.5&&skinLink<6.5))vertex.y+=.46;
   if((skinLink>16.5&&skinLink<18.5)||(skinLink>10.5&&skinLink<12.5))vertex.y+=.31;
  }
  if((skinLink>=9.&&skinLink<13.)||(skinLink>16.5&&skinLink<18.5))vertex.xz*=.94;
  if((skinLink>=3.&&skinLink<7.)||skinLink>18.5)vertex.xz*=.96;
  if(skinLink>6.5&&skinLink<8.5)vertex.xz*=vec2(.741,.847);
  if(skinLink<2.)vertex.xz*=vec2(.901,.919);
  vec3 socket=(bone*vec4(vertex,1.)).xyz;
  vec3 normalRig=mat3(bone)*normal;
  suit=vec3(position.x/.505+.5,(position.y+.05)/.60,position.z);
  // Transfer the cloth continuously across adjacent joints. The cap of
  // each sleeve follows the shoulder blade as well as the upper arm.
  bool sleeve=paint.z< -4.5;
  if(sleeve){
   // The seam is in the same coordinate system as the torso. Transport
   // its normal plane from the shoulder out to a ring above the elbow.
   float side=skinLink>9.5?1.:-1.;
   mat4 trunk=links[1];
   vec3 outward=trunk[0].xyz*side,up=trunk[1].xyz,back=trunk[2].xyz;
   vec3 start=(trunk*vec4(position*vec3(.901,1.,.919),1.)).xyz;
   vec3 arm=-normalize(bone[1].xyz);
   vec3 shoulder=bone[3].xyz;
   float scale=length(bone[1].xyz);
   ${sleeveSweep}
  }else if(paint.z< -3.5){
   bool arm=skinLink>8.5&&skinLink<18.5;
   bool upper=(skinLink>=9.&&skinLink<11.)||(skinLink>=3.&&skinLink<5.);
   float height=vertex.y+(upper?(arm?.31:.46):0.);
   float radius=arm?.088:.116;
   if(abs(height)<radius){
    // A curved centreline replaces the rigid corner at the shared joint.
    // Keep the outside round and compress the inside of a flexed elbow.
    int j=int(mod(skinLink-1.,2.));
    mat4 lo=links[(arm?11:5)+j],hi=links[(arm?9:3)+j];
    vec3 next=hi[1].xyz,prev=lo[1].xyz;
    float f=(height/radius+1.)*.5,g=1.-f;
    vec3 center=lo[3].xyz+radius*(next*f*f-prev*g*g);
    vec3 inner=normalize(normalize(next)-normalize(prev)+vec3(.00001));
    float flex=1.-dot(normalize(prev),normalize(next));
    // Carry the anatomical weights without changing the arc of the joint.
    float skin=mix(f,clamp(paint.x-10.,0.,1.),.70*4.*f*g);
    mat3 turn=mat3(lo)*(1.-skin)+mat3(hi)*skin;
    vec3 radial=turn*vec3(vertex.x,0.,vertex.z);
    float facing=dot(normalize(radial),inner);
    float crease=4.*f*g*clamp(flex*.67,0.,1.);
    float width=length(vertex.xz)*(1.+crease*(.055-.39*max(0.,facing)));
    center-=inner*crease*(arm?.009:.01);
    socket=center+normalize(radial)*width;
    normalRig=normalize(turn*normal);
   }
  }else if(paint.z< -1.5&&skinLink>2.5){
   mat4 pelvis=links[0];
   vec3 local=vertex-vec3(skinLink>3.5?.098:-.098,0.,0.);
   float w=clamp((-2.-paint.z)/.41,0.,1.);
   socket=mix((pelvis*vec4(vertex,1.)).xyz,(bone*vec4(local,1.)).xyz,w);
   // A turning leg can otherwise poke up through the jersey. The
   // waistband and the bottom of the shirt share a pelvis-space oval.
   vec3 hip=transpose(mat3(pelvis))*(socket-pelvis[3].xyz);
   float radius=length(hip.xz/vec2(.161,.104));
   float band=smoothstep(-.101,-.033,hip.y);
   hip.xz*=mix(1.,1./max(1.,radius),band);
   float cover=smoothstep(1.,1.43,radius)*smoothstep(.0,.28,w);
   hip.y-=cover*max(.0,hip.y+.053)*.94;
   hip.y=min(hip.y,.009);
   socket=(pelvis*vec4(hip,1.)).xyz;
   normalRig=mix(mat3(pelvis)*normal,mat3(bone)*normal,w);
  }else if(paint.z<-.8&&paint.z> -1.5){
   // The hem drags behind the hips. Folds gather on the compressed side
   // and release as the shoulders square up. Leave the armholes fixed.
   float y=vertex.y;
   float side=vertex.x*5.;
   float slack=(1.-smoothstep(.09,.30,y))*smoothstep(-.04,.04,y);
   float fold=y*64.+side*(1.8+cloth.x*2.8)+cloth.y;
   float pull=slack*(.38+.45*abs(cloth.x)+.24*side*cloth.x);
   vertex.xz*=1.+pull*(.034*sin(fold)+.014*sin(fold*1.86));
   vertex.y+=(1.-smoothstep(-.035,.18,y))*(side*cloth.z+.008*abs(cloth.x));
   socket=(bone*vec4(vertex,1.)).xyz;
   normalRig+=bone[1].xyz*pull*(.23*cos(fold)+.13*cos(fold*1.86));
   float w=.99*(1.-smoothstep(-.028,.292,vertex.y));
   socket=mix(socket,(links[0]*vec4(vertex,1.)).xyz,w);
   normalRig=mix(normalRig,mat3(links[0])*normal,w);
  }
  vec3 pos=(modelMatrix*vec4(socket,1.)).xyz;
  n=normalize(mat3(modelMatrix)*normalRig);
  #if !defined(SHADOWMODE) && !defined(OUTLINEMODE)
    shade=lighting(socket,skinLink);
    if(skinLink<1.5&&paint.z>-.8)shade.y*=.48;
    if(skinLink>6.5&&skinLink<8.5)shade.y=max(shade.y,.94*(1.-smoothstep(.01,.103,socket.y)));
  #endif
  #ifdef SHADOWMODE
   pos.xz+=pos.y*castDir;
   pos.y=.012;
  #endif
  #ifdef OUTLINEMODE
   vec3 eye=cameraPosition-pos;
   float outline=.00194+.000303*min(22.,length(eye));
   outline*=1.-.41*max(0.,n.y);
   pos+=n*outline*(sleeve?.74:paint.w);
  #endif
  c=tint;face=sleeve?vec3(5.53*paint.x+.5,(paint.z+5.),-3.):paint.xyz;cameraDir=cameraPosition-pos;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`
const frag=`
 varying vec3 c,n,cameraDir;
 varying float nearArm;
 varying vec3 face;
 varying mediump vec3 suit;
 varying vec2 shade;
 uniform sampler2D portrait;
 uniform sampler2D crest;
 uniform sampler2D weave;
 uniform sampler2D frontFit;
 uniform sampler2D rearFit;
 uniform vec3 sun;
 uniform vec3 lightTint;
 uniform vec3 cloth;
 uniform float glow;
 uniform vec3 aura;
 // An ink fold has two differently lit edges and tapers to a point.
 // The width grows by half a pixel in the distance to suppress crawling.
 float tuck(vec2 q,vec2 a,vec2 b,float width,float bow,float pixel){
  vec2 axis=b-a;
  float t=clamp(dot(q-a,axis)/dot(axis,axis),0.,1.);
  float k=4.*t*(1.-t);
  float d=dot(q-a,normalize(vec2(-axis.y,axis.x)))+bow*k;
  float r=width*k*(.25+.75*t);
  float side=smoothstep(-pixel,pixel,d);
  float tip=min(1.,r/max(.0005,pixel))*(1.-smoothstep(r,r+pixel,abs(d)));
  return tip*(side*1.58-1.);
 }
 void main(){
  #ifdef SHADOWMODE
   gl_FragColor=vec4(.036,.066,.155,.345);
  #elif defined OUTLINEMODE
   if(nearArm>.75&&length(cameraDir)<.214)discard;
   gl_FragColor=vec4(.065,.068,.121,1.);
  #else

   vec3 color=c;
   float folds=0.,inkFold=0.,paper=0.;
   // Two texture charts on a continuous mesh. Only neutral pigment
   // variation is taken from them. Skin, jersey colors and emblems are
   // always the player's own. Taper the charts before the seam.
   vec2 pattern=vec2((suit.x-.5)*.505,suit.y*.6-.05);
   float fside=1.-step(0.,suit.z);
   float uw=pattern.x*mix(.761,.633,smoothstep(.257,.42,pattern.y));
   vec2 fabricUV=vec2(.496+uw*(1.-2.*fside),.552+.561*pattern.y);
   if(face.z<-1.51)fabricUV.y=.554+.513*pattern.y;
   float shadeCloth=0.;
   if(face.z<-.8&&face.z> -2.5){
    vec3 a=texture2D(frontFit,fabricUV).rgb;
    vec3 b=texture2D(rearFit,fabricUV).rgb;
    vec3 dye=mix(b,a,fside);
    shadeCloth=dot(dye,vec3(.285,.565,.15));
    paper=smoothstep(.022,.077,abs(suit.z))*(1.-smoothstep(.148,.198,abs(pattern.x)));
    if(face.z> -1.5)paper*=smoothstep(.063,.236,dye.r-dye.b)*(1.-smoothstep(.397,.493,pattern.y));
    else paper*=smoothstep(.018,.073,dye.b-dye.r);
    float contrast=face.z> -1.5?1.52*(shadeCloth-.383):2.88*(shadeCloth-.186);
    color*=1.+paper*clamp(contrast,-.314,.32);
   }
   if(face.z<-3.5){
    color=c;
   }else if(face.z<-2.5){
    vec2 q=vec2((face.x-.5)*1.35+.53,-face.y*1.17);
    float fabric=texture2D(weave,q).r;
    if(fabric<.001)fabric=.89;
    color=clamp((color+.022)*(fabric*.45+.56),0.,1.);
    // Sleeve tucks move with the shoulder seam and taper before the hem.
    vec2 a=vec2(abs(face.x-.5),-face.y);
    float dx=max(.002,.55*fwidth(a.y));
    float cuff=1.-smoothstep(.006,.012+dx,abs(a.y-.923));
    float ink=tuck(a,vec2(.32,.126),vec2(.018,.591),.047,-.046,dx)
       +.89*tuck(a,vec2(.05,.304),vec2(.413,.817),.046,.042,dx)
       +.8*tuck(a,vec2(.366,.541),vec2(.048,.94),.046,-.065,dx);
    inkFold=ink*(1.-smoothstep(.04,.165,dx));
    color*=1.-.185*cuff;
   }else if(face.z<-1.5){
    vec2 q=vec2(.06+.87*face.x,.125+.757*face.y);
    float fabric=texture2D(weave,q).r;
    if(fabric<.001)fabric=.89;
    color=clamp((color+.019)*(fabric*.451+.593),0.,1.);
    float crease=sin(q.x*37.+q.y*9.)*.57+sin(q.x*71.-q.y*11.)*.43;
    color*=1.+.042*crease-.107*smoothstep(.72,.91,crease);
    vec2 p=vec2(abs((face.x-.5)*.255),face.y*.303);
    float px=clamp(length(fwidth(p))*.61,.0008,.024);
    inkFold=tuck(p,vec2(.036,-.095),vec2(.147,-.215),.017,.013,px)
      +tuck(p,vec2(.085,-.254),vec2(.177,-.169),.013,-.009,px);
    folds=.047*crease;
   }else if(face.z<-.8){
    vec2 q=vec2((face.x-.5)*.255,face.y*.303);
    float fabric=texture2D(weave,vec2(q.x/.458+.5,(q.y+.056)/.602)).r;
    if(fabric<.001)fabric=.89;
    color=clamp((color+.017)*(fabric*.392+.666),0.,1.);
    float h=q.y+.052*sin(q.x*7.+1.2)+.026*cos(q.x*18.);
    float crease=smoothstep(.94,.995,cos(h*84.0+q.x*9.0));
    float hem=(1.-smoothstep(.035,.236,q.y));
    color*=1.+hem*(.037*sin(h*84.0+q.x*9.0)-.097*crease);
    float s=abs(q.x);
    float arc=q.y-.19-s*1.12+sin(q.x*20.)*.013;
    color*=1.-.072*(1.-smoothstep(.0,.037,abs(arc)))*smoothstep(.06,.18,s);
    float chest=1.-step(0.,suit.z);
    vec2 uv=clamp(suit.xy,.003,.997);
    vec4 design=texture2D(crest,vec2((uv.x+chest)*.5,uv.y));
    color=mix(color,design.rgb,design.a);
    // Short angular folds radiate from the armpits and the pinched
    // side of the waistband. Their tips disappear at long distances.
    float pull=q.x*cloth.x;
    float ridge=q.y-.217-abs(q.x+.049*cloth.x)*.818-.38*pull;
    float buckle=q.y-.061-s*.331-.84*pull-.018*sin(19.*q.x+cloth.y);
    float crisp=1.-smoothstep(.005,.024,fwidth(q.y));
    float tension=sin(clamp(s*5.35,0.,1.)*3.14);
    float fold=(ridge+.012)*50.;
    float seam=(buckle-.008)*58.;
    folds=(clamp(fold,-1.,1.)*(1.-smoothstep(.067,.59,abs(ridge)*6.))
     +clamp(seam,-1.,1.)*(1.-smoothstep(.07,.58,abs(buckle)*7.)))*tension*crisp*.17;
    color*=1.-.086*tension*crisp*(1.-smoothstep(.0,.01,abs(buckle)));
    float px=clamp(length(fwidth(q))*.58,.0008,.024);
    // The loose cloth bunches diagonally under the loaded arm and
    // releases on the other side. Keep the upper back unprinted.
    vec2 flap=vec2(s,q.y+pull*.183);
    float flip=clamp(.53+cloth.x*sign(q.x)*.5,.1,.96);
    inkFold=.85*tuck(flap,vec2(.031,.212),vec2(.202,.373),.020,.026,px)
        +.69*tuck(flap,vec2(.107,.311),vec2(.196,.391),.011,.002,px)
        +tuck(flap,vec2(.006,.107),vec2(.173,.135+flip*.08),.027,-.014,px)
        +.79*tuck(flap,vec2(.047,.065),vec2(.181,.105+flip*.04),.016,.012,px)
        +.77*tuck(vec2(q.x,q.y+.061*pull),vec2(-.118,.046),vec2(.115,.009),.013,.009,px);
    inkFold+=.87*tuck(flap,vec2(.018,.316),vec2(.17,.464),.0125,.017,px)
        +.84*tuck(flap,vec2(.128,.29),vec2(.2,.415),.020,-.01,px)
        +.67*tuck(vec2(q.x,q.y-.17*pull),vec2(-.145,.249),vec2(.117,.28),.008,.03,px);
    inkFold*=.73+.33*flip;
   }
   if(face.z>.8 && face.x>=0. && face.x<=1.){
    vec4 ink=texture2D(portrait,face.xy);
    color=mix(c,ink.rgb,ink.a);
   }
   vec3 N=normalize(n);
   vec3 L=normalize(sun);
   float d=dot(N,L)+folds;
   if(paper>.0)d+=paper*(shadeCloth-.41)*.22;
   inkFold*=1.-.23*paper;
   float rim=1.-clamp(dot(normalize(cameraDir),N),0.,1.);
   // A broad penumbra and two restrained cel accents. Widen the
   // boundary on distant limbs so the edge doesn't shimmer in motion.
   float aa=min(.24,fwidth(d)*.52)+.021;
   float warm=smoothstep(.055,.29,c.r-c.b)*smoothstep(.33,.69,c.r);
   float skin=warm*step(.68,c.r)*step(.22,c.g)*step(1.09,c.r+c.g+c.b);
   float clothMask=step(-3.45,face.z)*(1.-step(-.75,face.z));
   float nearDetail=1.-smoothstep(6.,16.,length(cameraDir));
   inkFold*=.64+.36*nearDetail;
   d+=.28*inkFold;
   vec3 key=vec3(1.076,1.051,1.024)*lightTint;
   vec3 fill=mix(vec3(.381,.401,.62),vec3(.725,.483,.486),warm);
   float band=.22*smoothstep(-.71,.63,d)+.21*smoothstep(-.413-aa,-.301+aa,d)
    +.43*smoothstep(.022-aa,.061+aa,d)+.14*smoothstep(.32,.78,d);
   band*=1.-.98*shade.x;
   vec3 diffuse=mix(fill,key,band);
   float top=smoothstep(.69-aa,.93+aa,d)*(1.-shade.x);
   color=color*diffuse+vec3(.048,.042,.04)*max(0.,N.y)+vec3(.052,.049,.043)*top;
   // Cool bounce on the shadow side, a sharp sun edge, and a narrow
   // specular accent across the lit shoulder, knee and forearm.
   vec3 eye=normalize(cameraDir);
   float spec=dot(N,normalize(eye+L))+folds*.631;
   float glint=smoothstep(.932-aa*.53,.963+aa*.53,spec)*(1.-shade.x);
   color+=vec3(.103,.113,.154)*glint*clothMask;
   color+=vec3(.205,.164,.124)*glint*skin;
   color+=vec3(.056,.026,.028)*pow(max(-N.y,0.),2.);
   float outline=smoothstep(.54,.89,rim);
   float edgeLit=smoothstep(-.075,.486,d)*(1.-shade.x);
   color+=outline*mix(vec3(.071,.115,.199),vec3(.426,.347,.204),edgeLit);
   color+=vec3(.23,.19,.133)*smoothstep(.75,.931,rim)*edgeLit;
   // Preserve separation on the shadow side of a dark shirt.
   vec3 cool=vec3(.10,.151,.212);
   float material=max(skin,clothMask);
   float lightBack=smoothstep(.54-aa,.67+aa,rim)*smoothstep(-.65,.25,N.y);
   color+=material*lightBack*mix(cool,vec3(.26,.179,.098),edgeLit)*(.32+.54*nearDetail);
   color+=vec3(.084,.109,.163)*clothMask*(1.-band)*(.34+.48*max(.0,N.y));
   color+=clamp(inkFold,-.89,.86)*(.43*color+vec3(.04,.043,.053));
   float inkLine=smoothstep(.765-aa*.5,.83+aa*.5,rim)*nearDetail;
   color=mix(color,vec3(.065,.047,.084)+.36*color,material*inkLine*.72*(1.-edgeLit));
   color+=skin*vec3(.041,.033,.023)*smoothstep(-.38,.31,d);
   color+=skin*vec3(.045,.021,.004)*band;
   color+=clothMask*(vec3(.027,.044,.083)*smoothstep(.07,.41,d)+vec3(.06,.069,.078)*folds);
   color*=1.-vec3(.275,.286,.26)*shade.y;
   color+=vec3(.035,.052,.083)*max(0.,-d)*(1.-shade.y)*smoothstep(-.7,.65,N.y);
   color+=glow*smoothstep(.29,.79,rim)*aura;
   gl_FragColor=vec4(color,1.);
  #endif
 }`
export class Athlete extends T.Group{
 constructor(d,alt,stage,standIn=null){
  super()
  this.d=d
  this.scaleK=avatarScale(d)
  this.matrices=Array.from({length:JOINTS},()=>new T.Matrix4())
  const {geometry,texture}=standIn||createModel(d,alt)
  this.texture=texture
  this.geometry=geometry
  const [sx,sz]=stage.shadow
  const uniforms=this.u={gripStudy:{value:0},portrait:{value:texture},links:{value:this.matrices},castDir:{value:new T.Vector2(sx,sz)},sun:{value:v(-sx,1,-sz)},lightTint:{value:new T.Color(stage.sun).convertLinearToSRGB()},glow:{value:0},aura:{value:new T.Color(d.color).convertLinearToSRGB()}}
  const add=(defines,settings)=>{
   const mat=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,defines,...settings})
   const mesh=new T.Mesh(geometry,mat)
   mesh.frustumCulled=false
   this.add(mesh)
   return mesh
  }
  this.ink=add({OUTLINEMODE:1},{side:T.BackSide})
  this.main=add({},{side:T.FrontSide})
  this.shadow=add({SHADOWMODE:1},{transparent:true,depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilFunc:T.NotEqualStencilFunc,stencilRef:1,stencilZPass:T.ReplaceStencilOp})
  // In first person the visible shoulders are adjusted to the lens.
  // Cast the shadow from the same full-body pose shown in a replay.
  this.shadow.material.uniforms={...uniforms,links:{value:this.matrices}}
  this.shadow.renderOrder=-5
  this.tip=v();this.bounce=v();this.tossHand=v()
  this.u.weave={value:weaveMap()}
  this.u.frontFit={value:clothTexture("jerseyFront")}
  this.u.rearFit={value:clothTexture("jerseyBack")}
  this.u.crest={value:standIn?texture:uniformPrint(d,alt)}
  this.u.drawing={value:0}
  this.u.firstPerson={value:0}
  this.u.relax={value:0}
  this.u.cloth={value:v()}
  if(!standIn)this.contacts=contactShadows(this)
  this.cel=standIn?null:makeCel(this,stage,alt)
  if(!standIn){
   this.print=lettering(equipment[d.i])
   this.print.matrixAutoUpdate=false
   this.add(this.print)
   this.printAxis=v(d.hand,1,1)
  }
 }
 dispose(){
  if(this.contacts){this.contacts.geometry.dispose();this.contacts.material.dispose()}
  this.geometry.dispose();this.texture.dispose();if(this.u.crest.value!==this.texture)this.u.crest.value.dispose();if(this.cel)this.cel.geometry.dispose()
  if(this.print){this.print.material.map.dispose();this.print.geometry.dispose()}
  this.children.forEach(m=>m.material.dispose())
 }
 // The elbows and shoulder rings must rotate together. Translating just
 // the top of a tube could expose its black inner shell during a low reach.
 // World-space wrists, fingertip grip and strings never move with the lens.
 frameArms(camera){
  if(!this.eyeRig){
   this.eyeRig=this.matrices.slice()
   for(const i of [B.bicep,B.forearm,B.elbow])for(const j of [0,1])this.eyeRig[i+j]=new T.Matrix4()
  }
  const eye=this.eyeRig,world=this.matrices
  const local=new T.Matrix4().copy(this.matrixWorld).invert().multiply(camera.matrixWorld)
  const screen=local.clone().invert()
  const side=Math.sign(this.scale.x)
  for(let j=0;j<=1;j++){
   const s=(j?1:-1)*side
   const end=v(0,-.273,0).applyMatrix4(world[B.forearm+j])
   const hand=end.clone().applyMatrix4(screen)
   const anchor=v(.318*s,-.389,-.128)
   const fore=v().setFromMatrixPosition(world[B.forearm+j]).applyMatrix4(screen)
   const distance=hand.distanceTo(anchor)
   const flex=.167*(1-ease((distance-.236)/.575))
   const joint=hand.clone().lerp(anchor,Math.min(.51,.251/Math.max(.01,distance)))
   joint.x+=s*flex*.686
   joint.y-=flex
   joint.z+=flex*.261
   joint.lerp(fore,.253)
   // Preserve the wrist-to-elbow scale in the visible part of the reach.
   // The upper arm continues off screen below the lens.
   const toArm=joint.sub(hand)
   const len=toArm.length()
   if(len<.086)toArm.y-=.091*(1-ease(len/.086))
   const bend=toArm.setLength(.255*this.scaleK).add(hand).applyMatrix4(local)
   const shoulder=anchor.applyMatrix4(local)
   // The close lens normally draws a compact guard below the camera.
   // During a drive use the same extension as the court and replay rigs.
   if(this.driveView){
    const origin=v().setFromMatrixPosition(world[B.bicep+j])
    const carry=this.driveView*ease((origin.distanceTo(end)-.449)/.113)
    bend.lerp(v().setFromMatrixPosition(world[B.forearm+j]),carry)
    shoulder.lerp(origin,carry)
   }
   const a=bend.clone().sub(shoulder),b=end.clone().sub(bend)
   const sa=a.length()/.31,sb=b.length()/.273
   a.normalize();b.normalize()
   const top=new T.Quaternion().setFromUnitVectors(v(0,-1,0),a)
   const bottom=new T.Quaternion().setFromUnitVectors(a,b).multiply(top)
   eye[B.bicep+j].compose(shoulder,top,v(1,sa,1))
   eye[B.forearm+j].compose(bend,bottom,v(1,sb,1))
   eye[B.elbow+j].compose(bend,top.slerp(bottom,.5),v(1,1,1))
  }
  this.u.links.value=eye
 }
 pose(p,state,firstPerson=false){
  this.u.links.value=this.matrices
  const frame=positionBody(p,state,this.matrices,false,firstPerson)
  if(firstPerson){
   const action=p.wind||p.swing
   this.driveView=action&&(action.stroke==='forehand'||action.stroke==='backhand')?
    ease((action.time+.162)/.124)*ease((.224-action.time)/.151):0
  }
  const {s,h,sc}=frame
  this.handBevel=frame.handBevel
  this.happy=frame.happy
  this.focused=p.emotion<0||!p.emotion&&state.phase!=='serve'
  this.position.set(p.x,0,p.z)
  this.rotation.y=s===1?0:Math.PI
  this.scale.set(sc*h,sc,sc)
  if(this.cel)this.cel.position.set(0,.121,-.006).applyMatrix4(this.matrices[B.head])
  // A left-handed pose is mirrored about the world axis. Undo that mirror
  // in the local coordinates of the frame to keep printed text readable.
  if(this.print)this.print.matrix.copy(this.matrices[B.stick]).scale(this.printAxis)
  this.u.glow.value=0
  this.u.relax.value=frame.relax
  const waist=this.matrices[B.hips].elements,chest=this.matrices[B.torso].elements
  const twist=chest[8]*waist[10]-chest[10]*waist[8]
  const step=p.soles?.[10]||0
  this.u.cloth.value.set(twist,step*1.12+twist*.94,.012*twist+.009*step)
  this.updateMatrixWorld(true)
  this.tip.copy(frame.tip).applyMatrix4(this.matrixWorld)
  this.bounce.copy(frame.center).applyMatrix4(this.matrixWorld)
  this.tossHand.copy(frame.held).applyMatrix4(this.matrixWorld)
 }
}
