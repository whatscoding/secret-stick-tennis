import {forehandTakes} from './forehand-takes.js'

// Each value is a complete, immutable-in-use take. prepareTake attaches
// its interpolation cache on first use. Never reconstruct it per frame.
const drives=Array.from({length:12},(_,i)=>forehandTakes[i])
const returns=drives.map((drive,i)=>forehandTakes[i+'returnFH']??drive)
const wide=drives.map((drive,i)=>forehandTakes[i+'wideFH']??drive)
export function playerForehand(d,w){
 const chase=d.i===5&&w.take?w.take==='wide':w.wide
 return (w.returning?returns:chase?wide:drives)[d.i]??null
}
