import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {Friends} from '../src/friends.js'

function choice(name='netMode-team',type='touch'){
 const panel=Object.create(Friends.prototype)
 let clicks=0,renders=0
 panel.room={phase:'lobby'}
 panel.app={popup:'friends',refreshPopup(){renders++}}
 const el={
  dataset:{do:name},isConnected:true,disabled:false,closest:()=>el,
  contains:node=>node===el,ownerDocument:{elementFromPoint:()=>el},
  click(){if(panel.panelClick({detail:0}))clicks++}
 }
 const coords={clientX:46,clientY:31}
 const finger={pointerId:7,pointerType:type,isPrimary:true,target:el,...coords}
 panel.pressPanel({...finger,type:'pointerdown',timeStamp:20})
 return {el,panel,
  up:(changes={})=>panel.liftPanel({...finger,type:'pointerup',timeStamp:90,...changes}),
  click:()=>{if(panel.panelClick({...coords,detail:1}))clicks++},
  reads:()=>[clicks,renders]}
}

test('WebKit fallback delivers a missed settings tap once and defers a concurrent lobby paint',async()=>{
 const a=choice()
 a.panel.panel()
 a.up()
 assert.deepEqual(a.reads(),[0,0])
 await wait(145)
 assert.deepEqual(a.reads(),[1,1])
 a.click()
 assert.deepEqual(a.reads(),[1,1])
 assert.equal(a.panel.panelPointer,null)
})

test('Ordinary room taps use the native click, even while a new status is coming',async()=>{
 const a=choice()
 a.up()
 a.panel.panel()
 a.click()
 await wait(145)
 assert.deepEqual(a.reads(),[1,1])
 assert.equal(a.panel.deliveredTap,null)
})

test('No fallback for scrolling, cancellation, stale panels, disabled or sensitive controls',async()=>{
 const cases=[choice('netRemove-2'),choice('netManage'),choice('netStart'),choice('netMode-team','mouse'),
  ...Array.from({length:7},()=>choice())]
 cases[4].el.ownerDocument.elementFromPoint=()=>null
 cases[5].el.isConnected=false
 cases[6].el.disabled=true
 cases[7].panel.room.phase='live'
 const ends=[{type:'pointercancel'},{timeStamp:723},{clientX:85}]
 for(const [i,c] of cases.entries())c.up(ends[i-8])
 await wait(145)
 for(const c of cases){
  assert.deepEqual(c.reads(),[0,0])
  c.panel.liftPanel()
 }
})
