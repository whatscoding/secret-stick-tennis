// The command is a toggle, never a point or a requested flight. Only the
// authoritative Match can bank clean contacts, pick a trajectory and spend it.
import {BASE,W,clamp,ease,lerp,legal,sample} from './physics.js'
import {matchFlight} from './dynamics.js'

export const fullCharge=5
export const impactAt=1.52, landingAt=2.68, walkTime=2.43
// Stable roster IDs. atlas/tile select one transparent illustration per player.
// lateral: same or opposite sideline relative to contact, or vacated court.
const catalogue=[
 // title, tennis action, cue, shot, required wing, landing, depth, exit mph, spin, curve, colours, sheet, tile
 ['Line Cutter','Down-the-line slice','Either side','slice',0,'line',11.52,65,-2450,-365,'#ff6423','#ffdf59',1,0],
 ['Return to Sender','Blocked redirect','Any drive or return','flat',0,'open',10.8,69,710,-190,'#19e9e1','#abffdf',3,1],
 ['Twin Rail','Two-handed drive','Backhand','flat',-1,'line',11.32,80,1460,220,'#409bff','#cae8ff',3,2],
 ['Last Inch','Baseline counter','Either side','top',0,'open',BASE-.16,77,2270,210,'#248cff','#75f6ff',2,3],
 ['Soft Touch','Feather drop','Low ball or volley','drop',0,'cross',2.45,34,-2490,-410,'#28e2bb','#f5ff98',3,0],
 ['Southpaw','Lefty hook','Forehand','top',1,'cross',7.24,70,3280,1260,'#6f74ff','#8cfaff',1,3],
 ['Flip Side','Western forehand flip','Forehand','top',1,'open',9.62,81,3620,-960,'#ae56fb','#ff95d5',2,0],
 ['Lift Off','Jump serve or drive','Serve or rally','flat',0,'line',10.67,85,1220,180,'#384dff','#94ecff',3,3],
 ['Heavy Traffic','Full-power forehand','Forehand','flat',1,'open',11.46,93,2210,-260,'#f92e51','#ffb23a',1,2],
 ['Cut In','Step-in punch','Drive or volley','flat',0,'cross',6.58,65,1040,-130,'#96df21','#f6ff76',2,2],
 ['Knife Edge','One-handed skid','Backhand','slice',-1,'cross',8.41,58,-2990,910,'#ff4233','#ffc884',2,1],
 ['Rush Hour','Angled one-hander','Backhand','top',-1,'cross',4.97,67,2840,690,'#00b6fc','#e1fbff',1,1]
]
export const specials=catalogue.map(([name,shotName,cue,kind,wing,lateral,depth,speed,rpm,curve,ink,light,sheet,tile],id)=>
 Object.freeze({name,shotName,cue,kind,wing,lateral,depth,speed,rpm,curve,ink,light,sheet,tile,id}))
export const hasSpecials=m=>m.opts.signatures===true&&!m.drill&&!m.retry
const bankKey=p=>p.team+'-'+p.d.i
export function restoreBank(m,p){
 const saved=m.banks.get(bankKey(p))
 p.stars=saved?.stars??0
 p.armed=!!saved?.armed
}
function bank(m,p){
 m.banks.set(bankKey(p),{stars:p.stars,armed:p.armed})
}
export function awardContact(m,p,f,result){
 if(!hasSpecials(m))return
 if(f.signature){
  p.stars=0;p.armed=false;bank(m,p)
 }else if(result==='Perfect'&&p.stars<fullCharge&&!f.contact?.feed&&!f.let&&!f.blocked&&legal(f,m.netWidth)){
  p.stars++
  if(p.stars===fullCharge&&p.human<0)p.armed=true
  bank(m,p)
 }
}
export function arm(m,p){
 if(p.human<0||p.stars!==fullCharge||!hasSpecials(m)||m.winner||m.flight?.signature)return
 p.armed=!p.armed
 if(p.charge?.special)p.charge=null
 bank(m,p)
}
export const ready=p=>p.armed&&p.stars===fullCharge
// Keep the actual intercept. If there is time, ask the normal crossover
// planner to set up on the preferred wing. Never force the player across a ball.
export function lineUp(m,p,f){
 if(!ready(p)||!hasSpecials(m)||!p.plan)return false
 const move=specials[p.d.i],q=p.plan
 if(q.high&&move.id!==7||move.id===4&&q.by>1.66||q.volley&&move.wing!==0){
  if(p.charge?.special)p.charge=null
  return false
 }
 if(move.wing&&q.wing!==move.wing){
  if(p.human<0||m.opts.auto){
   if(q.triedSpecial!==q.bx){
    q.triedSpecial=q.bx
    const prev=p.charge
    p.charge={type:move.kind,gesture:{setSide:move.wing*p.d.hand}}
    m.prepareSide(p,f,true)
    p.charge=prev;q.blocked=false
   }
  }
  if(q.wing!==move.wing){
   if(p.charge?.special)p.charge=null
   return false
  }
 }
 if(!p.charge?.special)p.charge={special:true,type:move.kind,x:0,depth:0,held:false,power:.87,perfect:false}
 return true
}
// Favour clean margins over raw speed when the incoming ball stays low.
// Never change the simulated landing or bypass the net and line judges.
function flight(m,p,move,choice){
 const s=p.side,from=m.ball,serve=!!choice.serve
 const room=m.netWidth,sign=Math.sign(from.x)||s*(move.wing||1)*p.d.hand
 const open=-Math.sign(m.actors.filter(q=>q.side!==s).reduce((x,q)=>x+q.x,0))||-sign
 const lane=move.lateral==='open'?open:move.lateral==='line'?sign:-sign
 const speed=serve?110:choice.high?87:move.speed
 const x=serve?-s*m.lane*(W-.27):lane*(room-(move.id===3?.57:move.id===0?.14:move.id===4?.75:.23))
 const z=-s*(serve?5.87:choice.high?6.15:move.depth)
 const shot=serve?'serve':choice.high?'smash':choice.volley&&move.kind==='flat'?'volley':move.kind
 const rpm=serve?1510:move.rpm,curve=serve?606:move.curve
 const distance=Math.hypot(x-from.x,z-from.z)
 const pace=move.id===4?clamp(distance*1.75+9,17,42):serve?speed:speed*clamp(.48+distance/38,.48,1)
 for(const scale of [1,.88,.77,.67,.58,.51,.45,.39]){
  const f=matchFlight({meanPace:false,from,to:{x,z},side:s,slot:p.slot,serve,box:serve?-s*m.lane:0,
   shot,rpm,curve,twist:curve*.32,doubles:m.doubles,mph:pace*scale,quality:1,trait:move.name})
  if(!f.tape&&!f.blocked&&f.clearance>.012&&legal(f,room)&&Math.hypot(f.x1-x,f.z1-z)<.26)return f
 }
 return null
}
export function finishShot(m,p,choice,contact){
 if(!hasSpecials(m)||!ready(p))return false
 const move=specials[p.d.i],serve=!!choice.serve
 if(serve&&move.id!==7||!serve&&!p.charge?.special)return false
 if(!serve&&(choice.high&&move.id!==7||move.wing&&(choice.volley||choice.wing!==move.wing)||move.id===4&&m.ball.y>1.66))return false
 const f=flight(m,p,move,choice)
 if(!f)return false
 f.signature=true
 f.contact={...contact,kind:serve?p.serveKind:move.kind,timing:'Signature',quality:1,
  uncertainty:0,perfect:false,signature:true,serve,stamina:p.stamina}
 if(serve){
  const stats=m.stats[p.team]
  stats.serves++;stats.fastest=Math.max(stats.fastest,f.mph)
 }
 m.swing(p,serve?'serve':choice.stroke,'Signature',f)
 return true
}
export function cut(m){
 if(!m?.last?.signature)return null
 const p=m.actors[m.last.slot]
 if(!p||!(m.phase==='live'||m.phase==='break'&&m.timer<walkTime))return null
 return {p,move:specials[p.d.i],t:m.timer,walk:m.phase==='break'}
}
// Hit stop, then a smooth chase to the first bounce. Player swing, ball and
// footwork share a physical clock. The match clock drives the edit on all seats.
export function advanceWinner(m){
 const f=m.flight,previous=f.time,t=m.timer
 const u=clamp((t-impactAt)/(landingAt-impactAt))
 f.time=lerp(0,f.length,u*u*(2.04-1.04*u))
 f.time=Math.min(f.time,f.length)
 const dt=f.time-previous
 // Hit stop is camera time. No transport or velocity integration at dt=0.
 if(dt<=0&&t<landingAt)return
 sample(f,f.time,m.ball)
 for(const p of m.actors){
  if(p.swing){p.swing.time+=dt;if(p.swing.time>.64)p.swing=null}
  m.locomotion(p,{},dt)
 }
 f.crossed=f.time>=f.cross
 if(t+1e-7<landingAt)return
 f.time=f.length;f.bounced=true
 sample(f,f.length,m.ball)
 m.event('bounce',{x:f.x1,z:f.z1,shot:f.shot,side:f.side})
 m.finish(f.side,f.serve?'Signature ace':'Signature winner')
}
