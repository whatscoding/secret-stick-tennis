// An articulated side view. Local space starts at the jaw hinge. The neck
// follows a spline, the frill trails the turn, jaw rotation drives the tongue,
// teeth and stretched membranes. All strokes are drawn at the display scale.
import {sin,cos,abs,min,max,pow,PI,rand,fract,tau,night,milk,draw,
 oval,light,glint,polygon,paint,gradient,ribbon,needle} from './ink.js'
import {clamp,lerp} from '../physics.js'

function tooth(c,x,y,len,r,a,P,hot){
 c.save();c.translate(x,y);c.rotate(a);c.scale(r,len)
 draw(c,'M-1 0 Q-.94 .41 -.97 .99 Q.59 .68 1 .03 Q.14 -.09 -1 0Z',night)
 draw(c,'M-.78 0 Q-.70 .52 -.82 .91 Q.45 .61 .81 .01Z',hot?milk:P[3])
 draw(c,'M-.78 0 L-.78 .69 L-.48 .26 L.41 .08 L.86 .014Z',P[2])
 draw(c,'M-.06 .34 L.66 .061 L.48 .24 L-.51 .72Z',P[4])
 c.restore()
}
function fangLine(c,P,lower,sea){
 const n=sea?18:14
 for(let k=0;k<n;k++){
  const q=(k+.5)/n,x=65+q*(lower?394:409)
  const long=sea&&(k===n-4||k===n-2)
  const L=(long?128:25+24*q+(k%4===2?19:0))*(lower?-.88:1)
  const y=lower?19-17*q+14*sin(q*PI):1-44*q+14*sin(q*PI*2)
  tooth(c,x,y,L,sea?13.1:16+3*rand(k),lower?.182:.115,P,k%4!==1)
 }
}
function scales(c,P,x,y,scale,angle,count,seed=5){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
 for(let j=0;j<count;j++){
  const n=seed+j*44,X=rand(n)*90,Y=rand(n+1)*64,R=2+rand(n+2)**2*12
  polygon(c,[X-R,Y-R*.55,X+R*.55,Y-R*.23,X+R*.95,Y+R*.39,X-R*.22,Y+R*.1,X-R*.62,Y+R*.4],j%4===0?P[1]:night)
  if(!(j%3))needle(c,X-R,Y-R*.6,X+R*.52,Y-R*.36,.99,P[2])
 }
 c.restore()
}
// Flame whiskers are redrawn at each phase, including their occlusions.
function mane(c,P,sea,t,opacity){
 for(let k=0;k<16;k++){
  const a=1.72+.117*k,x=-37+cos(a)*119,y=-126-sin(a)*144
  const n=t*8+k*.69,l=(253+rand(k+102)*204)*(sea?1:.49)
  const Y=y-94*sin(a)-45+56*sin(n),X=x-l+39*cos(n)
  const h=31+25*rand(1+k),m=x-l*.57,v=(Y+y)*.5+74*cos(n*.73)
  c.beginPath();c.moveTo(x,y+h)
  c.bezierCurveTo(m,v+h,X+63,Y+h*.67,X,Y)
  c.quadraticCurveTo(X+71,Y+1,m-10,v+h*.17)
  c.quadraticCurveTo(m,v-8,m-l*.09,v-h*.35)
  c.bezierCurveTo(x-.19*l,v-2,x-94,y-h*1.47,x+18,y-h)
  c.closePath();paint(c,k%3?P[1]:P[2],night,4)
  ribbon(c,x,y-h*.5,X+8,Y,m-8,v,l*.087,P[k%4?3:2])
  ribbon(c,x+2,y-h*.72,X,Y,m+12,v-h*.21,l*.027,P[4])
 }
 if(!opacity)return
 for(let k=0;k<3;k++){
  c.save();c.translate(k*55-79,-180-k*19);c.rotate(k*.18+.07*sin(t*4))
  draw(c,'M55 19 Q20 -32 -98 -68 L-161 -97 L-111 -87 Q-199 -139 -272 -158 Q-326 -171 -355 -222 Q-275 -170 -194 -164 L-252 -185 Q-124 -161 -88 -125 L-130 -189 Q-27 -147 82 -22Z',P[1],night,7)
  draw(c,'M61 -6 Q-42 -137 -113 -172 L-29 -96 Q-179 -158 -270 -173 L-148 -132 Q-70 -107 -48 -65 L-109 -91Z',P[2])
  ribbon(c,59,-21,-315,-187,-147,-158,33,P[3])
  ribbon(c,76,-27,-157,-151,-28,-131,16,P[4])
  c.restore()
 }
}
function maw(c,P,gap,t,sea){
 const x=430*cos(gap),y=430*sin(gap)
 // Roof, throat and the cheek between the two rotating jaws.
 c.beginPath();c.moveTo(-83,-125);c.lineTo(438,-58)
 c.bezierCurveTo(170,-28,76,-14,65,16)
 c.quadraticCurveTo(144,56,x,y)
 c.lineTo(-41,108);c.closePath()
 paint(c,'#0b0315')
 c.beginPath();c.moveTo(-52,-44);c.lineTo(221,-31)
 c.quadraticCurveTo(77,3,x*.44,y*.43)
 c.lineTo(-17,71);c.closePath()
 paint(c,P[1],night,5)
 for(let k=0;k<9;k++){
  const a=rand(k+17),u=.245+.24*a
  ribbon(c,139+a*76,-19,x*u,y*u,113+52*a,8,17,k%2?P[2]:night)
 }
 // Far teeth are in shadow.
 for(let k=0;k<10;k++)tooth(c,132+k*29,-24-k*3,24+rand(k)*19,16,.41,P,false)
 light(c,138,16,179,P[2],.84)
 light(c,136,19,71,P[3],.73)
 // Tongue curled free of the jaw.
 const X=x*.79+40*sin(t*13),Y=y*.70-24-69*sin(t*6.2)*sin(gap)
 const px=184*cos(gap*.57),py=184*sin(gap*.57)
 c.beginPath();c.moveTo(2,32)
 c.quadraticCurveTo(51,-2,px,py)
 c.bezierCurveTo(X-34,Y+28,X-24,Y-14,X+22,Y)
 c.bezierCurveTo(X-13,Y+19,x*.63,y*.86,x*.44,y*.69)
 c.lineTo(33,69);c.closePath()
 paint(c,gradient(c,0,0,0,y,[P[1],P[2],P[1]]),night,5)
 ribbon(c,61,20,X+20,Y,px+17,py+16,25,P[3])
 ribbon(c,179,py*.71,X+6,Y-2,px+70,py+19,8,P[4])
 c.save();c.rotate(gap)
 draw(c,'M-116 3 L-34 -27 Q71 19 197 22 L355 4 Q417 -19 458 -17 L472 6 Q495 29 458 68 Q440 86 384 103 L372 97 L339 112 L269 107 L250 114 Q93 133 22 160 L-66 162 L-104 99 Q-138 37 -116 3Z',night,night,10)
 draw(c,'M-71 133 Q153 93 334 94 Q415 75 482 19 L455 62 L385 96 L360 91 L339 105 L242 98 Q85 142 -25 155 L-61 148Z',P[2])
 draw(c,'M71 131 L298 94 L364 96 L434 66 L373 103 L352 99 L324 107 L266 103Z',P[3])
 draw(c,'M460 19 L314 48 L265 65 L269 48 L152 55 L111 26 L4 43 L93 16 L294 18 L419 -7Z',P[1])
 scales(c,P,194,48,.86,-.078,13,22)
 fangLine(c,P,true,sea)
 draw(c,'M24 18 Q155 45 293 29 L438 0 L463 8 Q367 33 262 39 L277 42 L235 42 L243 47 L110 41Z',P[2],night,3)
 ribbon(c,66,27,455,4,273,57,13,P[4])
 c.restore()
 // Sparks and fine saliva strings in the gape.
 for(let n=0;n<6;n++){
  let d=131+rand(17*n+1)*278
  const X=d*cos(gap),Y=d*sin(gap),Y0=-d*.051
  if((gap>.74&&n%2===0)||Y-Y0<58)continue
  c.beginPath();c.moveTo(d,Y0-16)
  c.quadraticCurveTo(X-36+14*cos(t*14+n),Y*.57,X,Y)
  paint(c,null,P[4]+'c5',n%3?1.35:2.83)
  oval(c,X*.62+d*.38-16,Y*.56,2.9,7,P[4],gap*.34)
 }
}

function muzzle(c,P,sea,t,brow){
 const shade=gradient(c,0,-251,0,37,[P[2],P[1],night,night,P[1]])
 const profile='M-152 -154 L-158 -215 L-118 -207 L-94 -246 L-28 -242 L-8 -273 L58 -258 L83 -268 L123 -244 L155 -232 Q207 -182 274 -183 L307 -188 L354 -174 Q391 -166 428 -176 L451 -170 L481 -142 L493 -103 L492 -72 L476 -34 L420 -30 L394 -21 L325 -22 L271 -21 Q211 21 97 22 L62 45 L12 101 L-52 124 L-144 91 L-204 115 Q-137 20 -152 -154Z'
 const outer=sea?profile:'M-147 -95 Q-217 -202 -127 -260 L-102 -294 L-26 -291 L-21 -313 Q19 -329 55 -298 L109 -302 L175 -251 Q221 -209 268 -221 L291 -239 L347 -227 L378 -231 Q478 -222 498 -179 Q518 -116 492 -72 L476 -34 L420 -30 L394 -21 L325 -22 L271 -21 Q211 21 97 22 L62 45 L12 101 L-52 124 L-144 91 L-180 62Z'
 draw(c,outer,shade,night,10)
 draw(c,'M-141 -210 L-111 -200 L-86 -232 L-35 -235 L-44 -202 L-112 -173Z M-23 -215 L-4 -267 L59 -250 L44 -237 L-2 -244Z M82 -258 L141 -231 L215 -186 L278 -174 L308 -181 L357 -166 Q383 -155 423 -169 L450 -164 L477 -136 L487 -92 L467 -84 L439 -121 L433 -102 L396 -129 L349 -133 L364 -124 L314 -126 L293 -112 L300 -129 L240 -132 L198 -160 L107 -202Z',P[2])
 draw(c,'M-154 -222 L-117 -210 L-94 -250 L-33 -247 L-8 -277 L54 -263 L76 -274 L113 -251 L138 -243 L202 -199 L231 -187 L188 -194 L134 -228 L101 -239 L77 -251 L65 -255 L44 -244 L-4 -261 L-23 -236 L-85 -237 L-113 -199Z M218 -183 L307 -193 L378 -173 L428 -182 L456 -172 L482 -143 L492 -99 L469 -139 L441 -151 L428 -149 L392 -160 L358 -155 L302 -176Z',P[3])
 draw(c,'M81 -271 L145 -238 L162 -227 L104 -250 L79 -263 L38 -257Z M267 -186 L310 -193 L364 -169 L300 -181Z M403 -175 L434 -181 L464 -164 L482 -139 L451 -160Z',P[4])
 if(!sea){
  // The fossil has a tall, blunt nasal bridge and heavy double boss.
  draw(c,'M-162 -219 L-124 -263 L-104 -294 L-34 -289 L-15 -313 L21 -316 L53 -299 L109 -302 L174 -248 L260 -217 L296 -239 L377 -228 L424 -225 L493 -183 L501 -133 L453 -167 L410 -158 L333 -165 L287 -170 L229 -169 L141 -206 L96 -192 L32 -235 L-70 -242 L-94 -217Z',P[1],night,4)
  draw(c,'M-130 -252 L-106 -292 L-44 -292 L-68 -276 L-103 -275 L-106 -258 L-48 -274 L4 -273 L-3 -262 L91 -281 L138 -265 L195 -225 L355 -184 L265 -194 L293 -175 L202 -194 L161 -227 L85 -224 L18 -246 L-71 -245 L-122 -223Z M252 -209 L291 -238 L347 -224 L377 -230 L427 -224 L469 -202 L489 -174 L469 -186 L448 -179 L379 -209 L344 -199 L316 -210Z',P[2])
  draw(c,'M-128 -265 L-100 -299 L-37 -293 L-20 -317 L21 -326 L57 -304 L110 -306 L154 -264 L90 -285 L39 -272 L76 -291 L49 -290 L5 -308 L-16 -292 L-4 -291 L-22 -281 L-88 -289Z M263 -214 L287 -241 L339 -232 L307 -228 L375 -236 L439 -222 L498 -188 L509 -134 L472 -190 L421 -205 L398 -215 L305 -218Z',P[3])
  ribbon(c,-23,-311,57,-299,23,-323,12,P[4])
  ribbon(c,264,-218,481,-202,366,-247,13,P[4])
  scales(c,P,314,-205,.66,.22,20,28)
  scales(c,P,-127,-191,.76,.08,11,93)
  draw(c,'M245 -172 Q278 -146 314 -145 L341 -105 L295 -138 L270 -129 L247 -148 L217 -144Z M423 -162 L448 -174 L484 -151 L497 -117 L461 -121 L429 -145Z',night)
  ribbon(c,415,-151,499,-115,451,-212,18,P[2])
 }
 // Skull fenestra, cheek and near nostril.
 draw(c,'M225 -132 Q259 -117 331 -116 L360 -90 L332 -70 L231 -69 L179 -40 L192 -120Z M-123 -142 Q-64 -185 -18 -186 L3 -119 L-86 -39Z M376 -99 L423 -130 L458 -92 L429 -88 L399 -77Z',night)
 draw(c,'M-117 -148 L-22 -196 L-88 -154 L-62 -153 L-96 -112Z M165 -72 L201 -144 L259 -123 L222 -124 L196 -103 L207 -97Z M333 -94 L350 -82 L299 -63 L208 -40 L236 -60 L281 -65Z M413 -124 L421 -130 L450 -99 L427 -107 L403 -91 L381 -96Z',P[1])
 draw(c,'M354 -92 L399 -132 L446 -129 L414 -118 L388 -99Z M-52 83 L13 -70 L-4 -96 L22 -125 L8 -77 L91 -61 L17 -57 L-24 44Z',P[2])
 ribbon(c,397,-89,454,-107,423,-80,10,P[3])
 // Glowing stress fractures on the plates.
 const cracks=['M-146 -16 L-97 -38 L-57 -18 L1 -76 L-36 -14 L-17 12 L-57 -1 L-96 -22Z',
 'M199 -168 L276 -139 L269 -126 L302 -120 L250 -122 L261 -136Z M261 -136 L236 -113 L246 -131Z',
 'M367 -157 L340 -132 L357 -105 L352 -136 L386 -149Z',
 'M62 -37 L131 -57 L119 -36 L162 -48 L108 -28 L113 -41Z']
 for(let i=0;i<cracks.length;i++)draw(c,cracks[i],P[2])
 scales(c,P,226,-97,.69,-.16,27)
 scales(c,P,355,-73,.73,-.18,18)
 scales(c,P,35,-38,.57,.16,13)
 scales(c,P,-155,-113,.91,-.13,42)
 fangLine(c,P,false,sea)
 draw(c,'M44 -21 L169 -4 L240 -37 L343 -50 L386 -42 L468 -64 L483 -39 L407 -28 L389 -21 L331 -28 L235 -11 L162 11 L71 8Z',P[1],night,3)
 draw(c,'M53 2 L149 0 L229 -26 L210 -15 L282 -38 L312 -33 L360 -44 L372 -38 L447 -53 L482 -67 L466 -39 L453 -45 L402 -31 L371 -32 L331 -26 L271 -26 L214 -9 L140 14 L70 8Z',P[2])
 for(let i=0;i<15;i++){
  const q=i/15,x=65+398*q,y=-4-44*q+14*sin(q*PI*2)
  needle(c,x-3,y,x+24,y-9,2.9,P[i%3?3:4])
  needle(c,x-5,y+2,x-4,y-15,3.1,night)
 }
 if(sea){
  // Horn over the nose, flowing moustache and paired whiskers.
  draw(c,'M365 -150 Q449 -186 336 -275 Q402 -244 446 -192 L478 -130 L426 -154Z',P[2],night,5)
  ribbon(c,459,-148,333,-277,426,-243,26,P[4])
  for(let k=0;k<2;k++){
   const offset=sin(t*8+k)*96
   c.beginPath();c.moveTo(448,-76)
   c.bezierCurveTo(584,-115-k*63,562,135+offset,324,103+offset)
   c.bezierCurveTo(105,102+offset*.71,18,-2,-300,259*offset/80)
   paint(c,null,P[2],12-k*5)
   paint(c,null,P[4],4-k)
  }
 }
 // A hinged brow and lid form the match cut to the earlier eye.
 c.save();c.translate(79,-135)
 draw(c,'M-100 -43 L-33 -67 L20 -38 L80 -15 L44 25 L-11 40 L-82 -13 L-32 4Z',night)
 c.save();c.scale(1,.65+brow*.53)
 draw(c,'M-54 -11 Q-14 2 57 -4 Q20 51 -54 -11Z',P[2])
 draw(c,'M-48 -7 Q-3 2 45 -1 Q16 33 -24 7Z',P[3])
 oval(c,21,5,15,9,P[4],-.25)
 oval(c,25,4,3,10,night,.14)
 oval(c,29,2,3,3,milk)
 c.restore()
 draw(c,'M-112 -81 L-17 -60 L-31 -85 L12 -69 L45 -87 L84 -17 L121 -23 L72 -1 L-7 -19 L-87 -38 L-52 -44Z',P[1],night,5)
 draw(c,'M-133 -103 L-18 -63 L-39 -98 L13 -72 L43 -99 L63 -59 L44 -69 L16 -52 L-9 -56 L2 -45 L-59 -60Z M83 -29 L139 -44 L80 -14 L44 -20Z',P[2])
 draw(c,'M-126 -100 L-46 -80 L-13 -64 L-64 -81Z M-39 -98 L13 -72 L43 -99 L57 -74 L43 -85 L14 -63Z M-50 17 L-3 39 L61 17 L6 50Z',P[3])
 ribbon(c,-78,-51,75,-7,56,-12,13,P[4])
 glint(c,24,4,111+48*brow,-.16,P[3],.95)
 c.restore()
}
function spine(c,P,t,sea){
 for(let k=0;k<11;k++){
  const q=k/10,x=-85-458*q,y=-205+309*q*q+66*q+44*sin(t*7+q*4)*q
  c.save();c.translate(x,y);c.rotate(q*-.9)
  const h=(k%2?66:37)*(sea?1.94:1)
  polygon(c,[34,31,11,-15,-77,-h,-50,-h*.41,-59,0,-29,45],P[1],night,6)
  polygon(c,[10,-20,-73,-h,-28,-h*.42,-17,-h*.38,13,4],P[3])
  c.restore()
 }
 const Y=249+66*sin(t*6)
 c.beginPath();c.moveTo(-86,-218)
 c.bezierCurveTo(-403,-195,-546,Y-141,-671,Y+149)
 c.lineTo(-1650,Y+1730);c.lineTo(181,Y+1678);c.bezierCurveTo(-122,811,-193,195,25,77)
 c.lineTo(-75,-176);c.closePath()
 paint(c,gradient(c,-388,60,-131,205,[P[1],night,night,P[2]]),night,9)
 for(let i=0;i<17;i++){
  const q=i/17,y=-172+345*q*q
  const X=-101-q*444
  c.save();c.translate(X,y+31*sin(7*t+q*4)*q)
  c.rotate(-q*.78);c.scale(1.16-q*.53,.91)
  draw(c,'M0 -39 L-51 -12 L-16 0 L-81 47 L-46 59 L-136 176 L-75 140 L-46 148 L9 84 L28 13Z',night)
  draw(c,'M0 -38 L-43 -10 L-14 -14 L-77 43 L-8 17 L-36 68 L4 32Z',P[i%3?1:2])
  draw(c,'M0 -41 L-51 -12 L-13 -20 L-21 -9 L3 -24Z',P[3])
  ribbon(c,-87,124,16,7,-23,58,8,P[2])
  c.restore()
 }
}
export function drake(c,P,t,jaw,sea=false){
 c.save();c.lineJoin='round'
 const gap=.16+jaw*(sea?.82:1.055)
 spine(c,P,t,sea)
 if(sea)mane(c,P,sea,t,sea)
 maw(c,P,gap,t,sea)
 muzzle(c,P,sea,t,jaw)
 c.restore()
}
