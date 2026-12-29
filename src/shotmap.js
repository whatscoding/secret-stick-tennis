import {BASE,W,DOUBLES,SERVICE,clamp,sample} from './physics.js'
import {nameOf,callText,takeAway,underPressure} from './review.js'
import {roster} from './roster.js'

// The map and all of its denominators share a rolling window of completed
// points. An intercepted shot has no landing. A let consumes no attempt.
export function shotMap(reviews,side,filter=0){
 const shots=[]
 const total={serving:0,second:0,firstWon:0,secondWon:0,returns:0,returned:0,
  pressure:0,kept:0,gifts:0,forced:0,created:0,winners:0,aces:0,doubles:0,won:0,points:reviews.length}
 for(const [i,r] of reviews.entries()){
  const list=r.point,last=list.at(-1),server=list[0].side
  const win=r.winner===side
  total.won+=+win
  if(server===side){
   const second=list.some(s=>s.f.serve&&s.second)
   total.serving++;total.second+=+second
   if(win)total[second?'secondWon':'firstWon']++
   total.doubles+=+r.df
  }else if(!r.df){
   total.returns++
   const reply=list.find(s=>!s.f.serve)
   if(reply&&(reply.inside||reply.returned))total.returned++
  }
  if(win&&r.forced)total.created++
  if(!win&&r.miss)total[r.forced?'forced':'gifts']++
  if(win&&last.side===side&&!r.miss&&!r.df){total.winners++;total.aces+=+last.f.serve}
  for(const [j,s] of list.entries()){
   if(s.side!==side||s.f.let)continue
   const f=s.f,volleyed=s.returned&&s.played<f.length
   if(!f.serve&&underPressure(s.contact)){
    total.pressure++;total.kept+=+(s.inside||s.returned)
   }
   const kind=f.serve?1:s.contact.volley||s.contact.high?3:2
   if(filter&&filter!==kind)continue
   const hit=f.blocked?(f.net||sample(f,f.cross)):volleyed?sample(f,s.played):{x:f.x1,z:f.z1}
   const winner=s===last&&win&&s.inside
   const type=f.blocked?'net':volleyed?'volleyed':!s.inside?'out':winner?'winner':'in'
   shots.push({type,kind,i,j,s,r,x:hit.x*side,depth:-hit.z*side})
  }
 }
 return {shots,total}
}

const row=(label,n,m)=>`<div><small>${label}</small><b>${m?Math.round(n/m*100)+'%':'–'}</b><span>${n}/${m}</span></div>`
const colors={in:'#60e5ff',out:'#ff896f',winner:'#e4ff33',net:'#ff896f',volleyed:'#d6e2fc'}
const labels={in:'In play',out:'Out',winner:'Winner',net:'Net',volleyed:'Intercepted'}
function court(shots,index,doubles,btn){
 const x=v=>50+v*6.6,y=d=>94-6.06*d
 const area=(w,a,b)=>`<rect x="${x(-w)}" y="${y(b)}" width="${13.2*w}" height="${y(a)-y(b)}"/>`
 const dots=shots.map(({s,type,r,x:h,depth},k)=>{
  const label=`Point ${r.no} · ${roster[s.id].short} · ${nameOf(s)} · ${labels[type]}`
  const pos=`left:${clamp(x(h),3.2,96.8)}%;top:${clamp(y(depth),3.1,95)}%;--dot:${colors[type]}`
  return btn('mapPick-'+k,'<i></i>','mapDot '+type,`aria-label="${label}" title="${label}" style="${pos}" aria-pressed="${k===index}"`)
 }).join('')
 return `<div class="mapPlot">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Map of the receiving half as seen from the selected player. The net is at the bottom.">
   <g fill="#1a5789">${area(doubles?DOUBLES:W,0,BASE)}</g>
   <g stroke="#b8e0ff" opacity=".82" stroke-width=".51" fill="none">
    ${area(DOUBLES,0,BASE)} ${area(W,0,BASE)}
    <path d="M${x(-W)} ${y(SERVICE)} H${x(W)} M50 ${y(SERVICE)} V94 M50 ${y(BASE)}v2"/>
    <path d="M7.7 94H92.3" stroke="white" stroke-width="1.6"/>
   </g>
  </svg>
  <span class="mapFar">Baseline</span><span class="mapNet">Net</span>${dots}
 </div>`
}

export function mapPanel(a,{box,btn,icon,segments,mini,names}){
 const m=a.match,side=a.mapTeam===1?-1:1
 const {shots,total:t}=shotMap(m.reviews,side,a.mapFilter)
 const n=shots.length,k=a.mapIndex==null?n-1:clamp(a.mapIndex,0,n-1)
 const chosen=shots[k]
 const first=t.serving-t.second
 const count=kind=>shots.filter(z=>z.type===kind).length
 const nav=(step,label)=>btn('mapPick-'+(k+step),icon(step>0?'next':'prev'),'round',`aria-label="${label}" ${k+step<0||k+step>=n?'disabled':''}`)
 const info=()=>{
  if(!chosen)return '<div class="mapNone">No shots of this type yet. Choose a different filter or team.</div>'
  const {s,r,type,i,j}=chosen
  const value=type==='volleyed'?'Intercepted before the bounce':callText(s.f,s.width)
  const athlete=roster[s.id].short
  return `<div class="mapShot">
   <div class="mapNav">${nav(-1,'Previous shot')}<div>
   <small>Point ${r.no} · ${athlete} · ${s.f.mph} mph</small><b style="color:${colors[type]}">${nameOf(s)}</b><span>${value}</span></div>${nav(1,'Next shot')}</div>
   <p>${takeAway(r,j)}</p>
   ${mini('openMark-'+i+'-'+j,'Review this shot','trace')}
   </div>`
 }
 const legend=(type,title)=>`<span class="${type}" style="--dot:${colors[type]}"><i></i>${title} ${count(type)}</span>`
 const labelCount=(n,stem,end='')=>`<span><b>${n}</b> ${stem}${n===1?'':'s'}${end}</span>`
 const stats=[
  row('First serves in',first,t.serving),
  row('1st serve pts won',t.firstWon,first),
  row('2nd serve pts won',t.secondWon,t.second),
  row('Returns in',t.returned,t.returns),
  row('Kept under pressure',t.kept,t.pressure),
  row('Points won',t.won,t.points)]
 return box('Shot map',`
  <div class="mapTeams">${segments('mapTeam',[names(m,0),names(m,1)],a.mapTeam)}
   <small>${m.reviews[0].no===1?'':'Last '}${t.points} point${t.points===1?'':'s'}</small></div>
  <div class="mapBody">
   <div class="mapLeft">
    ${segments('mapFilter',['All','Serve','Ground','Net play'],a.mapFilter)}
    ${court(shots,k,m.doubles,btn)}
    <div class="legendMap">${legend('in','In')}${legend('winner','Winners')}${legend('out','Out')}${legend('net','Net')}${legend('volleyed','Intercepts')}</div>
   </div>
   <div class="mapDetail">
    <div class="mapFigures">${stats.join('')}</div>
    <div class="mapErrors">${labelCount(t.winners,'winner')}${labelCount(t.created,'error',' forced')}<span><b>${t.gifts}</b> unforced</span>${labelCount(t.doubles,'double fault')}</div>
    ${info()}
   </div>
  </div>
  <p class="rvNote">Select a mark to inspect the shot. The map faces the opponent. Distant misses sit on the edge. Team stats include all shot types.</p>
 `,'mapBox')
}
