import {ease,lerp,clamp} from './physics.js'

// A single service motion in a right-handed court frame. The root mirrors
// the whole sequence for a left-hander. Times are phase landmarks, mapped
// to the athlete's release, leg drive and impact in positionBody.
// Park the ball at the throat, not across the body in a camera projection.
export const setGrip=[.305,1.001,-.146,-.225,.219,-.949]
export const setBall={x:.237,y:1.054,z:-.375}
export const tossRelease={x:.018,y:1.607,z:-.69}
export const serviceFrames=[
 [-1,...setGrip],
 [-.936,.302,.945,-.13,-.184,.026,-.981],
 [-.839,.335,.853,-.052,.134,-.413,-.9],
 [-.70,.413,.91,.129,.631,-.515,-.583],
 [-.573,.371,1.023,.29,.782,.023,-.203],
 [-.466,.202,1.16,.466,.433,.791,.283],
 // At full loading the hand stays close to the back shoulder and
 // the elbow flexes, rather than letting both arms reach straight up.
 [-.347,.084,1.288,.525,.175,.937,.33],
 [-.259,.091,1.353,.486,-.027,.858,.572]
]
// Separate pelvis and shoulder turns. The front shoulder points across
// the net throughout the toss. The belt opens first as the legs extend.
export function serviceTurn(ad,hand,u,fold,recovery){
 const lane=(ad?-1:1)*hand
 const uncoil=ease((u+.172)/.231),open=ease((u+.239)/.266)
 const address=-1.31+.116*lane
 const chest=lerp(lerp(address,-1.68+.063*lane,u<-.28?fold:1),.524,uncoil)
 const belt=lerp(-.999+.09*lane-.196*fold,.287,open)
 return {
  chest:lerp(chest,-.074,recovery),belt:lerp(belt,-.041,recovery),
  front:-.424+.086*lane,back:-1.503+.044*lane
 }
}

// At impact the rear leg may already be lifting, stay low or step through.
// The lengths of the balance phase were read individually from the film.
// Raise at contact, time to high point, hold to, return, peak rise, torso
// pitch on landing, foot separation at set, start and end of rear foot slide.
const profiles=[
 [.139,.235,.294,.526,.562,.737,.178,-.593,-.329],
 [.09,.097,.145,.325,.248,.346,.223,-.6,-.29],
 [.06,.258,.298,.498,.569,.697,.175,-.69,-.253],
 [.073,.212,.25,.438,.418,.659,.207,-.665,-.333],
 [.13,.173,.226,.419,.498,.71,.213,-.702,-.242],
 [.041,.108,.16,.32,.281,.542,.202,-.612,-.285],
 [.035,.157,.251,.441,.428,.635,.179,-.731,-.365],
 [.036,.219,.389,.561,.682,.822,.151,-.814,-.432],
 [.033,.242,.345,.549,.657,.809,.188,-.639,-.284],
 [.076,.189,.248,.42,.432,.614,.19,-.65,-.31],
 [.02,.172,.295,.507,.595,.732,.166,-.747,-.362],
 [.046,.215,.349,.539,.64,.786,.201,-.752,-.381]
]
export function landing(d,t,second=false){
 const out=d.i===0&&second
 const [at,peak,hold,end,rise,pitch,stance,startSlide,stopSlide]=out?
  [.086,.208,.247,.445,.405,.524,.211,-.596,-.354]:profiles[d.i]
 const grounded=d.k.srv_grounding==='grounded'
 const drive=grounded?ease((t-.018)/Math.max(.067,peak-.018)):t<0?at*ease((t+.078)/.078):lerp(at,1,ease(t/peak))
 const kick=drive*(1-ease((t-hold)/(end-hold)))
 return {kick:clamp(kick),rise,pitch,stance,startSlide,stopSlide,hold,end,out}
}
