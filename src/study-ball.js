import {BALL,clamp,sample} from './physics.js'
import {MPH,RPM,incomingSample,matchFlight} from './dynamics.js'
import {serveRotation,ballSpec} from './realplay.js'
import {paceBands} from './strokes.js'
import {captureOffset} from './capture.js'
import captures from './serve-flights.js'

const flights=new Map()
// All absolute court positions below are translated back to the player's
// pre-swing origin for the rotating viewer. Live play uses the real feed.
export function studyFlight(p,kind,variant,hit,wing){
 const {d,second}=p,serve=kind==='serve'
 const key=[d.i,kind,variant].join('/')
 const cached=flights.get(key)
 if(cached)return cached
 const recorded=serve&&d.i===0&&!p.ad?captures[+second]:null
 const x=recorded?recorded.x+captureOffset(second):(serve?(p.ad?-1.16:1.16):0)
 const z=recorded?.z??(serve?12.34:kind==='volley'?3.45:kind==='smash'?5.83:12.25)
 const from={x:hit.x+x,y:hit.y,z:hit.z+z}
 const shot=kind==='backhand'||kind==='forehand'?'top':kind
 const to=recorded?.to??(serve?{x:x>0?-2:2,z:-5.39}:
  {x:-wing*d.hand*(kind==='volley'?2.58:2.08),z:kind==='smash'?-7.32:-9.63})
 const spec=serve?
  {mph:recorded?.pace??paceBands(d)[second?3:2].middle,...serveRotation(d,recorded?.kind||p.serveKind)}:
  ballSpec(d,from,to,{shot,wing,arrival:variant==='return'?49:39,low:clamp(1-hit.y),quality:.93,perfect:true,power:.6})
 const f=matchFlight({from,to,shot,side:1,box:serve?Math.sign(to.x):0,...spec})
 const record={x,z,f,kind:recorded?.kind||p.serveKind,fit:!!recorded}
 flights.set(key,record)
 return record
}
export function studyBall(p,kind,variant,hit,wing,t,out){
 if(t<0){
  const falling=kind==='smash',volley=kind==='volley',ret=variant==='return'
  const speed=falling?17:volley?42:ret?43:32
  const v={a:p.d.hand*wing*(falling?.41:1.81),b:falling?-7.13:volley?-1.25:ret?2.35:1.83,c:speed*MPH}
  const w={wx:RPM*(falling?1110:volley?1660:ret?1970:1840),wy:RPM*123,wz:0}
  const q=incomingSample(hit,t,v,w)
  out.x=q.x;out.y=Math.max(BALL,q.y);out.z=q.z
  return w
 }
 const {f,x,z}=studyFlight(p,kind,variant,hit,wing)
 sample(f,t,out)
 out.x-=x;out.z-=z
 return f.launch
}
