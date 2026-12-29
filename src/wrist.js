// Motion stays on the phone. Integrate angular rate only within one armed
// stroke. The two horizontal axes are learned from a player's flat brush,
// avoiding any assumption about which edge of the phone is the string bed.
import {clamp} from './physics.js'
const {abs,hypot,min,max,sign}=Math
export const direction=(q)=>q<-.25?-1:q>.25?1:0
export const strokeAim=(x,y)=>({x:clamp((x-.5)/.39,-1,1),z:clamp((y-.5)/.43,-1,1)})
export class Wrist{
 constructor(hand=1){
  this.hand=hand
  this.calibrated=false
  this.neutral()
 }
 neutral(){
  this.bias=[0,0,0];this.n=0;this.idle=0;this.last=null;this.ready=false
  this.calibrated=false;this.disarm()
 }
 disarm(){this.stroke=null}
 arm(t){
  if(!this.ready)return false
  this.stroke={start:t,peak:0,travel:0,vector:[0,0,0],samples:0}
  return true
 }
 read(rate,t,autonomous=false){
  if(!rate||![rate.alpha,rate.beta,rate.gamma,t].every(Number.isFinite))return
  const v=[rate.alpha,rate.beta,rate.gamma]
  const step=t-(this.last??t)
  this.last=t
  if(step>135||step<0){
   if(this.stroke){this.disarm();return {cancel:true}}
   if(!this.ready){this.idle=0;this.n=0}
   return
  }
  if(!this.ready){
   if(hypot(...v)>16){this.n=0;this.idle=0;return}
   this.n++
   this.idle+=step
   for(let i=0;i<3;i++)this.bias[i]+=(v[i]-this.bias[i])/this.n
   if(this.n>=7&&this.idle>=480){this.ready=true;return {still:true}}
   return
  }
  if(!this.stroke&&autonomous&&this.calibrated)this.arm(t-step)
  const s=this.stroke
  if(!s)return
  const d=v.map((n,i)=>n-this.bias[i])
  const speed=hypot(...d)
  // Measure one directional pulse, not the time the player has been ready.
  if(!s.samples&&speed<29){s.start=t;return}
  if(s.samples&&(t-s.last>83||t-s.start>475)){this.arm(t-step);return}
  const elapsed=t-s.start
  if(elapsed>1350){this.disarm();return {cancel:true}}
  if(step<1||elapsed<0)return
  if(speed>800){this.disarm();return {cancel:true}}
  if(speed>24){
   const dt=min(45,elapsed,step)*.001
   s.last=t
   s.peak=max(speed,s.peak);s.travel+=speed*dt;s.samples++
   for(let j=0;j<3;j++)s.vector[j]+=dt*d[j]
  }
  const [a,b,g]=s.vector
  const mag=hypot(a,b,g),sweep=hypot(a,g)
  // A fast flick at 30 Hz may already be slowing down by its third sample.
  // A tap, random movement or isolated spike cannot pass the coherence test.
  const fast=s.samples>=2&&mag>=10&&elapsed>=22
  if(s.peak<60||!fast&&(s.samples<3||elapsed<34)||mag<6.3||mag<s.travel*.68)return
  if(mag<10&&elapsed<100&&speed>s.peak*.70)return
  this.disarm()
  if(!this.calibrated){
   if(sweep<3||sweep<mag*.46)return {cancel:true,flat:true}
   this.axis=[a/sweep,g/sweep];this.calibrated=true
   return {learned:true}
  }
  const across=a*this.axis[0]+g*this.axis[1]
  const rise=b/mag
  const type=rise>.86&&elapsed>108?'lob':rise>.33?'top':rise<-.31?'slice':'flat'
  const fore=abs(across)>mag*.48?sign(across):0
  return {type,wing:fore,dx:clamp(-this.hand*across/mag,-1,1),swing:true,arc:clamp(rise,-1,1),
   power:clamp(.43+min(285,s.peak)*.00128+min(21,mag)*.006),tempo:clamp(s.peak/233),
   brush:clamp(abs(rise)*1.25)}
 }
}
