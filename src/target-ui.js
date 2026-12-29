import {BASE,DOUBLES,SERVICE,W,sample} from './physics.js'
import {callText,distanceText,nameOf} from './review.js'
import {tryTarget} from './target-test.js'
import {lessons} from './lessons.js'

const X=x=>157+21.5*x,Y=z=>319+21.5*z
const px=x=>x.toFixed(2)
const pct=n=>Math.round(2*n)+'%'
const arrow=(x,y,w,h,fill)=>{
 const distance=Math.hypot(w,h)
 if(distance<6)return ''
 return `<g transform="translate(${x} ${y}) rotate(${Math.atan2(h,w)*180/Math.PI})" fill="${fill}">
   <path d="M0 -1.6H${distance-3}V-4L${distance+3} 0L${distance-3} 4V1.6H0Z"/></g>`
}
function route(f,color,dashed,stop){
 if(f.blocked)return ''
 const t=Math.min(f.length,stop)
 let points=''
 for(let i=0;i<=28;i++){
  const p=sample(f,f.cross+(t-f.cross)*i/28)
  points+=(i?'L':'M')+px(X(p.x))+' '+px(Y(p.z))
 }
 const bounce=sample(f,t)
 return `<path d="${points}" fill="none" stroke="${color}" stroke-width="2.4" ${dashed?'stroke-dasharray="5 4"':''}/>
 <circle cx="${X(bounce.x)}" cy="${Y(bounce.z)}" r="3.7" fill="${color}"/>`
}
function plot(s,q,changed){
 const [lo,hi,near,far]=s.window
 const target=q.to,tx=X(target.x),ty=Y(target.z)
 const markers=s.players.filter(p=>p.side<0).map(p=>{
  const x=X(p.x),y=Math.max(13,Y(p.z))
  return `<g>${arrow(x,y,p.vx*6,p.vz*6,'#ff8891')}
   <circle cx="${x}" cy="${y}" r="8.3" fill="#011936" stroke="#ff8591" stroke-width="1.5"/>
   <path transform="translate(${x} ${y})" d="M-3 -3L0 0L3 -3M-3 1.5L0 4.5L3 1.5" stroke="#ff9ba2" stroke-width="2" fill="none"/></g>`
 }).join('')
 const gap=q.crossing&&Math.abs(q.front.z)<7.5?`<path d="M${X(q.front.x)} ${Y(q.front.z)}H${X(q.crossing.x)}" stroke="#ff99ac" stroke-width="1.7" stroke-dasharray="2 3"/>`:''
 return `<defs>
   <linearGradient id="aimcourt" x1="0" x2=".3" y1="0" y2="1"><stop stop-color="#123767"/><stop offset="1" stop-color="#092042"/></linearGradient>
   <pattern id="aimHatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L6 6" stroke="#75e8ff" opacity=".22" stroke-width="1"/></pattern>
  </defs>
  <rect width="314" height="338" rx="10" fill="url(#aimcourt)"/>
  <rect x="${X(-s.width)}" y="${Y(-BASE)}" width="${43*s.width}" height="${BASE*21.5}" fill="#155797"/>
  <g stroke="#e0f3ff" stroke-width="1.25" fill="none" opacity=".82">
   <path d="M${X(-DOUBLES)} 319V${Y(-BASE)}H${X(DOUBLES)}V319 M${X(-W)} 319V${Y(-BASE)} M${X(W)} 319V${Y(-BASE)} M${X(-W)} ${Y(-SERVICE)}H${X(W)} M157 ${Y(-SERVICE)}V319 M157 ${Y(-BASE)}v5"/>
   <path d="M23 319H291" stroke-width="3"/>
  </g>
  <rect x="${X(lo)}" y="${Y(-far)}" width="${21.5*(hi-lo)}" height="${21.5*(far-near)}" fill="#42eeff" fill-opacity=".14" stroke="#77ffff" stroke-dasharray="3 3" stroke-width="1"/>
  <rect x="${X(lo)}" y="${Y(-far)}" width="${21.5*(hi-lo)}" height="${21.5*(far-near)}" fill="url(#aimHatch)"/>
  ${route(s.f,'#e1ff29',false,s.played)}
  ${changed?route(q.path,q.inside?'#60ffff':'#ffac7d',true,q.path.length):''}
  ${gap}${markers}
  <circle cx="${X(s.f.aim.x)}" cy="${Y(s.f.aim.z)}" r="5.2" fill="#102a54" stroke="#e1ff29" stroke-width="2"/>
  <g transform="translate(${tx} ${ty})" stroke="#6afaff" fill="none" stroke-width="2.3">
   <circle r="10" stroke="#052243" stroke-width="4.7"/><circle r="10"/>
   <path d="M-16 0H-8M16 0H8M0 -16V-8M0 16V8"/></g>
  <text x="157" y="333" font-size="10" text-anchor="middle" fill="#a5ccec" font-family="Body" font-weight="800" letter-spacing="2">NET</text>`
}
function describe(q){
 const {x,z}=q.to
 const side=Math.abs(x)<.1?'Middle':distanceText(x)+(x<0?' left':' right')
 return side+' · '+distanceText(z)+' deep'
}
function diagnosis(q,changed){
 const {path:f,read,decision,original,crossing,front}=q
 const gap=crossing&&Math.abs(front.z)<7.5?
  `At the front player’s depth, the ball would be ${distanceText(crossing.y)} high and ${distanceText(crossing.gap)} to the side.`:''
 const clear=f.blocked?'Net':f.tape?'Net cord':distanceText(f.clearance)+' over net'
 const guide=decision<39?read.tip:read.why
 return `<div class="target-score">
  <div><small>Played read</small><strong>${pct(original)}</strong></div><span>→</span>
  <div><small>${changed?'Test read':'Same aim'}</small><strong>${pct(decision)}</strong></div></div>
  <div class="target-call"><b>${clear}</b><b class="${q.inside?'':'bad'}">${callText(f,q.width)}</b></div>
  <p>${guide}</p>
  <p class="target-detail">${gap||read.evidence||'The arrows show movement at contact. Look for room behind a recovering player.'}</p>`
}
function scene(a){
 const point=a.match.reviews[a.reviewIndex]
 return {s:point.point[a.shotIndex],prev:point.point[a.shotIndex-1],l:lessons[point.lesson]}
}
export function targetPanel(a,{box,mini,big}){
 const {s,l}=scene(a)
 return box('Test a target',`<div class="target-lab">
  <div class="target-key"><span>${l.name}</span><strong>${nameOf(s)}</strong></div>
  <div class="target-map">
   <button id="targetPick" type="button" aria-describedby="targetInfo" aria-label="Aim on the far court. Use arrow keys to move the target.">
    <svg aria-hidden="true" viewBox="0 0 314 338"></svg>
   </button>
   <div class="target-legend"><span>Played</span><span>Test aim</span><span>Opponents</span></div>
  </div>
  <div class="target-info">
   <p id="targetInfo">Tap or drag inside the shaded area to move your aim. The swing and timing stay the same.</p>
   <div class="target-destination"><strong id="targetMark"></strong><button class="mini" type="button" id="targetReset">Reset</button></div>
   <div id="targetRead" aria-live="polite" aria-atomic="true"></div>
   <div class="target-buttons">${big('trainTarget','Practice this target','play',true)}${mini('close','Review','back')}</div>
  </div>
  <p class="target-note">The read covers strategy and shot choice. The path assumes no interception and holds defenders at contact. Testing an aim leaves your score unchanged.</p>
 </div>`,'targetBox')
}
export function mountTarget(a,panel){
 const {s,prev,l}=scene(a)
 const button=panel.querySelector('#targetPick'),svg=button.querySelector('svg')
 const {x,z}=s.f.aim
 let finger=null
 function update(left,depth){
  const q=tryTarget(s,prev,l,left,depth)
  a.trialAim=q.to
  const changed=Math.abs(q.to.x-x)+Math.abs(q.to.z-z)>.005
  svg.innerHTML=plot(s,q,changed)
  panel.querySelector('#targetMark').textContent=describe(q)
  panel.querySelector('#targetRead').innerHTML=diagnosis(q,changed)
  button.setAttribute('aria-label','Test aim. '+describe(q)+'. Use arrow keys to move the target.')
 }
 function move(e){
  const r=svg.getBoundingClientRect()
  const left=((e.clientX-r.left)*314/r.width-157)/21.5,depth=(319-(e.clientY-r.top)*338/r.height)/21.5
  update(left,depth)
 }
 button.onpointerdown=e=>{
  if(finger!=null||e.button!==0)return
  finger=e.pointerId;button.setPointerCapture(finger);move(e)
 }
 button.onpointermove=e=>{if(e.pointerId===finger)move(e)}
 button.onpointerup=button.onlostpointercapture=button.onpointercancel=e=>{if(e.pointerId===finger)finger=null}
 button.onkeydown=e=>{
  const d={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,.25],ArrowDown:[0,-.25]}[e.key]
  if(d){
   e.preventDefault();e.stopPropagation()
   update(a.trialAim.x+d[0],-a.trialAim.z+d[1])
  }else if(e.key==='Home'){e.preventDefault();update(x,-z)}
 }
 panel.querySelector('#targetReset').onclick=()=>update(x,-z)
 update(a.trialAim?.x??x,-(a.trialAim?.z??z))
}
