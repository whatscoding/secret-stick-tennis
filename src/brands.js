// Unit-square outlines. The same contours are used for grip prints and
// the ink mask on individual woven strings. No font or DOM dependency for masks.
const disc=(x,y,r,h=r)=>{
 const a=r*.552285,b=h*.552285
 return 'M'+(x+r)+' '+y+' C'+[x+r,y+b,x+a,y+h,x,y+h].join(' ')+' C'+[x-a,y+h,x-r,y+b,x-r,y].join(' ')+' C'+[x-r,y-b,x-a,y-h,x,y-h].join(' ')+' C'+[x+a,y-h,x+r,y-b,x+r,y].join(' ')+' Z'
}
const outlines={
 yonex:[disc(26,14.25,25.8,14.15),disc(26,58.35,25.8,14.15),
  'M26 34.4 C55 33.7 83 25.3 100 15.3 L100 54.3 Z',
  'M26 78.5 C55 77.8 83 69.4 100 59.4 L100 98.4 Z'],
 head:['M0 100 C3 49 25 0 55 0 C78.3 0 93 16.2 100 45.5 L90.3 48 C84 30.4 69.6 22.9 56.9 22.9 C35 22.9 18.2 43.2 10.1 94 Z',disc(57.7,42.6,8.3,7.8)],
 wilson:['M0 0 L28.7 0 L28.7 70 C28.7 78 30.3 81 35.3 81 C39.8 81 42.5 77.8 42.5 70 L42.5 17.6 L36.6 17.6 L36.6 0 L63.4 0 L63.4 70.1 C63.4 77.1 65.7 80.4 70.2 80.4 C79 80.4 82.4 55.8 76.6 17.6 L69.5 17.6 L69.5 0 L95.1 0 C107 54 95.8 100 67 100 C59.7 100 53 96.5 49.7 92 C45.1 97 36.9 100 29 100 C14 100 7.1 91.5 7.1 74.3 L7.1 17.6 L0 17.6 Z'],
 // Two strokes of the tricolour flag. The first is the upper navy T.
 tecnifibre:['M0 0 L100 0 L92.2 18.6 L49.6 18.6 L29.1 67.4 L21 48.8 L34.2 18.6 L8.3 18.6 Z',
  'M35.3 81.8 L56.2 31.1 L89.3 31.1 L80.7 50.1 L64.4 50.1 L42.5 100 Z'],
 babolat:['M60 0 L99 0 C100 0 100 1 99.5 3 L91 34 L35 34 C34 34 34 33 35 31 L51 5 C54 1 56 0 60 0 Z','M28 51 L86 51 L79 78 C75 95 72 100 62 100 L1 100 C0 100 0 99 0 98 L24 56 C25 54 26 51 28 51 Z'],
 // RunBird, with the cut-out below the wing.
 mizuno:['M0 40 C22 50 37 84 43 100 L56 100 C50 48 78 38 100 0 L94 22 C75 50 46 61 35 10 C30 39 34 52 23 50 C13 49 6 45 0 40 Z M38 51 L54 46 L48 71 Z'],
 nike:['M16.2 0 C7.8 39.5 12 69.3 28.2 56.9 L100 5.3 L26.6 89.6 C1 117 -10 84.1 16.2 0 Z'],
 adidas:['M0 74 L16 60 L32 100 L11 100 Z','M23 46 L39 31 L67 100 L45 100 Z','M46 15 L62 0 L100 100 L78 100 Z'],
 // Interlocking, chamfered SC on the dark Court 6 windscreen.
 broncos:['M41 0 L78 0 L84 4 L84 0 L100 0 L100 22 L83 22 L83 14 L76 11 L46 11 L46 20 L73 20 L73 40 L57 40 L57 31 L46 31 L46 49 L61 49 L73 59 L73 68 L83 68 L83 58 L100 58 L100 69 L88 79 L73 79 L73 89 L60 100 L21 100 L17 97 L17 100 L0 100 L0 81 L16 81 L16 86 L23 89 L55 89 L55 79 L40 79 L27 69 L27 59 L12 59 L0 49 L0 31 L12 20 L27 20 L27 11 Z M19 31 L19 49 L27 49 L27 31 Z M46 59 L46 68 L55 68 L55 59 Z']
}
const ids={vcore:'yonex',percept:'yonex',speed:'head',legend:'head',gravity:'head',tf40:'tecnifibre',aero:'babolat',blade:'wilson',prostaff:'wilson',mizuno:'mizuno'}
export const maker=g=>ids[g.mould]
// Images of each model supply the stencil extents. x and y are measured
// relative to the inside of the frame (breadth and half length).
const patterns={
 yonex:[-.52,.655,.432,-.712,0xbe0f2e],
 head:[-.727,.898,.55,-.271,0x11151d],
 wilson:[-.662,.431,.654,-.378,0xc3132b],
 tecnifibre:[-.694,.312,.709,-.443,0x121722],
 babolat:[-.322,-.321,.87,-.775,0x11161c],
 mizuno:[-.66,.47,.66,-.49,0x10151e],
}
const cache=new Map()
function paths(key){
 if(!cache.has(key))cache.set(key,outlines[key].map(path=>new Path2D(path)))
 return cache.get(key)
}
export function emblem(c,key,x,y,w,h,ink,second=ink,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(w*.01,h*.01);c.translate(-50,-50)
 paths(key).forEach((p,i)=>{c.fillStyle=i?second:ink;c.fill(p,'evenodd')})
 c.restore()
}
// Fixed scan lines yield identical stencil edges in tests, replays and
// WebGL without a GPU readback, an allocation per sample or a network fetch.
const N=256,tiles=new Map()
function mask(key){
 const data=new Uint8Array(N*N)
 for(const path of outlines[key]){
  const list=path.match(/[MLCZ]|-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)
  let j=0,x=0,y=0,sx=0,sy=0
  const read=()=>+list[j++]*N/100
  const lines=Array.from({length:N},()=>[])
  function edge(u,v){
   const lo=Math.max(0,Math.ceil(Math.min(y,v)-.5)),hi=Math.min(N,Math.ceil(Math.max(y,v)-.5))
   for(let k=lo;k<hi;k++)lines[k].push(x+(u-x)*(k+.5-y)/(v-y))
   x=u;y=v
  }
  while(j<list.length){
   const op=list[j++]
   if(op==='M'){x=sx=read();y=sy=read()}
   else if(op==='L')edge(read(),read())
   else if(op==='C'){
    const x0=x,y0=y,x1=read(),y1=read(),x2=read(),y2=read(),x3=read(),y3=read()
    for(let k=1;k<=24;k++){
     const t=k/24,r=1-t,a=r*r*r,b=3*r*r*t,c=3*r*t*t,d=t*t*t
     edge(a*x0+b*x1+c*x2+d*x3,a*y0+b*y1+c*y2+d*y3)
    }
   }else if(op==='Z')edge(sx,sy)
   else throw new Error('Unexpected contour instruction '+op)
  }
  for(let k=0;k<N;k++){
   const line=lines[k].sort((a,b)=>a-b)
   for(let l=0;l<line.length;l+=2){
    const i=Math.max(0,Math.ceil(line[l]-.5)),end=Math.min(N,Math.ceil(line[l+1]-.5))
    data.fill(1,k*N+i,k*N+end)
   }
  }
 }
 tiles.set(key,data)
 return data
}
export function stringInk(g,x,y){
 const key=maker(g),p=patterns[key]
 let u=x/g.breadth,v=(y-g.center)/g.half
 if(key==='mizuno'){
  // The long axis of the RunBird runs diagonally up the woven bed.
  const dx=x-.024,dy=y-g.center+.009
  u=(.519*dx+.855*dy)/.252
  v=(-.855*dx+.519*dy)/.105
 }
 const i=(u-p[0])/(p[2]-p[0])*N,j=(p[1]-v)/(p[1]-p[3])*N
 if(i<0||i>=N||j<0||j>=N)return 0
 return (tiles.get(key)||mask(key))[(j|0)*N+(i|0)]?p[4]:0
}
