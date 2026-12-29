import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Vector3} from 'three'
import {shoePaths} from '../src/steps.js'
import {positionBody} from '../src/skeleton.js'
import {B,JOINTS} from '../src/model.js'
import {roster} from '../src/roster.js'
import {Match,STEP} from '../src/match.js'
import {poseState} from '../src/replay.js'

function followFoot(f,down,toe,distances){
 if(!down){f.first=null;return}
 if(!f.first){f.first=toe;f.mark=null;return}
 const gap=Math.hypot(toe.x-f.first.x,toe.z-f.first.z)
 if(!f.mark){f.mark={gap};distances.push(f.mark)}
 f.mark.gap=Math.max(f.mark.gap,gap)
}
function check(entries,median,extent,mode){
 const sorted=entries.map(m=>m.gap).sort((a,b)=>a-b)
 assert.ok(sorted.length>10,mode+' needs more plants')
 const m=sorted[Math.round(.5*(sorted.length-1))],worst=sorted.at(-1)
 assert.ok(m<median&&worst<extent,mode+' plant displacement '+m+' / peak '+worst)
}
test('shoes plant on the court through a crossover and a closing run for each player',()=>{
 for(const mode of ['wide','close']){
  const values=[]
  for(const d of roster){
   for(const path of shoePaths(d.i,mode)){
    const f={}
    for(const frame of path)if(frame.t>=.09)followFoot(f,frame.down,frame.toe,values)
   }
  }
  check(values,.016,mode==='wide'?.072:.04,mode)
 }
})

test('live loading, shot changes and service recovery do not snap the leg back into a running loop',()=>{
 const matrices=Array.from({length:JOINTS},()=>new Matrix4())
 const all={}
 let peak=0,points=0
 for(let trial=0;trial<12;trial++){
  const match=new Match({mode:trial%2?'solo':'duo',aiOnly:true,players:[0,3,9,5].map(q=>(q+trial)%11),seed:trial+183})
  const recent=match.actors.map(()=>[{},{}])
  for(let tick=0;tick<15000&&match.score.total<4;tick++){
   match.step(STEP)
   if(match.phase!=='live')continue
   const state=poseState(match)
   for(const p of match.actors){
    const {sc,h,s}=positionBody(p,state,matrices)
    const phase=p.wind?'load':p.swing?.stroke||'move'
    for(const j of [0,1]){
     const f=recent[p.slot][j],bone=matrices[B.foot+j]
     const at=(y=0,z=0)=>{
      const a=new Vector3(0,y,z).applyMatrix4(bone)
      return a.set(p.x+a.x*sc*h*s,a.y*sc,p.z+a.z*sc*s)
     }
     const ankle=at()
     if(f.time===tick-1)peak=Math.max(peak,ankle.distanceTo(f.ankle)/STEP)
     if(f.time!==tick-1||f.phase!==phase)f.first=null
     const toe=at(-.07,-.178)
     const touching=Math.min(toe.y,at(-.086,.046).y,at(-.089,-.068).y,at(-.085,-.135).y)<.012
     followFoot(f,touching,toe,all[phase]??=[])
     f.phase=phase;f.time=tick;f.ankle=ankle
    }
   }
  }
  points+=match.score.total
 }
 assert.equal(points,48)
 assert.ok(peak<19,'ankle speed '+peak+' m/s')
 for(const phase of ['move','load','serve','forehand','backhand','volley','slice','smash']){
  check(all[phase],phase==='serve'?.023:.018,.087,phase)
 }
})
