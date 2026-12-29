// Measure the actual rendered pose during a live serve. Use the lower
// surface of the shoe, not the height of the hip or animation clock.
import {pathToFileURL} from 'node:url'
import {Matrix4,Vector3} from 'three'
import {Match,STEP} from '../src/match.js'
import {poseState} from '../src/replay.js'
import {positionBody} from '../src/skeleton.js'
import {roster} from '../src/roster.js'
import {B,JOINTS} from '../src/model.js'
import {splitDelay} from '../src/split.js'

export function splitCheck(id,second=false,cpu=false,seed=71){
 const m=new Match({format:'quick',aiOnly:cpu,mode:'solo',auto:true,players:[id,(id+3)%11],seed})
 m.score.pts[0]=1
 m.reset(second)
 const p=m.me,rig=Array.from({length:JOINTS},()=>new Matrix4())
 const frames=[]
 let start=null
 for(let k=0;k<540;k++){
  m.step(STEP)
  if(m.phase==='live'&&start===null)start=k
  if((start!==null&&k>start+42)||m.phase==='break'||m.phase==='fault')break
  if(m.phase!=='live'&&!(m.phase==='toss'&&m.serveStep>.34))continue
  const {sc}=positionBody(p,poseState(m),rig)
  const shoe=j=>Math.min(...[[.089,.079],[.086,.141],[.07,.186],[.076,-.057]].map(([y,z])=>
   new Vector3(0,-y,-z).applyMatrix4(rig[B.foot+j]).y*sc))
  const soles=[shoe(0),shoe(1)]
  // Follow the same forefoot marker across consecutive frames in world space.
  const feet=[0,1].map(j=>{
   const f=new Vector3(0,-.086,-.141).applyMatrix4(rig[B.foot+j])
   return new Vector3(p.x+p.side*p.d.hand*f.x*sc,f.y*sc,p.z+p.side*f.z*sc)
  })
  const hip=rig[B.hips].elements[13]*sc
  frames.push({k,hip,soles,feet,lower:Math.min(...soles),upper:Math.max(...soles),split:p.split,absorb:p.absorb,
   speed:Math.hypot(p.vx,p.vz),x:p.x,z:p.z})
 }
 const track=frames.map(f=>({...f,t:(f.k-start)*STEP})).filter(f=>f.t>=-.3)
 const push=track.find(f=>f.speed>.035)
 const air=track.filter(f=>f.lower>.002&&f.t<.151)
 const land=air.at(-1)?.t+STEP
 const waist=(a,b)=>Math.min(...track.filter(f=>f.t>=a&&f.t<b).map(f=>f.hip))
 return {track,values:{target:splitDelay(p.d),takeoff:air[0]?.t,land,push:push?.t,peak:Math.max(...air.map(f=>f.lower)),
   dip:waist(-.3,-.158)-waist(-.086,-.026),sink:waist(.052,.078)-waist(.16,.228),floor:Math.min(...track.map(f=>f.lower))}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const d of roster){
  const {track,values}=splitCheck(d.i,process.argv.includes('--second'),process.argv.includes('--cpu'))
  if(d.i===0)console.log('mm & ms',Object.keys(values).join(' '))
  console.log(d.short,...Object.values(values).map(x=>Math.round(x*1e3)))
  if(+process.argv[2]===d.i)for(const f of track)console.log(...[f.t,f.split,f.lower,f.upper,f.hip,f.speed].map(x=>Math.round(x*1000)))
 }
}
