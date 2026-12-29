import {patternRead} from './drill-read.js'
import {swingCall} from './gestures.js'
import {readPlay,gradeShot} from './coach.js'
import {legal,clamp,W,BASE,SERVICE} from './physics.js'
import {matchFlight as fly} from './dynamics.js'
import {shots,roster} from './roster.js'
import {shotTraits} from './styles.js'
import {copyStep} from './footing.js'
import {ballSpec,paceFactor,uncertainty} from './realplay.js'

// Keep a small point history, each with its own original ball flights. The
// line judge works from the same numbers as the review overlay and replay.
export function captureShot(m,p,stroke,f){
 const prev=m.log.at(-1)
 if(prev&&m.flight){
  prev.played=m.flight.time
  prev.returned=true
 }
 const a=f.contact
 const inside=legal(f,m.netWidth)&&!f.blocked
 if(f.serve&&!f.let){
  const s=m.stats[p.team]
  if(!m.second){s.firstServes++;if(inside)s.firstIn++}
  else if(inside)s.secondIn++
 }
 const players=m.actors.map(q=>({id:q.d.i,x:q.x,z:q.z,side:q.side,vx:q.vx,vz:q.vz,slot:q.slot,human:q.human}))
 const at={x:f.x0,y:f.y0,z:f.z0}
 m.log.push({f,players,contact:a,id:p.d.i,side:p.side,slot:p.slot,stroke,shot:f.shot,at,inside,
  played:f.blocked?f.cross:f.length,returned:false,width:m.netWidth,pass:m.rally,second:m.second})
 const shot=m.log.at(-1)
 shot.read=readPlay(shot,prev||(m.flight?{side:m.flight.side,at:{x:m.flight.x0},played:m.flight.time,f:m.flight,shot:m.flight.shot,second:m.second}:null))
 const drill=prev?.contact?.feed?m.lesson:!prev?m.retry?.pattern:null
 if(drill&&p.slot===0){
  shot.incomingMph=prev?.f.mph??m.flight?.mph
  shot.read=patternRead(drill,shot,shot.read)
  if(m.lesson&&p.charge&&a.expected&&a.effect){
   // Save the actual reach of both aim axes while the charge and the
   // footwork plan still exist. Review cannot aim outside this window.
   const lo=m.aim(p,p.charge.type,-1,-1),hi=m.aim(p,p.charge.type,1,1)
   shot.window=[lo.x,hi.x,-lo.z,-hi.z]
  }
 }
}
export const underPressure=a=>a.pressure>=.49||a.scramble>.78||a.deficit>.15||(a.awkward>.76&&a.arrival>28)
export function reviewPoint(m,winner,why,f){
 const point=m.log.slice(),last=point.at(-1),a=last?.contact
 if(!last||!a)return
 const miss=why==='Net'||why==='Out',df=why==='Double fault'
 const forced=miss&&underPressure(a)
 const label=df?'Double fault':miss?(forced?'Forced error':'Unforced error'):why
 const stats=m.stats[f.slot%2]
 if(df)stats.doubleFaults++
 if(miss)stats[forced?'forced':'unforced']++
 last.played=f.blocked?f.cross:Math.min(f.second,f.time)
 const q=m.active
 const result={point,winner,label,why,forced,miss,df,doubles:m.doubles,no:m.drill?m.practice.attempts+1:m.score.total+1,
   receiver:q?.slot,receiverX:q?.x,receiverZ:q?.z,receiverHit:!!q?.wind,
   final:m.actors.map(p=>({id:p.d.i,x:p.x,z:p.z,slot:p.slot,side:p.side}))}
 for(const s of point)s.grade=gradeShot(s)
 m.review=result
 m.reviews.push(result)
 if(m.reviews.length>24)m.reviews.shift()
}


// Snapshots deliberately share immutable path samples and roster definitions.
// All mutable plans, hands, poses and counters are detached on each restore.
function cloneRunner(p){
 const copy={...p,footing:copyStep(p.footing)}
 for(const k of ['wind','plan','reserve','ai','charge','swing'])if(p[k])copy[k]={...p[k]}
 return copy
}
export function rememberFeed(m){
 const record=m.log.at(-1)
 if(m.opts.connected||!record||(!record.inside&&!m.active?.plan?.volley)||record.f.let||record.f.blocked||m.active?.human!==0||!m.active.plan||m.retry||(m.drill&&!m.lesson)||m.mode==='versus'||m.mode==='coop')return
 record.feed={
  ...(record.contact.feed&&m.lesson?{pattern:m.lesson}:{}),
  flight:{...m.flight},rally:m.rally,server:m.server,receiver:m.receiver,
  lane:m.lane,second:m.second,phase:'live',clock:m.clock,
  actors:m.actors.map(cloneRunner),last:{...m.last},lastBySide:{...m.lastBySide},
  seed:m.rand.state(),ball:{...m.ball}
 }
}

export function retryFeed(review,index){
 const list=review.point,q=list[index]
 if(q?.feed)return q.feed
 if(q?.players[q.slot].human===0&&index>0&&list[index-1].feed)return list[index-1].feed
 return null
}
export function loadFeed(m,feed){
 Object.assign(m,{phase:'live',receiver:feed.receiver,clock:feed.clock,second:feed.second,lane:feed.lane,
  rally:feed.rally,server:feed.server,actors:feed.actors.map(q=>{const a=cloneRunner(q);a.armed=false;a.stars=0;if(a.charge?.special)a.charge=null;return a}),ball:{...feed.ball},
  flight:{...feed.flight},last:{...feed.last},lastBySide:{...feed.lastBySide},reason:'',timer:0,freeze:0,cut:0,
  info:'',point:0,dead:null,impact:null,plays:[],moment:null,log:[],goal:null,waiting:true})
}


// Recompute from contact, not from the final bounce. Keep the original
// footwork, fatigue, timing and normalized face error. The dashed flight
// ends at its first bounce, with no prediction of how a rival would react.
export function alternatives(s){
 if(s.contact.feed)return ['Played']
 if(s.f.serve)return ['Played','Kick','Wide slice','Down the T']
 return s.contact.high?['Played','Angle','Body','Deep']:s.contact.volley?['Played','Angle','Deep','Touch']:['Played','Crosscourt','Line','Slice','Lob']
}
export const nameOf=s=>{
 if(s.f.signature)return s.f.trait
 if(s.f.serve)return (s.second?'Second':'First')+' serve'
 if((s.stroke==='volley'||s.contact?.driveVolley)&&s.contact?.gesture&&s.contact.volley)
  return swingCall(s.contact,s.contact.kind,s.contact.gesture.swing)
 return shots[s.shot]+(s.stroke==='volley'&&s.shot!=='volley'?' volley':'')
}
function choiceOf(s,index){
 const a=s.contact,b=s.at,cross=b.x===0?-s.side:-Math.sign(b.x)
 const room=s.width
 const near=s.players.filter(p=>p.side!==s.side).sort((x,y)=>Math.abs(x.z)-Math.abs(y.z))[0]
 const away=Math.sign(-near.x||cross)
 if(a.high)return {shot:'smash',stroke:'smash',to:{x:index===2?near.x:away*(room-.87),z:-s.side*[0,5.65,8.22,10.4][index]},power:index===2?.51:.69}
 if(a.volley)return {shot:index===3?'drop':'volley',stroke:'volley',to:{x:(index===1?away:cross)*(room-(index===2?1.84:1.17)),z:-s.side*[0,5.16,9.18,3.22][index]},power:.58}
 const shot=['','top','flat','slice','lob'][index]
 const x=[0,cross*(room-1.58),-cross*(room-.77),cross*(room-1.48),away*(room-2.12)][index]
 const y=[0,9.46,10.04,8.73,10.63][index]
 return {shot,stroke:index===3?'slice':a.wing===1?'forehand':'backhand',to:{x,z:-s.side*y},power:index===2?.864:index===1?.654:.47}
}
export function compare(s,index,incoming){
 if(!index)return s.f
 const {f,contact:a,at:from,side,slot}=s
 const d=roster[s.id],doubles=s.width>W
 if(f.serve){
  const kick=index===1,wide=index===2,box=f.box,h=d.hand
  const mph=kick?clamp(f.mph*.86,55,83):wide?clamp(f.mph*.93,60,99):Math.max(64,f.mph)
  return fly({from,to:{x:box*(kick?1.92:wide?3.47:.49),z:-side*(kick?4.85:wide?5.03:5.67)},side,slot,doubles,box,serve:true,
   rpm:kick?2320:wide?640:802,curve:h*side*(wide?1630:kick?-394:233),twist:h*(kick?-1260:wide?670:173),
   elevation:f.elevation*(kick?.761:1),azimuth:f.azimuth*(kick?.818:1),shot:'serve',mph})
 }
 const opt=choiceOf(s,index)
 const trait=shotTraits(d,a.wing,opt.stroke,opt.shot,incoming||{})
 const contact={...a,...opt}
 const gear=ballSpec(d,from,opt.to,contact,trait)
 const e=uncertainty(d,from,opt.to,contact,trait,a.accuracy,a.scaling)
 const q=e.amount/Math.max(.04,a.uncertainty)
 const effect={elevation:a.effect.elevation*q,azimuth:a.effect.azimuth*q,pace:paceFactor(gear,clamp(1+(a.effect.pace-1)*q,.69,1.147))}
 return fly({from,to:opt.to,side,slot,shot:opt.shot,...gear,...effect,doubles})
}
export const distanceText=n=>Math.abs(n)<1?Math.round(Math.abs(n)*100)+' cm':Math.abs(n).toFixed(1)+' m'
export function callText(f,width){
 if(f.blocked)return f.net?distanceText(f.clearance)+' below tape':'Short of net'
 if(f.let)return 'Let'
 if(!legal(f,width)){
  const wide=Math.abs(f.x1)-(f.serve?W:width)
  const long=Math.abs(f.z1)-(f.serve?SERVICE:BASE)
  if(f.serve&&f.x1*f.box<-.025-f.printX)return 'Wrong box'
  return wide>long?distanceText(wide)+' wide':distanceText(long)+' long'
 }
 if(f.tape)return 'Clipped the tape'
 return distanceText((f.serve?SERVICE:BASE)-Math.abs(f.z1))+(f.serve?' to service line':' to baseline')
}
export function takeAway(review,index,alt=0){
 const s=review.point[index],next=review.point[index+1],prev=review.point[index-1]
 const {f,contact:a,at}=s,d=roster[s.id],name=d.short
 const other=s.players.filter(p=>p.side!==s.side)
 const near=other.reduce((x,y)=>Math.abs(x.z)<Math.abs(y.z)?x:y)
 const rival=roster[near.id].short
 if(a.feed)return a.cue
 const wasReturn=prev?.f.serve&&!f.serve
 const reply=next?.contact
 const moved=reply?.dist||0
 const forced=review.forced&&s===review.point.at(-1)
 const taken=s.returned&&s.played<f.length
 const attack=reply?.high||reply?.volley&&reply.height>1.1
 const drive=['top','flat'].includes(s.shot)
 const low=at.y<.72
 const short=Math.abs(at.z)<9.1
 if(alt){
  const g=compare(s,alt,prev?.f),pick=alternatives(s)[alt]
  const result=g.blocked?'finds the net':!legal(g,s.width)?'lands out':g.let?'clips the tape for a let':'lands in'
  const first=pick+' '+result+'. '
  if(f.serve)return first+['','The extra spin lets the ball drop into the box with room over the tape.','Angle the serve wide to pull the returner out. Cover the open line.','Aim closer to the center to take away the return angle.'][alt]
  if(a.high)return first+'Aim at daylight. A sharp angle takes time away, but the sideline is closer.'
  if(a.volley)return first+['','Use the short angle when the ball is above the tape.','A deep block pins the baseline player back.','Soften your hands to draw the opponent forward.'][alt]
  return first+['','The diagonal gives you a longer court and usually crosses the lower part of the net.','Changing direction needs time to plant. Leave space inside the sideline.','Slice takes pace off. A low bounce makes the next hitter lift the ball.','The lob buys recovery time. Leave it short and a net player can smash it.'][alt]
 }
 if(f.serve){
  if(f.let)return 'The ball clipped the tape and landed in the box. Repeat the same serve.'
  if(!s.inside)return (s.second?'A second miss costs the point. ':'The first serve missed. ')+(f.blocked?'Try a kick serve with more lift.':Math.abs(f.x1)>W||f.x1*f.box<0?'Aim inside the box before adding width.':'Take a little depth off the target and add kick.')
  if(review.why==='Ace'&&s===review.point.at(-1))return name+' served past the returner. '+(Math.abs(f.x1)>2.8?'Cover the angle after a wide serve.':'A serve near the T limits the return angle.')
  if(reply?.pressure>.47)return 'The serve rushed the return. Start with a shorter swing and send it back through the middle.'
  return f.curve*sideOf(s)>990?'Slice draws the returner wide. Look for the space on the next ball.':'Recover toward the center after serving. Be ready for the return before attacking.'
 }
 if(forced){
  if(a.scramble>.62||a.deficit>.16)return name+' had to cover '+distanceText(a.dist)+' before contact. '+(a.volley?'Block to a big target and regain your balance.':'Reset crosscourt with topspin to buy time to recover.')
  if(a.timing==='Jammed')return 'The ball crowded '+name+'. Split earlier and make room beside the hitting hip.'
  if(low)return 'The bounce stayed low. Bend before the swing and lift crosscourt or block with slice.'
  if(a.shoulder>.48)return 'The bounce pushed contact above the shoulder. Take it on the rise or give the ball room to fall.'
  if(a.volley)return 'There was little time at net. Set the racket early and block through the middle.'
  return 'The incoming ball left '+a.available.toFixed(2)+' s after the read. Use a compact swing and a bigger target.'
 }
 if(taken&&!s.inside)return 'The receiver volleyed this one before it could land out. Leave space, read the flight and let high balls go if they’re carrying long.'
 if(!s.inside){
  if(a.timing==='Late')return 'The ball got behind '+name+'. Prepare the racket earlier and meet it in front.'
  if(f.blocked&&low)return 'Contact was only '+distanceText(at.y)+' high. Give the ball more lift before trying to drive it.'
  if(f.blocked&&s.shot==='drop')return 'That touch shot died at the tape. Try it from farther inside the court or aim a little deeper.'
  if(a.line&&!a.high&&!a.volley)return 'Changing direction down the line left little margin. Compare the crosscourt route from this same contact.'
  if(f.blocked)return 'The net caught this swing. Trade a little pace for more lift and spin.'
  if(Math.abs(f.x1)>s.width)return 'The shot missed wide. Aim a step inside the sideline, especially while moving.'
  if(a.power>.78)return 'A full swing carried long. Trim the charge or use topspin to bring the ball down sooner.'
  return 'The swing carried long. Give yourself more room inside the baseline.'
 }
 if(attack)return 'A high ball gave '+roster[next.id].short+' a chance to attack. Try a dipping pass or send the lob deeper.'
 if(moved>3.11||reply?.pressure>=.56)return (moved>3.11?name+' made '+roster[next.id].short+' move '+distanceText(moved)+'. ':name+' put '+roster[next.id].short+' under pressure. ')+'Recover, then look for the open court or a short reply.'
 if(s===review.point.at(-1)){
  if(s.shot==='drop')return 'The defender was too far back to reach the short bounce. Disguise it with the same setup as a drive.'
  if(s.shot==='lob')return Math.abs(near.z)<6?'The lob cleared the net player. Watch for the opponent moving forward before lifting it.':'This deep lob pushed the defender back. Use the time to get into position for the next ball.'
  if(s.shot==='smash')return 'The high ball gave '+name+' time to get underneath it. Aim away from the defender and follow through.'
  if(a.driveVolley)return 'You met the floater before the bounce. Cover the angle while your opponent is still moving.'
  if(a.volley)return 'Taking the ball before the bounce cut the defender’s time. Close in behind a deep approach.'
  if(Math.abs(f.x1)>2.4)return 'The angle beat the coverage. Recover toward the middle of the likely replies, then attack the other side.'
  return 'The ball got through. Read the opponent’s contact and start moving before the bounce.'
 }
 if(s.shot==='slice')return 'The ball stayed low after the bounce. Look for a reply that has to be lifted.'
 if(s.shot==='lob')return 'The lob buys time to recover. If the opponent stays back, a deep topspin ball gives them less time.'
 if(wasReturn)return 'A compact return keeps the first exchange under control. Start wide serves crosscourt for more margin.'
 if(short&&drive)return 'Inside the baseline, a change of direction takes time away. Keep a margin inside the sideline.'
 if(Math.abs(near.z)<5.2)return rival+' is at the net. Dip the ball toward the feet or try a lob over the backhand.'
 if(s.shot==='top')return 'Topspin helps the ball dip inside the baseline and jump up. Recover while it travels.'
 return 'Look for the short ball before changing direction. A deep crosscourt drive helps you hold position.'
}
function sideOf(s){return roster[s.id].hand*s.side}
