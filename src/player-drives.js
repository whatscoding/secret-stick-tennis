import {driveTakes} from './drive-tracks.js'

// Keep the object identity stable. prepareTake caches the calibrated
// contact and timing data on the clip. A pinned read survives a changing
// intercept and travels with the stroke through replays and online play.
export function playerDrive(d,w){
 if(d.id==='lucas_cao'&&(w?.take ? w.take==='wide' : w?.wide))return driveTakes.lucas_cao_wide
 return driveTakes[d.id] ?? null
}
