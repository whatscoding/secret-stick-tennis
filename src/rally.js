// The opponent's decisions and the player's timing help are independent.
// Never scale gravity, court dimensions, reach or the roster's attributes.
export const cpuLabels=['Easy','Normal','Hard']
export const cpuNotes=[
 'More time to set up. Expect slower serves and more balls through the middle.',
 'Mixes steady rallies with attacks on short balls.',
 'Reads the ball early and attacks open space. Expect fewer loose returns.'
]
export const cpuIndex=v=>Number.isInteger(v)&&v>=0&&v<3?v:1
const reference={read:0,range:1,depth:1,pace:1,serve:0,spread:1,clean:.236,place:1}
const styles=[
 {read:.128,range:.668,depth:.752,pace:.63,serve:.71,spread:1.226,clean:.106,place:.62},
 {read:.012,range:.958,depth:.97,pace:.95,serve:.095,spread:1.02,clean:.227,place:.96},
 {read:-.085,range:1.014,depth:1.04,pace:1.143,serve:0,spread:.758,clean:.414,place:1.035}
]
// Recorded drills and CPU exhibition tests use the unmodified reference.
// A bot on a human team uses normal patterns against a bot-only team.
export function cpuStyle(m,p){
 if(m.aiOnly||m.feeding||p.human>=0)return reference
 if(m.doubles&&m.actors.some(q=>p.side===q.side&&q.human>=0)&&
  !m.actors.some(q=>p.side!==q.side&&q.human>=0))return reference
 return styles[cpuIndex(m.opts?.cpu)]
}
export const guided=(m,p)=>!!m.opts?.guided&&p.human>=0
