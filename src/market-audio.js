// Audio from the ceiling speakers, using just two locally decoded mono files.
// Each entry is an offset and duration in the announcement reel. Speech is
// separate so it can wait for a changeover and duck under voice chat.
const messages=[
 [0,2.7],       // Welcome
 [4,6],         // Meat department to register nine
 [10,5],        // Lost ball in seafood
 [15,6]         // Bok choy special
]
const sequence=[0,2,3,1]
// The master contains 23 bars at 100 bpm, mono at 32 kHz. Safari's
// decodeAudioData can expose the MP3 priming samples that Chrome removes.
const loopSeconds=55.2
const encoderDelay=1105/32000
async function decode(ctx,src){
 const bytes=Uint8Array.from(atob(src.split(',')[1]),s=>s.charCodeAt(0))
 return ctx.decodeAudioData(bytes.buffer)
}
function ceilingBus(ctx,out){
 const hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),dry=ctx.createGain()
 hp.type='highpass';hp.frequency.value=188;hp.Q.value=.63
 lp.type='lowpass';lp.frequency.value=4720;lp.Q.value=.53
 hp.connect(lp);lp.connect(dry);dry.connect(out)
 // A distributed PA is diffuse, with staggered returns off the tile walls.
 for(const [delay,db,stereo] of [[.019,.147,-.58],[.039,.124,.69],[.065,.093,-.37],[.109,.051,.43]]){
  const tap=ctx.createDelay(.16),gain=ctx.createGain(),pan=ctx.createStereoPanner?.()
  tap.delayTime.value=delay;gain.gain.value=db
  lp.connect(tap);tap.connect(gain)
  if(pan){pan.pan.value=stereo;gain.connect(pan);pan.connect(out)}else gain.connect(out)
 }
 return hp
}
export class MarketAudio {
 constructor(mixer){
  this.mixer=mixer
  const ctx=this.ctx=mixer.context
  this.fader=ctx.createGain();this.fader.gain.value=0
  this.fader.connect(mixer.music)
  this.input=ceilingBus(ctx,this.fader)
  this.bgm=ctx.createGain();this.bgm.connect(this.input)
  // The paging mic has a separate speech band and slightly longer tails.
  // Two short delay lines keep the tile reflections cheap on mobile.
  this.pa=ctx.createGain()
  const talk=ctx.createBiquadFilter(),body=ctx.createBiquadFilter()
  talk.type='highpass';talk.frequency.value=316;talk.Q.value=.69
  body.type='peaking';body.frequency.value=1710;body.Q.value=.88;body.gain.value=2.8
  this.pa.connect(talk);talk.connect(body);body.connect(this.input)
  for(const time of [.053,.078]){
   const delay=ctx.createDelay(.1),tail=ctx.createGain()
   delay.delayTime.value=time;tail.gain.value=.167
   body.connect(delay);delay.connect(tail);tail.connect(this.input);tail.connect(delay)
  }
  this.pa.gain.value=1
  this.voices=[];this.active=false;this.index=0
 }
 setActive(on){
  if(on===this.active)return
  this.active=on
  this.mixer.set(this.fader.gain,on?1:0,on?.205:.033)
  if(!on){
   this.quiet()
   this.loop?.stop(this.ctx.currentTime+.18);this.loop=null
   return
  }
  this.due=this.ctx.currentTime+(this.index===0?3.1:12)
  for(const key of ['market','marketPA']){
   if(!GAME_ASSETS[key])continue
   if(!this[key])this[key]=decode(this.ctx,GAME_ASSETS[key]).catch(()=>{this[key]=null;return null})
   this[key].then(buf=>{
    if(!buf||!this.active)return
    if(key==='marketPA'){this.announcements=buf;return}
    if(this.loop)return
    const loop=this.loop=this.ctx.createBufferSource()
    loop.buffer=buf;loop.loop=true
    loop.loopStart=buf.duration>loopSeconds+.04?encoderDelay:0
    loop.loopEnd=Math.min(buf.duration,loop.loopStart+loopSeconds)
    loop.connect(this.bgm);loop.start(0,loop.loopStart)
   })
  }
 }
 quiet(){
  this.mixer.set(this.bgm.gain,1,.17)
  this.mixer.set(this.pa.gain,0,.023)
  for(const source of this.voices)source.stop(this.ctx.currentTime+.1)
  this.voices=[]
 }
 get enabled(){
  const m=this.mixer
  return this.active&&!m.hidden&&!m.mellow&&!m.pref.mute&&m.pref.music>0&&m.pref.announcements!==false
 }
 update(){
  if(this.voices.length&&!this.enabled)this.quiet()
 }
 tick(phase){
  const now=this.ctx.currentTime
  if(now<this.due||!this.enabled||!this.announcements||this.mixer.talking)return
  // A long rally or a cinematic can defer an announcement indefinitely.
  if(!['serve','break','tour','ready','wait'].includes(phase))return
  const [offset,length]=messages[sequence[this.index%sequence.length]]
  this.index++
  this.due=now+[53,46,62,48][this.index%4]
  this.mixer.set(this.bgm.gain,.34,.09)
  this.bgm.gain.setTargetAtTime(1,now+length+.39,.39)
  this.mixer.set(this.pa.gain,1,.02)
  const cue=this.ctx.createOscillator(),amp=this.ctx.createGain()
  cue.type='sine';cue.frequency.value=884
  amp.gain.setValueAtTime(0,now);amp.gain.linearRampToValueAtTime(.091,now+.012)
  amp.gain.exponentialRampToValueAtTime(.0001,now+.34)
  cue.connect(amp);amp.connect(this.pa);cue.start(now);cue.stop(now+.35)
  const source=this.ctx.createBufferSource()
  source.buffer=this.announcements;source.connect(this.pa)
  this.voices=[cue,source]
  source.onended=()=>{if(this.voices[1]===source)this.voices=[]}
  source.start(now+.394,offset,length)
 }
 impact(){
  this.mixer.set(this.fader.gain,.54,.007)
  this.fader.gain.setTargetAtTime(1,this.ctx.currentTime+.062,.094)
 }
}
