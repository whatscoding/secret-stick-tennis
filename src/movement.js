import {clamp,lerp,ease} from './physics.js'
import {capturedImpact} from './capture.js'
import {setBall,tossRelease} from './service.js'
import {samples,sources} from './tracks.js'
import {equipment} from './gear.js'
export {sources}
// Primary and alternate takes. The simulation can check availability
// without loading rendering data in the room worker.
export const backhandTakes={11:[1,0],8:[23,20]}

// Measured phases, with keyframed lengths for the occluded parts of the stroke.
// Seconds relative to the strike, left and right mirrored at the root.
// Wind-up, time from release, leg drive, air, land, rear-leg kick, toss side,
// contact depth, forehand lead-in / finish, backhand lead-in / finish, stride rate.
const tuning=[
 [1.085,.798,.211,.059,.151,.84,.219,.55,.419,.476,.474,.482,1.03],
 [1.151,.829,.244,0,.158,.21,.154,.48,.393,.505,.367,.438,.971],
 [1.37,1.031,.222,.133,.148,.84,.253,.632,.508,.539,.465,.549,1.021],
 [1.313,.984,.239,.048,.108,.76,.191,.573,.511,.503,.436,.497,1.067],
 [1.325,.968,.273,0,.115,.81,.212,.585,.362,.402,.345,.402,1.10],
 [1.162,.821,.184,.064,.127,.39,.195,.527,.47,.492,.461,.462,1.05],
 [1.284,.930,.219,0,.161,.79,.173,.535,.792,.515,.442,.454,1.005],
 [1.316,.976,.206,.192,.191,1,.222,.692,.521,.596,.49,.542,.962],
 [1.305,.972,.196,.152,.18,.85,.25,.659,.527,.567,.501,.514,1.04],
 [1.143,.812,.233,.047,.119,.72,.201,.553,.489,.51,.413,.471,1.12],
 [1.322,.973,.227,.181,.177,.98,.156,.655,.456,.516,.494,.593,1.098],
 [1.194,.852,.204,.14,.152,.88,.222,.63,.47,.54,.50,.627,1.12]
]
export const movement=tuning.map(([windup,release,drive,lift,land,backKick,side,depth,fh,fhEnd,bh,bhEnd,stride])=>({windup,release,drive,lift,land,backKick,side,depth,fh,fhEnd,bh,bhEnd,stride}))

// Stance offsets in metres and radians. The profile's crouch, bounce,
// hand, signature stroke and cadence come from the scouting sheets.
// These are animation choices for the transition between recorded shots.
const recovery=[
 //             grip X   rise   depth  tip X  tip Y  width  turn    bend   arm   lift   toes
 /* Victor */   [.090, -.025, -.483, .715, .48,  .022, -.113, .028,  .91,  .84, .235],
 /* Kevin F */  [.043,  .073, -.412, .364, .84,  .036, -.050,-.048,  .77,  .74, .286],
 /* Kevin N */  [.118,  .006, -.453, .672, .62, -.017, -.174, .012, 1.06,  .96, .184],
 /* Jimmy */    [.080,  .039, -.437, .513, .79,  .021, -.073, .024, 1.13, 1.08, .297],
 /* Kelvin */   [.037, -.048, -.465, .458, .49,  .002,  .018, .072,  .81,  .81, .241],
 /* Vien */     [.136, -.008, -.454, .762, .53,  .001, -.152, .010,  .97,  .89, .218],
 /* Andy */     [.021,  .061, -.482, .276, .91, -.011,  .053,-.016,  .85,  .84, .174],
 /* Lucas */    [.106,  .053, -.423, .620, .68, -.036, -.188,-.056, 1.10, 1.15, .188],
 /* Pranav */   [.143, -.055, -.407, .811, .37,  .044, -.242, .055, 1.19, 1.12, .321],
 /* Jefferson */[.053, -.002, -.499, .477, .76, -.016, -.095, .074,  .89,  .97, .207],
 /* Humphrey */ [-.094, .074, -.451,-.301, .91,  .019,  .159, .031, 1.08, 1.02, .267],
 /* Lance */    [.023, .056, -.49, .358, .84, -.019, -.113, .021, 1.04, .94, .178]
]
// The lead foot, counter-tilt and stand-off from the ribs stop the guard
// from looking like the same symmetrical crouch in different kits.
const guards=[
 [.056,-.043,.065],[-.032,.049,.048],[.068,-.054,.048],[.017,.038,.077],
 [-.048,-.014,.073],[.061,-.064,.059],[-.055,.041,.076],[.08,-.057,.054],
 [.092,-.076,.098],[-.018,.038,.072],[-.078,.053,.093],[.014,-.023,.092]
]
export const readyForm=recovery.map(([x,y,z,tilt,rise,width,yaw,lean,pump,lift,toes],i)=>{
 const [lead,bank,space]=guards[i]
 return {x,y:y-.014,z:z-space,tilt:tilt*.89,rise,width:width-.027,yaw:yaw*1.15,lean:lean+.05,pump,lift,toes,lead,bank}
})

// Estimated seconds to contact. Where a cut opens after release we use
// the visible portion plus a short keyframed lead-in. Preserve each
// player's plant and leg drive rather than scaling an entire animation.
const secondTiming=[
 [.834,.211],[.830,.199],[1.022,.191],[1.013,.238],[.944,.241],
 null,[.908,.215],[1.066,.226],[1.066,.197],null,[.931,.217],[.898,.209]
]
const secondRhythms=movement.map((m,i)=>{
 const marks=secondTiming[i]
 if(!marks)return m
 const [release,drive]=marks
 return {...m,release,drive,windup:m.windup-m.release+release,...(i===0?{lift:.068,land:.19,windup:1.18}:{})}
})
export const rhythmOf=(d,second=false)=>second?secondRhythms[d.i]:movement[d.i]

// Net mechanics are keyed separately for each player. Heights are example
// feeds for the viewer based on the selected clip, in rig metres. In a
// match the live ball coordinates take their place, even on a half volley.
//                  BH     FH    windup finish  step  turn  punch  guide
const netValues=[
 /* Victor */    [1.38,1.14,.276,.404,1.08,.78,.92,.98],
 /* Kevin F */   [1.46,1.18,.268,.372,.91,.68,.85,.95],
 /* Kevin N */   [1.21,1.16,.287,.395,1.02,.74,.94,.99],
 /* Jimmy */     [1.09,.56,.302,.447,1.14,.67,1.06,1.16],
 /* Kelvin */    [1.23,1.16,.255,.373,1.20,.74,.82,1.12],
 /* Vien */      [1.03,1.13,.275,.388,.93,.72,.88,.92],
 /* Andy */      [.73,1.11,.251,.366,.83,.59,.74,.82],
 /* Lucas */     [.39,1.25,.333,.463,1.19,.85,1.11,1.06],
 /* Pranav */    [1.16,1.15,.299,.439,.99,.74,1.07,.99],
 /* Jefferson */ [1.09,1.25,.258,.375,1.21,.67,.96,1.02],
 /* Humphrey */  [1.16,1.47,.31,.435,1.07,.79,.77,1.19],
 /* Lance */     [1.14,1.32,.229,.384,1.06,.81,.89,1.06]
]
export const netForm=netValues.map(([bh,fh,lead,end,step,turn,punch,guide])=>({bh,fh,lead,end,step,turn,punch,guide}))
export const secondServe=d=>d.i===10?'slice':'kick'

// A variant gets its own measured guide whenever the film supports it.
// Otherwise the rig shortens the same player's swing for a faster ball.
export function motionKey(id,which,action={}){
 const variant=which==='serve'?(action.second?'second':action.ad?'ad':''):
  which==='bh'&&action.alternate?'alternateBH':which==='bh'&&action.returning?'returnBH':which==='fh'&&action.returning&&samples[id].returnFH?'returnFH':which==='fh'&&action.wide?'wideFH':
  which==='slice'&&action.highSlice?'highSlice':''
 return samples[id][variant]?variant:which
}
// Unconfirmed identities are excluded by the capture selection, so
// the source list and the available tracks cannot disagree.
export function measured(id,which,t){
 const bank=samples[id][which]
 if(!bank)return null
 const ms=t*1000,n=bank.length
 let l=0,h=n-1
 while(h>l+1){
  const j=(h+l)>>1
  if(bank[j][0]>ms)h=j
  else l=j
 }
 const a=bank[l],b=bank[h]
 const u=clamp((ms-a[0])/(b[0]-a[0]))
 const f=i=>lerp(a[i],b[i],u)*.001
 return {bend:f(1),turn:f(2),slope:f(3),lean:f(4),hx:f(5),hy:f(6),fx:f(7),fy:f(8),elbow:f(9),spread:f(10),heel:f(11),confidence:f(12),other:f(13)}
}
export const leadTime=(d,wing,stroke,returning=false)=>{
 const r=movement[d.i]
 return stroke==='smash'?.462:stroke==='volley'?netForm[d.i].lead:(wing<0?r.bh:r.fh)*(returning?.789:1)
}
export const finishTime=(d,wing,stroke)=>{
 const r=movement[d.i]
 return stroke==='smash'?.587:stroke==='volley'?netForm[d.i].end:wing<0?r.bhEnd:r.fhEnd
}
// Let the shoulders prepare during the last adjustment steps. Feet still
// use the individual plant and recovery clocks above. Include the follow
// through in studio and replay even for the shortest blocked returns.
export const driveLead=(d,wing,stroke,returning=false)=>{
 const lead=leadTime(d,wing,stroke,returning)
 if(stroke!=='forehand'&&stroke!=='backhand'&&stroke!=='slice')return lead
 if(d.i===6&&stroke==='forehand')return lead
 const full=leadTime(d,wing,stroke,false)
 return Math.max(lead,.506+(full-.435)*.46-(returning?.031:0))
}
export const driveFinish=(d,wing,stroke)=>{
 const end=finishTime(d,wing,stroke)
 return (stroke==='backhand'||stroke==='forehand'&&d.i!==6)?Math.max(end,.59+(end-.49)*.22):end
}
// Root-space toss. The athlete and match use exactly the same release, arc
// and contact endpoint. Positive local x is always the hitting side.
export function servePoint(d,variant='flat',second=false){
 if(d.i===0)return capturedImpact(second,avatarScale(d))
 const k=d.k,r=movement[d.i]
 const kick=variant==='kick',slice=variant==='slice'
 const x=r.side-(kick?.066+.084*k.srv_kick:slice?-.062:0)
 const depth=r.depth-(kick?.118:slice?.051:0)
 const grip=equipment[d.i].center/avatarScale(d)
 const reach=Math.sqrt(Math.max(.186,.603**2-(x-.059)**2-(depth-.363)**2))
 return {x,y:1.437+r.lift+reach+grip*.961,z:-depth}
}
export const avatarScale=d=>d.k.height*1.046

// The same parabola frames the ball in live play, slow motion and Compare.
export function tossPeak(d,second=false,kind=second?secondServe(d):'flat'){
 const r=rhythmOf(d,second),sc=avatarScale(d)
 const y0=holdBall(d,-r.release,r).y*sc,y1=servePoint(d,kind,second).y*sc
 const arc=4.9*r.release*r.release
 return y0+(y1-y0+arc)**2/(4*arc)
}

// Forward transfer from the instant of the serve. A platform hitter steps
// through. A server who takes off also travels forward before landing.
export function serveAdvance(d,t){
 const r=movement[d.i],air=clamp(r.lift/.17)
 const stop=.351
 const u=clamp(t/stop)
 const fall=1-(1-u)**1.7
 const roll=.4*u+.6*ease(u)
 return (.229+.409*air+.093*r.backKick)*lerp(roll,fall,air)
}
export const cadence=(d,speed)=>Math.min(22,Math.max(9.83*clamp(speed/.95),speed*2.77/d.k.height)*movement[d.i].stride)
// At constant velocity the planted sole has equal and opposite velocity
// relative to the pelvis. The airborne foot comes through on a cubic arc.
export function footCycle(phase,weight){
 const turn=Math.PI*2
 const t=phase-turn*Math.floor((phase+Math.PI)/turn)
 const a=1.519-.458*clamp(weight),l=turn-2*a
 if(Math.abs(t)<=a)return {stride:-t,lift:0,push:ease((t-a*.43)/(a*.74)),plant:true}
 const u=((t<a?t+turn:t)-a)/l
 const lift=Math.sin(Math.PI*u)**2
 return {stride:a*(ease(u)*2-1)-l*u*(1-u)*(1-2*u),lift,push:(1-ease((u-.19)/.54))*.8+.2*lift,plant:false}
}
export function holdBall(d,t,r=movement[d.i]){
 // Use a two-ended motion with no velocity at address. Match the upward
 // velocity at release to the following free-flight parabola.
 const span=r.windup-r.release,a=clamp((t+r.windup)/span)
 const lift=ease(a),tail=a*a*(a-1)
 const sc=avatarScale(d),impact=servePoint(d,'flat',r===secondRhythms[d.i])
 const launch=(impact.y-tossRelease.y)/r.release+4.9*r.release/sc
 return {x:lerp(setBall.x,tossRelease.x,lift),
  y:lerp(setBall.y,tossRelease.y,lift)+tail*span*launch,
  z:lerp(setBall.z,tossRelease.z,lift)-.096*Math.sin(Math.PI*a)**2}
}
export function serveBall(p,time,ball={}){
 const d=p.d,r=rhythmOf(d,p.second),fac=avatarScale(d),q=holdBall(d,time,r)
 if(time>-r.release){
  const u=clamp(1+time/r.release),end=servePoint(d,p.tossKind??p.serveKind,p.second)
  q.x=lerp(q.x,end.x,u)
  q.y=lerp(q.y,end.y,u)+(.5*9.8*r.release*r.release/fac)*u*(1-u)
  q.z=lerp(q.z,end.z,u)
 }
 ball.x=p.x+q.x*fac*d.hand*p.side;ball.y=q.y*fac;ball.z=p.z+q.z*fac*p.side
 return ball
}

// Terms used in the player profiles are also the behaviours on the court.
export const cues=[
 ['Pinpoint stance with a small jump. The right leg kicks back on the first serve and out on the second.','Low split step, double bend and a compact wiper finish.','Two hands guide a short, level takeback.'],
 ['A wide base and a small step through the line.','Bent hitting arm and a short path over the shoulder.','Compact takeback against a fast serve.'],
 ['The back foot slides up before a deep push off both legs.','Transfer forward behind a flat drive.','Short unit turn and a high two-handed finish.'],
 ['Load from a platform stance and clear the ground briefly.','Loop up, drop the head, then wrap across the body.','Two hands stay connected through a compact drive.'],
 ['Keep the feet low and drive the hitting shoulder through.','Block a return with a short takeback, then close.','A short return swing pairs with a low, frequent slice.'],
 ['The right arm tosses. Land on the right foot.','The left hand brushes up and finishes across the right arm.','Release the right hand and extend the left arm through the drive. Let the right arm trail on the slice.'],
 ['The back foot steps in. The front toe stays down.','Full western forehand. Extend the guide arm, drop the head beside the leg, then brush up into the wrap.','Step across and finish over the right shoulder.'],
 ['Reach for a high toss. Jump, land on the front foot and kick back.','Extend the guide arm early, then whip into a high finish.','Turn early and finish the drive around the shoulder.'],
 ['Bring the feet together and drive up out of a deep bend.','Drive up through contact with both feet lifting. Flatten the path through the ball for power.','A full shoulder turn leads into a high finish.'],
 ['A smooth toss and compact leg drive from a platform base.','A quick loop opens up a short approach swing.','Hands close together on a compact return.'],
 ['A deep arch, a quick jump and a high rear-leg counterbalance.','Attack early and recover toward the net.','Separate the hands and extend the free arm back on the one-hander.'],
 ['Spring from a wide platform. Land on the front foot with the rear leg high.','Shorten the turn and redirect the rising ball.','Lead with the front shoulder, extend the hitting arm high and stretch the left arm back.']
]

export const sliceCues=[
 'Step into the short ball with the right leg. Keep the shoulders turned and send the strings along the line.',
 'Hold the throat a little longer. Keep the base wide and use a short block to absorb pace.',
 'Plant the right foot across the body. Carve the high preparation into a long reach and spread the arms.',
 'Start wide, load the outside leg and lift out of the cut to send the reset deep.',
 'Push off the left foot to block the return. Switch feet as the racket drops and land on the right.',
 'The left hand cuts from the right shoulder. Release the right hand late, then spread the arms.',
 'Set the racket late and block the stretch with a compact cut. Recover the outside shoe quickly.',
 'Stay tall through the turn. Let the back foot come through as the shoulders open into a high finish.',
 'Chase the ball into the corner. Keep the chest low, then spread both arms as the racket clears the hip.',
 'Carry the short block forward into court. Bring the hands back together for the next volley.',
 'Sink the trailing knee close to the court and extend the free arm as you rise out of the cut.',
 'Reach below the knee on a closed stance. Let the racket climb as the rear shoe crosses behind.'
]
const shotNames={serve:'Serve',ad:'Ad-court serve',second:'Second serve',fh:'Forehand',wideFH:'Wide forehand',bh:'Backhand',alternateBH:'Backhand · take 2',approach:'Net approach',returnBH:'Backhand return',returnFH:'Forehand return',slice:'Backhand slice',highSlice:'High slice',volley:'Backhand volley',fhVolley:'Forehand volley',smash:'Overhead'}
// Only offer the exact moments used to build each guide. The full
// scouting manifest contains inconsistent camera labels on some shots.
export function motionRefs(id){
 return Object.entries(shotNames).filter(([key])=>sources[id][key]).map(([key,label])=>{
  const [video,at,measured]=sources[id][key]
  const start=Math.max(0,Math.floor(at-1.7))
  const seconds=Math.floor(at)
  const stamp=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  return {key,label,measured,at,stamp,href:'https://www.youtube.com/watch?v='+video+'&t='+start+'s'}
 })
}
