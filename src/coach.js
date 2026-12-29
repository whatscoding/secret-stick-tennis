import {BASE,W,SERVICE,clamp,netY} from './physics.js'

// The first two marks depend ONLY on what was knowable at contact.
// f.aim is the point the player chose before the launch error was applied.
// See Court IQ.md for coaching sources and the design of these weights.
export const marks=[['Strategy',25],['Shot choice',25],['Placement',30],['Contact',20]]
const {abs,min,max,round,hypot,sign}=Math
const integer=(q,max)=>round(max*clamp(q))
const best=(...values)=>max(...values)
const middle=(v,range)=>clamp(1-abs(v)/range)
const is=(x,...values)=>values.includes(x)

export function readPlay(s,prev){
 const {f,side,players,at,contact:c,width:w,shot}=s
 if(!c||c.feed||!f.aim)return null
 const own=players.find(p=>p.slot===s.slot)
 const rivals=players.filter(p=>p.side!==side).sort((a,b)=>abs(a.z)-abs(b.z))
 const front=rivals[0],back=rivals.at(-1),doubles=rivals.length>1
 const x=f.aim.x,z=-side*f.aim.z,u=abs(x)
 const depth=side*at.z,y=at.y
 const fwd=abs(front.z),deep=clamp((z-5.65)/3.45)
 const lane=sign(at.x)||side,dir=x*lane
 const cross=clamp((1.08-dir)/2.59),line=clamp((dir+.08)/2.16)
 const center=middle(x,3.45),safe=clamp((w-u)/.78)*clamp((BASE-z)/.85)
 const open=clamp((abs(x-back.x)-.63)/2.5)
 const behind=abs(back.vx)>1.85?clamp(-sign(back.vx)*(x-back.x)/1.33):0
 const away=best(open,behind)
 const midDeep=deep*(.37+.63*center)
 const highMargin=best(.8*center,cross)*(.37+.63*deep)
 const angle=clamp((u-1.16)/1.54)*clamp((9.7-z)/2.4)
 const inSeam=doubles?middle(x-(front.x+back.x)*.5,2.83):0
 const along=clamp((depth+fwd)/(depth+max(.1,z)))
 const nextX=at.x+(x-at.x)*along
 const feet=clamp((1.86-abs(nextX-front.x))/1.37)*clamp((fwd+3.12-z)/2.4)
 const past=clamp((abs(nextX-front.x)-.67)/1.27)
 const low=y<.77,stretched=c.stretch>.53||c.scramble>.64||c.pressure>.59
 const rushed=stretched||depth>12.94||c.available<.53
 const wide=abs(at.x)>w*.739
 const inside=depth<9.5||depth<10.35&&prev&&prev.played>=prev.f.length&&abs(prev.f.z1)<7.17
 const drop=shot==='drop',lift=shot==='lob',roll=shot==='top',cut=shot==='slice'
 const drive=shot==='flat',easy=c.power<.72||cut
 const lowPlay=roll||cut||drive&&easy
 const risk=clamp((c.power-.63)*2.59)
 const liftValue=z>=8.45?clamp((BASE-z)/.69):.43
 const serve=prev?.f?.serve&&prev.side!==side
 let call,idea,shape,why,tip,code
 const judge=(id,category,target,selection,reason,alternative)=>{
  code=id;call=category;idea=clamp(target);shape=clamp(selection);why=reason;tip=alternative
 }
 if(f.serve){
  const spin=is(c.kind,'kick','slice')
  const second=c.second||s.second
  const t=middle(u-.56,1.04),out=middle(u-3.48,1.19)
  // Project the intended service direction to the receiver's depth.
  const receiver=rivals.find(r=>sign(r.x)===sign(x)&&abs(r.z)>7)||back
  const atReturn=at.x+(x-at.x)*(depth+abs(receiver.z))/(depth+max(.2,z))
  const body=middle(atReturn-receiver.x,1.8)
  const target=best(t,out,body),margin=clamp(min(u,W-u,SERVICE-z)/.83)
  if(second)judge('second','Second serve',.29+.45*margin+.26*best(body,target*.83),spin?1:.48,
   'Spin and a generous box give the second serve room to land. A body target can take away the full swing.',
   'Try a kick or slice with more space inside the lines.')
  else judge('first','First serve',.34+.52*target+.14*clamp(z/4.23),
   spin||u<2.97?.98:.86,'Wide moves the receiver, T reduces the angles and body can jam a return.','Choose a clear lane and plan the next ball before the toss.')
 }else if(shot==='smash'||c.high){
  const ready=!stretched&&depth<8.4
  judge('overhead',ready?'Set overhead':'Moving overhead',
   ready?.23+.62*best(away,angle,inSeam)+.15*safe:.29+.48*best(highMargin,midDeep)+.23*safe,
   shot==='smash'?(ready?1:1-.42*risk):lift||roll?.77:.45,
   ready?'With the ball above you, put it into space with a margin around the lines.':'A retreating overhead leaves less control. A large target buys another chance.',
   ready?'Take the gap with a controlled overhead.':'Shorten the swing and leave more room beyond the service line.')
 }else if(c.volley||s.stroke==='volley'){
  const lowBall=y<netY(at.x,!doubles)+.045
  const tight=doubles&&fwd<5.8
  if(lowBall)judge('lowVolley','Low volley',
    .21+.79*best(deep*best(center*.88,line,.75*cross),tight?best(feet,inSeam*.84):0,drop&&abs(back.z)>11.25&&depth<3?.78:0),
    shot==='volley'||cut?1-.27*risk:drop?.54:.34,
    'Contact is below the tape. Block with enough height and keep your next angle covered.',
    tight?'Block low through the gap or at the closer player’s shoes.':'Send a firm block deep or down the line, then close.')
  else if(c.driveVolley&&(drive||roll)){
   // The trajectory and preparation have already qualified this as a
   // swinging volley. Reward depth from midcourt, including behind a
   // recovering player. Balance and time still matter on a big swing.
   const set=!stretched&&c.available>=.42
   judge('driveVolley','Swinging volley',
    .22+.78*best(deep*best(away,.83*center),angle*(depth<6.4?.98:.61),feet,tight?inSeam:.0),
    set?1:roll?.79-.22*risk:.66-.32*risk,
    set?'Stepping in took time away. Drive deep into space and cover the reply.':'A long swing is harder to control when you’re stretched.',
    set?'Aim deep away from the defender or behind the recovery step.':'Use a short punch, or give the ball room to bounce.')
  }
  else judge('highVolley','High volley',
    .24+.76*best(away,angle,feet,tight?inSeam:.0,drop&&fwd>10.6?.92:0,depth>6.4?deep*best(.83*center,away):0),
    shot==='volley'||cut?1:drop&&fwd>8?.87:.52,
    'Above the tape you can aim down into space, at the feet or behind a moving opponent.',
    'Look for the open angle and finish with a compact punch.')
 }else if(doubles&&fwd<6.65){
  const both=abs(back.z)<6.65
  const lob=clamp((abs(x-front.x)<2.69?1:.61)*liftValue)
  const protect=clamp((abs(nextX-front.x)-.77)/1.06)
  const down=protect*line
  // A shot aimed at the centre baseline from a wide ball can travel
  // straight to a volleyer's forehand. Assess where the pair can reach it.
  const pairZ=(fwd+abs(back.z))*.5
  const pairX=at.x+(x-at.x)*clamp((depth+pairZ)/(depth+max(.1,z)))
  const seamGap=abs(pairX-(front.x+back.x)*.5)
  const between=clamp((abs(back.x-front.x)*.5-seamGap-.18)/1.93)
  const atEitherFoot=clamp((1.62-min(abs(front.x-pairX),abs(back.x-pairX)))/1.03)
  const dip=f.aimHeight==null?clamp((9.35-z)/2.6):
   clamp((1.73-f.aimHeight)/.78)*clamp(f.aimHeight/.08)
  const outside=clamp((min(abs(front.x-pairX),abs(back.x-pairX))-.91)/.88)
  const pass=both?best(between*(.58+.42*dip),atEitherFoot*dip,clamp((u-3.31)/1.22)*outside):
   best(cross*protect*(.71+.29*deep),feet,down,inSeam*.81*protect)
  judge(both?'twoUp':serve?'doublesReturn':'poacher',both?'Two at net':serve?'Doubles return':'One up, one back',
    .14+.86*(lift?lob:pass),lift?.96:drop?.21:(lowPlay?1:drive&&!rushed?.79:.46)*(both?.73+.27*dip:1),
    both?'A low ball between two volleyers forces a decision. A deep lob can displace both.':
     'Keep the high ball away from the poacher. The line opens when the net player crowds the middle.',
    both?'Use a shorter swing to dip the ball through the gap or lob deep.':'Go low across court or lob the forward player with depth.')
 }else if(serve){
  const wideServe=abs(prev.f.x1)>2.81||wide
  if(prev.second||prev.contact?.second){
   judge('secondReturn','Second-serve return',.18+.82*best(deep*best(cross,away,center*.94),angle*away*.76),
    roll?1:drive&&!rushed?.92:cut||drive?.7:.35,
    'A slower second serve can give you time to step in. A deep rolling return can pin the server back.',
    'Start forward and use topspin into a large, deep lane.')
  }else if(wideServe){
   judge('wideReturn','Wide first serve',.12+.88*best(highMargin,.79*midDeep,angle*cross*.85),
    roll||cut||drive&&easy?1:drive?.72:lift?.54:.21,
    'The crosscourt diagonal gives you more court and recovery time after a wide first serve.',
    'Try a short backswing across court or block it deep through the middle.')
  }else{
   judge('bodyReturn','T or body serve',.19+.81*best(midDeep,deep*cross*.8),
    roll||cut||drive&&easy?1:drive?.69:.3,
    'A fast serve close to the body leaves little swing time. A deep middle return limits the next angle.',
    'Compact the swing and give yourself room through the middle.')
  }
 }else if(fwd<6.67){
  const lobWindow=fwd<4.21?1:.77
  const dipping=!lift&&roll&&z<7.83
  judge('pass','Pass or lob',.12+.88*(lift?liftValue*lobWindow:best(past,feet,angle*.86,dipping?.79:0)),
   lift?lobWindow:drop?.24:roll?1:drive&&!low?.88:cut?.75:.57,
   'A pass can work in two shots. Make the first volley difficult, then attack the next ball. A close volleyer also leaves lob space.',
   'Dip the ball at the feet, pass outside the reach or lob deep.')
 }else if(doubles){
  judge('twoBack','Both opponents back',.24+.76*best(deep*best(inSeam,.87*center,cross),angle*open,drop&&inside?.87:0),
   drop?(inside?.82:.47):lift?.51:drive&&rushed?.6:1,
   'Both players are deep. A ball between them can limit their angles and let your team close.',
   'Choose depth through the middle or draw one player forward.')
 }else if(drop){
  const room=clamp((fwd-9.95)/2.3)
  judge('drop','Drop-shot attempt',.11+.44*room+.27*clamp((5-z)/1.78)+.18*open,
   .08+.55*clamp((11.45-depth)/3.2)+.37*(rushed?0:room),
   'A drop has less distance to travel from inside the baseline and works best when the opponent is deep.',
   'Wait for a shorter ball with the other player well back.')
 }else if(low||prev?.shot==='slice'&&y<.9){
  judge('skid','Low contact',.21+.79*best(midDeep,highMargin,line*deep*(inside?.94:.72)),
   cut?1:roll?1-.48*(c.lifting||0):drive&&easy?.58:lift?.72:.22,
   'A ball below net height needs lift. A deep central target or a controlled diagonal gives room to recover.',
   c.lifting>.42?'Get lower earlier. On the stretch, ease off and lift or slice deep.':'Lift the skid with spin or float a slice back deep.')
 }else if(rushed||wide&&depth>10.5){
  const trapped=wide||c.scramble>.6
  judge(trapped?'wide':'defend',trapped?'Stretched wide':'Under pressure',
   .13+.87*best(highMargin,midDeep*.97,lift?liftValue*.91:0),
   lift||roll||cut?1:drive&&easy?.63:.31,
   'Buying time lets you get back into the court. Both a high diagonal and a deep middle ball can reset the rally.',
   'Take pace off and add height toward a big, deep target.')
 }else if(inside){
  const closing=depth<7.82||own.vz*side< -1.43
  const gap=abs(back.x)>1.65
  const follow=best(line,center*.82)*deep
  judge(closing&&!gap?'approach':'short',closing&&!gap?'Approach ball':'Short ball',
   .18+.82*best(away,angle*.93,follow*(gap?.66:1),cross*deep*(gap?.62:.88)),
   drive||roll?1:cut&&closing?.92:cut?.74:.33,
   gap?'The other player has left space. Use it early or play behind a fast recovery.':
    'A deep line approach lets you follow the ball and cover the pass. A clear opening is also worth taking.',
   gap?'Step in and drive into the open side.':'Go deep down the line and follow it, or take an open angle.')
 }else{
  const redirect=prev&&abs(prev.at.x)>1.38&&prev.at.x*at.x<0&&dir>1.84
  judge(redirect?'redirect':'rally',redirect?'Changing direction':'Building the rally',
   .14+.86*best(highMargin,midDeep*.94,away*deep*(abs(back.x)>1.73?.99:.79)),
   roll?1:cut?.89:drive?(redirect?.72:.92):.6,
   'The diagonal crosses a lower part of the net. A deep ball through the middle also takes away angles.',
   'Build depth before changing direction. Take the line when you are balanced and it is open.')
 }
 // Minor margin adjustment. A deliberate line target may still be correct.
 if(!f.serve&&!drop)idea*=1-(1-safe)*(rushed?.127:.067)
 return {code,call,why,tip,strategy:integer(idea,25),choice:integer(shape,25)}
}

export function gradeShot(s){
 const d=s.read
 if(!d)return null
 const {f,contact:c}=s
 const cutoff=s.returned&&s.played<f.length-1e-4&&!f.blocked
 const landed=!cutoff&&s.inside&&!f.blocked
 const error=landed?hypot(f.x1-f.aim.x,f.z1-f.aim.z):null
 // No imaginary bounce for a volley. Normalise only the available marks.
 const place=cutoff?null:!landed?0:integer(1-clamp((error-.14)/(f.serve?1.78:3.28))**1.12,30)
 const hit=f.serve?(c.perfect?1:.78):1-.46*(c.timingCost??0)-.32*(c.stretch??0)-.22*(c.plant??0)
 const contact=integer(hit,20)
 const parts=[d.strategy,d.choice,place,contact]
 const possible=cutoff?70:100,total=parts.reduce((a,v)=>a+(v||0),0)
 const reason=place==null?'Intercepted before a bounce. Placement is ungraded.':
  !landed?f.blocked?'The net stopped this ball.':'It landed outside the lines.':
  'It landed '+error.toFixed(2)+' m from your intended target.'
 const action=d.strategy+d.choice<39?d.tip:
  contact<15?'Good idea. Set your feet and prepare earlier.':
  !landed&&!cutoff?'Good choice. Give the ball more margin next time.':
  cutoff?(d.evidence?d.why:'Read the volley and cover the next gap.'):place<19?'Good read. Keep the target and control the depth.':d.why
 return {...d,contact,place,parts,possible,total,error,reason,action}
}
export function coachingReport(points,slot=0){
 const earned=[0,0,0,0],possible=[0,0,0,0],counts={}
 let shots=0,won=0,ungraded=0
 for(const r of points){
  if(r.winner===(slot%2?-1:1))won++
  let count=0
  for(const s of r.point){
   if(s.slot!==slot||!s.grade)continue
   shots++;count++
   const g=s.grade
   const q=counts[g.code]??={name:g.category||g.call,code:g.code,earned:0,max:0,tip:g.tip,shots:0}
   q.shots++;q.earned+=g.total;q.max+=g.possible
   g.parts.forEach((v,i)=>{if(v!=null){earned[i]+=v;possible[i]+=marks[i][1]}})
  }
  if(!count)ungraded++
 }
 const categories=Object.values(counts).sort((a,b)=>a.earned/a.max-b.earned/b.max)
 return {earned,possible,shots,won,categories,ungraded}
}

// Only offer shots with an actual saved incoming ball. Prefer the weakest
// tactical category, then its most difficult instance. A missed contact
// stays ungraded, but it can still be replayed.
export function practicePick(points,categories){
 let miss=null
 const order=categories.map(q=>q.code)
 let pick=null
 for(let j=0;j<points.length;j++){
  const r=points[j]
  for(let k=0;k<r.point.length;k++){
   const s=r.point[k]
   if(!s.feed)continue
   const next=r.point[k+1]
   if(!next){
    if(r.receiver===0&&!miss)miss={point:j,index:k,code:null,name:'Missed contact',tip:'Prepare as the opponent hits and arrive before the bounce.'}
    continue
   }
   if(next.slot!==0||!next.grade)continue
   const g=next.grade,rank=order.indexOf(g.code),mark=g.total/g.possible
   if(rank<0)continue
   if(!pick||rank<pick.rank||rank===pick.rank&&mark<pick.mark){
    pick={point:j,index:k+1,code:g.code,name:g.call,tip:g.action,rank,mark}
   }
  }
 }
 return pick||miss
}
