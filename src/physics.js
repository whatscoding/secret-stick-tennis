// World coordinates in metres: the net lies on z=0. Player one defends positive z.
export const W=4.115, DOUBLES=5.485, SERVICE=6.40, BASE=11.885, BALL=.0335
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export const lerp=(a,b,t)=>a+(b-a)*t
export const ease=x=>(x=clamp(x),x*x*(3-2*x))
export const smooth=(v,t,s,dt)=>lerp(v,t,1-Math.exp(-s*dt))
export const POST=DOUBLES+.914,STICK=W+.914
export const netY=(x,singles=false)=>.914+.156*Math.min(1,Math.abs(x)/(singles?STICK:POST))**2
export const randSeed=seed=>{
 const r=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
 r.state=()=>seed|0
 return r
}
// Legal contact uses the compressed contact patch. The centre service
// stripe has half its thickness inside each box.
export function inBounds(x,z,side,width,serve=false,box=0,rx=.018,rz=.021) {
 return -z*side>=0&&Math.abs(z)<=(serve?SERVICE:BASE)+rz&&
  Math.abs(x)<=(serve?W:width)+rx&&(!serve||box*x>=-.025-rx)
}
export const legal=(f,width)=>inBounds(f.x1,f.z1,f.side,width,f.serve,f.box,f.printX,f.printZ)
export const clears=f=>!f.blocked

// All modes, including Stroke Lab, read the integrated 180 Hz path.
export function sample(f,t,out={}){
 if(t===0){out.x=f.x0;out.y=f.y0;out.z=f.z0;return out}
 if(t===f.length){out.x=f.x1;out.y=BALL;out.z=f.z1;return out}
 if(t===f.cross&&f.net){out.x=f.net.x;out.z=0;out.y=f.net.y;return out}
 const slice=f.path[t>f.length?1:0],u=clamp(t-slice.t,0,slice.duration)
 const j=Math.min(slice.count-2,Math.floor(u*slice.hz)),k=3*j,a=slice.xyz
 const r=clamp((u-j/slice.hz)/(j===slice.count-2?slice.duration-j/slice.hz:1/slice.hz))
 out.x=lerp(a[k],a[k+3],r);out.y=lerp(a[k+1],a[k+4],r);out.z=lerp(a[k+2],a[k+5],r)
 return out
}
// In point races the first player serves once, then each side serves two.
// Only the five-point quick format has a sudden-death finish.
const race=f=>f==='quick'||f==='breaker'||f==='eleven'||f==='team'
export function addScore(score,side,format){
 // game is one standard advantage game, short is first to two games, set
 // is first to six by two with a 7 point tiebreak at six games all.
 const i=side===1?0:1,j=1-i
 score.pts[i]++
 score.total++
 let game=false,winner=0
 if(format==='quick'){
  if(score.pts[i]>=5)winner=side
 }else if(race(format)||score.tb){
  const target=score.tb?7:format==='eleven'?11:format==='team'?21:7
  if(score.pts[i]>=target && score.pts[i]-score.pts[j]>=2){
   winner=side
   if(score.tb) {score.games[i]++;game=true}
  }
 }else if(score.pts[i]>=4&&score.pts[i]-score.pts[j]>=2){
  game=true
  score.games[i]++
  if(format==='game'||(format==='short'&&score.games[i]===2)||(format==='set'&&score.games[i]>=6&&score.games[i]-score.games[j]>=2))winner=side
  if(!winner) {
   score.pts=[0,0]
   score.tb=score.games[0]===6&&score.games[1]===6
  }
 }
 return {game,winner}
}
export function scoreboard(score,format) {
 const {games,pts,tb}=score
 const raw=tb||race(format)
 const isSet=['short','set'].includes(format)
 const deuce=!raw&&Math.min(...pts)>=3
 const labels=pts.map((x,i)=>raw?String(x):x>=4&&x-pts[1-i]>=2?'W':deuce?(x>pts[1-i]?'AD':'40'):['0','15','30','40'][x])
 const mayWin=i=>{let copy={...score,pts:[...pts],games:[...games]};return addScore(copy,i===0?1:-1,format)}
 let signal=''
 if(mayWin(0).winner||mayWin(1).winner)signal='Match point'
 else if(mayWin(0).game||mayWin(1).game)signal='Game point'
 if(deuce&&pts[0]===pts[1])signal='Deuce'
 if(tb&&!signal)signal='Tiebreak'
 return {isSet,labels,games,signal}
}
export function serverIndex(score,format,count) {
 const n=score.pts[0]+score.pts[1],g=score.games[0]+score.games[1]
 return (g+(race(format)||score.tb?Math.floor((n+1)/2):0))%count
}
