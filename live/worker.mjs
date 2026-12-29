import {Buffer} from 'node:buffer'
import {DurableObject} from 'cloudflare:workers'
import {PadRoom} from './pair.mjs'
import {Rooms} from '../scripts/rooms.mjs'
import {validatePass,joinPass,roomId} from '../src/court-auth.js'

// One address, one room, one clock. Only the simulation and numeric roster go
// into this Worker. No static files, profiles, uploads or account endpoints.
const reject=(status=404)=>new Response(null,{status,headers:{'cache-control':'no-store'}})
const heading='sst-room',stick='sst-stick'
export default {
 async fetch(req,env){
  const url=new URL(req.url)
  if(url.search)return reject()
  const origin=req.headers.get('Origin')
  if(!origin||!env.GAME_ORIGINS.split(',').includes(origin))return reject(403)
  // The public site has no shared secret. Issue a single-use, short-lived
  // socket ticket for an exact room. A host never chooses the room id.
  if(url.pathname==='/ticket'&&req.method==='POST'){
   const length=Number(req.headers.get('Content-Length'))
   if(![3,24].includes(length)||!/^text\/plain(?:;|$)/i.test(req.headers.get('Content-Type')||''))return reject(400)
   const code=await req.text(),create=code==='new'
   if(!create&&!/^[\w-]{24}$/.test(code))return reject(400)
   // Bound aggregate setup traffic without holding anyone's address or
   // applying a quota to the frame / audio stream.
   if(!(await env.ENTRY.limit({key:create?'open':'join'})).success)return reject(429)
   const pass=await joinPass(env.COURT_ACCESS,create?roomId():code,create)
   return new Response(pass,{headers:{
    'Content-Type':'text/plain;charset=utf-8','Access-Control-Allow-Origin':origin,
    'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'
   }})
  }
  if(req.method!=='GET'||url.pathname!=='/live')return reject()
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return reject(426)
  const [sub,pass,...rest]=(req.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(x=>x.trim())
  if((sub!==heading&&sub!==stick)||rest.length)return reject(403)
  const proof=await validatePass(env.COURT_ACCESS,pass)
  if(!proof)return reject(403)
  const ref=env.COURT.get(env.COURT.idFromName(sub===stick?'stick-'+proof.id:proof.id))
  const request=new Request(req.url,{headers:{Upgrade:'websocket','X-Court':proof.id,'X-Action':proof.create?'create':'join','X-Nonce':proof.nonce,'Sec-WebSocket-Protocol':sub}})
  return ref.fetch(request)
 }
}

class Guest {
 constructor(socket,create,room){
  this.create=create
  this.socket=socket
  this.closed=false
  this.handlers={}
  this.room=room
  socket.binaryType='arraybuffer'
  socket.accept()
  socket.addEventListener('message',e=>{
   if(this.closed)return
   const binary=typeof e.data!=='string'
   if(binary&&e.data.byteLength>712||!binary&&e.data.length>24576){this.close(1008);return}
   try{
    this.handlers.message?.(binary?Buffer.from(e.data):e.data,binary)
    room.plan()
   }catch{this.close(1011)}
  })
  socket.addEventListener('close',()=>this.close(1000))
  socket.addEventListener('error',()=>this.close(1011))
 }
 get readyState(){return this.closed?3:this.socket.readyState}
 get bufferedAmount(){return this.socket.bufferedAmount||0}
 on(event,fn){this.handlers[event]=fn}
 send(data){if(this.readyState===1)try{this.socket.send(data)}catch{this.close(1011)}}
 close(code=1000,reason=''){
  if(this.closed)return
  this.closed=true
  try{this.socket.close(code,reason)}catch{}
  this.room.peers.delete(this)
  this.handlers.close?.()
  this.room.plan()
 }
}

export class Court extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.peers=new Set()
  this.used=new Map()
  this.expire=0
 }
 async fetch(req){
  const id=req.headers.get('X-Court'),create=req.headers.get('X-Action')==='create',nonce=req.headers.get('X-Nonce')
  if(!id||!nonce||this.used.has(nonce))return reject(403)
  const now=performance.now()
  for(const [n,t] of this.used)if(now-t>302000)this.used.delete(n)
  if(this.peers.size>=8||this.used.size>=180)return reject(429)
  this.used.set(nonce,now)
  if(req.headers.get('Sec-WebSocket-Protocol')===stick){
   if(!this.pad){
    if(!create)return reject(410)
    this.pad=new PadRoom(id,now)
   }
   if(this.pad.scope!==id||this.pad.over||this.pad.claimed)return reject(410)
   const [client,server]=Object.values(new WebSocketPair())
   const peer=new Guest(server,create,this)
   this.peers.add(peer)
   if(!this.pad.join(peer,now)){peer.close(1008);return reject(409)}
   this.plan()
   return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':stick}})
  }
  if(!this.rooms){
   this.rooms=new Rooms(true,id)
   this.rooms.setLink('ready')
   this.expire=now+4*3600_000
  }
  if(this.rooms.scope!==id||this.expire<=now)return reject(410)
  const [client,server]=Object.values(new WebSocketPair())
  const peer=new Guest(server,create,this)
  this.peers.add(peer)
  this.rooms.onClient(peer)
  this.plan()
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':heading}})
 }
 plan(){
  if(this.pad){
   if(!this.peers.size){clearTimeout(this.timer);this.timer=null}
   else if(!this.timer)this.timer=setTimeout(()=>this.pulse(),1200)
   return
  }
  const room=this.rooms.all.get(this.rooms.scope),now=performance.now()
  // No vacant simulation and no polling while empty. Keep a vacant seat
  // for 30 seconds, even if every mobile browser temporarily lost its radio.
  if(!room&&!this.peers.size){clearTimeout(this.timer);this.timer=null;return}
  const live=room?.phase==='live'
  const wait=live?Math.min(120,Math.max(4,room.next-now)):750
  if(this.timer&&this.scheduled<=now+wait+.2)return
  clearTimeout(this.timer);this.scheduled=now+wait
  this.timer=setTimeout(()=>this.pulse(),wait)
 }
 pulse(){
  this.timer=null
  if(this.pad){this.pad.tick(performance.now());this.plan();return}
  const now=performance.now()
  for(const p of this.peers){
   if(now>=this.expire||now-p.valid>(p.player?23500:6400))p.close(1000)
  }
  this.rooms.tick(now)
  this.plan()
 }
}
