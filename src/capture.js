import bank from './serve-study.js'
import {clamp} from './physics.js'

// Piecewise cubic with a shared tangent across frame boundaries. Values
// are in metres about the server's position before starting the toss.
export function capturePoint(second,t,k,out){
 const {poses,zero,fps}=bank[second?1:0]
 const frame=clamp(zero+t*fps,0,poses.length-1)
 const j=Math.floor(frame),u=frame-j
 const a=poses[Math.max(0,j-1)],b=poses[j],c=poses[Math.min(j+1,poses.length-1)],d=poses[Math.min(j+2,poses.length-1)]
 const e=i=>.0001*(b[i]+.5*u*(c[i]-a[i]+u*(2*a[i]-5*b[i]+4*c[i]-d[i]+u*(3*(b[i]-c[i])+d[i]-a[i]))))
 out.x=e(k*3);out.y=e(k*3+1);out.z=e(k*3+2)
 return out
}
export const captureSource=second=>bank[second?1:0]
export function capturedToss(t,second,scale){
 const h=capturePoint(second,t,4,{})
 return {x:h.x/scale,y:h.y/scale+.052,z:h.z/scale-.015}
}
// Subtract the camera fit's horizontal origin. In the common serve rig,
// x=0 is under the belt rather than at the crop's reference line.
export function captureOffset(second){
 const hip=i=>capturePoint(second,0,i,{}).x
 return (hip(6)+hip(7))*.5
}
export function capturedImpact(second,scale){
 const h=capturePoint(second,0,15,{})
 return {x:(h.x-captureOffset(second))/scale,y:h.y/scale,z:h.z/scale}
}
