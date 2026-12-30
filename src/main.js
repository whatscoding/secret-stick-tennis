import {chooseType,nameFor,scoringChoices} from './modes.js'
import {Pairing} from './pair.js'
import {Friends} from './friends.js'
import {sideIds,finishStory} from './finale.js'
import {showcase} from './showcase.js'
import {preloadImpact} from './impact.js'
import {walkTime} from './finishers.js'
import {lessons,doubles,readSet} from './lessons.js'
import {Match,defaults,STEP} from './match.js'
import {roster,lineup,venues,tour,modes,formats} from './roster.js'
import {preloadCourt} from './stadium.js'
import {CourtView} from './view.js'
import {texture} from './cels.js'
import {Studio,startStudy} from './studio.js'
import {backhandTakes} from './movement.js'
import {mountAim} from './aim-pad.js'
import {mountPad} from './swing-pad.js'
import {drawGesture,pointerTarget} from './gestures.js'
import {Controls} from './controls.js'
import {Hud,prepareReplay,paintReplay} from './hud.js'
import {retryFeed} from './review.js'
import {mountTarget} from './target-ui.js'
import {targetZone} from './target-test.js'
import {Mixer} from './audio.js'
import * as ui from './ui.js'
const $=id=>document.getElementById(id)
const prefDefaults={mute:false,radio:true,announcements:true,music:5,sfx:8,cam:3,eyeDefault:true,aimMode:0,mouse:0,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,hints:true,moments:true,detail:1,touch:0}
const statsDefaults={win:0,loss:0,rally:0,perfect:0,cups:0,fast:0,log:[],cup:null}
const idKey='secretsticktennis.local.11.v1'
const saved=()=>{
 try{return JSON.parse(localStorage.getItem(idKey)||'{}')||{}}catch{return {}}
}
const test=__TESTING__
function touchPreferred(){
 return !!(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)
}
function validTeam(ids){
 return Array.isArray(ids)&&ids.length===4&&new Set(ids).size===4&&ids.every(i=>Number.isInteger(i)&&!!roster[i])
}
function config(raw={}){
 const n={...defaults,players:[...defaults.players]}
 if(!raw.realKit)raw={...raw,alt:true}
 n.realKit=true;n.signatures=true
 if(validTeam(raw.players))n.players=[...raw.players]
 for(const field of ['mode','format','stage','auto','alt','guided','signatures','cpu']){
  const value=raw[field]
  if((field==='mode'&&Object.hasOwn(modes,value))||(field==='format'&&Object.hasOwn(formats,value))||
   (field==='stage'&&Number.isInteger(value)&&venues[value])||
   (field==='cpu'&&Number.isInteger(value)&&value>=0&&value<=2)||
   (['auto','alt','guided','signatures'].includes(field)&&typeof value==='boolean'))n[field]=value
 }
 if(!raw.choseScoring&&n.format==='quick')n.format='breaker'
 n.choseScoring=true
 if(Object.hasOwn(scoringChoices,raw.regular))n.regular=raw.regular
 if(n.format==='team')n.mode='solo'
 return n
}
class Game{
 constructor(){
  const state=saved()
  this.pref={...prefDefaults,...state.pref}
  // Trail follows the swing. Keep the old whole-screen choice for people
  // who explicitly disabled ball-relative aim before these three modes.
  if(state.pref?.aimMode==null&&state.pref?.ballAim===false)this.pref.aimMode=2
  delete this.pref.ballAim
  // Migrate the original default once. Keep Wide, Low and subsequent choices.
  if(!state.pref?.eyeDefault&&this.pref.cam===0)this.pref.cam=3
  if(state.pref?.cam==null&&document.documentElement.dataset.camera==='follow')this.pref.cam=0
  this.pref.eyeDefault=true
  if(this.pref.mouse!==2)this.pref.mouse=0
  delete this.pref.dragDefault
  this.save={...statsDefaults,...state.save}
  this.save.log=Array.isArray(this.save.log)?this.save.log.filter(v=>v&&roster[v.me]&&roster[v.them]&&venues[v.stage]).slice(0,8):[]
  this.save.moments=Array.from({length:roster.length*2},(_,i)=>Math.max(0,Math.floor((this.save.footage===1||i%2===0)&&+state.save?.moments?.[i]||0)))
  this.save.footage=1
  this.cfg=config(state.cfg)
  // Each new session starts one place further along the roster. A player can
  // still keep their own choices between rematches or resume a cup.
  this.rotation=Number.isInteger(state.rotation)?(state.rotation+1)%lineup.length:0
  this.cfg.players=[0,5,3,8].map(i=>lineup[(this.rotation+i)%lineup.length])
  this.cfg.reserves=[];this.bench=0
  this.page='home';this.flow='quick';this.slot=0;this.featured=this.cfg.players[0]
  this.popup='';this.stack=[]
  this.lastInput=this.touchOn?'touch':this.pref.mouse===2?'keys':'mouse'
  this.audio=new Mixer(this.pref)
  if(globalThis.courtGate)globalThis.courtGate.onAssets=assets=>{
   if(assets.rush&&this.audio.tracks.rush)this.audio.tracks.rush.el.src=assets.rush
  }
  this.audio.onRadioError=t=>this.toast(t,3500)
  this.audio.onRadioChange=()=>ui.paintStation(this)
  this.inputs=new Controls(this)
  this.friends=new Friends(this)
  this.pairing=new Pairing(this)
  this.memory=false
  this.touch()
  this.elapsed=0;this.t0=performance.now()
  this.install()
  this.render()
  document.body.classList.remove('boot')
  if(globalThis.courtGate)globalThis.courtGate.home()
  else $('opening').remove()
  if(test)window.SST=this
  // A practice link can be opened from a message without a game or
  // account. A live-room invite always wins and retains its existing path.
  if(!this.popup&&!globalThis.gameSite?.room&&!location.hash){
   const params=new URLSearchParams(location.search),course=params.get('iq')
   if(params.get('court')==='99'){
    const market=()=>{this.cfg.stage=venues.findIndex(v=>v.indoor);this.pick('quick')}
    if(!globalThis.courtGate?.wait('quick',market))market()
   }else if(params.has('aim')){
    this.dialog('how')
    this.action('tryAim')
   }else if(course==='singles'||course==='doubles'){
    this.course=course
    // Use the normal asset gate. The picker can open as soon as the
    // portraits arrive and the usual camera preference stays intact.
    const practice=()=>this.pick('training')
    if(!globalThis.courtGate?.wait('training',practice))practice()
   }
  }
  const join=()=>this.friends.joinInvitation()
  if(!globalThis.courtGate?.wait('invitation',join))join()
  requestAnimationFrame(t=>this.loop(t))
 }
 get playing(){return this.page==='play'}
 get dual(){return ui.dualMode(this.playing?this.match.mode:this.flow==='quick'?this.cfg.mode:'solo')}
 get replaying(){return this.view?.film?.playing&&this.playing}
 get touchOn(){return this.pref.touch===1||this.pref.touch!==2&&touchPreferred()}
 get swipeOn(){return this.touchOn&&this.pref.touch===0}
 touch(){
  document.body.classList.toggle('swipe-controls',this.swipeOn)
  if(this.view)this.view.inset=null
  document.body.classList.toggle('mobile-controls',this.touchOn)
  document.body.classList.toggle('calm',!this.pref.motion)
  document.body.classList.toggle('manual',!!this.match&&!this.match.opts.auto)
 }
 persist(){
  const cfg=this.flow==='quick'?this.cfg:{...this.cfg,mode:this.previousMode||this.cfg.mode}
  try{localStorage.setItem(idKey,JSON.stringify({pref:this.pref,cfg:config(cfg),save:this.save,rotation:this.rotation}))}
  catch{this.memory=true}
 }
 install(){
  document.addEventListener('pointerdown',e=>this.friends.pressPanel(e),true)
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>this.friends.liftPanel(e),true)
  window.addEventListener('blur',()=>this.friends.liftPanel())
  document.addEventListener('click',e=>{
   if(!this.friends.panelClick(e))return
   const el=e.target.closest('[data-do]')
   if(el){this.action(el.dataset.do,el);return}
   if(e.target===$('panel')&&this.popup)this.back()
  })
  const focus=e=>{
   const btn=e.target.closest('button')
   if(!btn||!btn.dataset.do||btn===this.hovering)return
   this.hovering=btn
   if(e.type==='pointerover'&&e.pointerType==='touch')return
   if(!this.playing||this.popup)this.audio.ui('focus')
   if(btn.dataset.player!==undefined&&this.page==='picker'&&!this.popup)this.feature(+btn.dataset.player)
  }
  document.addEventListener('focusin',focus)
  document.addEventListener('pointerover',focus)
  document.addEventListener('pointerout',e=>{
   const b=e.target.closest('.grid')
   if(b&&!b.contains(e.relatedTarget)&&!this.popup&&this.page==='picker'&&e.pointerType!=='touch')this.feature(this.cfg.players[this.slot])
  })
  document.addEventListener('change',e=>{
   if(e.target.id!=='localMusic'||!e.target.files?.length)return
   this.audio.replacePlaylist(e.target.files)
   this.pref.radio=true;this.audio.update()
   if(!this.audio.local.length)this.toast('Choose a playable audio file')
   this.refreshPopup()
  })
  document.addEventListener('input',e=>{
   const el=e.target,k=el.dataset.value
   if(el.id==='filmFrame'&&this.replaying){this.view.film.seek(+el.value*STEP);paintReplay(this.view.film);return}
   if(!k)return
   this.pref[k]=+el.value;el.nextElementSibling.textContent=el.value
   if(this.pref[k])this.pref.mute=false
   this.audio.update();this.persist()
   if(k==='sfx')this.audio.ui('focus')
   this.refreshSound();if(this.popup==='radio')ui.paintStation(this)
  })
  addEventListener('blur',()=>this.blur())
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)this.blur()
   this.audio.visible(!document.hidden)
   this.t0=performance.now()
  })
  const resize=()=>{
   if(this.view){
    this.view.size()
    if(this.popup==='review')this.centerChip()
    if(this.playing&&this.popup)this.view.draw(0,this.replaying)
   }
   this.touch()
  }
  addEventListener('resize',resize)
  document.addEventListener('fullscreenchange',()=>{resize();this.refreshSound();if(this.popup==='settings')this.refreshPopup('full')})
  $('court').addEventListener('webglcontextlost',e=>{e.preventDefault();this.blur();this.toast('3D graphics paused')})
  $('court').addEventListener('webglcontextrestored',()=>this.toast('Graphics restored'))
 }
 blur(){
  this.inputs.reset()
  if(this.replaying){this.view.film.paused=true;return}
  if(this.playing&&!this.popup&&!this.intro)this.action('pause')
 }
 refreshSound(){
  for(const b of document.querySelectorAll('.toolbar'))b.outerHTML=ui.toolbar(this,b.closest('.play-actions')!=null)
 }
 toast(t,ms=2000){
  const n=$('toast')
  n.textContent=t;n.className='up'
  clearTimeout(this.noticeTimer)
  this.noticeTimer=setTimeout(()=>n.className='',ms)
 }
 feature(i){
  if(this.featured===i)return
  this.featured=i
  const out=document.querySelector('.featured')
  if(out)out.innerHTML=ui.featured(i,this.details)
 }
 centerChip(){
  const rail=$('panel').querySelector('.rvChips'),chip=rail?.querySelector('[aria-pressed=true]')
  if(!chip)return
  const r=chip.getBoundingClientRect(),bounds=rail.getBoundingClientRect()
  rail.scrollLeft+=r.left-bounds.left+(r.width-bounds.width)/2
 }
 refreshPopup(focus){
  const old=$('panel').querySelector('.box-body')?.scrollTop
  if(!this.popup)return
  const input=document.activeElement?.matches('[data-voice-name]')?document.activeElement:null
  $('panel').innerHTML=ui.panel(this)
  if(this.popup==='testTarget')mountTarget(this,$('panel'))
  if(this.friends?.room)this.friends.voice.paint()
  if(input){
   const el=$('panel').querySelector('[data-voice-name]')
   el?.focus({preventScroll:true});el?.setSelectionRange(input.selectionStart,input.selectionEnd)
  }
  if(this.popup==='how'&&this.howPage===3)(this.aimPad?mountAim:mountPad)($('panel'),this.pref.aimMode)
  if(this.popup==='review')this.centerChip()
  if(this.popup==='tour'){
   this.view.scenic={angle:this.parkAngle,time:0,focus:this.benchFocus}
   this.audio.face(this.parkAngle===2?-1:this.parkAngle===1?0:1)
   this.view.draw(0)
  }
  if(this.popup==='tour'||this.popup==='radio')ui.paintStation(this)
  this.audio.soften(this.playing&&!['tour','radio'].includes(this.popup))
  if(this.popup==='lab'){
   try{
    if(!this.studio)this.studio=new Studio(GAME_ASSETS)
    this.studio.mount(this.study,this.cfg.alt)
   }catch(e){
    console.warn(e)
    $('panel').querySelector('.showcourt').textContent='3D requires WebGL 2 and hardware acceleration.'
   }
  }
  if(old)$('panel').querySelector('.box-body').scrollTop=old
  if(focus)$('panel').querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true})
 }
 dialog(name){
  if(this.popup)this.stack.push([this.popup,this.previousFocus])
  if(name==='profile')this.biopage=0
  if(name==='scenarios'){
   this.drillGroup='all'
   this.drillView=this.match?.readSet?'read':'guided'
  }
  if(name==='how'){this.howPage=0;this.aimPad=false}
  this.previousFocus=document.activeElement?.dataset?.do
  this.popup=name
  $('panel').hidden=false
  $('screen').inert=true
  this.refreshPopup()
  this.inputs.reset()
 }
 close(all=false){
  if(this.popup==='pair')this.pairing.leavePanel()
  const restore=this.previousFocus
  if(this.view?.scenic&&this.popup==='tour'){
   this.view.scenic=null;this.view.draw(0);this.audio.face(1)
  }
  if(!all&&this.stack.length){
   ;[this.popup,this.previousFocus]=this.stack.pop()
   this.refreshPopup(restore)
   return
  }
  this.stack=[]
  const previous=this.popup
  this.popup=''
  $('screen').inert=false
  $('panel').hidden=true;$('panel').replaceChildren()
  this.audio.soften(false)
  if(previous==='profile')this.feature(this.cfg.players[this.slot])
  if(this.playing){
   this.t0=performance.now()
   this.inputs.reset()
   this.touch()
  }else if(!all&&this.page==='picker')this.render()
  if(!all&&restore&&!this.playing&&previous!=='profile')$('screen').querySelector('[data-do="'+restore+'"]')?.focus({preventScroll:true})
  this.persist()
 }
 back(){
  if(this.showreel){this.endReel();return}
  if(this.popup==='friends'){this.friends.disconnect();this.close(true);return}
  if(this.popup==='netHold'){this.friends.send({t:'resume'});return}
  if(this.popup==='lab'&&this.study.wide){this.action('wideLab');return}
  if(this.popup)this.close()
  else if(this.replaying)this.action('skipReplay')
  else if(this.playing){if(this.intro)this.action('skipIntro');else this.action('pause')}
  else if(this.page!=='home')this.home()
 }
 swipe(){
  if(!this.pref.motion)return
  const c=$('curtain')
  c.classList.remove('swish');void c.offsetHeight;c.classList.add('swish')
 }
 render(transition=false,focus){
  if(transition)this.swipe()
  $('field').hidden=!this.playing
  if(this.playing)return
  const s={home:ui.title,picker:ui.picker,cup:ui.cupStage,result:ui.results}
  $('screen').innerHTML=s[this.page](this)
  if(this.friends?.room)this.friends.voice.paint()
  if(focus)$('screen').querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true})
 }
 stop(){
  this.close(true)
  this.intro=0;this.ended=false
  if(this.view?.match)this.view.clear()
  this.match=null;this.hud=null;this.practiceSource=null;this.inputs.reset()
  this.audio.track('pulse')
 }
 home(keepRoom=false){
  if(!keepRoom&&(this.friends?.socket||this.friends?.room))this.friends.disconnect()
  this.stop()
  this.page='home';this.render(true)
 }
 pick(flow){
  this.stop()
  if(flow==='cup'&&this.save.cup){
   this.flow=flow;this.page='cup';this.render(true);return
  }
  this.page='picker'
  this.details=false
  this.flow=flow
  this.cfg.drill=flow==='training'?this.lastDrill||'tactics':null
  this.slot=0
  this.featured=this.cfg.players[0]
  this.render(true)
 }
 choose(i,from){
  const players=this.cfg.players
  const prior=players.indexOf(i)
  const old=players[this.slot]
  if(prior!==-1)players[prior]=old
  const sub=this.cfg.reserves?.indexOf(i)??-1
  if(sub>=0)this.cfg.reserves[sub]=old
  players[this.slot]=i
  this.featured=i
  this.persist()
  const key=from?.matches(':focus-visible')
  this.render(false,key?'choose-'+i:null)
 }
 cycleCamera(){
  if(this.dual)return
  const a=[0,3,1,2]
  this.pref.cam=a[(a.indexOf(this.pref.cam)+1)%4]
  if(this.view)this.view.initial=true
  const label=document.getElementById('changeCamera')
  if(label)label.textContent=['Follow','Wide','Low','First person'][this.pref.cam]
  this.persist()
 }
 action(cmd,el){
  if(this.showreel){
   if(cmd==='back'||cmd==='exitReel'||cmd==='close')this.endReel()
   return
  }
  if(cmd==='ignite'||cmd==='ignite-1'){
   if(this.playing&&!this.popup&&!this.intro&&!this.replaying)this.inputs.hands[cmd==='ignite-1'&&this.dual?1:0].out.ignite=true
   el?.blur()
   return
  }
  if(cmd==='route'){
   if(this.playing&&!this.popup&&!this.intro&&!this.replaying&&this.match.opts.auto)
    this.inputs.hands[0].out.position=true
   el?.blur()
   return
  }
  const [id,arg]=cmd.split('-')
  if(globalThis.courtGate?.wait(id,()=>this.action(cmd,el)))return
  const cfg=this.cfg
  const keyboard=el?.matches(':focus-visible')?cmd:null
  if(!['mute','none'].includes(id))this.audio.ui(['back','home','close','leave'].includes(id)?'back':['choose','slot','random','court','mode'].includes(id)?'pick':'go')
  if(this.pairing.action(id,el)||this.friends.action(id,arg))return
  if(this.replaying&&id!=='mute'&&id!=='skipReplay'){
   const f=this.view.film
   switch(id){
    case 'runReplay':f.pause();break
    case 'jogReplay':f.jog(arg==='next'?1:-1);break
    case 'traceReplay':f.showPath();break
    case 'centerReplay':f.centerView();break
    case 'replayFeet':f.toggleFeet();break
    case 'replayCamera':f.mode=f.feet?0:(f.mode+1)%3;f.footMark=null;f.centerView();f.trace=false;break
    case 'replayRate':f.rate=({0:1,1:.5,.5:.25,.25:0})[f.rate];break
    case 'contactReplay':f.jump(f.marks.indexOf(f.focus));break
    case 'markReplay':f.jump(+arg);break
    default:return
   }
   paintReplay(f)
   return
  }
  if(this.popup==='lab'&&!['close','back','mute'].includes(id)){
   this.studyAction(id,arg,keyboard);return
  }
  switch(id){
   case 'statView':{
    this.details=!this.details
    this.render(false)
    if(keyboard)[...document.querySelectorAll('.stats-toggle')].find(b=>b.offsetWidth)?.focus({preventScroll:true})
    return
   }
   case 'changeCam':this.cycleCamera();return
   case 'lab':this.study=startStudy(this.page==='home'?this.cfg.players[0]:this.featured,arg==='racket',this.pref.motion);this.dialog('lab');return
   case 'close':case 'back':this.back();return
   case 'home':this.home();return
   case 'quick':case 'training':case 'cup':this.pick(id);return
   case 'mute':
    this.pref.mute=!this.pref.mute
    this.audio.update();this.refreshSound()
    if(this.popup)this.refreshPopup(keyboard)
    if(!this.pref.mute)this.audio.ui('go')
    this.persist();return
   case 'full':
    try{
     const doc=document.documentElement
     if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)?.catch(()=>{})
     else (doc.requestFullscreen||doc.webkitRequestFullscreen)?.call(doc)?.catch(()=>this.toast('Full screen unavailable in this window'))
    }catch{this.toast('Full screen unavailable in this window')}
    return
   case 'showcase':this.reel();return
   case 'how':case 'settings':case 'arena':case 'options':case 'profile':case 'records':case 'newCup':case 'restart':case 'pause':
    this.dialog(id);return
   case 'leave':if(this.match.drill){this.pick('training');return}this.dialog('leave');return
   case 'leaveNow':if(this.flow==='cup')this.pick('cup');else this.home();return
   case 'restartNow':case 'rematch':this.begin({...this.match.opts});return
   case 'change':this.pick('quick');return
   case 'resetCup':this.save.cup=null;this.persist();this.pick('cup');return
   case 'playCup':this.beginCup();return
   case 'scenarios':case 'report':this.dialog(id);return
   case 'seeGrade':this.inspectPoint(+arg,true);this.dialog('review');return
   case 'drillView':
    if(this.popup!=='scenarios'||!['read','guided'].includes(arg))return
    this.drillView=arg
    this.refreshPopup(keyboard)
    $('panel').querySelector('.box-body').scrollTop=0
    return
   case 'drillGroup':
    if(this.popup!=='scenarios'||!Object.hasOwn(ui.groupsFor(this),arg))return
    this.drillGroup=arg
    this.refreshPopup(keyboard)
    $('panel').querySelector('.box-body').scrollTop=0
    return
   case 'course':
    if(arg==='singles'||arg==='doubles'){this.course=arg;this.render(false,keyboard)}
    return
   case 'mix':case 'situation':case 'react':{
    const exam=id==='react'?'read':id==='mix'
    const lesson=id==='mix'?(this.course==='doubles'?lessons.indexOf(doubles[0]):0):Number(arg)
    if(!lessons[lesson]||id==='react'&&!readSet(lessons[lesson]))return
    this.course=lessons[lesson].doubles?'doubles':'singles'
    this.begin({...cfg,mode:'solo',drill:'tactics',exam,lesson,players:[...cfg.players]});return
   }
   case 'start':
    if(this.flow==='training'&&cfg.drill==='tactics'){this.dialog('scenarios');return}
    if(this.flow==='cup')this.newCup()
    else this.begin({...cfg,mode:this.flow==='quick'?cfg.mode:'solo',players:[...cfg.players]})
    return
   case 'review':if(this.match?.review){this.inspectPoint(this.match.reviews.length-1);this.dialog('review')}return
   case 'shotmap':
    this.mapTeam=0;this.mapFilter=0;this.mapIndex=null;this.dialog('shotmap');return
   case 'mapTeam':this.mapTeam=+arg;this.mapIndex=null;break
   case 'mapFilter':this.mapFilter=+arg;this.mapIndex=null;break
   case 'mapPick':this.mapIndex=+arg;break
   case 'openMark':
    this.inspectPoint(+arg);this.shotIndex=+cmd.split('-')[2];this.close()
    $('panel').querySelector('.box-body').scrollTop=0;return
   case 'pickPoint':this.inspectPoint(+arg);break
   case 'pickShot':this.shotIndex=+arg;this.whatIf=0;break
   case 'compareShot':this.whatIf=+arg;break
   case 'trainRead':{
    const [point,shot]=arg.split('_').map(Number)
    this.inspectPoint(point,true);this.shotIndex=shot;this.startPractice();return
   }
   case 'testTarget':
    if(this.popup==='review'&&this.match.lesson&&this.shotIndex===1&&this.match.reviews[this.reviewIndex].point[1]?.window){
     this.trialAim=null;this.dialog('testTarget')
    }
    return
   case 'trainTarget':
    if(this.popup==='testTarget'&&this.trialAim){
     const s=this.match.reviews[this.reviewIndex].point[this.shotIndex]
     const zone=targetZone(s,this.trialAim)
     this.close();this.startPractice(zone)
    }
    return
   case 'retryBall':this.startPractice();return
   case 'exitPractice':this.endPractice();return
   case 'resetRep':case 'repeatBall':this.close(true);this.match.reset();this.inputs.reset();this.view.draw(0);return
   case 'sideline':
    this.parkAngle=3;this.benchFocus=-1;this.dialog('tour');return
   case 'watch':
    this.benchFocus=arg==='all'?-1:+arg;break
   case 'tour':
    this.parkAngle=venues[this.match.opts.stage].indoor?0:1;this.dialog('tour');return
   case 'angle':this.parkAngle=+arg;break
   case 'radio':this.dialog('radio');return
   case 'radioSwitch':this.pref.radio=!this.pref.radio;this.audio.update();break
   case 'nextSong':this.audio.nextTrack();return
   case 'priorSong':this.audio.nextTrack(-1);return
   case 'library':$('localMusic')?.click();return
   case 'parkMix':this.audio.replacePlaylist([]);break
   case 'skipIntro':
    this.intro=0;this.inputs.reset();$('intro')?.remove();this.t0=performance.now();return
   case 'skipReplay':this.returnReplay();return
   case 'momentReplay':this.replay('moment');return
   case 'replay':case 'best':this.replay(id==='best');return
   case 'nextPoint':if(this.match?.timer>.09){if(this.match.complete)this.dialog('report');else this.match.skip()}return
   case 'slot':
    this.slot=+arg;this.featured=cfg.players[this.slot]
    this.render(false,keyboard);return
   case 'scoring':this.bench=0;this.dialog('scoring');return
   case 'size':{
    const wanted=2*(+arg-2),pool=cfg.reserves||[]
    cfg.reserves=pool.concat(lineup.filter(i=>!pool.includes(i)&&!cfg.players.includes(i))).slice(0,wanted)
    this.bench=0;break
   }
   case 'bench':this.bench=+arg;break
   case 'reserve':{
    const extra=cfg.reserves,i=extra.indexOf(+arg)
    if(!extra.length||cfg.players.includes(+arg))return
    if(i>=0)extra[i]=extra[this.bench]
    extra[this.bench]=+arg;break
   }
   case 'choose':this.choose(+arg,el);return
   case 'random':{
    const others=roster.filter(p=>!cfg.players.includes(p.i)&&!(cfg.format==='team'&&cfg.reserves?.includes(p.i)))
    this.choose(others[Math.floor(Math.random()*others.length)].i,el);return
   }
   case 'drill':
    cfg.drill=this.lastDrill=arg;this.render(false,keyboard);return
   case 'mode':
    if(!chooseType(cfg,arg))return
    this.slot=0;this.featured=cfg.players[0]
    this.render(false,keyboard);this.persist();return
   case 'court':cfg.stage=+arg;this.close();return
   case 'format':
    if(!Object.hasOwn(scoringChoices,arg)||cfg.format==='team')return
    cfg.format=arg
    if(!ui.orderFor(this).includes(this.slot)){this.slot=0;this.featured=cfg.players[0]}
    break
   case 'cpu':case 'opt':{
    const name=id==='cpu'?'cpu':arg
    const current=this.playing?this.match.opts:cfg
    if(this.playing&&current.connected)return
    const value=id==='cpu'?+arg:!current[name]
    cfg[name]=value
    if(this.playing){
     current[name]=value
     if(current.cup&&this.save.cup)this.save.cup[name]=value
    }
    break
   }
   case 'pref':this.pref[arg]=!this.pref[arg];if(arg==='moments'&&this.match&&!this.match.opts.connected)this.match.opts.moments=this.pref.moments;break
   case 'aimMode':case 'cam':case 'mouse':case 'touch':case 'detail':this.pref[id]=+arg;if(id==='detail')this.view?.size()
    if(id==='touch'||id==='mouse')this.lastInput=this.touchOn?'touch':this.pref.mouse===2?'keys':'mouse'
    if(id==='cam'&&this.view){this.view.initial=true;const label=$('changeCamera');if(label)label.textContent=['Follow','Wide','Low','First person'][+arg]}
    break
   case 'learnSwing':this.dialog('how');this.howPage=3;this.refreshPopup();return
   case 'tryAim':this.aimPad=true;this.howPage=3;this.refreshPopup();$('panel').querySelector('.box-body').scrollTop=0;return
   case 'howPage':this.aimPad=false;this.howPage=+arg;break
   case 'bio':this.biopage=+arg;break
   case 'prevPlayer':case 'nextPlayer':this.featured=lineup[(lineup.indexOf(this.featured)+lineup.length+(id==='prevPlayer'?-1:1))%lineup.length];break
   default:return
  }
  this.touch();this.refreshPopup(keyboard)
  if(id==='howPage')$('panel').querySelector('.box-body').scrollTop=0
  this.persist()
 }

 studyAction(id,arg,keyboard){
  const s=this.study,v=this.studio
  // Look across the hitting arm instead of down its length. Keep the
  // user's chosen orbit when they rotate the view to study another shot.
  const showReach=()=>{
   const cast=s.ids.slice(0,s.split?2:1)
   if(s.variant==='alternate'&&!cast.every(i=>backhandTakes[i])){s.variant='standard';s.elapsed=s.paused?0:null}
   if(s.manualAngle||s.stroke==='racket'||s.stroke==='footwork')return
   const hand=roster[s.ids[0]].hand
   // A small elevation separates the grip, elbow and trailing arm.
   const drive=s.stroke==='backhand',cut=s.stroke==='slice'
   s.pitch=drive?.372:cut?.238:.088
   s.angle=(s.stroke==='forehand'?-.59:drive?-.154:cut?.38:.43)*hand
  }
  const select=id=>{
   const other=1-s.slot
   if(id===s.ids[other])s.ids[other]=s.ids[s.slot]
   s.ids[s.slot]=id
   showReach()
  }
  switch(id){
   case 'gripLab':
    if(['racket','footwork'].includes(s.stroke))return
    s.grip=!s.grip
    s.gripZoom=1
    break
   case 'traceLab':
    if(s.stroke!=='racket'&&v&&!(s.grip&&s.split)){
     s.trace=!s.trace
     this.studio.root.querySelector('[data-do=traceLab]').setAttribute('aria-pressed',String(s.trace))
     this.studio.syncTrace();this.studio.draw(0)
    }
    return
   case 'wideLab':
    s.wide=!s.wide
    s.zoom=1
    this.refreshPopup(keyboard)
    return
   case 'stepLab':v?.jog(arg==='prev'?-1:1);return
   case 'cycleLab':{
    s.slot=+arg[0]
    const pos=lineup.indexOf(s.ids[s.slot]),dir=arg[1]==='p'?-1:1
    const candidate=index=>lineup[(index+lineup.length)%lineup.length]
    let id=candidate(pos+dir)
    if(s.split&&id===s.ids[1-s.slot])id=candidate(pos+dir*2)
    select(id)
    break
   }
   case 'kitLab':this.cfg.alt=!this.cfg.alt;this.persist();break
   case 'runLab':s.paused=!s.paused;v?.updatePlay();return
   case 'angle':
    if(s.grip){s.gripAngle+=Math.PI/2;s.gripPitch=-.23;return}
    s.manualAngle=true
    s.angle=(Math.round(s.angle*2/Math.PI)+1)*Math.PI/2;s.pitch=.08;return
   case 'zoomLab':
    if(s.grip)s.gripZoom=s.gripZoom>1?1:1.42
    else s.zoom=s.zoom>1?1:1.42
    return
   case 'rate':s.rate=s.rate===.5?.25:s.rate===.25?1:.5;document.querySelector('.rate').textContent=s.rate+'×';return
   case 'contact':s.paused=true;s.elapsed=0;v?.updatePlay();v?.draw(0);break
   case 'variant':s.variant=arg;s.elapsed=s.paused?0:null;if(s.stroke==='racket')s.zoom=1;break
   case 'subject':select(+arg);break
   case 'who':s.slot=+arg;break
   case 'priorLab':case 'afterLab':select(lineup[(lineup.indexOf(s.ids[s.slot])+lineup.length+(id==='afterLab'?1:-1))%lineup.length]);break
   case 'compare':s.split=!s.split;s.slot=+s.split;s.zoom=1;showReach();break
   case 'stroke':
    if(s.stroke==='racket'||s.stroke==='footwork'||arg==='racket'||arg==='footwork'){
     s.grip=false
     s.manualAngle=false
     s.angle=arg==='racket'?0:arg==='footwork'?.158:.43
     s.pitch=arg==='footwork'?.222:.088
    }
    s.stroke=arg;s.variant='standard';s.elapsed=s.paused?0:null;s.zoom=1;s.spin=0;showReach();break
   default:return
  }
  this.refreshPopup(keyboard)
 }
 newCup(){
  const me=this.cfg.players[0]
  const used=[me],rivals=tour.map((r,i)=>{
   const crew=lineup.filter(id=>!used.includes(id))
   const id=crew[Math.floor(Math.random()*crew.length)]
   used.push(id);return id
  })
  this.save.cup={me,rivals,round:0,auto:this.cfg.auto,alt:this.cfg.alt,cpu:this.cfg.cpu,guided:this.cfg.guided,signatures:this.cfg.signatures}
  this.page='cup';this.persist();this.render(true)
 }
 beginCup(){
  const c=this.save.cup,i=c.round
  this.begin({mode:'solo',format:'quick',cup:true,round:i,players:[c.me,c.rivals[i]],stage:tour[i].court,auto:c.auto,alt:c.alt,cpu:c.cpu??1,guided:c.guided??true,signatures:c.signatures??this.cfg.signatures})
 }
 inspectPoint(index,coach=false){
  const list=this.match.reviews[index].point
  const target=coach||this.match.lesson?list.findIndex(s=>s.slot===0&&s.grade):-1
  this.reviewIndex=index;this.shotIndex=target<0?list.length-1:target;this.whatIf=0
 }
 startPractice(zone=null){
  const m=this.match
  if(this.practiceSource||!m||m.retry)return
  let feed=retryFeed(m.reviews[this.reviewIndex],this.shotIndex)
  if(!feed)return
  if(zone)feed={...feed,zone}
  this.practiceSource={match:m,page:this.page,layers:[...this.stack.map(q=>q[0]),this.popup],film:this.view.film,parkTime:this.view.parkTime,
   elapsed:this.elapsed,timer:this.match.timer}
  this.begin({...m.opts,cup:false,drill:null,moments:false,seed:feed.seed},feed)
 }
 endPractice(){
  const source=this.practiceSource
  if(!source)return
  this.close(true);this.practiceSource=null;this.inputs.reset()
  const m=this.match=source.match
  this.ended=false;this.intro=0;this.elapsed=source.elapsed;this.page=source.page
  this.view.setup(m)
  this.view.aimSample=()=>!this.intro&&pointerTarget(this.inputs,this.match);this.view.film=source.film;this.view.parkTime=source.parkTime
  this.touch();this.render()
  if(this.playing){
   this.hud=new Hud(this);this.view.draw(0)
   if(m.phase==='break')this.hud.notify({name:'point',side:m.point,why:m.reason,winner:m.winner})
   this.hud.draw(0)
   this.audio.track(venues[m.opts.stage].indoor?'market':m.opts.stage===2?'river':'rush')
  }else this.audio.track('pulse')
  for(const layer of source.layers)this.dialog(layer)
  this.t0=performance.now()
 }
 reel(){
  if(this.page!=='picker'||this.match||this.friends?.room||this.popup!=='profile')return
  const i=this.featured
  preloadImpact(i)
  if(!this.view){
   try{this.view=new CourtView($('court'),$('fx'),GAME_ASSETS,this.pref)}
   catch(e){this.dialog('gpu');return}
  }
  this.close(true)
  this.showreel=showcase(i,this.cfg.stage,this.cfg.alt,e=>this.audio.notify(e))
  this.view.setup(this.showreel)
  this.view.aimSample=null
  this.elapsed=0
  this.inputs.reset()
  $('field').hidden=false
  $('screen').innerHTML='<div class="reel-skip">'+ui.mini('exitReel','Back','back')+'</div>'
  this.view.draw(0);this.t0=performance.now()
 }
 endReel(){
  this.audio.signatureClock(null)
  this.showreel=null;this.elapsed=0;this.view.clear()
  this.inputs.reset();this.render()
  this.dialog('profile')
  $('panel').querySelector('[data-do="showcase"]')?.focus({preventScroll:true})
 }
 begin(options,feed=null){
  this.close(true)
  this.inputs.reset()
  this.ended=false
  this.replayingFrom=''
  try{
   if(!this.view)this.view=new CourtView($('court'),$('fx'),GAME_ASSETS,this.pref)
  }catch(e){console.warn(e);this.dialog('gpu');return}
  if(this.pairing.connected&&!options.connected&&!feed)options={...options,auto:true}
  const m=this.match=new Match({...options,moments:options.connected?false:this.pref.moments})
  if(feed){m.retry=feed;m.opts.moments=false;m.reset()}
  this.view.setup(m)
  this.view.aimSample=()=>!this.intro&&pointerTarget(this.inputs,this.match)
  this.intro=this.pref.motion&&!m.opts.connected&&!feed&&!m.lesson?(m.drill?.98:1.68):0
  this.cut=0
  this.page='play';this.touch()
  this.render()
  this.hud=new Hud(this)
  m.emit=e=>{
   if(e.name==='end'){this.ended=true;return}
   if(e.name==='point'&&m.moment&&!m.retry){
    const slot=m.moment.key
    this.save.moments[slot]++
    this.persist()
   }
   this.hud.notify(e)
   this.view.notify(e)
   this.audio.notify(e)
  }
  this.audio.track(venues[m.opts.stage].indoor?'market':m.opts.stage===2?'river':'rush')
  if(!feed)this.audio.ui('start')
  this.elapsed=0
  this.view.draw(.016)
  this.t0=performance.now()
 }
 replay(best){
  if(!this.match||!this.view.film.play(best,this.pref.motion))return
  this.replayingFrom=this.page==='result'?'result':this.popup==='pause'?'pause':'play'
  this.close(true)
  this.inputs.reset()
  if(this.page==='result'){
   this.page='play';this.intro=0
   this.render();this.hud=new Hud(this)
  }
  this.t0=performance.now()
  $('hudBase').hidden=true;$('replay').hidden=false;prepareReplay(this.view.film)
  this.audio.soften(true)
 }
 returnReplay(){
  this.view.film.playing=false
  this.audio.soften(false)
  this.inputs.reset()
  $('hudBase').hidden=false;$('replay').hidden=true
  if(this.replayingFrom==='result'){
   this.page='result';this.render()
  }else{
   this.view.draw(0)
   this.hud.draw(0)
   if(this.replayingFrom==='pause')this.dialog('pause')
  }
  this.t0=performance.now()
  this.replayingFrom=''
 }
 finish(){
  const m=this.match,win=m.winner===1,s=this.save
  const epoch=m.opts.connected?this.friends.epoch:null
  if(!epoch||s.lastCourt!==epoch){
   if(epoch)s.lastCourt=epoch
   this.audio.finish(win)
   s[win?'win':'loss']++
   s.perfect+=m.stats[0].perfect;s.fast=Math.max(m.stats[0].fastest,s.fast);s.rally=Math.max(s.rally,m.best)
   const sides=[sideIds(m,0).slice(),sideIds(m,1).slice()]
   s.log.unshift({w:win,score:ui.resultScore(m),stage:m.opts.stage,sides,
    me:m.opts.localPlayer??sides[0][0],them:sides[1][0],format:m.opts.format,
    mode:m.opts.cup?'Cup round '+(m.opts.round+1):(epoch?m.opts.together?'Co-op · ':'Friends · ':'')+nameFor(m.opts)})
   s.log.length=Math.min(8,s.log.length)
  }
  if(m.opts.cup&&win){
   if(m.opts.round===3){s.cups++;s.cup=null}
   else s.cup.round=m.opts.round+1
  }
  this.featured=finishStory(m).honoree
  this.ended=false;this.page='result';this.persist();this.render(true)
  this.audio.track('pulse')
  this.inputs.reset()
 }
 step(dt,draw=true,frameEnd){
  if(this.showreel){
   const m=this.showreel
   this.elapsed+=dt
   while(this.elapsed>=STEP){
    m.step(STEP,[]);this.elapsed-=STEP
    if(m.phase==='break'&&m.timer>=walkTime){this.endReel();return}
   }
   this.audio.signatureClock(m)
   if(draw)this.view.draw(dt)
   return
  }
  if(this.popup==='tour'){
   if(this.pref.motion)this.view.scenic.time+=dt
   this.audio.market?.tick('tour')
   if(draw)this.view.draw(dt)
   return
  }
  if(this.popup==='lab'){if(draw&&this.studio?.zone?.isConnected)this.studio.draw(dt);return}
  if(!this.playing||this.popup)return
  if(this.replaying){
   const f=this.view.film
   if(draw)this.view.draw(dt,true)
   else f.frame(dt)
   if(f.sounded){
    const w=f.sounded.p.swing
    this.audio.sound(w.stroke==='smash'?'power':w.stroke==='slice'?'brush':'strike',1.14,.53+.44*f.speed)
   }
   if(draw)paintReplay(f)
   if(!this.view.film.playing)this.returnReplay()
   return
  }
  if(this.match.opts.connected)this.friends.step(dt)
  else if(this.intro){
   this.intro=Math.max(0,this.intro-dt)
   if(!this.intro){$('intro')?.remove();this.inputs.reset()}
  }else{
   this.elapsed+=dt
   while(this.elapsed>=STEP&&!this.ended){
    const until=frameEnd==null?Infinity:frameEnd-(this.elapsed-STEP)*1000
    const inputs=this.inputs.read(this.match,until)
    if(this.match.waiting&&(inputs[0].feed||inputs[0].press||inputs[0].x||inputs[0].z||inputs[0].position))this.view.film.take(this.match)
    this.match.step(STEP,inputs)
    this.inputs.consume()
    if(!this.match.waiting)this.view.film.take(this.match)
    this.elapsed-=STEP
   }
  }
  if(this.ended){this.finish();return}
  this.audio.signatureClock(this.match)
  if(!this.intro&&!this.match.last?.signature)this.audio.market?.tick(this.match.phase)
  if(draw){
   this.view.draw(dt)
   if(!this.intro&&!this.match.last?.signature)drawGesture(this.view.fx,this.inputs,this.view,this.match)
   if(this.match.opts.stage===2)this.audio.face(this.view.camera.matrixWorld.elements[10]>=0?1:-1,this.view.camera)
   this.hud.draw(dt)
   if(this.match.opts.connected)this.friends.voice.draw(this.view,this.match)
  }
 }
 loop(t){
  const dt=Math.max(0,Math.min(.071,(t-this.t0)/1000))
  this.t0=t
  this.inputs.poll()
  if(this.pairing.connected)this.pairing.tick()
  if(!test||!this.controlled)this.step(dt,true,t)
  requestAnimationFrame(x=>this.loop(x))
 }
}
function setArt(assets){
 for(const [key,data] of Object.entries(assets)){
  if(!key.startsWith('market')&&data.startsWith('data:image/')&&!key.endsWith('Cels')&&!key.endsWith('Kit')&&!key.startsWith('jersey')&&!key.startsWith('encore')&&!key.startsWith('awakening')&&!key.startsWith('intense')&&key!=='logo')
   document.documentElement.style.setProperty('--'+key,'url("'+data+'")')
 }
 return venues.filter(v=>!v.indoor).map(v=>v.art).concat('trail','marketStock','marketFresh','marketSigns','marketAisle').filter(k=>assets[k]).map(k=>preloadCourt(k,assets[k]))
}
async function launch(){
 const courts=setArt(GAME_ASSETS)
 if(globalThis.courtGate)globalThis.courtGate.loadArt=setArt
 // Decode the first material before the user can skip an entrance.
 texture('weave')
 const pic=new Image();pic.src=GAME_ASSETS.coverCourt
 const logo=new Image();logo.src=GAME_ASSETS.logo
 await Promise.allSettled([...courts,pic.decode(),logo.decode(),document.fonts.load('italic 800 30px Game'),document.fonts.load('400 80px Title'),document.fonts.ready])
 new Game()
}
launch()
