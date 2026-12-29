import {clamp} from './physics.js'

// Coefficients are game tuning from the clips and notes, not match statistics.
// Crosscourt return bias, closing after serve, preference for early volleys,
// forehand stretch slice, soft angle at net, deuce / ad ready depth adjustment.
const profiles=[
 /* Victor */    [.54,.066,.64,.45,.14,.01],
 /* Kevin Fu */  [.85,.032,.48,.28,.07,.12],
 /* Kevin N. */  [.64,.018,.43,.72,.12,.13],
 /* Jimmy */     [.53,.021,.42,.25,.04,.04],
 /* Kelvin */    [.84,.103,.86,.22,.45,-.09],
 /* Vien */      [.58,.038,.32,.19,.06,.16],
 /* Andy */      [.79,.048,.61,.27,.14,-.05],
 /* Lucas */     [.89,.007,.59,.07,.16,-.01],
 /* Pranav */    [.60,.026,.45,.15,.03,.03],
 /* Jefferson */ [.74,.091,.97,.25,.11,-.162],
 /* Humphrey */  [.63,.293,.78,.67,.19,-.11],
 /* Lance */     [.66,.095,.81,.36,.28,-.16]
]
export const patterns=profiles.map(([cross,rush,poach,dig,touch,depth])=>({cross,rush,poach,dig,touch,depth}))
export function closeNet(p,stroke,f,prior){
 const i=p.d.i,style=patterns[i],deep=Math.abs(f.z1)>9.7,short=Math.abs(p.z)<9
 if(f.serve)return style.rush*(f.mph>=90?1.62:.68)
 if(stroke==='volley'||Math.abs(p.z)<5.65)return prior?.shot==='lob'?.6:.975
 if(f.shot==='lob')return .06
 const punch=stroke==='forehand'&&f.quality>.68
 switch(i){
  case 0:return short?.83:deep&&stroke==='backhand'?.51:deep?.31:.09
  case 1:return short?.56:deep&&f.quality>.8?.21:.046
  case 2:return short?.46:.039
  case 3:return short?.68:.048
  case 4:return short?.92:deep?.31:.21
  case 5:return short?.49:.053
  case 6:return short?.78:.134
  case 7:return short?.65:punch?.16:.04
  case 8:return short?.63:punch?.136:.043
  case 9:return short?.89:.20
  case 10:return short?.88:punch?.434:.161
  case 11:return short?.87:deep&&f.quality>.83?.46:.11
 }
}
export function pickPattern(p,f,base,rng,level,doubles,foes){
 const i=p.d.i,q=p.plan,style=patterns[i]
 let {x,depth,type}=base
 const r=rng(),cross=Math.sign(-q.bx||p.side),fh=q.wing>0
 const run=q.wide&&q.dist>2.5
 const front=foes.find(o=>o.net&&Math.abs(o.z)<6.9)
 if(f.serve){
  // Prefer returning to the server in doubles. A return to the middle
  // is deep enough to stop an attacking partner from reaching across.
  const sideline=r<style.cross
  x=(sideline?cross:Math.sign(x)||1)*(sideline?.39+.5*rng():.025+.26*rng())
  depth=clamp(.14+depth*.72+(f.mph>84?.043:.122),-.11,.884)
  if(type==='lob'||type==='drop')type='flat'
  if(i===4&&!fh)type=rng()<.86?'slice':'top'
  if(i===8&&r>.17)type='flat'
  if(fh&&[2,3].includes(i)&&f.mph>80&&rng()<.34)type='slice'
  if(i===9&&p.second)type='flat'
 }else if(q.volley&&!q.high){
  if(r<style.touch&&Math.abs(q.z)<5.25){
   type='drop';depth=-.43
   x=(front?Math.sign(-front.x||1):cross)*.853
  }else if(r<.74){
   // Lucas closes the face on a sharp angled backhand. Jefferson looks
   // for the seam, then punches away from the player he just crossed.
   type='flat'
   if(i===7&&!fh||i===9&&Math.abs(q.bx)<2.1||i===0&&fh){
    x=(front?Math.sign(-front.x||1):cross)*.85;depth=-.48
   }
  }
 }else if(!q.high){
  if(i===8&&type!=='lob'&&r>.17){type='flat';depth=clamp(depth+.32,.18,.89)}
  else if(i===0&&f.shot==='drop'&&q.by<.85)type='slice'
  else if(fh&&run&&r<style.dig)type='slice'
  else if(type==='flat'&&fh&&i===5&&r<.64)type='top'
  else if(i===7&&(type==='drop'||type==='lob')&&r>.26)type='flat'
  if(doubles&&front&&Math.sign(front.x)===Math.sign(x)&&Math.abs(q.z)>8.4&&r<.117+.028*level){
   type='lob';depth=.51
  }
 }
 // Read only visible position and momentum. Take time away on a set
 // ball, and use the space behind an opponent already racing across.
 if(i===11&&!q.high&&!q.volley&&!run&&q.deficit<.1&&r<.69+.082*level){
  const sideScore=s=>Math.min(...foes.map(o=>Math.abs(s*3.58-o.x-.29*(o.vx||0))*(o.net?.76:1)))
  const left=sideScore(-1),right=sideScore(1)
  const open=Math.abs(left-right)<.85?cross:left>right?-1:1
  const angle=open===cross&&Math.abs(q.bx)>1.08&&q.by>.735&&Math.abs(q.bz)<12.45
  x=open*(angle?.915:.782)
  depth=angle?(f.serve?-.34:-.63):.52
  type=angle?'top':f.serve&&q.by<.69?'slice':'flat'
 }
 if(level===0)x*=.89
 return {x:clamp(x,-1,1),depth,type}
}
