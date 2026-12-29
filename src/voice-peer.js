import {VoiceBuffer} from './voice-relay.js'

// One audio-only WebRTC connection per pair of players. A stable ordering
// selects a single caller even if both people opt in at the same instant.
// Only the secure room relay may carry voice if a direct call fails.
export class VoicePeer{
 constructor(room,id){
  this.room=room;this.id=id;this.from=room.self.id
  this.caller=this.from<id
  this.seq=0;this.failures=0;this.queue=Promise.resolve()
  this.state='Connecting';this.quiet=false
 }
 send(kind,fields={}){
  this.room.friends.send({t:'signal',kind,from:this.from,to:this.id,seq:this.seq,...fields})
 }
 enqueue(fn){
  this.queue=this.queue.then(async()=>{
   if(!this.closed&&!this.relay)await fn()
  }).catch(()=>this.retry())
 }
 start(){
  if(this.room.relay.available){
   if(typeof RTCPeerConnection!=='function'){this.switchToRelay();return}
   this.deadline=setTimeout(()=>{if(this.state!=='Connected')this.switchToRelay()},5300)
  }
  if(this.caller)this.enqueue(()=>this.offer())
 }
 switchToRelay(notify=true){
  if(!this.room.relay.available||this.closed||this.relay)return
  this.relay=true
  clearTimeout(this.deadline)
  this.release()
  if(notify)this.send('relay',{seq:this.seq||1})
  this.meter=new VoiceBuffer(this.room,this.quiet)
  this.state='Connected'
  this.room.relay.update();this.room.paint()
 }
 async replace(){
  const pc=this.pc,sender=this.sender
  if(!pc||!sender||this.closed)return
  try{await sender.replaceTrack(this.room.track)}
  catch{if(pc===this.pc)this.retry()}
 }
 connection(seq){
  this.release()
  this.seq=seq;this.state='Connecting'
  const pc=this.pc=new RTCPeerConnection({iceServers:[]})
  this.ice=[];this.sent=false
  pc.onicecandidate=({candidate})=>{
   if(pc!==this.pc||!candidate)return
   if(this.sent)this.send('ice',{candidate})
   else this.ice.push(candidate)
  }
  pc.ontrack=({track})=>{
   if(pc!==this.pc||track.kind!=='audio')return
   this.meter?.close()
   this.meter=this.room.attach(new MediaStream([track]),true,this.quiet)
  }
  const changed=()=>{
   if(pc!==this.pc)return
   const s=pc.connectionState||pc.iceConnectionState
   if(s==='failed')this.retry(350)
   else if(s==='disconnected')this.retry(3200)
   else if(s==='connected'||s==='completed'){
    clearTimeout(this.timer);this.timer=null;this.failures=0
    this.state='Connected'
    this.room.paint()
   }
  }
  pc.onconnectionstatechange=pc.oniceconnectionstatechange=changed
  this.timer=setTimeout(()=>{this.timer=null;if(this.pc===pc)this.retry(50)},12000)
  return pc
 }
 async offer(){
  const pc=this.connection(this.seq+1)
  this.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
  await this.replace()
  if(this.pc===pc)await this.describe(pc,await pc.createOffer())
 }
 async describe(pc,description){
  if(this.pc!==pc)return
  await pc.setLocalDescription(description)
  if(this.pc!==pc)return
  this.send(description.type,{sdp:description.sdp})
  this.sent=true
  for(const candidate of this.ice)this.send('ice',{candidate})
  this.ice=[]
 }
 receive(msg){
  if(msg.kind==='relay'){this.switchToRelay(false);return}
  this.enqueue(async()=>{
   if(msg.kind==='offer'&&!this.caller&&msg.seq>this.seq){
    const pc=this.connection(msg.seq)
    await pc.setRemoteDescription({type:'offer',sdp:msg.sdp})
    if(pc!==this.pc)return
    const t=pc.getTransceivers()[0]
    t.direction='sendrecv';this.sender=t.sender
    await this.replace()
    if(pc===this.pc)await this.describe(pc,await pc.createAnswer())
   }else if(this.pc&&msg.seq===this.seq){
    if(msg.kind==='answer'&&this.caller)await this.pc.setRemoteDescription({type:'answer',sdp:msg.sdp})
    else if(msg.kind==='ice')await this.pc.addIceCandidate(msg.candidate)
    else if(msg.kind==='retry'&&this.caller)this.retry(150)
   }
  })
 }
 retry(wait=890){
  if(this.closed||this.relay||this.state==='Retrying'||this.state==='Unavailable')return
  clearTimeout(this.timer)
  if(this.room.relay.available&&this.failures>=1){this.switchToRelay();return}
  if(++this.failures>3){
   this.release();this.state='Unavailable';this.room.paint();return
  }
  this.state='Retrying';this.room.paint()
  this.timer=setTimeout(()=>{
   if(this.closed)return
   if(this.caller)this.enqueue(()=>this.offer())
   else{
    this.send('retry')
    this.state='Connecting'
    this.timer=setTimeout(()=>this.retry(),11500)
   }
  },wait)
 }
 mute(){
  this.quiet=!this.quiet
  if(this.meter)this.meter.output.gain.setTargetAtTime(this.quiet?0:1,this.room.ctx.currentTime,.016)
 }
 release(){
  clearTimeout(this.timer)
  this.meter?.close();this.meter=null
  const old=this.pc;this.sender=null;this.pc=null
  if(old)old.close()
 }
 close(){this.closed=true;clearTimeout(this.deadline);this.release()}
}
