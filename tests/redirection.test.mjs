import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Vector3,Quaternion} from 'three'
import {Match,STEP} from '../src/match.js'
import {B,JOINTS} from '../src/model.js'
import {poseState} from '../src/replay.js'
import {positionBody} from '../src/skeleton.js'
import {pack,decode,showFrame,inputFromSeat} from '../src/wire.js'
import {pickAim} from '../src/placement.js'

test('Switching to a slice late preserves contact, foot support and continuous movement on both wings',t=>{
 const b=Array.from({length:JOINTS},()=>new Matrix4())
 const point=i=>new Vector3().setFromMatrixPosition(b[i])
 const angle=i=>new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(b[i]))
 const thresholds={hand:.153,off:.143,head:.085,elbow:.137,knee:.09,tip:.36,stick:26,body:13}
 let n=0,switches=0,arms=new Set()
 for(let id=0;id<12;id++)for(const lesson of [0,2,4,5,6,7])for(const lead of [.225,.084,.039]){
  const m=new Match({mode:'solo',drill:'tactics',lesson,auto:true,players:[id,(id+7)%12],seed:54})
  const p=m.me
  m.waiting=false
  let prev,first=false,pressed=false
  const key=[p.d.short,lesson,lead].join(' ')
  for(let tick=0;tick<370&&(m.rally===1||p.swing?.time<.33);tick++){
   const set=!pressed&&m.indicator<=lead
   if(set)pressed=true
   m.step(STEP,set?[{press:'slice',release:'slice'}]:[])
   if(!pressed&&m.indicator>lead+STEP*2)continue
   const move=p.wind||p.swing,f=positionBody(p,poseState(m),b)
   if(move?.from&&!first){switches++;first=true;arms.add(move.from)}
   const now={hand:point(B.stick),off:point(B.palm),head:point(B.head),elbow:point(B.forearm+1),knee:point(B.shin+1),tip:f.tip,stick:angle(B.stick),body:angle(B.torso)}
   if(first&&prev){
    for(const [k,limit] of Object.entries(thresholds)){
     const v=now[k]
     const delta=v.isQuaternion?v.angleTo(prev[k])*180/Math.PI:v.distanceTo(prev[k])
     assert.ok(delta<limit,[key,k,tick,delta].join(' '))
    }
    assert.ok(now.hand.distanceTo(point(B.palm+1))<1e-7)
   }
   if(m.rally===2&&move?.time===0){
    const {x,y,z}=move.hit
    const actual=f.center.multiplyScalar(f.sc)
    assert.ok(actual.distanceTo(new Vector3((x-p.x)*f.h,y,z-p.z))<.012,key)
    n++
   }
   prev=now
  }
 }
 assert.equal(n,216)
 assert.ok(switches>=144)
 assert.deepEqual([...arms].sort(),['backhand','forehand'])
 t.diagnostic(n+' strikes with '+switches+' action changes')
})

test('Guest aim returns to the launch lane after a half turn, even if the next network frame moves the ball',()=>{
 for(const lesson of [0,2,5,7])for(const dir of [-1,0,1]){
  const setup={mode:'solo',drill:'tactics',lesson,auto:true,seed:54}
  const m=new Match({...setup,players:[8,5]})
  m.waiting=false;m.actors[1].human=1
  for(let i=0;i<235&&m.rally===1;i++){
   const press=m.indicator<.16&&!m.me.charge
   m.step(STEP,press?[{press:'top',release:'top',aim:{x:0,z:0}}]:[])
  }
  assert.equal(m.rally,2)
  const guest=new Match({...setup,players:[5,8]})
  const frame=step=>decode(JSON.parse(JSON.stringify(pack(m,step,[],true))),1,guest)
  const prev=frame(0)
  for(let j=0;j<6;j++)m.step(STEP)
  showFrame(guest,prev,frame(6),3)
  assert.equal(guest.me,guest.active)
  const app={view:{match:guest,width:390,height:844,screenBall:{x:175,y:422}},pref:{ballAim:true,hints:true},match:guest}
  const locked=pickAim(app,175+dir*75,422,390,844)
  showFrame(guest,frame(6),null,6)
  app.view.screenBall={x:48,y:619}
  const input=inputFromSeat({aim:locked},1)
  const p=m.actors[1],target=m.aim(p,'flat',input.aim.x,input.aim.z,true)
  const width=m.aim(p,'flat',1,0,true).x
  const source=Math.max(-width,Math.min(m.flight.x0,width))
  assert.equal(guest.flight.x0,-m.flight.x0)
  // A launch beyond the singles sideline has no further safe angle
  // on that side. Pressing outward there should keep the same corner.
  const room=dir?width+dir*source:0
  assert.ok(room>0?(target.x-source)*dir<-.45*room:Math.abs(target.x-source)<1e-5,[lesson,dir,source,target.x].join(' '))
 }
})
