// Repeat the same feed with two takebacks. Real controls, actor, shot
// selection and flight solver. No forced side or contact in the simulation.
import {mouse,send} from './stroke-input.mjs'
import {roster} from '../src/roster.js'
import {Match,STEP} from '../src/match.js'
import {inputFromSeat} from '../src/wire.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export function exchange({id=6,side=1,lesson=1,height=900,seed=106,hz=120,pull=58,kind='top',wait=.098,pause=.13,auto=true,wire=false,release=.081,duration=.165,lead=null,anchor=.48}={}){
 const m=new Match({mode:'solo',auto,players:[id,(id+3)%11,(id+4)%11,(id+5)%11],drill:'tactics',lesson,seed})
 const ctrl=mouse(m,height),p=m.me,q=p.plan
 const begin=q.t-release-duration
 const start=lead!==null?Math.max(.016,q.t-lead):Math.max(.01,Math.min(wait,begin-pause-.102))
 const back=Math.min(start+.102,begin)
 const events=[],x0=innerWidth*anchor,y0=innerHeight*.342
 function push(type,t,x,y){
  events.push({type,timeStamp:t*1000,pointerType:'mouse',pointerId:1,button:0,clientX:x+x0,clientY:y+y0,
   target:{closest(){return null}},preventDefault(){}})
 }
 push('pointerdown',0,0,0)
 for(let i=1;i<=7;i++)push('pointermove',start+(back-start)*i/7,side*pull*i/7,0)
 const n=Math.max(3,Math.round(duration*hz))
 const rise=kind==='slice'?-61:kind==='top'?72:0
 for(let i=1;i<=n;i++){
  const t=i/n
  push(i===n?'pointerup':'pointermove',begin+t*duration,side*(pull-t*108),-rise*t+.31*rise*Math.sin(t*Math.PI))
 }
 let input,blocked=false,prepared=0,peak=0,step=0,g,aim
 const initial=q.wing
 for(let frame=1;frame<390&&p.plan&&m.active===p;frame++){
  const now=frame*1000*STEP
  while(events.length&&events[0].timeStamp<=now)send(ctrl,events.shift())
  input=ctrl.read(m,now)
  if(input[0].gesture){g=input[0].gesture;aim=input[0].aim}
  const x=p.x,z=p.z
  m.step(STEP,wire?input.map((o,i)=>inputFromSeat(o,i)):input);ctrl.consume()
  peak=Math.max(peak,Math.abs(p.readyWing));step=Math.max(step,Math.hypot(p.x-x,p.z-z))
  if(!prepared&&g?.setSide)prepared=m.clock
  blocked=q.blocked
 }
 return {m,p,q,initial,prepared,blocked,step,peak,g,aim,stroke:p.swing?.stroke,wing:p.swing?.wing,shot:m.flight?.shot}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const tally={trials:0,sets:0,switched:0,kept:0,fallback:0,lost:0,incorrect:0,spin:0,aim:0,maxStep:0}
 const fails=[]
 for(let id=0;id<11;id++)for(let side of [-1,1])for(let lesson of [0,1,2,3,4,5,6,7,8,9,10,11])for(let kind of ['top','flat','slice'])for(let hz of [30,60,125,500]){
  const o={id,side,lesson,kind,hz,height:hz===30?360:hz===125?1080:840,pull:hz===30?32:hz===60?42:hz===125?67:98,wire:hz===60||hz===125}
  const {p,q,initial,prepared,blocked,step,peak,g,aim,stroke,wing,shot}=exchange(o)
  tally.trials++
  tally.maxStep=Math.max(tally.maxStep,step)
  if(aim&&Math.abs(aim.x-(o.anchor??.48-.5)/.354)>1e-5)tally.aim++
  if(g?.type!==kind)tally.spin++
  if(lesson===10){assert.equal(g?.setSide,undefined);assert.equal(stroke,'smash');continue}
  if(g?.setSide===side)tally.sets++
  if(!stroke){tally.lost++;if(fails.length<6)fails.push(o);continue}
  if(blocked)tally.fallback++
  else if(wing!==roster[id].hand*side){
   tally.incorrect++
   if(fails.length<6)fails.push({...o,wing})
  }else if(initial===wing)tally.kept++
  else tally.switched++
 }
 console.log(tally,fails)
 if(process.argv.includes('--verify')){
  assert.equal(tally.sets,tally.trials*11/12)
  assert(tally.switched>430)
  assert(tally.maxStep<.052)
  for(let key of ['spin','incorrect','lost','aim'])assert.equal(tally[key],0,key)
 }
}
