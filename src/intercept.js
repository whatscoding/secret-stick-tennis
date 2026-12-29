// Reconsider the contact while the ball is in flight. The ball never
// changes course, and a step-in uses the same acceleration, brakes and
// legal reach as any other approach.
import {clamp,sample,legal} from './physics.js'
import {spacing} from './strokes.js'
import {beforePush} from './split.js'
const {abs,hypot,min,max,ceil}=Math

// A compact punch works on a fast pass. A drive needs a sitter, time to
// turn and an actual long swipe. A low scoop keeps a continental grip.
export function airDrive(p,f,q,g){
 if(!q?.volley||q.high||f.serve||!g?.swing||!['top','flat'].includes(g.type))return false
 const h=p.d.k.height
 return q.by>.91*h&&q.by<1.765*h&&q.t-q.react>.283&&q.deficit<.21&&
  f.mph<62&&Math.abs(q.bz)>2.85&&g.power>=.473&&(abs(g.dx)>.60||g.power>.69)
}

// Can the player get the strings in front *before* the first bounce?
// "take" follows a short timed stroke, "close" is an approach command
// and "wait" lets a player who backed up undo an earlier approach.
export function findIntercept(p,f,mode,rate,dt,width,assist,old=p.plan){
 if(!old||f.serve||f.bounced||old.t-f.time<.095||assist&&!legal(f,width))return
 const take=mode==='take',wait=mode==='wait',s=p.side,h=p.d.k.height
 if(!wait&&old.volley||wait&&!old.volley)return
 const from=max(f.cross+.004,f.time+(take?.04:.094),wait?f.length+.031:0,.114+.093)
 const stop=wait?f.second-.035:min(f.length-.001,old.t-.045,take?f.time+.238:Infinity)
 if(stop<from)return
 const delay=max(beforePush(p),old.react-f.time,0)
 const hx=p.x,hz=p.z*s,vx=p.vx,vz=p.vz*s,d=p.d
 const startX=old.startX??hx,startZ=old.startZ??p.z
 let best,cost=Infinity
 const b={}
 for(let tick=ceil(from/dt-1e-7);tick*dt<stop;tick+=2){
  const t=tick*dt,left=t-f.time
  sample(f,t,b)
  const z=b.z*s
  if(z<.16||z>15.3||abs(b.x)>width+2.55||b.y<(take?.29:wait?.39:.54)||b.y>2.56*h)continue
  const high=b.y>1.82*h
  const wing=(b.x-hx-vx*min(left,.14))*s*d.hand<0?-1:1
  const dir=wing*s*d.hand
  const pos=spacing(d,wing,high?'smash':wait?wing===1?'forehand':'backhand':'volley')
  const tx=b.x-dir*pos.across,tz=clamp(z+pos.depth,.84,15.2)
  const run=max(0,left-delay)
  const coast=min(.147,run)*.86
  const dx=tx-hx-vx*coast,dz=tz-hz-vz*coast
  const dist=hypot(dx,dz)
  const limit=rate*(dz>.8?.736:1)
  const possible=run<limit/17?8.5*run*run:limit*(run-limit/34)
  const miss=max(0,dist-possible)
  if(miss>(take?.45:.285))continue
  if(take&&(abs(tz-hz-vz*left)>.51||abs(tx-hx-vx*left)>.59))continue
  if(!wait&&tz>hz+.25&&!high)continue
  if(!wait&&!high&&b.y<.76&&f.length-t<.105&&!take)continue
  const quality=abs(b.y-pos.y)+max(0,.8-b.y)*1.4
  const score=miss*4+quality*(take?.58:1.32)+dist*(take?.92:.141)+
   (take?abs(left-.121)*2.1:wait?max(0,t-f.length-.382):left*.12)
  if(score>=cost)continue
  cost=score
  best={t,x:tx,z:s*tz,bx:b.x,by:b.y,bz:b.z,high,wing,dir,volley:!wait,
   highSlice:b.y>1.022,wide:abs(b.x)>2.438||hypot(tx-startX,s*tz-startZ)>3.188,
   dist:hypot(tx-startX,s*tz-startZ),deficit:miss,intended:null,intercept:!wait,drive:false}
 }
 if(!best)return
 retimeIntercept(p,old,best)
 return true
}

export function retimeIntercept(p,old,best){
 const change=best.t-old.t
 Object.assign(old,best,{intended:null})
 if(p.charge){
  if(p.charge.start!=null)p.charge.start=max(.06,p.charge.start+change)
  if(p.charge.releaseLead!=null)p.charge.releaseLead+=change
  p.charge.triedSide=null
 }
}
