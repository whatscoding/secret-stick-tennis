import test from 'node:test'
import assert from 'node:assert/strict'
import {neighborsRally} from '../src/neighbors.js'
import {sample} from '../src/physics.js'

test('Riverview’s two pairs play a continuous rally with a player up at each net position',()=>{
 const {period,shots}=neighborsRally()
 assert.equal(new Set(shots.map(s=>s.slot)).size,4)
 assert(period>10)
 let clock=0
 for(const [i,s] of shots.entries()){
  const next=shots[(i+1)%shots.length]
  assert.equal(s.time,clock)
  clock+=s.end
  assert.notEqual(next.slot%2,s.slot%2)
  assert(s.f.cross>0&&s.f.cross<s.end)
  const crossing=sample(s.f,s.f.cross)
  assert(Math.abs(crossing.z)<.025&&crossing.y>1.105)
  const handoff=sample(s.f,s.end)
  assert(Math.hypot(handoff.x-next.hit.x,handoff.y-next.hit.y,handoff.z-next.hit.z)<.01)
  if(next.slot>=2){
   assert.equal(next.stroke,'volley')
   assert(s.end<s.f.length)
   assert(next.hit.y>.9&&next.hit.y<1.35)
  }else{
   assert(s.end>s.f.length&&s.end<s.f.second)
   assert(['forehand','backhand'].includes(next.stroke))
   assert(next.hit.y>.43&&next.hit.y<1.4)
  }
 }
 assert.equal(period,clock)
})
