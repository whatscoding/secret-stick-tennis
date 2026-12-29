import * as T from 'three'
import {emblem} from './brands.js'


// Vector-cut overlays for the fabric. They're evaluated in shirt space,
// before the pelvis and shoulder weights or the left-handed transform.
export function uniformPrint(d,alt,size=512){
 const k=alt?{...d.kit,...d.alt}:d.kit,id=d.i
 const c=document.createElement('canvas'),s=512
 c.width=size*2;c.height=size
 const g=c.getContext('2d')
 const light=(((k.shirt>>16)&255)*.299+((k.shirt>>8)&255)*.59+(k.shirt&255)*.111)>154
 const dark='#101e35',paper='#f4f7ff'
 const mark=light?dark:paper
 const accent=['#e8ebf0','#c3d3e6','#7892bc','#50adff','#68e6d6','#e7efff','#777c90','#95a5c5','#939eba','#d2f454','#6f788e','#858a95'][id]
 function line(path,color,w=2,fill=false,a=1){
  g.globalAlpha=a;g.lineCap='round';g.strokeStyle=g.fillStyle=color;g.lineWidth=w
  const shape=new Path2D(path)
  if(fill)g.fill(shape);else g.stroke(shape)
  g.globalAlpha=1
 }
 function panel(j,flip=false){
  g.setTransform(size/s,0,0,size/s,j*size,0);g.save()
  g.beginPath();g.rect(0,0,s,s);g.clip()
  if(flip){g.translate(s,0);g.scale(-1,1)}
 }
 const text=(str,x,y,size,fill,width)=>{
  g.textAlign='center';g.fillStyle=fill;g.font='italic 800 '+size+'px Game, sans-serif'
  g.fillText(str,x,y,width)
 }
 function shirt(back){
  const raglan=[0,3,4,6,8,9].includes(id)
  for(let side of [-1,1]){
   g.save()
   if(side===1){g.translate(s,0);g.scale(-1,1)}
   const shoulder=raglan?'M24 142 Q81 74 164 5':'M15 136 Q95 64 100 24'
   line(shoulder,dark,4,false,.38)
   line(shoulder,mark,1.1,false,.38)
   line('M49 127 Q114 250 42 490 L8 517 L1 85 Z',dark,1,true,light?.145:.23)
   line('M46 130 Q115 245 44 489',accent,id===7?1.9:3,false,.45)
   for(let j=0;j<4;j++)line('M44 '+(432+j*8)+' l27 -26',accent,1.8,false,.43)
   g.restore()
  }
  if([1,5,7,10].includes(id)){
   line('M61 78 Q254 107 451 78',dark,3,false,.42)
   line('M61 76 Q254 107 451 76',mark,1,false,.39)
  }
  if(!back&&id===9){
   line('M11 67 L138 32 L219 63 L111 51 L41 118 Z',dark,1,true,.26)
   line('M491 131 L419 48 L327 50 L383 26 L492 62 Z',mark,1,true,.22)
  }
  if(!back&&id===8){
   line('M404 133 L432 183 L338 397 L409 189 L374 225 Z',accent,1,true,.28)
   line('M101 287 L130 370 L98 347 L139 413 L91 377 Z',accent,1,true,.23)
  }
  line('M28 474 Q240 455 484 474',dark,2.2,false,.28)
  line('M28 478 Q240 458 484 478',mark,1.6,false,.35)
 }
 // Keep the back plain apart from the garment seams.
 panel(0,d.hand<0);shirt(true);g.restore()
 panel(1,d.hand>0);shirt(false)
 const teamColors=alt!==[0,11].includes(id)
 if(id===3&&teamColors){
  text('BNP PARIBAS',256,165,33,paper,215)
  text('OPEN',256,195,36,'#ffdc53',108)
  line('M194 204 Q256 222 343 177','#ffe88b',2)
 }else if(teamColors){
  // Only reproduce a chest print when the lineup establishes the mark.
  if([0,1,4,8].includes(id))emblem(g,'nike',370,140,52,20,mark)
  if(id===6)emblem(g,'adidas',365,142,38,23,'#7c8599')
  if(id===7)emblem(g,'head',368,144,35,29,paper)
 }
 g.restore()
 const tex=new T.CanvasTexture(c)
 tex.anisotropy=4
 return tex
}
