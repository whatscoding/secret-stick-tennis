import {Vector3} from 'three'
import {hungFoot} from './strokes.js'
import {forehandStudy} from './andy.js'
import {clamp,lerp,ease} from './physics.js'
const v=(...a)=>new Vector3(...a)
const fade=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))
// Time is measured at the hand. A return compresses the preparation
// without speeding up the last part of the release through the ball.
export function westernDrive(t,at,bed,keys,returning,flat){
 const f=keys(t,forehandStudy)
 const prep=fade(t,-.85,-.62,-.224,-.045)
 const press=fade(t,-.238,-.045,.038,.231)
 const clear=fade(t,-.24,-.141,.052,.138)
 const high=clamp((at.y-.682)/.625)
 const arm=fade(t,-.847,-.596,-.056,.12)
 const axis=v(...f.slice(3,6))
 // Pixels mostly establish the shoulder plane, vertical drop and timing.
 // Depth is ambiguous when the hoop points toward the eye. Preserve a
 // real lag, keep the head under the hand and let it catch up out front.
 axis.z*=1-.495*fade(t,-.628,-.426,-.158,-.033)
 axis.x+=.146*fade(t,-.521,-.37,-.258,-.149)
 axis.y-=.096*fade(t,-.452,-.305,-.155,-.057)
 const release=keys(t,[[-.228,.297],[-.121,.345],[-.061,.268],[-.022,.079],[0,-.092],[.04,-.475],[.099,-.382],[.18,.129],[.25,.319]])
 axis.z=lerp(axis.z,release[0],clear)
 axis.y+=press*(flat?.107:.023)+(at.y-1.13)*.053*press
 axis.normalize()
 const impact=forehandStudy[51]
 const intended=v(impact[4],impact[5]+(flat?.107:.023)+(at.y-1.13)*.053,-.092).normalize()
 const goal=at.clone().addScaledVector(intended,-bed)
 const offset=goal.clone().sub(v(...impact.slice(1,4)))
 const hand=v(...f.slice(0,3))
 // Follow the captured arc into the actual depth, height and lateral
 // spacing of the live ball. Keep the wind-up clear of the outside hip.
 const delta=t<0?ease((t+.221)/.221):1-ease(t/.248)
 hand.x=hand.x*(1-.07*prep)+delta*offset.x+.103*prep
 hand.y+=offset.y*delta*(.322+.678*press)
 hand.z=hand.z*(1-(returning?.465:.211)*prep)+delta*offset.z
 hand.y=Math.max(lerp(.551,Math.min(goal.y,.551),press),hand.y)
 const guide=v(...f.slice(6,9))
 guide.x=guide.x*.939-.064*press
 guide.y+=-.054*arm+.053*press
 guide.z-=.047*arm
 // During recovery, leave the non-hitting arm outside the chest and
 // the dominant hand on the far side of the shoulder before regripping.
 const finish=fade(t,.042,.126,.237,.38)
 hand.z-=.104*finish
 guide.x-=.126*finish
 guide.y-=.183*finish
 const yaw=clamp(f[9],-1.54,.885)*(returning?1-.185*prep:1)
 const roll=clamp(f[10]*.586+.159*press,-.13,.164)
 const hips=clamp(f[11]-.094*(1-high)*press,.759,.936)
 const elbow=v(...f.slice(12,15))
 elbow.addScaledVector(offset,.461*delta)
 elbow.z-=.128*prep+.063*finish
 elbow.x+=.08*prep+.049*press
 return {hand,axis,intended,guide,elbow,yaw,roll,hips,prep,press,stance:hungFoot(t),
    weight:1-ease((t-.227)/.231),guideWeight:1-ease((t-.086)/.21),
    bank:fade(t,-.643,-.407,-.263,-.039)}
}
