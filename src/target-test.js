import {BASE,clamp,legal,sample} from './physics.js'
import {matchFlight} from './dynamics.js'
import {patternRead} from './drill-read.js'
import {readPlay} from './coach.js'

// An aim experiment uses the recorded strike, including its spin axis,
// pace and execution error. Only the intended bounce point can move.
// Neither the coach nor the court replay advances the match RNG.
export function tryTarget(s,prev,lesson,x,depth){
 if(!s?.window||!prev?.contact?.feed||!lesson||!s.grade||s.side!==1)return null
 const [left,right,near,far]=s.window
 const {contact:c,players,side,slot,at:from,shot}=s
 const to={x:clamp(x,left,right),z:-clamp(depth,near,far)}
 const opponents=players.filter(p=>p.side!==side).sort((a,b)=>Math.abs(a.z)-Math.abs(b.z))
 const front=opponents[0]
 const dip=lesson.plan==='dip'?players.find(p=>p.slot===(lesson.doubles?3:1)):null
 const volleyDepth=dip?Math.abs(dip.z):opponents.length===2&&opponents.every(p=>Math.abs(p.z)<6.65)?Math.abs(opponents[0].z+opponents[1].z)*.5:0
 const path=matchFlight({from,to,side,slot,shot,...c.expected,...c.effect,doubles:!!lesson.doubles,quality:c.quality,volleyDepth})
 const idea={...s,f:path}
 const read=patternRead(lesson,idea,readPlay(idea,prev))
 const decision=read.strategy+read.choice,original=s.grade.strategy+s.grade.choice
 // A depth crossing describes the path past a stationary racket line.
 // Don't claim a predicted winner, interception or unplayed bounce.
 let crossing=null
 if(!path.blocked&&front.z>=path.z1&&front.z<0){
  let a=path.cross,b=path.length
  for(let j=0;j<14;j++){
   const mid=(a+b)/2
   if(sample(path,mid).z>front.z)a=mid
   else b=mid
  }
  const q=sample(path,b)
  crossing={x:q.x,y:q.y,z:q.z,gap:Math.abs(q.x-front.x),time:b}
 }
 return {to,path,read,decision,original,crossing,front,width:s.width,inside:legal(path,s.width)&&!path.blocked}
}

// Keep the marked area inside the lines, even on a sharp doubles angle.
export function targetZone(s,to){
 const depth=-to.z
 return [Math.max(-s.width,to.x-.78),Math.min(s.width,to.x+.78),Math.max(0,depth-1.04),Math.min(BASE,depth+1.04)]
}
export function attemptResult(s,zone){
 if(!s||s.slot!==0)return 'No contact'
 const [left,right,short,long]=zone,f=s.f
 if(f.blocked)return 'Net'
 if(s.returned&&s.played<f.length-1e-4)return 'Intercepted'
 if(!s.inside)return 'Out'
 if(f.x1<left-f.printX||f.x1>right+f.printX)return f.x1<left?'Left of target':'Right of target'
 if(-f.z1<short-f.printZ)return 'Short of target'
 if(-f.z1>long+f.printZ)return 'Beyond target'
 return 'Target hit'
}
