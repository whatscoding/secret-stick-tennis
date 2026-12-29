import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mixer} from '../src/audio.js'
import {showcase} from '../src/showcase.js'
import {impactAt,landingAt} from '../src/finishers.js'
test('Signature sound follows the match clock and a skipped preview drops its delayed hits',()=>{
 const calls=[]
 const mixer=Object.assign(Object.create(Mixer.prototype),{sound:key=>calls.push(key),zip(){}})
 const m=showcase(8,0,true,e=>mixer.notify(e))
 for(const t of [0,.32,.34,.539,.539,.54,.9,impactAt-.2]){
  m.timer=t;mixer.signatureClock(m)
 }
 assert.deepEqual(calls,['ignite','brush','tyrant'])
 for(const t of [impactAt-.1,impactAt,impactAt,impactAt+.224,landingAt-.105,landingAt]){
  m.timer=t;mixer.signatureClock(m)
 }
 assert.deepEqual(calls.slice(3),['crack','power','strike','brush','fracture'])
 const skipped=showcase(0,0,true,e=>mixer.notify(e))
 mixer.signatureClock(null)
 skipped.timer=impactAt
 mixer.signatureClock(skipped)
 assert.equal(calls.filter(i=>i==='strike').length,1)
})
