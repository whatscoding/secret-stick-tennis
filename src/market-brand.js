// Milpitas Square channel lettering. The capital R has an open bowl,
// the nines have a long lower stroke and each laurel has six tapered leaves.
// Keep these outlines in sign coordinates so printed bags and the dimensional
// wall sign come from the same artwork. Down is positive in the drawing.
function path(x,y,...points){
 const v=[[x,y]]
 for(const p of points){
  if(p.length===2)v.push(p)
  else{
   const [a,b]=v.at(-1),[cx,cy,dx,dy]=p
   for(let i=1;i<=7;i++){
    const t=i/7,s=1-t
    v.push([s*s*a+2*t*s*cx+t*t*dx,s*s*b+2*t*s*cy+t*t*dy])
   }
  }
 }
 return v
}
const leaf=[
 path(-7,2,[-24,0,-36,20],[-22,22,-7,2]),
 path(-33,9,[-53,19,-53,42],[-33,35,-23,22],[-29,23,-39,25]),
 path(-58,27,[-73,42,-64,71],[-43,52,-41,39],[-50,41,-55,46]),
 path(-77,55,[-87,80,-65,104],[-48,80,-52,61],[-58,66,-65,75]),
 path(-86,89,[-85,125,-48,134],[-46,106,-56,87],[-60,94,-64,109]),
 path(-72,129,[-56,142,-38,141],[-43,137,-45,120],[-36,124,-32,141],[-12,143,0,147],[8,153,25,171],[15,175],[0,154,-18,155],[-35,161,-47,156],[-63,149,-72,129])
]
const nine=[
 path(0,15,[0,0,14.6,0],[29,0,29,15],[29,81],[29,96,14.6,96],[0,96,0,81],[0,66],[11,66],[11,82],[11,86,14.6,86],[18,86,18,82],[18,57],[0,62,0,49]),
 path(11,14,[11,10,14.6,10],[18,10,18,14],[18,44],[18,49,14.6,49],[11,49,11,44])
]
const letters={
 A:[[[0,70],[27,0],[45,0],[71,70],[50,70],[43,51],[17,51],[10,70]],[[21,41],[40,41],[31,15]]],
 C:[path(68,16,[52,-1,37,-1],[0,-1,0,35],[0,71,37,71],[55,71,68,54],[60,49],[51,62,39,62],[21,62,21,35],[21,8,39,8],[51,8,60,21])],
 E:[[[0,0],[51,0],[51,10],[20,10],[20,30],[49,30],[49,40],[20,40],[20,59],[52,59],[52,70],[0,70]]],
 H:[[[0,0],[20,0],[20,29],[43,29],[43,0],[63,0],[63,70],[43,70],[43,39],[20,39],[20,70],[0,70]]],
 K:[[[0,0],[20,0],[20,30],[44,0],[57,0],[35,26],[64,70],[42,70],[23,41],[20,45],[20,70],[0,70]]],
 M:[[[0,0],[20,0],[36,36],[51,0],[70,0],[70,70],[50,70],[50,27],[32,70],[30,70],[10,28],[10,70],[0,70]]],
 N:[[[0,0],[20,0],[48,43],[48,0],[59,0],[59,70],[47,70],[11,19],[11,70],[0,70]]],
 R:[path(0,70,[0,0],[32,0],[62,0,62,20],[62,34,46,39],[65,70],[42,70],[22,34],[42,35,42,21],[42,9,29,9],[20,9],[20,70])],
 T:[[[0,0],[66,0],[66,10],[43,10],[43,70],[23,70],[23,10],[0,10]]]
}
export function ranchMark(draw,words=false){
 for(const s of [-1,1]){
  for(const l of leaf)draw([l.map(([x,y])=>[s*x,y])],true)
  draw(nine.map(r=>r.map(([x,y])=>[x+(s>0?4:-33),31+y])),false)
 }
 if(words){
  for(const [word,x0] of [['RANCH',-487],['MARKET',145]]){
   let dx=x0
   for(const ch of word){
    const letter=letters[ch]
    draw(letter.map(r=>r.map(([x,y])=>[x+dx,y+99])),false)
    dx+=Math.max(...letter[0].map(v=>v[0]))+6
   }
  }
 }
}

// The match setup thumbnail is sometimes only 33px wide. Use the crest
// alone there and keep the full illustration for the court picker.
export function ranchBadge(){
 let paths=''
 ranchMark((rings,green)=>{
  const d=rings.map(ring=>'M'+ring.map(([x,y])=>Math.round(x)+','+Math.round(y)).join(' ')+'Z').join('')
  paths+='<path fill="'+(green?'#00846e':'#e51b37')+'" fill-rule="evenodd" d="'+d+'"/>'
 })
 return '<svg class="thumbCourt market-badge" aria-hidden="true" viewBox="-105 -17 210 210">'+paths+'</svg>'
}
