import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gather,seatOrder} from '../src/crew.js'
import {finishStory,sideIds} from '../src/finale.js'
import {lineup,roster} from '../src/roster.js'
import {maker,stringInk} from '../src/brands.js'
import {badgeBox} from '../src/cels.js'
import {equipment} from '../src/gear.js'
import {DOUBLES} from '../src/physics.js'
import {teams} from '../src/rotation.js'

function active(ids){
 return ids.map((i,slot)=>({slot,team:slot%2,d:roster[i]}))
}
function checkBench(m,ids){
 const seats=seatOrder(m,active(ids)),places=gather(seats)
 assert.equal(seats.length,roster.length-ids.length)
 assert.deepEqual(new Set([...seats,...ids]),new Set(lineup))
 const range=places.map(q=>q.z)
 assert.ok(Math.max(...range)-Math.min(...range)<6.1)
 for(const [i,q] of places.entries()){
  // All players stay on the bench side, away from the lines and the ladder.
  assert.ok(q.x< -DOUBLES-1.68&&q.x> -8.9&&q.z< -1.57&&q.z> -8)
  assert.ok(q.next!==i&&places[q.next])
  for(const a of places)if(q!==a)assert.ok(Math.hypot(q.x-a.x,q.z-a.z)>.683)
 }
}
test('every singles and doubles lineup keeps one group of friends and a clear alley',()=>{
 for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){
  checkBench({},[i,j])
  for(let k=j+1;k<roster.length;k++)for(let h=k+1;h<roster.length;h++)checkBench({},[i,j,k,h])
 }
})
test('each turn and replay seats both resting squads with everyone outside the match',()=>{
 for(let n=4;n<=10;n+=2){
  const ids=lineup.slice(0,n),squads=teams(ids.slice(0,4),ids.slice(4))
  const m={teamSingles:true,squads}
  for(const a of squads[0])for(const b of squads[1]){
   checkBench(m,[a,b])
   assert.deepEqual(sideIds(m,0),squads[0]);assert.deepEqual(sideIds(m,1),squads[1])
  }
 }
})
test('the last teammate to hit a winning shot gets the spotlight and both names stay on the result',()=>{
 const m={opts:{},actors:active([6,3,1,10]),winner:1,review:{why:'Volley winner',point:[{side:-1,id:3},{side:1,id:1,stroke:'volley'}]},reviews:[{winner:1}]}
 const win=finishStory(m)
 assert.equal(win.head,'Victory');assert.deepEqual(win.champions,[6,1]);assert.equal(win.honoree,1)
 assert.match(win.text,/Kevin Fu · Volley winner/)
 m.winner=-1;m.review={why:'Ace',point:[{side:-1,id:10,f:{mph:98.55}}]}
 const loss=finishStory(m)
 assert.deepEqual(loss.champions,[3,10]);assert.equal(loss.head,'Defeat')
 assert.match(loss.text,/Humphrey · Ace at 99 mph/)
})
test('a closing streak, Cup title and a groundstroke match use their own labels and stats',()=>{
 const m={opts:{cup:true,round:3},actors:active([3,0]),winner:1,reviews:[-1,1,1,1].map(winner=>({winner})),review:{why:'Winner',point:[{side:1,id:3}]}}
 const title=finishStory(m)
 assert.equal(title.head,'Champion');assert.equal(title.call,'Closing run')
 assert.equal(title.text,'Jimmy took the last 3 points')
 m.opts={};m.groundOnly=true;m.reviews.length=0;m.review=null
 const labels=finishStory(m).data.map(([k])=>k).join(' ')
 assert.doesNotMatch(labels,/serve|fault|ace/i)
 assert.match(labels,/timing/)
})
test('each racket uses the assigned maker, a bounded ink mask and clear strings outside the stencil',()=>{
 const keys=['yonex','head','tecnifibre','head','yonex','head','wilson','mizuno','babolat','head','wilson','wilson']
 for(const [i,g] of equipment.entries()){
  assert.equal(maker(g),keys[i])
  assert.equal(stringInk(g,g.breadth*2,g.center),0)
  let marked=0
  for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++)if(stringInk(g,x*g.breadth/20,g.center+y*g.half/20))marked++
  assert.ok(marked>17&&marked<850,keys[i]+' '+marked)
 }
})
test('cap badges stay on the visible front panel of the two confirmed white caps',()=>{
 for(const id of lineup)for(let j=0;j<=5;j++){
  assert.equal(badgeBox(id,j,false)[2]>0,[2,7].includes(id)&&[0,1,5].includes(j))
  assert.equal(badgeBox(id,j,true)[2],0)
 }
})
