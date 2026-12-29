import {attrs} from './roster.js'

const labels=['FH pace','FH spin','FH aim','BH pace','BH aim','Slice','Serve pace','Serve spin','Return','First step','Coverage','Volley','Overhead','Tolerance']
// Use each observation exactly once. These five summaries are presentation
// only. Simulation and the Details view both consume the original numbers.
const axes=[
 ['Pace',[0,3,6],112,14],
 ['Spin',[1,5,7],198,59],
 ['Control',[2,4,8],180,129],
 ['Footwork',[9,10,13],43,129],
 ['Net',[11,12],26,59]
]
export function webValues(p){
 const scores=Object.values(p.a)
 return axes.map(([,stats])=>Math.round(stats.reduce((sum,i)=>sum+scores[i],0)/stats.length))
}
const point=(i,v)=>{
 const a=i*2*Math.PI/5
 return [(112+v*.627*Math.sin(a)).toFixed(2),(86-v*.627*Math.cos(a)).toFixed(2)]
}
const polygon=levels=>levels.map((v,i)=>point(i,v).join(',')).join(' ')
const mesh=[100,80,60,40,20].map(n=>'<polygon points="'+polygon(axes.map(()=>n))+'"/>').join('')+
 axes.map((_,i)=>'<path d="M112 86L'+point(i,100).join(' ')+'"/>').join('')
export function radar(p,bars=false){
 if(bars)return '<div class="scouting" role="group" aria-label="Player attributes out of 100">'+Object.values(p.a).map((v,j)=>
  `<div class="skillBar" aria-label="${attrs[j]} ${v} out of 100" title="${attrs[j]}"><span>${labels[j]}</span><b>${v}</b><i style="--value:${v}%"></i></div>`).join('')+'</div>'
 const scores=webValues(p)
 const desc=axes.map(([label],i)=>label+' '+scores[i]).join(', ')
 return `<div class="scouting web"><svg viewBox="0 0 224 154" role="img" aria-label="Averages out of 100. ${desc}">
  <g stroke="#7cbef666" fill="#4276cb14" stroke-width="1.15">${mesh}</g>
  <polygon fill="#2ce6ff4f" stroke="#55ecff" stroke-linejoin="round" stroke-width="2.4" points="${polygon(scores)}"/>
  ${axes.map(([label,stats,x,y],i)=>{
    const [a,b]=point(i,scores[i])
    return `<g><title>${stats.map(j=>attrs[j]).join(' · ')}</title><circle cx="${a}" cy="${b}" r="3.45" fill="var(--lime)" stroke="#081936" stroke-width="1.3"/>
     <text text-anchor="middle" x="${x}" y="${y}" fill="#fff">${label}<tspan ${i===0?'dx="5"':'x="'+x+'" dy="17"'} fill="var(--lime)">${scores[i]}</tspan></text></g>`
  }).join('')}</svg></div>`
}
