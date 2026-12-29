// Real kit colors, individual cuts and tennis-specific footwear. Dimensions
// here are relative to the rig before height and side mirroring are applied.
import {clamp} from './physics.js'
const ink=0x17253a,snow=0xf8fbff
const {sin,cos,abs,PI,pow,sign}=Math
const tint=(c,t)=>[16,8,0].map(i=>clamp(((c>>i)&255)*t/255))
const curve=(x,p)=>sign(x)*pow(abs(x),p)
//         chest waist arm   leg   sleeve short sock top  shoe trim   collar
const fits=[
 /* Victor */    [1.076,1.088,1.057,1.05, .207,.298,-.314,0x163884,0x5b6477],
 /* Kevin Fu */  [1.003,1.047,1.014,1.02, .235,.335,-.326,0xb8c4d1,0xced7e7],
 /* Kevin N. */  [1.045,1.051,1.047,1.06, .211,.301,-.294,0x4584b2,0x273e71],
 /* Jimmy */     [ .961, .966, .933, .97, .195,.277,-.292,0x214eaf,0x0d359d],
 /* Kelvin */    [ .984, .978, .955, .97, .204,.288,-.206,0x06a18b,0x0b7787],
 /* Vien */      [1.014,1.045,1.001,1.02, .237,.319,-.172,0x5575cb,0x4b5364],
 /* Andy */      [1.064,1.07,1.049,1.04, .195,.293,-.187,0xfb9db3,0x272e3c],
 /* Lucas */     [ .934, .932, .924, .96, .226,.268,-.238,0xabbcd7,0x252f47],
 /* Pranav */    [1.023,1.04,1.025,1.022,.208,.335,-.261,0xc6ec6a,0x8a99b0],
 /* Jefferson */ [1.042, .997,1.055,1.02, .179,.276,-.245,0xa6bc72,0x3a5915],
 /* Humphrey */  [1.063,1.013,1.061,1.03, .188,.270,-.283,0xec4546,0x383f56],
 /* Lance */     [.989,.99,.976,.98, .189,.269,-.224,0x88909f,0x1b1f2a]
]
export const fit=fits.map(([chest,waist,arm,leg,sleeve,short,sock,trim,collar])=>({chest,waist,arm,leg,sleeve,short,sock,trim,collar}))
export function tennisShoe(m,side,d,k){
 const shoe=k.shoe,trim=fit[d.i].trim
 const light=(shoe>>16)>180&&((shoe>>8)&255)>159
 const sole=light?0xd7e1ec:snow
 const plate=light?trim:ink
 const lace=light?0xfdfcfa:d.i===6?0xffadd4:snow
 m.edged=.76
 // Longer on the big toe, cut away on the inside arch.
 const last=(p,a,i)=>{
  const toe=cos(a)
  const inner=sin(a)*side
  p[0]*=1-.228*clamp(-toe)-.122*clamp(-inner)*Math.max(0,1-abs(toe+.27)*3)
  p[0]-=.009*side*clamp(toe)**4
  p[1]+=.0195*clamp(toe)**4+.005*clamp(-toe)**4
  if(i===0)p[3]=tint(ink,.73)
  return p
 }
 m.form([[-.089,.066,.148,0,-.058],[-.086,.078,.157,0,-.058],[-.081,.082,.161,0,-.058],[-.073,.083,.161,0,-.058]],plate,26,last)
 m.edged=.33
 m.form([[-.075,.082,.158,0,-.058],[-.069,.083,.161,0,-.058],[-.055,.082,.159,0,-.058],[-.042,.078,.156,0,-.057],[-.037,.07,.15,0,-.056]],sole,26,(p,r,i)=>{
  last(p,r,i)
  p[1]+=.006*Math.max(0,-cos(r))*(i/4)
  if(i===1)p[3]=tint(sole,.84)
  if(i===2)p[3]=tint(sole,1.08)
 })
 // The upper uses longitudinal sections so the tongue rises behind a
 // low toe bumper. It keeps a wide base for rapid lateral stops.
 const upper=[
  [-.214,.012,-.035,.006],[-.209,.04,-.036,.012],[-.194,.065,-.033,.019],[-.171,.075,-.029,.023],
  [-.14,.081,-.026,.028],[-.112,.081,-.018,.039],[-.083,.074,-.015,.047],
  [-.05,.069,-.006,.055],[-.018,.066,.001,.059],[.012,.064,.003,.053],
  [.048,.065,.005,.058],[.077,.056,.006,.064],[.092,.042,.009,.059],[.099,.025,.009,.046],[.1,.001,.004,.002]
 ]
 m.edged=.83
 m.surface(upper.length,16,(i,v)=>{
  const [z,w,y,h]=upper[i],a=v*2*PI
  const inner=side*sin(a),lateral=w*curve(sin(a),.84)-side*.009*clamp((-z-.14)/.08)
  const arch=clamp(1-abs(z+.021)/.083)*clamp(-inner)
  let tone=i<2?.71:i===2?.935:i===3?.82:i===5?1.08:i===10?.96:i>11?.86:1
  tone*=1-.17*arch
  return [lateral*(1-.132*arch),y+h*curve(cos(a),.78),z,tint(shoe,tone)]
 })
 m.edged=.18
 for(const s of [1,-1]){
  // Molded lateral support and a colored medial insert.
  const panel=[[.078,-.04,-.124],[.074,-.026,-.086],[.066,-.004,-.038],[.064,.003,.013],[.063,.006,.048],[.052,.011,.074]]
  m.tube(panel.map(([x,y,z])=>[s*x,y,z]),[.002,.004,.006,.007,.007,.002],trim,6)
  m.tube(panel.slice(1).map(([x,y,z])=>[s*x,y-.012,z+.004]),[.0012,.0025,.0027,.003,.0004],light?0xadb9c6:snow,4)
  m.tube([[s*.055,.01,-.092],[s*.044,.031,-.068],[s*.037,.05,-.04],[s*.03,.058,-.022]],.005,trim,5)
 }
 // Heel counter, padded collar and tongue.
 m.tube([[-.051,.025,.076],[-.032,.026,.094],[0,.022,.1],[.032,.026,.094],[.051,.025,.076]],.009,trim,6)
 m.tube([[-.05,.03,-.029],[-.062,.046,.013],[-.05,.051,.059],[0,.064,.082],[.05,.051,.059],[.062,.046,.013],[.05,.03,-.029]],.009,tint(shoe,.78),6)
 m.tube([[0,-.038,.095],[0,.022,.1],[0,.049,.095],[0,.067,.082]],[.011,.012,.011,.007],plate,6)
 m.tube([[0,.013,-.096],[0,.035,-.068],[0,.066,-.044]],[.023,.026,.017],shoe,8)
 for(let i=0;i<5;i++){
  const t=i/4,z=-.138+.092*t,x=.039-.008*t,y=.006+.055*t
  for(let s of [1,-1])m.tube([[x*s,y-.009,z],[.004*s,y+.001,z+.01],[-x*s,y+.002,z+.019]],.0032,lace,5)
 }
 m.edged=1
}
