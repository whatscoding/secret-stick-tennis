// A second camera for the reptiles. Both crania have a centre line, a
// hinged mandible, a contracting iris and independently moving frills.
// Move in camera Z by projecting the muzzle faster than the eye sockets.
import {abs,cos,draw,fract,glint,gradient,hypot,layer,light,line,max,milk,min,needle,night,oval,paint,PI,polygon,rand,ribbon,sin,sqrt,tau} from './ink.js'
function ivories(c,P,d,open,snake){
 for(let j=9;j>=0;j--){
  const pos=(j+.5)/10,a=pos*1.36
  const X=164*sin(a),Y=d*(23-84*(1-cos(a)))
  const long=snake&&j===5
  const H=(long?142:j===6?90:36+rand(j*38+d)*33)*(d>0?1:.72)*(.53+open*.47)
  c.save();c.translate(X,Y)
  c.scale((.84+.22*cos(a))*(long?1.5:1),d*H*.0125)
  c.rotate(.48*pos*pos)
  draw(c,'M -19 -5 Q -12 53 -1 89 Q 13 69 18 0 Q 4 -11 -19 -5Z',night)
  draw(c,'M-15 -2 Q-9 47 -1 76 Q 7 58 14 0 Z',P[3])
  draw(c,'M-10 -1 Q-6 46 -1 71 L-1 35 L5 48 L8 0Z',milk)
  c.restore()
 }
}
function fan(c,P,t,a,snake){
 c.save();c.translate(118,-166)
 const n=snake?11:5
 for(let j=0;j<n;j++){
  const th=j*.163+(snake?-.66:-.23)+.062*sin(t*5+j*.55)+.11*a
  c.save()
  c.rotate(th);c.scale((.35+rand(j+19)*.21+a*.11)*(snake?1.31:.64),1)
  draw(c,'M0 -24 Q194 -178 417 -36 L359 -27 L509 45 Q383 12 250 38 Q97 86 -14 63 Z',P[0],night,9)
  draw(c,'M25 -10 Q181 -153 431 -27 Q 297 -61 211 -23 L272 -15 Q96 2 43 78Z',P[2])
  draw(c,'M57 -32 Q173 -139 409 -37 Q251 -85 204 -53 L172 -51 L72 -9Z',P[3])
  needle(c,92,50,380,8,18,P[1])
  c.restore()
 }
 c.restore()
}
function temple(c,P,u,t,serpent){
 draw(c,'M-3 -308 Q73 -363 179 -306 L212 -300 L193 -268 Q308 -240 246 -126 L225 -61 Q277 58 197 123 L157 129 L139 -7 L-1 -70Z',P[0],night,12)
 draw(c,'M-3 -314 Q82 -350 159 -316 L209 -300 L152 -272 L195 -261 L132 -242 L76 -262 L58 -206 L-3 -202Z',P[1])
 draw(c,'M4 -303 L38 -337 L76 -321 L45 -301 L37 -274 L61 -228 L24 -227Z',P[2])
 draw(c,'M136 -302 Q260 -303 246 -187 L208 -130 L206 -73 L229 -25 L189 -38 L122 -149 L155 -176 L98 -217Z',P[2])
 draw(c,'M169 -279 Q282 -273 225 -154 L230 -227 L213 -199 L197 -247 L162 -247Z',P[3])
 draw(c,'M174 -125 L224 -99 L197 -91 L220 -33 L195 -60 L225 26 L205 55 L129 -20Z',P[1])
 c.save();c.translate(146,-190+u*9)
 draw(c,'M-98 26 Q-13 -102 79 -57 Q83 19 30 57 L-60 67Z',night)
 c.rotate(-.46-.14*u)
 const y=12+u*13
 c.beginPath();c.moveTo(-62,0);c.quadraticCurveTo(-12,-y*1.28,54,-y*.92)
 c.quadraticCurveTo(19,y*2.07,-62,0)
 paint(c,P[3],P[2],6)
 c.save();c.clip()
 oval(c,-6,-2,19-u*10,32,P[0])
 oval(c,-7,3,4,19,night)
 oval(c,-16,-8,8,4,milk,-.35)
 c.restore()
 light(c,7,0,54,P[3],.57)
 glint(c,29,-9,28+u*26,.39,P[3],.9)
 c.restore()
 const dy=sin(t*10)*3-u*17
 c.save();c.translate(0,dy)
 draw(c,'M40 -171 L64 -245 L112 -280 L109 -259 L249 -333 L223 -277 L195 -254 L202 -238 L145 -207 L83 -161 L59 -141Z',P[1],night,6)
 draw(c,'M52 -215 L112 -276 L105 -242 L246 -328 L189 -249 L206 -257 L78 -163 L124 -220Z',P[2])
 draw(c,'M63 -220 L112 -279 L91 -237 L185 -292 L248 -333 L218 -300 L198 -282 L206 -301 L106 -216Z',P[3])
 if(serpent){
  draw(c,'M134 -265 Q264 -429 199 -511 Q276 -463 260 -382 L325 -424 L246 -323 L193 -264Z',P[2],night,8)
  draw(c,'M142 -267 Q267 -429 199 -511 Q274 -406 220 -354 L234 -355Z',P[4])
 }
 c.restore()
}
function bridge(c,P,t,serpent){
 draw(c,'M-1 -221 L38 -247 L58 -215 L52 -197 L92 -159 L107 -142 Q190 -126 180 -33 L159 -1 Q88 36 -2 34Z',P[1],night,6)
 draw(c,'M-2 -219 L41 -248 L24 -211 L52 -201 L47 -186 L100 -141 L48 -155 L30 -130 L4 -135Z',P[2])
 draw(c,'M0 -143 Q52 -178 126 -145 L160 -116 L162 -139 L192 -86 L177 -23 L104 -15 L93 -37 L29 -8 L-1 -13Z',P[2])
 draw(c,'M1 -130 Q53 -171 131 -141 L160 -115 L140 -116 L157 -95 Q110 -130 74 -106 L59 -91 L7 -106Z',P[3])
 draw(c,'M2 -49 L65 -32 L48 -54 L95 -40 L80 -77 Q149 -53 177 -87 L178 -31 L163 -8 L117 5 L98 -9 L44 12 L-1 10Z',P[0])
 draw(c,'M81 -86 Q80 -129 131 -101 Q140 -75 117 -62 L94 -67Z',night,P[1],4)
 draw(c,'M109 -113 L140 -103 L136 -77 L130 -96Z',P[4])
 for(let j=0;j<8;j++){
  const y=sin(j)*13
  ribbon(c,j*10+4,-63+y,j*10+17,-63+y,9+j*10,-52+y,5,P[1])
 }
 if(serpent){
  const curve=sin(t*7+.68)
  c.beginPath();c.moveTo(123,-43);c.bezierCurveTo(220,-97,333,31+100*curve,368,-45+85*curve)
  c.bezierCurveTo(422,-185+62*curve,504,-161,670,-424);paint(c,null,P[2],10);paint(c,null,P[4],4)
 }
}
export function jaws(c,P,t,grow,snake=false){
 c.save();c.lineJoin='round'
 const pitch=sin(t*4.51)*.085,h=80+grow*238
 c.rotate(pitch)
 const halves=f=>{for(const side of [1,-1]){c.save();c.scale(side,1);f();c.restore()}}
 // Foreshortened shoulders hide behind the cheek bones during the lunge.
 halves(()=>{
  draw(c,'M0 402 Q243 384 248 271 L235 291 L308 200 L283 237 Q315 44 186 -107 L118 -98 L-3 31Z',P[0],night,10)
  draw(c,'M248 112 L270 170 L238 247 L232 216 L84 359 L0 391 L-3 326Z',P[2])
  fan(c,P,t,grow,snake)
  temple(c,P,grow,t,snake)
 })
 c.save();c.scale(1,h/291)
 draw(c,'M-196 -30 Q-192 300 -40 306 L39 306 Q200 302 190 -39 Q-2 -99 -196 -30Z',P[1],night,14)
 draw(c,'M-170 -41 Q-192 265 0 291 Q182 246 171 -48Z',night,P[2],9)
 draw(c,'M-152 -25 Q-127 96 -129 103 L-145 90 L-130 213 L-174 108Z',P[2])
 for(let i=0;i<7;i++)ribbon(c,-99+i*3,63-i*11,105-i*3,48-i*11,0,18-i*9,25,P[0])
 c.save();c.rotate(.024*sin(t*12))
 draw(c,'M-136 260 Q-99 119 -54 141 Q30 185 57 147 Q107 129 126 245 L70 293 L-64 292Z',P[2],P[0],8)
 draw(c,'M-24 250 L-57 146 Q-1 175 49 149 L-8 188Z',P[1])
 ribbon(c,43,156,110,204,92,153,16,P[3])
 c.restore()
 c.restore()
 halves(()=>{
  c.save();c.translate(0,h)
  c.scale(1-grow*.081,.93-grow*.18)
  draw(c,'M-3 -4 Q130 -22 173 -76 L172 -32 Q150 90 22 95 L-3 85Z',P[1],night,7)
  draw(c,'M-3 13 Q118 6 174 -59 L118 11 L116 52 L97 42 L81 77 L32 60 L-3 79Z',P[2])
  draw(c,'M-3 86 L17 55 L54 56 L126 19 L89 72 L37 90Z',P[3])
  ivories(c,P,-1,grow,false)
  c.restore()
  ivories(c,P,1,grow,snake)
 })
 c.save();c.scale(1+.18*grow,1+.06*grow)
 halves(()=>bridge(c,P,t,snake))
 draw(c,'M-45 -113 L-27 -214 L0 -255 L35 -188 L52 -149 L0 -156Z',P[2])
 draw(c,'M-52 -112 L68 -125 L24 -144 L4 -139Z',P[3])
 draw(c,'M-9 -87 L0 -113 L16 -93 L4 -66Z',P[1])
 draw(c,'M-63 -42 L18 -32 L30 -44 L53 -22 L-25 6Z',P[0])
 ribbon(c,-84,-6,62,-5,0,34,16,P[2])
 c.restore()
 c.restore()
}
