import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Rooms} from '../scripts/rooms.mjs'
import {protocol} from '../src/wire.js'
import {venues} from '../src/roster.js'
import {ranchMark} from '../src/market-brand.js'
import {Match,STEP} from '../src/match.js'

test('Milpitas is an additional court, with the same flight, scoring and net as outdoors',()=>{
 assert.deepEqual(venues.slice(0,5).map(v=>v.short),['Santa Clara','Bob McGuire','Riverview','Encinal','99 Ranch'])
 assert.equal(venues[4].indoor,true)
 for(const mode of ['solo','duo']){
  const matches=[0,4].map(stage=>new Match({mode,stage,players:[9,2,3,8],format:'breaker',aiOnly:true,seed:32998}))
  const [outside,inside]=matches
  for(let j=0;j<2200;j++){
   for(const m of matches)m.step(STEP,[])
   if(j%12===0){
    assert.equal(inside.phase,outside.phase)
    assert.deepEqual(inside.ball,outside.ball)
    assert.deepEqual(inside.score.pts,outside.score.pts)
   }
  }
  assert.ok(inside.score.pts.some(x=>x>0))
 }
})
test('Shelf printing and storefront mesh share the Milpitas crest and open-bowl block lettering',()=>{
 const trace=(words)=>{
  const groups=[]
  ranchMark((rings,green)=>groups.push({green,rings}),words)
  return groups
 }
 const crest=trace(false),wall=trace(true)
 assert.deepEqual(wall.slice(0,crest.length),crest)
 assert.equal(crest.filter(c=>c.green).length,12)
 assert.equal(crest.filter(c=>!c.green&&c.rings.length===2).length,2)
 assert.equal(wall.length-crest.length,11)
 assert.ok(wall.every(c=>c.rings.flat(2).every(Number.isFinite)))
})
test('A market room starts for both seats and an older guest can still join with a supported scene',()=>{
 const rooms=new Rooms()
 const connect=(courts)=>{
  const client=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,log:[],
   send(v){this.log.push(JSON.parse(v))},
   tell(v){this.emit('message',Buffer.from(JSON.stringify({v:protocol,courts,...v})),false)},
   read(){return this.log.at(-1)}})
  rooms.onClient(client)
  return client
 }
 const host=connect(venues.length)
 host.tell({t:'make',stage:4,doubles:true})
 const id=host.read().id
 assert.equal(host.read().config.stage,4)
 const guest=connect(venues.length),old=connect()
 guest.tell({t:'join',id})
 old.tell({t:'join',id})
 for(const venue of [2,4]){
  host.tell({t:'option',field:'stage',value:venue})
  assert.equal(guest.read().config.stage,venue)
  assert.equal(old.read().config.stage,venue===2?2:0)
 }
 for(const player of [guest,old])player.tell({t:'ready',value:true})
 host.tell({t:'start'})
 for(const client of [guest,host,old]){
  const begin=client.log.find(v=>v.t==='begin')
  assert.equal(begin.config.stage,client===old?0:4)
  assert.equal(begin.epoch,host.log.find(v=>v.t==='begin').epoch)
 }
})
