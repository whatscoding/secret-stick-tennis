// A replay and an online spectator both sample between immutable poses.
// Keep discrete state (identity, action, score) on the earlier tick.
import {lerp} from './physics.js'
import {advanceSplit} from './split.js'

const motion='x z vx vz strideX strideZ foot runBlend turnBlend readyWing stamina cradle'.split(' ')
const action='time waiting miss pathTilt shift intro abort originX originZ'.split(' ')
// Split and landing are countdowns. Interpolating from zero to a new
// countdown would play the entire jump backwards before takeoff. Advance
// the recorded footwork clock through the serve transition as well.
export function footClock(p,next,elapsed,span){
 if(!(elapsed>0&&span>0&&span<.15))return
 if(p.split>0||p.absorb>0)advanceSplit(p,elapsed)
 else if(next.split>.16&&next.split+span-elapsed<=.24){
  p.split=next.split+span-elapsed
  p.checkStep=next.checkStep
 }
}
export function tween(out,a,b,k,fields){
 for(const field of fields)if(Number.isFinite(a[field])&&Number.isFinite(b[field]))out[field]=lerp(a[field],b[field],k)
}
function blendAction(p,key,a,b,k){
 const t=a[key]
 if(!t)return
 // The last few milliseconds of the backswing end at the actual strike.
 // Delaying this handoff by one network packet can freeze the racket
 // throughout its fastest travel.
 const contact=key==='wind'&&!b.wind&&b.swing?.time===0&&t.time<=0
 const u=contact?b.swing:b[key]
 if(!u||t.stroke!==u.stroke||t.wing!==u.wing||Math.abs(u.time-t.time)>.18||(!contact&&t.shot!==u.shot))return
 const q=p[key]={...t}
 tween(q,t,u,k,action)
 if(contact){q.waiting=(t.waiting||0)*(1-k);q.miss=(t.miss||0)*(1-k)}
 if(t.hit&&u.hit){
  q.hit={...t.hit}
  tween(q.hit,t.hit,u.hit,k,['x','y','z'])
 }
}
export function interpolatePlayer(p,a,b,k){
 tween(p,a,b,k,motion)
 if(a.soles&&b.soles)p.soles=a.soles.map((x,j)=>lerp(x,b.soles[j],k))
 blendAction(p,'swing',a,b,k)
 blendAction(p,'wind',a,b,k)
 return p
}
