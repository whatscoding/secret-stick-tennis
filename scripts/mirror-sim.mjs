// Send, on both ends of the court, two otherwise identical mouse strokes.
// Compare the *outgoing* flight, not just the gesture's name in the HUD.
import {shapes,gesture,mouse,send} from './stroke-input.mjs'
import {Match,STEP} from '../src/match.js'
import {lessons} from '../src/lessons.js'
import {inputFromSeat} from '../src/wire.js'
import {matchFlight} from '../src/dynamics.js'
import {roster} from '../src/roster.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export const allShapes=[...shapes,['drop','feather',201,.245,-.34,0]]
export function testSwipe({id=0,seat=0,feed=1,lesson=0,dir=1,shape=shapes[1],hz=125,height=900,release=.102,pause=0,wobble=.78,x=.398,seed=32,device='mouse',width=null,move='',auto=true}={}){
 const d=roster[id],players=seat?[(id+4)%11,id]:[id,(id+4)%11]
 const m=new Match({players,humans:[seat],auto,seed})
 const p=m.actors[seat],other=m.actors[seat^1],s=p.side
 const l=lessons[lesson],serve=l.shot==='serve'
 const from={x:l.from[0]*s*feed,y:l.from[1],z:l.from[2]*s},to={x:l.to[0]*feed*s,z:l.to[1]*s}
 Object.assign(p,{x:l.start[0]*feed*s,z:l.start[1]*s,net:!!l.net,homeX:0,homeZ:(l.net?3.46:12.48)*s})
 Object.assign(other,{x:from.x,z:from.z,net:false,homeX:0,homeZ:-12.13*s})
 m.server=other.slot;m.receiver=seat;m.lane=Math.sign(to.x);m.ball={...from}
 const f=matchFlight({meanPace:false,from,to,side:-s,slot:other.slot,shot:l.shot,rpm:l.rpm,curve:l.curve*feed,mph:l.mph,twist:(l.twist||0)*feed,serve,box:m.lane,doubles:false})
 f.contact={feed:true,serve,second:false,kind:l.shot,wing:1,pressure:0,height:from.y,timing:'Feed',quality:1,stamina:1,cue:''}
 m.swing(other,serve?'serve':'forehand','',f)
 // Each browser sees its own player at the near end. The public wire
 // rotates the aim and keeps the gesture relative to that seat.
 const client=Object.create(m,{me:{value:p},active:{get:()=>m.active===p?{human:0}:other}})
 if(move==='net'||move==='forward'){
  const commands=[]
  commands[seat]=inputFromSeat(move==='net'?{position:true}:{z:-1,stick:true},seat)
  m.step(STEP,commands)
 }
 const ctrl=mouse(client,height),seq=gesture(shape,{y:shape[0]==='drop'?.827:.407,x,hz,height,dir,pause,wobble,seed})
 const start=Math.max(2,(m.indicator-release)*1000-seq.at(-1).timeStamp)
 ctrl.app.swipeOn=ctrl.app.touchOn=device!=='mouse'
 const xShift=((width??innerWidth)-innerWidth)*x
 if(width)globalThis.innerWidth=width
 for(const ev of seq){ev.clientX+=xShift;ev.pointerType=device;ev.timeStamp+=start}
 let request=false,g,aim
 for(let frame=1;frame<380&&m.phase==='live'&&m.rally===1;frame++){
  const now=frame*1000*STEP
  while(seq.length&&seq[0].timeStamp<=now)send(ctrl,seq.shift())
  const input=ctrl.read(client,now)[0]
  if(input.gesture?.setSide)request=true
  if(input.release){g=input.gesture;aim=input.aim}
  const local=[]
  if(move==='forward'&&frame<25){input.z=-1;input.stick=true}
  local[seat]=inputFromSeat(input,seat)
  m.step(STEP,local);ctrl.consume()
 }
 const out=m.rally>1?m.flight:null
 return {g,aim,request,wing:p.swing?.wing,hand:d.hand,shot:out?.shot,kind:out?.contact?.kind,stroke:p.swing?.stroke,
   contact:out?.contact,flight:out,volley:!!l.net,bounced:f.bounced,incoming:f,intercept:f.time,foot:p.z}
}
export function compareSides(o){
 const a=testSwipe({...o,dir:1}),b=testSwipe({...o,dir:-1})
 const err=[]
 let drift
 if(!a.flight||!b.flight)err.push('miss')
 else{
  const {flight:x}=a,{flight:y}=b
  const delta=(v,w)=>Math.abs(v-w)>1e-5
  if(a.kind!==o.shape[0]||b.kind!==a.kind||b.stroke!==a.stroke||a.shot!==b.shot)err.push('stroke')
  if(a.wing!==b.wing||a.wing!==a.hand*o.feed)err.push('wing')
  if(delta(x.rpm,y.rpm)||delta(x.curve,y.curve)||delta(x.twist,y.twist))err.push('spin')
  if(delta(x.aim.x,y.aim.x)||delta(x.aim.z,y.aim.z))err.push('aim')
  if(!a.g||!b.g||delta(a.g.power,b.g.power)||x.mph!==y.mph)err.push('power')
  if(a.request||b.request)err.push('takeback')
  drift=Math.hypot(x.x1-y.x1,x.z1-y.z1)
  if(drift>.0001)err.push('bounce')
 }
 return {err,drift,a,b}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const tally={pairs:0,swings:0,forehand:0,backhand:0,volley:0,serveReturn:0,worst:0}
 const failures={},examples=[]
 const full=process.argv.includes('--full')
 for(let id=0;id<roster.length;id++)for(const lesson of [0,4,8])for(const feed of [-1,1])for(const seat of [0,1])for(const shape of allShapes)for(const hz of full?[30,60,125,500]:[125]){
  const o={id,lesson,feed,seat,shape,hz,pause:hz===500?137:0,height:hz===30?360:hz===500?1080:820,seed:310+id+lesson,x:seat?.615:.385}
  const {a,b,drift,err}=compareSides(o)
  tally.pairs++;tally.swings+=2;tally.worst=Math.max(drift||0,tally.worst)
  if(lesson===8)tally.volley+=2
  if(lesson===4)tally.serveReturn+=2
  tally[a.wing===1?'forehand':'backhand']+=2
  for(const key of err){
   failures[key]=(failures[key]||0)+1
   if(examples.length<5&&!examples.some(e=>e.issue===key))examples.push({issue:key,o,a:[a.kind,a.wing,a.g?.power],b:[b.kind,b.wing,b.g?.power]})
  }
 }
 console.log(tally,failures,examples)
 if(process.argv.includes('--verify')){
  assert.deepEqual(failures,{})
  assert.equal(tally.forehand,tally.backhand)
 }
}
