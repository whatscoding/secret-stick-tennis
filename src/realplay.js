// Simulation rules. Read the situation at the strings, select an intended
// launch and perturb the contact, never the landing point. A well placed
// winner, miss and neutral rally ball all go through the same integrator.
import {finishShot} from './finishers.js'
import {cpuStyle,guided} from './rally.js'
import {clamp,ease,lerp} from './physics.js'
import {matchFlight as fly,velocityAt,MPH} from './dynamics.js'
import {shotTraits,sampleAdjustment} from './styles.js'
import {patterns,pickPattern} from './tactics.js'
import {spacing,serveSpeed,swingSpeed,paceBands} from './strokes.js'

const {hypot,max,min,abs,sign}=Math
const spread=r=>(r()+r()+r()-1.5)*2  // mean 0, variance 1, bounded tails
const accuracyFactor=(m,p)=>m.feeding&&p.human<0?.72:cpuStyle(m,p).spread

export function chooseServe(m,p){
 const r=m.rand,second=m.second,style=p.d
 const wide=r()<.46
 const alongT=!wide&&r()<.52
 const dir=-p.side*m.lane
 const kind=second?'top':r()<(wide&&m.lane===p.d.hand?.45:.13)?'slice':r()<style.k.srv_kick*.51?'top':'flat'
 const reach=(second?.42:.858)*cpuStyle(m,p).place
 m.serveAim=(wide?dir:alongT?-dir:(r()-.5)*.46)*reach*(.56+.59*r())
 m.serveDepth=second?-.39+r()*.54:wide?-.18+r()*.5:.06+r()*.84
 m.serveBoost=r()<.32
 m.tossType=kind
}

export function serveRotation(d,kind){
 const {a,hand}=d,kick=kind==='kick',slice=kind==='slice'
 const spinFactor=.967+(a.serve_accuracy_spin-78)*.006
 const rpm=(kick?1790+540*d.k.srv_kick:slice?590:750)*spinFactor
 // The vertical spin axis is unchanged by a 180° court rotation.
 const curve=hand*(slice?1890:kick?-381:293)*spinFactor
 const twist=hand*(kick?-1120: slice?653:173)
 return {rpm,curve,twist}
}

export function realServe(m,p){
 const r=m.rand,s=p.side,d=p.d,{a}=d
 const second=m.second,kick=p.serveKind==='kick',slice=p.serveKind==='slice'
 const perfect=m.serveBoost
 const band=paceBands(d)[second?3:2]
 const raw=serveSpeed(d,second,perfect,r,p.serveKind,m.servePower)
 const mph=lerp(raw,band.lo,cpuStyle(m,p).serve)
 const {rpm,curve,twist}=serveRotation(d,p.serveKind)
 const acc=clamp(1+(80-a.serve_accuracy_spin)*.016,.82,1.19)*sampleAdjustment(d,second?1:0)
 const edge=abs(m.serveAim)**2*.17+max(m.serveDepth,0)*.16
 const demand=(mph-74)/70+edge
 const settle=guided(m,p)?(second?.78:.915):1
 const error=accuracyFactor(m,p)*acc*(1+demand*.4)*(perfect?.837:1)*settle
 const azimuth=spread(r)*error*(second?1.22:1.61)
 const elevation=spread(r)*error*(second?1.04:1.11)
 const quality=perfect?1:.8
 const f=fly({from:m.ball,to:m.serveTarget,side:s,slot:p.slot,shot:'serve',box:-s*m.lane,serve:true,
  doubles:m.doubles,mph,rpm,curve,twist,elevation,azimuth,pace:clamp(1+spread(r)*.014*error,band.lo/mph,band.hi/mph),
  quality,trait:kick?'Kick serve':slice?'Slice serve':''})
 f.contact={serve:true,kind:p.serveKind,second,drive:m.servePower,pressure:0,uncertainty:error,quality,perfect,stamina:p.stamina,
  timing:perfect?'Clean toss':second?'Second serve':'First serve',lane:m.lane}
 if(finishShot(m,p,{serve:true},f.contact))return
 const stats=m.stats[p.team]
 if(!f.let){stats.serves++;stats.fastest=max(stats.fastest,f.mph)}
 m.swing(p,'serve',perfect?'Perfect':'',f)
}

// Spatially separate the important decisions. A small angle or depth input
// trades the risk of a line for a recoverable ball. A full input can paint
// a line and can just as easily miss it. The baseline never clamps a miss.
export function landingIntent(m,p,kind,x,depth,motion=p.charge?.motion){
 const q=p.plan
 const short=q?.volley||abs(q?.bz||p.z)<7.25
 const high=q?.high
 if(x==null)x=clamp(-(q?.bx??p.x)*.16,-.52,.52)
 const power=clamp(depth||0,-1,1)
 const gated=p.human>=0
 let y=9.43+(power>0?(gated?1.67:2.07):2.67)*power
 let width=m.netWidth-(gated?(m.doubles?.98:.864):.379)
 if(high)y=8.31+power*2.88
 if(high&&motion)return {x:x*width,z:-p.side*y}
 if(kind==='drop'){y=3.19+power*1.38;width-=.49}
 else if(kind==='lob'){y=10.45+power*1.01;width-=.49}
 else if(kind==='slice'&&!motion)y-=.52
 else if(p.d.i===3&&kind==='top'&&!motion)y+=.28
 if(short&&kind!=='lob'&&kind!=='drop'&&!high){
  y-=q?.volley?1.36:.53
  if(q?.volley&&p.d.i===6){y-=.66;width+=.074}
 }
 if(gated&&p.charge&&!motion&&!q?.high&&!q?.volley&&(kind==='flat'||kind==='top')){
  // A tap is a compact block. A press builds depth before it adds pace.
  // Keep the target ring and impact calculation in agreement.
  y-=(1-ease(p.charge.power/.52))*(kind==='top'?1.39:2.13)
 }
 return {x:x*width,z:-p.side*y}
}

export function chooseReply(m,p,f){
 const r=m.rand,d=p.d,k=d.k,q=p.plan,side=p.side,l=1
 const rivals=m.actors.filter(a=>a.side!==side)
 const deep=rivals.reduce((a,b)=>abs(a.z)>abs(b.z)?a:b)
 const closer=rivals.find(a=>abs(a.z)<6.3)
 const cross=sign(-q.bx||side),short=abs(q.bz)<8.9
 const wing=q.wing,fore=wing>0,netPlayer=!!closer
 const time=q.t-q.react,effort=q.dist/max(.2,time)
 const rushed=effort>3.85||q.deficit>.08||q.by<.54||q.by>1.6&&!q.high
 const free=(short||abs(f.z1)<8.15&&abs(q.bz)<10.32)&&!rushed&&q.by>.79
 const space=deep.x+clamp(deep.vx*.31,-1.15,1.15)
 const open=abs(space)<.71?(r()<.53?1:-1):-sign(space)
 const style=patterns[d.i]
 const redirect=q.by>.85&&!rushed&&(free||abs(space)>1.41||q.volley)
 const wrongfoot=redirect&&deep.vx*space<0&&abs(deep.vx)>2.22&&r()<.42
 const direction=wrongfoot?-open:redirect&&r()<.84?open:r()<style.cross?cross:r()<.55?open:-cross
 let x=direction*(free||q.high?.62+.34*r():.33+.58*r())
 let depth=(free?.15:.22)+r()*.79-.32
 let type=r()<(fore?k.fh_slice_ratio:k.bh_slice_ratio)?'slice':r()<(d.style.spin-48)*.014?'top':'flat'
 if(rushed&&!q.volley&&!q.high){
  type=q.by<.53||r()<style.dig?'slice':'top'
  depth=.11+r()*.33
  x=cross*(.36+r()*.35)
 }
 if(free&&r()<.66)type='flat'
 if(!q.volley&&!q.high&&!f.serve&&!rushed&&!netPlayer&&abs(deep.z)>11.1&&abs(q.z)<11.81&&r()<.046+.17*style.touch)type='drop'
 if(netPlayer&&!q.high&&!f.serve&&!q.volley){
  const passed=abs(closer.z)<3.5
  if(!m.doubles&&r()<(passed?.48:.203)){
   type='lob';x=clamp(-closer.x*.21-.29*closer.d.hand*side,-.73,.73);depth=r()*.62
  }else if(!m.doubles){
   x=-sign(closer.x||cross)*(.76+r()*.193);type=r()<.69?'top':'flat';depth=-.18
  }else if(!rushed&&r()<.83){
   x=(r()<.33?sign(closer.x)*.24:sign(deep.x||cross)*(.51+r()*.44))
  }
 }
 const move=pickPattern(p,f,{type,depth,x},r,l,m.doubles,rivals)
 if(f.serve&&f.mph>90&&time<.78)move.depth*=.7
 if(q.volley&&!q.high&&q.by>1.01&&move.type!=='drop'){
  // A crosscourt block feeds the opposing net player. Attack the seam,
  // hit through the undefended alley or angle into the short service box.
  if(closer){
   const gap=(closer.x+deep.x)*.5
   const angled=m.doubles&&r()<.59
   move.x=angled?-sign(closer.x||1)*(.715+r()*.247):
    m.doubles&&abs(closer.x-deep.x)>4.14?gap/5.27:sign(-closer.x||1)*.74
   move.depth=angled?-.86:-.27+r()*.52
  }else{
   move.x=open*(.53+r()*.41);move.depth=-.84+r()*.87
  }
  move.type='flat'
 }
 if(!q.high&&!q.volley&&!f.serve&&q.by>=.8&&q.by<1.51&&free&&!netPlayer&&move.type!=='drop'){
  move.x=open*(.73+r()*.233);move.depth=r()*.71-.25
 }
 if(q.high){move.type='flat';move.x=(closer?-sign(closer.x||1):open)*(.59+.34*r());move.depth=r()*.58-.57}
 if(q.by<.73&&!q.high&&move.type==='flat'&&!q.volley&&r()<.62)move.type=fore?'top':'slice'
 if(!m.feeding&&!m.doubles&&!q.high&&!q.volley&&!f.serve&&!rushed&&!netPlayer&&abs(deep.z)>11.22&&r()<.10+style.touch*.4&&abs(q.bz)<10.25){
  move.type='drop';move.depth=.32;move.x=open*(.57+r()*.38)
 }
 let power=q.high?.84:free?.91:!f.serve&&d.i===8?.92:rushed?.32:.42+.34*r()+.037*l
 if(m.feeding){
  move.type=r()<.51?'top':'flat';move.x=(r()-.5)*1.15;move.depth=.08;power=.36
 }
 const difficulty=cpuStyle(m,p)
 // On Easy the CPU is sparing with changes of pace and sharp angles.
 if(difficulty.range<.8&&move.type==='drop'&&r()<.72)move.type='slice'
 // A stronger opponent recognizes changes of direction. Build the point
 // across the low net when stretched, and take time away on a short ball.
 if(difficulty.read<0&&!q.high&&!q.volley&&!netPlayer&&!f.serve){
  if(rushed){
   move.x=cross*(.43+.22*r())
   move.depth=.09+.24*r()
   if(q.by<.59)move.type='slice'
   power=Math.min(power,.53)
  }else if(redirect&&move.type!=='drop'&&r()<.78){
   move.x=(wrongfoot?-open:open)*(.685+.21*r())
   move.depth=free?-.19+r()*.41:.137+.458*r()
   power=Math.min(1,power+(free?.137:.061))
  }
 }
 p.ai={type:move.type,x:clamp(move.x*difficulty.range,-1,1),depth:clamp(move.depth*difficulty.depth,-1,1),power:clamp(power*difficulty.pace),
  good:r()<difficulty.clean&&!rushed,lead:clamp(time-.024,.164,.524)}
}

function classifyStroke(p,f,kind,b){
 const high=b.y>1.82*p.d.k.height,volley=!f.bounced
 const across=(b.x-p.x)*p.side*p.d.hand
 // A ball within a few centimetres of the midline is playable on
 // either side. Keep the shoulder already turned into the stroke.
 const wing=abs(across)<.093&&p.wind?p.wind.wing:across<0?-1:1
 const driveVolley=!!(volley&&!high&&p.plan.drive&&(kind==='flat'||kind==='top'))
 const stroke=high?'smash':volley&&!driveVolley?'volley':kind==='slice'||kind==='drop'?'slice':wing===1?'forehand':'backhand'
 const shot=high&&(p.charge?.motion||kind!=='lob'&&kind!=='drop')?'smash':volley&&!driveVolley&&(kind==='top'||kind==='flat'||kind==='slice'&&p.charge?.motion)?'volley':kind
 return {high,wing,volley,shot,stroke,driveVolley}
}
function touchRating(a,wing,stroke,incoming){
 if(incoming.serve)return a.return_consistency
 switch(stroke){
  case 'smash':return a.overhead_execution
  case 'volley':return a.net_volley_touch
  case 'slice':return a.slice_control
  default:return wing===1?a.forehand_accuracy:a.backhand_accuracy
 }
}
// Opponent pressure is evaluated independently from mistakes that the
// striker controls. This distinction is also used in the point review.
export function assessContact(p,f,ball,c,choice){
 const {wing,stroke,shot,high,volley}=choice
 const {d,plan:q}=p
 const pref=spacing(d,wing,stroke,f.serve)
 const dx=abs(ball.x-p.x),dz=(p.z-ball.z)*p.side
 const reach=hypot(dx-pref.across,(dz-pref.depth)*1.17)
 const moving=hypot(p.vx,p.vz)
 const v=velocityAt(f,f.time)
 const arrival=hypot(v.x,v.y,v.z)/MPH
 const speed=clamp((arrival-22)/(volley?39:23))
 const height=ball.y
 const low=high?0:clamp((.867-height)/.65)
 const shoulder=high?0:clamp((height-1.27)/.49)
 const awkward=high?clamp(abs(height-pref.y)/.76):max(low,shoulder)
 const available=max(.08,q.t-q.react)
 const scramble=clamp((q.dist/available-1.98)/2.91)
 const rush=clamp((.97-available)/.74)
 const ballWeight=clamp((Math.abs(f.rpm)-1550)/1540)*max(awkward,clamp(abs(v.y)/6))
 const pinned=clamp((abs(ball.z)-12.75)/1.91)
 const pressure=clamp(.63*scramble+.51*speed+.49*rush+.51*awkward+.233*ballWeight+.22*pinned+clamp(q.deficit/.69)*.5)
 const stretch=clamp((reach-.1)/.64)
 const plant=clamp((moving-.9)/4.17)
 const fatigue=1-p.stamina
 const late=max(0,f.time-q.t)
 const early=c.releaseLead||0
 const timing=clamp(late*11+max(0,.111-(c.start??.39))*3.3+max(0,early-.27)*.4)
 // A closed forehand face has less room to brush upward from below
 // the knee. Getting down early still allows a controlled lifting shot.
 const drive=shot==='top'||shot==='flat'
 const heightScale=d.k.height
 const knee=(wing===1&&d.i===6?.805:.703)*heightScale
 const difficult=drive&&!volley&&!high?ease((knee-height)/(.50*heightScale)):0
 const lifting=difficult*clamp(.18+.31*c.power+.51*max(plant,stretch,scramble,timing))
 const timingLabel=late>.031?'Late':stretch>.53?(dx<pref.across?'Jammed':'Stretched'):plant>.66?'On the run':c.perfect?'Sweet spot':early>.32?'Early release':c.power>.92?'Full swing':'Balanced'
 const quality=clamp(1+(c.perfect?.058:0)-.249*pressure-.32*stretch-.18*plant-.19*fatigue-.31*timing,.19,1)
 return {wing,stroke,shot,high,volley,arrival,lifting,low,shoulder,speed,awkward,reach,moving,pressure,stretch,plant,quality,late,early,timing:timingLabel,timingCost:timing,
  scramble,available,dist:q.dist,deficit:q.deficit,height,stamina:p.stamina,power:c.power,perfect:c.perfect}
}

// Choose racquet head speed, lift and cut together. For a drop from deep
// there is very little room between the tape and a ball that sits up.
export function ballSpec(d,from,to,a){
 const {wing,shot,power,quality,perfect,low,arrival}=a
 const dist=hypot(from.x-to.x,from.z-to.z)
 const spin=d.a.forehand_spin
 const shape=clamp(1+(spin-78)*.014,.78,1.23)
 const attack=clamp(power+.044*(perfect?1:0))
 const rebound=clamp((arrival-31)*.136,-1.4,4)
 let mph=swingSpeed(d,wing,quality,attack,arrival,shot)
 let rpm=clamp(768+(spin-78)*13,500,1100),curve=93,twist=50
 let band=null
 if(shot==='top'||shot==='flat'){
  const lift=wing>0?shape:1+(shape-1)*.57
  band=paceBands(d)[wing>0?0:1]
  if(shot==='top'){
   rpm=(1350+797*attack)*lift*(.78+.22*quality)
   curve=(215+114*d.k.fh_loop)*lift;twist=218*lift
  }else rpm*=.832+.194*attack
  const liftCost=a.lifting||0
  mph*=1-.047*low-liftCost*(shot==='top'?.19:.12)
  if(shot==='top')rpm*=1-.38*liftCost
 }else if(shot==='slice'){
  const slice=clamp(1+(d.a.slice_control-78)*.015,.82,1.18)
  rpm=-(1280+598*attack)*slice
  curve=-455*slice;twist=-322
  const limit=wing<0?(d.i===5?50:d.i===2?43:d.i===4?38:48):51
  mph=min(limit,(24.6+.822*dist+attack*4.61+rebound*.37-2.32*low)*(.85+.15*quality))
 }else if(shot==='drop'){
  rpm=-(1150+attack*626)*(1+(d.a.slice_control-78)*.014)
  curve=-341;twist=-191
  mph=(10.1+1.546*dist+1.52*attack+1.3*(from.y-1))*(1+.07*(1-quality))
 }else if(shot==='lob'){
  rpm=(845+661*attack)*shape*(.76+.24*quality)
  curve=116;twist=128
  mph=42
 }else if(shot==='volley'){
  const touch=d.a.net_volley_touch
  mph=clamp(20.9+dist*.736+rebound*.59+4.13*attack+7.91*(from.y-1)+.18*(touch-78),19,57)*(.876+.124*quality)
  rpm=-518-342*attack;curve=-219;twist=-149
 }else if(shot==='smash'){
  mph=clamp(54+19*attack+.636*(d.a.overhead_execution-78),49,86)*(.74+.26*quality)
  rpm=601+189*attack;curve=201;twist=63
 }
 return {mph:band?clamp(mph,band.lo,band.hi):mph,band,rpm:clamp(rpm,-2810,3010),
  curve:curve*d.hand*wing,twist:twist*d.hand*wing}
}
export const paceFactor=(spec,v)=>spec.band?clamp(v,spec.band.lo/spec.mph,spec.band.hi/spec.mph):v

export function uncertainty(d,from,to,a,trait,accuracy,riskScale){
 const {shot,power,perfect,stretch,plant,timingCost,pressure,awkward,stamina}=a
 const line=from.x*to.x>0&&abs(from.x)>1.72&&abs(to.x)>2
 const flatten=shot==='flat'||shot==='smash'
 const soften=shot==='slice'||shot==='lob'
 const full=clamp((power-.68)/.32)
 const press=pressure*(soften?.69:1)
 const mid=clamp(1+(80-accuracy)*.022,.68,1.37)
 const execution=(perfect?.817:1)*mid*riskScale
 const difficulty=.841+press*.92+plant*.48+stretch*.91+timingCost*.83+awkward*(flatten?.468:.262)+
  .39*full+(a.lifting||0)*(.29+.4*full)+(1-stamina)*.71+(line?.205:0)+(shot==='drop'?.287:0)
 const amount=execution*difficulty
 return {
  line,amount,
  horizontal:amount*(shot==='drop'?2.13:1.646),
  vertical:amount*(shot==='drop'?1.54:flatten?1.002:.929),
  speed:amount*(shot==='lob'||shot==='drop'?.05:.031)
 }
}

export function realReply(m,p){
 const c=p.charge,f=m.flight,d=p.d,r=m.rand,b=m.ball
 const kind=c.type
 const to=m.aim(p,kind,c.x,c.depth)
 const choice=classifyStroke(p,f,kind,b)
 const {high,wing,stroke,shot}=choice
 p.plan.wing=wing
 const trait=shotTraits(d,wing,stroke,shot,f)
 const stats=assessContact(p,f,b,c,choice)
 if(c.special&&finishShot(m,p,choice,stats))return
 const base=touchRating(d.a,wing,stroke,f)
 const accuracy=choice.driveVolley?lerp(base,d.a.net_volley_touch,.36):base
 // Reduce dispersion on controlled rally balls. Swinging through a low
 // ball or trying a winner while stretched still carries the same risk.
 const risk=max(stats.stretch,stats.lifting||0,ease((stats.power-.76)/.24),ease((stats.pressure-.56)/.44))
 const settle=guided(m,p)?.90+.10*risk:1
 const scaling=accuracyFactor(m,p)*(f.serve?sampleAdjustment(d,2):1)*settle
 const e=uncertainty(d,b,to,stats,trait,accuracy,scaling)
 const spec=ballSpec(d,b,to,stats)
 if(choice.driveVolley){
  // A shortened airborne drive trades preparation time for court position.
  const scale=.90-.058*stats.plant
  spec.mph*=scale
  // Groundstroke samples set the reference, not a minimum airborne
  // speed. Keep this derived range distinct from observed rally shots.
  if(spec.band){
   const {lo,hi,middle}=spec.band
   spec.band={lo:lo*scale,hi:hi*scale,middle:middle*scale,field:'driveVolley',observed:false}
  }
  spec.rpm*=.865
 }
 if(c.gesture?.swing&&!high&&(!choice.volley||choice.driveVolley)&&['top','slice','flat'].includes(shot)){
  // Measure curvature relative to the stroke, then use the actual
  // racket side. A mirrored U must carry the same spin axis, even for
  // the left-hander or a player looking from the other baseline.
  const {brush,arc=0,dx=0}=c.gesture
  const bend=arc*clamp(dx/.24,-1,1)*d.hand*wing
  spec.rpm*=.85+.3*brush
  spec.curve+=bend*320
  spec.twist+=bend*92
 }
 if(shot==='volley'&&kind==='slice'&&c.gesture?.swing){
  // A cut before the bounce uses the shorter volley swing. Maintain
  // the user's downward brush without launching a full groundstroke.
  spec.rpm*=1.22+.47*c.gesture.brush
  spec.mph*=.945
 }else if(shot==='volley'&&kind==='top'&&c.gesture?.swing){
  // A rising block lifts a dipping pass. The compact continental volley
  // has little room for a groundstroke-length brush or heavy topspin.
  spec.rpm*=1-.51*c.gesture.brush
  spec.mph*=1-.056*stats.low*c.gesture.brush
 }
 const late=clamp(stats.late*12)
 // Opening the face when jammed and closing it on a running reach
 // are biases, not a fault roll. Releasing late sends the ball behind
 // the intended direction on this wing.
 const rushed=stats.plant*stats.stretch
 const depthLoss=clamp(.047*stats.pressure+.095*rushed+.027*stats.timingCost,0,.152)
 const azimuth=e.horizontal*spread(r)-wing*d.hand*(late*2.8+rushed*1.16)
 const elevation=e.vertical*spread(r)+.43*stats.pressure+late*.87-(shot==='flat'?stats.low*.45+stats.lifting*.84:stats.lifting*.37)
 const pace=paceFactor(spec,clamp(1+spread(r)*e.speed-depthLoss,.69,1.147))
 const pair=m.doubles&&m.actors.filter(q=>q.side!==p.side&&abs(q.z)<6.65)
 // The planned volley height is evidence for the dip rubric only. Restore
 // the same observation when the player replays this exact incoming ball.
 const dipTarget=(m.lesson||m.retry?.pattern)?.plan==='dip'&&f.contact?.feed?m.actors[m.doubles?3:1]:null
 const volleyDepth=dipTarget?abs(dipTarget.z):pair.length===2?abs(pair[0].z+pair[1].z)*.5:0
 const next=fly({from:b,to,side:p.side,slot:p.slot,shot,...spec,azimuth,elevation,pace,doubles:m.doubles,quality:stats.quality,volleyDepth,
  trait:trait.label})
 next.contact={...stats,driveVolley:choice.driveVolley,gesture:c.gesture||null,uncertainty:e.amount,line:e.line,kind,accuracy,scaling,expected:spec,effect:{azimuth,elevation,pace}}
 const feedback=stats.timing==='Sweet spot'?'Perfect':high?'Smash':stats.timing
 m.swing(p,stroke,feedback,next)
}
