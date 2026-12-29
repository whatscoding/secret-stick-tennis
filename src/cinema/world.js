// The point opens a temporary stage. The scenery is generated in layers
// from the same clock as the ball so replays and network views can seek.
import {abs,atan2,cos,draw,fract,glint,gradient,hypot,layer,light,line,max,milk,min,needle,night,oval,paint,PI,polygon,pow,rand,ribbon,sin,sqrt,tau} from './ink.js'
import {clamp,lerp} from '../physics.js'
const horizons=[-.26,-.23,-.18,.11,-.17,-.42,-.25,-.3,-.28,-.27,-.24,-.14]
export function sky(c,P,id,t,w,h,scroll){
 const R=hypot(w,h)*.78,x=-scroll*120,y=1000*horizons[id]+cos(t*3)*31
 c.fillStyle=gradient(c,0,-h*.62,0,h*.54,[night,P[0],[.419,P[1]],[.56,P[2]],P[0],night])
 c.fillRect(-R,-R,2*R,2*R)
 const fiery=id===8||id===0||id===10,nightSky=[3,7,11].includes(id)
 light(c,x,y+123,R*.85,P[2],.64)
 const sun=nightSky?419:fiery?253:178
 light(c,x,y,sun*1.81,P[3],.75)
 oval(c,x,y,sun,sun,gradient(c,x,y-sun,x,y+sun,nightSky?[night,P[0],P[1],P[2]]:[P[4],P[3],P[2]]),0,P[4],5)
 layer(c,.7,()=>{
  c.translate(x,y)
  for(let i=0;i<92;i++){
   const a=rand(i+10)*tau+sin(i)*t*.13,b=sun*(1.01+.87*rand(i*18+5)),d=rand(i+90)
   needle(c,sun*cos(a),sun*sin(a),b*cos(a),b*sin(a),.6+2.6*d,P[3],0)
  }
  for(let i=0;i<6;i++){
   c.rotate(t*.09+22.21*i)
   c.beginPath();c.arc(0,0,sun+9+rand(i)*99,0,4*rand(i))
   paint(c,null,i===3?P[4]:P[3],i===3?2.6:1)
  }
 })
 // Dark cloud interiors, billowing lit lower edges and shearing wisps.
 for(let j=0;j<3;j++){
  const dir=j===1?1:-1
  const colors=[P[1],P[0],night]
  for(let k=0;k<13;k++){
   let i=13*j+k,X=R*(2.2*fract(k/13+.06*j+t*.019*(1+j)*dir)-1.1)-scroll*(j+1)*94
   const base=rand(i+210)*h*.48
   const Y=-base+12*j-50+26*sin(X*.002+t*2+2*j),b=53+82*rand(i+838)
   const fade=j?clamp((abs(X-x)/sun-.15)*1.45):1
   if(fade<.01)continue
   c.save();c.globalAlpha*=fade;c.translate(X,Y);c.scale(1,b*.0039)
   const drift=t*2+i
   c.beginPath();c.moveTo(-174,74)
   for(let u=0;u<5;u++){
    const d=rand(31*i+u),xo=72*u-158
    const v=-(40+up(t,u)*8+225*d)
    c.quadraticCurveTo(xo,v-93,xo+65,v)
   }
   c.lineTo(412,40);c.quadraticCurveTo(120,69,30,77+11*sin(drift));c.lineTo(-314,81)
   c.closePath();paint(c,colors[j]+'e5',j?P[1]+'cf':P[2],3.7)
   ribbon(c,-240,91,277,71,20,87+14*sin(drift),9,P[3]+'cc')
   needle(c,-153,35,172,51,6,P[1])
   c.restore()
  }
 }
 // Meteor shower in the distance. Ice and sea realms use crossing rain.
 for(let i=0;i<66;i++){
  const n=157*i,d=rand(n+24),phase=fract(rand(n)+t*(.11+rand(n+9)*.31))
  const X=R*(rand(n+54)*2-1)+scroll*41-phase*(fiery?488:-440)
  const Y=phase*h*1.17-h*.71
  const L=10+d**5*390,dx=L*(fiery?.61:-.79)
  if(nightSky){
   oval(c,X,Y,2*d,1.76*d,P[4])
   if(i%16===0)glint(c,X,Y,47,-.41,P[3])
   continue
  }
  needle(c,X,Y,X+dx,Y-L,.71+7*d**5,P[i%2?2:3],.024)
  if(d>.68){
   needle(c,X,Y,X+dx*.8,Y-L*.8,.44+2*d**5,P[4],.007)
   light(c,X,Y,42*d,P[3],.52)
   oval(c,X,Y,6*d**4,10*d**4,P[4],atan2(dx,L))
  }
 }
}
function up(t,u){return cos(u*7.1+t*6)}
// A jagged horizon, drawn with a different motion parallax for each ridge.
export function skyline(c,P,id,t,w,h,scroll){
 const R=hypot(w,h)*.77,snow=id===2,sand=id===9
 for(let j=0;j<3;j++){
  const width=283-58*j
  const step=(j+1)*98*scroll/width,idx=Math.floor(step)
  for(let i=idx-2;i<idx+2*R/width+3;i++){
   const X=(i-step)*width-R-width*.46
   const Y=123+85*j,H=87+rand(i+j*127+712)*(j===0?543:333)+120*abs(X/R)
   const b=width*1.11
   c.save();c.translate(X,Y)
   c.scale(b/250,H/338)
   const body=j===2?night:j===1?P[0]:P[1],l=snow?P[4]:sand?P[3]:P[2]
   polygon(c,[-282,250,-168,-30,-73,-137,-107,-145,-35,-197,0,-338,32,-238,104,-179,95,-150,156,-66,224,-37,387,296],body)
   polygon(c,[0,-338,30,-244,104,-179,72,-183,92,-117,184,-46,76,-91,97,-39,27,-109,67,-106,14,-158,58,-141,10,-241],l+'a1')
   polygon(c,[0,-338,-19,-243,-9,-210,-47,-166,-27,-212,-49,-191],l+'d1')
   needle(c,-9,-240,-141,-17,11,l+'ac')
   if(j===0)light(c,0,-330,66,P[3],.52)
   c.restore()
  }
 }
 c.fillStyle=gradient(c,0,180,0,530,[P[0]+'00',P[0],night]);c.fillRect(-R,180,2*R,R)
}
export function chunk(c,P,x,y,r,rot,hot=false){
 if(r<.25)return
 c.save();c.translate(x,y);c.rotate(rot);c.scale(r/54,r/54)
 polygon(c,[-53,-6,-27,-38,13,-58,54,-24,39,27,9,50,-39,34],hot?P[1]:night,P[0],2)
 polygon(c,[-51,-7,-27,-39,13,-55,50,-25,11,-23,-21,6],P[2])
 polygon(c,[-21,6,12,-23,39,-27,18,6,-13,31],P[1])
 polygon(c,[-49,-10,11,-55,52,-25,14,-42,-13,-31],P[3])
 if(hot)polygon(c,[-41,35,-18,7,-36,-24,-13,-8,-12,-18,27,-33,-3,-12,2,1,-11,-1],P[4])
 c.restore()
}
// Translate world rocks through the near plane. Long streaks mark the fast
// fragments while the larger chunks turn with individual angular velocity.
export function flyby(c,P,t,w,h,power,depth=0,id=8){
 const U=hypot(w,h)
 for(let i=depth;i<97;i+=2){
  const n=33*i,z=fract(t*(.48+rand(n)*.8)+rand(n+2))
  const R=(.085+rand(n+1)**2*.319)*U/(1.064-z),a=rand(n+3)*tau
  if(R>U)continue
  const x=R*cos(a),y=R*sin(a)
  const size=(1+rand(n+5)**5*(depth?22:15))*R*.0024*power
  if(size<.62)continue
  if(size<8||id===7||id===11||id===3)needle(c,x,y,x*1.34,y*1.34,size*.37,P[i%3?3:4])
  else{
   needle(c,x*.73,y*.73,x,y,size*.56,P[2]+'76',.87)
   if(id===4||id===6)petal(c,P,x,y,size,a+t*7)
   else chunk(c,P,x,y,size,a+t*4.96,i%3===0)
  }
 }
}
export function petal(c,P,x,y,r,ang){
 c.save();c.translate(x,y);c.rotate(ang);c.scale(r*.018,.012*r)
 draw(c,'M0 97 C-3 39 -144 -31 -9 -86 L0 -66 L21 -83 C137 -27 51 22 0 97Z',P[3],P[4],3.4)
 draw(c,'M0 95 Q-88 -43 0 -65 L-9 -86 C-144 -31 -3 39 0 95Z',P[2])
 c.restore()
}
