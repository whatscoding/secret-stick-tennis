import {BASE,W,SERVICE} from './physics.js'
import {avatarScale,servePoint} from './movement.js'

// First and second serve depth in feet (inside the reported bands), half
// stance width, hip drop and racket height correction in local metres.
// Depth bands come from return_of_serve. Width, bend and angles are
// estimates from the stance descriptions, not measured joint coordinates.
export const receivers=[
 [1.65,1.45,.384,.047,-.036], // Victor
 [1.55,1.35,.364,.038,-.066], // Kevin Fu
 [3.15,2.75,.368,.034,-.047], // Kevin Nguyen
 [1.64,1.46,.389,.041,-.054], // Jimmy
 [1.64,1.38,.376,.045, .067], // Kelvin
 [1.6, 1.4, .364,.041, .044], // Vien
 [1.55,1.28,.346,.032,-.035], // Andy
 [1.68,1.39,.375,.043,-.046], // Lucas
 [1.71,1.48,.393,.033,-.012], // Pranav
 [1.48,1.15,.321,.031,-.024], // Jefferson
 [2.55,1.05,.382,.052,-.084], // Humphrey
 [1.34,1.03,.392,.048,.027] // Lance
]
export const serviceOffset=doubles=>doubles?2.06:.96
export function returnStation(player,server,doubles,lane,second){
 const sc=avatarScale(server)
 // Use the visible serving position, not a peek at the intended target,
 // pace or spin. Work in receiver coordinates with the alley positive.
 const q=servePoint(server,'flat',false)
 const sx=-serviceOffset(doubles)-lane*q.x*sc*server.hand
 const sz=BASE+.46+q.z*sc
 const z=BASE+.3048*receivers[player.i][+second]
 const line=sz+SERVICE
 const axis=(Math.atan2(-sx,line)+Math.atan2(W-sx,line))*.5
 const x=sx+Math.tan(axis)*(sz+z)
 return {x:lane*x,z,yaw:lane*player.hand*axis}
}

// Rotate and narrow the feet while the split step is airborne. The upper
// body can continue unwinding after landing without dragging the soles.
export function returnBase(p){
 if(!p.receive||p.receive<1&&!p.split)return 0
 if(!(p.split>0))return 1
 const u=Math.max(0,Math.min(1,p.d?(p.split-.031)/.107:(p.split-.113)/.087))
 return u*u*(3-2*u)
}
