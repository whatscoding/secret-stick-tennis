import {clamp,lerp} from './physics.js'

// The two normalized axes already understood by match play, bots, the
// controller, mobile and online guests. Screen Y points toward the player.
export function pointerAim(x,y,w,h){
 const lane=(v,range,margin)=>{
  const n=Math.abs(v)/range
  const edge=clamp((n-.48)/(.52-margin))
  return Math.sign(v)*Math.min(1,n+margin*edge*edge*(3-2*edge))
 }
 const a=lane(x/w-.5,.354,.16)
 return {x:Math.abs(a)<.052?0:a,z:lane(y/h-.514,.349,.198)}
}

// 0 = point the end of the trail, 1 = start relative to the ball, 2 = screen.
// Older input fixtures and saved settings used a two-way ballAim switch.
export const aimMode=p=>p.aimMode??(p.ballAim?1:2)

// Read the direction the player drew at the tip of the trail. Integrate by
// distance instead of event count: touch, coalesced mouse and stylus samples
// can be anywhere from one pixel to a whole swipe apart. Skip the last few
// pixels so the thumb rolling off the glass can't redirect a good finish.
export function trailAim(path,pivot=0,base={x:0,z:0}){
 const end=path.at(-1)
 if(!end||path.length<=pivot+1)return {aim:base,tip:null}
 const length=[0]
 for(let j=path.length-1;j>pivot;j--){
  const a=path[j],b=path[j-1]
  length.push(length.at(-1)+Math.hypot(a.x-b.x,a.y-b.y))
 }
 const span=length.at(-1)
 if(span<=16)return {aim:base,tip:null}
 const back=d=>{
  let j=1
  while(j<length.length-1&&length[j]<d)j++
  const a=path[path.length-j],b=path[path.length-j-1]
  const u=clamp((d-length[j-1])/Math.max(.001,length[j]-length[j-1]))
  return {x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u)}
 }
 const trim=Math.min(span*.08,4)
 const window=Math.min(span-trim,clamp(span*.36,23,38))
 const head=back(trim)
 let from=back(trim+window)
 // At a tight U-turn follow the outgoing leg instead of cancelling the
 // two opposite legs together and amplifying a tiny left/right wobble.
 if(Math.hypot(head.x-from.x,head.y-from.y)<window*.40)from=back(trim+window*.49)
 const dx=head.x-from.x,dy=head.y-from.y
 const scale=Math.hypot(dx,dy)
 if(scale<2)return {aim:base,tip:null}
 const vx=dx/scale,vy=dy/scale
 const steer=clamp((Math.abs(vx)-.115)/.885)
 const x=steer?Math.sign(vx)*steer*(1.12-.12*steer):0
 // A compact punch lands short, a normal brush stays at rally depth, and
 // full extension drives deep. Downward slices can still go to the baseline.
 const z=clamp((64-span)/39)-clamp((span-87)/56)
 return {aim:{x,z},tip:{x:vx,y:vy}}
}

// Aim from the ball as last drawn, never from a simulation sample in the
// future. The quiet area absorbs finger width, motion and small offsets.
// Use the available room on each side so a wide pass can still be returned
// to either corner. Hitting the ball itself sends it back to the launch lane.
export function fromBall(x,y,w,h,ball,source){
 const unit=Math.min(w,h)
 const quiet=clamp(unit*.041,15,33)
 const axis=(press,anchor,extent,range,margin,home)=>{
  const d=press-anchor
  if(Math.abs(d)<=margin)return home
  const edge=(d<0?anchor:extent-anchor)-6
  const span=Math.max(margin+28,Math.min(edge,range))
  const u=clamp((Math.abs(d)-margin)/(span-margin))
  // Ease in, then give a clear cross-court redirection within one thumb span.
  return lerp(home,Math.sign(d),u*(1+.35*u*(1-u)))
 }
 const lateral=Math.min(w*.32,unit*.39,285)
 const depth=Math.min(h*.255,unit*.29,188)
 return {
  x:axis(x,ball.x,w,lateral,quiet,clamp(source,-1,1)),
  z:axis(y,ball.y,h,depth,quiet*1.2,0)
 }
}

// The inset is also a direct aiming surface. Invert the existing legal
// target intervals so it shows the same spots as the rally/serve resolver.
// A lob, drop or volley has its own playable depth range.
export function aimAt(spot,worldX,worldZ){
 const mid=spot(0,0),right=spot(1,0)
 const direction=worldZ<mid.z?1:-1
 const edge=spot(0,direction)
 return {x:clamp((worldX-mid.x)/(right.x-mid.x||1),-1,1),
  z:-direction*clamp((worldZ-mid.z)/(edge.z-mid.z||1))}
}
export function onIncoming(app,x,y){
 const m=app.match,b=app.view?.screenBall
 return !!(aimMode(app.pref)===1&&b&&m.phase==='live'&&m.me===m.active&&
  Math.hypot(x-b.x,y-b.y)<clamp(Math.min(app.view.width,app.view.height)*.044,16,30))
}
// Only the first touch competes with the floating stick. Catch a swipe
// beside a low left ball while keeping the resting thumb corner for feet.
// A second finger remains free to swing anywhere while steering.
export function canSwingHere(app,x,y,w,h){
 if(onIncoming(app,x,y))return true
 const m=app.match,b=app.view?.screenBall
 if(aimMode(app.pref)!==1||!b||m.phase!=='live'||!m.me?.plan||m.me!==m.active||
     b.x<0||b.y<0||b.x>w||b.y>h||x<w*.23&&y>h*.74)return false
 const reach=Math.min(w*.32,Math.min(w,h)*.39,285)
 const height=clamp(Math.min(w,h)*.10,33,60)
 return Math.abs(x-b.x)<reach&&Math.abs(y-b.y)<height
}
export function pickAim(app,x,y,w,h){
 const m=app.match,view=app.view
 const mode=aimMode(app.pref)
 const fallback=()=>mode===0?{x:0,z:0}:pointerAim(x,y,w,h)
 if(!view||!m?.me||view.match!==m||view.width!==w||view.height!==h)return fallback()
 const p=m.me,launch=m.flight
 const serve=(m.phase==='serve'||m.phase==='toss')&&m.serving===p
 const spot=serve?(a,b)=>m.serviceSpot(a,b):(a,b)=>m.aim(p,'flat',a,b,true)
 const map=view.aimMap
 if(mode!==0&&app.pref.hints&&map&&map.serve===serve&&!onIncoming(app,x,y)){
  const X=(x-map.x)/map.s,Z=(y-map.net)/map.s
  if(Math.abs(X)<6.83&&Z> -13.2&&Z<.87)return aimAt(spot,X,Z)
 }
 if(serve||mode===2||m.phase!=='live'||m.active!==p||!launch||
    !Number.isFinite(launch.x0)||launch.side===p.side)return fallback()
 if(mode===0)return {x:clamp(launch.x0/spot(1,0).x,-1,1),z:0}
 if(!view.screenBall)return fallback()
 const ball=view.screenBall
 if(!Number.isFinite(ball.x+ball.y)||ball.x<0||ball.y<0||ball.x>w||ball.y>h)return fallback()
 return fromBall(x,y,w,h,ball,launch.x0/spot(1,0).x)
}
