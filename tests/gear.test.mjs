import {test} from 'node:test'
import assert from 'node:assert/strict'
import {GRIP_START,TIP,equipment,stringPath} from '../src/gear.js'
import {paintAt,forkPaint} from '../src/paint.js'
import {racketGeometry} from '../src/model.js'
import {roster,lineup} from '../src/roster.js'
test('twelve-player alphabetical roster, correct assignments and outfit options',()=>{
 assert.deepEqual(lineup.map(i=>roster[i].short),['Andy','Humphrey','Jefferson','Jimmy','Kelvin','Kevin Fu','Kevin N.','Lance','Lucas','Pranav','Victor','Vien'])
 assert.deepEqual(lineup.map(i=>equipment[i].mould),['blade','blade','speed','legend','percept','gravity','tf40','prostaff','mizuno','aero','vcore','speed'])
 assert.deepEqual(lineup.filter(i=>equipment[i].fit).sort((a,b)=>a-b),[10,11])
 assert.equal(roster.filter(d=>d.hand===-1).length,1)
 assert.equal(roster[5].hand,-1)
 assert.equal(roster[10].kit.cap,null)
 assert.equal(roster[10].alt.cap,null)
 assert.equal(roster[0].kit.beard,1)
 assert.equal(roster[8].kit.beard,2)
 assert.equal(equipment[2].color,'White')
 assert.equal(equipment[0].color,'Ruby Red')
 assert.deepEqual(equipment[0].profile,[23,23.5,22])
 assert.equal(equipment[0].wrap,0xf7faff)
 assert.equal(equipment[6].wrap,0xf7faff)
 assert.equal(equipment[7].color,'Red')
 assert.equal(equipment[10].color,'Emerald green')
 assert.equal(equipment[9].script,'SPEED PRO')
 assert.equal(equipment[3].script,'SPEED PRO LEGEND')
 assert.equal(equipment[5].script,'SPEED MP')
 assert.equal(new Set(roster.map(p=>p.pattern)).size,roster.length)
 assert.deepEqual(roster.filter(p=>p.k.bh_type==='1HBH').map(p=>p.short),['Vien','Humphrey','Lance'])
 assert.ok(roster.every(p=>!('special' in p)))
 assert.deepEqual([roster[0].kit.cap,roster[0].alt.cap],[0xffffff,0xffffff])
 assert.equal(roster[0].k.srv_stance,'pinpoint')
 assert.equal(roster[0].k.srv_grounding,'low_lift')
 for(const [i,weight,mains,crosses] of [[1,295,16,20],[2,305,16,19],[7,305,16,19],[10,305,16,19],[11,315,16,19]]){
  const g=equipment[i]
  assert.deepEqual([g.weight,g.mains,g.crosses],[weight,mains,crosses])
 }
 for(const p of roster){assert.equal(Object.values(p.a).length,14);assert.notEqual(p.alt.shirt,p.kit.shirt)}
})
test('each physical frame is 27 inches long and meets its nominal inside area',()=>{
 assert.ok(Math.abs((TIP-GRIP_START)/.0254-27)<1e-8)
 assert.deepEqual(lineup.map(i=>[equipment[i].mains,equipment[i].crosses]),[[16,19],[16,19],[18,20],[18,20],[16,19],[16,20],[16,19],[16,19],[16,19],[16,19],[16,19],[16,19]])
 for(let id of lineup){
  const g=equipment[id]
  let area=0
  for(let i=0;i<12500;i++)area+=g.width(2*(i+.5)/12500-1)*4*g.half/12500
  assert.ok(Math.abs(area/.0254**2-g.area)<.02)
  assert.equal(g.bed.length,g.mains+g.crosses)
  assert.ok(g.center<.5&&g.center>.42)
  const geo=racketGeometry(id)
  geo.computeBoundingBox()
  const length=geo.boundingBox.max.y-geo.boundingBox.min.y
  assert.ok(Math.abs(length-.6858)<.00001,roster[id].short+' '+length)
  assert.ok(geo.attributes.position.array.every(Number.isFinite))
  geo.dispose()
 }
})
test('string paths alternate over and under and never double up at a crossing',()=>{
 for(const spec of equipment){
  const paths=spec.bed.map((_,i)=>stringPath(spec,i))
  for(let j=0;j<spec.mains;j++){
   const main=paths[j]
   assert.ok(main.length>5)
   for(const [x,y,z] of main.slice(1,-1)){
    const k=paths.slice(spec.mains).find(path=>path[0][1]===y)
    assert.ok(k?.some(([a,b,c])=>a===x&&b===y&&c===-z))
   }
  }
 }
})


test('the tapered profiles match the stated retail dimensions and leave the face area unchanged',()=>{
 const beams={0:[23,23.5,22],7:[21,23,22],8:[23,26,23]}
 for(const [i,g] of equipment.entries()){
  const profile=beams[i]||[g.beam]
  assert.deepEqual(g.profile,profile)
  for(let k=0;k<profile.length;k++){
   const sample=g.section(k/Math.max(1,profile.length-1))
   assert.equal(sample,profile[k])
  }
  for(let k=0;k<=100;k++){
   const w=g.section(k/100)
   assert.ok(w>=Math.min(...profile)&&w<=Math.max(...profile))
  }
 }
})


test('photo selections 1A, 2B and 3B drive the same moulds and paint on court and in the lab',()=>{
 const [white,head,pure]=[2,1,8].map(i=>equipment[i])
 assert.deepEqual([white,head,pure].map(g=>[g.code,g.edition]),[['TF4016','V1'],['HRGMP','2021'],['BPAR','2019']])
 const side=(g,u,x=1,z=1)=>paintAt(g,u,.1*x,.01*z,z*Math.PI/2,false)
 assert.equal(side(white,.16),0xe5122d)
 assert.equal(side(white,-.73),0x20308e)
 assert.equal(side(white,.16,-1),0xf9f8f3)
 assert.equal(white.wrap,0x101523)
 assert.equal(forkPaint(white,.54,1,0),0x171c24)
 assert.equal(forkPaint(white,.54,-1,0),0xf9f8f3)
 assert.equal(side(head,1),0x8c80cf)
 assert.equal(side(head,1,1,-1),0xe4e668)
 assert.notEqual(side(head,.8),side(head,-.78))
 for(const x of [-1,1]){
  assert.deepEqual([.55,-.24,-.44,-.63,-.81].map(u=>side(pure,u,x)),[pure.paint,pure.decal,pure.paint,pure.decal,pure.paint])
 }
})
