import {marks,coachingReport,practicePick} from './coach.js'
import {lessons} from './lessons.js'
import {courses} from './courtbook.js'

export function scoreBars(parts,possible=null){
 return `<div class="coach-bars">${marks.map(([label,max],i)=>{
  const num=parts[i],cap=possible?possible[i]:max
  return `<div><small>${label}</small><strong>${!cap||num==null?'—':possible?Math.round(100*num/cap)+'%':num+'<em> / '+cap+'</em>'}</strong>
    <i style="--fill:${num!=null&&cap?100*num/cap:0}%"></i></div>`
 }).join('')}</div>`
}
export function coachReceipt(m){
 const {grade:g,result,after,detail,lesson}=m.goal
 return `<div class="coach-receipt">
  <div class="coach-h"><strong>${after} · ${m.exam?lesson:m.retry?'Retry '+m.practice.attempts:'First reply'}</strong><b>${g?g.total+' / '+g.possible:'No score'}</b></div>
  <h2>${result}</h2>
  ${g?scoreBars(g.parts):''}
  <p>${g?g.action:m.lesson?.command||'Prepare earlier and take the ball in front.'}${g?.place===null?' Placement is ungraded on an interception.':''}</p>
  </div>`
}
// Keep the score for choosing a pattern separate from the mechanics of
// landing it and the outcome of the live rally that followed.
export function familyScores(points,duo,readSet=null){
 const headings=readSet?readSet.indices.map((i,k)=>[i,readSet.labels[k]]):Object.entries(duo?courses.doubles:courses.singles)
 return headings.map(([group,title])=>{
  let n=0,earned=0,total=0
  for(const r of points){
   const l=lessons[r.lesson],g=r.point[1]?.grade
   if(!l||!!l.doubles!==duo||(readSet?r.lesson:l.group)!==group)continue
   total++
   if(g&&r.point[1].slot===0){n++;earned+=g.strategy+g.choice}
  }
  return {title,n,total,score:n?Math.round(100*earned/(50*n)):null}
 }).filter(q=>q.total>0)
}
export function coachPanel(a,{box,mini,big,btn,icon}){
 const m=a.match,points=m.reviews,report=coachingReport(points)
 const groups=m.lesson?familyScores(points,m.doubles,m.readSet):[]
 const track=m.doubles?'Doubles':'Singles'
 const next=practicePick(points,report.categories)
 const worst=next||report.categories[0]
 const list=points.map((r,j)=>{
  const g=r.point.find(s=>s.slot===0&&s.grade)?.grade
  const name=lessons[r.lesson]?.name||g?.call||r.label
  const outcome=r.winner===1?'Won':'Lost'
  return btn('seeGrade-'+j,`<em>${String(j+1).padStart(2,'0')}</em><span>${name}</span>
   <small class="${r.winner===1?'won':''}">${outcome}</small><b>${g?g.total+' / '+g.possible:'—'}</b>${icon('next')}`,'coach-link')
 }).join('')
 return box(m.complete?track+' complete':m.lesson?track+' IQ':'Court IQ',`<div class="coach-report">
 <div class="coach-h"><strong>${report.won} of ${points.length} points won</strong><b>${report.shots} shot${report.shots===1?'':'s'} scored</b></div>
 ${groups.length>1||m.readSet&&groups.length?`<div class="iq-families"><strong>${m.readSet?.name||'Opening reads'}</strong>
 <div>${groups.map(t=>`<span>${t.title}<b>${t.n?t.score+'%':'—'}</b><small>${t.n} / ${t.total} graded</small></span>`).join('')}</div>
 <p>Strategy and shot choice on your first reply. Missing a ball leaves that read ungraded.</p></div>`:''}
 ${scoreBars(report.earned,report.possible)}
 <p>Each bar includes all your graded shots in the last ${points.length} point${points.length===1?'':'s'}. Placement counts only when the ball can land or hits the net.${report.ungraded?' No contact on '+report.ungraded+' point'+(report.ungraded===1?'':'s')+'.':''}</p>
 ${worst?`<div class="rvAdvice"><b>${icon('train')}Practice next · ${worst.name}</b><p>${worst.tip}</p>${next?mini('trainRead-'+next.point+'_'+next.index,'Practice point '+(next.point+1),'play'):''}</div>`:''}
 <div class="coach-links"><div class="coach-h"><strong>Point review</strong><span>Your first shot</span></div>${list}</div>
 <p>Strategy scores your intended target. Shot choice scores the type of stroke for that ball. Placement measures distance from your aim and counts misses as zero. Contact rewards timing and balance. These are coaching estimates for each shot.</p>
 <div class="coach-actions">
 ${m.complete?big('restartNow',m.readSet?'Shuffle again':'New challenge','play',true):mini('close','Back','back')}
 ${m.lesson?mini('scenarios','Choose drill','train')+mini('leave','Finish','exit'):''}</div>
 </div>`,'coachBox')
}
