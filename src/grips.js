import {Quaternion,Vector3,Matrix4} from 'three'
import {clamp,ease,lerp} from './physics.js'

// Butt-cap view. Hold the frame vertically with -X up and look along +Y.
// A clockwise bevel is 45 degrees around the shaft. The player mirror
// changes the apparent direction once, including for an upper left hand.
const {PI}=Math
const vec=(...a)=>new Vector3(...a),quat=()=>new Quaternion()
const up=vec(0,1,0),back=vec(0,0,1)
export const gripNames={1:'Eastern backhand',2:'Continental',3:'Eastern',4:'Semi-western',5:'Full western'}
// Pack field biomechanics.forehand.grip_estimate, editable by stable id.
// Estimates, not direct measurements of the index knuckle from video.
export const forehandBevels=[
 4, // Victor
 4, // Kevin Fu
 4, // Kevin T. Nguyen
 4, // Jimmy
 4, // Kelvin
 4, // Vien (mirrored)
 5, // Andy — player correction, full western
 4, // Lucas
 4, // Pranav
 4, // Jefferson
 4, // Humphrey
 4  // Lance
]
export function gripFor(d,stroke){
 const forehand=stroke==='forehand'
 const top=stroke==='backhand'&&d.k.bh_type==='2HBH'
 const bevel=forehand?forehandBevels[d.i]:stroke==='backhand'&&!top?1:2
 return {bevel,name:gripNames[bevel],primary:d.hand<0&&bevel!==1?10-bevel:bevel,
  secondary:top?(d.hand<0?3:7):null,estimate:stroke!=='serve'&&!(forehand&&d.i===6)}
}
export const gripTurn=(bevel)=>quat().setFromAxisAngle(up,(bevel-3)*PI/4)
export function bevelPose(d,stroke,blend){
 const g=gripFor(d,stroke)
 // Neutral Continental in anticipation. The fingers set during the unit
 // turn. Do not roll the palm off the grip in the middle of a release.
 return lerp(2,g.bevel,clamp(blend))
}
// The palm bone's origin is inside the handle. Its +Z passes through
// the heel pad and the index base. Its wrist sits behind the little finger.
export function wristOf(point,rotation,elbow,primary,closed=1){
 const anchor=vec(primary?-.011:.011,-.021,.031).applyQuaternion(rotation).add(point)
 const toward=point.clone().lerp(elbow,.103)
 return toward.lerp(anchor,closed*.85)
}

// Rolling about world Z becomes singular when the tip points at the net.
// Use timed, parallel frames instead. Each key stores a shaft vector and a
// string normal on the back of the racket. The shaft is always corrected
// back to the actual arm solution, so changing grip never moves the ball.
function basis(y,z){
 const x=y.clone().cross(z)
 if(x.lengthSq()<1e-9)x.set(1,0,0)
 x.normalize()
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,x.clone().cross(y)))
}
function guide(data){
 return data.map(([t,x,y,z,a,b,c])=>[t,basis(vec(x,y,z).normalize(),vec(a,b,c))])
}
function follow(q,axis){
 const y=up.clone().applyQuaternion(q)
 return quat().setFromUnitVectors(y,axis).multiply(q)
}
function sample(keys,t,axis){
 let i=0
 while(i<keys.length-2&&t>keys[i+1][0])i++
 const [a,p]=keys[i],[b,q]=keys[i+1],x=clamp((t-a)/(b-a))
 // Short ease at the ends leaves speed through continuous keyframes.
 return follow(p.clone().slerp(q,lerp(x,ease(x),.28)),axis)
}
const waiting=[.46,.83,-.44,.90,.04,.44]
// Lead with the narrow edge, square the bed, then let the hitting side
// roll outward. Axial rotation here combines shoulder and forearm rotation.
// This is an estimated coaching curve, not turn data from a single camera.
const delivery=guide([
 [-1,-.225,.219,-.949, .931,.366,-.137],
 [-.822,.11,-.48,-.76, .884,.355,-.213],
 [-.654,.71,.39,-.405, .436,.057,.922],
 [-.473,.265,.923,.28, .73,-.25,.491],
 [-.279,-.02,.72,.69, 1,-.12,.038],
 [-.186,-.67,.04,.73, .72,.026,.67],
 [-.128,-.615,-.64,.46, .86,-.15,.36],
 [-.084,.04,-.77,.62, .91,.21,.105],
 [-.052,.744,-.151,.647, .711,.083,-.681],
 [-.034,.746,.32,.604, .713,.10,-.619],
 [-.018,.56,.69,.435, .91,-.31,-.115],
 [0,.119,.965,-.217, 0,0,1],
 [.029,.231,.369,-.861,-.695,.542,.431],
 [.061,.042,-.337,-.915,-.965,.312,-.094],
 [.121,-.402,-.772,-.483,-.873,.159,.431],
 [.244,-.68,-.51,.48,-.431,.158,.83],
 [.39,-.651,-.116,.381,.478,.162,.858],
 [.56,...waiting]
])
const drive=guide([
 [-.46,...waiting],[-.31,.42,.83,.185,.514,-.16,.91],
 [-.172,.691,.175,.72,-.71,.24,.647],[-.099,.768,-.273,.62,-.466,.514,.699],
 [-.045,.83,-.25,.45,-.295,.405,.864],[0,1,.063,-.17,.166,.075,.976],
 [.046,.64,.414,-.666,.491,.395,.777],[.116,.012,.723,-.701,-.083,.694,.73],
 [.185,-.716,.551,-.47,-.643,-.226,.62],[.27,-.73,.15,.6,-.455,-.812,-.372],
 [.336,-.719,.563,.467,.475,-.71,.644],[.441,-.557,.722,.14,.697,.291,.659],[.61,...waiting]
])
const backDrive=guide([
 [-.46,...waiting],[-.29,-.527,.823,.304,.58,.618,-.636],
 [-.178,-.76,.13,.61,-.587,.255,-.761],[-.075,-.822,-.209,.355,-.436,-.143,-.875],
 [0,-.94,.125,-.159,.17,-.075,-.978],[.046,-.583,.417,-.684,.471,-.51,-.674],
 [.104,.25,.61,-.75,.636,-.694,-.513],[.202,.712,.338,-.556,.665,-.217,.738],
 [.286,.777,.15,.514,.437,-.827,-.318],[.41,.666,.659,.14,.712,-.322,.648],[.61,...waiting]
])
const overhead=guide([
 [-.46,...waiting],[-.27,.172,.814,.472,.92,-.081,.541],
 [-.19,-.426,.166,.705,.8,-.18,.46],[-.098,-.029,-.685,.72,.954,.147,.242],
 [-.048,.671,-.21,.615,.69,.134,-.72],[-.022,.629,.57,.515,.813,-.34,-.57],
 [0,.166,.949,-.22,0,0,1],[.04,.16,.38,-.891,-.648,.658,.344],
 [.106,-.47,-.66,-.63,-.746,.138,.477],[.251,-.727,-.494,.173,-.138,.563,.788],
 [.348,-.081,-.767,-.652,.504,-.433,.659],[.434,.819,.142,-.274,.322,.267,.958],[.55,...waiting]
])
// Andy's racket travels through the edge-on part of his drop before
// turning up. This curve estimates bed roll. A rear camera can measure
// the visible contour but cannot distinguish the two physical faces.
const westernRoll=guide([
 [-.8,...waiting],[-.682,.474,.599,.42,-.167,.264,.941],
 [-.562,.775,.245,.508,-.463,.627,.674],
 [-.475,.793,-.277,.496,.22,.961,.113],
 [-.369,.27,-.821,.415,.963,.263,.026],
 [-.275,.068,-.926,.302,.893,.227,.372],
 [-.178,.111,-.969,.281,.702,.31,.67],
 [-.092,.173,-.905,.324,.417,.341,.851],
 [-.047,.545,-.836,.204,.146,.253,.95],
 [0,.925,-.329,-.093,.129,.082,.976],
 [.043,.88,.415,-.385,.32,.205,.911],
 [.088,-.163,.897,-.391,-.362,.385,.876],
 [.136,-.912,.083,-.338,-.287,-.575,.812],
 [.189,-.451,-.879,.076,-.553,.043,.643],
 [.257,.562,-.737,.453,-.585,-.532,.743],
 [.347,.732,.076,.688,-.263,-.836,.526],
 [.454,.235,.714,-.426,.584,.099,.815],[.523,...waiting]
])
const neutral=basis(vec(...waiting.slice(0,3)).normalize(),vec(...waiting.slice(3)))
// Carry the edge across the lift. Around impact the arm points upwards,
// where a normal defined from a world-space face can otherwise change
// sign or spin twice. Apply one continuous roll in this moving basis.
const square=basis(up,back)
function pronate(axis,t,kind,prior){
 if(t<=-.056||t>=.065)return prior
 const cut=kind==='slice'?.122:kind==='kick'?-.069:0
 const ms=t*1000
 const roll=ms<0?(-ms)*(2.83-.000104*ms*ms):-ms*(2.0-.006*ms)
 const pose=follow(square.clone(),axis).multiply(quat().setFromAxisAngle(up,roll*PI/180+cut*(1-ease(Math.abs(t)/.043))))
 const w=t<0?ease((t+.056)/.022):1-ease((t-.031)/.034)
 return w>=1?pose:prior.slerp(pose,w)
}
const cutBack=guide([
 [-.386,-.11,.98,.24,0,.36,-1],
 [-.264,.14,.79,.59,.03,.57,-.83],
 [-.146,.038,.33,.94,-.18,.97,-.31],
 [-.094,-.239,.061,.972,-.65,.765,-.24],
 [-.049,-.674,-.124,.73,-.603,.58,-.72],
 [0,-.91,-.28,-.29,0,.413,-1],
 [.05,-.59,-.29,-.712,.409,.628,-.69],
 [.093,-.23,.078,-.963,.456,.853,.022],
 [.123,.36,.139,-.925,-.16,.891,-.055],
 [.173,.69,.152,-.707,-.49,.603,-.662],
 [.24,.838,.348,-.305,-.284,.138,-.934],
 [.33,.823,.492,-.264,-.32,.09,-.931]
])
export function racketPose(axis,stroke,t,wing,amount,face,kind,western=false){
 const home=follow(neutral.clone(),axis)
 if(amount<=0)return home
 const serve=stroke==='serve',over=stroke==='smash',bh=wing<0&&!over&&!serve
 const touch=stroke==='slice'||stroke==='volley'
 let out
 if(touch){
  const z=face.clone()
  if(bh)z.negate()
  out=basis(axis,z)
  if(stroke==='slice'&&bh&&t<-.009&&t>-.40){
   // On takeback the shaft can pass directly through the usual string
   // normal. Transport a stable frame through that alignment.
   const w=Math.min(ease((t+.40)/.098),ease((-.009-t)/.042))
   const load=sample(cutBack,t,axis)
   out=w>=1?load:out.slerp(load,w)
  }
  if(stroke==='slice'&&bh&&t>.012&&t<.322){
   // The shaft can point directly along the shot during the finish.
   // Transport the string bed across that instant on the backhand.
   // The forehand chip stays out to the side throughout the finish.
   const slice=sample(cutBack,t,axis.clone())
   const w=Math.min(ease((t-.012)/.036),ease((.322-t)/.096))
   out=w>=1?slice:out.slerp(slice,w)
  }
 }else{
  const keys=serve?delivery:over?overhead:bh?backDrive:western?westernRoll:drive
  out=sample(keys,t,axis)
  if(serve||over)out=pronate(axis,t,serve?kind:'flat',out)
  const contact=serve||over?0:1-ease(Math.abs(t)/.037)
  if(contact>0){
   let z=face.clone()
   if(bh)z.negate()
   out=out.slerp(basis(axis,z),contact)
  }
 }
 return amount>=1?out:home.slerp(out,amount)
}
