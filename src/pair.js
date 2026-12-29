import qr from 'qrcode-generator'
import {PadLink} from './pad-link.js'
import {swingLabels} from './gestures.js'
import {pickAim} from './placement.js'
import {phoneCue,returnOpen} from './timing.js'
import {inputFromSeat} from './wire.js'

const key='phone'
export class Pairing{
 constructor(app){
  this.app=app
  this.online=app.friends.online
  this.state='idle';this.g=0
  addEventListener('pagehide',()=>this.disconnect())
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.cancel();this.tick(true)}})
 }
 get connected(){return this.state==='paired'}
 refresh(){
  if(this.app.popup==='pair')this.app.refreshPopup()
  document.querySelectorAll('.pairBtn').forEach(b=>{
   b.classList.toggle('paired',this.connected)
   b.querySelector('span').textContent=this.connected?'Phone paired':'Pair phone'
  })
 }
 action(cmd,element){
  if(cmd==='pair'&&this.online){
   if(!this.connected)this.open()
   this.app.dialog('pair')
   return true
  }
  if(this.app.popup!=='pair')return false
  if(cmd==='copyPad'&&this.url){
   navigator.clipboard?.writeText(this.url).then(()=>this.app.toast('Pairing link copied'),()=>this.app.toast('Scan the code with your phone'))
  }else if(cmd==='newPad')this.open()
  else if(cmd==='dropPad'){this.disconnect();this.app.close()}
  else if(cmd==='padYes'||cmd==='padNo'){
   if(this.code&&this.code===element?.dataset.code)this.link?.send([cmd==='padYes'?'allow':'deny',this.code])
  }else return false
  return true
 }
 open(){
  this.disconnect()
  this.state='open';this.refresh()
  this.link=new PadLink(this.online,'',a=>this.receive(a),()=>{
   const paired=this.connected
   this.disconnect()
   if(paired)this.app.toast('Phone disconnected · Pair again in Settings',3700)
   if(this.app.view)this.app.view.phoneCue=null
   this.otherLag=0;this.state='lost';this.refresh()
  })
 }
 leavePanel(){
  if(!this.connected)this.disconnect()
 }
 disconnect(){
  this.cancel();this.link?.stop(true)
  if(this.app.view)this.app.view.phoneCue=null
  this.otherLag=0
  this.link=this.url=this.code=this.svg=this.snapshot=null
  this.state='idle';this.lastCmd=0;this.refresh()
 }
 receipt(kind,name='flat',n=0){
  if(this.connected)this.link.send(['receipt',this.g,kind,name,n])
 }
 onHit(e){
  if(!this.connected||e.p?.slot!==0||e.fulfill)return
  this.submitted=false
  this.receipt('hit',e.f.serve?'flat':e.f.shot,e.f.mph)
 }
 onPoint(m){
  if(!this.connected)return
  // A fault or an out ball can end a point mid-swipe. Show the call even
  // when no release made it to the screen yet. Never guess before the call.
  const result={Out:'out',Fault:'fault',Let:'let',Net:'netball','Double fault':'fault'}[m.reason]
  if(result)this.receipt(result)
  else if(this.submitted&&m.last?.slot!==0)this.receipt('miss')
  this.submitted=false
 }
 receive(v){
  const [cmd,b,g,op,kind,x,z,power,brush,tempo,arc,dx,setSide,swing]=v
  if(cmd==='waiting'&&/^[\w-]{24}$/.test(b)){
   this.state='scan';this.code=null
   this.url=location.origin+'/racket.html#'+b
   const matrix=qr(0,'M')
   matrix.addData(this.url);matrix.make()
   this.svg=matrix.createSvgTag({cellSize:5,margin:20,scalable:true})
   this.refresh();return
  }
  if(cmd==='request'&&/^\d{4}$/.test(b)){
   this.state='check';this.code=b;this.refresh();return
  }
  if(cmd==='paired'){
   this.state='paired'
   if(this.app.match&&!this.app.match.opts.connected)this.app.match.opts.auto=true
   this.url=this.code=this.svg=null;this.lastCmd=0
   this.refresh();this.tick(true);return
  }
  if(!this.connected||cmd!=='key'||b<=this.lastCmd)return
  this.lastCmd=b
  this.tick()
  if(g!==this.g||document.hidden){
   if(!document.hidden&&op==='up'&&g===this.g-1)this.receipt('late')
   return
  }
  const a=this.app,m=a.match
  if(op==='lag'){this.otherLag=x;return}
  if(op==='practice'&&this.mode==='menu'){
   this.receipt('practice',kind)
   a.toast('Phone swing · '+swingLabels[kind],920)
   return
  }
  if(!m||a.popup||!a.playing||a.replaying||a.ended)return
  if(op==='cancel'){this.cancel();return}
  if(op==='begin'&&this.mode==='intro'){a.action('skipIntro');return}
  if(['pause','result','menu','intro','bench','preview'].includes(this.mode))return
  if(op==='ignite'){a.action('ignite');return}
  if(op==='net'){a.action('route');return}
  if(!['down','up','aim'].includes(op))return
  if(!['go','set','locked','serve','toss','strike','wait'].includes(this.mode)){
   if(op==='up')this.receipt('wait')
   return
  }
  const h=a.inputs.hands[0]
  if(this.mode==='wait'){
   if(op==='down')h.out.feed=true
   return
  }
  if(op==='down'){
   if(h.down.has(key)||a.inputs.mouseArm)return
   this.base=pickAim(a,innerWidth*.5,innerHeight*.5,innerWidth,innerHeight)
   if(m.serving===m.me&&m.phase==='toss')this.base={x:m.serveAim,z:-m.serveDepth}
   h.set(key,kind,true)
   a.lastInput='mouse'
   a.inputs.mousePos=null
  }
  if(!h.down.has(key))return
  const cmdIn=inputFromSeat({gesture:{type:kind,swing,power,brush,tempo,arc,dx,setSide},aim:swing?{x,z}:this.base})
  if(!cmdIn.gesture)return
  h.down.set(key,kind);h.trigger=kind;h.drag=cmdIn.aim
  if(h.out.press)h.out.press=kind
  h.out.gesture=cmdIn.gesture;this.lastMove=performance.now()
  if(op==='up'){
   h.set(key,null,false);this.lastMove=0
   if(this.mode!=='serve'){this.submitted=true;this.receipt('swing',kind)}
  }
 }
 cancel(){
  const a=this.app,h=a.inputs.hands[0]
  this.lastMove=0
  if(!h?.down.has(key))return
  h.set(key,null,false)
  h.drag=h.out.press=h.out.release=h.out.gesture=null
  h.out.cancel=true;a.inputs.buffer[0]=null
 }
 tick(force=false){
  if(!this.connected)return
  const a=this.app,m=a.match,p=m?.me
  const cue=m?phoneCue(m,this.link?.lag,this.otherLag):null
  if(a.view)a.view.phoneCue=a.playing&&m&&!a.replaying?cue:null
  let mode='menu'
  if(a.playing&&m){
   if(a.ended)mode='result'
   else if(a.replaying||m.last?.signature)mode='preview'
   else if(document.hidden||a.popup)mode='pause'
   else if(m.opts.connected&&!a.friends.acceptsPlay)mode='bench'
   else if(a.intro)mode='intro'
   else if(m.phase==='break'||m.phase==='fault')mode='score'
   else if(m.waiting)mode='wait'
   else if(m.phase==='serve'||m.phase==='toss')mode=m.serving===p?m.phase:'watch'
   else if(m.phase==='live'&&m.active===p){
    const eta=m.indicator
    const present=returnOpen(m,p)&&eta<cue.rally
    mode=p.charge&&!p.charge.held?'locked':present?'go':'set'
   }
   else mode='watch'
  }
  // The phone sees the far end of a relay. Only advance the *cue*.
  // The simulation still decides timing, reach and shot quality.
  if(mode==='toss'&&m.serveStep>=cue.serve)mode='strike'
  const keyPhase=mode==='go'||mode==='locked'?'set':mode==='toss'||mode==='strike'?'serve':mode
  if(m!==this.forMatch||keyPhase!==this.keyPhase||force){
   this.forMatch=m;this.keyPhase=keyPhase;this.g++;this.submitted=false
   this.cancel()
  }
  if(this.lastMove&&performance.now()-this.lastMove>1800)this.cancel()
  this.mode=mode
  const hud=[this.g,mode,p?.stars||0,!!p?.armed,p?.d?.hand??1,!!p?.plan?.high]
  const snapshot=hud.join('/')
  if(snapshot===this.snapshot)return
  this.snapshot=snapshot
  this.link.send(['hud',...hud])
 }
}
