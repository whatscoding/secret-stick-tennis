import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trailAim} from '../src/placement.js'
const plot=points=>points.map(([x,y])=>({x,y}))
const near=(a,b,eps=.003)=>assert(Math.abs(a-b)<eps,a+' vs '+b)
test('Forehand and backhand can both finish anywhere, regardless of the takeback and contact side',()=>{
 for(const dx of [-62,-33,0,33,62]){
  const positions=[-1,1].map(wing=>trailAim(plot([[wing*82,12],[wing*25,5],[0,0],[dx,-60]])))
  near(positions[0].aim.x,positions[1].aim.x)
  for(const t of positions){
   assert.equal(Math.sign(t.aim.x),Math.sign(dx))
   near(t.tip.x,dx/Math.hypot(dx,60))
   assert(t.aim.z<-.99)
  }
 }
})
test('Mouse event density, tap fallback and a tiny lift wobble leave the aim stable',()=>{
 const sparse=trailAim(plot([[0,0],[68,-68]]))
 const dense=trailAim(Array.from({length:137},(_,i)=>({x:i/2,y:-i/2})))
 near(sparse.aim.x,dense.aim.x)
 near(sparse.aim.z,dense.aim.z)
 const roll=trailAim(plot([[0,0],[68,-68],[65,-67]]))
 near(roll.aim.x,dense.aim.x)
 const base={x:-.74,z:0}
 assert.deepEqual(trailAim(plot([[0,0],[9,-4]]),0,base),{aim:base,tip:null})
})
test('Distance controls depth for upward and downward strokes even when the backswing travels far',()=>{
 for(const sign of [-1,1]){
  const path=y=>trailAim(plot([[-260,40],[0,0],[0,y*sign]]),1).aim
  assert(path(29).z>.8)
  assert.equal(path(75).z,0)
  assert(path(142).z<-.9)
  assert.equal(path(125).x,0)
 }
})
