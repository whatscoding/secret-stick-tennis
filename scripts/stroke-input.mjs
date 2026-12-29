// Deterministic pointer events in CSS pixels. These exercise the same DOM
// listeners as the game, including coalescing and press/release within a tick.
import {Controls} from '../src/controls.js'
import {pointerAim} from '../src/gestures.js'
export function mouse(match={phase:'live'},height=900,mode=0){
 globalThis.innerWidth=Math.round(height*16/9)
 globalThis.innerHeight=height
 globalThis.addEventListener=()=>{}
 globalThis.document={addEventListener(){},getElementById(){return null},querySelectorAll(){return []},querySelector(){}}
 const app={audio:{unlock(){}},pref:{mouse:mode,cam:3},match,playing:true}
 return new Controls(app)
}
export const shapes=[
 // Expected shot, shape, duration, x, y (positive up), mid-path curve.
 ['flat','block',123,0,0,0],
 ['flat','level',152,1.1,.02,0],
 ['top','brush',99,.78,.69,-.14],
 ['top','flick',84,.06,.96,0],
 ['lob','lift',274,.041,1.08,0],
 ['slice','cut',138,.85,-.53,.1],
 ['top','under',212,1.62,0,-.36],
 ['slice','over',233,1.66,0,.39],
 ['flat','drive',251,1.33,.047,.061],
 ['slice','chip',96,.62,-.49,0],
 ['flat','punch',88,.34,.057,0]
]
export function gesture(shape,{height=900,hz=125,dir=1,hold=0,wobble=0,seed=781,pause=0,x=.39,y=.38,drift=0}={}){
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*2**-31)-1
 const [type,name,duration,across,rise,arc,button=0]=shape
 const startX=Math.round(height*16/9)*x,startY=height*y
 const unit=100
 const at=(u,t,kind='pointermove',jitter=wobble)=>{
  const a=Math.min(t/Math.max(1,hold),1)
  return {clientX:startX+dir*(unit*across*u+jitter*rand()+drift*a),
   clientY:startY-unit*(rise*u+4*arc*u*(1-u))+jitter*rand(),
   timeStamp:t,type:kind,pointerType:'mouse',pointerId:1,button,
   target:{closest(){return null}},preventDefault(){}}
 }
 const seq=[at(0,0,'pointerdown',0)],tick=1000/hz
 if(wobble||drift)for(let t=tick;t<hold;t+=tick)seq.push(at(0,t))
 for(let t=tick;t<duration-.001;t+=tick)seq.push(at(t/duration,hold+t))
 if(pause)seq.push(at(1,duration+hold))
 seq.push(at(1,duration+hold+pause,'pointerup'))
 return seq
}
export function send(input,e){
 if(e.type==='pointerdown')input.down(e)
 else if(e.type==='pointermove')input.move(e)
 else input.up(e)
}
export function result(input,seq){
 for(const e of seq)send(input,e)
 input.flush?.()
 const {gesture:g,aim,press,release}=input.hands[0].read()
 const {clientX,clientY}=seq[0]
 const anchor=pointerAim(clientX,clientY,innerWidth,innerHeight)
 input.consume()
 return {g,aim,press,release,anchor}
}
