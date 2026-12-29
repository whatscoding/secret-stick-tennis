// Paint breaks referenced to the hoop center. u is -1 at the bridge,
// +1 at the crown. The Gravity and Speed are deliberately asymmetric.
const {abs,sin}=Math
const band=(v,a,b)=>v>a&&v<b
const iron=0x171c24,cream=0xf9f8f3
function gravityStripe(u,front){
 const t=Math.max(0,Math.min(1,(u+1)*.5))
 const a=front?0x47b4de:0x88c963,b=front?0x8c80cf:0xe4e668
 return [16,8,0].reduce((c,s)=>c+(Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s),0)
}
export function paintAt(g,u,x,z,phase,over){
 const {mould:m,paint:a,decal:b}=g
 const outside=Math.cos(phase)>.6
 const right=x>0,front=z>0
 const v=Math.abs(u)
 if(over){
  if(m==='vcore')return 0xd71a3a
  if(m==='percept')return 0x245f61
  if(m==='blade'&&u<.601)return 0xa2e637
  return m==='legend'?0x212225:0x252932
 }
 switch(m){
  case 'vcore':
   if(u<-.978&&abs(x)<.043&&Math.cos(phase)>.16)return 0x93e3d3
   if(!right&&band(u,.29,.52)||right&&band(u,-.56,-.28)){
    if(outside&&band(u,-.54,.48))return b
   }
   return Math.cos(phase)<-.64?0xab0e2e:outside?0xde1b3a:0xc20a2e
  case 'percept':
   if(u<-.87||u>.868)return 0x81bfb4
   if(right){
    if(band(u,-.228,-.165))return 0xf4716d
    if(band(u,.25,.361))return 0x0ac593
    if(band(u,-.64,-.523))return 0x458e83
    return u<-.65||u>.43?0x72beb3:0x139c85
   }
   return band(u,-.092,.053)?0x179d89:0x3f8b85
  case 'speed':
   // The split climbs on one side and drops on the other.
   if(u<-.964&&Math.cos(phase)>.61)return 0x303139
   if(u>(right?.35:-.409))return outside&&u>.42?0x303037:b
   return a
  case 'legend':
   return (outside?0x23272a:band(u,-.42,.32)&&Math.cos(phase)<-.61?0x393b3d:0x0f1116)
  case 'gravity':
   // Two different faces on the same layup. The outside string
   // channel, bumper, throat bridge and main section remain graphite.
   return u<-.961||Math.abs(Math.sin(phase))<.738?a:gravityStripe(u,front)
  case 'tf40':
   if(right){
    if(band(u,-.216,.369))return 0xe5122d
    if(band(u,-.827,-.608))return 0x20308e
    if(band(u,-.852,-.827))return iron
   }
   return cream
  case 'aero':
   return band(u,-.39,-.022)||band(u,-.776,-.474)?b:a
  case 'prostaff':
   return outside&&band(v,.03,.48)?0x292a30:Math.cos(phase)<-.57?0x090a0c:a
  case 'blade':
   if(outside&&band(u,.36,.51))return 0xb6eb52
   return Math.cos(phase)<-.41?0x044b4c:outside?0x025750:a
  case 'mizuno':
   return v>.91?0x492231:band(u,-.56,-.47)&&outside?0xef4b54:
     Math.cos(phase)<-.28?0x4a1730:outside?0xcb1742:a
 }
}
export function forkPaint(g,t,side,a){
 const {mould:m,paint:p,decal:b}=g
 const x=Math.cos(a),z=Math.sin(a)
 switch(m){
  case 'speed':return t<(side===1?.443:.356)?b:p
  case 'legend':return t>.73&&t<.78&&side===1&&x<-.86?0xad9766:x<-.16?0x111419:0x1c1f24
  case 'tf40':return side>0?iron:cream
  case 'vcore':return t<.023?0x8f1834:side>0&&band(t,.196,.214)?0x73ccc8:x<-.25?0x9e0c29:0xcf122e
  case 'percept':return t>.885?0x488d84:x*side>.12?0x7bb4af:0x91c9c1
  case 'prostaff':return x*side<-.58?0x292a30:p
  case 'blade':return x*side<-.58?0x014548:p
  case 'aero':{
   const f=t+side*x*.069
   return side<0&&(band(f,.417,.497)||band(f,.55,.633)||band(f,.685,.765))?b:p
  }
  case 'gravity':
   return t>(side>0?.443:.657)&&Math.abs(z)>.77?gravityStripe(-1,z>0):p
  case 'mizuno':return t<.21?sin(t*28+side*x*1.4)>.39?0xff254e:0x6c192e:0x501a30
 }
}
// A stencil colors only the strings. Open space stays open while rotating.
export {stringInk as stencil} from './brands.js'
