// The baked shelf tickets keep Traditional Chinese legible even on a phone
// with no CJK fonts installed. Run on a Mac with PingFang TC when changing copy.
import {browser} from './browser.mjs'
import sharp from 'sharp'
import {ranchMark} from '../src/market-brand.js'
const b=await browser()
try{
 const p=await b.newPage()
 await p.context().setOffline(true)
 const logo=[]
 ranchMark((rings,green)=>logo.push({rings,green}))
 const png=await p.evaluate(logo=>{
  const c=document.createElement('canvas')
  c.width=c.height=2048
  const g=c.getContext('2d')
  const box=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  const grad=(y,h,...colors)=>{
   const a=g.createLinearGradient(0,y,0,y+h)
   colors.forEach((color,i)=>a.addColorStop(i/(colors.length-1),color))
   return a
  }
  const round=(x,y,r,col)=>{
   g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
  }
  function title(str,x,y,w,h,col,font='900 100px "Arial Black",Arial',stroke,width=0){
   g.save();g.font=font;g.textAlign='center';g.textBaseline='alphabetic'
   const m=g.measureText(str),a=m.actualBoundingBoxAscent,d=m.actualBoundingBoxDescent
   g.translate(x,y)
   g.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),h/(a+d))
   const ox=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,oy=(a-d)/2
   if(stroke){g.lineJoin='round';g.lineWidth=width;g.strokeStyle=stroke;g.strokeText(str,ox,oy)}
   g.fillStyle=col;g.fillText(str,ox,oy);g.restore()
  }
  const red='#bf1429',ink='#262337',cream='#fff6dd',gold='#ffcf68'
  const tc='900 100px "PingFang TC","Heiti TC",sans-serif',black='900 100px "Arial Black",Arial'
  const italic='italic 900 100px "Arial Black",Arial'
  // Paper, wall badges and a window decal share the storefront silhouettes.
  function badge(cx,y,h,mono=false){
   g.save();g.translate(cx,y);g.scale(h/176,h/176)
   for(const {rings,green} of logo){
    g.beginPath()
    for(const ring of rings){
     g.moveTo(...ring[0]);for(let i=1;i<ring.length;i++)g.lineTo(...ring[i])
     g.closePath()
    }
    g.fillStyle=mono?cream:green?'#007862':'#d9192c';g.fill('evenodd')
   }
   g.restore()
  }
  box(0,0,320,320,'#c6965c');badge(160,12,295)
  box(320,0,320,320,'#164348');badge(480,20,275,true)
  box(640,0,320,320,cream);badge(800,15,288)
  box(960,0,1088,320,'#174735')
  badge(1120,27,264,true)
  title('大華超級市場',1638,125,732,113,cream,tc)
  title('99 RANCH MARKET',1638,240,699,52,gold,black)
  for(const y of [11,304])box(960,y,1088,5,gold)
  // Counter headers. Draw the department symbols rather than relying on emoji.
  const depts=[
   ['海鮮部','LIVE SEAFOOD','#046489','#072f53'],['肉品部','FRESH MEAT','#cf3027','#7a1420'],
   ['蔬果部','PRODUCE','#198957','#074c37'],['麵包部','BAKERY','#bc5725','#863220'],
   ['南北雜貨','GROCERY','#247365','#0e4f44'],['收銀台','CHECKOUT','#c22128','#711128']
  ]
  for(const [i,[cn,en,top,bot]] of depts.entries()){
   g.save();g.translate(1024*(i%2),320+192*(i>>1))
   box(0,0,1024,192,grad(0,192,top,bot))
   g.strokeStyle='#fff4c819';g.lineWidth=2
   for(let j=0;j<3;j++)for(let k=-1;k<=17;k++)for(let r=6;r<=30;r+=8){
    g.beginPath();g.arc(k*64+j%2*32,65+j*25,r,Math.PI,2*Math.PI);g.stroke()
   }
   for(const y of [9,179])box(0,y,1024,4,gold)
   round(102,96,71,gold);round(102,96,66,bot);round(102,96,61,cream)
   g.translate(102,96);g.fillStyle=top;g.strokeStyle=top;g.lineWidth=6;g.lineCap='round'
   const shape=d=>g.fill(new Path2D(d))
   if(i===0){
    shape('M-23 0Q7 -48 50 0Q7 45 -23 0L-47 21L-40 0L-47 -21Z')
    round(31,-4,4,cream)
    g.strokeStyle=cream;g.lineWidth=3;g.stroke(new Path2D('M22 -16 Q9 0 22 16'))
   }else if(i===1){
    shape('M-41 -5Q-43 -35 -5 -36 Q47 -31 44 4Q27 35 -20 28 Q-44 24 -41 -5')
    round(-16,-6,14,cream);round(-16,-6,9,top)
    g.strokeStyle=cream;g.lineWidth=4;g.stroke(new Path2D('M3 -25Q25 -3 4 18'))
   }else if(i===2){
    shape('M0 -17C-48 -39 -39 34 -8 37 Q0 33 8 37C39 34 48 -39 0 -17M0 -24 Q-4 -49 28 -44 Q25 -24 0 -24')
   }else if(i===3){
    shape('M-32 36L-32 -6 C-55 -45 56 -45 32 -6L32 36Z')
    g.strokeStyle=cream;g.stroke(new Path2D('M-18 -15 L-9 -4 M0 -15L9 -4 M-17 12L16 12'))
   }else if(i===4){
    shape('M-40 -8 Q-37 32 0 32 Q37 32 40 -8 Z M-18 38h36v-5h-36z')
    g.stroke(new Path2D('M0 -14L14 -43M12 -14L29 -42'))
   }else{
    shape('M-34 -19L-25 15H27L36 -19Z')
    g.stroke(new Path2D('M-28 -15L-35 -35H-45M-25 21H28'))
    round(-18,32,6,top);round(19,32,6,top)
   }
   g.translate(-102,-96)
   title(cn,351,94,260,84,cream,tc)
   box(522,49,3,94,'#fff9ce99')
   title(en,766,98,Math.min(408,en.length*49),64,cream,black)
   g.restore()
  }
  const items=[
   ['游水鱸魚','LIVE BASS','8.99'],['游水石斑','LIVE GROUPER','15.99'],['珍寶蟹','DUNGENESS CRAB','6.99'],['龍蝦','LIVE LOBSTER','14.99'],
   ['紅鯛魚','RED SNAPPER','5.99'],['三文魚','SALMON','9.99'],['白蝦','WHITE SHRIMP','7.99'],['海鮮部','FISH CLEANING','FREE'],
   ['五花肉','PORK BELLY','4.99'],['牛小排','SHORT RIBS','9.99'],['牛肉片','SLICED BEEF','8.99'],['火鍋肉片','HOT POT BEEF','7.99'],
   ['青江菜','BOK CHOY','0.99'],['青蔥','GREEN ONIONS','0.79'],['西蘭花','BROCCOLI','1.29'],['大白菜','NAPA CABBAGE','0.89'],
   ['蜜柑','MANDARINS','1.99'],['火龍果','DRAGON FRUIT','2.99'],['蘋果','APPLES','1.29'],['亞洲梨','ASIAN PEARS','1.99'],
   ['菠蘿包','PINEAPPLE BUN','1.49'],['蛋撻','EGG TART','1.99'],['奶油麵包','MILK BREAD','3.99'],['泡麵','NOODLES','0.99']
  ]
  for(const [i,[cn,en,price]] of items.entries()){
   g.save();g.translate(i%8*256,896+168*(i>>3))
   const offer=[2,9,12,16,20,23].includes(i)
   box(0,0,256,168,'#ad9e88');box(2,2,252,164,offer?'#ffe150':'#fffdf4')
   box(2,2,252,34,red)
   badge(24,6,25,true)
   title(offer?'特價  SPECIAL':cn,128,19,offer?176:103,25,'white',tc)
   title(en,128,58,Math.min(224,16*en.length),24,ink,black)
   if(offer)title(cn,35,92,51,17,ink,tc)
   const [d,cents]=price.split('.')
   if(cents){
    title('$',36,126,22,32,red)
    title(d,107,117,d.length===1?52:98,76,offer?red:ink)
    title(cents,199,103,68,43,offer?red:ink)
    title(i>19?'EA':'/ LB',199,143,48,17,ink)
   }else title(price,128,118,174,56,red)
   g.restore()
  }
  for(let i=0;i<4;i++){
   g.save();g.translate(i*304,1400);box(0,0,304,308,'#a00f20')
   box(8,8,288,292,cream);box(16,16,272,65,red)
   title('收銀台   CHECKOUT',151,48,236,30,cream,tc)
   title('0'+(6+i),150,187,211,154,red)
   box(16,277,272,12,red);g.restore()
  }
  for(let i=0;i<2;i++){
   g.save();g.translate(1216+i*416,1400)
   box(0,0,416,308,red);box(8,8,400,292,'#ffdc4f')
   title(i?'殺價':'特價',208,107,298,151,red,tc)
   box(14,211,388,78,red);title(i?'HOT DEAL':'SPECIAL',208,250,320,49,cream,italic)
   g.restore()
  }
  const labels=[['MILPITAS SQUARE','338  BARBER  LANE'],['歡迎光臨','WELCOME'],['切片服務','SLICED TO ORDER'],['免費清理','FREE FISH CLEANING']]
  for(const [i,[str,sub]] of labels.entries()){
   g.save();g.translate(512*i,1712);box(0,0,512,168,i<2?'#123e43':i===2?'#9f2425':'#045274')
   title(str,256,58,i?227:425,52,cream,i?tc:black)
   title(sub,256,121,Math.min(447,22*sub.length),33,gold,black);g.restore()
  }
  for(const [i,str] of ['NOODLES','RICE','TEA','SAUCES','SNACKS','FLOUR','HOT POT','DRINKS'].entries()){
   g.save();g.translate(256*i,1888)
   box(0,0,256,160,cream);box(0,0,256,110,red)
   title('0'+(i+1),128,55,112,77,cream)
   title(str,128,135,Math.min(210,str.length*27),28,ink);g.restore()
  }
  return c.toDataURL().split(',')[1]
 },logo)
 console.log(await sharp(Buffer.from(png,'base64')).webp({quality:93,effort:5}).toFile('assets/art/marketSigns.webp'))
}finally{await b.close()}
