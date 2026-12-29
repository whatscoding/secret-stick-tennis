// The coach sees the court at contact and the player's intended aim. It never
// reads a bounce, the line call, a sampled launch error or the point winner.
import {BASE,clamp,netY} from './physics.js'
const {abs,round,max,min,sign}=Math
const metres=n=>abs(n).toFixed(1)+' m'
const interval=(x,a,b,pad)=>clamp(1-max(0,a-x,x-b)/pad)
const names={
 reset:'Neutralize',strike:'First strike',behind:'Recovery read',block:'Compact return',
 dip:'Force the lift',line:'Read the cross',avoid:'Beat the poach',lob:'Over the rush',
 defLob:'Recover time',chip:'Chip and charge',smash:'Finish overhead',seam:'Attack the seam',
 punch:'High volley',volley:'First volley'
}
export function patternRead(l,s,base){
 if(!l?.plan||!base||!s.f.aim)return base
 const {at,contact:c,f,shot,players}=s
 const rivals=players.filter(p=>p.side!==s.side).sort((p,q)=>abs(p.z)-abs(q.z))
 const front=rivals[0],back=rivals.at(-1)
 const x=f.aim.x,depth=-s.side*f.aim.z,here=at.z*s.side,near=abs(front.z)
 const [lo,hi,short,long]=l.zone
 const lane=interval(x,lo,hi,2.85),length=interval(depth,short,long,3.55)
 const onPlan=lane*(.35+.65*length)
 const margin=clamp(min(s.width-abs(x),BASE-depth)/.82)
 const cover=clamp((depth-5.6)/3.15)
 const atNet=near<7.3
 const diagonal=clamp((1-sign(at.x)*x)/2.22)
 const center=clamp(1-abs(x)/3.53)
 // Intersect the intended lane with the receiver's depth. A shot aimed
 // down the middle can still pass through the poacher's reach.
 const lineX=at.x+(x-at.x)*clamp((here+near)/max(.5,here+depth))
 const gap=abs(lineX-front.x)
 const clear=atNet?clamp((gap-.43)/1.45):1
 const seam=clamp(1-abs(x-(front.x+back.x)/2)/2.44)
 const angle=clamp((abs(x-back.x)-.56)/2.69)
 const cut=shot==='slice',roll=shot==='top',drive=shot==='flat',lift=shot==='lob'
 const panic=c.pressure>.59||c.stretch>.52||c.available<.47
 const low=at.y<netY(at.x,!l.doubles)+.04
 const power=c.power||0
 let idea=onPlan,shape=1,why=l.advice,tip=l.command,evidence=''
 const to=(start,end)=>end-start>.15?'right':end-start<-.15?'left':'straight'
 const wing=n=>abs(n)<.55?'center':n<0?'left':'right'
 const poach=players.find(p=>p.slot===3),origin=l.poacher?.[0]
 const shifted=poach&&origin!=null?poach.x-origin:0
 const alternative=(value,note)=>{
  if(value>idea){idea=value;why=note}
 }
 switch(l.plan){
  case 'reset':
   alternative((l.id==='hold'?center:diagonal)*cover*.88,'A deep neutral reply kept the next angle small and gave you time to move.')
   shape=roll?1:cut?.88:drive?(panic?.51:.74):lift?.62:.27
   evidence='You met the ball '+(abs(here-BASE)<.25?'on the baseline':metres(here-BASE)+(here<BASE?' inside':' behind')+' the baseline')+' at '+metres(at.y)+' high.'
   break
  case 'strike':
  case 'behind':{
   const run=abs(back.vx)>1.35
   const reversed=run&&sign(x-back.x)!==sign(back.vx)
   const clearSide=abs(x-back.x)
   if(l.plan==='behind'){
    // Distance covered still matters when the runner brakes just before impact.
    idea*=.55+.45*clamp((back.x-l.from[0])*.43)
    alternative(.82*angle*length,'You kept enough width to stretch the defender. The lane behind their recovery was open too.')
   }else{
    idea*=.66+.34*angle
    alternative(.87*angle*length,'There was space outside the defender. Stay balanced enough to cover the next angle.')
    if(reversed)alternative(.89*cover,'The defender had to reverse direction. Expect a shorter reply.')
   }
   if(panic)alternative(.86*cover*center,'With little time, depth through center gave you a way back into the point.')
   shape=roll||drive&&!panic&&!low?1:drive?.75:cut?.78:.37
   evidence='The defender covered '+metres(back.x-l.from[0])+' across court. Your target was '+metres(clearSide)+' from their position.'
   break
  }
  case 'block':
   alternative(.85*diagonal*cover,'The long diagonal is another good way to absorb a fast serve.')
   shape=cut||power<.73&&(roll||drive)?1:roll?.86:drive?.71:.4
   evidence='Your target left '+metres(s.width-abs(x))+' of sideline margin on a '+Math.round(s.incomingMph||l.mph)+' mph serve.'
   break
  case 'line':case 'avoid':case 'chip':
   idea*=.34+.66*clear
   alternative(clear*cover*.83,'Your line missed the front racket and got depth. Cover the next ball through the middle.')
   if(lift&&near<3.2)alternative(.92*cover,'The front player crowded the tape. A lob can turn both defenders around.')
   shape=lift&&near<3.2?.92:cut||roll||c.volley||drive&&!panic?1:drive?.76:.37
   if(l.plan==='chip'&&!cut)shape=roll?.86:drive?.73:.43
   evidence=(abs(shifted)>.9?'The poacher broke '+metres(shifted)+' '+to(origin,poach.x)+'. ':'The net player held the '+wing(front.x)+' lane. ')+(lift?'You chose to go over them.':'Your intended line passed '+metres(gap)+' from their position.')
   if(clear<.39&&!lift)tip='Your target ran through the net player. '+l.cue+'.'
   break
  case 'dip':
   idea*=.58+.42*clamp(1-max(0,gap-1.13)/2.14)
   if(!lift&&f.aimHeight!=null)idea*=.6+.4*clamp((1.92-f.aimHeight)/.96)
   if(atNet)alternative(.9*clear*cover,'There was room for a clean pass. Be ready to cover a stretched volley.')
   if(lift&&near<3.45)alternative(.95*cover,'A closing racket leaves space behind. Keep the lob well above their reach.')
   shape=roll?1:cut?.87:drive&&(!low||power<.63)?.82:lift&&near<3.45?.98:drive?.53:.36
   evidence='The closest opponent was '+metres(near)+' from the net. '+(f.aimHeight!=null&&f.aimHeight>0?'At that depth the planned flight was '+metres(f.aimHeight)+' high.':'You aimed '+metres(depth-near)+(depth>=near?' beyond':' in front of')+' that position.')
   if(!lift&&f.aimHeight>1.5&&gap<1.4)tip='The planned ball sat up in reach. Shorten the target or pass wider.'
   break
  case 'lob':case 'defLob':
   shape=lift?1:roll||cut?.73:drive&&!panic?.68:.35
   if(!lift){
    idea*=.57
    alternative(.89*clear*cover,'There was lateral room to pass the closest racket. Recover toward the next angle.')
    if(l.doubles)alternative(.8*seam*clamp((9.4-depth)/2.8),'Dipping between the rackets is a second way out. Split for the next volley.')
   }
   evidence='The front racket was '+metres(near)+' from the net. '+(lift?'You aimed '+metres(BASE-depth)+' inside the baseline.':'Your projected line passed '+metres(gap)+' from it.')
   break
  case 'seam':
   alternative(.94*seam*cover,'The defenders were spread. A deep ball between them cuts off their outside angles.')
   shape=roll||cut||drive&&!panic?1:lift&&near<2?.92:drive?.75:.43
   evidence='The pair was '+metres(front.x-back.x)+' apart across court. Your aim was '+metres(x-(front.x+back.x)/2)+' from their midpoint.'
   break
  case 'volley':case 'punch':
   if(low){
    alternative(.91*cover*max(.75*center,clear),'Below the tape, depth past the first racket is a strong reset.')
    if(l.doubles&&abs(back.z)<6.1)alternative(.91*seam,'You kept the volley between the two rackets. Recover together for the next exchange.')
   }else{
    alternative(.81*cover*clear,'You had room to go deep past the volleyer. A short angle was also available.')
    if(atNet)alternative(.94*clamp(1-gap/2)*clamp((near+4-depth)/2),'The high contact made the closer player’s feet a good second option.')
   }
   shape=!c.volley?.35:c.driveVolley&&low?.44:shot==='drop'&&low?.58:1
   evidence='You made contact '+metres(at.y-netY(at.x,!l.doubles))+(at.y>netY(at.x,!l.doubles)?' above':' below')+' net height, '+metres(here)+' from the net.'
   break
  case 'smash':
   alternative(.86*angle*clear,'You covered the open lane. When both defenders split wide, the middle also gives you a safe target.')
   shape=shot==='smash'?1:.51
   evidence='You met the lob at '+metres(at.y)+'. The defenders were '+metres(back.x-front.x)+' apart across court.'
   break
  default:return base
 }
 const strategy=round(25*clamp(.12+.88*idea)*(.89+.11*margin)),choice=round(25*clamp(shape))
 return {strategy,choice,call:l.name,why,tip,evidence,code:'iq-'+l.plan,category:names[l.plan]}
}
