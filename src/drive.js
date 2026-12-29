import {Vector3} from 'three'
import {clamp,ease,lerp} from './physics.js'
import {strokeForm} from './strokes.js'
import {driveLead,driveFinish} from './movement.js'

const v=(...xyz)=>new Vector3(...xyz)
const up=v(0,1,0),across=v(0,0,1)
const {abs,max,min}=Math
// Preserve the real clock around impact. Stretch the preparation and
// deceleration only, with a continuous derivative on the join.
export function driveTime(d,wing,stroke,returning,time){
 const length=time<0?driveLead(d,wing,stroke,returning):driveFinish(d,wing,stroke)
 const u=clamp((abs(time)-.116)/(length-.116))
 return time+(time<0?length-.46:.61-length)*u*u
}

// Solve the shoulder, hand and sweet spot as a triangle. A ball too
// close to the shoulder forces a folded arm even with a square racket.
// Work in the player's mirrored local space. Lengths are in metres.
export function driveReach(d,one,two,ball,returning){
 const full=one?.611:two?.598:d.k.fh_arm==='compact-bent'?.604:.609
 // Preserve some flex for a tight body return. A deep or wide ball
 // allows a longer radius and more time to unwind.
 const tight=ease((.963-Math.hypot(ball.x,ball.z))/.322)
 return full-(two?.03:one?.009:.019)*tight-(returning&&!one?.002:0)
}

// Find the shaft on the contact cone that lets the hand lead the head.
// Start with a nearly level racket, preserving a lower tip for a Western
// grip. On high or wide reaches the nearest feasible plane takes over.
export function contactShaft(ball,shoulder,neutral,bed,reach,wing){
 const ray=ball.clone().sub(shoulder),span=max(.001,ray.length())
 ray.divideScalar(span)
 const along=clamp((span*span+bed*bed-reach*reach)/(2*span*bed),-1,1)
 const side=v(-wing*ray.z,0,wing*ray.x)
 const horizontal=side.length()
 if(horizontal<.0001)return neutral.clone()
 side.divideScalar(horizontal)
 const normal=side.clone().cross(ray)
 const radial=Math.sqrt(max(0,1-along*along))
 const vertical=clamp((neutral.y-along*ray.y)/max(.001,horizontal),-.88*radial,.88*radial)
 return ray.multiplyScalar(along).addScaledVector(normal,wing*vertical)
  .addScaledVector(side,Math.sqrt(max(0,radial*radial-vertical*vertical))).normalize()
}

// Grip and shaft live in the same local right-hander frame. The near
// contact samples follow the actual intercept, including on a wide step.
// Use separate arcs for a short block, a wrap and the one-hander's fan.
export function driveCurve(d,wing,t,grip,axis,ready,keys,track,returning,shot){
 const f=strokeForm[d.i]
 const back=wing===-1,one=back&&d.k.bh_type==='1HBH',two=back&&!one
 const compact=!back&&d.k.fh_arm==='compact-bent'
 const wiper=!back&&d.k.fh_finish.includes('wiper')
 const block=returning?f.block:0
 const short=!back&&d.k.fh_finish==='short'
 const length=clamp(1-.85*block-(compact?.10:0)-(short?.09:0),.46,1)
 const curl=(wiper?.95:short?.18:.54)*length
 const arc=back?(one?.76:.42):d.k.fh_loop
 const spin=(shot==='flat'?.83:shot==='top'?1.09:1)*(back?one?.62:.53:f.lift)
 const low=clamp((.95-grip.y)/.58)
 const high=clamp((grip.y-1.13)/.61)
 const x=grip.x*wing,y=grip.y,z=grip.z
 const rx=clamp(x-.395,-.24,.46),ry=clamp(y-1,-.6,.62),rz=clamp(z+.52,-.36,.5)
 const rise=1.123+.284*arc-.145*low+.176*high
 const through=(.93+.09*length)*(one?.89:1)
 const swing=one?.422:two?.457:.473
 const slice=spin*(one?.169:.247)
 // The hand leads, the string bed follows. Avoid an inert stop at the
 // contact sample, then keep extending in front of the chest before folding.
 const impact=u=>{
  const axisNow=axis.clone().applyAxisAngle(up,wing*u*through*swing)
    .applyAxisAngle(across,wing*u*(.086+slice)*through)
  return [u*.024,grip.x-(.033*u+.022*u*u)*wing*through,
   y+(.035+spin*.078)*u*through,z+(-.119*u+.018*u*u)*through,...axisNow.toArray()]
 }
 const release=(angle,lift)=>axis.clone().applyAxisAngle(up,wing*angle)
   .applyAxisAngle(across,wing*lift).normalize().toArray()
 const spread=one?.045:two?.044:.137
 const loadZ=one?.11:two?.047:.174
 const prep=[
  [-.46,...ready],
  [-.356,wing*(.232+spread*.11),rise-.032,-.435,wing*.278,.88,-.192],
  [-.281,wing*(.347+spread*.37),rise+.068*arc,-.303+.134*length,
   wing*(one?.173:.385),.905,(one?.08:.277)*length],
  [-.207,wing*(.349+spread*.83+.14*rx),rise-.013-.15*low+.075*high,-.196+(loadZ+.196)*length+.09*rz,
   wing*(one?.316:.621),one?.698:.423,(one?.381:.544)*length],
  [-.146,wing*(.367+spread+.34*rx),lerp(1.04+.072*arc,y,.412)-.072*low,
   -.129+loadZ*length+.28*rz,wing*(one?.548:.662),one?.314:.016,.715*length],
  [-.092,wing*(.371+spread*.92+.667*rx),lerp(.894-.232*spin,y,.736)-.117*spin,
   lerp(z,-.017+.034*length,.76)+.34*rz,wing*.656,one?-.114:-.19-slice,.831*length],
  [-.053,wing*(x+.021+.022*length-.018*rx),y-.066-.127*spin,z+.259*through,
   ...release(-.623*through,-.133-slice)],
  impact(-1),[0,...grip.toArray(),...axis.toArray()],impact(1)]
 const passY=clamp(y+.098+.176*spin,.41,1.727)
 const reachZ=max(-.868,z-.251*through)
 const finishY=lerp(one?1.58:two?1.49:f.finish,1.32,block*.65)
 const finishX=-wing*(.297+.118*length)
 const path=one?[
  ...prep,
  [.055,grip.x+.159,passY,reachZ,...release(.767,.312)],
  [.099,.032+rx*-.48,lerp(passY,1.30,.62),-.848+.185*rz,-.048,.631,-.779],
  [.159,.41,1.426+.102*ry,-.735,.326,.858,-.42],
  [.223,.64,finishY-.084,-.603,.367,.898,-.14],
  [.298,.684,finishY-.073,-.508,.429,.859,.167],
  [.384,.551,1.401,-.413,.461,.854,.151],
  [.489,.235,1.195,-.437,.34,.913,-.083],[.61,...ready]
 ]:[
  ...prep,
  [.055,(x-.156-.021*length)*wing,passY,reachZ,...release(.864*through,.237+slice)],
  [.098,(.052+.47*rx)*wing,lerp(passY,1.335+.072*spin,.58),-.775+.22*rz,
    -.074*wing,.65+.213*curl,-.773],
  [.15,wing*(-.167+.161*rx),lerp(finishY,1.35+ry*.29,.30),-.667+.082*rz,
    -.531*wing,.756-.117*curl,-.481],
  [.216,finishX*.93,finishY+.059-.032*curl,-.463+.051*length,-.787*wing,.665-.246*curl,.085+.283*length],
  [.289,finishX,finishY+.048-.105*curl,-.32+.079*length,-.61*wing,.621-.348*curl,.627*length],
  [.365,finishX*.91,finishY-.099*curl-.034,-.286,-.592*wing,.75-.23*curl,.426*length],
  [.481,-.144*wing,1.153,-.421,-.429*wing,.841,-.096],[.61,...ready]
 ]
 const a=keys(t,path)
 const hand=v(...a.slice(0,3)),shaft=v(...a.slice(3)).normalize()
 // Keep identifiable preparation height and timing from the video,
 // without projecting a noisy 2D wrist through the body during release.
 const before=ease((t+.435)/.156)*ease((-.069-t)/.102)
 if(track&&before>0){
  const w=before*track.confidence
  hand.y+=w*clamp(.874+track.hy-hand.y,-.15,.143)*.39
  hand.x+=w*clamp(track.hx-hand.x,-.137,.137)*.32
  hand.z+=w*clamp(track.elbow-.72,-.27,.27)*.188*length
 }
 const coil=(one?1.395:two?1.233:f.turn*.73+.404)-.255*block
 const finish=one?-.59:two?1.062:.895+.319*curl
 const shoulder=keys(t,[[-.46,.0],[-.345,-.63*coil],[-.236,-coil],[-.151,-coil*.987],
   [-.089,-coil*(one?.98:.708)],[-.035,one?-1.16:two?-.674:-.293],
   [.016,one?-1.114:two?-.255:.165],[.093,one?-.818:finish*.748],
   [.194,finish],[.285,finish*.967],[.378,finish*.683],[.492,finish*.197],[.61,0]])[0]
 const yaw=wing*(shoulder+(track?clamp(.58-track.turn,-.3,.3)*before*.34:0))
 const handReach=clamp(d.k.left_arm_point)
 const set=one?1-ease((t+.184)/.139):1-ease((t+.331)/.121)
 const gripBoth=two?1:max(set,ease((t-.439)/.148))
 // Let the off hand fold in ahead of the elbow. It stays on the throat
 // through a one-handed takeback and then moves *back*, below the shoulders.
 const free=one?v(...keys(t,[
  [-.34,-.43,1.24,-.23],[-.202,-.501,1.19,.016],[-.109,-.566,1.052,.142],
  [-.024,-.451,1.014,.462],[.094,-.517,1.142,.693],
  [.198,-.605,1.264,.568],[.302,-.647,1.238,.362],[.399,-.487,1.091,-.064],[.492,-.228,1.119,-.374],[.61,-.08,1.04,-.435]
 ])):v(...keys(t,[
  [-.46,-.018,1.05,-.443],[-.329,.156,1.19,-.48],[-.257,.259+.099*handReach,1.247,-.608],
  [-.177,.336+.216*handReach,1.276-.116*low,-.61-.085*handReach],
  [-.101,.115+.097*handReach,1.255-.146*low,-.67],
  [-.03,-.218,1.243-.091*low,-.577],[.049,-.373,1.231,-.435],
  [.15,-.277,1.22,-.391],[.241,-.153,1.237,-.363],
  [.32,-.147,1.175,-.322],[.428,-.196,1.111,-.387],[.61,-.08,1.04,-.435]
 ]))
 if(track&&!back&&before){
  free.y+=clamp(.87+track.fy-free.y,-.177,.177)*before*track.other*.32
  free.x+=clamp(track.fx-free.x,-.173,.173)*before*track.other*.34
 }
 return {hand,shaft,free,gripBoth,yaw}
}
