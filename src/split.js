// Seconds relative to the other racquet's strike. A split has a loading
// phase on court, short flight and cushioned landing. The individual bounce
// setting changes elevation and timing. A player already sprinting uses a
// much smaller check step and keeps the current support leg.
import {clamp,ease} from './physics.js'
export const splitDelay=d=>.116+.033*clamp(d.k.split_bounce)
// Hold the first push through the initial 27 ms of weight acceptance.
// A player already in stride can continue a crossover without stopping.
export const settleTime=.027
export function startSplit(p,remaining){
 // Decide once, before the reversal. Crossing zero velocity on a cut
 // must not turn an already planted check step into a second airborne hop.
 if(!(p.split>0)){
  const speed=Math.hypot(p.vx,p.vz),stride=Math.hypot(p.strideX||0,p.strideZ||0)
  p.movingSplit=speed>.73||stride>1.15
  p.checkStep=Math.max(speed,stride)>3.58
 }
 p.split=remaining
}
export function beforePush(p){
 if(p.movingSplit||p.checkStep||Math.hypot(p.vx,p.vz)>.73)return 0
 return p.split>0?p.split+settleTime:Math.max(0,(p.absorb||0)-(.154-settleTime))
}
export function advanceSplit(p,dt){
 p.absorb=Math.max(0,(p.absorb||0)-dt)
 const before=p.split
 p.split=Math.max(0,before-dt)
 if(before>0&&!p.split)p.absorb=.154+before-dt
 if(!p.split&&!p.absorb)p.movingSplit=p.checkStep=false
}
export function splitAction(p,run){
 const left=p.split||0
 // The timing flag protects a live stride from the movement lock. Visually
 // a side shuffle still needs a split. Only a committed sprint stays low.
 const intensity=p.checkStep?.13:1-ease((run-.36)/.53)*.94
 const u=clamp(left/.158)
 const up=p.checkStep?0:4*u*(1-u)*intensity
 const load=ease((.24-left)/.046)*ease((left-.148)/.046)*intensity
 const t=clamp(1-(p.absorb||0)/.154)
 const sink=ease(t/.31)*ease((1-t)/.69)*intensity
 const spring=p.d.k.split_bounce
 return {up,load,sink,rise:up*(.031+.018*spring),drop:load*.051+sink*(.052+.024*spring)}
}
