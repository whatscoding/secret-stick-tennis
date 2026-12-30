import {finalScene,sideNames} from './finale.js'
import {matchTypes,typeFor,scoreInfo as formatInfo,scoringChoices} from './modes.js'
import {roster,lineup,venues,formats,modes,attrs,tour} from './roster.js'
import {friendsPanel} from './friends.js'
import {cpuLabels,cpuNotes} from './rally.js'
import {specials} from './finishers.js'
import {aimPad} from './aim-pad.js'
import {swingPad} from './swing-pad.js'
import {coachPanel} from './coach-ui.js'
import {lessons,singles,doubles,readSet} from './lessons.js'
import {challengeLength,courses,readLength,liveReads} from './courtbook.js'
import {mapPanel} from './shotmap.js'
import {targetPanel} from './target-ui.js'
import {reviewPanel} from './review-ui.js'
import {radar} from './radar.js'
import {moments} from './moments.js'
import {icon} from './icons.js'
import {ranchBadge} from './market-brand.js'
import {gripLegend,gripNotes} from './grip-view.js'
import {equipment} from './gear.js'
import {cues,sliceCues,sources,motionKey,motionRefs} from './movement.js'
export const clampLabel=(value,min,max)=>Math.max(min,Math.min(value,max))
const full=()=>document.fullscreenElement||document.webkitFullscreenElement
const hasFull=()=>document.fullscreenEnabled||document.webkitFullscreenEnabled
const marketThumb=ranchBadge()
export const keys=labels=>labels.split(' ').map(x=>`<kbd>${x}</kbd>`).join('')
export const btn=(cmd,label,cls='',attr='')=>`<button type="button" class="${cls}" data-do="${cmd}" ${attr}>${label}</button>`
export const round=(cmd,sym,title,cls='')=>btn(cmd,icon(sym),'round '+cls,`title="${title}" aria-label="${title}"`)
export const big=(cmd,label,sym='arrow',first=false,cls='')=>btn(cmd,`<span>${label}</span>${icon(sym)}`,'big '+cls,first?'data-first':'')
export const mini=(cmd,label,sym,cls='')=>btn(cmd,`${sym?icon(sym):''}<span>${label}</span>`,'mini '+cls)
const heading=(title,back='back')=>`<div class="heading">${round(back,'back','Go back')}<h1>${title}</h1></div>`
export function toolbar(a,inPlay=false,extra=''){
 const off=a.pref.mute
 return `<div class="toolbar">${extra}${round('mute',off?'mute':'sound',off?'Unmute (M)':'Mute (M)','soundBtn')}${inPlay?round('pause','pause','Pause (Esc)','is-pause'):round('settings','settings','Settings')+(hasFull()?round('full',full()?'shrink':'full',full()?'Exit full screen':'Full screen','fullBtn'):'')}</div>`
}
// CSS references shared asset URLs by name so rendering a grid won't duplicate bytes.
export function portrait(i,extra=''){
 return `<span class="portrait ${extra}" style="background-image:var(--${roster[i].custom}Art);background-size:200% 133.3333%;background-position:0 0" aria-hidden="true"></span>`
}
export function hero(i,extra=''){
 const p=roster[i]
 return `<span class="hero poster ${extra}" style="--power:${p.ink};--figure:var(--${p.custom}Hero);--face:var(--${p.custom}Art)" aria-hidden="true"><i class="speedline"></i><i class="figure"></i></span>`
}
const tag=(s,cls='')=>`<b class="tag ${cls}">${s}</b>`
const bar=(s)=>`<span class="bar"><i style="--amount:${s}%"></i></span>`
const dots=(count=22)=>'<div class="dust" aria-hidden="true">'+Array.from({length:count},(_,i)=>`<i style="--x:${(i*319+61)%101}%;--y:${(i*269+71)%98}%;--t:${2.4+i%8*.45}s;--d:-${i*.873}s;--r:${.6+i%3}"></i>`).join('')+'</div>'
export function title(a){
 const nav=[
  ['quick','rack','Play CPU'],
  ['friends','link',a.friends?.online?'Play online':'Play friends'],
  ['training','train','Training'],
  ['cup','cup','Bay Area Cup'],
  ['how','book','How to play']
 ]
 return `<section class="home">
  <div class="cover"></div>${dots(31)}
  <div class="home-stack">
   <div class="brand"><img alt="Secret Stick Tennis" src="${GAME_ASSETS.logo}" draggable="false"></div>
   <nav aria-label="Play modes" class="title-menu">${nav.map(([cmd,sym,label],i)=>btn(cmd,`<span class="lead">${icon(sym)}</span><span class="navtext">${label}</span>${cmd==='cup'&&a.save.cup?'<em>R'+(a.save.cup.round+1)+'</em>':''}${icon('double')}`,'navopt'+(i?'':' main'),(i?'':'data-first')+` style="--index:${i}"`)).join('')}</nav>
  </div>
  ${toolbar(a,false,(a.pairing?.online?mini('pair',a.pairing.connected?'Phone paired':'Pair phone','phone','pairBtn'+(a.pairing.connected?' paired':'')):''))}
  <div class="home-bottom"><div class="extras">${btn('lab',icon('play')+'<span>Stroke lab</span>','recordBtn labBtn')}${btn('records',icon('stat')+'<span><span class="fullRecord">Match </span>records</span>','recordBtn')}</div><span class="keyguide">${keys('↑ ↓')} Select ${keys('Enter')} Confirm</span></div>
 </section>`
}
export const dualMode=m=>m==='versus'||m==='coop'
export const teamMode=m=>m==='duo'||m==='coop'
export const slotName=(mode,id)=>id===0?'P1':(id===1&&mode==='versus'||id===2&&mode==='coop')?'P2':id===2?'Ally':mode==='duo'||mode==='coop'?(id===1?'CPU 1':'CPU 2'):'CPU'
export const orderFor=(a)=>a.flow==='cup'||a.flow==='training'?[0]:teamMode(a.cfg.mode)||a.cfg.format==='team'?[0,2,1,3]:[0,1]
const pickSlot=(a,n)=>a.cfg.format==='team'&&a.flow==='quick'?['A1','B1','A2','B2'][n]:slotName(a.cfg.mode,n)
const getSide=slot=>['you','rival','ally','other'][slot]
// Fit the actual glyphs once the game font has loaded. A character count
// underestimates wide names and leaves shorter names unnecessarily small.
const titleWidths=new Map()
function nameWidth(name){
 if(!titleWidths.has(name)){
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.font='italic 800 100px Game,Impact,sans-serif'
  titleWidths.set(name,ctx.measureText(name.toUpperCase()).width/100)
 }
 return titleWidths.get(name)
}
const statsToggle=details=>mini('statView',details?'Stats web':'Details',details?'web':'stat','stats-toggle')
export function featured(i,details=false){
 const p=roster[i]
 return `<div class="bannerart" style="--power:${p.ink}">
  <div class="showpiece">${hero(i)}</div><div class="shards"></div>
  <div class="featureInfo">
  ${radar(p,details)}${statsToggle(details)}
  <div class="hero-label">
   <div class="specs">${tag(p.role)}<span>${p.hand===1?'Right':'Left'}-handed</span></div>
   <h2 class="player-name" style="--s:${Math.min(1,4.13/nameWidth(p.name))};--mobile:${Math.min(1,6.01/nameWidth(p.name))}">${p.name}</h2>
   <div class="racket">${icon('rack')}<span>${p.frame}</span></div>
   <div class="superLabel">${icon('trace')}<div><small>Court pattern</small><h3>${p.pattern}</h3></div></div>
   ${mini('profile','Player profile','stat','byline')}
  </div></div>
 </div>`
}
const segments=(cmd,options,sel,cls='')=>`<div class="segments ${cls}">${Object.entries(options).map(([k,v])=>btn(cmd+'-'+k,v,k===String(sel)?'sel':'','aria-pressed="'+(k===String(sel))+'"')).join('')}</div>`
export function slots(a){
 const order=orderFor(a),mode=a.cfg.mode,party=order.length===4
 return `<div class="slots ${party?'four':''}">
 ${order.map((slot,j)=>{
  const i=a.cfg.players[slot]
  return (j===order.length/2?'<b class="vs">VS</b>':'')+
   btn('slot-'+slot,`${portrait(i)}<span><small>${pickSlot(a,slot)}</small><b>${roster[i].short}</b></span>${icon('next')}`,'slot '+getSide(slot)+(a.slot===slot?' selected':''),'aria-label="Choose '+pickSlot(a,slot)+' · '+roster[i].name+'" aria-pressed="'+(a.slot===slot)+'"')
 }).join('')}
 </div>`
}
export function grid(a){
 const order=orderFor(a)
 const context=order.length===1?'Choose player':a.cfg.format==='team'?'Choose '+pickSlot(a,a.slot)+' · First to 21':`Choose ${['your player',a.cfg.mode==='versus'?'Player 2':'your opponent','your partner','opponent 2'][a.slot]}`
 return `<div class="roster-heading"><h3>${context}</h3>${round('random','dice','Random player','pick-random')}${statsToggle(a.details)}${mini('profile','Profile','stat','smallprofile')}</div>
 <div class="grid ${getSide(a.slot)}">${lineup.map(i=>{
  const p=roster[i]
  const slot=order.find(s=>i===a.cfg.players[s]),current=slot===a.slot
  const badge=slot===undefined?'':`<i class="label ${getSide(slot)}">${pickSlot(a,slot)}</i>`
  return btn('choose-'+i,`<span class="tileinner">${portrait(i)}<b>${p.short}</b></span>${badge}`,'tile'+(current?' chosen':''),`data-player="${i}" aria-label="${p.name}" aria-pressed="${current}"`)
 }).join('')}</div>`
}
export const drills={rally:'Free rally',target:'Targets',serve:'Serve lab',tactics:'Court IQ'}
export const drillTips={
  tactics:'Learn with targets or try a challenge without hints.',
  rally:'Try different spins, approach the net or play a point out from the baseline.',
  target:'Aim returns at the gold ring. Change direction and depth to build a streak.',
  serve:'Aim at the gold ring. Tap again in the lime arc for extra pace.'
}
function trainingChoice(a){
 const {drill}=a.cfg,course=a.course||'singles',duo=course==='doubles'
 const tabs=segments('drill',drills,drill)
 if(drill!=='tactics')return tabs+`<p class="drillTip">${drillTips[drill]}</p>`
 return tabs+`<div class="iq-course">
  ${segments('course',{singles:'Singles',doubles:'Doubles'},course,'course-tabs')}
  <p class="drillTip"><b>${duo?doubles.length:singles.length} guided drills</b> with targets<br>Challenge without hints</p>
 </div>`
}
const drillActions={rally:'Start free rally',target:'Start target practice',serve:'Start serving'}
function startControl(a){
 if(a.flow==='cup')return big('start','Enter cup','double',true,'start-btn')
 if(a.flow!=='training')return big('start','Start match','double',true,'start-btn')
 if(a.cfg.drill!=='tactics')return big('start',drillActions[a.cfg.drill],'double',true,'start-btn')
 return `<div class="session-choice">
  ${big('start','Pick a drill','double',true,'start-btn')}
  ${btn('mix',icon('play')+'<span>'+challengeLength+'-point challenge</span>','start-btn take-challenge')}
 </div>`
}
function pickFoot(a){
 const isCup=a.flow==='cup',practice=a.flow==='training'
 const cfg=a.cfg,v=venues[cfg.stage]
 const controls=cfg.mode==='versus'?'Local':cpuLabels[cfg.cpu]
 return `<div class="pick-actions">
 <div class="configure ${isCup||practice?'':'three-choices'}">${isCup?`<div class="cup-brief">${icon('cup')}<strong>4 rounds</strong><small>First to 5</small></div>`:
 btn('arena',`${v.art==='ranch'?marketThumb:`<span class="thumbCourt" style="background-image:var(--${v.art})"></span>`}<span><small>Change court</small><b>${v.short}</b></span>${icon('next')}`,'config courtbtn')}
 ${isCup||practice?'':btn('scoring',`<span>${cfg.format==='team'?'<small>Teams</small><b>'+(2+cfg.reserves.length/2)+' per side</b>':'<small>Scoring</small><b>'+shortFormat[cfg.format]+'</b>'}</span>${icon('next')}`,'config formatBtn')}
 ${btn('options',`${icon('tune')}<span><small>${practice?'Camera & controls':isCup?(a.dual?'Wide':a.pref.cam===3?'First person':'Match')+' · Options':'Options'}</small><b>${isCup||practice?(cfg.auto?'Auto footwork':'Manual feet'):controls}</b></span>${icon('next')}`,'config optionsBtn')}</div>
 ${startControl(a)}
 </div>`
}
export function picker(a){
 const cup=a.flow==='cup',practice=a.flow==='training'
 return `<section class="picker backdrop">
 <div class="featured">${featured(a.featured,a.details)}</div>
 <div class="topbar">${heading(cup?'Bay Area Cup':practice?'Training':'Play CPU')}${toolbar(a)}</div>
 <div class="pickbody ${cup?'cupsetup':practice?'practice':''}">
  <div class="picktop">${cup?`<div class="pickcopy"><span class="kicker">Singles tour</span><h2>One player. Four courts.</h2><p>Choose your player and take the Bay Area Cup home to Santa Clara. You can resume between rounds.</p></div>`:practice?trainingChoice(a):segments('mode',matchTypes,typeFor(a.cfg),'matchTypes')+slots(a)}</div>
  <div class="pickgrid">${grid(a)}</div>
  ${pickFoot(a)}
 </div>
 </section>`
}
export function cupStage(a){
 const c=a.save.cup,index=c.round,round=tour[index],v=venues[round.court],me=roster[c.me],foe=roster[c.rivals[index]]
 return `<section class="cupPage" style="--scene:var(--${v.art})">
  <div class="topbar">${heading('Bay Area Cup')}${toolbar(a)}</div>
  <div class="cup-wrap">
   <div class="mapline">${tour.map((q,i)=>`<div class="stop ${index===i?'now':index>i?'done':''}"><span>${i<index?icon('check'):'0'+(i+1)}</span><b>${venues[q.court].short}</b></div>`).join('')}</div>
   <div class="matchup"><div class="cup-hero">${hero(foe.i)}</div>
    <div class="cup-note">
    <div class="kicker">${icon('cup')} ${index===3?'Final':'Round '+(index+1)} &nbsp; / &nbsp; Singles</div>
    <h1>${round.name}</h1>
    <div class="subline">${icon('pin')} ${v.name} · ${v.area}</div>
    <p>${round.intro}</p>
    <h3>${me.short} <em>vs</em> ${foe.name}</h3>
    <div class="cup-buttons">${big('playCup','Play round','arrow',true)}${mini('newCup','Restart cup','history')}</div>
    </div>
   </div>
  </div>
 </section>`
}


// Popups share a focus boundary with a fixed header and a scrollable body.
function box(title,children,style='',back='close',actions=''){
 return `<section class="box ${style}" role="dialog" aria-modal="true" aria-label="${title.replace(/<[^>]+>/g,'')}"><div class="box-head"><h2>${title}</h2>${actions}${back?round(back,'close','Close'):''}</div><div class="box-body">${children}</div></section>`
}
function momentsTab(a,p,clips,link){
 const {pair,clip,cue}=moments[p.i],counts=a.save.moments
 const example=clips.find(x=>x.key===clip)
 const total=counts.filter(Boolean).length
 return `<div class="album">
  <div class="album-count"><span>Club moments</span><strong>${total} / ${roster.length*2} seen</strong></div>
  <p>${cue}</p>
  ${pair.map(c=>`<article class="moment-spec">
   <div><small>Highlight</small><small>${counts[c.key]?icon('check')+' Seen × '+counts[c.key]:'Unseen'}</small></div>
   <h3>${c.title}</h3>
   <p>${c.goal}</p></article>`).join('')}
   ${example?link({...example,label:'Watch the '+example.label.toLowerCase()}):''}
   <p class="footnote">Earn these highlights through play. Each film link shows a related stroke.</p>
  </div>`
}
function profile(a){
 const i=a.featured,p=roster[i],k=p.k
 const shots=Object.entries(p.a)
 const links=motionRefs(i)
 const link=({label,stamp,href,measured})=>
  `<a class="scout" href="${href.replace('&','&amp;')}" rel="noopener noreferrer" target="_blank">${icon('play')} ${label}${measured?'':' · Timing only'} <time>${stamp}</time> ${icon('link')}</a>`
 const more=a.biopage
 return box('Player profile',`<div class="bios">
   <div class="profile-art">${hero(i)}<div>${round('prevPlayer','prev','Previous player')}<b>${String(lineup.indexOf(i)+1).padStart(2,'0')} / ${roster.length}</b>${round('nextPlayer','next','Next player')}</div></div>
   <div class="bio">
    <div class="eyeline">${tag(p.role)} <span>${p.hand===1?'Right':'Left'} hand · ${k.bh_type==='1HBH'?'One':'Two'}-hand backhand</span></div>
    <h2>${p.name}</h2>
    <button class="racket lab-link" data-do="lab-racket">${icon('rack')} ${p.frame} ${icon('next')}</button>
    ${segments('bio',['Play style','Attributes','Film room','Moments'],more)}
    ${more===3?'':mini('lab','View strokes in 3D','play','lab-cta')}
    ${!more?`${a.page==='picker'&&!a.match&&!a.friends?.room?`<button type="button" class="show-reel" data-do="showcase" aria-label="Preview ${specials[i].name}"><span>${icon('play')}</span><div><small>Signature · ${specials[i].shotName}</small><b>${specials[i].name}</b></div>${icon('next')}</button>`:''}<p>${p.tip}</p><div class="skill" style="--power:${p.ink}"><h3>${icon('trace')} ${p.pattern}</h3><p>${p.positives[0]}</p></div>
     <div class="bio-nums"><div><small>${k.srv_stance.replace('_',' ')}</small><b>${p.landing}</b></div><div><small>First serve</small><b>${k.s1_mph} mph</b></div><div><small>Second</small><b>${k.s2_mph} mph</b></div></div>
     <p class="footnote">Pace estimates from the scouting profile. ${equipment[i].fit?'Racket variant estimated.':''}</p>`:
     more===1?`<div class="ratings">${shots.map(([,n],j)=>`<div><span>${attrs[j]}</span><b>${n}</b>${bar(n)}</div>`).join('')}</div><p class="footnote">The 14 scouting attributes use a 0–100 scale. Select a different player to compare.</p>`:
     more===3?momentsTab(a,p,links,link):
     `<div class="refnote">${GAME_ASSETS[p.id]?`<img src="${GAME_ASSETS[p.id]}" alt="${p.name} reference">`:portrait(i)}<p>${p.footwork.ready_position_geometry}</p></div>
     <p class="footnote">${!links.length?'Stroke motions estimated from the player profile. Match attribution is under review.':p.coverage.length?'Modeled from profile · '+p.coverage.map(x=>x.replaceAll('_',' ')).join(', '):'Match film · select a stroke to watch'}</p>
     <div class="films">${links.map(link).join('')}</div>${links.length?'<p class="footnote">Jimmy’s channel &nbsp; · &nbsp; @tennisplayer747 &nbsp; · &nbsp; Internet required for video</p>':''}`}
   </div>
  </div>`,'wide biobox')
}
function courts(a){
 return box('Choose a court',`<div class="venues">${venues.map((v,i)=>btn('court-'+i,`<span class="vista" style="background-image:var(--${v.art})"></span><span class="place"><small>${v.time}</small><b>${v.name}</b><em>${icon('pin')} ${v.area}</em></span>${a.cfg.stage===i?icon('check'):''}`,'venue'+(v.indoor?' market-card':'')+(i===a.cfg.stage?' sel':''),i===a.cfg.stage?'data-first aria-pressed="true"':'')).join('')}</div>`,'wide venuesbox')
}
const field=(label,control,note='')=>`<div class="field"><div class="fieldname">${label}${note?`<small>${note}</small>`:''}</div>${control}</div>`
const toggle=(cmd,on)=>btn(cmd,'<span></span><b>'+(on?'On':'Off')+'</b>','toggle'+(on?' on':''),'aria-pressed="'+!!on+'"')
const slider=(key,v,name)=>`<div class="volume"><input type="range" min="0" max="10" step="1" aria-label="${name}" value="${v}" data-value="${key}"><b>${v}</b></div>`
const cameraField=a=>field('Camera',segments('cam',['Follow','Wide','Low','First person'],a.dual?1:a.pref.cam),a.dual?'Two local players share a wide view.':a.flow==='training'?'Every drill works in all four views.':a.touchOn?'Change your view from the pause menu.':'C cycles the view during a point.')
const mouseField=a=>field('Mouse swing',toggle('mouse-'+(a.pref.mouse===2?0:2),a.pref.mouse!==2),'Swipe either way. Brush up for topspin or cut down for slice. '+btn('learnSwing','Try the swing pad','try-swing'))
function assistance(cfg,showCPU){
 const bots=showCPU?field('CPU difficulty',segments('cpu',cpuLabels,cfg.cpu),cpuNotes[cfg.cpu]):''
 return bots+field('Contact assist',toggle('opt-guided',cfg.guided),'A longer green zone and more control on steady shots. Tap to block or swing to shape the ball.')
}
function pairingMenu(a){
 const p=a.pairing
 const snap=(title,hint,inside,actions)=>
  box('Phone racket <small>Beta</small>','<div class="pair-slot"><h3>'+title+'</h3><p>'+hint+'</p>'+inside+'<div class="pair-controls">'+actions+'</div></div>','pair-sheet')
 switch(p.state){
  case 'scan':return snap('Scan to pair','Open this code with your phone camera. Keep this window open.','<div class="pair-qr">'+p.svg+'</div><p>One phone · Expires in 2½ minutes</p>',mini('copyPad','Copy pairing link','copy'))
  case 'check':return snap('Check both screens','Allow control only if the same four digits appear on your phone.','<strong class="pair-pin">'+p.code+'</strong>',mini('padNo','Decline','close').replace('data-do','data-code="'+p.code+'" data-do')+mini('padYes','Pair phone','check','pair-ok').replace('data-do','data-code="'+p.code+'" data-do'))
  case 'paired':return snap('Phone paired','Choose a match or training here. Use the pad on your phone to swing.','<div class="pair-badge">'+icon('phone')+icon('check')+'</div><p>Auto footwork is on for CPU play. Choose Auto in an online room.</p>',mini('dropPad','Disconnect','exit')+mini('close','Done','check','pair-ok'))
  case 'lost':return snap('Pairing closed','Check the connection and make a fresh link.','',''+mini('newPad','New code','phone'))
  default:return snap('Starting a link…','Keep this screen open.','','')
 }
}
function settings(a){
 const p=a.pref
 return box('Settings',`<div class="form">
 ${a.playing&&!a.match.opts.connected?assistance(a.match.opts,a.match.mode!=='versus'&&!a.match.feeding):''}
 ${a.pairing?.online?field('Phone racket',mini('pair',a.pairing.connected?'Paired':'Pair phone','phone'),'Beta · Use a second device for swipes or motion.'):''}
 ${field('Sound',toggle('mute',!p.mute))}
 ${field('Music',slider('music',p.music,'Music volume'))}
 ${venues[a.match?.opts.stage??a.cfg.stage]?.indoor?field('Store announcements',toggle('pref-announcements',p.announcements),'Mandarin pages play through the store speakers with the music.'):''}
 ${field('Effects',slider('sfx',p.sfx,'Effects volume'))}
 ${cameraField(a)}
 ${mouseField(a)}
 ${field('Swipe aim',segments('aimMode',['Trail','Ball','Screen'],p.aimMode),['Point the tip of your swing where you want to hit. Longer swipes go deeper.','Start on the ball to hit back or beside it to change direction. Start higher for depth.','Start on the side you want to hit to. Higher goes deeper.'][p.aimMode])}
 ${field('Graphics',segments('detail',['Fast','Balanced','Ultra'],p.detail))}
 ${field('Club moments',toggle('pref-moments',p.moments),'Player highlights after a point')}
 ${field('Court guides',toggle('pref-hints',p.hints),'Landing marks, timing bar and aim map')}
 ${field('Motion effects',toggle('pref-motion',p.motion),'Camera movement and transitions')}
 ${field('Touch controls',segments('touch',['Auto','Buttons','Off'],p.touch),'Auto uses swipe gestures on touchscreens.')}
 ${hasFull()?field('Full screen',toggle('full',!!full())):''}
 </div>${big('close','Done','check',true)}`,'settings')
}
const shortFormat={quick:'First to 5',breaker:'Tiebreak',eleven:'11s',game:'Game',short:'2 games',set:'Full set'}
function scoring(a){
 const cfg=a.cfg,team=cfg.format==='team'
 const row=Object.entries(scoringChoices).map(([id,text])=>btn('format-'+id,`<span><b>${text}</b><small>${formatInfo[id]}</small></span>${icon(cfg.format===id?'check':'next')}`,cfg.format===id?'active':'','aria-pressed="'+(cfg.format===id)+'"')).join('')
 const extra=cfg.reserves||[]
 return box(team?'Team Singles':'Scoring',`${team?'<p class="rotation-rule">'+formatInfo.team+'</p>':'<div class="score-choice">'+row+'</div>'}
 ${team?`<div class="rotation-form"><div><strong>Players per team</strong>${segments('size',{2:'2',3:'3',4:'4',5:'5',6:'6'},2+extra.length/2)}</div>
 <p>You control whoever is up for Team A. Choose the first two on each side on the player screen. Serve order follows a tiebreak.</p>
 ${extra.length?`<div class="bench-seats">${extra.map((id,i)=>btn('bench-'+i,portrait(id)+'<span>'+(i%2?'B':'A')+(3+Math.floor(i/2))+' · '+roster[id].short+'</span>',i===a.bench?'on':'')).join('')}</div>
 <p>Select a reserve above and tap a player below to swap.</p>
 <div class="bench-list">${lineup.filter(id=>!cfg.players.includes(id)).map(id=>btn('reserve-'+id,portrait(id)+'<span>'+roster[id].short+'</span>',id===extra[a.bench]?'on':'')).join('')}</div>`:''}
 </div>`:''}${big('close','Done','check',true)}`,'scoring-box')
}
function options(a){
 const cfg=a.cfg,cup=a.flow==='cup',practice=a.flow==='training'
 const format=cfg.format,tactical=practice&&cfg.drill==='tactics'
 return box(practice?'Training options':cup?'Cup options':'Match options',`<div class="form">
 ${practice?cameraField(a):''}
 ${assistance(cfg,practice?tactical:cup||cfg.mode!=='versus')}
 ${practice?'':field('Signature shots',toggle('opt-signatures',cfg.signatures),'Five perfect hits charge a winner. Tap Arm or press Q to arm it for a matching ball.')}
 ${practice?'':cameraField(a)}
 ${practice&&a.touchOn?field('Touch controls',segments('touch',['Auto','Buttons','Off'],a.pref.touch),'Auto uses swipe gestures on touchscreens.'):mouseField(a)}
 ${practice||cup?'':`<div class="format"><div class="fieldname">Scoring</div>${format==='team'?'<b>Team Singles</b>':segments('format',scoringChoices,format)}<p>${formatInfo[format]}</p></div>`}
 ${field('Auto footwork',toggle('opt-auto',cfg.auto),'Your player moves to the ball. Steer to adjust your position.')}
 ${field('Portrait outfit',toggle('opt-alt',cfg.alt),'Match the colors on the player card. Switch off for the alternate outfit.')}
 ${cup?'<p>Each round is a singles match to five points.</p>':''}
 </div>${big('close','Done','check',true)}`,'options')
}
const row=(label,controls,tip)=>`<div class="lesson"><h3>${label}</h3><div class="combos">${controls}</div><p>${tip}</p></div>`
function how(a){
 const pg=a.howPage??0
 const keyset=(label,p1,p2,pad)=>`<div class="bindings"><b>${label}</b><div>${keys(p1)}</div><div>${keys(p2)}</div><div>${pad}</div></div>`
 const tap=a.lastInput==='touch',swipe=tap&&a.swipeOn,draw=swipe||!tap&&a.pref.mouse!==2
 return box('How to play',`${segments('howPage',['First rally','Shot guide','Controls','Swing pad'],pg)}
 ${pg===0?`<div class="lessons">
 ${draw?row('Aim',['Point the trail','Start on the ball','Start in a lane'][a.pref.aimMode],[
  'Swipe anywhere. Finish left, straight or right to aim. A longer swipe goes deeper. Tap to block back to the sender.',
  'Start on the incoming ball to hit back. Start beside it to redirect. Higher goes deeper. You can also aim on the small map.',
  'Your starting spot sets the target. Higher goes deeper, lower goes shorter. You can also aim on the small map.'
 ][a.pref.aimMode]+(swipe?' Drag in the lower left to move.':'')+' <button type="button" class="try-swing" data-do="tryAim">Try aiming</button>'):row('Aim',tap?'Drag from a shot':keys('← ↑ ↓ →'),tap?'Drag from a shot button. Left and right pick a side. Drag up for depth or down to shorten the shot.':'Move with the arrow keys. Aim toward the net for depth while preparing your shot.')}
 ${draw?row('Serve',swipe?'Touch to toss':'Press to toss',a.pref.aimMode===0?'Start anywhere. Aim within the service box with the end of your swipe. Release on green.':'Press left or right to place your serve in the box. Swing across for flat, up for kick or down for slice. Release on green.'):row('Serve',tap?'Flat':keys('Space'),"Tap once to serve. Aim left or right. Start with topspin for a kick serve or slice for sidespin. Tap again in the lime arc for more pace.")}
 ${draw?row('Racket','Choose a side','Swipe either way for a forehand or backhand. To set a side early, pull left or right, then reverse. Vien’s forehand is on the left.'):''}
 ${draw?row('Rally','Draw the shape','Tap on green to block. Swipe across for flat, up for topspin or down for slice. Lift slowly to lob. Faster, longer swings add pace.'):row('Return',tap?'Hold a shot':keys('Space')+' or '+keys('F G'),"Prepare early. Auto footwork helps you reach the ball. Release in the lime zone.")}
 ${row('In the air',draw?(swipe?'Net':'Net / Shift'):tap?'Net':'Shift',draw?'Step in with Net or move forward. Punch a fast pass, cut down to slice or drive through a high floater. Let serves bounce.':'Move in behind a short ball. Tap a shot before the bounce to block the volley.')}
 </div>`:pg===1?`<div class="lessons shots">
 ${row('Flat',draw?'Sweep across':keys('Space'),'Fast and low. Aim down the line when your rival leaves a corner open.')}
 ${row('Topspin',draw?'Brush up':keys('F'),'Kick on serve. A high bounce pushes a defender off the baseline.')}
 ${row('Slice',draw?'Cut down':keys('G'),'Curve a serve wide or skid a return below the volleyer’s strike zone.')}
 ${row('Lob',draw?'Lift slowly':keys('R'),'Send a high ball over a player who rushes the net.')}
 ${row('Drop shot',draw?'Soft cut':keys('T'),draw?a.pref.aimMode===0?'Make a short, gentle downward cut. A long cut drives a deeper slice.':'Start near the bottom of the screen and cut down softly. A faster cut gives a normal slice.':'Draw a deep defender forward when you have time to soften your hands.')}
 ${row('Change position',tap?'Net / Back':keys('Shift'),'Choose Net to cut off a reachable ball or Back to give it space to bounce. A serve must bounce.')}
 <p class="hintText">Meet the ball before it bounces to volley. A high ball in reach triggers an overhead automatically.</p>
 </div>`:pg===3?(a.aimPad?aimPad(a.pref.aimMode):swingPad(true)):`<div class="keyboard">
 <div class="bindings top"><b>Action</b><div>Keys</div><div>Alternate</div><div>Gamepad</div></div>
 ${keyset('Move / aim','W A S D','← ↑ ↓ →','Left stick')}
 ${keyset('Serve / flat','Space','Enter','A')}
 ${keyset('Topspin','F','J','B')}
 ${keyset('Slice','G','K','X')}
 ${keyset('Lob','R','L','Y')}
 ${keyset('Drop','T','I','LT')}
 ${keyset('Net / back','LShift','RShift','LB')}
 <p>Use either set of keys. In Play friends, each player uses their own phone or computer. The highlighted ring marks who can return.</p>
 <p>${keys('Esc')} Pause &nbsp; ${keys('R')} Replay between points &nbsp; ${keys('M')} Sound</p>
 <p>Choose Footwork in a replay to follow the receiver in slow motion. Each diamond selects the receiver of that shot.</p>
 <p>In a replay, hit ${keys('F')} to freeze at contact or choose a diamond on the timeline. Use ${keys('← →')} to step through frames, ${keys('Space')} to play, ${keys('C')} for camera, ${keys('S')} for speed and ${keys('Esc')} to return.</p>
 <p>In the Stroke camera, drag to orbit. Press ${keys('V')} to trace the strings. Cyan leads up to contact and yellow follows it.</p>
 <p>Drag anywhere in the lower left to move. Tap a shot or drag from its button to aim. Net and Back change your recovery position. Press C in a solo match to switch cameras.</p>
 </div>`}
 ${big(pg===3?'close':'howPage-'+(pg+1),pg===3?'Got it':'Next',pg===3?'check':'arrow',true)}`,'howbox')
}
const escapeResult=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function logName(g,side){
 const picks=g.sides?.[side]
 if(!Array.isArray(picks)||!picks.length||picks.some(id=>!Number.isInteger(id)||!roster[id]))return roster[side?g.them:g.me].short
 return picks.map(id=>roster[id].short).join(' / ')
}
function records(a){
 const s=a.save,played=s.win+s.loss
 return box('Match records',`<div class="summary">
  ${[['Wins',s.win],['Losses',s.loss],['Cups',s.cups],['Best rally',s.rally],['Fastest serve',s.fast+' mph'],['Perfect hits',s.perfect]].map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join('')}
  </div>
  <h3>Recent matches</h3>
  <div class="games">${played?s.log.map(g=>`<div>${portrait(g.me)}<div><b>${logName(g,0)} vs ${logName(g,1)}</b><small>${venues[g.stage].short} · ${escapeResult(g.mode)}${g.format&&g.format!=='team'&&Object.hasOwn(formats,g.format)?' · '+formats[g.format]:''}</small></div><em class="${g.w?'won':''}">${g.w?'W':'L'}</em><strong>${escapeResult(g.score)}</strong></div>`).join(''):'<p>Finish a match to record your first result.</p>'}</div>
  <p class="footnote">${a.memory?'This browser is keeping results for this session only.':'Results are saved on this device.'} Matches are tracked from the near side.</p>
  ${big('close','Back','back',true)}`,'records')
}
export function names(m,s){
 return m.teamSingles&&m.squads[s].length>2?s?'CPU team':'Your team':sideNames(m,s)
}
const onAir=()=>`<div class="airSong"><small id="airLang"></small><strong id="airTitle" dir="auto"></strong></div>`
export function paintStation(a){
 const [title,lang,line]=a.audio.song
 const off=a.pref.radio===false||a.pref.mute||!a.pref.music
 for(const [id,txt] of [['airLang',(off?'Muted':lang)+'  /  '+(a.audio.radioIndex+1)+' of '+(a.audio.local.length||4)],['airTitle',title],['airLine',line?'“'+line+'”':'On this device only']]){
  const el=document.getElementById(id)
  if(el)el.textContent=txt
 }
}
function parkTour(a){
 const id=a.parkAngle
 if(id===3){
  const stage=venues[a.match.opts.stage],selected=a.benchFocus,crew=a.view.crew
  const strip=(tag,inside,label,on)=>btn('watch-'+tag,inside,'','aria-label="'+label+'" aria-pressed="'+on+'" title="'+label+'"')
  const friends=lineup.filter(i=>crew.seats.includes(i))
  return `<section class="parkTour benchTour" role="dialog" aria-modal="true" aria-label="Bench cam">
    <header><div><small>${stage.name} · Bench cam</small><h2>${selected<0?'Courtside':roster[selected].name}</h2></div>${round('close','close','Back to pause')}</header>
    <div class="watchRow" aria-label="Choose a view">
     ${strip('all','All','Whole group',selected<0)}
     ${friends.map(i=>strip(i,portrait(i),roster[i].name,i===selected)).join('')}
    </div></section>`
 }
 if(venues[a.match.opts.stage].indoor){
  const stops={0:'Center court',1:'Seafood',2:'Butcher',4:'Produce',5:'Bakery',6:'Checkout'}
  return `<section class="parkTour marketTour" role="dialog" aria-modal="true" aria-label="Look around 99 Ranch Market">
   <header><div><small>99 Ranch Market · Milpitas Square</small><h2>${stops[id]}</h2></div>${round('close','close','Back to pause')}</header>
   <div class="parkMenu">${segments('angle',stops,id)}</div></section>`
 }
 return `<section class="parkTour" role="dialog" aria-modal="true" aria-label="Look around Riverview">
  <header><div><small>RIVERVIEW PARK · SAN JOSÉ</small><h2>${['Riverview Parkway','Court two · Doubles','Guadalupe River Trail'][id]}</h2></div>${round('close','close','Back to pause')}</header>
  <div class="parkMenu">
  ${segments('angle',['Apartments','Neighbors','Trail'],id)}
  <div class="parkStation">${btn('radio',icon('music')+onAir(),'airLink')}${round('nextSong','frameNext','Next song')}</div></div>
 </section>`
}
function radio(a){
 return box('Court two radio',`<div class="stationCard">
 <div class="parkStation">${round('priorSong','framePrev','Previous song')}${onAir()}${round('nextSong','frameNext','Next song')}</div><p id="airLine"></p></div>
 <div class="form">${field('Bench speakers',toggle('radioSwitch',a.pref.radio),'Only at Riverview Park')}${field('Music',slider('music',a.pref.music,'Music volume'),a.pref.mute?'Sound is muted. Move the slider to unmute.':'')}</div>
 <div class="stationFiles"><h3>Bring your own music</h3><p>Choose audio files you’re allowed to play. They stay on this device and disappear from the playlist when you reload.</p>
 <input type="file" accept="audio/*,.wav,.mp3,.m4a,.flac,.aac,.ogg" multiple hidden id="localMusic">
 <div>${mini('library',a.audio.local.length?'Change files':'Choose files','music')}${a.audio.local.length?mini('parkMix','Park mix','history'):''}</div></div>`,'settings radio')
}
function pause(a){
 const m=a.match,stage=venues[m.opts.stage]
 if(m.retry)return box('Practice return',`<div class="pausehead"><div class="kicker">${icon('pin')}${stage.name}</div><h3>Same ball, new shot</h3><p>Your original match is paused. Replay this feed as many times as you like.</p></div>
 ${big('close','Resume','play',true)}
 <div class="pause-options">${mini('repeatBall','Reset feed','history')}${mini('exitPractice','Back to review','back')}${mini('how','How to play','book')}${mini('settings','Settings','settings')}</div>`,'paused')
 return box('Paused',`<div class="pausehead"><div class="kicker">${icon('pin')}${stage.name}</div><h3>${m.exam?'Court IQ':m.lesson?.name||(m.drill?drills[m.drill]:names(m,0)+' <em>vs</em> '+names(m,1))}</h3><p>${m.exam?'Read each ball and play out the point. Review the decisions after contact.':m.lesson?.command||(m.drill?drillTips[m.drill]:formats[m.opts.format]+' · '+m.display.labels.join(' – '))}</p></div>
 ${big('close','Resume','play',true)}
 <div class="pause-options">
 ${m.review?mini('review','Point review','trace')+mini('report','Court IQ','train'):''}
 ${m.lesson?mini('scenarios','Change drill','train'):''}
 ${mini('sideline','Bench cam','camera')}
 ${(stage.indoor||m.opts.stage===2)?mini('tour','Look around','landscape'):''}
 ${m.opts.stage===2?mini('radio','Court two radio','music'):''}
 ${a.view.film.last.length?mini('replay','Replay last point','replay'):''}
 ${mini('how','How to play','book')}${mini('settings','Settings','settings')}${mini('restart','Restart','history')}${mini('leave',m.drill?'End training':'Leave match','exit')}
 </div>`,'paused')
}
const confirm=(title,text,yes,label)=>box(title,`<p>${text}</p><div class="confirms">${mini('close','Cancel','back')}${big(yes,label,'check')}</div>`,'confirm')
export function panel(a){
 switch(a.popup){
  case 'friends':case 'netHold':return friendsPanel(a,{icon,portrait,btn,box,big,mini,segments})
  case 'shotmap':return mapPanel(a,{box,btn,icon,segments,mini,names})
  case 'scenarios':return situationPanel(a)
  case 'report':return coachPanel(a,{box,mini,big,btn,icon})
  case 'testTarget':return targetPanel(a,{box,mini,big})
  case 'review':return reviewPanel(a,{box,mini,big,round,btn,segments,icon})
  case 'radio':return radio(a)
  case 'tour':return parkTour(a)
  case 'pair':return pairingMenu(a)
  case 'settings':return settings(a)
  case 'scoring':return scoring(a)
  case 'options':return options(a)
  case 'profile':return profile(a)
  case 'lab':return strokeLab(a)
  case 'arena':return courts(a)
  case 'how':return how(a)
  case 'records':return records(a)
  case 'pause':return pause(a)
  case 'restart':return confirm('Restart?','This will reset the score and all stats for the current match.','restartNow','Restart')
  case 'leave':return confirm('Leave match?',a.flow==='cup'?'You can resume from the start of this cup round.':'The score for this match will be lost.','leaveNow','Leave')
  case 'newCup':return confirm('Restart cup?','Starting over will clear your saved progress in the current cup.','resetCup','Start over')
  case 'gpu':return box('3D graphics unavailable','<p>Open this file in a recent Chrome, Safari, Edge or Firefox browser with WebGL 2 and hardware acceleration enabled.</p>'+big('close','Back','back',true),'confirm')
 }
 return ''
}

export function resultScore(m){
 if(!m||m.drill)return ''
 if(m.opts.format==='game')return m.score.pts.join('–')
 return (m.display.isSet?m.score.games:m.score.pts).join('–')
}
export function results(a){
 return finalScene(a,{portrait,heading,toolbar,round,mini,big,resultScore})
}

function strokeLab(a){
 const st=a.study,gear=st.stroke==='racket',feet=st.stroke==='footwork',compare=st.split
 const {ids,slot}=st,i=ids[slot],p=roster[i],g=equipment[i]
 const shown=ids.slice(0,compare?2:1)
 const step=['serve','forehand','backhand','slice','volley','smash'].indexOf(st.stroke)
 const kind=['serve','fh','bh','slice',st.variant==='fore'?'fhVolley':'volley','smash'][step]
 const variant=st.variant
 const hold=st.grip?gripNotes(p,st.stroke):null
 const variation=feet?{standard:'Split',shuffle:'Shuffle',wide:'Wide',close:'Close'}:gear?{standard:'Full',head:'Head',shaft:'Throat',grip:'Grip'}:[{standard:'Deuce',ad:'Ad',second:'2nd'},{standard:'Rally',return:'Return',wide:'Wide'},{standard:'Rally',return:'Return',...(shown.every(id=>sources[id].alternateBH)?{alternate:'Take 2'}:{})},{standard:'Match',high:'High'},{standard:'Backhand',fore:'Forehand'}][step]
 const sourceKey=motionKey(i,kind,{alternate:variant==='alternate',ad:variant==='ad',second:variant==='second',wide:variant==='wide',highSlice:variant==='high',returning:variant==='return'})
 const data=sources[i][sourceKey],standard=p.k.bh_type==='1HBH'?'One-handed':'Two-handed'
 const modeled=!data&&!gear&&!feet
 const adapted=sourceKey===kind&&['ad','second','wide','return','high'].includes(variant)
 const explain=hold?hold.help:feet?'Follow the split step at your opponent’s contact, then watch the first push.':gear?'Beam '+g.profile.join(' / ')+' mm. '+(g.fit?'Estimated edition and pattern.':'Retail dimensions with illustrated paint and strings.'):
  modeled?(i===9&&(step===1||step===2)?'His net approach supplies foot timing. The drive is reconstructed.':
   step===2&&(i===1||i===4)?'Foot timing comes from his return. The two-handed drive is reconstructed.':'Modeled from this player’s profile. No confirmed clip for this shot.'):
  !data[2]?'The far camera shows timing. Joint positions are estimated.':
  adapted?'Adapted to a different ball. The link opens the original stroke.':
  !i&&!step?'60 fps single-camera fit. Depth and string angle are estimates.':
  step<4?'Match footage guides the swing and footwork. Depth and racket angles are estimated.':'Match timing and pose guides with live contact adjustment.'
 const detail=feet?
  [['First step',p.a.footwork_acceleration],['Coverage',p.a.defensive_coverage],['Move speed','<span data-step-speed>0.0 m/s</span>']]:gear?
  [['Head',g.area+' in²'],['Pattern',g.mains+' × '+g.crosses],['Unstrung',g.weight+' g']]:
  step===0?[[p.k.srv_stance.replace('_',' '),p.landing],['First serve',p.k.s1_mph+' mph'],['Second',p.k.s2_mph+' mph']]:
  [['Grip side',p.hand===-1?'Left':'Right'],step===3?['Slice','One-handed']:['BH drive',standard],['Specialty',p.role]]
 const opts={serve:'Serve',forehand:'Forehand',backhand:'Backhand',slice:'Slice',volley:'Volley',smash:'Smash',footwork:'Footwork',racket:'Racket'}
 const tag=hold?hold.label:feet?(variant==='shuffle'?'Side shuffle':variant==='wide'?'Crossover':variant==='close'?'Approach':'Split step'):step===0?p.k.srv_stance.replace('_',' '):step===1?(p.k.fh_arm==='compact-bent'?'Compact':p.k.fh_finish.includes('wiper')?'Wiper':'Shoulder finish'):step===2?standard:step===3?'Backhand slice':step===4?(variant==='fore'?'Forehand volley':'Backhand volley'):step===5?'Overhead':g.edition||g.label
 const netCue=variant==='fore'?({
  3:'Bend into the low forehand and lift the free arm for balance.',
  10:'Step in, spread the arms and soften the racket face at shoulder height.'
 }[i]||'Split on contact, open the free arm and block in front of the hitting shoulder.'):({
  0:'Meet the ball at chest height and check the follow-through quickly.',
  1:'Reach across the ad side with a short, high backhand block.',
  4:'Reach across and meet the return well in front.',
  6:'Stay compact, bend both knees and block below net height.',
  7:'Get low on the outside leg and scoop the ball just above the surface.',
  9:'Close the center gap and punch through the volley with a short turn.'
 }[i]||'Split as the opponent strikes, then step across and block the volley.')
 const cue=feet?(variant==='shuffle'?'Push off the inside foot. Lead with the outside shoe, then close the gap without crossing.':variant==='wide'?'Cross over to chase a wide ball. Brake on the outside foot and shuffle back to cover the reply.':variant==='close'?'Move inside the baseline and split again as the next ball comes off the strings.':[
  'Start wide and low. The racket stays just above the waist as the legs load.',
  'Keep the left hand on the throat and watch for a small hop before the first move.',
  'Land on a wide base with the racket out in front. Both knees stay flexed.',
  'Lean forward and split low. A wide landing sets up a quick first step.',
  'Watch the deep knee bend. Land on the balls of the feet with the racket up.',
  'Watch the two hands stay in front as this lefty lands on the balls of his feet.',
  'Start with the feet under the shoulders. Keep the split small and balanced.',
  'Notice the wide stance and the light hop with the racket at waist height.',
  'Bend into a wide landing to load both legs for the next drive.',
  'Keep the racket high. The short split also sets up a first move across the net.',
  'Support the throat with the left hand. Watch the legs load before the first move.',
  'Split just behind the line. Step into the bounce before the ball reaches its peak.'
 ][i]):variant==='return'?step===1?'Read the serve early and shorten the loop. Redirect the pace of the ball.':p.k.bh_type==='1HBH'?'Set the free hand on the throat, then release for a short one-handed return.':'Turn both shoulders and meet the serve with a short, connected swing.':variant==='second'?i===10?'Toss a little wider and brush around the outside of the ball on the slice serve.':'Toss closer to the head and brush up the back of the ball for a higher bounce.':step===4?netCue:step===5?i===4?'Track the lob with the free hand and drive up into the overhead.':'Set the racket high and reach up to meet the descending lob.':step===3?sliceCues[i]:cues[i][step]
 const wide=st.wide
 const variants=variation?segments('variant',variation,variant,'lab-variants'):''
 const expander=btn('wideLab',icon(wide?'shrink':'full')+'<span>'+(wide?'Back to lab':'Expand')+'</span>','mini expandLab','title="Toggle expanded view (Z)" aria-pressed="'+!!wide+'"')
 const nameplates=shown.map((id,j)=>{
  const d=roster[id]
  if(!wide)return `<b class="tag ${j?'second':''}">${d.short}</b>`
  const what=feet?(a.cfg.alt?'Portrait outfit':'Alternate outfit'):gear?d.frame:step===0?d.k.srv_stance.replace('_',' ')+' · '+(variant==='second'?(id===10?'Slice serve':'Kick serve'):d.landing):step===2?(d.k.bh_type==='1HBH'?'One-handed':'Two-handed')+' backhand':step===4?(variant==='fore'?'Forehand':'Backhand')+' volley':d.frame
  return `<div class="lab-player ${j?'second':''}">
   ${round('cycleLab-'+j+'p','prev','Previous player on '+(j?'right':'left'))}
   <div class="lab-player-art">${portrait(id)}</div>
   <div><h3>${d.name}</h3><span>${d.hand<0?'Left':'Right'} hand · ${what}</span></div>
   ${round('cycleLab-'+j+'n','next','Next player on '+(j?'right':'left'))}
  </div>`
 })
 const heading=wide?`Stroke lab <span class="current-stroke">${opts[st.stroke]}</span>`:'Stroke lab'
 const names=wide?`<div class="playerline">${nameplates.join('')}</div>`:
  `<div class="labnames">${nameplates[0]}${gear?'':variants}${nameplates[1]||''}</div>`
 return box(heading,`<div class="studio ${gear?'gear':''} ${compare?'split':''}">
  <div class="stage-tabs">${segments('stroke',opts,st.stroke)}</div>
  <div class="show-window">
   <div class="showcourt">
    <div class="phasechip"><i></i><span class="labstage"></span></div>
    ${gear?'':'<span class="labtime"></span>'}
    ${gear&&!wide?variants:''}
    ${hold?'<div class="hold-overlay">'+shown.map(id=>gripLegend(id,st.stroke)).join('')+'</div>':''}
   </div>
   ${names}
   <div class="lab-tools">
   ${round('runLab',st.paused?'play':'pause',st.paused?'Play':'Pause')}
   ${wide&&!gear?round('stepLab-prev','framePrev','Step back one frame (,)','lab-jog')+round('stepLab-next','frameNext','Step forward one frame (.)','lab-jog'):''}
   ${gear?'':`<label class="rail"><input type="range" min="0" max="1000" value="0" step="1" aria-label="Scrub motion" title="Scrub or press comma and period to step through the motion"></label>${btn('contact',feet?'Read':'Contact','jump-impact',feet?'title="Opponent contact (F)"':'title="Jump to contact (F)"')}${feet?'':btn('gripLab','Grip','jump-impact hold-button','title="Follow the hand and grip (G)" aria-pressed="'+!!hold+'"')}${hold&&compare?'':btn('traceLab',icon('trace')+'<span>'+(feet?'Shoes':'Path')+'</span>','lab-path','aria-pressed="'+st.trace+'" '+(feet?'aria-label="Footprints" title="Shoe paths (V) · Cyan left foot, gold right foot."':'aria-label="Racket path" title="Racket path (V) · Cyan before contact, yellow after. White marks every 50 ms."'))}${btn('rate',st.rate+'×','rate','aria-label="Change playback speed"')}`}
   ${gear?'<b class="rotateTip">27 in &nbsp; · &nbsp; Drag to rotate</b>':''}${round('zoomLab','magnify','Change zoom') }${round('angle','replay','Rotate 90 degrees')}
   </div>
  </div>
  <div class="lab-info">
   <div class="subject">
    ${round('priorLab','prev','Previous player')}<div><span>${p.hand===-1?'Left':'Right'}-handed &nbsp; / &nbsp; ${tag}</span><h2 style="--shrink:${Math.min(1,12.2/p.name.length)}">${p.name}</h2></div>${round('afterLab','next','Next player')}
   </div>
   <div class="stage-focus">
    ${gear?`<h3>${p.frame}</h3><div class="paint">${[g.edition,'27 in',g.balance+' mm balance',g.fit].filter(Boolean).join(' · ')}</div>`:`<p>${hold?hold.text:cue}</p>`}
    <div class="bio-nums">${detail.map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div>
   </div>
   <div class="lab-meta"><p class="footnote">${explain}</p>
   ${gear?`<a class="sourceclip" target="_blank" rel="noopener noreferrer" href="${g.photo.replace('&','&amp;')}">${icon('rack')} View reference photo ${icon('link')}</a>`:''}
   ${feet?'<div class="sole-key"><span>Left foot</span><span>Right foot</span></div>':''}
   ${data&&!gear&&!feet&&!modeled?`<a class="sourceclip" target="_blank" rel="noopener noreferrer" href="${motionRefs(i).find(x=>x.key===sourceKey).href.replace('&','&amp;')}">${icon('play')} View match footage ${icon('link')}</a>`:''}
   </div>
   <div class="lab-options">
    ${btn('compare',icon('user')+(compare?'Single view':'Compare'),'mini lab-add','aria-pressed="'+compare+'"')}
    ${compare?segments('who',shown.map(id=>roster[id].short),slot):gear?mini('stroke-serve','View serve','ball'):mini('stroke-racket','Inspect racket','rack')}
   </div>
   <div class="hintlabel">${compare?`Choose a player for ${slot?'right':'left'} side`:'Choose player'}<span>${String(lineup.indexOf(i)+1).padStart(2,'0')} / ${lineup.length}</span>${btn('kitLab',icon('shirt')+(a.cfg.alt?'Kit 2':'Kit 1'),'kit-btn','title="Switch match outfits" aria-label="Alternate kit" aria-pressed="'+a.cfg.alt+'"')}</div>
   <div class="labline">${lineup.map(id=>btn('subject-'+id,portrait(id),`cast ${i===id?'picked':shown.includes(id)?'other':''}`,`aria-label="${roster[id].name}" title="${roster[id].name}" aria-pressed="${i===id}"`)).join('')}</div>
  </div>
  </div>`,wide?'labbox study-wide':'labbox',wide?null:'close',(wide?variants:'')+expander)
}


// Situations mirror the live feed and the amber target to help players
// read court position before the first movement input.
export const groupsFor=a=>({all:'All',...courses[a.course||'singles']})
function situationPanel(a){
 const groups=groupsFor(a)
 const group=Object.hasOwn(groups,a.drillGroup)?a.drillGroup:'all'
 const duo=a.course==='doubles',pool=duo?doubles:singles
 const reading=a.drillView==='read'
 const tabs=segments('drillView',{guided:'Guided drills',read:'Read & react'},reading?'read':'guided','drill-tabs read-tabs')
 let first=true
 const cards=lessons.map((l,i)=>{
  if(!!l.doubles!==duo||(reading?!liveReads[l.id]:group!=='all'&&l.group!==group))return ''
  const pair=reading?readSet(l):null
  const alt=pair&&lessons[pair.indices[1]]
  const attr=first?'data-first':''
  first=false
  const x=t=>51+t*7,y=t=>98+t*7
  const player=([sx,sz,ex=sx,ez=sz],color)=>{
   const dx=x(ex)-x(sx),dy=y(ez)-y(sz),d=Math.hypot(dx,dy)
   const move=d>8?`<path transform="translate(${x(sx)},${y(sz)}) rotate(${Math.atan2(dy,dx)*180/Math.PI})" d="M0 0H${d}l-4 -3m4 3l-4 3" fill="none" stroke="${color}" stroke-width="2"/>`:''
   return move+`<circle cx="${x(sx)}" cy="${y(sz)}" r="4.2" fill="${color}" stroke="#071633" stroke-width="1.7"/>`
  }
  const [left,right,near,deep]=l.zone
  const bx=x(l.to[0]),by=y(l.to[1]),tx=x((left+right)/2),ty=y(-(near+deep)/2)
  const path='M'+x(l.from[0])+' '+y(l.from[2])+' L'+bx+' '+by
  const guess='M'+bx+' '+by+' L'+tx+' '+ty
  const marks=pair?[l,alt].map((look,n)=>{
   const [a,b,c,d]=look.zone,hx=x((a+b)*.5),hy=y(-(c+d)*.5),ink=n?'#ffe365':'#73f1e1'
   return `<path d="M${bx} ${by} Q${hx} 94 ${hx} ${hy}" stroke="${ink}" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
   <circle cx="${hx}" cy="${hy}" r="3.1" fill="${ink}"/>`
  }).join(''):`<rect x="${x(left)}" y="${y(-deep)}" width="${(right-left)*7}" height="${(deep-near)*7}" fill="#ffe365" fill-opacity=".36" stroke="#ffda45"/>
   <path d="${guess}" stroke="#eaff2b" stroke-width="2.1" stroke-dasharray="4 3"/>
   <circle cx="${tx}" cy="${ty}" r="3" fill="#eaff2b"/>`
  const court=`<svg viewBox="0 0 102 196" aria-hidden="true">
   <rect width="102" height="196" fill="#124982" rx="7"/>
   <path d="M13 15H89V181H13Z M22 15V181 M80 15V181 M22 53H80 M51 53V143 M22 143H80" fill="none" stroke="#afdcff" stroke-width=".9"/>
   ${marks}
   <path d="M6 98H96" stroke="white" stroke-width="2.5"/>
   <path d="${path}" stroke="#6aebff" stroke-width="2.1"/>
   ${player([l.from[0],l.from[2],...(l.other||[])],'#ff808a')}
   ${duo?player(l.partner||[-2.35,5.17],'#7ef2ff')+player(l.poacher||[2.47,-3.37],'#ff808a'):''}
   <circle cx="${x(l.start[0])}" cy="${y(l.start[1])}" r="4.6" fill="#071633" stroke="#fff" stroke-width="2"/>
   <circle cx="${bx}" cy="${by}" r="3" fill="#64edff"/>
  </svg>`
  if(pair)return btn('react-'+i,court+`<span class="exerciseText"><small>${l.short} &nbsp; / &nbsp; ${readLength} points</small>
  <strong>${pair.name}</strong><span>${pair.cue}</span><b>${icon('play')}Play both looks</b></span>`,'exercise',attr)
  return btn('situation-'+i,court+`<span class="exerciseText"><small>${String(pool.indexOf(l)+1).padStart(2,'0')} &nbsp; / &nbsp; ${l.short}</small>
  <strong>${l.name}</strong><span>${l.read}</span><b>${icon('play')}${l.aim}</b></span>`,'exercise',attr)
 }).join('')
 return box(duo?'Doubles drills':'Singles drills',`${tabs}
 ${reading?`<p class="goalExplainer">Two situations in random order. Read the court without a target. See how you handled each situation after ${readLength} points.</p>`:`<p class="goalExplainer">Aim your first reply at the <b>gold zone</b>, then play out the point. Red marks the opposition.</p>
 ${segments('drillGroup',groups,group,'drill-tabs')}`}
 <div class="exercises">${cards}</div>
 <div class="rvNote">Blue shows the incoming ball. ${reading?'Dotted lines show your options.':'The dotted line shows a possible reply.'}</div>`,'situations')
}
