// Tactical starting positions, in metres. Positive x is the receiver's right.
// The doubles net player can move from [x,z] to [homeX,homeZ]. A feed ends at
// first contact. From that frame on, normal match AI takes every decision.
import {BASE, W, DOUBLES} from './physics.js'
export const challengeLength=13
export const readLength=6
// Neutral prompts. The correct lane is revealed only after contact.
export const liveReads={
 hold:['Change of direction','Watch the depth of the diagonal. Where will you meet the ball relative to the baseline?','Pushed back','Stepping in'],
 serveOpen:['After the wide serve','Your opponent blocks the return. Read the first recovery step before choosing your next lane.','Stays wide','Runs across'],
 pass:['Pass or lob','Track how far the attacker closes. Leave space to cover a second pass.','Holds back','Crowds the net'],
 stay:['Read the poach','The same deuce serve starts every point. Watch the net player as the ball crosses the tape.','Guards the line','Crosses early'],
 middle:['Read the closing player','Take the ball in transition. Check the depth of both opponents before picking your target.','Both stay back','One closes'],
 deepVolley:['Volley under pressure','Read your contact height against the tape. Decide when to close in for the finish.','Low contact','High contact'],
 noSeam:['Read the stagger','Track the gap between the front racket and the deeper player. Which space opens first?','Line open','Wide split']
}
export const courses={
 singles:{rally:'Rally',returns:'Returns',attack:'First strike',net:'Net play'},
 doubles:{returns:'Returns',transition:'Transition',net:'At net',cover:'Coverage'}
}
const left=[-W,-.83,7.2,BASE],right=[.83,W,7.2,BASE],middle=[-1.8,1.8,7.7,BASE]
const deep=[-W,W,8.7,BASE],dLeft=[-DOUBLES,-1.29,7,BASE],dRight=[1.29,DOUBLES,7,BASE]
const dMid=[-1.51,1.51,7.24,BASE],dLob=[-DOUBLES,DOUBLES,8.66,BASE]
const parts={smash:[360,0],top:[2240,138],flat:[640,-95],slice:[-1610,160],volley:[-430,40],serve:[927,-631],lob:[1510,100]}
const ball=(from,to,start,shot,mph,options={})=>({
 from,to,start,shot,mph,rpm:parts[shot][0],curve:parts[shot][1],...options
})
// A counterpart changes what you have to read. It keeps the original ball
// where possible, changing the defenders' movement, not the controls.
const rally=ball([-2.86,1.02,-11.86],[2.67,9.67],[1.13,12.45],'top',62)
const plusOne=ball([-4.12,.94,-11.45],[1.01,6.3],[.33,11.58],'slice',43,{rpm:-900})
const firstPass=ball([-1.67,1.15,-4.86],[1.74,8.3],[.55,11.3],'flat',53,{rush:true})
const deuce=ball([-1.58,2.67,-11.7],[2.45,5.48],[2.31,12.43],'serve',93,{curve:-610})
const ad=ball([1.83,2.64,-11.7],[-2.18,5.3],[-2.32,12.32],'serve',86,{curve:680})
const incoming=ball([-2.29,1.13,-11.66],[1.54,9.08],[2.11,11.6],'top',56)
const split=ball([-2.8,.98,-11.79],[1.82,8.26],[2.12,11.5],'flat',55)
const change=ball([3.31,1.04,-11.98],[1.65,9.18],[2.29,11.98],'top',53)
const front=ball([-2.22,1.21,-11.68],[1.41,8.45],[1.6,4.24],'flat',61,{net:true,rpm:480})
const adPair={partner:[2.29,5.73],poacher:[-2.44,-3.37]}
const up={partner:[-2.12,3.19]}
const noMan={partner:[-2.44,5.21],poacher:[2.5,-3.57]}
const attack=(group,id,name,short,aim,read,cue,why,plan,zone,setup,more={})=>({
 group,id,name,short,aim,read,cue,command:why,advice:why,success:'Found the target',plan,zone,...setup,...more
})
const pair=(...args)=>({...attack(...args),doubles:true})

// 11 additional singles reads. The original 13 keep their practice IDs.
const one=[
 attack('rally','hold','Resist the line','Heavy diagonal','Deep left',
 'A high crosscourt ball pushes you back. The opposite sideline is tempting but you are meeting it late.',
 'Buy time crosscourt','The incoming angle and your deep contact favor a high diagonal. Reset through center if you are late.',
 'reset',left,rally,{other:[-.5,-12.24],twin:'green'}),
 attack('attack','green','Earn the line','Short diagonal','Right sideline',
 'The same diagonal drops short. The defender is leaning left and you can take the ball inside the baseline.',
 'Step in and go right','A shorter bounce gives time to change direction. Drive right with margin and shade the line for the pass.',
 'strike',right,{...rally,to:[2.03,6.99],mph:48,start:[.88,10.91]},{other:[-2.44,-11.86],twin:'hold'}),
 attack('rally','height','Beat the bounce','Heavy spin','Heavy through center',
 'A heavy ball climbs after the bounce. Both players are back. Get set early or give yourself room to let it fall.',
 'Roll high and deep','Spin and a deep middle lane take the next angle away. Rushing a flat swing as the ball jumps costs margin.',
 'reset',middle,ball([1.81,1.36,-11.95],[-1.82,9.81],[-.71,12.52],'top',63,{rpm:3710})),
 attack('returns','tee','Shrink the serve','T serve','Deep middle',
 'A fast serve runs up the T. A big cut gives the server a chance to step inside a short reply.',
 'Short block up the middle','A compact return through the center reduces the server’s angles. A long backswing costs time.',
 'block',middle,ball([-1.02,2.76,-11.65],[.47,5.94],[1.38,12.79],'serve',104,{rpm:995,curve:-119})),
 attack('returns','servevolley','Make the first volley rise','Serve and volley','Dip to the server',
 'The server follows the serve into the court. Find their shoes before they get tight to the net.',
 'Dip toward center left','A dipping return below the tape buys another pass. If the server closes early, lift over the open shoulder.',
 'dip',[-3.84,.42,4.68,8.22],{...deuce,mph:76,to:[2.38,5.21],rush:true},{other:[-1.44,-3.54],runIn:true,lowGoal:true}),
 attack('attack','serveOpen','Serve wide, hit open','Serve + 1','Drive right',
 'Your wide serve pulled the returner outside the left line. A short block sits up and the returner stays wide.',
 'Attack the open right','Take the return early. The wide serve already created space, so leave room inside the right line.',
 'strike',right,plusOne,{other:[-3.05,-12.3],twin:'wrongfoot'}),
 attack('attack','wrongfoot','Catch the recovery','Serve + 1','Back to the left',
 'Same wide serve, same short block. This returner sprints across the court to cover the open side.',
 'Hit behind the runner','Watch the first recovery step. Driving back to the left makes the runner stop and reverse direction.',
 'behind',left,plusOne,{other:[2.41,-11.8],twin:'serveOpen'}),
 attack('attack','pin','Keep the backhand pinned','Inside out','Deep to the right',
 'A slower ball sits inside the left half. The defender is shading the left line and a second attack is available.',
 'Go deep inside out','A deep diagonal keeps the defender moving. Aiming just inside the right line leaves a larger next target.',
 'strike',right,ball([.76,.83,-12.31],[-1.67,7.22],[-2.58,10.55],'top',49),{other:[-1.68,-12.06]}),
 attack('net','firstVolley','Survive the first volley','Transition','Deep to the left',
 'Your approach drew a dipping pass. You are still near the service line, too far away for a sharp angle.',
 'Block deep, then close','A first volley from the service line has a long flight. Play deep and make your next split closer in.',
 'volley',[-W,-.32,6.72,BASE],ball([2.62,.86,-11.56],[-1.74,5.85],[-1.05,6.12],'top',57,{net:true,rpm:2710}),{other:[1.32,-12]}),
 attack('rally','pass','Set up the second pass','Closing opponent','Dip to the feet',
 'The attacker is still near the service line. Make them volley up, then look for space on the next ball.',
 'Dip in front of the attacker','The attacker still has depth to cover the lob. A low first pass can earn a second, easier passing shot.',
 'dip',[-2.25,1.37,4.53,7.89],firstPass,{other:[-.44,-6.28],lowGoal:true,twin:'lob'}),
 attack('rally','lob','Look over the shoulder','Closing opponent','Lob deep',
 'The same approach comes in, but this opponent races toward the tape. Find the space behind.',
 'Lob behind the rush','Once the attacker crowds the tape, a deep lob makes them turn. Give it height before chasing the baseline.',
 'lob',deep,firstPass,{other:[-.33,-.98],twin:'pass',closeFast:true})
]

const two=[
 pair('returns','stay','Hold the diagonal','Deuce return','Low crosscourt',
 'The net player is guarding the alley. Your partner is near the service line. Get the ball past the first racket.',
 'Return left with margin','The player at net stayed home. Take the long diagonal and send the server a low first ball.',
 'avoid',dLeft,deuce,{...noMan,poacher:[2.49,-3.6,3.06,-2.68],twin:'go'}),
 pair('returns','go','Punish the early cross','Deuce return','Line on the right',
 'Same serve. Watch the net player leave the alley early. Keep the return inside the right doubles line.',
 'Read the cross and go right','When the net player commits, the alley opens. Shade the middle afterwards to cover the first volley back.',
 'line',dRight,deuce,{...noMan,poacher:[2.49,-3.6,-1.98,-1.91],other:[3.26,-12],twin:'stay'}),
 pair('returns','adBlock','Survive the ad serve','Ad return','Deep right',
 'The ball runs away to your left. The net player pinches toward center. Keep the return outside their reach.',
 'Block across to the right','A short backswing buys time on a wide first serve. Drive deep across or lob over a player squeezing in.',
 'avoid',dRight,{...ad,to:[-3.21,5.44]},{...adPair,poacher:[-2.61,-3.36,-1.98,-3]}),
 pair('returns','aussie','Beat Australian','Same-side start','Left alley',
 'The server and net player start on your right. The server has to cross behind the volleyer. Make the longer runner play.',
 'Return down the left','The volleyer guards the usual diagonal. Send your return down the left before the server gets across.',
 'line',dLeft,{...ad,from:[.55,2.66,-11.72],mph:84},{partner:[2.21,5.7],poacher:[1.94,-3.42,2.25,-2.9],other:[-3.31,-11.7]}),
 pair('returns','iform','See the split','I formation','Through center',
 'The net player starts on the center strap. Watch for the break to a sideline. The seam opens as the server switches.',
 'Wait for the split','Both players are moving away from the center. Keep the return low through the seam while they separate.',
 'seam',dMid,{...deuce,from:[-.42,2.71,-11.82],to:[1.81,5.53],mph:90},{partner:[-2.69,5.48],poacher:[.08,-2.78,3.77,-2.43],other:[-3.72,-12],seam:true}),
 pair('returns','lobReturn','Change the return picture','Second serve','High over the left',
 'The kicker buys time. The net player crowds the tape and the server is wide on the right.',
 'Lob over the left player','A deep lob over the forward player can force a switch. Expect a high reply and close as a pair.',
 'lob',[-DOUBLES,-.55,8.22,BASE],{...ad,second:true,mph:76,rpm:2310,twist:-824},{...adPair,poacher:[-2.03,-1.36],other:[3.03,-11.81]}),
 pair('transition','middle','Close behind the middle','Two back','Deep seam',
 'Both opponents give ground. Take away their angles and follow the ball in together.',
 'Go deep between them','A deep middle ball makes the defenders decide who takes it. Split before they swing, even if you are still moving in.',
 'seam',dMid,incoming,{partner:[-2.2,6.32,-1.98,3.62],poacher:[2.88,-12.45],other:[-2.79,-12.28],twin:'feet'}),
 pair('transition','feet','Find the moving feet','One closing','Short right dip',
 'Same ball, but the right opponent steps inside the service line. Meet them before the racket gets above the tape.',
 'Dip toward the right shoes','As the right opponent closes, topspin can put the volley below the tape. Cover the next reply through center.',
 'dip',[.85,3.78,4.19,7.82],incoming,{...noMan,poacher:[2.93,-7.25,2.2,-5.5],lowGoal:true,twin:'middle'}),
 pair('transition','plus','Skip the poacher','Serve + 1','Heavy crosscourt',
 'Your partner is tight to the net. The return sits up, but the other team has a racket covering the right line.',
 'Drive deep to the left','Get the next ball past their volleyer. Depth across the court gives your partner a chance to close on the next reply.',
 'avoid',dLeft,{...split,to:[1.94,7.43],mph:49},{partner:[-2.26,2.5],poacher:[2.7,-3.5]}),
 pair('transition','chip','Sneak in behind the return','Ad second serve','Low to the right',
 'The server stays behind the baseline after a slow second serve. Cut the return low and come through the service line.',
 'Chip right and move in','A controlled low return to the server gives you time to close. Split as they hit instead of running through the reply.',
 'chip',[.86,DOUBLES,5.9,10.4],{...ad,to:[-1.94,4.61],mph:76,rpm:1960,second:true,start:[-2.6,11.41]},{...adPair,other:[2.39,-12.84]}),
 pair('transition','twoBack','Reset from two back','Under pressure','Lob over the pair',
 'Your partner has backed up beside you. Both opponents close and there is little room to drive past them.',
 'Lift it over both','The deep lob gives your team time to recover. If you cannot lift the ball, dip between the two rackets.',
 'lob',dLob,ball([-2.21,1.15,-3.8],[2.62,8.57],[2.37,11.96],'volley',43,{rush:true}),{partner:[-2.52,12.52],poacher:[2.09,-1.64],other:[-2.05,-1.7]}),
 pair('net','poach','Cross on the float','Poach','Cut to the right',
 'You start on the left. A floating return comes through the middle. Step diagonally forward and put it at the other net player’s feet.',
 'Cross and punch right','Move forward as you cross. The short angle to the volleyer’s shoes gives the back player less time to recover.',
 'punch',[1.17,DOUBLES,3.9,7.75],ball([-2.74,.94,-11.47],[2.89,8.82],[-.67,3.43],'flat',57,{net:true}),{partner:[2.4,11.93,-2.67,11.9],poacher:[2.67,-5.43],lowGoal:true}),
 pair('net','resetVolley','Survive the body ball','Reflex volley','Block at the seam',
 'Both pairs are up. The volley comes straight at your hip. Shorten the motion and make the pair lift it.',
 'Block low through center','There is no room for a full swing. Soften the grip, block into the seam and cover the next middle ball.',
 'volley',[-1.61,1.63,3.92,8.8],ball([1.78,1.08,-3.8],[1.94,7.42],[1.69,3.22],'volley',39,{net:true,rush:true}),{...up,poacher:[-2.37,-3.66],other:[2.06,-3.24],seam:true}),
 pair('net','deepVolley','Punch past the front player','Low volley','Deep left',
 'You are still behind your partner. The ball is dropping fast. Send the volley past the opposing net player and close the gap.',
 'Block left and deep','When you volley up, send it to the deeper opponent. A fast ball near the front racket can come back down at you.',
 'volley',dLeft,ball([-2.32,.78,-11.72],[1.76,5.85],[1.8,6.08],'top',57,{net:true,rpm:2475}),{...up,poacher:[2.55,-3.23],twin:'shortVolley'}),
 pair('net','shortVolley','Finish at the shoes','High volley','Sharp right',
 'The same opponents are split, but your contact is high and close. Punch down at the near player’s shoes.',
 'Punch down to the right','Above the net you can play down at the closer player. A deep volley is also safe if the contact drops.',
 'punch',[1.48,DOUBLES,3.34,7.88],{...front,start:[1.87,2.54],to:[3.71,9.1]},{...up,poacher:[2.55,-4.5],lowGoal:true,twin:'deepVolley'}),
 pair('net','putAway','Open the outside angle','Both opponents back','Angle left',
 'Both defenders have retreated. You have a floater in front, time to turn and a large opening outside the left player.',
 'Take the short left angle','A ball above the tape lets you angle outside the defender. Shorten the swing to control the width.',
 'punch',[-DOUBLES,-2,2.55,7.74],{...front,start:[1.21,2.18],to:[2.62,9.1]},{...up,poacher:[2.27,-12.57],other:[-.98,-11.81]}),
 pair('net','overhead','Smash through the gap','Two back','Firm middle',
 'You have time under a lob. The defenders are split wide and moving back. Take the space between their rackets.',
 'Smash down the seam','The wide defenders leave the middle open. A controlled overhead keeps you balanced for a second lob.',
 'smash',[-1.72,1.72,4.74,BASE],ball([-2.48,.72,-11.22],[1.33,8.41],[1.1,4.76],'lob',39,{net:true,overhead:true}),{...up,poacher:[3.16,-12.83],other:[-3.27,-12.46]}),
 pair('cover','switch','Retrieve the partner lob','Switch sides','High and deep',
 'A lob clears your left partner. Run across behind them. A defensive lob buys time while your partner switches.',
 'Cover left and lift deep','A lob from behind your partner calls for height. Switch sides first and re-form the pair before attacking.',
 'lob',dLob,ball([2.4,1.16,-6.23],[-2.33,8.61],[.63,10.48],'lob',39),{partner:[-2.31,3.21,2.69,6.36],poacher:[-2.36,-2.07],other:[2.34,-3.12]}),
 pair('cover','lineGuard','Plug the alley','Line pass','Block back deep',
 'Your partner went down the line. Their baseline player drives straight at your alley. Hold the lane before pinching.',
 'Protect the right line','The passer stayed outside. A block back down the line keeps your partner free to squeeze the middle.',
 'volley',dRight,ball([3.61,.96,-11.94],[3.44,8.92],[2.65,3.98],'flat',59,{net:true}),{partner:[-2.21,8.91,-1.52,6.58],poacher:[-2.33,-3.51],other:[3.14,-12.24]}),
 pair('cover','noSeam','Split the stagger','Staggered pair','Deep right',
 'One player is at the tape. The other hangs back on the right. A hard middle ball can run straight to the front racket.',
 'Pass down the right','The nearest defender owns the seam. Find the deeper opponent on the right and move up behind the shot.',
 'avoid',dRight,change,{partner:[-2.23,6.53],poacher:[-.92,-2.48],other:[3.45,-12.42],twin:'lobSide'}),
 pair('cover','lobSide','Clear the pinch','Staggered pair','Lob to the left',
 'Same incoming ball. The forward player covers the middle and their partner runs to the outside edge of the right court.',
 'Lob over the left shoulder','The front player is tight and the back player far away. A lob over the left makes the deeper runner change lanes.',
 'lob',[-DOUBLES,-.72,8.74,BASE],change,{partner:[-2.3,6.53],poacher:[-.59,-1.24],other:[4.81,-12.24],twin:'noSeam'}),
 pair('cover','retreat','Defend the smash','Both defending','Lift up the middle',
 'The other pair puts an overhead into your half. Your partner is beside you. Get the racket behind it and buy time.',
 'Lift high between them','With both of you on defense, a high central reply reduces the next angle. Look for depth before trying to pass.',
 'defLob',[-2.37,2.37,7.34,BASE],ball([-1.69,2.51,-3.45],[2.18,7.42],[2.01,12.39],'smash',67,{rush:true}),{partner:[-2.71,11.98],poacher:[2.59,-1.93],other:[-1.71,-1.83]})
]
// Stable IDs let an in-game review link back to the exact drill after a shuffle.
export const extraLessons=[...one,...two]
