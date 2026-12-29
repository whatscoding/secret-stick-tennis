import {sliceTakes} from './slice-takes.js'

// A backhand slice is a single-arm cut even for two-handed drivers.
// Keep the shoulder turn, release, racket and legs on the same clock.
export function playerSlice(d){return sliceTakes[d.id]??null}
