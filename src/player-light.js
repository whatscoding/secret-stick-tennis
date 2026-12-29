import * as T from 'three'
import {B,JOINTS} from './model.js'

// Project the current pose toward the venue sun. Capsules let a moving
// forearm shade the jersey without rendering another copy of the stadium.
// Distance from the casting limb widens the penumbra. The second component
// is short-range ambient occlusion, independent of the light direction.
export const bodyLight=`
 uniform vec3 sun;
 varying vec2 shade;
 vec2 capsule(vec3 p, vec3 l, vec3 a, vec3 b, float r){
   vec3 line=b-a, rel=p-a;
   float len=max(.00001,dot(line,line));
   vec3 ortho=line-l*dot(line,l);
   float u=clamp(dot(rel,ortho)/max(.00001,dot(ortho,ortho)),0.,1.);
   vec3 toLight=line*u-rel;
   float along=dot(toLight,l);
   float width=.019+max(along,0.)*.062;
   float edge=length(toLight-along*l)-r;
   float contact=length(rel-line*clamp(dot(line,rel)/len,0.,1.))-r;
   return vec2((1.-smoothstep(-width,width,edge))*smoothstep(.01,r+.029,along),
      1.-smoothstep(-.013,.128,contact));
 }
 vec2 lighting(vec3 p,float bone){
   vec3 l=normalize(sun*mat3(modelMatrix));
   vec2 mask=vec2(0.);
   bool leg=(bone>2.5&&bone<8.5)||bone>18.5;
   bool arm=(bone>8.5&&bone<14.5)||(bone>15.5&&bone<18.5);
   if(bone==15.||bone==2.||gripStudy>.5)return mask;
   if(!leg&&firstPerson<.5){
     vec3 jaw=links[2][3].xyz;
     mask=capsule(p,l,jaw+links[2][1].xyz*.078,jaw+links[2][1].xyz*.162,.105);
   }
   if((leg||arm)&&firstPerson<.5){
     vec3 belt=links[0][3].xyz;
     vec3 spine=links[1][1].xyz;
     vec2 trunk=capsule(p,l,belt+spine*.03,belt+spine*.394,.143);
     mask=max(mask,trunk*vec2(1.,leg?.58:.85));
   }
   for(int j=0;j<2;j++){
     float side=float(j);
     if(leg){
       if(bone==3.+side||bone==5.+side||bone==7.+side||bone==19.+side)continue;
       mask=max(mask,capsule(p,l,links[3+j][3].xyz,links[5+j][3].xyz,.093));
     }else{
       if(bone==9.+side||bone==11.+side||bone==13.+side||bone==17.+side||(j==0&&bone==16.))continue;
       vec3 elbow=links[11+j][3].xyz;
       if(firstPerson<.5)mask=max(mask,capsule(p,l,links[9+j][3].xyz,elbow,.062)*vec2(.86,.78));
       mask=max(mask,capsule(p,l,elbow,links[13+j][3].xyz,.044));
     }
   }
   return mask;
 }`

// Two sole footprints share one draw. Project the heel and ball of each
// foot separately so a toe pivot still has a visible point of contact.
export function contactShadows(actor){
 const geometry=new T.BufferGeometry()
 const positions=[]
 for(let j=0;j<2;j++)for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])positions.push(x,y,j)
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
 const material=new T.ShaderMaterial({
  uniforms:{links:{value:actor.matrices}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   uniform mat4 links[${JOINTS}];
   varying vec2 uvSole;
   varying vec2 lift;
   void main(){
    mat4 foot=links[${B.foot}+int(position.z)];
    vec3 heel=(foot*vec4(0.,-.086,.043,1.)).xyz;
    vec3 toe=(foot*vec4(0.,-.083,-.139,1.)).xyz;
    vec2 dir=normalize(toe.xz-heel.xz+vec2(0.,-.0001));
    uvSole=position.xy*vec2(.235,.306);
    lift=max(vec2(0.),vec2(heel.y,toe.y));
    vec2 point=.5*(heel.xz+toe.xz)+uvSole.y*dir+uvSole.x*vec2(dir.y,-dir.x);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point.x,.012,point.y,1.);
   }`,
  fragmentShader:`
   varying vec2 uvSole;
   varying vec2 lift;
   void main(){
    float h=mix(lift.x,lift.y,smoothstep(-.089,.089,uvSole.y));
    vec2 q=abs(uvSole);
    q.y=max(q.y-.074,0.);
    float r=length(q);
    float core=1.-smoothstep(.026,.087+.21*h,r);
    float broad=1.-smoothstep(.0,.17+.18*h,r);
    float alpha=core*.55*exp(-h*43.)+broad*.31*exp(-h*10.);
    gl_FragColor=vec4(.029,.046,.104,alpha);
   }`
 })
 material.forceSinglePass=true
 const mesh=new T.Mesh(geometry,material)
 mesh.renderOrder=-4
 mesh.frustumCulled=false
 actor.shadow.add(mesh)
 return mesh
}
