import * as T from 'three'


const backlight=new T.Color(0xfefbf0)
const normalLight=new T.Color(0x0b0c1a)
function hitPass({renderer,world,camera,hold,roster,inkFrame},pass,post){
 const mask=camera.layers.mask,bg=world.background,auto=renderer.autoClear,prev=[]
 const paper=inkFrame.paper
 try{
  for(const root of [roster[inkFrame.slot],hold])root.traverse(o=>{
   prev.push([o,o.layers.mask]);o.layers.enable(7)
  })
  camera.layers.set(7)
  world.background=paper?backlight:normalLight
  renderer.render(world,camera)
  renderer.copyFramebufferToTexture(pass.frame.value)
  renderer.autoClear=false
  pass.liveHit.value=paper?2:1
  pass.flame.value.set(inkFrame.color).convertLinearToSRGB()
  pass.origin.value.set(inkFrame.x,1-inkFrame.y,inkFrame.flash)
  post()
 }finally{
  pass.liveHit.value=0
  for(const [o,layer] of prev)o.layers.mask=layer
  renderer.autoClear=auto
  world.background=bg
  camera.layers.mask=mask
 }
}

// Render the venue into the normal MSAA canvas first. Retain its depth and
// stencil buffers, resolve the distant scenery, then draw players, net
// strands, court markers and ball at full resolution against that depth.
export class CourtLens{
 constructor(view){
  for(const root of [view.venue.arena,view.crew.root,view.neighbors?.root]){
   root?.traverse(o=>{if(!o.userData.netStrands)o.layers.set(1)})
  }
  view.camera.layers.enable(1)
  this.u={liveHit:{value:0},flame:{value:new T.Color()},origin:{value:new T.Vector3()},frame:{value:null},pixel:{value:new T.Vector2()},ground:{value:new T.Vector3()},
   optics:{value:new T.Vector3()},sun:{value:new T.Vector3()}}
  this.screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:this.u,depthWrite:false,depthTest:false,
   vertexShader:`
    varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
    varying vec2 st;
    uniform sampler2D frame;
    uniform vec2 pixel;
    uniform vec3 ground,optics,sun,origin,flame;
    uniform float liveHit;
    void main(){
     vec2 q=st*2.-1.;
     // Intersect the viewing ray with the playing surface. The court at
     // the player's feet stays sharp as the replay camera moves around.
     float slope=dot(ground,vec3(q,1.));
     float farField=1.-smoothstep(.36,.98,-slope*optics.x);
     float amount=optics.y*farField;
     vec3 base=texture2D(frame,st).rgb;
     if(liveHit>.5){
      vec2 d=st-origin.xy;d.x*=pixel.y/pixel.x;
      float rad=length(d);
      float f=atan(d.y,d.x);
      float shade=dot(base,vec3(.28,.63,.09));
      float sector=floor(f*72.);
      float grain=fract(sin(sector*31.37)*261.63);
      float lines=sin(f*131.+sin(f*178.)*.67+rad*.88);
      if(liveHit>1.5){
       float hatch=sin(gl_FragCoord.x*.84+gl_FragCoord.y*.77)*.08;
       float screen=sin(gl_FragCoord.y*.72)*sin(gl_FragCoord.x*.72)*.135;
       float black=smoothstep(.472,.512,shade+screen+hatch);
       float strokes=step(.84+grain*.15,lines)*smoothstep(.21+.49*grain,.58+grain,rad);
       gl_FragColor=vec4(mix(vec3(.018,.019,.048),vec3(1.,.977,.916),black*(1.-strokes)),1.);
      }else{
       // Dark negative space with light concentrated around the actual
       // string bed. Carve a rim from the foreground mask in the same pass.
       vec3 night=vec3(.043,.047,.102);
       float empty=1.-smoothstep(.012,.041,distance(night,base));
       float env=exp(-rad*4.3);
       float rays=pow(max(0.,lines),9.)*(.23+grain*.61);
       vec3 sky=night+flame*env*1.35+flame*rays*(.18+.53*env);
       float rim=0.;
       for(int i=0;i<4;i++){
        vec2 v=vec2(i<2?1.:-1.,(i==0||i==2)?1.:-1.);
        rim+=1.-smoothstep(.012,.08,distance(night,texture2D(frame,st+v*pixel*2.5).rgb));
       }
       vec3 pic=base*(.79+.39*env)+flame*(.14+.13*rim+env*.42);
       gl_FragColor=vec4(mix(pic,sky,empty)+vec3(.82)*exp(-rad*22.)*origin.z,1.);
      }
      return;
     }
     vec3 col=base;
     if(amount>.15){
      vec2 delta=pixel*amount;
      vec3 sum=base*base;
      // Concentric disc samples in linearized light retain sun glints.
      vec2 offset=vec2(1.,0.);
      for(int i=0;i<16;i++){
       vec2 tap=delta*offset*sqrt((float(i)+.5)/16.);
       vec3 sampleColor=texture2D(frame,st+tap).rgb;
       sum+=sampleColor*sampleColor;
       offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
      }
      col=sqrt(sum/17.);
     }
     float lum=dot(col,vec3(.24,.67,.09));
     float warm=max(0.,dot(q,sun.xy)*.5+sun.z*.52+.24);
     float focus=optics.z;
     col=mix(col,vec3(lum),farField*(.059+.121*focus));
     vec3 shade=vec3(.014,.04,.078);
     col=col*(1.-.071*farField)+shade*farField;
     col+=vec3(1.,.79,.51)*warm*farField*(.047+.086*focus)*(.65+lum);
     col*=1.-(.074+.085*focus)*smoothstep(.27,2.,dot(q,q));
     gl_FragColor=vec4(col,1.);
    }`
  }))
  this.screen.frustumCulled=false
  this.screenCamera=new T.Camera()
 }
 render(view){
  const {camera,renderer,world,options,canvas,stage,tight,scenic,closeServe}=view
  // Keep the single-pass path for low detail and the bench, where the
  // people in the stands are themselves the subject.
  if(!view.inkFrame&&(!options.detail||scenic&&!tight||!tight&&options.detail<2&&canvas.width*canvas.height>2100000)){
   renderer.render(world,camera)
   return
  }
  const u=this.u,{width:w,height:h}=canvas
  const frame=u.frame.value
  if(!frame||frame.image.width!==w||frame.image.height!==h){
   frame?.dispose()
   const tex=u.frame.value=new T.FramebufferTexture(w,h)
   tex.minFilter=tex.magFilter=T.LinearFilter
   u.pixel.value.set(1/w,1/h)
  }
  if(view.inkFrame)return hitPass(view,u,()=>renderer.render(this.screen,this.screenCamera))
  const e=camera.matrixWorld.elements,tan=Math.tan(camera.fov*Math.PI/360)
  const distance=tight?4.36:Math.max(5,Math.abs(camera.position.z)+6)
  u.ground.value.set(e[1]*tan*camera.aspect,e[5]*tan,-e[9])
  u.optics.value.set(distance/Math.max(.28,camera.position.y),
    (tight?4.55:view.first?.88:1.08+.69*closeServe)*h/800,tight?1:0)
  u.sun.value.set(-stage.shadow[0],1,-stage.shadow[1]).transformDirection(camera.matrixWorldInverse)
  u.sun.value.z*=-1
  const mask=camera.layers.mask,auto=renderer.autoClear
  try{
   camera.layers.set(1)
   renderer.render(world,camera)
   renderer.copyFramebufferToTexture(u.frame.value)
   renderer.autoClear=false
   renderer.render(this.screen,this.screenCamera)
   camera.layers.set(0)
   renderer.render(world,camera)
  }finally{
   renderer.autoClear=auto
   camera.layers.mask=mask
  }
 }
 dispose(){
  this.screen.material.dispose()
  this.screen.geometry.dispose()
  this.u.frame.value?.dispose()
 }
}
