// Ephemeral two-socket controller. The screen and phone must both confirm.
// Commands are normalized gameplay intents. No player data, microphone,
// device identifiers, raw sensors or stored messages pass through this room.
const send=(p,m)=>{if(p?.readyState===1)p.send(JSON.stringify(m))}
const phases=['menu','wait','serve','toss','strike','set','locked','go','watch','pause','score','repeat','bench','result','intro','preview']
const kinds=['flat','top','slice','lob','drop']
const unit=x=>Number.isFinite(x)&&Math.abs(x)<=1
export class PadRoom{
 constructor(id,now){
  this.scope=id
  this.deadline=now+150000
  this.claimed=false;this.n=0;this.g=0
 }
 join(peer,now){
  if(this.over||now>=this.deadline||this.claimed||peer.create===!!this.tv||this.pad)return false
  const side=peer.create?'tv':'pad'
  this[side]=peer
  peer.valid=peer.frame=now;peer.count=0
  peer.on('message',(raw,bin)=>{
   if(bin||raw.length>360){peer.close(1008);return}
   const time=performance.now()
   if(time-peer.frame>=1000){peer.frame=time;peer.count=0}
   if(++peer.count>88||time>this.deadline){peer.close(1008);return}
   let a
   try{a=JSON.parse(raw)}catch{peer.close(1008);return}
   if(!Array.isArray(a))return
   if(a.length===2&&a[0]==='ping'&&Number.isSafeInteger(a[1])){
    peer.valid=time;send(peer,['pong',a[1]]);return
   }
   this.read(peer,a,time)
  })
  peer.on('close',()=>{
   if(this[side]!==peer)return
   this[side]=null
   if(peer.create||this.claimed){this.end();return}
   this.code=null;send(this.tv,['waiting',this.scope])
  })
  if(peer.create)send(peer,['waiting',this.scope])
  else send(peer,['check'])
  return true
 }
 read(p,a,t){
  const tv=p===this.tv,[cmd,b,d]=a
  if(!this.claimed){
   if(!tv&&cmd==='request'&&!this.code&&typeof b==='string'&&/^\d{4}$/.test(b)){
    this.code=b;send(this.tv,['request',b]);send(this.pad,['match',b])
   }else if(tv&&cmd==='allow'&&b&&this.code===b&&this.pad){
    this.claimed=true;this.deadline=t+4*3600000
    send(this.tv,['paired']);send(this.pad,['paired'])
   }else if(tv&&cmd==='deny'&&b===this.code)this.pad?.close(1000)
   return
  }
  const to=tv?this.pad:this.tv
  if(!to||to.bufferedAmount>24576){this.end();return}
  if(tv){
   if(cmd==='receipt'&&b===this.g&&['swing','practice','hit','late','wait','out','fault','netball','let','miss'].includes(d)){
    send(to,['receipt',b,d,kinds.includes(a[3])?a[3]:'flat',Number.isFinite(a[4])?Math.min(200,Math.max(0,Math.round(a[4]))):0]);return
   }
   if(cmd!=='hud'||!Number.isSafeInteger(b)||b<this.g||!phases.includes(d)||!Number.isInteger(a[3])||a[3]<0||a[3]>5||![1,-1].includes(a[5]))return
   this.g=b
   send(to,['hud',b,d,a[3],!!a[4],a[5],!!a[6]])
  }else{
   if(!Number.isSafeInteger(b)||b<=this.n||!this.g)return
   if(d!==this.g){
    if(a[3]==='up'&&d===this.g-1)send(p,['receipt',this.g,'late','flat',0])
    return
   }
   this.n=b
   const [, , ,op,kind,x,z,power,brush,speed,spin,dx,side,stroke]=a
   if(op==='practice'&&kinds.includes(kind)){send(to,['key',b,d,op,kind]);return}
   if(op==='lag'&&Number.isFinite(x)){send(to,['key',b,d,op,'flat',Math.min(999,Math.max(0,Math.round(x)))]);return}
   if(['cancel','ignite','net','begin'].includes(op)){send(to,['key',b,d,op]);return}
   if(!['down','aim','up'].includes(op)||!kinds.includes(kind)||
     ![x,z,power,brush,speed,spin,dx,side].every(unit)||![-1,0,1].includes(side))return
   send(to,['key',b,d,op,kind,x,z,power,brush,speed,spin,dx,side,!!stroke])
  }
 }
 tick(now){
  if(now>this.deadline){this.end();return}
  for(const p of [this.tv,this.pad])if(p&&now-p.valid>22400)p.close(1000)
 }
 end(){
  if(this.over)return
  this.over=true
  this.tv?.close(1000)
  this.pad?.close(1000)
 }
}
