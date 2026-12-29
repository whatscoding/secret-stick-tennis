import {hasSpecials,specials,fullCharge,cut} from './finishers.js'
import {preloadImpact} from './impact.js'
import {STEP} from './match.js'
import {nextMember} from './rotation.js'
import {swingCall} from './gestures.js'
import {cueWindow,returnOpen,SERVE_MARK} from './timing.js'
import {coachReceipt} from './coach-ui.js'
import {roster,venues,modes,formats,shots} from './roster.js'
import {toolbar,btn,big,mini,round,portrait,hero,drills,names,keys,slotName} from './ui.js'
import {icon} from './icons.js'
const $=q=>document.getElementById(q)
const put=(el,content)=>{if(el.dataset.last!==content){el.innerHTML=content;el.dataset.last=content}}
const key=(app,id)=>app.lastInput==='mouse'?({flat:'Across',slice:'Cut',serve:'Click',position:'Shift'})[id]:app.lastInput==='touch'?({flat:'Flat',slice:'Slice',serve:'Flat',position:'Net'})[id]:
 app.lastInput==='pad'?({flat:'A',slice:'X',serve:'A',position:'LB'})[id]:
 ({flat:'Space',slice:'G',serve:'Space',position:'Shift'})[id]
const teamText=(m,team)=>{
 const arr=m.actors.filter(p=>p.team===team)
 return arr.map(p=>p.d.short).join(' / ')
}
export function touchLayout(){
 const pad=(id,label,cls='')=>`<button class="pad ${id} ${cls}" data-pad="${id}" aria-label="${shots[id]||id}">${label}</button>`
 return `<div id="touch" class="touch">
 <div class="joystick" data-pad="stick" role="application" aria-label="Movement stick"><i id="thumb"></i></div>
 <div class="dash-zone">${pad('position',icon('dash')+'<small>Net</small>','dash')}</div>
 <div class="keypad">
 ${pad('flat','Flat')}${pad('slice','Slice')}${pad('top','Spin')}${pad('drop','Drop')}${pad('lob','Lob')}
 </div></div>`
}
function bankButton(m,p){
 if(!hasSpecials(m))return ''
 return `<button type="button" id="bank${p.slot}" class="shot-bank" data-do="ignite${p.human?'-1':''}" aria-keyshortcuts="${p.human?'U':'Q'}" disabled>
 <span class="bank-icons" aria-hidden="true">${'<i></i>'.repeat(fullCharge)}</span><b></b></button>`
}
function paintBank(m,a,p,waiting){
 if(!hasSpecials(m))return
 const meter=$('gauge'+p.slot)
 meter?.classList.toggle('full-star',p.stars===fullCharge)
 if(p.human<0)return
 const b=$('bank'+p.slot)
 if(!b)return
 const key=[p.d.i,p.stars,p.armed,a.lastInput,!!waiting,!!m.winner,!!m.flight?.signature].join('-')
 if(b.dataset.state===key)return
 b.dataset.state=key
 const ready=p.stars===fullCharge
 const hotkey=a.lastInput==='touch'?'Tap ':a.lastInput==='pad'?'L3 ':p.human?'U ':'Q '
 const move=specials[p.d.i]
 b.style.setProperty('--burst',move.ink)
 b.style.setProperty('--flare',move.light)
 b.classList.toggle('ready',ready)
 b.dataset.trait=move.name
 b.disabled=!ready||!!waiting||!!m.winner||!!m.flight?.signature
 const label=b.querySelector('b')
 label.textContent=ready?(p.armed?'Armed':hotkey+'Arm'):'Perfect'
 const tip=move.name+' · '+(ready?(p.armed?'Cancel':'Arm')+' · '+move.cue+' · '+hotkey.trim():p.stars+' of 5 perfect hits')
 b.title=tip
 b.setAttribute('aria-label',tip);b.setAttribute('aria-pressed',String(!!p.armed))
 b.querySelectorAll('i').forEach((el,i)=>el.classList.toggle('lit',i<p.stars))
 if(ready)preloadImpact(p.d.i)
}
const scoreLines=m=>{
 const d=m.display
 return [0,1].map(i=>{
  const team=m.actors.filter(p=>p.team===i)
  return `<div class="scoreline ${i?'away':'local'}">
    <div id="pics${i}" class="team-pics">${team.map(p=>portrait(p.d.i)).join('')}</div>
    <div class="team-name"><b id="player${i}">${teamText(m,i)}</b>
    <span class="team-meter">${team.map(p=>`<i id="gauge${p.slot}"></i>`).join('')}</span></div>
    <div class="dotserve" id="serve${i}">●</div>
    ${d.isSet?`<span class="gamescore" id="game${i}">0</span>`:''}
    <strong id="pts${i}">0</strong>
   </div>`
 }).join('')
}
const matchTag=(m)=>m.exam?(m.doubles?'Doubles IQ':'Singles IQ'):m.lesson?m.lesson.short:m.retry?.zone?'Target practice':m.retry?'Practice return':m.drill?drills[m.drill]:m.opts.cup?'Bay Area Cup · '+(m.opts.round===3?'Final':'R'+(m.opts.round+1)):formats[m.opts.format]
const introPlayer=(p,m)=>`<div class="intro-player" style="--power:${p.d.ink}">${hero(p.d.i)}<div class="who"><small>${slotName(m.mode,p.slot)}</small><h2>${p.d.short}</h2>${m.doubles?`<b>+ ${m.actors[p.slot+2].d.short}</b>`:`<b>${p.d.role}</b>`}</div></div>`
function faceOff(m){
 const v=venues[m.opts.stage]
 return `<div class="intro" id="intro" data-do="skipIntro" style="--scene:var(--${v.art})">
 <div class="vs-players">${introPlayer(m.actors[0],m)}<strong>VS</strong>${introPlayer(m.actors[1],m)}</div>
 <div class="introtitle"><span>${icon('pin')} ${v.name}</span><b>${m.drill?'Training':m.teamSingles?formats.team:modes[m.mode]} &nbsp; / &nbsp; ${m.teamSingles?'First to 21':matchTag(m)}</b></div>
 ${mini('skipIntro','Skip','double','skipIntro')}</div>`
}
export class Hud{
 constructor(a){
  this.a=a;this.m=a.match
  const m=a.match
  this.textTime=0
  $('screen').innerHTML=`<section id="hud" class="hud ${m.doubles?'doubles':''} ${m.drill||m.retry?'training':''}">
   <div id="hudBase">
    <div class="scorebug">
     <div class="scoretag">${icon(m.drill||m.retry?'train':m.opts.cup?'cup':'ball')} ${m.opts.connected?'<span id="live-lag">Live</span>':matchTag(m)}</div>
     ${m.drill||m.retry?'<div class="practice" id="practice"></div>':scoreLines(m)}
     <div id="signal"></div>${m.opts.connected?'<div id="calls" aria-label="Speaking"></div>':''}
    </div>
    <div class="play-actions">${m.retry?round('exitPractice','back','Back to review','leave-retry'):''}<div id="rally"></div>${a.dual?'':btn('changeCam',icon('court')+'<span id="changeCamera">'+['Follow','Wide','Low','First person'][a.pref.cam]+'</span>','eyeSwitch','aria-label="Cycle camera" title="Cycle camera (C)"')}${m.opts.connected?round('netMic',a.friends.voice.micIcon,a.friends.voice.micTitle,'voiceBtn'):''}${toolbar(a,true)}</div>
    <div class="feedback" id="feedback"></div>
    <i id="inset-slot" aria-hidden="true"></i>
    <div class="readout" id="readout"></div>
    <div class="focus-block" id="focus-block">${m.actors.filter(p=>p.human>=0).map(p=>`<div id="hud${p.slot}" class="focus ${p.human?'p2':''}"><div class="focus-content"><div class="focus-row"><span id="head${p.slot}">Stamina</span><b id="pct${p.slot}"></b></div><div class="legs"><i id="stamina${p.slot}"></i></div><small id="sprint${p.slot}"></small>${bankButton(m,p)}</div>${p===m.me&&!a.dual&&m.opts.auto&&!m.groundOnly?'<button type="button" id="airRoute" data-do="route" aria-keyshortcuts="Shift"></button>':''}</div>`).join('')}</div>
    <div id="prompt"></div>
    <div id="announcement"></div>
    ${m.opts.connected?'<div id="live-hold" hidden></div><div id="voiceQuick" hidden></div><div id="voiceTags" aria-hidden="true"></div>':''}
    ${touchLayout()}
   </div>
   ${replayPanel()}
   ${a.intro?faceOff(m):''}
  </section>`
  this.score()
  this.draw(0)
 }
 score(){
  const m=this.m
  if(m.drill||m.retry)return
  const d=m.display
  for(let i of [0,1]){
   if(m.teamSingles){
    const active=m.actors[i].d
    put($('pics'+i),portrait(active.i))
    put($('player'+i),active.short)
   }
   $('serve'+i).style.visibility=i===m.server%2?'visible':'hidden'
   if(d.isSet)put($('game'+i),String(d.games[i]))
   put($('pts'+i),d.labels[i])
  }
  put($('signal'),m.winner?'':d.signal)
 }
 flash(text,time=.6,good=false){
  const el=$('feedback')
  this.textTime=time
  el.innerHTML=text
  el.className='feedback'+(good?' good':'')
  void el.offsetHeight
  el.classList.add('visible')
 }
 notify(e){
  const a=this.a,m=this.m
  if(e.name==='reset'){
   $('announcement').replaceChildren()
   $('readout').innerHTML='';this.textTime=0
   this.score()
  }
  if(e.name==='hit'){
   a.pairing?.onHit(e)
   const human=e.p.human>=0
   if(human&&e.feedback&&!e.f.signature){
    const ready=e.feedback==='Perfect'&&e.p.stars===fullCharge&&hasSpecials(m)
    this.flash(ready?specials[e.p.d.i].name+' ready':e.feedback+(e.feedback==='Perfect'?'!':''),ready?1.05:.56,e.feedback==='Perfect')
   }
   const f=e.f
   const lbl=f.trait||(f.shot==='serve'?(m.second?'2nd serve':'1st serve'):shots[f.shot])
   $('readout').innerHTML=`<div class="speed${f.trait?' trait':''}" style="--hue:${e.p.d.ink}"><small>${lbl}</small><strong>${f.mph}</strong> mph${a.pref.hints?`<small class="rotations">${Math.round(Math.hypot(f.rpm,f.curve,f.twist)/10)*10} rpm</small>`:''}</div>`
  }
  if(e.name==='target'&&e.good)this.flash('Bullseye!',.68,true)
  if(e.name==='fault'||e.name==='point'){
   a.pairing?.onPoint(m)
   const fault=e.name==='fault',good=e.side===1
   this.score()
   this.textTime=0
   const team=good?0:1
   const message=m.drill||fault?m.reason:m.winner?'Match point won':m.info==='Game'?'Game':m.reason
   const who=m.retry?(good?'Won':'Lost')+' · '+m.practice.targets+'/'+m.practice.attempts+' in practice':fault&&e.let?'Repeat '+(m.second?'second':'first')+' serve':m.drill?m.drill==='rally'?m.rally+(m.rally===1?' shot':' shots'):'Hits · '+m.practice.targets:fault?'Second serve':teamText(m,team)+' +1'
   const c=m.moment
   const detail=!fault&&m.teamSingles&&!m.winner?' · '+roster[nextMember(m,1-team)].short+' in':m.review?.miss&&!fault?' · '+m.review.label:''
   const center=m.goal?coachReceipt(m):c?`<div class="pt-text pt-moment">
     <b>${roster[c.id].short} · Highlight</b>
     <h2>${c.title}</h2><p>${c.line}</p>
     <span>${who} · ${m.winner?'Match':m.reason}${detail}</span></div>`:
    `<div class="pt-text"><h2>${message}</h2><span>${who}${detail}</span></div>`
   $('announcement').innerHTML=`<div class="pointcard ${(m.goal?m.goal.good:good)?'win':''} ${m.goal?'exercise-end':''} ${c?'moment-point':''}">${center}
    <div class="pt-actions">${m.opts.connected?'':fault?'':m.lesson?mini('report','Stats','stat')+mini('review','Review','trace'):m.retry?mini('exitPractice','Review','back'):mini('replay','Replay','replay')+(m.review?mini('review','Review','trace'):'')}${m.opts.connected?'':mini('nextPoint',m.complete?'Report':m.exam?'Next':m.retry||m.lesson?'Retry':m.winner?'Results':'Next','double')}</div></div>`
  }
 }
 prompt(){
  const a=this.a,m=this.m,p=m.serving,me=m.me
  const swipe=a.swipeOn&&a.lastInput==='touch',drawing=swipe||a.lastInput==='mouse'
  if(m.teamSingles&&m.opts.connected&&m.me.d.i!==m.opts.localPlayer&&m.phase!=='break')
   return '<span class="tip">Watching '+m.me.d.short+' · You’re next</span>'
  if(m.phase==='feed')return '<span class="tip">'+p.d.short+' feeds · Groundstrokes only</span>'
  if(m.waiting){
   const ready=a.pairing?.connected?'Phone · Tap to feed':drawing&&a.pref.aimMode===0?'Swipe anywhere to start':swipe?'Touch to aim and start':drawing?'Press to aim and start':'Move or hold a shot to start'
   if(m.retry?.zone)return `<span class="tip tip-goal"><b>Hit your target</b>${ready}</span>`
   if(m.exam||m.lesson)return `<span class="tip tip-goal"><b>${m.exam?'Read the play':m.lesson.cue}</b>${ready}</span>`
   return `<span class="tip serveTip">${ready}</span>`
  }
  if(!a.pref.hints||m.phase==='break'||m.phase==='done'||m.phase==='fault')return ''
  const serving=m.phase==='serve'||m.phase==='toss',who=serving?p:m.active
  if(!who)return ''
  const keyOf=label=>keys(who.human===1&&a.lastInput==='keys'?({flat:'Enter',slice:'K',serve:'Enter',position:'Shift'}[label]):key(a,label))
  const text=(what,tone='')=>`<span class="tip ${tone}">${a.dual&&who.human>=0?'P'+(who.human+1)+' &nbsp; ':''}${what}</span>`
  if(a.pairing?.connected&&who===me&&!who.charge){
   if(m.phase==='serve')return text('Phone · Tap to toss','serveTip')
   if(m.phase==='toss')return text('Phone · Swing on green',a.pairing.mode==='strike'?'go':'')
   if(m.phase==='live')return text('Phone · Swing to return',a.pairing.mode==='go'?'go':'')
  }
  if(serving){
   if(p.human<0)return text(p.d.short+' serving · '+(m.active?.human>=0?'Get ready':m.active.d.short+' returns'))
   if(m.phase==='serve'&&drawing&&a.pref.aimMode===0)return text('Tap to toss · Swipe to aim','serveTip')
   if(m.phase==='serve'&&swipe)return text('Pick a side · Swipe on green','serveTip')
   if(m.phase==='serve'&&drawing)return text('Point to aim · Press to toss · Swing on green','serveTip')
   if(m.phase==='serve')return text((m.second?'Second serve · ':'')+keyOf('serve')+(a.lastInput==='touch'?' Toss · Drag to aim':' Toss the ball'),'serveTip')
   if(m.serveBoost)return text('Clean toss','go')
   const held=a.inputs.hands[p.human].out.held
   const cue=drawing?'Swing and release on green':held?'Release on green':'Tap again on green'
   return text((a.dual?keyOf('serve')+' ':'')+cue,m.serveStep>=SERVE_MARK?'go':'')
  }
  if(who.human<0){
   if(who.team===0)return text(who.d.short+' has it')
   return ''
  }
  if(!a.dual&&!returnOpen(m,who))return ''
  if(!who.charge){
   if(drawing)return text(who.plan?.high?'Swing through for an overhead':who.plan?.volley?'Short punch to volley':a.pref.aimMode===0?['Longer swipe · Deeper shot','Point the trail to aim','Tap to block it back'][m.rally%3]:a.pref.aimMode===1?(m.rally%3===1?'Start on ball to hit back':m.rally%3===2?'Start left or right of ball to aim':'Start above ball for depth'):m.opts.guided?'Tap on green to block · Swipe to swing':swipe?'Swipe across · Up for spin · Down for slice':'Start higher for depth · Draw your swing')
   if(!m.opts.auto)return text('Move to the ball · '+keyOf('flat')+' Swing')
   return text(a.lastInput==='touch'?'Tap a shot · Drag to aim':keyOf('flat')+' Tap to return · Hold to prepare')
  }
  const c=who.charge
  const guide=drawing&&c.held&&who===me?a.inputs.mouseArm?.call:null
  const name=c.motion?swingCall(who.plan,guide??c.type,c.gesture?.swing):who.plan?.high?'Overhead':who.plan?.volley?'Volley':shots[c.type]
  if(m.exam)return text(name+(who.charge.held?' · Prepared':' locked in'))
  if(who.plan?.deficit>.32&&m.indicator>.25)return text('Stretched · Aim through the middle','risk')
  if(who.charge.held&&m.indicator>0&&m.indicator<cueWindow(m)){
   // One release cue per screen. Only repeat it below if the ball
   // masks the dial or two humans share the view.
   if(!a.dual&&guide&&a.view.timingWord==='RELEASE')return ''
   return text(a.dual||guide?'Release':name,'go')
  }
  if(who.plan&&m.indicator>.22){
   const q=who.plan,c=who.charge
   if(q.by<.57&&c.type==='top')return text('Low contact · Ease off or slice','risk')
   if(q.by<.69&&c.type==='flat')return text('Low ball · Lift or slice','risk')
   if(q.dist/Math.max(.21,q.t-q.react)>3.82&&c.power>.72)return text('On the run · Ease off','risk')
   if(c.depth>.82&&Math.abs(c.x)>.78)return text('Corner · Small margin','risk')
  }
  if(drawing&&who.charge.held)return text(who.plan?.high?'Swing through':who.plan?.volley?'Keep it short':c.gesture?.swing?'Release on green':'Swing either way · Release on green')
  return text(name+(who.charge.held?' · '+(a.lastInput==='touch'?'Drag':'← →')+' to aim':' locked in'))
 }
 draw(dt){
  const a=this.a,m=this.m
  if(m.retry){
   const p=m.practice
   put($('practice'),m.retry.zone?`<b>${p.aimHits||0}/${p.attempts}</b> targets <small>Points won &nbsp; ${p.targets}</small>`:`<b>${p.targets}/${p.attempts}</b> won`)
  }else if(m.drill){
   const p=m.practice
   put($('practice'),m.exam?`<b>${Math.min(m.exam.length,p.attempts+(m.phase==='break'?0:1))}/${m.exam.length}</b> points <small>Won &nbsp; ${p.won||0}</small>`:m.lesson?`<b>${p.targets}/${p.attempts}</b> targets <small>Points won &nbsp; ${p.won||0}</small>`:m.drill==='rally'?`<b>${m.rally}</b> ${m.rally===1?'shot':'shots'} <small>Best &nbsp; ${Math.max(m.rally,m.best)}</small>`:`<b>${p.targets}/${p.attempts}</b> hits <small>Streak &nbsp; ${p.streak}</small>`)
  }
  const watch=m.teamSingles&&m.opts.connected&&m.opts.localPlayer!==m.me.d.i
  const burst=cut(m)
  $('hudBase').classList.toggle('impact',!!burst)
  for(const p of m.actors){
   paintBank(m,a,p,watch)
   if(p.stars>=fullCharge-1&&hasSpecials(m))preloadImpact(p.d.i)
   const n=p.slot
   if(!m.drill&&!m.retry)$('gauge'+n).style.setProperty('--power',(100*p.stamina).toFixed(1)+'%')
   if(p.human<0)continue
   put($('head'+n),p.stars===fullCharge&&hasSpecials(m)?specials[p.d.i].name:m.teamSingles?p.d.short:(a.dual?'P'+(p.human+1)+' · ':'')+'Stamina')
   put($('pct'+n),Math.round(100*p.stamina)+'%')
   $('stamina'+n).style.transform='scaleX('+p.stamina.toFixed(2)+')'
   $('stamina'+n).classList.toggle('tired',p.stamina<.32)
   const inAir=m.active===p&&p.plan?.volley&&m.phase==='live'
   put($('sprint'+n),p.armed&&hasSpecials(m)?specials[p.d.i].cue:inAir?p.plan.high?'Overhead':p.plan.drive?'Drive volley':p.plan.intercept?'Stepping in':'Volley':!m.opts.auto?'Manual feet':(p.wantNet??p.net)?'Cover net':'Recover deep')
  }
  const isBreak=m.phase==='break'&&!m.drill&&a.pref.motion&&!a.view.first
  $('announcement').classList.toggle('pending',isBreak&&!a.view.celebrate)
  $('announcement').classList.toggle('celebrate',!!a.view.celebrate)
  $('hudBase').classList.toggle('point-view',!!a.view.celebrate)
  if($('changeCamera'))put($('changeCamera'),['Follow','Wide','Low','First person'][a.pref.cam])
  const cover=m.me.wantNet??m.me.net
  const route=$('airRoute')
  if(route){
   route.disabled=['break','done','fault'].includes(m.phase)
   route.title=cover?'Move back (Shift)':'Step in for a volley (Shift)'
   route.classList.toggle('toward',!!cover)
   put(route,icon('dash')+'<span>'+(cover?'Back':'Net')+'</span>')
  }
  const approach=$('touch').querySelector('[data-pad="position"]')
  put(approach.lastElementChild,cover?'Back':'Net')
  approach.classList.toggle('toward',!!cover)
  approach.setAttribute('aria-label',cover?'Recover deep':'Approach the net')
  approach.hidden=!m.opts.auto||m.groundOnly
  $('touch').classList.toggle('see-right',a.view.overPad==='right')
  $('touch').classList.toggle('see-left',a.view.overPad==='left')
  $('touch').classList.toggle('serving',m.serving===m.me&&(m.phase==='toss'||m.phase==='serve'))
  const waiting=m.teamSingles&&m.opts.connected&&m.opts.localPlayer!==m.me.d.i
  $('touch').classList.toggle('blocked',waiting||['break','done','fault'].includes(m.phase))
  $('hudBase').classList.toggle('bench-view',!!waiting)
  put($('rally'),m.rally>1?'Rally <b>'+m.rally+'</b>':'')
  this.textTime-=dt
  if(this.textTime<=0)$('feedback').classList.remove('visible')
  put($('prompt'),this.prompt())
 }
}


function replayPanel(){
 return `<div id="replay" hidden>
 <div class="replay-tag"><i></i>Replay</div>
 <div class="replay-shot" id="replayShot"></div>
 ${mini('replayFeet','Footwork','','replay-feet')}
 ${mini('skipReplay','Return','double','replay-return')}
 <div class="replay-study" hidden>
  <small>Drag to turn</small>
  ${mini('traceReplay','Path','trace','path-button')}
  ${round('centerReplay','replay','Reset viewing angle')}
 </div>
 <div class="replay-bar">
  ${round('runReplay','pause','Pause replay (Space)','replay-play')}
  <div class="replay-scrub">
   <div class="replay-line"><span></span><div id="hitMarks"></div></div>
   <input type="range" min="0" value="0" step="1" aria-label="Replay frame" id="filmFrame">
  </div>
  <div class="replay-jumps">
   ${round('jogReplay-back','prev','Previous frame (Left)')}
   ${mini('contactReplay','Contact','ball')}
   ${round('jogReplay-next','next','Next frame (Right)')}
  </div>
  ${btn('replayRate','Auto','mini replay-rate','title="Change speed"')}
  ${mini('replayCamera','Director','court','replay-camera')}
 </div>
 </div>`
}
export function prepareReplay(f){
 const input=$('filmFrame')
 const panel=$('replay')
 let drag=null
 const orbit=e=>(f.mode===2||f.feet)&&!!f.focus&&!e.target.closest('button,.replay-bar,.replay-study')
 panel.onpointerdown=e=>{
  if(!orbit(e)||e.button!==0)return
  e.preventDefault()
  f.paused=true;f.manual=true
  panel.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:f.orbit,tilt:f.tilt}
  panel.classList.add('turning');paintReplay(f)
 }
 panel.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  f.orbit=drag.yaw+(e.clientX-drag.x)*Math.PI*2/Math.max(420,panel.clientWidth)
  f.tilt=Math.max(-.28,Math.min(.871,drag.tilt+(e.clientY-drag.y)*1.24/panel.clientHeight))
 }
 panel.onlostpointercapture=()=>{drag=null;panel.classList.remove('turning')}
 panel.onwheel=e=>{
  if(!orbit(e)||e.ctrlKey)return
  e.preventDefault()
  f.paused=true;f.manual=true
  f.zoom=Math.max(.78,Math.min(1.64,f.zoom-e.deltaY*.00165))
  paintReplay(f)
 }
 input.max=f.clip.length-1
 $('hitMarks').innerHTML=f.marks.map((m,i)=>`<button type="button" aria-label="Shot ${m.rally}, ${m.p.d.short} ${m.stroke}" title="${m.p.d.short} · ${m.stroke}" data-do="markReplay-${i}" style="left:${m.time/f.duration*100}%"></button>`).join('')
 paintReplay(f)
}
export function paintReplay(f){
 const panel=$('replay'),play=panel.querySelector('.replay-play'),p=f.focus?.p
 const input=$('filmFrame')
 input.value=f.index
 const percent=f.index*100/(f.clip.length-1)
 panel.style.setProperty('--progress',percent+'%')
 const at=Math.round(f.delta*1000),contact=at===0
 const turn=(f.mode===2||f.feet)&&!!p
 const feet=panel.querySelector('.replay-feet')
 feet.hidden=!f.focus||f.focus.receiver==null
 feet.setAttribute('aria-pressed',String(f.feet))
 feet.title=f.feet?'Return to the hitter (B)':'Watch the receiver’s footwork (B)'
 panel.classList.toggle('orbit',turn)
 panel.querySelector('.replay-study').hidden=!(turn&&f.paused)
 const trace=panel.querySelector('.path-button')
 trace.hidden=f.feet
 if(trace.getAttribute('aria-pressed')!==String(f.trace))trace.setAttribute('aria-pressed',String(f.trace))
 if(f.feet){
  const dir=f.footPlayer
  const offset=Math.round((f.index-f.footReference.index)*1000*STEP)
  const time=offset===0?'Strike':(offset>0?'+':'')+offset+' ms'
  put($('replayShot'),`<b>${dir.d.short}</b> ${f.footCue} <span>${time}</span>`)
  $('replayShot').classList.toggle('exact',offset===0)
  panel.querySelector('[data-do="contactReplay"]').title='Follow the receiver at '+p.d.short+'’s contact'
 }else if(p){
  const w=p.swing,stroke=w.volley&&['forehand','backhand'].includes(w.stroke)?(w.wing>0?'FH':'BH')+' drive volley':w.stroke==='slice'&&w.wing<0?'BH slice':w.stroke
  const name=`<b>${p.d.short}</b> ${stroke}`
  const info=f.paused||f.close?contact?'Contact':(at>0?'+':'')+at+' ms':w.pace+' mph'
  put($('replayShot'),name+` <span>${info}</span>`)
  $('replayShot').classList.toggle('exact',contact)
  panel.querySelector('[data-do="contactReplay"]').title='Jump to '+p.d.short+' at contact'
 }
 if(play.dataset.last!==String(f.paused)){
  play.innerHTML=icon(f.paused?'play':'pause')
  play.dataset.last=String(f.paused)
  play.setAttribute('aria-label',play.title=(f.paused?'Play':'Pause')+' replay (Space)')
 }
 put(panel.querySelector('.replay-rate'),f.rate?f.rate+'×':'Auto')
 put(panel.querySelector('.replay-camera span'),['Director','Court','Stroke','Feet'][f.mode])
}
