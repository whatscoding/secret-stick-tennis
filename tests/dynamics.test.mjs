import {test} from 'node:test'
import assert from 'node:assert/strict'
import {W,DOUBLES,BASE,SERVICE,BALL,POST,STICK,netY,legal,clears,randSeed,sample} from '../src/physics.js'
import {fly,rebound,velocityAt,HARD,MPH} from '../src/dynamics.js'
import {Match,STEP} from '../src/match.js'

const near=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e,`${a} vs ${b} ±${e}`)
const stroke={from:{x:-2.4,z:12.7,y:1.02},to:{x:2.75,z:-9.75},side:1,mph:66}
const serve={from:{x:1.36,y:2.61,z:11.89},to:{x:-2.55,z:-5.48},mph:92,side:1,box:-1,shot:'serve',rpm:980}
test('outer lines, net centre, singles sticks and doubles posts are in metres',()=>{
 near(W*2,8.23);near(DOUBLES*2,10.97);near(BASE*2,23.77);near(SERVICE,6.4)
 near(POST,6.399);near(STICK,5.029);near(netY(0),.914)
 near(netY(-POST),1.07);near(netY(STICK,true),1.07)
 assert(netY(4,true)>netY(4,false))
 assert(BALL>=.0327&&BALL<=.0343&&HARD.mass>=.056&&HARD.mass<=.0594)
})
test('line calls respect print, service-line centre, serve direction and the singles alley',()=>{
 for(const side of [-1,1])for(const box of [-1,1]){
  const f=fly(serve);Object.assign(f,{side,box})
  f.x1=(W+f.printX-.0001)*box;f.z1=-(SERVICE+f.printZ-.0001)*side
  assert(legal(f,DOUBLES))
  f.x1+=.0002*box
  assert(!legal(f,DOUBLES))
  f.x1=(-.025-f.printX+.0001)*box;assert(legal(f,W))
  f.x1-=.0002*box;assert(!legal(f,W))
  f.x1=box*3
  f.z1-=.0002*side;assert(!legal(f,W))
  f.serve=false;assert(legal(f,W))
  f.x1=box*4.8;assert(!legal(f,W));assert(legal(f,DOUBLES))
  f.z1=-(BASE+f.printZ+.0001)*side;assert(!legal(f,DOUBLES))
  f.x1=3;f.z1=side*.25;assert(!legal(f,W))
 }
})
test('real drag, direction, first bounce and second bounce share one trajectory',()=>{
 const f=fly(stroke)
 near(f.x1,stroke.to.x,.012);near(f.z1,stroke.to.z,.012)
 near(Math.hypot(...['a','b','c'].map(k=>f.launch[k]))/MPH,stroke.mph)
 assert(f.arrival<53&&f.arrival>36&&f.after<f.arrival)
 assert(f.length>.85&&f.length<1.09&&f.second>f.length+.5)
 assert.deepEqual(sample(f,0),stroke.from)
 near(sample(f,f.cross).z,0);near(sample(f,f.cross).y,netY(f.net.x,true)+f.clearance+BALL)
 near(sample(f,f.length).y,BALL)
 near(sample(f,f.second).y,BALL)
 for(const t of [f.length-1e-6,f.length+1e-6])near(sample(f,t).z,f.z1,.00005)
 const delta=velocityAt(f,0)
 near(Math.hypot(delta.x,delta.y,delta.z)/MPH,stroke.mph,.2)
 assert(velocityAt(f,f.length-.007).y<0&&velocityAt(f,f.length+.007).y>0)
})
test('at a fixed launch angle topspin dips and slice floats. At equal depth spin changes clearance and bounce',()=>{
 const zero=fly(stroke),top=fly({...stroke,rpm:2550}),slice=fly({...stroke,rpm:-1750})
 const sameAngle=g=>fly({...stroke,rpm:g.rpm,elevation:zero.angle-g.angle})
 assert(sameAngle(top).z1>zero.z1+2&&sameAngle(slice).z1<zero.z1-2)
 for(const f of [top,slice]){near(f.z1,zero.z1,.02);assert(clears(f))}
 assert(top.clearance>zero.clearance+.3&&slice.clearance<zero.clearance-.32)
 assert(top.bounceH>zero.bounceH+.3&&zero.bounceH>slice.bounceH+.2)
 assert(top.angle>zero.angle&&zero.angle>slice.angle)
})
test('side spin curves in flight and a tilted spin axis kicks sideways on court',()=>{
 const left=fly({...stroke,curve:-1500}),right=fly({...stroke,curve:1500})
 near(left.x1,right.x1,.01)
 assert(left.net.x+.6<right.net.x)
 const base={y:BALL,b:-8,a:0,c:-12,wy:0,wx:-135,wz:109}
 const kick=rebound(base),mirror=rebound({...base,wz:-base.wz})
 assert(kick.a<-.8);near(kick.a,-mirror.a);near(kick.c,mirror.c)
})
test('floor impulse always reduces total kinetic energy and stays inside the friction cone',()=>{
 const rng=randSeed(407)
 const energy=p=>(p.a*p.a+p.b*p.b+p.c*p.c)+HARD.inertia*BALL**2*(p.wx*p.wx+p.wy*p.wy+p.wz*p.wz)
 let slips=0
 for(let i=0;i<900;i++){
  const v={a:rng()*13-6.5,b:-(.5+rng()*18),c:-rng()*39,wx:800*rng()-400,wy:120*rng(),wz:300*rng()-150}
  const w=rebound(v)
  assert(w.b>0&&w.b<-v.b&&energy(w)<energy(v))
  assert(Math.hypot(w.a-v.a,w.c-v.c)<=HARD.friction*(w.b-v.b)+1e-8)
  slips+=w.sliding
 }
 assert(slips>10&&slips<890)
})
test('a small face error can find the tape, the net, or sail long, without moving the aim',()=>{
 const first=fly(serve),net=fly({...serve,elevation:-1.71}),tape=fly({...serve,elevation:-1.38}),long=fly({...serve,elevation:2.6})
 assert(clears(first)&&legal(first,W))
 assert(!clears(net)&&!net.let&&net.clearance<0)
 assert(clears(tape)&&tape.let&&tape.tape&&legal(tape,W))
 assert(clears(long)&&!legal(long,W))
 for(const f of [first,net,tape,long])assert.deepEqual(f.aim,serve.to)
})
test('a let repeats either serve on the same side, without a point or extra service attempt',()=>{
 for(const second of [false,true]){
  const m=new Match({seed:441})
  m.reset(second)
  const f=fly({...serve,elevation:-1.38})
  f.contact={kind:'flat',serve:true,pressure:0}
  m.ball={...serve.from}
  m.swing(m.me,'serve','',f)
  for(let i=0;i<300&&m.phase==='live';i++)m.step(STEP)
  assert.equal(m.phase,'fault');assert.equal(m.reason,'Let')
  m.skip()
  assert.equal(m.phase,'serve');assert.equal(m.second,second)
  assert.equal(m.score.total,0);assert.equal(m.stats[0].lets,1)
  assert.equal(m.stats[0].firstServes,0);assert.equal(m.stats[0].faults,0)
  assert.equal(m.server,0);assert.equal(m.log.length,0)
 }
})
test('flipping both sides gives a rotationally symmetric flight',()=>{
 const mirror=p=>({...p,x:-p.x,z:-p.z})
 const a=fly({...stroke,rpm:2350,curve:800,twist:711})
 const b=fly({...stroke,rpm:2350,curve:800,twist:711,from:mirror(stroke.from),to:mirror(stroke.to),side:-1})
 for(const t of [0,.31,a.cross,a.length,a.length+.21,a.second]){
  const m=sample(a,t),n=sample(b,t)
  near(m.x,-n.x,.0001);near(m.y,n.y,.0001);near(m.z,-n.z,.0001)
 }
})
