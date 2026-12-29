// Real input choices used by the camera and contact sweeps. These choices
// are separate from the rubric, so that a feed cannot grade its own answer.
import {lessons} from '../src/lessons.js'
const classic=['top','flat','slice','lob','top','slice','top','flat','flat','flat','flat','top','top','top','flat']
export const probeStroke=n=>classic[n]||({lob:'lob',defLob:'lob',smash:'flat',punch:'flat',volley:'flat',block:'slice',chip:'slice',behind:'flat',strike:'flat'})[lessons[n].plan]||'top'
export const probeGesture=n=>[2,1,5,4,3,5,6,8,0,1,7,2,3,2,8][n]??({lob:4,top:2,slice:9,flat:lessons[n].net?10:1})[probeStroke(n)]
