// Fixed starting balls let the player test one decision several times.
// Every response is a normal point with live opponents and line calls.
import {W,DOUBLES,BASE,SERVICE,legal,netY} from './physics.js'
import {matchFlight as fly} from './dynamics.js'
import {splitDelay} from './split.js'
import {challengeLength,courses,extraLessons,readLength,liveReads} from './courtbook.js'
import {spacing} from './strokes.js'

// Rectangles in court coordinates. The ball must be in play, and
// touching a line counts. Use the same limits in the guide and evaluator.
export const lessons=[
 {
  name:'Escape the corner',short:'Wide ball',aim:'Deep crosscourt',
  read:'A heavy ball pulls you wide to the right. The middle of the net gives you room to lift it back.',
  command:'Send your first return deep to the left. Use topspin and give yourself time to recover.',
  cue:'Aim left with spin',success:'Escaped the corner',
  advice:'Use the diagonal to buy time. Take a little pace off and aim beyond the service line.',
  from:[-2.15,1.08,-11.72],to:[3.56,9.58],start:[.16,12.38],
  shot:'top',rpm:2470,mph:61,curve:-152,zone:[-W,-.47,SERVICE+.65,BASE]
 },
 {
  name:'Attack the gap',short:'Short ball',aim:'Open court',
  read:'A short reply leaves the other player stranded on the left. Step inside the baseline.',
  command:'Drive your first shot into the open right half. Take it early enough to keep the angle.',
  cue:'Step in and hit right',success:'Found the gap',
  advice:'Start forward before the bounce. Aim right while the other player is still recovering.',
  from:[-4.53,.87,-11.15],to:[-1.31,6.69],start:[-.18,11.39],
  shot:'flat',rpm:1075,mph:45,curve:127,zone:[1.09,W,4.8,BASE]
 },
 {
  name:'Lift the skid',short:'Low slice',aim:'Deep middle',
  read:'A skidding slice stays below your strike zone. A flat drive from here can catch the net.',
  command:'Lift the first ball deep through the middle. Try topspin or a controlled slice.',
  cue:'Lift deep up the middle',success:'Neutralized the slice',
  advice:'Give the ball more net clearance. Keep the direction central until you get a higher contact.',
  from:[1.74,1.29,-11.41],to:[-2.31,8.82],start:[-.39,11.81],
  shot:'slice',rpm:-1850,mph:51,curve:-423,zone:[-1.86,1.86,7.52,BASE]
 },
 {
  name:'Beat the rush',short:'Net rush',aim:'Deep lob',
  read:'The volleyer crowds the net. Look for space deep behind their backhand.',
  command:'Lob the first return into the deep zone. It has to clear the reach of the net player.',
  cue:'Lob over the net player',success:'Cleared the reach',
  advice:'Recognize the approach early. Use a lob with enough height and room inside the baseline.',
  from:[-.34,1.28,-3.22],to:[1.43,8.75],start:[.2,11.52],
  shot:'volley',rpm:-561,mph:41,curve:-38,zone:[-W,W,8.4,BASE],rush:true
 },
 {
  name:'Read a wide serve',short:'First serve',aim:'Crosscourt return',
  read:'The first serve takes you outside the singles line. The server is recovering toward center.',
  command:'Block it crosscourt beyond the service line. Recover before you take a bigger swing.',
  cue:'Block left and deep',success:'Used the diagonal',
  from:[-1.27,2.71,-11.62],to:[3.19,5.45],start:[2.27,12.70],
  shot:'serve',rpm:728,mph:95,curve:-985,zone:[-W,-.34,SERVICE+.19,BASE]
 },
 {
  name:'Jam the server',short:'Body serve',aim:'Deep center',
  read:'A first serve swings into your body. There is little time to create a new angle.',
  command:'Compact the return and send it back through the middle beyond the service line.',
  cue:'Short swing through center',success:'Took away the angles',
  from:[1.01,2.72,-11.66],to:[-1.09,5.64],start:[-1.9,12.36],
  shot:'serve',rpm:770,mph:99,curve:411,zone:[-1.77,1.77,SERVICE+.1,BASE]
 },
 {
  name:'Step into the kick',short:'Second serve',aim:'Deep return',
  read:'The second serve kicks up toward your left. The server has given you extra time.',
  command:'Step in and roll a return deep to either side. Leave space inside the baseline.',
  cue:'Take it early with spin',success:'Pinned the server back',
  from:[1.36,2.66,-11.87],to:[-2.03,4.89],start:[-1.73,11.68],
  shot:'serve',second:true,rpm:2120,twist:-935,mph:77,curve:374,zone:[-W,W,8.44,BASE]
 },
 {
  name:'Close the line',short:'Approach',aim:'Line approach',
  read:'An easy short ball lands on your right. You have space to move in behind it.',
  command:'Send it deep down the right line. Follow the path of your approach and split for the pass.',
  cue:'Go down the right line',success:'Placed the approach',
  from:[-.08,1.19,-12.03],to:[1.97,5.39],start:[.36,9.82],
  shot:'slice',rpm:-827,mph:38,curve:204,zone:[1.18,W,7.06,BASE]
 },
 {
  name:'Stay in the volley',short:'Low volley',aim:'Deep block',
  read:'A dipping pass reaches you on the way in. Below the tape, depth matters more than pace.',
  command:'Get the racket under the ball and block the volley beyond the service line.',
  cue:'Block deep from below the net',success:'Made the low volley',
  from:[-1.14,1,-11.53],to:[1.28,4.56],start:[.03,4.92],
  shot:'top',rpm:2300,mph:55,curve:-85,net:true,zone:[-W,W,SERVICE,BASE]
 },
 {
  name:'Finish at net',short:'High volley',aim:'Open angle',
  read:'You are close to the net. A floating pass sits up, and the other player is stranded on your right.',
  command:'Keep the swing short. Volley to the left and stay ready for another shot.',
  cue:'Punch left into space',success:'Found the open volley',
  from:[3.86,.92,-11.43],to:[-.71,8.48],start:[-.15,3.38],
  shot:'slice',rpm:-1087,mph:49,curve:-164,net:true,zone:[-W,-1.02,3.03,BASE]
 },
 {
  name:'Track the lob',short:'Overhead',aim:'Controlled smash',
  read:'A defensive lob gives you a little time. Move behind the ball so contact stays in front.',
  command:'Track the high ball and use a flat swing into the open right side.',
  cue:'Get behind it and hit right',success:'Placed the overhead',
  from:[-3.42,.73,-10.66],to:[.49,8.62],start:[-.17,4.92],
  shot:'lob',rpm:1413,mph:33,curve:-124,net:true,overhead:true,zone:[.64,W,4,BASE]
 },
 {
  name:'Build the diagonal',short:'Neutral rally',aim:'Deep crosscourt',
  read:'Both players are close to the baseline. A neutral ball comes to the left side.',
  command:'Play the longer diagonal to the right with room on both sides of your target.',
  cue:'Roll right beyond the line',success:'Built a deep diagonal',
  from:[1.48,1.13,-12.2],to:[-2.29,9.06],start:[-.45,12.04],
  shot:'top',rpm:1480,mph:55,curve:81,zone:[.73,W-.25,SERVICE+.65,BASE-.29]
 },
 {
  name:'Avoid the poach',short:'Doubles return',aim:'Low crosscourt',
  read:'The net player is protecting your right line. Play across to the server to keep the volley out of reach.',
  command:'Return left into the deep lane. Watch the forward opponent as the server recovers.',
  cue:'Pass the poacher to the left',success:'Kept the return away',
  from:[-2.41,2.72,-11.55],to:[2.93,5.46],start:[2.64,12.48],
  shot:'serve',rpm:815,mph:91,curve:-502,doubles:true,zone:[-DOUBLES,-1.03,SERVICE,BASE]
 },
 {
  name:'Split the pair',short:'Two at net',aim:'Through the middle',
  read:'Both opponents have closed. A low ball through the middle forces a quick decision.',
  command:'Prepare early and aim just left of center near the service line. Land in the lane or force a low volley through the gap.',
  cue:'Aim short with topspin',success:'Found the seam',seam:true,
  from:[-2.26,1.29,-3.31],to:[2.18,8.71],start:[1.81,11.07],
  shot:'volley',rpm:-555,mph:39,curve:142,doubles:true,rush:true,zone:[-1.42,1.42,3.02,BASE]
 },
 {
  name:'Cut off the floater',short:'Take it early',aim:'Deep volley',
  read:'A deep, slow ball gives you a choice. Step in before it bounces to take time away.',
  command:'Choose Net or move forward. Use a punch or a longer topspin swing. Land beyond the service line.',
  cue:'Step in with Net · Volley deep',success:'Took it early',intercept:true,
  advice:'Step in early. Use a short punch at full stretch. Drive through the ball if you have time.',
  from:[-.2,1.29,-10.9],to:[1.16,10.68],start:[.24,11.61],
  shot:'flat',rpm:550,mph:48,curve:20,zone:[-W,W,SERVICE,BASE]
 }
]
// Keep the first fifteen indexes stable for review shortcuts and saved feeds.
const originals=['rally','attack','rally','rally','returns','returns','returns','attack','net','net','net','rally','returns','net','net']
lessons.forEach((l,i)=>{l.group=originals[i];l.id='base'+i})
lessons.push(...extraLessons)
export const singles=lessons.filter(l=>!l.doubles)
export const doubles=lessons.filter(l=>l.doubles)
export const pairIndex=l=>l?.twin?lessons.findIndex(t=>t.id===l.twin):-1
function shuffle(items,random){
 for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
 return items
}
export function readSet(lesson){
 const twin=lessons[pairIndex(lesson)]
 if(!twin)return null
 const [a,b]=liveReads[lesson.id]?[lesson,twin]:[twin,lesson]
 if(!liveReads[a.id]||!!a.doubles!==!!b.doubles)return null
 const [name,cue,...labels]=liveReads[a.id]
 return {name,cue,labels,indices:[lessons.indexOf(a),lessons.indexOf(b)]}
}
// Six decisions, each look at least twice, never four of a kind. Pick
// uniformly from the legal orders, including consecutive repeats.
const readPatterns=Array.from({length:2**readLength},(_,i)=>i.toString(2).padStart(readLength,'0'))
 .filter(s=>!/(0000|1111)/.test(s)&&['0','1'].every(k=>s.indexOf(k)<s.lastIndexOf(k)))
export function readOrder(random,indices){
 const code=readPatterns[Math.floor(random()*readPatterns.length)]
 return Array.from(code,k=>indices[k])
}
export function mixedOrder(random,duo=false){
 // Every exam samples each decision family. Keep one format throughout.
 const course=duo?doubles:singles
 const pools=Object.keys(duo?courses.doubles:courses.singles).map(group=>
  shuffle(course.filter(l=>l.group===group).map(l=>lessons.indexOf(l)),random))
 const order=[]
 for(let round=0;round<course.length&&order.length<challengeLength;round++){
  for(const pool of shuffle(pools,random)){
   if(pool.length)order.push(pool.pop())
   if(order.length===challengeLength)break
  }
 }
 return shuffle(order,random)
}
// These lanes last just until the trainee's strike. A regular match decision
// assigns both attackers and defenders on every subsequent shot.
const post=(p,spot)=>{
 const [x,z,hx=x,hz=z]=spot
 Object.assign(p,{x,z,sign:Math.sign(hx)||1,net:Math.abs(hz)<7.1,back:Math.abs(hz)>=7.1,homeX:hx,homeZ:hz})
}
export function positionFeed(m){
 const {actors:[me,server,partner,front],lesson:l}=m
 if(l.other){
  const [homeX,homeZ]=l.other
  Object.assign(server,{homeX,homeZ,back:Math.abs(homeZ)>=7.1,net:Math.abs(homeZ)<7.1})
  if(l.runIn||l.closeFast||l.plan==='behind')server.recover=Math.min(server.recover,l.runIn?.28:.14)
 }
 if(!m.doubles)return
 post(partner,l.partner||[-2.35,5.17,-2.35,4.74])
 post(front,l.poacher||[2.47,-3.37])
 me.sign=-partner.sign
 server.sign=-front.sign
 // The first step of a called crossing move starts as the ball leaves
 // the strings. The regular acceleration and stopping limits take over.
 if(l.poacher?.length===4&&Math.abs(front.homeX-front.x)>1.5){
  front.vx=1.85*Math.sign(front.homeX-front.x)
  front.vz=.55
 }
}
export function setFeed(m){
 const l=m.lesson,me=m.me,other=m.actors[1],sweep=other.d.hand*other.side
 const [x,y,z]=l.from,from={x,y,z},to={x:l.to[0],z:l.to[1]}
 const serve=l.shot==='serve',stroke=serve?'serve':l.shot==='smash'?'smash':l.shot==='volley'?'volley':l.shot==='slice'?'slice':'forehand'
 const at=spacing(other.d,1,stroke,false)
 Object.assign(me,{x:l.start[0],z:l.start[1],net:!!l.net,homeX:0,homeZ:l.net?3.46:12.48})
 Object.assign(other,{x:serve?x:x-sweep*at.across,z:serve?-12.33:z-at.depth,net:!!l.rush,wantNet:!!l.rush,homeX:0,homeZ:l.rush?-3:-12.13})
 for(const p of m.actors){p.receive=0;p.readyAngle=0}
 if(serve){me.split=splitDelay(me.d);me.receive=1;me.readyAngle=me.d.hand*Math.atan2(me.x-x,me.z-z)}
 m.goal=null;m.server=1;m.receiver=0;m.lane=Math.sign(to.x)
 if(m.doubles)positionFeed(m)
 m.second=!!l.second;other.second=m.second;other.ad=m.lane<0
 other.serveKind=m.second?'kick':l.curve< -600?'slice':'flat'
 m.ball={...from}
 const f=fly({meanPace:false,from,to,side:-1,slot:1,shot:l.shot,rpm:l.rpm,curve:l.curve,mph:l.mph,twist:l.twist||0,serve,box:m.lane,doubles:m.doubles})
 f.contact={feed:true,serve,second:m.second,kind:other.serveKind,wing:1,pressure:0,height:y,timing:'Feed',quality:1,stamina:1,cue:l.command}
 m.waiting=true
 m.swing(other,stroke,'',f)
}
// An interception has no bounce to grade. A dipping pass can still
// accomplish a specific tactical goal by making the pair volley up.
export function forcedLowVolley(lesson,first,reply){
 if(!(lesson?.seam||lesson?.lowGoal)||!first?.returned||first.played>=first.f.length||first.f.blocked||
    reply?.side!==-first.side||!reply.contact?.volley||reply.contact.high)return false
 const [left,right]=lesson.zone
 const {x,y,z}=reply.at
 return x>=left&&x<=right&&-z*first.side>0&&y<netY(x)
}
// A lob earns the tactical goal if it forces the net player to turn
// and play an overhead from deep. There is still no placement mark.
export function forcedRetreat(l,first,reply){
 if(!l||!['lob','defLob'].includes(l.plan)||first?.shot!=='lob'||!first.returned||
    first.played>=first.f.length||first.f.blocked||reply?.side!==-first.side||!reply.contact?.high)return false
 const start=first.players.find(p=>p.slot===reply.slot)
 const [left,right]=l.zone
 return !!start&&reply.at.x>=left&&reply.at.x<=right&&Math.abs(reply.at.z)>=7.1&&Math.abs(reply.at.z)-Math.abs(start.z)>=2
}
export function assessLesson(m,side){
 const l=m.lesson,first=m.log[1],reply=m.log[2],s=m.practice
 const [lo,hi,shallow,deep]=l.zone
 const forcedUp=forcedLowVolley(l,first,reply),drivenBack=forcedRetreat(l,first,reply)
 let reason='No contact'
 if(first){
  const f=first.f,depth=-f.z1
  if(f.blocked)reason='Caught the net'
  else if(forcedUp||drivenBack)reason=''
  else if(first.returned&&first.played<f.length)reason='Intercepted'
  else if(!legal(f,m.netWidth))reason='Out'
  else if((l.plan==='lob'||l.plan==='defLob'||!l.plan&&l.rush&&!l.doubles)&&first.shot!=='lob')reason='Try a lob'
  else if(l.overhead&&first.shot!=='smash')reason='Try an overhead'
  else if((l.net||l.intercept||l.plan==='punch')&&!l.overhead&&!first.contact.volley)reason='Took the bounce'
  else if(f.x1<lo-f.printX||f.x1>hi+f.printX)reason='Missed the lane'
  else if(depth<shallow-f.printZ)reason='Too short'
  else if(depth>deep+f.printZ)reason='Too deep'
  else reason=''
 }
 const good=!reason
 const result=drivenBack?'Forced a retreat':forcedUp?'Forced a low volley':good?l.success:reason
 const after=side>0?'Point won':'Point lost'
 const detail=drivenBack?'Made them hit from behind the service line':forcedUp?(l.seam?'Made them play up through the middle':'Kept contact below the tape'):good?(reply?.contact?.pressure>.49?'Forced a difficult reply':first.shot==='lob'&&l.rush?'Ball bounced behind the volleyer':'Found the target'):l.cue
 s.attempts++;s.targets+=+good;s.won=(s.won||0)+(side>0)
 s.streak=good?s.streak+1:0;s.best=Math.max(s.best,s.streak)
 m.goal={good,result,after,detail,grade:first?.grade,lesson:l.name}
 m.review.lesson=lessons.indexOf(l)
 if(m.exam){
  m.complete=s.attempts>=m.exam.length
  Object.assign(m.goal,{good:side>0,result:first?.grade?.call||'No contact',detail:first?.grade?.action||l.command})
 }
 m.review.goal=m.goal
}
