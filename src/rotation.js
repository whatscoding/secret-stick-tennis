import {roster,lineup} from './roster.js'

// Slots 0 and 1 start. Each side advances its own queue once per point lost.
// Deriving turns from the score makes a repeated serve or reconnect idempotent.
export function teams(ids,reserves=[]){
 const chosen=[]
 for(const i of ids.slice(0,4).concat(reserves.slice(0,roster.length-4))){
  if(Number.isInteger(i)&&roster[i]&&!chosen.includes(i))chosen.push(i)
 }
 for(const i of lineup)if(chosen.length<4&&!chosen.includes(i))chosen.push(i)
 if(chosen.length%2)chosen.pop()
 return [0,1].map(side=>chosen.filter((_,i)=>i%2===side))
}
export function nextMember(m,team,skip=0){
 const ids=m.squads[team]
 return ids[(m.score.pts[1-team]+skip)%ids.length]
}
export function prepareTurn(m){
 for(const p of m.actors){
  const id=nextMember(m,p.team)
  p.d=roster[id]
  p.seat=m.opts.players.indexOf(id)
  if(m.opts.humans&&!m.aiOnly)p.human=m.opts.humans.includes(p.seat)?p.seat:-1
 }
}
export const squadNames=(m,i)=>m.squads[i].map(id=>roster[id].short).join(' / ')
