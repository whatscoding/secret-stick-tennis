// No bonus tables. A player's acceleration, court coverage and tolerance
// affect different systems. The attribute array is the pack's original order.
import {clamp} from './physics.js'
import {movement} from './movement.js'
export const attributes=d=>Object.values(d.a)
export function playingStyle(d,i){
 const t=movement[i],a=d.a
 return {load:t.fh,recover:(t.fhEnd+t.bhEnd)*.201,stamina:a.rally_tolerance,
  speed:a.footwork_acceleration,spin:a.forehand_spin}
}

// Shown attempts in the notes. Edited sequences, mixed first+second tallies,
// and clips with no number of attempts are not treated as trials.
// A small window gently informs dispersion. It cannot guarantee a make.
const windows=[
 [[1,4],[3,3],[3,4]], // Victor
 [null,[6,6],[3,3]], // Kevin Fu
 [null,null,[7,7]], // Kevin T.
 [[6,6],null,null], // Jimmy
 [null,[3,4],null], // Kelvin
 [[7,7],[0,1],null], // Vien
 [null,null,[6,6]], // Andy, far-side returns in the notes
 [null,[8,9],[2,3]], // Lucas
 [null,null,[4,4]], // Pranav
 [null,null,[4,7]], // Jefferson, both ends
 [[4,6],[2,2],[3,6]], // Humphrey
 [[2,2],[7,7],[4,6]] // Lance
]
export function sampleAdjustment(d,index){
 const obs=windows[d.i]?.[index]
 if(!obs)return 1
 const [made,n]=obs
 const base=[.64,.9,.78][index]
 return clamp(1+1.65*(n*base-made)/(n+23),.88,1.12)
}
export function shotTraits(d,wing,stroke,shot,incoming){
 // Cues describe a real action after contact. They never alter physics.
 let label=''
 if(incoming.serve)label=stroke==='slice'?'Chip return':'Return'
 else if(stroke==='volley')label=shot==='drop'?'Drop volley':'Volley'
 else if(stroke==='smash')label='Overhead'
 else if(shot==='slice')label=wing<0?'Backhand slice':'Forehand slice'
 else if(stroke==='backhand'&&d.k.bh_type==='1HBH'&&shot!=='lob')label='One-hander'
 else if(shot==='top'&&d.hand===-1&&wing>0)label='Lefty topspin'
 return {label}
}
