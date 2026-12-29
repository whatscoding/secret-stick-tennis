import {abs,atan2,cos,draw,fract,glint,gradient,hypot,layer,light,line,max,milk,min,needle,night,oval,paint,PI,polygon,pow,rand,ribbon,sin,sqrt,tau,inks,burst,fireball,rush,curve,span,out} from './ink.js'
import {clamp,lerp} from '../physics.js'
import {sky,skyline,flyby,chunk} from './world.js'
import {drake} from './drake.js'
import {jaws} from './maw.js'

function charge(c,P,x,y,r,t,theta){
 c.save();c.translate(x,y);c.rotate(theta);c.scale(r/52,r/52)
 for(let k=0;k<3;k++){
  c.fillStyle=gradient(c,0,0,-950,0,[k===2?milk:P[3-k],P[2]+'5f',P[2]+'00'])
  c.beginPath();c.moveTo(0,58-20*k)
  c.quadraticCurveTo(-220,62-k*20,-1140,-78*sin(t*7))
  c.quadraticCurveTo(-163,-88+k*26,0,-64+k*18);c.fill()
 }
 for(let i=1;i<18;i++){
  const l=273+rand(i+9)*917,d=(i%2?1:-1)*(19+rand(i)*63),s=sin(t*14+i)
  ribbon(c,0,d*.49,-l,d*1.7+59*s,-l*.47,d*1.8+66*s,6+24*rand(i+45),P[i%2?3:4]+(i%2?'96':'b2'))
 }
 c.restore()
}
function gust(c,P,t,w,h,d){
 const W=hypot(w,h)
 for(let i=0;i<39;i++){
  const n=i*61.17,z=fract(rand(n)+t*(.9+rand(n+2)))
  const x=W*(.67-1.34*z),y=(.17+.41*rand(n+15))*h*(i%2?1:-1)+18*cos(i+t*5)
  const r=d*(1+rand(n+3)**4*19)
  needle(c,x-r,y,x+260+810*rand(n+5),y+2,r,i%5===0?milk+'99':P[i%4]+'8d',.064)
  if(r>18&&i%3===0)chunk(c,P,x,y,r*1.32,i+t*13,i%2)
 }
}
// All action is in continuous screen space, with a hard cut from a side
// tracking lens to the ball's pursuer at the apex. Clocks are seekable.
function stomp(c,P,t,w,h,x,y,scale,sea){
 const F=hypot(w,h)
 // The ground streams out of the vanishing point.
 c.save();c.translate(x*.28,-57)
 const f=F*.82
 polygon(c,[-f,51,0,-8,f,44,f,F,-f,F],gradient(c,0,0,0,h*.66,[P[1],P[0],night]))
 for(let i=0;i<33;i++){
  const a=.13+rand(i)*2.86,px=cos(a),py=.75*sin(a)
  const d=fract(rand(i+619)+t*1.35),z=43+F*d**3
  const r=1+rand(i+31)**2*62
  needle(c,px*z,py*z,px*(z+f),py*(z+f),r,P[i%5?1:2],.39)
  if(!(i%4))needle(c,px*z,py*z,px*(z+f),py*(z+f),r*.136,P[3])
 }
 c.restore()
 c.save();c.translate(x*.86,y+93*scale)
 c.scale(scale,scale)
 if(sea){
  for(let j=0;j<25;j++){
   const q=1-j/25,a=sin(t*6+q*9)*488
   const k=.33+q*.67
   c.save();c.translate(a*(1-q),j*32+16);c.rotate(.21*cos(t*6+q*9));c.scale(k,k)
   oval(c,0,0,268,134,P[1],0,night,11)
   draw(c,'M-268 0 Q-134 124 0 57 Q138 121 265 -34 L218 73 L126 85 L0 132 L-180 87Z',P[2])
   ribbon(c,-259,6,251,3,3,281,21,P[3])
   c.restore()
  }
 }else{
  const cycle=t*14.2
  // Alternating high planted knees, foreshortening under the lens.
  for(const side of [1,-1]){
   const q=sin(cycle)*side,lift=max(0,cos(cycle)*side)
   const ht=530-180*lift
   c.save();c.scale(side,1);c.translate(72*q,ht)
   const e=.87+q*.24
   c.scale(e,e)
   draw(c,'M104 -411 Q280 -484 292 -316 L309 -255 L289 -263 L301 -158 L272 -102 L295 41 L197 73 L191 -110 L132 -165 L101 -272Z',P[1],night,16)
   draw(c,'M199 -434 L285 -374 L328 -248 L294 -289 L303 -177 L273 -79 L268 7 L233 -140 L265 -286 L208 -238 L247 -349Z',P[2])
   draw(c,'M201 -120 L270 -91 L249 -42 L229 -62 L209 -3 L199 -27Z',P[0])
   for(let toe=0;toe<3;toe++){
    c.save();c.translate(188+52*toe,9);c.rotate(.35*(1-toe))
    draw(c,'M-38 -23 L-7 -49 L33 -14 L39 46 L-35 48Z',P[2],night,7)
    draw(c,'M-28 23 Q-3 4 24 20 L-1 89Z',P[3],night,10)
    c.restore()
   }
   if(lift<.17)burst(c,218,68,259+80*q,.25,q*.04,P[3],q)
   c.restore()
  }
  draw(c,'M-181 -154 Q-598 11 -269 286 Q-233 378 -77 413 L102 402 Q206 377 271 278 Q547 -66 168 -159Z',P[0],night,13)
  for(const side of [1,-1]){
   const a=sin(cycle+.32)*side
   c.save();c.scale(side,1)
   draw(c,'M240 -113 L341 -108 L389 -18 L379 -37 L401 62 L372 105 L298 84 L296 203 L169 328 L232 124Z',P[2])
   draw(c,'M291 -93 L343 -97 L381 0 L312 -54 L323 23Z',P[3])
   c.translate(338,54);c.rotate(.25*a)
   draw(c,'M-48 -58 Q92 -54 109 72 L78 136 L-23 224 L-35 180 L9 74Z',P[1],night,12)
   draw(c,'M22 -51 L61 -24 L85 65 L18 157 L49 83Z',P[2])
   for(let j=0;j<2;j++){
    c.save();c.translate(-37+j*36,178+j*19)
    draw(c,'M-28 -10 Q-83 38 -35 125 Q-32 40 28 -11Z',P[3],night,9)
    c.restore()
   }
   c.restore()
  }
 }
 c.restore()
 for(let k=0;k<28;k++){
  const f=fract(rand(k+94)+t*1.91),d=k%2?1:-1
  const X=x*.83+d*(96+rand(k+4)*531)*scale*(1+f),Y=y+(608-390*sin(f*PI)*rand(k+46)+134*f)*scale
  if(sea)needle(c,X,Y,X*1.75,Y*1.96,15,P[3])
  else chunk(c,P,X,Y,rand(k+6)**3*51*(1-f),k*5+f*11,true)
 }
}
function reptile(c,P,id,u,t,w,h){
 const sea=id!==8,snap=.508,k=clamp(u/snap),q=span(u,snap,1),R=hypot(w,h)
 const up=id===0,water=id===5
 const scroll=k*1.82-.96+q*.15
 const surge=sin(PI*span(k,.43,1))
 const scale=min(1.49,w*.00094)
 if(u<snap){
  const roll=-.25+.31*k+(water?.32*cos(k*5):0)
  const px=lerp(-w*.43,-scale*188,out(k,0,.63))-67*sin(PI*k)+119*surge+77*k
  const py=202*(1-out(k,0,.66))-82*sin(k*PI)-89+92*k
  const jaw=.04+.93*curve(k,.1,.54)-.75*curve(k,.72,1)
  const scaleNow=scale*(.66+out(k,.02,.82)*.22+surge*.18+k**5*.38)
  const bx=lerp(-64,w*.31,out(k,.01,.92))+59*sin(k*PI*3)+w*k**9*.21
  const by=56+135*sin(k*5.1+1.13)+37*surge
  sky(c,P,id,t,w,h,scroll)
  skyline(c,P,id,t,w,h,scroll)
  flyby(c,P,t,w,h,.93,0,id)
  c.save();c.rotate(roll)
  light(c,px+89,py-196,645,P[2],.89)
  c.save();c.translate(px,py);c.scale(scaleNow,scaleNow)
  c.rotate(-.14+sin(k*7)*.14-.25*surge)
  drake(c,P,t,jaw,sea)
  c.restore()
  const r=37+22*cos(k*5)+54*k**2
  charge(c,P,bx,by,r,t,-.22+sin(k*5.6)*.34)
  fireball(c,bx,by,r,t,P,up?-1:1)
  gust(c,P,t,w,h,.9)
  c.restore()
  flyby(c,P,t,w,h,1.15,1,id)
  layer(c,.4*curve(k,.54,.98),()=>rush(c,bx,by,w,h,t,.63,P[3]))
 }else{
  const lift=curve(q,0,.58),swoop=out(q,.3,1)
  const yaw=.18*sin(q*5.4)
  const X=(1-swoop)*w*.12*sin(PI*(q+.41)*1.76),Y=-151+99*swoop+36*sin(PI*q)
  const fall=curve(q,.76,1)
  sky(c,P,id,t,w,h,lerp(.41,-.78,q))
  flyby(c,P,t,w,h,.96,0,id)
  for(let j=0;j<4;j++){
   const a=fract(t*.96+j*.25)
   layer(c,(1-a)*a*2.13,()=>burst(c,X,Y,(a*a*1.5+.12)*R,.94,a+t,P[j%2?2:1],a,j*93))
  }
  const SCALE=(.47+.89*lift+1.18*q**4)*(1+max(0,(w-1000)/3900))
  stomp(c,P,t,w,h,X,Y,SCALE,sea)
  c.save();c.translate(X,Y+sin(t*21)*18*(1-swoop));c.rotate(yaw)
  c.scale(SCALE,SCALE)
  jaws(c,P,t,.23+.76*curve(q,.15,.51)-.18*fall,sea)
  c.restore()
  const x=X*.71+sin(q*tau*1.46)*86*(1-fall),y=Y*.7+77+45*sin(q*8)+120*fall
  rush(c,x,y,w,h,t,.47+.4*q,P[3])
  flyby(c,P,t,w,h,1.07,1,id)
  const rad=24+37*swoop+51*q**3+R*1.36*pow(q,19)
  light(c,x,y,rad*4.9,P[2],.91)
  if(q>.2){
   const b=span(q,.2,.94)
   burst(c,x,y,97+b*b*R,.88,-q*2,P[3],q)
  }
  fireball(c,x,y,rad,t,P,water?-1:1)
  glint(c,x+rad*.64,y-rad*.65,rad*(2.35+sin(21*q)),.1,P[4],.87)
 }
}
export function chase(c,id,u,t,w,h){
 const P=inks[id]
 c.save();c.lineCap='round';c.lineJoin='round'
 reptile(c,P,id,u,t,w,h)
 const v=c.createRadialGradient(0,0,209,0,0,hypot(w,h)*.567)
 v.addColorStop(0,'#01032200');v.addColorStop(.72,'#09011b18');v.addColorStop(1,'#080012aa')
 c.fillStyle=v;c.fillRect(-w*.5,-h*.5,w,h)
 c.restore()
}
