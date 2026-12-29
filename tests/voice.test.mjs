import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Rooms} from '../scripts/rooms.mjs'
import {protocol} from '../src/wire.js'
import {speechLevel} from '../src/voice.js'

class Member extends EventEmitter{
 constructor(rooms,room){
  super()
  this.out=[];this.media=[];this.readyState=1;this.bufferedAmount=0
  rooms.onClient(this)
  this.say({t:room?'join':'make',id:room?.id,v:protocol,doubles:true})
  this.id=this.out.at(-1).id
 }
 send(s){if(typeof s==='string')this.out.push(JSON.parse(s));else this.media.push(s)}
 say(q){this.emit('message',Buffer.from(JSON.stringify(q)),false)}
 speak(to,body=Buffer.alloc(640)){this.emit('message',Buffer.concat([Buffer.from(to),body]),true)}
 voice(mode,name){this.say({t:'voice',mode,name});return this.player.voice?.id}
 close(){this.readyState=3;this.emit('close')}
 get signals(){return this.out.filter(v=>v.t==='signal')}
}
test('Voice is opt-in, only links peers in the same room, and does not affect readiness',()=>{
 const rooms=new Rooms(),a=new Member(rooms),b=new Member(rooms,a),c=new Member(rooms)
 b.say({t:'ready',value:true})
 assert.deepEqual(a.out.at(-1).voices,[null,null,null,null])
 const x=a.voice('talk','琴 / ⭐ <b>'),y=b.voice('listen'),z=c.voice('talk')
 assert.notEqual(x,a.player.key)
 assert(!JSON.stringify(a.out.at(-1)).includes(b.player.key))
 assert.equal(b.player.ready,true)
 assert(!a.player.voice.name.includes('<'))
 assert.equal(a.voice('listen'),x)
 const signal=(from,to,options={})=>a.say({t:'signal',kind:'retry',seq:1,from,to,...options})
 signal(x,z);signal(z,y);signal(x,x)
 signal(x,y,{kind:x<y?'offer':'answer',sdp:'v=0\r\nm=video 17 RTP 12\r\n'})
 assert.equal(b.signals.length+c.signals.length,0)
 signal(x,y)
 assert.equal(b.signals.length,1)
 b.voice('off')
 signal(x,y)
 assert.equal(b.signals.length,1)
 assert.notEqual(y,b.voice('talk'))
 signal(x,y)
 assert.equal(b.signals.length,1)
 b.close()
 assert.equal(a.out.at(-1).voices[1],null)
})
test('The room relay ignores unjoined, wrong-room, muted, stale, malformed and lagged recipients',()=>{
 const rooms=new Rooms(true),a=new Member(rooms),b=new Member(rooms,a),c=new Member(rooms),d=new Member(rooms,a)
 const y=b.voice('listen'),z=c.voice('talk'),t=d.voice('listen')
 a.speak(y);a.voice('listen');a.speak(y)
 const x=a.voice('talk')
 a.speak(y,Buffer.alloc(675))
 assert.equal(b.media.length,0)
 a.speak(y+z+t)
 assert.equal(c.media.length,0)
 assert.equal(d.media.length,1)
 assert.equal(b.media[0].length,664)
 assert.equal(b.media[0].toString('ascii',0,24),x)
 b.bufferedAmount=50000;a.speak(y)
 b.bufferedAmount=0;b.voice('off');b.voice('talk')
 a.speak(y)
 assert.equal(b.media.length,1)
 const local=new Rooms(),p=new Member(local),q=new Member(local,p)
 p.voice('talk');p.speak(q.voice('listen'))
 assert.equal(q.media.length,0)
})
test('Speaker detection ignores quiet background and stays lit through a syllable gap',()=>{
 const p={}
 for(let t=0;t<700;t+=40)assert.equal(speechLevel(p,.003,t),false)
 assert(speechLevel(p,.023,740))
 assert(speechLevel(p,.001,901))
 assert(!speechLevel(p,.001,991))
})
