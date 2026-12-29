import {PadLink} from './pad-link.js'
import {Wrist,strokeAim} from './wrist.js'
import {appendPoint,readSwing,swingLabels} from './gestures.js'
import {drawSweep} from './sweep.js'
const el=id=>document.getElementById(id)
const pad=el('pad'),canvas=pad.querySelector('canvas'),ctx=canvas.getContext('2d')
const code=location.hash.slice(1)
history.replaceState(null,'',location.pathname)
// Phone cameras sometimes reuse an existing tab for a second scan.
addEventListener('hashchange',()=>{if(/^#[\w-]{24}$/.test(location.hash))location.reload()})
const prompts={
 menu:['Connected','Try a swing','Choose a match or training on the big screen. Practice here while you wait.'],
 wait:['Training','Start the feed','Tap for the first ball.'],
 intro:['Match intro','Tap to play','Skip the player introductions.'],
 serve:['Your serve','Tap to toss','Then swing when the bar turns green.'],
 toss:['Ball up','Get ready','Watch the serve meter on the big screen.'],
 strike:['Serve','Swing now',''],
 set:['Set your feet','Get ready','Watch the ball on the big screen.'],
 go:['Your shot','Swing now',''],
 locked:['Ready','Shot set','Watch the ball on the big screen.'],
 watch:['Opponent','Recover','Watch the ball on the big screen.'],
 pause:['Paused','On hold','Resume on the big screen.'],
 preview:['Signature','Point in play',''],
 bench:['Waiting','Stand by','Your seat is paired.'],
 score:['Point over','Reset',''],
 result:['Match over','Good game','Choose the next match on the big screen.']
}
const wrist=new Wrist()
let link,paired=false,gen=0,mode='menu',seq=0,arm=null,gyro=false,playerHand=1,high=false,permit=0
let msg='',timer,feedback,request,wake,refresh
let pulse=0,seen=0,queued=null,used=-1,shotAt=0,warm=0,receiptTimer
const rally=m=>['go','set','locked'].includes(m)
const actionMode=m=>rally(m)||['toss','strike','menu'].includes(m)
const attempt=(g,aim)=>{
 if(mode==='menu'){key('practice',g);return}
 if(mode==='watch'){
  const early=queued={g,aim,at:performance.now(),gen}
  setTimeout(()=>{if(queued===early&&gen===early.gen&&mode==='watch'){queued=null;if(!gyro)report('wait')}},236)
  return
 }
 if(!actionMode(mode))return
 key('down',g,aim);key('up',g,aim)
}
let contactAt=-1000,calledAt=-1000
const causes={out:'Ball out',fault:'Serve fault',netball:'Ball hit the net',let:'Serve let',miss:'Swing received · Missed'}
function report(state,kind,speed){
 if(state==='hit')contactAt=performance.now()
 if(causes[state])calledAt=performance.now()
 if(state==='late'&&performance.now()-Math.max(contactAt,calledAt)<355)return
 const bar=el('receipt')
 bar.textContent=causes[state]||(state==='hit'?'Contact · '+speed+' mph':state==='swing'?'Swing received':state==='practice'?'Practice · '+swingLabels[kind]:state==='late'?'Too late · Try earlier':'Wait for the return')
 bar.className=state
 clearTimeout(receiptTimer)
 receiptTimer=setTimeout(()=>{bar.textContent='';bar.className=''},state==='swing'?890:1440)
 if(state==='hit'||state==='practice')navigator.vibrate?.(19)
}
const tap={type:'flat',swing:false,power:.18,brush:.5,tempo:.56,arc:0,dx:0}
const straight={x:0,z:0}
const swipeGuide=el('guide').textContent
const note=s=>{msg=s;paint()}
const first=(title,p,button='')=>{
 el('intro').hidden=false;el('play').hidden=true
 el('heading').textContent=title;el('copy').textContent=p
 el('pair').textContent=button;el('pair').hidden=!button
 el('code').hidden=true
}
function lock(){
 if(!paired||document.hidden||wake)return
 navigator.wakeLock?.request('screen').then(w=>{
  if(!paired||document.hidden){w.release().catch(()=>{});return}
  wake=w;w.onrelease=()=>{if(wake===w)wake=null}
 }).catch(()=>{})
}
function end(){
 permit++;cancel();paired=false;link?.stop(true)
 clearInterval(refresh);clearTimeout(timer);disable()
 wake?.release().catch(()=>{});wake=null
 el('leave').hidden=true;el('link').textContent='Disconnected'
 el('connected').className='';el('latency').textContent='Session ended'
 first('Link closed','On the big screen, choose Pair phone for a new code.')
}
function receive([cmd,n,d,stars,armed,hand,overhead]){
 if(cmd==='check'){
  const pin=String(crypto.getRandomValues(new Uint16Array(1))[0]%10000).padStart(4,'0')
  link.send(['request',pin])
 }else if(cmd==='match'){
  first('Check the code','Choose Pair phone on the big screen if it shows these four digits.')
  el('code').textContent=n;el('code').hidden=false
  el('leave').hidden=false
 }else if(cmd==='paired'){
  paired=true;el('intro').hidden=true;el('play').hidden=false
  el('connected').className='live';el('link').textContent='Paired'
  el('latency').textContent='Connected'
  refresh=setInterval(()=>{
   if(link.lag!=null){
    el('latency').textContent=link.lag+' ms to relay'
    if(Math.abs(link.lag-seen)>5){seen=link.lag;key('lag',tap,{x:seen,z:0})}
   }
   if(gyro&&wrist.ready&&pulse&&performance.now()-pulse>3400&&!document.hidden)disable('Motion stopped. Tap Wrist motion again or keep playing with swipes.')
  },1200)
  lock();resize();paint()
 }else if(paired&&cmd==='receipt'){
  if(n===gen||d==='hit')report(d,stars,armed)
 }else if(paired&&cmd==='hud'&&prompts[d]){
  const now=performance.now(),cross=mode==='watch'&&rally(d)&&n===gen+1
  const keepPointer=cross&&arm&&now-arm.at<720&&!gyro
  const early=cross&&queued?.gen===gen&&now-queued.at<228?queued:null
  if(gen!==n){
   // A wrist pulse can straddle the instant the opponent strikes.
   // Do not truncate its first samples at the HUD boundary.
   if(!keepPointer&&!(cross&&gyro&&wrist.calibrated)&&!(gyro&&arm?.aim&&wrist.calibrated))cancel()
   clearTimeout(feedback);msg='';queued=null
   if(!cross)wrist.disarm()
   if(d==='toss'||d==='strike')warm=now+215
  }
  gen=n;mode=d;playerHand=hand;high=overhead
  if(keepPointer){arm.last=0;key('down')}
  if(early){
   attempt(early.g,early.aim);confirm(early.g,early.g.wing)
   used=gen
  }
  for(let i=0;i<5;i++)el('bank').children[i].classList.toggle('hot',i<stars)
  el('arm').textContent=armed?'Disarm':stars===5?'Arm':'Arm · '+stars+'/5'
  el('arm').disabled=stars<5||['preview','bench','pause','result','menu'].includes(mode)
  el('arm').classList.toggle('on',stars===5)
  el('net').disabled=!['serve','set','watch','go','toss','strike','locked'].includes(mode)
  paint()
 }
}
el('leave').onclick=end
if(!/^[\w-]{24}$/.test(code))first('Pair a phone','Choose Pair phone on the big screen and scan the code with your camera.')
else el('pair').onclick=()=>{
 first('Connecting…','Keep this tab open.')
 link=new PadLink(PAD_ORIGIN,code,receive,end)
}
function key(kind,shot=tap,aim=straight){
 if(!paired||!gen||mode==='menu'&&!['practice','lag'].includes(kind)||document.hidden&&kind!=='cancel')return
 const {type,power,brush,tempo,arc,dx,setSide,swing}=shot
 const bit=n=>Number.isFinite(n)?Math.round(n*1000)/1000:0
 link.send(['key',++seq,gen,kind,type,bit(aim.x),bit(aim.z),bit(power),bit(brush),bit(tempo),bit(arc),bit(dx),setSide||0,!!swing])
}
el('net').onclick=()=>key('net')
el('arm').onclick=()=>key('ignite')
function resize(){
 cancel()
 const r=pad.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2.5)
 canvas.width=Math.round(r.width*ratio);canvas.height=Math.round(r.height*ratio)
 ctx.setTransform(ratio,0,0,ratio,0,0)
}
new ResizeObserver(resize).observe(pad)
function paint(){
 const [label,action,hint]=prompts[mode]
 const learning=gyro&&!wrist.calibrated
 pad.classList.toggle('ready',mode==='go'||mode==='strike')
 pad.classList.toggle('down',!!arm)
 el('status').textContent=learning?'Calibration':label
 el('action').textContent=learning?(!wrist.ready?'Hold still':arm?'Small flick':'Flat forehand'):msg||
  (gyro&&mode==='menu'?'Test a flick':gyro&&mode==='set'?'Ready to swing':action)
 el('hint').textContent=learning?(!wrist.ready?'Hold the phone upright, screen toward you. Rest your elbow by your side.':arm?'Show one compact forehand.':'Hold the pad and make one small, level forehand motion.'):
  msg?'':gyro&&mode==='menu'?'Flick gently. Watch for confirmation on both screens.':hint
}
function confirm(gesture,wing){
 clearTimeout(feedback)
 const label=(wing?wing>0?'FH · ':'BH · ':'')+swingLabels[gesture.type]
 note(label)
 feedback=setTimeout(()=>note(''),mode==='menu'?950:328)
}
function cancel(){
 if(arm&&!gyro)key('cancel')
 arm=null;wrist.disarm();pad.classList.remove('down')
 if(paired)paint()
}
function stroke(e,op){
 const a=arm
 if(!a||gyro)return
 const r=a.rect
 const x=e.clientX-r.left,y=e.clientY-r.top
 appendPoint(a.path,x,y,e.timeStamp)
 const shape=readSwing(a.path,r.height,e.timeStamp,straight,true,mode==='serve'||mode==='toss'||mode==='strike',high)
 const s={...shape,value:shape.g,path:a.path}
 if(mode==='menu'||mode==='watch'){
  if(op==='up')attempt(s.g,s.aim)
 }else if(op!=='aim'||performance.now()-a.last>21){
  key(op,s.g,s.aim);a.last=performance.now()
 }
 cancelAnimationFrame(request)
 const show=(fade=0)=>{
  ctx.clearRect(0,0,r.width,r.height);drawSweep(ctx,s,a.path[0],s.g.type,1.16,fade)
 }
 show()
 if(op==='up'){
  arm=null
  if(s.g.swing&&mode!=='watch')confirm(s.g);else paint()
  const at=performance.now()
  const frame=t=>{
   const f=Math.min(1,Math.max(0,(t-at)/240));show(f)
   if(f<1)request=requestAnimationFrame(frame)
   else ctx.clearRect(0,0,r.width,r.height)
  }
  request=requestAnimationFrame(frame)
 }
}
pad.onpointerdown=e=>{
 if(!paired||arm||!e.isPrimary||e.button!==0)return
 e.preventDefault()
 if(mode==='intro'){key('begin');return}
 if(gyro&&!wrist.calibrated&&!wrist.ready)return
 if(!['wait','serve','toss','strike','set','go','locked','menu','watch'].includes(mode)&&(!gyro||wrist.calibrated))return
 clearTimeout(feedback);msg=''
 pad.setPointerCapture(e.pointerId)
 const rect=pad.getBoundingClientRect()
 arm={id:e.pointerId,rect,path:[],last:0,at:performance.now()}
 if(gyro){
  arm.aim=strokeAim((e.clientX-rect.x)/rect.width,(e.clientY-rect.y)/rect.height)
  if(!wrist.calibrated)wrist.arm(performance.now())
  else if(mode==='serve'||mode==='wait'){
   key('down');key('up');warm=performance.now()+225
  }
 }else stroke(e,'down')
 paint()
}
pad.onpointermove=e=>{
 if(arm?.id!==e.pointerId)return
 if(!gyro){stroke(e,'aim');return}
 const rect=arm.rect
 arm.aim=strokeAim((e.clientX-rect.x)/rect.width,(e.clientY-rect.y)/rect.height)
}
pad.onpointerup=e=>{
 if(arm?.id!==e.pointerId)return
 if(!gyro){stroke(e,'up');return}
 if(!wrist.calibrated)wrist.disarm()
 arm=null;paint()
}
pad.onpointercancel=pad.onlostpointercapture=e=>{if(arm?.id===e.pointerId)cancel()}
pad.oncontextmenu=e=>e.preventDefault()
function motion(e){
 if(!gyro||document.hidden)return
 const r=e.rotationRate,theta=(window.orientation??screen.orientation?.angle??0)*Math.PI/180
 const now=performance.now()
 if(r&&Number.isFinite(r.beta))pulse=now
 const active=actionMode(mode)||mode==='watch'
 // One shot per incoming ball. A recoil, a relaxed grip or an idle phone
 // after contact is never another shot. No thumb press is required.
 const listening=active&&now>=warm&&now-shotAt>355&&(mode==='menu'||used!==gen)&&mode!=='locked'
 if(wrist.calibrated&&!listening){wrist.disarm();return}
 const event=wrist.read(!r||!theta||r.beta==null||r.gamma==null?r:{
  alpha:r.alpha,beta:r.beta*Math.cos(theta)-r.gamma*Math.sin(theta),gamma:r.beta*Math.sin(theta)+r.gamma*Math.cos(theta)
 },now,listening)
 if(!event)return
 if(event.still){clearTimeout(timer);paint();return}
 if(!arm&&!wrist.calibrated)return
 if(event.cancel){
  if(!wrist.calibrated){cancel();if(event.flat)el('hint').textContent='Try a sideways flick with a level wrist.'}
  return
 }
 if(event.learned){
  arm=null;warm=now+460;paint()
  note('Calibrated');feedback=setTimeout(()=>note(''),820)
  return
 }
 if(event.wing)event.setSide=event.wing*playerHand
 if(event.type==='lob'&&(mode==='toss'||mode==='serve'||mode==='strike'))event.type='top'
 // A resting thumb must never return a ball on its own.
 const aim=arm?.aim||straight
 if(mode!=='menu'&&mode!=='watch')used=gen
 shotAt=now
 attempt(event,aim)
 if(mode!=='watch')confirm(event,event.wing)
}
function tab(value){
 gyro=value;queued=null
 for(const [name,on] of [['motion',gyro],['swipe',!gyro]]){
  el(name).classList.toggle('on',on);el(name).setAttribute('aria-pressed',String(on))
 }
 el('motionTools').hidden=!gyro
}
function disable(text=swipeGuide){
 permit++;cancel();clearTimeout(timer);clearTimeout(feedback);msg=''
 removeEventListener('devicemotion',motion)
 tab(false);el('guide').textContent=text;paint()
}
function calibrate(){
 clearTimeout(timer);clearTimeout(feedback);cancel();wrist.neutral();msg='';warm=used=shotAt=pulse=0
 el('guide').textContent='Flick gently to swing. No press needed after calibration. Hold a spot to aim. Keep a secure grip and avoid full swings.'
 timer=setTimeout(()=>disable('No stable motion signal. Swipe to play or try motion again while holding still.'),6300)
 paint()
}
el('swipe').onclick=()=>disable()
el('center').onclick=calibrate
el('hand').onclick=()=>{
 wrist.hand*=-1;el('hand').textContent=wrist.hand===1?'Right hand':'Left hand';calibrate()
}
el('motion').onclick=async()=>{
 if(gyro)return
 const k=++permit
 try{
  const Motion=globalThis.DeviceMotionEvent
  if(!Motion||!isSecureContext)throw Error()
  if(typeof Motion.requestPermission==='function'&&await Motion.requestPermission()!=='granted')throw Error()
  if(k!==permit||!paired)return
  tab(true);calibrate()
  addEventListener('devicemotion',motion)
 }catch{if(k===permit)disable('Motion unavailable. You can keep playing with swipes.')}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){cancel();if(gyro)disable('Motion paused. Tap Wrist motion to recalibrate.')}
 else lock()
})
addEventListener('pagehide',end)
addEventListener('blur',cancel)
addEventListener('orientationchange',()=>{if(gyro)calibrate()})
