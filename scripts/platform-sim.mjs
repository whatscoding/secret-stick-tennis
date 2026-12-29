// Compare actual outcomes. Anchor locations are fractions of the viewport,
// stroke distances are CSS pixels, and each run follows the same physical time.
import {allShapes,testSwipe} from './mirror-sim.mjs'
import {roster} from '../src/roster.js'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const devices=[
 ['mouse',1440,900],['touch',390,844],['touch',844,390],['pen',1024,768]
]
export function acrossDevices(o){
 const err=[],runs=[]
 let spread=0
 for(const [device,width,height] of devices){
  const t=testSwipe({...o,device,width,height})
  if(!t.flight||!t.g){err.push('miss-'+width);continue}
  const {g,flight:f,contact:c}=t
  const vals=[t.aim.x,t.aim.z,g.brush,g.arc,g.dx,g.tempo,g.power,f.aim.x,f.aim.z,f.mph,f.rpm,f.twist,f.curve,f.x1,f.z1,t.intercept,c.height]
  const flags=[g.type,t.shot,c.kind,c.wing,t.stroke,t.bounced,c.volley,c.driveVolley,c.timing,t.request]
  const start=runs[0]
  if(vals.some(v=>!Number.isFinite(v)))err.push('value')
  if(start){
   if(flags.some((v,i)=>v!==start.flags[i]))err.push('change-'+width)
   if(vals.some((v,i)=>Math.abs(v-start.vals[i])>1e-6))err.push('physics-'+width)
   spread=Math.max(spread,Math.hypot(start.f.x1-f.x1,start.f.z1-f.z1))
  }
  runs.push({flags,vals,f,c,t})
 }
 return {err,runs,spread}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const tally={cases:0,swings:0,ground:0,air:0,driveVolley:0,smash:0,return:0,worst:0}
 const failures={},examples=[]
 const full=process.argv.includes('--full')
 const routes=[[14,'net'],[14,'forward'],[14,''],[0,''],[4,'net'],[6,'forward'],[8,''],[10,'']]
 for(let id=0;id<roster.length;id++)for(const [lesson,move] of routes)for(const feed of [-1,1])for(const seat of [0,1])for(const dir of [-1,1])for(const i of full?[0,1,2,3,4,5,6,7,8,9,10,11]:[2,5,10]){
  const shape=allShapes[i],hz=[30,60,125,240][(id+lesson+i)%4]
  const o={id,seat,feed,dir,lesson,move,shape,hz,x:dir===1?.365:.635,seed:66+id+lesson}
  const {runs,err,spread}=acrossDevices(o)
  const {c,t}=runs[0]||{}
  tally.cases++;tally.swings+=devices.length;tally.worst=Math.max(tally.worst,spread)
  if(c){
   const air=!!(lesson===8||lesson===10||lesson===14&&move)
   if(air!==!!c.volley||air===!!t.bounced)err.push('bounce')
   if(lesson===14&&move&&[1,2,6].includes(i)&&!c.driveVolley)err.push('drive')
   if(lesson===14&&move&&[0,5,10].includes(i)&&t.stroke!=='volley')err.push('compact')
   if(c.wing!==t.hand*feed&&lesson!==6)err.push('side')
   if(lesson===10&&t.stroke!=='smash')err.push('smash')
   if(lesson===4||lesson===6)tally.return+=devices.length
   tally[air?'air':'ground']+=devices.length
   if(c.driveVolley)tally.driveVolley+=devices.length
   if(t.stroke==='smash')tally.smash+=devices.length
  }
  for(const key of err){
   failures[key]=(failures[key]||0)+1
   if(examples.length<6&&!examples.some(e=>e.key===key))examples.push({key,o,flags:runs.map(r=>r.flags.join('/')),power:t?.g?.power})
  }
 }
 console.log(tally,failures,examples)
 if(process.argv.includes('--verify'))assert.deepEqual(failures,{})
}
