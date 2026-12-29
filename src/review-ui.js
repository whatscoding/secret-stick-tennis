import {BASE,DOUBLES,SERVICE,STICK,W,sample,legal,netY} from './physics.js'
import {roster} from './roster.js'
import {compare,nameOf,alternatives,takeAway,callText,distanceText,retryFeed,underPressure} from './review.js'

import {scoreBars} from './coach-ui.js'
import {lessons,pairIndex} from './lessons.js'

const color={played:'#e4ff33',out:'#ff876f',other:'#63efff'}
const fix=x=>x.toFixed(2)
const num=x=>String(x).padStart(2,'0')
const tone=(s,f)=>f.blocked||!legal(f,s.width)&&!(f===s.f&&s.returned&&s.played<f.length)?color.out:color.played
function line(f,until,project,from=0){
 let path=''
 for(let i=0;i<=44;i++){
  const q=sample(f,from+(until-from)*i/44)
  const [x,y]=project(q)
  path+=(i?'L':'M')+fix(x)+' '+fix(y)
 }
 return path
}
const ring=([x,y],tone,size=4,solid=false)=>`<circle cx="${x}" cy="${y}" r="${size}" fill="${solid?tone:'#052051'}" stroke="${solid?'#071a34':tone}" stroke-width="1.35"/>`
function chart(r,index,alt){
 const s=r.point[index],f=s.f,w=s.width,compare=alt!==f
 const stop=f.blocked?f.cross:Math.min(f.length,s.played)
 const end=alt.blocked?alt.cross:alt.length
 const base=16.6
 const x=p=>97+10*p,y=p=>(base+p)*10
 const proj=q=>[x(q.x),y(q.z)]
 const net=10*(r.doubles?DOUBLES+.914:STICK)
 const player=(p)=>{
  const q=[x(p.x),y(p.z)],hot=p.slot===s.slot
  return `<g transform="translate(${q.join(' ')})" fill="#092953" stroke="${hot?'white':'#87b9ed'}" stroke-width="1.45">
   <circle r="${hot?8:6.3}"/><path d="M-2.3 ${-p.side*1}l2.3 ${-p.side*2.1} 2.3 ${p.side*2.1}" stroke-linecap="round" fill="none"/>
   <path d="M-2 ${p.side*2}H2"/></g>`
 }
 const group=compare?color.other:tone(s,f)
 const prior=r.point.slice(Math.max(0,index-3),index).filter(v=>v.inside)
 const after=Math.min(s.played,f.second)
 const dim=compare?.55:1
 const endMark=(g,t,c)=>ring(proj(sample(g,t)),c,4.55,true)
 return `<svg class="board" role="img" aria-label="Top view. The near team is at the bottom. A ring marks the intended target. A dot marks the bounce or interception." viewBox="0 0 194 332">
 <defs>
 <linearGradient id="board" x2="0" y2="1"><stop stop-color="#144a72"/><stop offset="1" stop-color="#0b3459"/></linearGradient>
 <pattern id="courtDot" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".46" fill="#89c9e5" opacity=".19"/></pattern>
 </defs>
 <rect x="0" width="194" height="332" rx="9" fill="url(#board)"/>
 <rect width="194" height="332" rx="9" fill="url(#courtDot)"/>
 <rect x="${x(-w)}" y="${y(-BASE)}" width="${20*w}" height="${BASE*20}" fill="#226497" opacity=".82"/>
 ${f.serve?`<rect x="${x(f.box<0?-W:0)}" y="${y(s.side>0?-SERVICE:0)}" width="${W*10}" height="${SERVICE*10}" fill="#73f2ee" opacity=".2"/>`:''}
 <g stroke="#beeaff" stroke-width=".87" opacity=".71" fill="none">
 <rect x="${x(-DOUBLES)}" y="${y(-BASE)}" width="${20*DOUBLES}" height="${BASE*20}"/>
 <rect x="${x(-W)}" y="${y(-BASE)}" width="${20*W}" height="${BASE*20}"/>
 <rect x="${x(-W)}" y="${y(-SERVICE)}" width="${20*W}" height="${SERVICE*20}"/>
 <path d="M97 ${y(-SERVICE)}V${y(SERVICE)} M97 ${y(-BASE)}v3 M97 ${y(BASE)}v-3"/></g>
 <path d="M${x(-DOUBLES-.914)} 166H${x(DOUBLES+.914)}" stroke="#123154" stroke-width="3.5"/>
 <path d="M${97-net} 166H${97+net}" stroke="white" stroke-width="1.8" stroke-linecap="round"/>
 ${prior.map((a,j)=>`<path d="${line(a.f,Math.min(a.f.length,a.played),proj)}" fill="none" stroke="#b4ddff" stroke-width="1.2" opacity="${(j+1)*.127}"/>`).join('')}
 ${s.players.map(player).join('')}
 <g fill="none" stroke-linecap="round">
 <g opacity="${dim}">
 <path d="${line(f,stop,proj)}" stroke="${tone(s,f)}" stroke-width="2.52"/>
 ${!f.blocked&&s.inside&&after>f.length?`<path d="${line(f,after,proj,f.length)}" stroke-dasharray="2 3" stroke="${tone(s,f)}" stroke-width="1.42"/>`:''}
 ${endMark(f,stop,tone(s,f))}</g>
 ${compare?`<path d="${line(alt,end,proj)}" stroke="${group}" stroke-width="2.31" stroke-dasharray="5 4"/>${endMark(alt,end,group)}`:''}
 <circle cx="${x(alt.aim.x)}" cy="${y(alt.aim.z)}" r="6.35" stroke="#fff" stroke-width="1.22" stroke-dasharray="3.5 2.5"/>
 ${ring(proj(s.at),'white',2.7,true)}</g>
 <g fill="#b4d4f5" font-family="Game,sans-serif" font-style="italic" font-weight="800" font-size="8.7" letter-spacing=".5"><text x="8" y="14">FAR</text><text x="8" y="325">NEAR</text></g>
 </svg>`
}
function profile(s,g){
 const f=s.f
 const end=b=>b.blocked?b.cross:b===f&&s.played<b.length?s.played:b.length
 const after=b=>!b.blocked&&legal(b,s.width)&&end(b)===b.length?b.length+.7*b.post:end(b)
 const flight=(b)=>Array.from({length:45},(_,i)=>sample(b,after(b)*i/44))
 const points=flight(f).concat(g===f?[]:flight(g))
 const height=Math.max(2.84,...points.map(p=>p.y))+.21
 const maxD=Math.max(12.2,Math.abs(f.z0)+.58,...points.map(p=>Math.abs(p.z)))
 const x=z=>193-z*s.side*(176/maxD),y=h=>78-h*(64/height)
 const proj=p=>[x(p.z),y(p.y)]
 const level=y(netY(g.net?.x||0,s.width===W))
 const draw=(b,c,dash='')=>{
  let tail=''
  if(after(b)>b.length){
   const played=b===f&&s.returned
   const t=played?Math.min(s.played,after(b)):after(b)
   tail=`<path d="${line(b,t,proj,b.length)}" stroke="${c}" stroke-width="2.2" stroke-dasharray="${dash}" stroke-linecap="round" fill="none"/>
   ${played&&t<after(b)?ring(proj(sample(b,t)),c,2.8)+`<path d="${line(b,after(b),proj,t)}" stroke="${c}" opacity=".58" stroke-width="1.4" stroke-dasharray="2 3" fill="none"/>`:''}`
  }
  return `${tail}<path fill="none" stroke="${c}" stroke-width="2.75" stroke-linecap="round" stroke-dasharray="${dash}" d="${line(b,end(b),proj)}"/>${ring(proj(sample(b,end(b))),c,3.54,true)}`
 }
 return `<svg class="heightGraph" role="img" aria-label="Side view of flight and free rebound. A fine dotted line extends the bounce beyond the return." viewBox="0 0 386 90">
 <path d="M10 78H376" stroke="#7296c0" stroke-width="1.5"/>
 ${[-BASE,-SERVICE,SERVICE,BASE].map(z=>`<path d="M${x(z)} 73v10" stroke="#7296c0" stroke-width="1.3"/>`).join('')}
 <path d="M193 8V78" stroke="#afcdf3" stroke-width="1" stroke-dasharray="3 4" opacity=".4"/>
 <path d="M193 ${level}V78" stroke="white" stroke-width="4"/>
 <g opacity="${f===g?1:.47}">${draw(f,tone(s,f))}</g>
 ${f===g?'':draw(g,color.other,'6 5')}
 ${ring(proj(s.at),'white',3.76,true)}</svg>`
}

function textOf(s,g,alt){
 if(!alt&&s.returned&&s.played<g.length)return 'Intercepted before bounce'
 return callText(g,s.width)
}
export function reviewPanel(a,{box,mini,big,btn,segments,icon}){
 const m=a.match,r=m.reviews[a.reviewIndex],i=a.shotIndex,s=r.point[i]
 const alt=a.whatIf,q=compare(s,alt,r.point[i-1]?.f),h=s.contact
 const reason=takeAway(r,i,alt),count=r.point.length
 const serve=q.serve,top=Math.round(Math.hypot(q.rpm,q.curve,q.twist)/10)*10
 const colorOf=alt?color.other:tone(s,q)
 const pressure=h.pressure
 const intercepted=!alt&&s.returned&&s.played<q.length
 const t=q.blocked?q.cross:intercepted?s.played:q.length
 const spin=Math.abs(q.curve)>Math.abs(q.rpm)?'Sidespin':q.rpm<0?'Backspin':'Topspin'
 const touch=serve?h.kind==='kick'?'Kick serve':h.kind==='slice'?'Slice serve':'Flat serve':h.timing
 const pointNo=a.reviewIndex,last=m.reviews.length-1
 const team=m.actors.filter(p=>p.side===r.winner).map(p=>p.d.short).join(' / ')
 const jump=(id,pos,dir,title,allowed)=>btn(id+'-'+pos,icon(dir),'round',`aria-label="${title}" title="${title}" ${allowed?'':'disabled'}`)
 const meta=`<div class="rvJump">
  ${jump('pickPoint',pointNo-1,'prev','Previous point',pointNo>0)}
  <strong>Point ${num(r.no)}</strong>
  ${jump('pickPoint',pointNo+1,'next','Next point',pointNo<last)}</div>`
 const measures=[
   [q.mph,'mph','Avg. pace'],
   [top.toLocaleString('en-US'),'rpm',spin],
   [q.blocked?'Net':q.tape?'Tape':q.net?distanceText(q.clearance):'—','','Clearance'],
   [distanceText(s.at.y),'','Contact']
 ]
 const prev=jump('pickShot',i-1,'prev','Previous shot',i>0)
 const next=jump('pickShot',i+1,'next','Next shot',i<count-1)
 const entry=b=>b.f.let?'Let':b.f.serve&&!b.inside?'F':b.pass
 const maxShot=r.point.at(-1).pass
 const shotText=s.f.let?'Let':s.f.serve&&!s.inside?(s.second?'Double fault':'First fault'):'Shot '+num(s.pass)+' / '+num(maxShot)
 const list=r.point.map((b,j)=>btn('pickShot-'+j,entry(b),'rvChip '+(b.side===1?'homeShot':'awayShot'),`aria-label="${entry(b)==='F'?'Fault':entry(b)==='Let'?'Let':'Shot '+b.pass} by ${roster[b.id].short}" title="${roster[b.id].short} · ${nameOf(b)}" aria-pressed="${i===j}"`)).join('')
 // From the original guided feed, replay the whole exercise and keep
 // the running target count. Other contacts can be isolated for practice.
 const tryIt=!(h.feed&&m.lesson&&!m.exam)&&retryFeed(r,i)
 const result=alt?alternatives(s)[alt]:nameOf(s)
 const selected=`<div class="rvState">
 <div class="rvShot"><small>${shotText} · ${roster[s.id].short}</small>
 <h3 style="color:${colorOf}">${result}</h3></div>
 <div class="rvStatus"><small>${alt?'Projection':touch}</small><b>${textOf(s,q,alt)}</b></div>
 </div>`
 const guide=lessons[r.lesson]||m.lesson
 const twin=m.lesson&&!m.exam?pairIndex(guide):-1
 const card=!alt&&s.grade?`<div class="review-grade"><div class="coach-h"><strong>${s.grade.call}</strong><b>${s.grade.total} / ${s.grade.possible}</b></div>${scoreBars(s.grade.parts)}<p>${s.grade.action} ${s.grade.reason}</p>${s.grade.evidence?`<p class="iq-evidence">${s.grade.evidence}</p>`:''}</div>`:''
 const tips=`<div class="rvAdvice"><b>${icon('trace')}${alt?'Same contact, different shot':h.feed?'Your target':h.serve?touch:underPressure(h)?'Under pressure':pressure>=.25?'Under load':'Time to set'}</b>
 <p>${reason}</p></div>`
 return box('Point review',`<div class="rvSummary"><strong>${r.label}</strong><span>${team} +1</span>${m.drill?(a.stack.at(-1)?.[0]==='report'?'':mini('report','Stats','stat')):mini('shotmap','Shot map','stat')}</div>
 <div class="rvStrip">${prev}<div class="rvChips">${list}</div>${next}</div>
 <div class="rvLayout">
 <div class="rvCourt">${chart(r,i,q)}<div class="rvLegend"><span><i></i>Target</span><span><i style="background:${tone(s,s.f)}"></i>Played</span>${alt?'<span><i></i>Test</span>':''}</div>
 ${i===1&&m.lesson&&tryIt&&s.window&&s.grade?mini('testTarget','Test aim','trace','test-aim'):''}</div>
 <div class="rvInfo">${selected}
 <div class="rvNumbers">${measures.map(([val,unit,label])=>`<div><small>${label}</small><b>${val}<em> ${unit}</em></b></div>`).join('')}</div>
 <div class="rvSide">${profile(s,q)}
 <div class="rvFlight"><span>${q.blocked?'To net':intercepted?'To volley':'To bounce'} <b>${t.toFixed(2)} s</b></span>
 ${!intercepted&&!q.blocked&&legal(q,s.width)?`<span>Free rise <b>${distanceText(q.bounceH)}</b></span>`:''}</div></div>
 ${h.feed?`<div class="rvAdvice"><b>${guide?.name||'Feed'}</b><p>${guide?.read||''}</p></div>`:`<div class="rvPicker"><small>Compare a different shot</small>${segments('compareShot',alternatives(s),alt)}</div>`}
 ${card||tips}
 <div class="rvControls">
 ${tryIt?big('retryBall',m.lesson?'Train this ball':'Practice this return','play'):m.exam?mini('situation-'+r.lesson,'Guided drill','train'):m.lesson?big('resetRep','Repeat situation','play'):''}
 ${twin>=0?mini('situation-'+twin,'Change the read','train')+mini('react-'+r.lesson,'Read & react','play'):''}
 ${mini('close',a.page==='result'?'Results':a.stack.length?'Back':'Resume','back')}
 </div></div></div>
 <div class="rvNote">${alt?'The dashed path tests a different swing. Free rise estimates how high the ball would bounce if left alone.':'F marks a fault. Free rise estimates the unreturned bounce. Error labels use time, movement and contact height.'}</div>`,'reviewBox','close',meta)
}
