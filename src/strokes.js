import {clamp,ease,lerp} from './physics.js'

// Retargeting offsets in metres, radians and fractions of a swing. Values
// describe poses for this rig. They aren't measurements of stature or joints.
//           forehand spacing   backhand spacing     stance + turn
//           x      depth   x     depth  base  FH step BH step  turn  load   lift  finish  block  hip turn
const leads=[
 /* Victor */   [.936,.627,.846,.61, .396,.061,.207,1.204,.106,.61,1.425,.28,.49],
 /* Kevin F */  [.859,.522,.809,.59, .344,.166,.235,.906,.06,.43,1.503,.36,.66],
 /* Kevin N */  [.959,.648,.865,.624,.374,.088,.206,1.07,.116,.46,1.493,.28,.58],
 /* Jimmy */    [.954,.584,.851,.613,.403,.063,.204,1.11,.113,.668,1.46,.32,.44],
 /* Kelvin */   [.823,.507,.83,.588, .386,.147,.233,.885,.129,.48,1.318,.41,.64],
 /* Vien */     [.953,.566,.999,.699,.378,.073,.239,1.09,.096,.783,1.412,.303,.52],
 /* Andy */     [.928,.573,.844,.637,.357,.18,.176,1.061,.074,.506,1.53,.32,.598],
 /* Lucas */    [.967,.618,.889,.645,.35,.083,.222,1.047,.055,.657,1.599,.36,.56],
 /* Pranav */   [.989,.682,.883,.621,.39,.036,.225,1.362,.173,.952,1.652,.244,.434],
 /* Jefferson */[.873,.538,.825,.576,.36,.058,.183,.907,.083,.508,1.489,.371,.555],
 /* Humphrey */ [.949,.577,1.026,.72,.387,.067,.259,1.132,.120,.661,1.47,.231,.524],
 /* Lance */    [.986,.626,1.016,.735,.407,.068,.266,1.126,.084,.752,1.522,.243,.508]
]
export const strokeForm=leads.map(([x,z,bx,bz,width,step,cross,turn,load,lift,finish,block,hip])=>({x,z,bx,bz,width,step,cross,turn,load,lift,finish,block,hip}))

// Andy closes up on the turn and plants the back shoe outward. Match
// recovery and the unopposed forehand study use the same foot landmarks.
export const hungClock=(t,returning)=>returning&&t<-.115?t+(t+.115)*.33:t
export function hungFoot(t){
 const fade=(a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))
 const side=fade(-.806,-.657,-.356,-.092)
 const stride=fade(-.531,-.229,.121,.414)
 const plant=fade(-.57,-.344,.08,.417)
 return {width:.282-.235*side+.055*stride,step:.146*side+.082*stride,
  toe:-.591*side-.123*plant+.192*stride,outward:.844*plant}
}

export function spacing(d,wing,kind,returning=false){
 const r=strokeForm[d.i],h=d.k.height
 if(kind==='smash')return {across:.345*h,depth:.485*h,y:2.342*h}
 if(kind==='volley')return {across:.891*h,depth:.702*h,y:1.194*h}
 const back=wing<0
 const slice=kind==='slice'
 const space=slice?1.044:back?r.bx:r.x
 const depth=slice?.717:back?r.bz:r.z
 return {across:(space-(returning?.018:0))*h,depth:(depth-(returning?.056:0))*h,y:(slice?.83:back?.963:.984+.058*r.lift)*h}
}

// The bounding values are read from observed_mph. Text without a number
// and percentages (e.g. drive vs slice) are not measurements of speed.
// Estimates for the three players without a speed overlay remain labeled.
const bounds=new WeakMap()
export function paceBands(d){
 let stored=bounds.get(d)
 if(stored)return stored
 const a=d.a,k=d.k
 const rally=[[47,48],[46,45],[49,47],[49.5,50],[41,35.5],[52,52],[46,44],[51.5,53],[52.5,51.5],[50,47],[51.5,42],[56,53]][d.i]
 const guesses=[a.forehand_pace*.59+3,a.backhand_pace*.59+3,k.s1_mph,k.s2_mph]
 const typical=[rally[0],rally[1],k.s1_mph,k.s2_mph]
 stored=['forehand','backhand','first_serve','second_serve'].map((field,i)=>{
  const text=d.speeds[field]
  const match=text.match(/^(\d+)[–-](\d+)\s*mph\b/i)
  const center=guesses[i]
  const lo=match?Number(match[1]):Math.round(center-[10,10,13,11][i])
  const hi=match?Number(match[2]):Math.round(center+[12,11,5,5][i])
  const middle=i<2?clamp(typical[i],lo,hi):
   clamp(lerp((lo+hi)/2,typical[i],.39),lo+(hi-lo)*.32,hi-(hi-lo)*.22)
  return {lo,hi,middle,observed:!!match,field}
 })
 bounds.set(d,stored)
 return stored
}
export function serveSpeed(d,second,perfect,rng,kind='flat',drive=null){
 const b=paceBands(d)[second?3:2]
 const u=rng()
 // Slice exchanges some pace for sidespin, kick for a steeper rebound.
 // The pace attribute shifts where most serves sit in the observed range.
 const pace=d.a.first_serve_pace
 const pref=(second?.0015:.004)*(pace-78)
 // A mouse stroke requests pace inside this player's own serve band.
 // Timing rewards contact quality but never fills a stationary power bar.
 const effort=drive==null?(perfect?.67+.31*u:.09+.69*u):(.036+drive*.788+(perfect?.127:0)+(u-.5)*.091)
 const rhythm=clamp(effort+pref-
  (second?0:kind==='kick'?.18:kind==='slice'?.092:0))
 return rhythm<.5?lerp(b.lo,b.middle,rhythm*2):lerp(b.middle,b.hi,rhythm*2-1)
}
export function swingSpeed(d,wing,quality,attack,arrival,shot){
 const b=paceBands(d)[wing===1?0:1]
 const a=wing===1?d.a.forehand_pace:d.a.backhand_pace
 const paceBias=(a-78)*.102
 // A service return can borrow pace, but a stretched block and a
 // well-spaced drive have different ceilings. A normal swing is near
 // the centre of the player's recorded rally range.
 const centre=clamp(b.middle+paceBias,b.lo+.5,b.hi-.5)
 const pace=clamp(attack+.012*clamp(arrival-31,-7,11)-.38*(1-quality))
 const request=pace<.51?lerp(b.lo,centre,.43+pace/.51*.57):
  lerp(centre,b.hi,Math.pow((pace-.51)/.49,1.56))
 return clamp(request*(.83+.17*quality)*(shot==='top'?.985:1),b.lo,b.hi)
}
