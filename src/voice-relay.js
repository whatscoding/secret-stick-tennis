// The optional HTTPS room can carry voice between a pair whose network
// won't pass WebRTC. This path never runs on a Wi-Fi HTTP invitation.
// 20 ms mono packets, 16 kHz. The server only forwards to named voice IDs
// already in this room. The gameplay simulation doesn't receive the audio.
const FRAME=320, ID=24
const encoder=new TextEncoder(), decoder=new TextDecoder()
const code=`
class Capture16 extends AudioWorkletProcessor {
 constructor(){
  super()
  this.dst=new Int16Array(320)
  this.i=this.phase=this.sum=this.n=0
 }
 process(inputs){
  const channel=inputs[0]?.[0]
  if(!channel)return true
  for(let i=0;i<channel.length;i++){
   this.sum+=channel[i];this.n++
   this.phase+=16000
   if(this.phase>=sampleRate){
    this.phase-=sampleRate
    this.dst[this.i++]=Math.round(Math.min(1,Math.max(-1,this.sum/this.n))*32767)
    this.sum=this.n=0
    if(this.i===320){
     this.port.postMessage({audio:this.dst,time:currentTime})
     this.i=0
    }
   }
  }
  return true
 }
}
registerProcessor("sst-voice16",Capture16)
`
export class VoiceRelay{
 constructor(voice){
  this.voice=voice
  this.available=!!(window.isSecureContext&&(globalThis.gameSite?.online||document.querySelector('meta[name="sst-relay"]')))
 }
 async update(){
  const v=this.voice
  if(!this.available)return
  const ids=[...v.peers.values()].filter(q=>q.relay&&!q.closed).map(q=>q.id)
  if(!ids.length||!v.mic||!v.local)return this.stop()
  this.to=encoder.encode(ids.join(''))
  if(this.node||this.loading)return
  const ctx=v.ctx,source=v.local.input
  this.loading=source
  try{
   if(!this.loaded){
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    try{this.loaded=ctx.audioWorklet.addModule(url);await this.loaded}
    finally{URL.revokeObjectURL(url)}
   }else await this.loaded
   if(this.loading!==source||!v.mic||v.local?.input!==source)return
   const node=this.node=new AudioWorkletNode(ctx,'sst-voice16',{numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'})
   const low=this.filter=ctx.createBiquadFilter()
   low.type='lowpass';low.frequency.value=6950;low.Q.value=-3
   this.source=source;source.connect(low);low.connect(node)
   node.port.onmessage=e=>{
    const socket=v.friends.socket
    if(node!==this.node||!v.mic||!v.joined||!v.self?.mic||document.hidden||
       socket?.readyState!==1||socket.bufferedAmount>12000||ctx.currentTime-e.data.time>.16)return
    const packet=new Uint8Array(this.to.length+2*FRAME)
    packet.set(this.to);packet.set(new Uint8Array(e.data.audio.buffer),this.to.length)
    socket.send(packet)
   }
  }catch{
   if(this.loading===source){
    this.loaded=null
    this.stop()
    v.error='Room mic unavailable. Rejoin voice in a browser with AudioWorklet support.'
    v.mute()
   }
  }finally{if(this.loading===source)this.loading=null}
 }
 accept(data){
  const v=this.voice
  if(!this.available||!v.joined||document.hidden||data.byteLength!==ID+2*FRAME)return
  const id=decoder.decode(new Uint8Array(data,0,ID)),peer=v.peers.get(id)
  if(peer?.relay&&!peer.quiet&&v.seats.some(q=>q?.id===id&&q.mic))peer.meter.push(new Int16Array(data,ID))
 }
 stop(){
  this.loading=null;this.to=null
  if(!this.node)return
  this.node.port.onmessage=null;this.node.port.close()
  this.source.disconnect(this.filter);this.filter.disconnect()
  this.source=this.node=this.filter=null
 }
}
// Queue only a few frames so a slow tab can't build a backlog of old speech.
export class VoiceBuffer{
 constructor(room,quiet){
  const ctx=this.ctx=room.ctx
  this.next=0;this.received=0
  this.meter=ctx.createAnalyser();this.meter.fftSize=1024
  this.bytes=new Float32Array(1024)
  this.output=ctx.createGain();this.output.gain.value=quiet?0:1
  this.meter.connect(this.output);this.output.connect(room.audio.main)
 }
 push(data){
  const ctx=this.ctx,t=ctx.currentTime
  if(ctx.state!=='running'||this.next-t>.145)return
  const frame=ctx.createBuffer(1,FRAME,16000),out=frame.getChannelData(0)
  for(let i=0;i<FRAME;i++)out[i]=data[i]/32768
  const segment=ctx.createBufferSource()
  segment.buffer=frame;segment.connect(this.meter)
  if(this.next<t+.004)this.next=t+.055
  segment.start(this.next)
  this.next+=frame.duration;this.received++
 }
 close(){this.meter.disconnect();this.output.disconnect()}
}
