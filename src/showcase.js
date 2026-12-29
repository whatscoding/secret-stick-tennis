// Read-only preview. The match, shot and score live for the duration of
// the preview only. Nothing is sent to a room or added to match records.
import {Match} from './match.js'
import {roster} from './roster.js'
import {spacing} from './strokes.js'
import {serveBall} from './movement.js'
import {finishShot,specials,fullCharge} from './finishers.js'

export function showcase(i,stage,alt,emit){
 const move=specials[i],wing=move.wing||(i===0?-1:1)
 const choice={wing,serve:i===7,volley:i===9,high:false}
 const {volley,serve}=choice
 const m=new Match({players:[i,(i+5)%roster.length],stage,alt,format:'breaker',mode:'solo',
  signatures:true,moments:false,auto:true,seed:348+i})
 const p=m.me
 m.emit=emit||(()=>{})
 p.stars=fullCharge;p.armed=true
 p.charge={special:true,type:move.kind,power:.87}
 if(serve){
  p.serveKind=p.tossKind='flat'
  serveBall(p,0,m.ball)
 }else{
  const stroke=choice.stroke=volley?'volley':move.kind==='slice'||move.kind==='drop'?'slice':wing===-1?'backhand':'forehand'
  const hit=spacing(p.d,wing,stroke)
  p.x=wing*p.d.hand*1.48;p.z=volley?3.71:i===4?7.16:11.37
  p.plan={wing,volley}
  m.ball={x:p.x+hit.across*wing*p.d.hand,y:hit.y,z:p.z-hit.depth}
 }
 if(!finishShot(m,p,choice,{wing,volley,plant:0,net:volley,press:1,quality:1}))throw new Error('No preview trajectory for '+p.d.short)
 return m
}
