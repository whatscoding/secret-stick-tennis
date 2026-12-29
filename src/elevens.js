// A neutral bounce feed, followed by an ordinary scored rally. Both teams
// begin behind the baseline. A feed never earns a serve, ace or a fault.
import {matchFlight} from './dynamics.js'
import {spacing} from './strokes.js'
import {BASE,BALL,clamp} from './physics.js'
import {splitDelay} from './split.js'

const openTime=1.28,fall=.48,rise=.287,hop=9.81*fall*.766
const height=t=>BALL+(t<0?-.5*9.81*t*(t+2*fall):t*(hop-4.905*t))

export function openEleven(m){
 m.phase='feed'
 for(const p of m.actors){
  const x=m.doubles?p.side*(p.slot<2?2.23:-2.23):0
  Object.assign(p,{x,homeX:x,z:p.side*(BASE+.42),homeZ:p.side*(BASE+.42),net:false,
   back:true,sign:x<0?-1:1,receive:0,readyAngle:0})
 }
 const p=m.serving,s=p.side,d=p.d,place=spacing(d,1,'forehand',false)
 const start={x:p.x+s*d.hand*place.across,y:height(rise),z:p.z-s*place.depth}
 const dest={x:m.active.x,z:-s*9.35}
 m.opening={start,dest}
 playFeed(m)
}
export function playFeed(m){
 const p=m.serving,{start,dest}=m.opening,t=m.timer-openTime
 const u=Math.min(rise,Math.max(-fall,t+rise))
 Object.assign(m.ball,start,{y:height(u)})
 if(t>=-.514){
  p.wind={stroke:'forehand',wing:1,time:t,clockLead:-t,turnTime:.514,intro:clamp((t+.514)/.15),
   wide:false,highSlice:false,waiting:0,pathTilt:.18,miss:0,shift:1,abort:0,returning:false,
   originX:p.x,originZ:p.z,hit:start,shot:'top'}
 }
 if(t>=-.14&&m.timer-1/120<openTime-.14)for(const q of m.actors)if(q.side!==p.side)q.split=.14+splitDelay(q.d)
 if(t<0)return
 Object.assign(m.ball,start)
 const f=matchFlight({meanPace:false,from:start,to:dest,side:p.side,slot:p.slot,shot:'top',
  rpm:1060,curve:0,mph:47,twist:0,serve:false,box:m.lane,doubles:m.doubles})
 f.contact={feed:true,serve:false,second:false,kind:'top',wing:1,pressure:0,height:start.y,timing:'Feed',quality:1,stamina:1,cue:'Play the feed after the bounce. Build the point from the baseline.'}
 m.swing(p,'forehand','',f)
}
