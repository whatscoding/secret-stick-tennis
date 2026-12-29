import {chip} from './phrases.js'
import {sourceBackhand,prepareTake} from './backhands.js'
import {playerForehand} from './player-forehands.js'
import {playerDrive} from './player-drives.js'
import {playerSlice} from './player-slices.js'

// Only a forehand emergency chip lacks a profile or source take. Keep it
// separate from backhand slices, which have individual timing and angles.
const pickup={...chip,mark:chip.stroke.find(row=>row[0]===0),angle:155}
// In the lab show the original contact height, distance and clock. A
// live match adapts the same local swing to the incoming ball. If there
// isn't a special take for a particular variant, demonstrate the live fit.
export function studioTake(d,kind,variant='standard'){
 if(!['forehand','backhand','slice'].includes(kind))return null
 const w={stroke:kind,wing:kind==='forehand'?1:-1,returning:variant==='return',
  wide:variant==='wide',highSlice:variant==='high',hit:{}}
 const c=phraseFor({d,study:true,swing:w,source:variant})
 if(!c?.direct)return null
 if((w.returning||w.wide||w.highSlice)&&c===phraseFor({d,swing:{stroke:kind,wing:w.wing,hit:{}}}))return null
 return c
}
export function phraseFor(p){
 const w=p.wind||p.swing
 if(!w?.hit)return null
 const {d}=p
 if(w.stroke==='backhand'&&w.wing===-1){
  return sourceBackhand(d,p.study&&p.source||w.take)??prepareTake(playerDrive(d,w),d)
 }
 if(w.stroke==='forehand'&&w.wing===1)return prepareTake(playerForehand(d,w),d)
 if(w.stroke==='slice')return w.wing===1?pickup:prepareTake(playerSlice(d,w),d)
 return null
}
