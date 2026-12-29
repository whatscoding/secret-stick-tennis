import {sight} from './aim-art.js'
import {drawSweep} from './sweep.js'
import {fromBall,pointerAim} from './placement.js'
import {appendPoint,readSwing,swingLabels} from './gestures.js'
import {clamp} from './physics.js'

const intro=[
 'Start anywhere. Point the end of the trail left, straight or right. A longer swipe goes deeper.',
 'Start on the ball to send it back. Start beside the ball to change lanes. Above goes deep, below goes short.',
 'Start on the left or right to aim. Above center goes deep, below goes short.'
]
const hints=[
 'Try curving your swing the other way at the end. Tap without swiping to block back to the sender.',
 'The dashed line shows the incoming ball. Try the same swipe starting in two different places.',
 'Try starting two identical swipes on opposite sides of the screen.'
]
export function aimPad(mode=0){
 return `<div class="swing-pad aim-pad">
  <div class="how-intro"><h3>Try aiming</h3><button class="try-swing" data-do="howPage-3">Try swings</button></div>
  <p>${intro[mode]}</p>
  <div class="pad-choice">${['From left','Center','From right'].map((v,i)=>'<button type="button" style="--pad:var(--cyan)" data-feed="'+(i-1)+'">'+v+'</button>').join('')}</div>
  <div class="pad-screen"><canvas id="aimPad" aria-label="${intro[mode]}"></canvas></div>
  <div class="pad-reads" aria-live="polite"><div>Target<b></b></div><div>Depth<b></b></div><div>Stroke<b></b></div></div>
  <p id="pad-tip">${hints[mode]}</p>
 </div>`
}
export function mountAim(root,mode=0){
 const pad=root.querySelector('#aimPad')
 if(!pad)return
 const c=pad.getContext('2d'),reads=root.querySelectorAll('.pad-reads b')
 const choices=root.querySelectorAll('[data-feed]'),tip=root.querySelector('#pad-tip')
 let base,area,dir=-1,path=[],held=null,aim=null,ball=null,w=0,h=0
 const point=(x,y,r,fill,line=null,b=1)=>{
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=b;c.stroke()}
 }
 const line=(a,b,color,r)=>{
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
  c.strokeStyle=color;c.lineWidth=r;c.stroke()
 }
 function draw(){
  const scale=Math.min(2,devicePixelRatio||1)
  const rect=pad.getBoundingClientRect()
  if(!rect.width||!rect.height)return
  w=rect.width;h=rect.height
  pad.width=Math.round(w*scale);pad.height=Math.round(h*scale);c.scale(scale,scale)
  const swing=path.length?readSwing(path,h,path.at(-1).t,base,mode===0):null
  if(swing)aim=swing.aim
  const mid=w*.5,floor=h*.115,net=h*.48,d=Math.min(w*.27,h*.32)
  const source={x:mid+dir*d*.585,y:floor}
  ball={x:mid-dir*d*.46,y:h*.682}
  c.lineWidth=1;c.lineCap='round';c.lineJoin='round'
  c.fillStyle='#194774';c.fillRect(mid-d,floor,2*d,(net-floor)*2)
  c.strokeStyle='#acd6eabc';c.strokeRect(mid-d,floor,2*d,(net-floor)*2)
  const half=(net-floor)*.538
  for(const sign of [-1,1]){
   const x=mid+sign*d*.75
   line({x,y:floor},{x,y:2*net-floor},'#bbe6f6bb',1)
   line({x:mid-d*.75,y:net+sign*half},{x:mid+d*.75,y:net+sign*half},'#bbe6f6a8',1)
  }
  line({x:mid,y:net-half},{x:mid,y:net+half},'#bbe6f6a8',1)
  line({x:mid-d*1.1,y:net},{x:mid+d*1.1,y:net},'#d7f5fe',2)
  c.setLineDash([4,5]);line(source,ball,'#7adfff',2);c.setLineDash([])
  const lime='#e6ff3e',sky='#64e9ff'
  point(source.x,source.y,5,sky,'#051731',1.5)
  if(aim){
   const goal={x:mid+d*.59*aim.x,y:floor+(net-floor)*(.207+aim.z*(aim.z>0?.224:.14))}
   const r=Math.min(13.5,d*.225)
   const rail=c.createLinearGradient(ball.x,ball.y,goal.x,goal.y)
   rail.addColorStop(0,'#9ffbff22');rail.addColorStop(.57,'#ceff83dd');rail.addColorStop(1,'#e6ff3e')
   line(ball,goal,rail,1.9)
   sight(c,goal.x,goal.y,r,r*.73)
  }else{
   c.fillStyle='#c7eaff';c.font='italic 800 13px Game, sans-serif';c.textAlign='center'
   c.fillText(['SWIPE ANYWHERE','START HERE','PRESS TO AIM'][mode],mode===1?ball.x:mid,Math.min(h-8,ball.y+40))
   if(mode===0){
    const x=mid+d*.86,y=h*.835
    for(const s of [-1,0,1]){
     const a={x:x+s*26,y:y-29+Math.abs(s)*8},col=s?'#91d2f2bb':'#cdeeff'
     line({x,y},a,col,1.6)
     for(const k of [-1,1])line({x:a.x-s*5+k*4,y:a.y+5+k*s*4},a,col,1.7)
    }
   }
   if(mode===1)for(const s of [-1,1]){
    const x=ball.x+34*s,y=ball.y
    line({x:x-s*13,y},{x,y},'#85c0df',1.7)
    for(const r of [-1,1])line({x:x-s*6,y:y+5*r},{x,y},'#85c0df',1.7)
   }
  }
  point(ball.x,ball.y,15,'#e4ff4412','#eeff9680')
  point(ball.x,ball.y,8.2,lime,'#0a1833',1.5)
  c.strokeStyle='#ffffee';c.lineWidth=1.8
  c.beginPath();c.arc(ball.x-6,ball.y+5,7,-1.67,.34);c.stroke()
  if(swing)drawSweep(c,{...swing,path,value:swing.g},path[0],swing.g.type,1)
  const g=swing?.g
  reads[0].textContent=!aim?'—':Math.abs(aim.x)<.30?'Middle':aim.x>0?'Right':'Left'
  reads[1].textContent=!aim?'—':g.type==='drop'||aim.z>.53?'Short':g.type==='lob'||aim.z<-.31?'Deep':'Normal'
  reads[2].textContent=!g?'—':!g.swing?'Block':swingLabels[g.type]
  if(aim)tip.textContent=mode===0?(!g.swing?
   'A tap blocks the ball back. Swipe from the same spot to aim for either corner.':
   'The arrow follows your finish. Try a shorter swipe in the same direction to bring the ball in.'):
   'Your first touch sets the target. The rest of the swing sets spin and pace.'
 }
 function feed(k){
  if(held!=null)return
  dir=k;path=[];aim=null
  tip.textContent=hints[mode]
  choices.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.feed===dir)))
  draw()
 }
 choices.forEach(b=>b.onclick=()=>feed(+b.dataset.feed))
 const coord=e=>{
  return {x:clamp(e.clientX-area.left,0,w),y:clamp(e.clientY-area.top,0,h)}
 }
 pad.onpointerdown=e=>{
  if(held!=null||e.button!==0||!ball)return
  e.preventDefault()
  area=pad.getBoundingClientRect()
  held=e.pointerId;pad.setPointerCapture(held)
  const a=coord(e)
  base=mode===0?{x:dir*.78,z:0}:mode===1?fromBall(a.x,a.y,w,h,ball,dir*.78):pointerAim(a.x,a.y,w,h)
  path=[{...a,t:e.timeStamp}];draw()
 }
 pad.onpointermove=e=>{
  if(held!==e.pointerId)return
  const a=coord(e)
  if(appendPoint(path,a.x,a.y,e.timeStamp))draw()
 }
 pad.onpointerup=e=>{if(e.pointerId===held){pad.onpointermove(e);held=null;draw()}}
 pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===held){held=null;feed(dir)}}
 feed(-1)
 const resize=new ResizeObserver(()=>{if(!pad.isConnected){resize.disconnect();return}if(held==null)feed(dir)})
 resize.observe(pad)
}
