import {MarketAudio} from './market-audio.js'
import {impactAt,landingAt,cut} from './finishers.js'
// One gain bus per mix group. Audio starts only after the first user gesture.
// Decode embedded bytes locally so opening the HTML with file:// works offline.
export const station=[
 ['Bên kia lưới','Vietnamese','Hey, next court! Ball coming your way. Turn it up!'],
 ['코트 위의 리듬','Korean','Ready, next court? Here comes the music!'],
 ['借个球','Mandarin','Hey, neighbors, could you grab that ball? Thanks!'],
 ['ナイスサーブ','Japanese','Nice serve, neighbors! Up next…']
]
export class Mixer{
 constructor(pref){
  this.pref=pref
  this.selected='pulse'
  this.buffers={}
  this.tracks={}
  this.mellow=false
  this.last=0
  this.hidden=false
  this.radioIndex=0;this.local=[];this.badTracks=0;this.courtSide=1
 }
 unlock(){
  if(this.context){
   if(this.context.state!=='running')this.context.resume().catch(()=>{})
   return
  }
  if(!window.AudioContext&&!window.webkitAudioContext)return
  try{
   const ctx=this.context=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
   this.main=ctx.createGain()
   this.fx=ctx.createGain()
   this.music=ctx.createGain()
   this.fx.connect(this.main)
   this.bed=ctx.createGain()
   this.bed.gain.value=this.talking?.5:1
   this.music.connect(this.bed);this.bed.connect(this.main)
   const ceiling=ctx.createDynamicsCompressor()
   ceiling.threshold.value=-9;ceiling.knee.value=8;ceiling.ratio.value=6
   this.main.connect(ceiling);ceiling.connect(ctx.destination)
   this.update()
   for(let name of ['strike','brush','bounce','power','scuff','shoe','ignite','tyrant','crack','fracture']){
    if(!GAME_ASSETS[name])continue
    const raw=atob(GAME_ASSETS[name].split(',')[1])
    const data=Uint8Array.from(raw,x=>x.charCodeAt(0))
    ctx.decodeAudioData(data.buffer).then(b=>this.buffers[name]=b).catch(()=>{})
   }
   for(const id of ['pulse','rush','river']){
    const el=new Audio()
    el.preload='none';el.loop=id!=='river'
    if(id!=='river'&&GAME_ASSETS[id])el.src=GAME_ASSETS[id]
    const gain=ctx.createGain()
    gain.gain.value=0
    ctx.createMediaElementSource(el).connect(gain)
    this.tracks[id]={el,gain}
    if(id==='river'){
     // One outdoor speaker. Keep the music under the impact cues even
     // during a crossfade from the title music.
     const bus=this.park=benchSpeaker(ctx,gain,this.music)
     this.speaker=bus.pan
     el.onended=()=>{if(this.selected==='river')this.nextTrack()}
     el.onplaying=()=>{this.badTracks=0}
     el.onerror=()=>{
      if(this.selected!=='river')return
      if(!this.local.length){this.onRadioError?.('Court audio unavailable');return}
      if(++this.badTracks>=this.local.length){
       this.replacePlaylist([])
       this.onRadioError?.('Can’t play these files. Switched to the park mix.')
      }else this.nextTrack()
     }
    }else gain.connect(this.music)
   }
   this.track(this.selected)
   ctx.resume().catch(()=>{})
  }catch(e){console.warn('Sound setup unavailable',e)}
 }
 set(param,value,speed=.03){
  if(!param||!this.context)return
  const t=this.context.currentTime
  param.cancelScheduledValues(t)
  param.setTargetAtTime(value,t,speed)
 }
 update(){
  if(!this.main)return
  this.set(this.main.gain,this.pref.mute||this.hidden?0:.88)
  this.set(this.fx.gain,this.pref.sfx/10)
  this.market?.update()
  this.set(this.music.gain,(this.pref.music/10)*(this.selected==='river'?(this.pref.radio===false?0:this.mellow?.105:.225):this.mellow?.087:this.selected==='market'?.269:this.selected==='rush'?.33:.42),.18)
 }
 get song(){
  return this.local.length?[this.local[this.radioIndex]?.title||'Your playlist','Local file','']:station[this.radioIndex]
 }
 // Only local File objects accepted by the browser. Nothing is uploaded,
 // exported into the game, or written to the saved profile.
 replacePlaylist(files){
  this.local.forEach(x=>URL.revokeObjectURL(x.url))
  this.local=Array.from(files).filter(x=>x instanceof File&&(x.type.startsWith('audio/')||/\.(m4a|aac|wav|ogg|flac|mp3)$/i.test(x.name))).map(x=>({url:URL.createObjectURL(x),title:x.name.replace(/\.[^.]+$/,'')}))
  this.badTracks=0;this.radioIndex=0
  this.loadRadio()
 }
 nextTrack(direction=1){
  const n=this.local.length||station.length
  this.radioIndex=(this.radioIndex+direction+n)%n
  this.loadRadio()
 }
 loadRadio(){
  const t=this.tracks.river
  if(t){
   t.el.src=this.local.length?this.local[this.radioIndex].url:GAME_ASSETS['river'+this.radioIndex]
   if(this.selected==='river'&&!this.hidden)t.el.play().catch(()=>{})
  }
  this.onRadioChange?.()
 }
 face(side,camera){
  if(!this.park)return
  const location=speakerPosition(side,camera)
  this.courtSide=side
  // Don't reschedule automations for tiny fluctuations in head position.
  for(const [key,param,tolerance] of [['pan',this.speaker?.pan,.012],['gain',this.park.distance.gain,.006],['hz',this.park.lp.frequency,28]]){
   if(Math.abs(location[key]-(this.park[key+'Target']??-999))>tolerance){
    this.park[key+'Target']=location[key]
    this.set(param,location[key],.16)
   }
  }
 }
 speech(active){
  if(this.talking===active)return
  this.talking=active
  this.set(this.bed?.gain,active?.5:1,active?.056:.34)
 }
 track(title){
  this.selected=title
  if(title==='market'&&this.context&&!this.market)this.market=new MarketAudio(this)
  this.market?.setActive(title==='market'&&!this.hidden)
  for(const [id,b] of Object.entries(this.tracks)){
   clearTimeout(b.timer)
   if(id===title&&!this.hidden){
    if(id==='river'&&!b.el.getAttribute('src'))this.loadRadio()
    else b.el.play().catch(()=>{})
    this.set(b.gain.gain,1,.29)
   }else{
    this.set(b.gain.gain,0,.12)
    b.timer=setTimeout(()=>{if(id!==this.selected||this.hidden)b.el.pause()},680)
   }
  }
  this.update()
 }
 soften(yes){this.mellow=yes;this.update()}
 visible(yes){this.hidden=!yes;this.track(this.selected)}
 sound(name,gain=1,rate=1,pan=0,delay=0){
  const b=this.buffers[name],ctx=this.context
  if(!b||this.pref.mute||!this.pref.sfx||this.hidden||!ctx)return
  const s=ctx.createBufferSource(),v=ctx.createGain()
  s.buffer=b;s.playbackRate.value=rate
  v.gain.value=gain
  s.connect(v)
  if(ctx.createStereoPanner){
   const stereo=ctx.createStereoPanner();stereo.pan.value=Math.max(-1,Math.min(1,pan))
   v.connect(stereo);stereo.connect(this.fx)
  }else v.connect(this.fx)
  s.start(ctx.currentTime+delay)
 }
 // Extremely short pitch sweeps for menus, contact ticks and impact weight.
 zip(from,to,duration,level,start=0,shape='sine'){
  const ctx=this.context
  if(!ctx||!this.fx||!this.pref.sfx||this.pref.mute||this.hidden)return
  const t=ctx.currentTime+start,src=ctx.createOscillator(),v=ctx.createGain()
  src.type=shape;src.frequency.setValueAtTime(from,t);src.frequency.exponentialRampToValueAtTime(to,t+duration)
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(level,t+.004)
  v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  src.connect(v);v.connect(this.fx);src.start(t);src.stop(t+duration+.01)
 }
 finish(win){
  // Sync a short swish and impact to the two parts of the results reveal.
  // Reopening the panel after a replay doesn't trigger them a second time.
  this.sound('brush',.22,win?.93:.68,-.18)
  this.zip(win?244:186,win?45:28,.32,.27,.19)
  this.sound('power',win?.46:.32,win?.84:.61,0,.203)
 }
 ui(what){
  if(what==='focus'){
   const t=performance.now()
   if(t-this.last>65)this.zip(1150,490,.05,.043)
   this.last=t
  }else if(what==='back')this.zip(625,160,.137,.12)
  else if(what==='start'){this.sound('power',.75,.95);this.zip(185,34,.21,.44)}
  else if(what==='pick'){this.sound('brush',.32,1.4);this.zip(280,1160,.124,.116)}
  else{this.zip(510,1060,.094,.127);this.zip(210,46,.087,.24)}
 }
 // Drive the hit and the bounce off the same clock as the frame on
 // screen. On a slow phone or after a pause the sound must wait for it.
 signatureClock(m){
  const cues=this.cues
  if(!cues?.length)return
  const beat=m&&cut(m)
  if(!beat){this.cues=null;return}
  const t=beat.t+(beat.walk?landingAt:0)
  while(cues.length&&t+.014>=cues[0][0]){
   const [at,kind,args]=cues.shift()
   if(t-at<.157)this[kind](...args,Math.max(0,at-t))
  }
 }
 notify(e){
  const p=e.p,pan=(p?.x||e.x||0)*.115,vol=p?.side===-1?.72:1
  const r=.946+Math.random()*.113
  switch(e.name){
   case 'toss':this.sound('scuff',1.25,.97,pan);break
   case 'power':this.zip(1120,1990,.113,.118);break
   case 'dash':this.sound('shoe',.58,r,pan);break
   case 'brake':this.sound('scuff',1.97,r,pan);break
   case 'bounce':this.sound('bounce',1.31,r*.73,pan);this.zip(193,77,.086,.18);break
   case 'hit':case 'release':{
    if(this.market?.active)this.market.impact()
    if(this.selected==='river'&&this.park){
     const v=this.park.impact.gain,t=this.context.currentTime
     this.set(v,.73,.008)
     v.setTargetAtTime(1,t+.057,.085)
    }
    if(e.f.signature){
     this.sound('ignite',.73,1,pan)
     this.zip(142,39,.39,.25)
     const deep=e.f.trait==='Heavy Traffic'
     const cut=['Knife Edge','Twin Rail','Line Cutter'].includes(e.f.trait)
     this.cues=[
      [.34,'sound',['brush',.40,.65,pan]],
      ...(deep||cut?[[deep?.54:.69,'sound',['tyrant',deep?.54:.31,deep?.61:.79,pan]]]:[]),
      [impactAt-.23,'zip',[285,51,.191,.21]],
      [impactAt-.104,'sound',['crack',.94,1,pan]],
      [impactAt-.013,'sound',['power',.76,.78,pan]],
      [impactAt,'sound',['strike',.77,1.16,pan]],
      [impactAt,'zip',[206,29,.353,.49]],
      [impactAt+.225,'sound',['brush',.64,.68,pan]],
      [landingAt-.103,'sound',['fracture',.86,1,-pan]]
     ]
     break
    }
    const star=e.name==='release',drive=e.f.trait==='Heavy drive'&&e.f.mph>63,weight=e.feedback==='Perfect'||star||e.stroke==='smash'||drive
    const brush=['top','drop','slice','lob'].includes(e.f.shot)
    this.sound(weight?'power':brush?'brush':'strike',vol*(weight?1.16:1.32),r*(star?.805:drive?.831:e.f.shot==='drop'?1.11:1),pan)
    this.zip(star?183:216,32,star?.36:weight?.23:.132,vol*(weight?.51:.27))
    if(star)this.sound('strike',.83,.72,pan,.07)
    if(drive)this.sound('strike',.71*vol,.751,pan,.026)
    if(weight)this.zip(1250,560,.13,.079,.046,'triangle')
    break
   }
   case 'point':
    if(this.market?.active)this.zip(1962,1960,.109,.046,.405)
    this.sound('scuff',.74,r*.9,pan,.05)
    if(e.winner)this.sound('power',.66,.73,0,.28)
    this.zip(152,40,.37,.36);break
   case 'broken':case 'fault':this.zip(145,50,.21,.21,0,'triangle');break
   case 'target':if(e.good)this.zip(970,2080,.19,.152);break
   case 'empty':this.zip(189,79,.09,.119);break
  }
 }
}


// Coordinates match the portable stereo on the bench in stadium.js.
// The first-person listener follows the head. Other views use the camera.
export function speakerPosition(side,camera){
 if(!camera)return {pan:side*.45,gain:1,hz:3550}
 const a=camera.matrixWorld.elements
 const dx=9.723-a[12],dy=.632-a[13],dz=5.2-a[14]
 const d=Math.max(1,Math.hypot(dx,dy,dz))
 return {pan:.64*(dx*a[0]+dy*a[1]+dz*a[2])/d,
  gain:Math.min(1.13,Math.max(.65,Math.pow(12/d,.42))),
  hz:Math.max(2600,Math.min(4030,4090-46*d))}
}
export function benchSpeaker(ctx,source,out){
 const hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter()
 hp.channelCountMode='explicit';hp.channelCount=1
 hp.type='highpass';hp.frequency.value=205;hp.Q.value=.58
 lp.type='lowpass';lp.frequency.value=3550;lp.Q.value=.54
 const impact=ctx.createGain(),distance=ctx.createGain()
 const pan=ctx.createStereoPanner?.()
 source.connect(hp);hp.connect(lp);lp.connect(distance);distance.connect(impact)
 if(pan){pan.pan.value=.45;impact.connect(pan);pan.connect(out)}else impact.connect(out)
 // A quiet, short return from the other side of the courts.
 const tap=ctx.createDelay(.1),reflection=ctx.createGain()
 tap.delayTime.value=.047;reflection.gain.value=.082
 impact.connect(tap);tap.connect(reflection);reflection.connect(out)
 return {pan,impact,distance,hp,lp}
}
