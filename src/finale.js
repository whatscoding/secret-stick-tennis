import {roster,venues,formats} from './roster.js'
import {nameFor} from './modes.js'
import {icon} from './icons.js'

// Snapshot the group, not just the two players who finished the last point.
// The server rotates each remote view so the local side is always side zero.
export const sideIds=(m,side)=>m.teamSingles?m.squads[side]:m.actors.filter(p=>p.team===side).map(p=>p.d.i)
export const sideNames=(m,side)=>sideIds(m,side).map(i=>roster[i].short).join(' / ')
export function finishStory(m){
 const win=m.winner===1,side=win?0:1,champions=sideIds(m,side)
 const last=m.review,shot=last?.point?.at(-1)
 const hitter=last?.point?.findLast(s=>s.side===m.winner)?.id
 const honoree=champions.includes(hitter)?hitter:m.actors.find(p=>p.slot===m.celebrant&&p.team===side)?.d.i??m.actors[side].d.i
 const run=m.reviews.slice().reverse().findIndex(r=>r.winner!==m.winner)
 const streak=run<0?m.reviews.length:run
 const who=roster[honoree].short
 const toName=champions.length===1?who:win?'Your team':'Rivals'
 const count=last?.point?.filter(q=>!q.contact?.feed).length||0
 let call='Match point',text=last?.label||m.reason||'Game, set and match'
 if(last?.why==='Ace')text=who+' · Ace'+(shot?.f?.mph?' at '+Math.round(shot.f.mph)+' mph':'')
 else if(streak>=3){call='Closing run';text=toName+' took the last '+streak+' points'}
 else if(last?.why==='Winner'||last?.why?.endsWith(' winner')){
  const kind=({fh:'Forehand',bh:'Backhand',forehand:'Forehand',backhand:'Backhand',volley:'Volley',smash:'Smash',slice:'Slice'})[shot?.stroke]
  text=who+' · '+(kind?kind+' winner':'Winner')
 }else if(count>=5){call='Match point';text=count+' shots · '+last.label}
 else if(last?.miss&&last.forced){text=who+' forced the error'}
 else if(last?.miss&&shot){text=roster[shot.id].short+' · '+(last.why==='Net'?'Into the net':'Out')}
 const data=[['Points won','won'],[m.groundOnly?'Winners':'Winners incl. aces','winners'],['Unforced errors','unforced'],['Forced errors','forced'],
  ...(m.groundOnly?[['Shots incl. feeds','hits'],['Perfect timing','perfect']]:[['Double faults','doubleFaults'],['Fastest serve · mph','fastest']])]
 const wonCup=!!m.opts.cup&&win&&m.opts.round===3
 const head=wonCup?'Champion':win?'Victory':'Defeat'
 return {win,side,champions,honoree,call,text,wonCup,head,data}
}
function fireworks(number){
 return '<div class="shards" aria-hidden="true">'+Array.from({length:number},(_,i)=>'<i style="--x:'+((45*i+103*i*i)%109-4)+'%;--y:'+((179*i+55)%112-10)+'%;--spin:'+(117*i%360)+'deg;--delay:'+(i*173%520)+'ms;--s:'+(0.55+i%5*.2)+'"></i>').join('')+'</div>'
}
export function finalScene(a,{portrait,heading,toolbar,round,mini,big,resultScore}){
 const m=a.match,{win,side,champions,honoree,call,text,wonCup,head,data}=finishStory(m)
 const cup=m.opts.cup,p=roster[honoree],local=m.opts.localPlayer
 const teamList=(s)=>{
  const ids=sideIds(m,s)
  const faces=ids.map(id=>'<span class="recap-face'+(id===local?' mine':'')+'" title="'+roster[id].name+'">'+portrait(id)+'</span>').join('')
  const label=ids.length>2?s===0?'Your team':'CPU team':sideNames(m,s)
  const duo=ids.length===2
  const rendered=duo?ids.map(id=>'<span>'+roster[id].short+'</span>').join('<i> / </i>'):label
  return '<div class="recap-side '+(s?'foes':'us')+(duo?' duo':'')+'" style="--letters:'+label.length+'" aria-label="'+sideNames(m,s)+'"><div class="recap-faces" style="--count:'+ids.length+'">'+faces+
    '</div><b>'+rendered+'</b></div>'
 }
 const teammate=champions.length===2?champions.find(i=>i!==honoree):null
 const banner=champions.length===1?p.name:champions.length===2?sideNames(m,side):win?'Your team':'CPU team'
 const word=cup?(wonCup?'Bay Area Cup':(win?'Round won':'Round lost')):champions.length===1?'Match winner':'Match winners'
 const venue=venues[m.opts.stage]
 const detail=m.teamSingles?'First to 21':formats[m.opts.format]
 const type=(cup?'Bay Area Cup':nameFor(m.opts))+' · '+detail
 const v=m.opts.connected
 const metrics=data.map(([k,key])=>{
  const [x,y]=m.stats.map(p=>Math.round(p[key]||0)),percent=(x+y)?x/(x+y)*100:50
  return '<div class="recap-stat'+(x+y?'':' empty')+'"><div class="pair"><b>'+x+'</b><span>'+k+'</span><b>'+y+'</b></div><i class="compare" style="--ratio:'+percent+'%"></i></div>'
 }).join('')
 const best=a.view?.film?.best?.length,film=a.view?.film
 return `<section class="results backdrop final-scene ${win?'success':'loss'}${wonCup?' champion':''}">
 <div class="fight-card">
  <div class="victor-panel ${teammate===null?'':'with-partner'}">
   <div class="plate-bg"></div>
   <div class="splash-face" style="--print:var(--${p.custom}Art)"></div>
   ${teammate!==null?'<div class="splash-mate" style="--print:var(--'+roster[teammate].custom+'Art)"></div>':''}
   <div class="splash-glint"></div>
   ${a.pref.motion?fireworks(wonCup?53:win?34:16):''}
   <div class="winner-name" style="--len:${banner.length}">
    <span>${icon('cup')} ${word}</span>
    <strong>${banner}</strong>
   </div>
   <div class="finish-stamp">
    <i aria-hidden="true">${head}</i>
    <h1>${head}</h1>
   </div>
  </div>
 </div>
 <div class="topbar">${heading('Match results','home')}${v?'<div class="resultVoice">'+round('netMic',a.friends.voice.micIcon,a.friends.voice.micTitle,'voiceBtn')+'<div id="voiceQuick" hidden></div></div>':''}${toolbar(a)}</div>
 <div class="report-side"><div class="recap">
  <div class="where"><b>${type}</b><span>${icon('pin')}${venue.short}</span></div>
  <div class="match-count">${teamList(0)}<strong>${resultScore(m)}</strong>${teamList(1)}</div>
  <div class="recap-moment"><b>${call}</b><span>${text}</span></div>
  <div class="report-grid">${metrics}</div>
  <div class="view-plays">
   ${m.review?mini('review','Point review','trace')+mini('report','Court IQ','train'):''}
   ${best?mini('best',film.longest>1?film.longest+'-shot rally':'Replay','replay'):''}
   ${a.pref.moments&&film?.call?mini('momentReplay','Highlight','ball','moment-replay'):''}
  </div>
  <div class="finish-actions">${v?(a.friends.owner?big('netAgain','Back to room','double',true):'<span>Waiting for host</span>'):big(cup?(wonCup?'home':win?'cup':'rematch'):'rematch',cup?(wonCup?'Home':win?'Next round':'Retry round'):'Rematch','double',true)}
   ${!cup&&!v?mini('change','Match setup','tune'):''}${!wonCup?mini('home','Main menu','exit'):mini('records','Records','cup')}</div>
 </div></div>
 </section>`
}
