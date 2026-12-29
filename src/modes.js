// Match type describes who steps onto court. Scoring choices for regular
// singles and doubles should survive a visit to fixed-rule Team Singles.
import {formats} from './roster.js'
export const matchTypes={solo:'Singles',duo:'Doubles',team:formats.team}
export const scoringChoices=Object.fromEntries(['breaker','eleven','quick','game','short','set'].map(k=>[k,formats[k]]))
export const nameFor=c=>matchTypes[typeFor(c)]
export const typeFor=c=>c.format==='team'?'team':c.mode==='duo'?'duo':'solo'
export const teamRules='First to 21, win by two. The winner stays on. The losing side rotates.'
export const scoreInfo={
 quick:'First to five. Sudden death at 4–4.',
 breaker:'First to seven by two. Serve once, then switch every two points.',
 eleven:'Groundstrokes only. Let it bounce. First to 11 by two.',
 game:'Love, 15, 30, 40. Advantage scoring after deuce.',
 short:'First to two games. Play a deciding game at 1–1.',
 set:'Six games by two. Play a tiebreak at 6–6.',
 team:teamRules
}
export function chooseType(c,type){
 if(!Object.hasOwn(matchTypes,type))return false
 if(c.format!=='team')c.regular=c.format
 c.format=type==='team'?'team':Object.hasOwn(scoringChoices,c.regular)?c.regular:'breaker'
 // Team Singles is still played on a singles court, even in a full room.
 c.mode=type==='duo'?'duo':'solo'
 return true
}
