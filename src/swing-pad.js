// This practice surface feeds the in-game gesture classifier. All displayed
// paths are hand-drawn guides and can be made from either side of the pad.
import {appendPoint,readStroke,swingLabels,swingCall} from './gestures.js'
import {clamp} from './physics.js'
const forms=[
 ['flat','Level swipe','Swipe across at a steady height. Tap to block a fast ball.','Flat drive','Flat'],
 ['top','Brush up','Rise diagonally or scoop under the ball and finish high.','Topspin','Kick'],
 ['slice','Cut down','Cut diagonally down. A soft cut aimed very short can drop just over the net.','Slice','Slice'],
 ['lob','Lift slowly','Lift almost straight up, slowly. A quick, short flick gives topspin.','Lob','Kick']
]
const colors=['#e0ff43','#ffac64','#80ebfa','#d2bfff']
export function swingPad(relative=true){
 return `<div class="swing-pad">
  <div class="how-intro"><h3>Try a swing</h3>${relative?'<button tabindex="0" class="try-swing" data-do="tryAim">Try aiming</button>':''}<span id="progress">0 / 4</span></div>
  <p>For a quick shot, swipe. To choose your racket side, pull left or right first, then swing back across.</p>
  <div class="pad-choice">${forms.map(([type],i)=>`<button type="button" style="--pad:${colors[i]}" data-swing="${i}" aria-label="Show ${swingLabels[type].toLowerCase()} example"><span></span>${swingLabels[type]}</button>`).join('')}</div>
  <div class="pad-screen"><canvas id="swingPad" aria-label="Draw a tennis swing"></canvas>
   <span id="pad-title"></span><output id="pad-mark" aria-live="polite"></output></div>
  <div class="pad-reads" aria-live="polite"><div>After bounce<b></b></div><div>At the net<b></b></div><div>First serve<b></b></div></div>
  <p id="pad-tip"></p>
 </div>`
}
export function mountPad(root){
 const pad=root.querySelector('#swingPad')
 if(!pad)return
 const c=pad.getContext('2d'),buttons=root.querySelectorAll('[data-swing]')
 const label=root.querySelector('#pad-mark'),tip=root.querySelector('#pad-tip')
 const reads=root.querySelectorAll('.pad-reads b'),done=new Set()
 let index=0,writing=null,path=[],hit=null,pivot=0
 const style=(w,col)=>{c.lineCap='round';c.lineJoin='round';c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function repaint(){
  const w=pad.clientWidth,h=pad.clientHeight,k=Math.min(2,window.devicePixelRatio||1)
  pad.width=Math.round(w*k);pad.height=Math.round(h*k);c.scale(k,k)
  const size=Math.min(h*.66,w*.42,193),x=w/2,y=h/2+1
  for(let j=0;j<w;j+=26){c.beginPath();c.moveTo(j,0);c.lineTo(j,h);style(1,'#96d9ff13')}
  for(let j=0;j<h;j+=26){c.beginPath();c.moveTo(0,j);c.lineTo(w,j);style(1,'#96d9ff13')}
  c.save()
  const left=path.length>1&&path.at(-1).x<path[0].x
  c.translate(x,y);c.scale(left?-size:size,size)
  const route=[
   [-.71,0,-.24,0,.37,0,.71,0],
   [-.6,.31,-.1,.44,.14,.2,.58,-.367],
   [-.56,-.344,-.25,-.16,.19,.24,.59,.31],
   [0,.454,0,.331,0,-.36,0,-.464]
  ][index]
  const [a,b,l,u,q,r,d,e]=route
  const color=colors[index],angle=Math.atan2(e-r,d-q)
  c.globalAlpha=path.length?.39:.92
  c.beginPath();c.moveTo(a,b);c.bezierCurveTo(l,u,q,r,d,e)
  c.setLineDash([8/size,7/size]);style(2/size,color);c.setLineDash([])
  c.beginPath();c.arc(a,b,7/size,0,2*Math.PI);c.fillStyle=color;c.fill()
  c.translate(d,e);c.rotate(angle)
  c.beginPath();c.moveTo(-11/size,-9/size);c.lineTo(0,0);c.lineTo(-11/size,9/size);style(3/size,color)
  c.restore()
  if(!path.length)return
  c.beginPath();c.moveTo(path[0].x,path[0].y)
  if(pivot){
   for(let i=1;i<=pivot;i++)c.lineTo(path[i].x,path[i].y)
   c.setLineDash([4,5]);style(2,'#95e9ff');c.setLineDash([])
   const q=path[pivot]
   c.beginPath();c.arc(q.x,q.y,6,0,2*Math.PI);c.fillStyle='#95e9ff';c.fill()
   c.beginPath();c.moveTo(q.x,q.y)
  }
  for(let i=pivot+1;i<path.length;i++)c.lineTo(path[i].x,path[i].y)
  style(7,'#001327');style(3.5,'white')
  const p=path[0],end=path.at(-1)
  c.beginPath();c.arc(p.x,p.y,5,0,2*Math.PI);c.fillStyle='white';c.fill()
  // Make the direction legible even when a U and an arch end level.
  for(let j=path.length-2;j>=0;j--){
   const dx=end.x-path[j].x,dy=end.y-path[j].y
   if(dx*dx+dy*dy<13*13)continue
   c.save();c.translate(end.x,end.y);c.rotate(Math.atan2(dy,dx))
   c.beginPath();c.moveTo(-10,-7);c.lineTo(0,0);c.lineTo(-10,7)
   style(3.5,'white');c.restore();break
  }
 }
 function show(){
  root.querySelector('#pad-title').textContent=hit?.setSide?(hit.setSide>0?'Right side':'Left side'):forms[index][1]
  root.querySelector('#progress').textContent=done.size+' / 4'+(done.size===4?' complete':'')
  buttons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===index))
   b.firstChild.textContent=done.has(i)?'✓':''
  })
  const block=hit&&!hit.swing
  const notes=['Before the bounce, keep it short and punch through the ball.',
   'On a low volley the same rise helps lift the ball over the tape.',
   'Cut before the bounce to put extra backspin on a volley.',
   'Use this lift to get past a player who crowds the net.']
  const form=forms[index]
  reads[0].textContent=block?'Block':form[3]
  reads[1].textContent=swingCall({volley:true},form[0],!block)
  reads[2].textContent=form[4]
  tip.textContent=hit?.setSide?(hit.setSide>0?'Right side. Forehand for right-handers, backhand for Vien.':'Left side. Backhand for right-handers, forehand for Vien.'):block?'A tap blocks the ball. Draw a longer stroke to add pace.':
   hit?(done.size===4?'All four matched. Try a moving ball in Court IQ.':notes[index]):forms[index][2]
  label.textContent=hit?(block?'Block':'✓ '+swingLabels[hit.type])+' · '+Math.round(hit.power*100)+'% power':''
  label.style.color=block?'white':'#d8fb46'
  repaint()
 }
 buttons.forEach((b,i)=>b.onclick=()=>{if(writing===null){index=i;path=[];hit=null;pivot=0;show()}})
 function add(e){
  const r=pad.getBoundingClientRect(),x=clamp(e.clientX-r.left,0,r.width),y=clamp(e.clientY-r.top,0,r.height)
  if(!appendPoint(path,x,y,e.timeStamp))return
  const read=readStroke(path,innerHeight)
  hit=read.g;pivot=read.pivot
  if(pivot)root.querySelector('#pad-title').textContent=hit.setSide>0?'Right side':'Left side'
 }
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerdown=e=>{
  if(writing!==null||e.button!==0)return
  e.preventDefault();writing=e.pointerId;pad.setPointerCapture(writing);path=[];hit=null;pivot=0;label.textContent=''
  add(e);repaint()
 }
 pad.onpointermove=e=>{
  if(writing===e.pointerId){
   for(const q of e.getCoalescedEvents?.()||[])add(q)
   add(e);repaint()
  }
 }
 pad.onpointerup=e=>{
  if(writing!==e.pointerId)return
  add(e);writing=null
  // Example tabs only display a guide. Credit the stroke actually drawn,
  // even when it is a different shape or direction from the example.
  index=forms.findIndex(r=>r[0]===hit.type)
  if(hit.swing)done.add(index)
  show()
 }
 pad.onlostpointercapture=pad.onpointercancel=e=>{if(writing===e.pointerId){writing=null;path=[];hit=null;pivot=0;show()}}
 show()
 const resize=new ResizeObserver(()=>{if(!pad.isConnected){resize.disconnect();return}repaint()})
 resize.observe(pad)
}
