import {clamp,lerp} from './physics.js'
// Monotone Hermite interpolation preserves hand-timed pauses and pins
// repeated foot marks. Empty follow-throughs don't spring past the keys.
const slopes=new WeakMap()
function tangents(rows){
 let saved=slopes.get(rows)
 if(saved)return saved
 saved=rows.map((p,i)=>p.map((x,k)=>{
  const a=rows[i-1],b=rows[i+1]
  if(!a||!b)return 0
  const m=(x-a[k])/(p[0]-a[0]),n=(b[k]-x)/(b[0]-p[0])
  return m*n<=0?0:2*m*n/(m+n)
 }))
 slopes.set(rows,saved)
 return saved
}
export function key(rows,time){
 const t=clamp(time,rows[0][0],rows.at(-1)[0])
 let i=0
 while(i<rows.length-2&&t>rows[i+1][0])i++
 const a=rows[i],b=rows[i+1],dt=b[0]-a[0],s=(t-a[0])/dt
 const mix=s*s*(3-2*s),k=s*(1-s)*dt
 const der=tangents(rows),m=der[i],n=der[i+1],data=[]
 for(let j=1;j<a.length;j++)data.push(lerp(a[j],b[j],mix)+k*((1-s)*m[j]-s*n[j]))
 return data
}
