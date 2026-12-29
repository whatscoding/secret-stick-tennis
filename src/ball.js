import * as T from 'three'
// A curved felt seam and a small bright rim stay visible in the close camera.
export function physicalBall(radius=.0335){
 const geo=new T.SphereGeometry(radius,40,26)
 const mat=new T.ShaderMaterial({
  vertexShader:`
  varying vec3 localPos,nn;
  void main(){
   localPos=normal;
   nn=normalize(normalMatrix*normal);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`
  varying vec3 localPos,nn;
  void main(){
   vec3 v=normalize(localPos);
   float seam=abs(v.x*.73-(v.y*v.y-v.z*v.z)*.9);
   vec3 paint=mix(vec3(1.,1.,.96),vec3(.89,1.,.095),smoothstep(.05,.087,seam));
   float edge=smoothstep(.012,.22,nn.z);
   float light=dot(normalize(nn),normalize(vec3(-.5,.82,.43)));
   vec3 c=paint*mix(vec3(.63,.805,.51),vec3(1.06,1.,1.15),smoothstep(-.35,.76,light));
   c+=.16*smoothstep(.82,1.,light);
   gl_FragColor=vec4(mix(vec3(.21,.313,.046),c,edge),1.);
  }`
 })
 const ball=new T.Mesh(geo,mat)
 ball.rotation.set(.37,.89,.73)
 return ball
}

const spinAxis=new T.Vector3()
const seamStart=new T.Quaternion().setFromEuler(new T.Euler(.37,.89,.73))
function rotate(mesh,spin,t){
 if(!spin)return
 spinAxis.set(spin.wx,spin.wy,spin.wz)
 const rate=spinAxis.length()
 if(rate>1e-6)mesh.rotateOnWorldAxis(spinAxis.normalize(),rate*(-Math.expm1(-.035*t))/.035)
}
export function rotateBall(mesh,spin,t,flight=null){
 mesh.quaternion.copy(seamStart)
 if(flight&&t>=flight.length){
  rotate(mesh,spin,flight.length)
  rotate(mesh,flight.reboundSpin,t-flight.length)
 }else rotate(mesh,spin,t)
}
