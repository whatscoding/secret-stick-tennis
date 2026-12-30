import data from './scout.js'
import {playingStyle} from './styles.js'
import {equipment} from './gear.js'

// Colors follow the team portrait. Dimensions and movement constants come from the studio.
const kits = [
 // screen name, shirt, shorts, socks, shoes, hat, sleeves, glasses, beard, skin, in-game secondary shirt, cap, shorts
 ['Victor','a1a8b7','14203a','f5f9ff','286aca','ffffff',0,0,1,'efab72','ea580c','ffffff','334155'],
 ['Kevin Fu','f6f9ff','ecf3ff','17243d','171d38','ffffff',0,2,0,'f2b178','525d6b','b1b4bd','172133'],
 ['Kevin N.','122654','0d1831','17213c','fbfdff','fafcff',1,0,0,'f5b781','0f172a','111325','0891b2'],
 ['Jimmy','1147ce','0364ea','f2f7ff','f0feff',null,1,1,0,'f2aa6e','191d32',null,'ea3245'],
 ['Kelvin','04b7ba','f7faff','101735','fafaff','fffaff',0,1,1,'e9a573','ffffff',null,'eaf2ff'],
 ['Vien','717482','849bfa','0b152d','fffbec','606576',2,0,0,'f9b078','99d7ed',null,'0f182b'],
 ['Andy','141b2b','edddc7','1d1c32','bd37b5',null,0,0,0,'eda96a','1f2937','ffffff','1c2335'],
 ['Lucas','11192d','142237','ffffff','f7fcff','fcffff',0,0,0,'fac297','2848aa',null,'18243b'],
 ['Pranav','c9d3e2','b2bbcf','edf5ff','a9c7f9',null,1,1,2,'c48053','881337',null,'141c2f'],
 ['Jefferson','79af24','192238','e4f1ff','202034',null,0,0,0,'efb07a','898759','35343c','272130'],
 ['Humphrey','151c2c','ec2639','eeeef9','24283a',null,0,0,0,'f3b277','11131e',null,'e42c31'],
 ['Lance','afb2bc','10121c','f4f7ff','161722','181922',1,0,0,'edaa74','191a21','181922','0a0d14'],
]
// Short on-court cues written from the scouting notes. Color identifies a
// player in the UI, never the spin, power or difficulty of their ball.
const style = [
 ['All-court','Backhand and close','Start from a low split. Knife a slice down the line or drive with two hands and follow it in for a volley.',0xff603a],
 ['Redirect','Compact return','Set the racket early. Use a short turn to send a fast serve back across the net and away from the poacher.',0x16ebff],
 ['Counterpunch','Two-handed drive','Trade two-handed backhands from a steady base. Step in on a shorter forehand and flatten the swing.',0xbb79ff],
 ['Baseline','Repeatable depth','Let the racket head fall behind a looping takeback. Hit deep on both wings and return to the middle.',0x228bff],
 ['Net player','Backhand chip','Take a short step into the backhand return. Cut under it with one hand and look to close behind the low ball.',0x45fa84],
 ['Lefty spin','Inside-out forehand','Toss with the right arm. Step around the backhand to brush up a lefty forehand, then change height with a one-handed slice.',0xff9315],
 ['Tactician','Early block','Step up into the serve with the lead foot planted. Recover with the racket high and intercept a passing shot early.',0xff4f9a],
 ['Power serve','Pinpoint serve','Bring the rear foot up and drive both legs into a high toss. Extend the left arm to space the next forehand.',0x67cbff],
 ['Big hitter','Heavy topspin','Load both legs and whip the racket up through a high ball. Take the next ball early to keep the other player deep.',0xffd22c],
 ['Poacher','Forehand poach','Split as the opponent hits. Cross the middle for a short punch, or follow a firm deuce-side return into the net.',0xc2ff37],
 ['Attacker','One-handed slice','Push up from a pinpoint stance. On the next backhand, release the guide hand and cut through a low slice.',0xff3941],
 ['All-court','Early one-hander','Read the serve from just behind the line. Step into a rising backhand, open the guide arm and carve out a short angle.',0x80e7d0]
]
const rgb=s=>s?parseInt(s,16):null
export const roster=data.map((d,i)=>{
 const [short,shirt,shorts,sock,shoe,cap,sleeve,glasses,beard,skin,altShirt,altCap,altShorts]=kits[i]
 const {label:frame,paint:rim,decal:accent,string}=equipment[i]
 const [role,pattern,tip,color]=style[i]
 const player={...d,i,style:playingStyle(d,i),custom:["victor","fu","kevin","jimmy","kelvin","vien","andy","lucas","pranav","jefferson","humphrey","lance"][i],short,frame,role,pattern,tip,color,ink:'#'+color.toString(16).padStart(6,'0'),
  hand:d.k.hand==='L'?-1:1,landing:{grounded:'Grounded',low_lift:'Low lift',full_jump:'Full jump'}[d.k.srv_grounding],
  kit:{rim,accent,string,shirt:rgb(shirt),shorts:rgb(shorts),sock:rgb(sock),shoe:rgb(shoe),cap:rgb(cap),sleeve,glasses,beard,skin:rgb(skin)},
  alt:{
   sock:[0xf5f9ff,0x132239,0xffffff,0x1b2437,0xf0f1f4,0xfcfffb,0xf4f8ff,0xffffff,0xeff7fc,0xffffff,0xeeeef9,0xf3f5ff][i],
   shoe:[0x174595,0xffffff,0x1c2736,0x0c162f,0x151726,0xf5f5f8,0x356ade,0xf7faff,0xf4fff8,0x20232b,0xf4f8ff,0x21232d][i],
   capBack:i===11,brace:i===2,shirt:rgb(altShirt),shorts:rgb(altShorts),cap:rgb(altCap),sleeve:[0,3,0,1,0,0,0,0,0,0,0,0][i],glasses:[0,1,0,0,1,0,0,0,0,0,0,0][i]}
 }
 // The match starts in the colors people picked. Switching fabric never
 // changes eyewear or the haircut. The other outfit is still selectable.
 const appearance={cap:[0xffffff,0xffffff,null,null,0xfffaff,0x606576,null,null,null,null,null,null][i],
  glasses,capBack:false}
 const base={...player.kit,...appearance},other={...base,...player.alt,...appearance}
 const primary=[0,11].includes(i)?other:base
 const secondary=[0,11].includes(i)?base:other
 player.alt={...primary,brace:i===2}
 player.kit={...secondary}
 return player
})
// Keep stable player IDs for poses, save files and gear. All roster browsing is alphabetical.
export const lineup=roster.map(p=>p.i).sort((a,b)=>roster[a].name.localeCompare(roster[b].name,'en'))
export const venues=[
 {name:'Santa Clara University',short:'Santa Clara',area:'Degheri Tennis Center',time:'High noon',art:'glass',court:'#e54c46',outer:'#9d9e9a',fence:'#42474e',line:'#fffbf0',sun:'#fff7e6',accent:'#cf3239',shadow:[-.69,-.34],banner:'SANTA CLARA'},
 {name:'Bob McGuire Park',short:'Bob McGuire',area:'Milpitas',time:'Cloud break',art:'garden',court:'#526e87',outer:'#748e79',fence:'#16352c',line:'#fffdf7',sun:'#f7fcff',accent:'#67caa9',shadow:[-.37,.24],banner:'BOB McGUIRE'},
 {name:'Riverview Park',short:'Riverview',area:'San José',time:'First light',art:'riverhomes',court:'#507b73',outer:'#7eac78',fence:'#29343e',line:'#fbffed',sun:'#fffae4',accent:'#38ecc8',shadow:[1.32,-.51],banner:'RIVERVIEW'},
 {name:'Encinal Park',short:'Encinal',area:'Sunnyvale',time:'Afternoon',art:'redwoods',court:'#417ca8',outer:'#3f826e',fence:'#123a30',line:'#f1f9ff',sun:'#fff6dc',accent:'#7bbef5',shadow:[-.68,.61],banner:'ENCINAL'},
 {name:'99 Ranch Market',short:'99 Ranch',area:'Milpitas Square',time:'Indoor · After hours',art:'ranch',indoor:true,court:'#197573',outer:'#213e54',line:'#fffced',sun:'#fff2df',accent:'#eb3431',shadow:[-.24,-.21],banner:'MILPITAS SQUARE'}
]
export const attrs=['Forehand pace','Forehand spin','Forehand accuracy','Backhand pace','Backhand accuracy','Slice control','First serve pace','Serve accuracy & spin','Return consistency','Footwork acceleration','Defensive coverage','Volley touch','Overhead execution','Rally tolerance']
export const tour=[
 {court:2,name:'First light',cast:[1,6],intro:'Beat the early birds at Riverview. Open the court with a crosscourt return, then go down the line.'},
 {court:1,name:'Garden Street',cast:[2,4],intro:'Watch for the net rush. Float a lob over a close approach or dip a topspin pass at their feet.'},
 {court:3,name:'Under the pines',cast:[5,7],intro:'Watch for the lefty serve. Start your return early and absorb a big serve with a slice.'},
 {court:0,name:'Homecoming',cast:[3,8],intro:'Back at Santa Clara for the final. Break up the baseline rhythm with a short ball and finish at the net.'}
]
export const shots={flat:'Flat',top:'Topspin',slice:'Slice',drop:'Drop shot',lob:'Lob',serve:'Serve',smash:'Smash',volley:'Volley'}
export const formats={quick:'First to 5',breaker:'Tiebreak to 7',eleven:'11s',game:'One game',short:'First to 2 games',set:'Full set',team:'Team Singles'}

export const modes={solo:'Singles',duo:'Doubles'}
