import {canSwingHere,pickAim} from './placement.js'
import {PointerSwing} from './gestures.js'
import {clamp} from './physics.js'

// Use physical codes for layout-independent positions. Arrows and the second
// shot bank are aliases for the first player when there is no second player.
const banks=[
 {KeyQ:'ignite',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',Space:'flat',KeyF:'top',KeyG:'slice',KeyR:'lob',KeyT:'drop',ShiftLeft:'position'},
 {KeyU:'ignite',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'flat',KeyJ:'top',KeyK:'slice',KeyL:'lob',KeyI:'drop',ShiftRight:'position'}
]
const shots=['flat','top','slice','lob','drop']
const padLayout=['flat','top','slice','lob','position','rate','drop','position','history','pause','ignite',null,'up','down','left','right']
// Radial input has no step at the edge of the dead zone. A small thumb
// movement can shuffle along the baseline without turning into a sprint.
export function stickVector(x,z,dead=.09){
 const r=Math.hypot(x,z)
 if(r<=dead)return [0,0]
 const force=clamp((r-dead)/(1-dead))
 const mag=force*(.79+.21*force)
 const snap=t=>Math.sign(t)*Math.max(0,Math.abs(t)-.078)
 const a=snap(x/r),b=snap(z/r),n=mag/Math.hypot(a,b)
 return [a*n,b*n]
}
export function aimVector(x,z,reach){
 // Separate axes allow a finger to aim deep AND wide. Give straight-line
 // shots a small neutral zone. Thumb travel is in CSS pixels.
 const axis=t=>Math.sign(t)*clamp((Math.abs(t)-4)/(reach-4))
 return {x:axis(x),z:axis(z)}
}
// A touch owns one role until liftoff. Only the initial position matters.
export const footworkZone=(x,y,w,h)=>x<w*.40&&y>h*(w<h?.57:.38)
const make=()=>({x:0,z:0,held:false,press:null,release:null,position:false,aim:null,stick:false})
class Hand {
 constructor(){
  this.down=new Map()
  this.out=make()
  this.analog=[0,0]
  this.touch=[0,0]
  this.steering=false
  this.drag=null
  this.trigger=null
 }
 set(id,key,on){
  const o=this.out
  if(on){
   if(this.down.has(id))return
   this.down.set(id,key)
   if(key==='position'||key==='ignite')o[key]=true
   if(shots.includes(key)){
    this.trigger=key
    this.drag=null
    o.cancel=false
    o.release=o.gesture=null
    o.press=key
   }
  }else{
   if(!this.down.has(id))return
   const old=this.down.get(id)
   this.down.delete(id)
   if(old===this.trigger)o.release=old
  }
 }
 read(){
  const keys=[...this.down.values()],o=this.out
  const x=+keys.includes('right')-keys.includes('left')
  const z=+keys.includes('down')-keys.includes('up')
  o.x=x||this.touch[0]||this.analog[0]
  o.z=z||this.touch[1]||this.analog[1]
  o.held=keys.includes(this.trigger)
  o.stick=this.steering
  o.aim=this.drag
  return o
 }
 consume(){
  if(!this.out.held)this.drag=null
  this.out.aim=null
  this.out.cancel=false
  this.out.press=this.out.feed=null
  this.out.release=null
  this.out.position=false
  this.out.ignite=false
  if(!this.out.held)this.out.gesture=null
 }
}
function moveFocus(dir,app){
 const scope=document.querySelector(app.popup?'#panel':'#screen')
 if(!scope)return
 const buttons=[...scope.querySelectorAll('button:not(:disabled),a[href],input')].filter(el=>el.offsetWidth>0&&el.offsetHeight>0)
 const e=document.activeElement
 if(!buttons.length)return
 if(!buttons.includes(e)){
  (scope.querySelector('[data-first]')||buttons[0]).focus()
  return
 }
 const center=el=>{const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}}
 const {x,y}=center(e)
 const v=['up','down'].includes(dir),sg=['right','down'].includes(dir)?1:-1
 let best=Infinity,next=null
 for(const b of buttons){
  if(b===e)continue
  const pt=center(b)
  const along=((v?pt.y:pt.x)-(v?y:x))*sg
  const across=Math.abs((v?pt.x:pt.y)-(v?x:y))
  if(along<=3)continue
  const same=e.parentNode===b.parentNode||b.closest('.grid')&&e.closest('.grid')
  const score=Math.hypot(along,across*2)+across*1.9+(same?0:28)
  if(score<best){best=score;next=b}
 }
 if(next){next.focus();app.audio.ui('focus')}
}
export class Controls {
 constructor(app){
  this.app=app
  this.reset()
  this.previous={}
  this.stick={}
  this.pads=[]
  addEventListener('keydown',event=>this.key(event,true))
  addEventListener('keyup',event=>this.key(event,false))
  document.addEventListener('pointerdown',e=>this.down(e))
  document.addEventListener('pointermove',e=>this.move(e))
  for(let type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>this.up(e))
  addEventListener('gamepaddisconnected',()=>this.reset())
  addEventListener('contextmenu',e=>{if(app.playing)e.preventDefault()})
 }
 reset(){
  const interrupted=this.mouseArm||this.hands?.[0].out.cancel
  this.mouseArm=null;this.sweepEnd=null;this.mousePos=null;this.mouseId=null;this.samples=[]
  this.hands=[new Hand(),new Hand()]
  if(interrupted&&this.app.match?.me?.charge?.held)this.hands[0].out.cancel=true
  this.pointers=new Map()
  this.buffer=[null,null]
  for(let n of document.querySelectorAll('.touch .held'))n.classList.remove('held')
  const thumb=document.querySelector('#thumb')
  if(thumb){thumb.style.transform='';thumb.parentElement.style.translate='';thumb.parentElement.classList.remove('fading')}
 }
 // The simulation can advance several steps in one frame. Deliver each
 // mouse sample to the step containing its original browser timestamp.
 sample(e,action){
  const {clientX,clientY,pointerId}=e
  const timeStamp=e.timeStamp>1e12?e.timeStamp-performance.timeOrigin:e.timeStamp
  // Snapshot a neutral block or fixed target on press, before the next
  // batch of physics ticks or delayed room packets can move it.
  const aim=action==='down'?pickAim(this.app,clientX,clientY,innerWidth,innerHeight):null
  this.samples.push({action,clientX,clientY,pointerId,timeStamp,pointerType:e.pointerType,aim})
 }
 flush(until=Infinity){
  let n=0
  while(n<this.samples.length&&this.samples[n].timeStamp<=until+.001){
   const ev=this.samples[n++]
   if(ev.action==='down'){
    this.sweepEnd=null
    this.mouseArm=new PointerSwing(this.app,this.hands[0],ev)
   }
   else if(this.mouseArm?.id===ev.pointerId){
    if(ev.action==='move')this.mouseArm.add(ev)
    else{
     const h=this.mouseArm,cancel=ev.action==='cancel'
     h.end(ev,cancel)
     this.sweepEnd=!cancel&&this.app.pref.motion&&h.value.swing?
      {path:h.path,pivot:h.pivot,value:h.value,tip:h.tip,ink:h.ink,time:performance.now()}:null
     this.mouseArm=null
    }
   }
  }
  if(n)this.samples.splice(0,n)
  this.mouseArm?.settle(Number.isFinite(until)?until:performance.now())
 }
 read(m,until){
  this.flush(until)
  // A slightly early command will survive the opponent's contact or the cut-in.
  const out=this.hands.map(h=>h.read())
  for(let i=0;i<out.length;i++){
   const o=out[i],buf=this.buffer[i]
   const incoming=m.active?.human===i
   const returning=(m.phase==='serve'||m.phase==='toss')&&incoming
   const receiving=m.phase==='live'&&incoming&&!(m.cut>0||m.freeze>0)
   const other=m.phase==='live'&&!incoming&&m.active?.side!==m.actors.find(p=>p.human===i)?.side
   const aboutToHit=m.indicator>0&&m.indicator<.315
   if(o.cancel||!m.now&&!returning||buf&&m.clock>buf.expires&&!o.held)this.buffer[i]=null
   if(o.cancel||!m.now&&!returning)continue
   // An intentional held preparation survives the other player's stroke.
   // A quick tap remains valid only near the change of possession. A shot
   // already played, or one intended for a partner, cannot start another.
   if(o.press){
    this.buffer[i]=null
    if(incoming&&(m.cut>0||m.freeze>0)||(returning||other)&&(aboutToHit||o.held)){
     this.buffer[i]={key:o.press,expires:aboutToHit||incoming&&!returning?m.clock+.365:-1}
    }
   }
   if(this.buffer[i]&&o.held&&aboutToHit)this.buffer[i].expires=m.clock+.365
   if(this.buffer[i]&&m.phase==='live'&&!incoming&&!other)this.buffer[i]=null
   const early=this.buffer[i]
   if(early){
    if(o.gesture){early.key=o.gesture.type;early.gesture=o.gesture}
    if(o.aim)early.aim=o.aim
    else if(!early.aim&&(o.stick||o.x||o.z))early.stick={x:o.x,z:o.z}
   }
   if(early&&receiving){
    if(!o.press){
     o.press=early.key
     if(!o.held)o.release=early.key
     o.gesture=early.gesture||o.gesture
     o.aim=o.aim||early.aim||(!(o.stick||o.x||o.z)?early.stick:null)
    }
    this.buffer[i]=null
   }
  }
  return out
 }
 consume(){for(let hand of this.hands)hand.consume()}
 get acceptsPlay(){return !this.app.match?.opts?.connected||this.app.friends.acceptsPlay}
 key(e,on){
  const a=this.app,code=e.code,el=document.activeElement
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(on&&!e.repeat)a.audio.unlock()
  if(!on){for(let h of this.hands)h.set(code,null,false);return}
  if(code==='Tab')return
  if(el?.matches('[data-voice-name]')){
   if(code==='Escape'||code==='Enter'){e.preventDefault();el.blur()}
   return
  }
  if(el?.tagName==='INPUT'&&code.startsWith('Arrow')&&!a.replaying)return
  if(code==='Escape'||code==='KeyP'&&a.playing){
   e.preventDefault()
   if(!e.repeat)a.back()
   return
  }
  if(code==='KeyM'&&!e.repeat){e.preventDefault();a.action('mute');return}
  if(a.popup==='lab'){
   const cmd={KeyZ:'wideLab',Space:'runLab',KeyF:'contact',KeyV:'traceLab',KeyG:'gripLab',KeyC:'angle',KeyS:'rate'}[code]
   const gear=a.study.stroke==='racket'
   if(!gear&&(code==='Comma'||code==='Period')){
    e.preventDefault()
    a.studio?.jog(code==='Comma'?-1:1)
    return
   }
   if(cmd&&(!gear||['runLab','angle','wideLab'].includes(cmd))){
    e.preventDefault()
    if(!e.repeat)a.action(cmd)
    return
   }
  }
  if(a.replaying){
   if(code==='Enter'&&el?.matches('#replay button'))return
   if(code==='ArrowLeft'||code==='ArrowRight')a.action(code==='ArrowLeft'?'jogReplay-back':'jogReplay-next')
   if(!e.repeat){
    if(['Enter','KeyR'].includes(code))a.action('skipReplay')
    if(code==='Space')a.action('runReplay')
    if(code==='KeyC')a.action('replayCamera')
    if(code==='KeyB')a.action('replayFeet')
    if(code==='KeyS')a.action('replayRate')
    if(code==='KeyF')a.action('contactReplay')
    if(code==='KeyV')a.action('traceReplay')
   }
   e.preventDefault()
   return
  }
  if(!a.playing||a.popup){
   const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[code]
   if(dir){e.preventDefault();moveFocus(dir,a);return}
   if((code==='Enter'||code==='Space')&&!e.repeat&&!el?.matches('button,a,input')){
    e.preventDefault()
    const wrap=document.querySelector(a.popup?'#panel':'#screen')
    wrap?.querySelector('[data-first]')?.click()
   }
   return
  }
  if(code==='KeyC'&&!a.dual){
   e.preventDefault()
   if(!e.repeat)a.cycleCamera()
   return
  }
  if(code==='KeyH'){if(!e.repeat)a.action('how');return}
  if(code==='KeyR'&&['break','serve'].includes(a.match.phase)&&a.view.film.last.length){
   if(!e.repeat)a.action('replay')
   return
  }
  const b=banks[0][code]?0:1,key=banks[b][code]
  if(!key)return
  e.preventDefault()
  if(e.repeat)return
  if(a.intro){a.action('skipIntro');return}
  if(!this.acceptsPlay)return
  if(['break','fault'].includes(a.match.phase)&&key==='flat'){a.action('nextPoint');return}
  this.hands[b&&a.dual?1:0].set(code,key,true)
  a.lastInput='keys'
 }
 down(e){
  const app=this.app
  app.audio.unlock()
  if(!app.playing||app.popup||app.replaying||app.intro)return
  if(e.target.closest('[data-do],a,select,input'))return
  if(!this.acceptsPlay)return
  const finger=e.pointerType!=='mouse'&&app.swipeOn
  const x=e.clientX,z=e.clientY,pad=document.getElementById('touch')
  let btn=e.target.closest('[data-pad]')
  // Reserve the lower left before assigning the racket. A second finger can
  // still swing across that area once the thumb is steering.
  if(!btn&&e.pointerType==='touch'&&app.touchOn&&pad&&!pad.classList.contains('blocked')&&
     !this.hands[0].steering&&footworkZone(x,z,innerWidth,innerHeight)&&
     !(finger&&canSwingHere(app,x,z,innerWidth,innerHeight)))btn=pad.querySelector('.joystick')
  if((e.pointerType==='mouse'&&app.pref.mouse!==2||finger)&&!btn){
   if(this.mouseId!=null||e.button!==0||e.ctrlKey)return
   if(['break','fault'].includes(app.match.phase)){app.action('nextPoint');return}
   if(!['live','serve','toss'].includes(app.match.phase))return
   e.preventDefault()
   app.lastInput=finger?'touch':'mouse'
   this.mousePos={x:e.clientX,y:e.clientY}
   this.mouseId=e.pointerId
   this.sample(e,'down')
   e.target.setPointerCapture?.(e.pointerId)
   return
  }
  if(!app.touchOn)return
  if(!pad||pad.classList.contains('blocked'))return
  // In button mode allow a near miss on a stroke button.
  if(!btn&&x>innerWidth*.39&&z>innerHeight*.36){
   let dist=1.35
   for(const b of pad.querySelectorAll('button')){
    const r=b.getBoundingClientRect()
    if(!r.width)continue
    const score=Math.hypot(x-r.left-r.width/2,z-r.top-r.height/2)/(r.width*.5)
    if(score<dist){dist=score;btn=b}
   }
  }
  if(!btn)return
  const key=btn.dataset.pad
  if([...this.pointers.values()].some(p=>p.key===key))return
  app.lastInput='touch'
  e.preventDefault()
  if(key==='stick'){
   clearTimeout(this.fadeStick)
   btn.classList.remove('fading')
   btn.style.translate=''
  }
  const b=btn.getBoundingClientRect()
  btn.setPointerCapture?.(e.pointerId)
  btn.classList.add('held')
  const p={btn,key,x,z,reach:clamp(b.width*.615,31,37)}
  this.pointers.set(e.pointerId,p)
  if(key==='stick'){
   p.homeX=b.left+b.width/2;p.homeZ=b.top+b.height/2
   p.reach=clamp(b.width*.31,28,47)
   btn.style.translate=(x-p.homeX)+'px '+(z-p.homeZ)+'px'
   this.hands[0].steering=true
   this.move(e)
  }else this.hands[0].set(e.pointerId,key,true)
 }
 move(e){
  if((e.pointerType==='mouse'&&this.app.pref.mouse!==2||this.mouseId===e.pointerId)&&this.app.playing&&!this.app.popup&&!this.app.intro&&!this.app.replaying){
   const prior=this.mousePos
   this.mousePos={x:e.clientX,y:e.clientY}
   if(e.pointerType==='mouse'&&!e.target?.closest?.('[data-do],[data-pad],a,input,select')&&
      (!prior||Math.hypot(prior.x-e.clientX,prior.y-e.clientY)>=3)&&!this.hands[0].down.size)
    this.app.lastInput='mouse'
   if(this.mouseId===e.pointerId){
    e.preventDefault()
    for(const ev of e.getCoalescedEvents?.()||[])this.sample(ev,'move')
    this.sample(e,'move')
    return
   }
  }
  const p=this.pointers.get(e.pointerId)
  if(!p)return
  e.preventDefault()
  const h=this.hands[0]
  const x=e.clientX-p.x,z=e.clientY-p.z
  if(p.key==='stick'){
   h.touch=stickVector(x/p.reach,z/p.reach)
   const r=Math.hypot(x,z)
   const k=Math.min(1,p.reach/(r||1))
   // Past full extension, the base travels with the thumb. Reversing no
   // longer requires crossing the entire screen to get back to the origin.
   if(r>p.reach){
    p.x+=x*(1-k);p.z+=z*(1-k)
    p.btn.style.translate=(p.x-p.homeX)+'px '+(p.z-p.homeZ)+'px'
   }
   p.btn.firstElementChild.style.transform='translate('+x*k+'px,'+z*k+'px)'
  }else if(shots.includes(p.key)&&h.trigger===p.key){
   if(p.aiming||Math.hypot(x,z)>7){
    p.aiming=true
    h.drag=aimVector(x,z,p.reach)
    p.btn.classList.add('aiming')
   }
  }
 }
 up(e){
  if(this.mouseId===e.pointerId){
   this.sample(e,e.type==='pointerup'?'up':'cancel')
   this.mouseId=null
   return
  }
  const p=this.pointers.get(e.pointerId)
  if(!p)return
  if(e.type==='pointerup'&&p.key!=='stick')this.move(e)
  this.pointers.delete(e.pointerId)
  p.btn.classList.remove('held','aiming')
  const h=this.hands[0]
  if(p.key==='stick'){
   p.btn.firstElementChild.style.transform=''
   h.touch=[0,0];h.steering=false
   p.btn.classList.add('fading')
   clearTimeout(this.fadeStick)
   this.fadeStick=setTimeout(()=>{
    if(!p.btn.classList.contains('held')){
     p.btn.style.translate=''
     p.btn.classList.remove('fading')
    }
   },166)
  }else h.set(e.pointerId,p.key,false)
 }
 poll(){
  if(!navigator.getGamepads)return
  let pads
  try{pads=Array.from(navigator.getGamepads()).filter(Boolean)}catch{return}
  this.pads=pads
  const a=this.app
  for(let j=0;j<Math.min(pads.length,2);j++){
   const pad=pads[j],h=this.hands[j]
   if(!pad?.connected||!h)continue
   h.analog=stickVector(pad.axes[0]||0,pad.axes[1]||0,.164)
   for(let i=0;i<padLayout.length;i++){
    const name=padLayout[i],id='pad'+j+'-'+i
    if(!name)continue
    const on=!!pad.buttons[i]?.pressed
    if(!!this.previous[id]===on)continue
    this.previous[id]=on
    if(!on){h.set(id,name,false);continue}
    a.audio.unlock();a.lastInput='pad'
    if(a.replaying){
     a.action(({flat:'runReplay',left:'jogReplay-back',right:'jogReplay-next',slice:'replayCamera',lob:'contactReplay',rate:'replayRate'})[name]||'skipReplay')
     return
    }
    if(a.playing&&!a.popup){
     if(a.intro){a.action('skipIntro');return}
     if(name==='pause'){a.back();return}
     if(name==='history'){a.action('replay');return}
     if(!this.acceptsPlay)continue
     if(name==='flat'&&['break','fault'].includes(a.match.phase)){a.action('nextPoint');return}
     h.set(id,name,true)
    }else{
     if(['left','right','up','down'].includes(name))moveFocus(name,a)
     if(name==='top'||name==='pause'){a.back();return}
     if(name==='flat'){
      const el=document.activeElement
      if(el?.matches('button,a'))el.click()
      else document.querySelector(a.popup?'#panel [data-first]':'#screen [data-first]')?.click()
      return
     }
    }
   }
  }
 }
}
