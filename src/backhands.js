import {Vector3,Quaternion,Euler} from 'three'
import {measuredBackhands as clips} from './technique-takes.js'
import {equipment} from './gear.js'
import {avatarScale,backhandTakes} from './movement.js'
import {key} from './timed-rows.js'
import {clamp} from './physics.js'

// One normalized racket clock for drives and cuts. Skeletal samples keep
// their timestamp in milliseconds relative to the ball crossing the strings.
const rad=Math.PI/180
const Y=new Vector3(0,1,0)
const axisAt=q=>Y.clone().applyQuaternion(q)
const gripStates=[
 // wrist bend, forearm roll cue. Final palm orientation still follows
 // the handle and the grip bevel, preserving the knuckle contact.
 [0,0],[.18,.11],[.38,-.16],[-.1,.38],[-.08,-.42],[-.164,-.64]
]
// The neutral shaft points at the net (-Z), with its normal along +X.
// Keep the sign of the quaternion on the *unwrapped* heading. Rebuilding
// from a matrix each frame loses which way the player is turning the grip.
const level=new Quaternion(-.5,.5,-.5,.5)
export function orient([pitch,yaw,face]){
 return new Quaternion().setFromEuler(new Euler(pitch*rad,-yaw*rad,0,'YXZ'))
  .multiply(level).multiply(new Quaternion().setFromAxisAngle(Y,-face*rad))
}
function racket(c,u){
 if(!c.spheres)return orient(key(c.angles,u))
 let i=0
 while(i<c.angles.length-2&&u>c.angles[i+1][0])i++
 const a=c.angles[i][0],b=c.angles[i+1][0]
 return c.spheres[i].clone().slerp(c.spheres[i+1],clamp((u-a)/(b-a)))
}

// A short return cannot complete a long rally loop in the time allowed.
// Run the racket along its original measured path, easing through the
// clustered angle samples at impact. Keep the same contact attitude and
// the order of the observed racket positions through the turn.
const returns=new WeakMap()
function returnRacketTime(c,t){
 if(t===0||t<=-104||t>=224)return t
 let map=returns.get(c)
 if(!map){
  const at=t=>racket(c,key(c.clock,t)[0])
  const hit=at(0)
  const half=(sign,span)=>{
   let last=hit,dist=0
   const rows=[[0,0]]
   for(let i=4;i<=span;i+=4){
    const a=at(sign*i)
    dist+=Math.max(last.angleTo(a),1e-5)
    rows.push([dist,i])
    last=a
   }
   const mean=dist/span
   const edge=Math.min((dist-rows.at(-3)[0])/8,mean*.75)
   return {span,rows,dist,edge,mean}
  }
  const lead=half(-1,104),follow=half(1,224)
  const peak=clamp((lead.mean+follow.mean)*.61+.016,.028,.0332)
  map={lead,follow,peak}
  returns.set(c,map)
 }
 const {rows,span,dist,mean,edge}=t<0?map.lead:map.follow
 const scale=Math.abs(t)/span
 const shape=(map.peak-edge)/(mean-edge)
 // Integrate a decaying angular speed over this side of impact.
 const distance=edge*Math.abs(t)+(dist-edge*span)*(1-(1-scale)**shape)
 return Math.sign(t)*key(rows,distance)[0]
}

export function sampleTake(c,ms,shortReturn=false,racketMs=ms){
 const [u]=key(c.clock,ms)
 const rt=shortReturn?returnRacketTime(c,racketMs):ms
 const racketU=rt===ms?u:key(c.clock,rt)[0]
 const rot=racket(c,racketU)
 const a=key(c.stroke,ms),[angle]=key(c.bend,ms)
 const [roll,flex,hold]=key(c.cues,racketU)
 const row=[...a.slice(0,3),...axisAt(rot).toArray(),...a.slice(3),hold]
 return {u,rot,row,angle,roll,flex,hold}
}
export {sampleTake as sampleBackhand}
export function sourceBackhand(d,variant){
 const which=backhandTakes[d.i]
 if(!which)return null
 const c=clips[which[Number(variant==='alternate')]]
 return prepareTake(c,d,true)
}
export function prepareTake(c,d,pilot=false){
 if(!c||c.direct)return c
 c.direct=true
 if((pilot&&c.clip===20)||c.slerp)c.spheres=c.angles.map(a=>orient(a.slice(1)))
 if(!c.cues)c.cues=c.events.map(([u,w,hand])=>[u,...gripStates[w],
  hand===2?.19:hand===3||(!pilot&&hand>=5)?0:1])
 // Two hands stay together for the wrap. A one-handed drive uses the
 // guide hand on the throat only until the arms start to separate.
 if(pilot&&d.i===11){
  c.cues.splice(3,0,[.374,.278,-.02,1])
  c.cues.splice(c.cues.length-1,0,[.905,-.03,.084,0])
 }
 const sc=avatarScale(d),spec=equipment[d.i]
 const anchor=sampleTake(c,0).row
 c.mark=[0,...anchor]
 const root=key(c.hip,0)
 c.hit=anchor.slice(0,3).map((n,j)=>(n+root[j])*.01*sc+anchor[j+3]*spec.center)
 return c
}

// Protect measured timing through the turn, acceleration and follow-through.
// Only compress the outside of a take for a late read in a live rally.
export function sourceClock(c,ms,span,extraFinish=Infinity){
 const leading=ms<0
 // Long clips include waiting to read the incoming ball. A live return
 // already has that split step. Omit idle lead-in before compressing the
 // rest, so the unit turn cannot run at five times the recorded speed.
 // Cap the excess on long backhand finishes so the grip can settle
 // behind the shoulder before the ready pose takes over.
 const horizon=leading?Math.min(-c.clock[0][0],span+346):Math.min(c.clock.at(-1)[0],span+extraFinish)
 const contact=Math.min(leading?144:205,span*.56)
 const rear=Math.max(0,Math.abs(ms)-contact)/Math.max(1,span-contact)
 return ms+(leading?-1:1)*(horizon-span)*rear*rear
}
