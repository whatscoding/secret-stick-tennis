import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Friends} from '../src/friends.js'
import {Match,STEP} from '../src/match.js'
import {pack} from '../src/wire.js'
import {mouse,gesture,shapes,send} from '../scripts/stroke-input.mjs'
function player(){
 const m=new Match({mode:'solo',format:'breaker',players:[0,11,8,5],auto:true,connected:true,seed:23})
 const inputs=mouse(m),app=inputs.app,sent=[]
 const f=Object.assign(Object.create(Friends.prototype),{app,seat:0,epoch:9,banner(){},latencyText(){},send:v=>sent.push(v)})
 Object.assign(app,{inputs,friends:f,hud:{score(){}},view:{film:{take(){}}},close(){}})
 app.pref.aimMode=0
 f.receive({t:'go',delay:1750})
 f.receive(pack(m,43,[],true))
 return {f,m,inputs,sent}
}
test('An online server keeps a quick press and release in the last part of the countdown',()=>{
 const {f,m,inputs,sent}=player()
 assert(!f.acceptsPlay)
 for(const e of gesture(shapes[1]))send(inputs,e)
 assert(!inputs.hands[0].read().press)
 f.wait=performance.now()+145
 assert(f.acceptsPlay)
 for(const e of gesture(shapes[2]))send(inputs,e)
 f.step(STEP)
 assert.equal(sent.length,0)
 f.wait=performance.now()-2
 f.step(STEP)
 assert.equal(sent.length,1)
 assert(sent[0].data.press&&sent[0].data.release)
 assert(sent[0].data.aim.x>0)
 f.step(STEP)
 assert.equal(sent.filter(v=>v.data.press).length,1)
})
test('A delayed go message never locks a match after its first moving frame',()=>{
 const {m,f}=player()
 assert(!f.acceptsPlay)
 f.receive(pack(m,46,[],true))
 assert(f.acceptsPlay)
 f.step(STEP)
 assert(f.started)
 f.receive({t:'go',delay:1750})
 assert(!f.acceptsPlay)
})
