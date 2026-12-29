// All captions are original reactions to the current point.
// Both highlights recognise positive play and have no effect on the score.
const themes=[
 // Video key, scouting cue, first highlight, second highlight. ID order stays stable
 // across saves even when the picker is sorted alphabetically.
 ['volley','Victor stays low and takes off after a short ball.',
  ['Drop Police','Nobody said you could park that here.','Win at net or chase down a drop shot and win.'],
  ['Two for the Road','Both hands. One way ticket.','Win a point behind a two-handed backhand.']],
 ['returnBH','Kevin Fu uses a short swing to borrow the server’s pace.',
  ['Return to Sender','Same ball. Free shipping.','Win with a return or redirect a ball at 65 mph or faster for a winner.'],
  ['Express Lane','Beat the queue.','Win with a drive before the fifth shot.']],
 ['bh','Kevin Nguyen can trade two-handers for days, then flatten out a forehand.',
  ['Green Light','That short ball had a family.','Win with a flat forehand or a two-handed drive.'],
  ['Staying Power','Still here. Still hitting.','Win after a backhand in a rally of six or more shots.']],
 ['fh','Jimmy resets in the middle and makes the other player hit one more ball.',
  ['One More Ball','Your winner has been returned.','Win a rally of at least eight shots.'],
  ['Full Court Press','Back line. Both corners.','Win with a groundstroke that lands beyond the service line.']],
 ['volley','Kelvin takes pace off the ball with quick hands at net.',
  ['Chef’s Kiss','Served with a side of spin.','Finish with a volley, slice or drop shot.'],
  ['Just a Touch','Please hold the pace.','Win a point after a slice or backhand return.']],
 ['wideFH','Vien steps around the backhand to hook a lefty forehand.',
  ['Boomerang','Wait for it. It bends back.','Win with a topspin forehand.'],
  ['Left Turn','No signal necessary.','Win with a forehand across the center line.']],
 ['bh','Andy recovers early and blocks back big serves under pressure.',
  ['Break Room','That serve deserved a longer break.','Win a return point in the first four shots.'],
  ['On the Clock','Right place. Early again.','Win a rally after a volley or backhand block.']],
 ['serve','Lucas goes airborne on the serve and brings the heat on the next ball.',
  ['Frequent Flyer','Cleared for takeoff.','Ace an opponent or win in three shots off a 105+ mph serve.'],
  ['Plus One','The follow-up was included.','Win a service point with the first shot after the return.']],
 ['fh','Pranav plants both feet and unloads on either wing.',
  ['No Half Swings','Ball last seen leaving the strings.','Hit a winning drive at 60 mph or faster.'],
  ['Heavy Delivery','Two hands recommended.','Win after a drive over 60 mph forces an immediate miss.']],
 ['volley','Jefferson splits on contact and jumps on balls through the middle.',
  ['Grand Theft Tennis','That ball was spoken for.','Steal the point with a volley or finish inside the service line.'],
  ['Closing Time','Last call at the service line.','Win after moving inside the service line.']],
 ['slice','Humphrey lets go with his guide hand and knifes a one-handed backhand.',
  ['One Hand Only','Other hand’s on vacation.','Win with a backhand drive or backhand slice.'],
  ['Wing Change','Just keeping you guessing.','Win a rally after playing both wings.']],
 ['bh','Lance takes a rising ball early and opens the short angle with one hand.',
  ['Geometry Class','That angle was acute.','Win with a crosscourt one-handed backhand.'],
  ['Return Address','No delivery window needed.','Win a point after returning serve.']]
]
export const moments=themes.map(([clip,cue,...pair],id)=>({
 clip,cue,pair:pair.map(([title,line,goal],index)=>({title,line,goal,id,key:id*2+index}))
}))

// Keep a short record of who did what. A teammate never takes credit
// for a partner's volley. No random rolls, ball changes, or score edits.
export function noteStroke(p,flight,stroke,last,ball){
 return {slot:p.slot,shot:flight.shot,stroke,volley:stroke==='volley'||!!flight.contact?.driveVolley,wing:p.swing.wing,mph:flight.mph,
  cross:flight.x0*flight.x1<0,depth:Math.abs(flight.z1),y:ball.y,net:Math.abs(p.z)<6.41,incoming:last?.shot,pace:last?.mph??0}
}

export function readPoint(m,winner,why,f){
 if(m.drill||m.opts.moments===false||!m.plays?.length)return null
 const hits=m.plays,n=hits.length,end=hits[n-1],prev=hits[n-2],striker=m.actors[end.slot]
 const won=striker.side===winner
 const drive=end.stroke==='forehand'||end.stroke==='backhand'
 const fh=end.wing===1,returned=end.incoming==='serve',volley=end.volley||end.stroke==='volley'
 const pick=[]
 if(f.serve&&!won)return null
 for(const p of m.actors){
  if(p.side!==winner)continue
  const attack=won&&p===striker
  const shots=hits.filter(h=>h.slot===p.slot&&h.shot!=='serve')
  const hit=(test)=>shots.some(test)
  const back=hit(h=>h.wing<0&&h.stroke==='backhand')
  const served=hits[0].slot===p.slot&&hits[0].shot==='serve'
  const answer=hit(h=>h.incoming==='serve')
  const forced=!won&&prev?.slot===p.slot
  const award=(idx,condition,priority=4)=>{
   const entry=moments[p.d.i].pair[idx]
   if(condition&&!m.momentKeys?.has(entry.key))pick.push({...entry,slot:p.slot,priority})
  }
  switch(p.d.i){
   case 0:
    award(0,hit(h=>h.incoming==='drop'||h.net),6)
    award(1,back&&(attack||forced))
    break
   case 1:
    award(0,attack&&(returned||end.pace>=65),6)
    award(1,attack&&drive&&n<5)
    break
   case 2:
    award(0,attack&&drive&&(!fh||end.shot==='flat'))
    award(1,back&&n>=6,5)
    break
   case 3:
    award(0,n>=8&&shots.length>=2,7)
    award(1,attack&&drive&&end.depth>6.4)
    break
   case 4:
    award(0,attack&&(volley||end.stroke==='slice'),6)
    award(1,hit(h=>h.shot==='slice'||h.incoming==='serve'&&h.wing<0))
    break
   case 5:
    award(0,attack&&end.stroke==='forehand'&&end.shot==='top',5)
    award(1,attack&&end.stroke==='forehand'&&end.cross)
    break
   case 6:
    award(0,answer&&n<=4,5)
    award(1,back||hit(h=>h.volley||h.stroke==='volley'))
    break
   case 7:
    award(0,served&&attack&&(n===1||n===3&&hits[0].mph>=105),6)
    award(1,served&&attack&&n===3)
    break
   case 8:
    award(0,attack&&drive&&end.mph>=60,6)
    award(1,forced&&prev.mph>60&&['backhand','forehand'].includes(prev.stroke))
    break
   case 9:
    award(0,attack&&(volley||end.net),6)
    award(1,hit(h=>h.net))
    break
   case 11:
    award(0,attack&&!fh&&drive&&end.cross,6)
    award(1,answer)
    break
   case 10:
    award(0,attack&&!fh&&(drive||end.stroke==='slice'),6)
    award(1,hit(h=>h.wing===1)&&hit(h=>h.wing<0))
    break
  }
 }
 // Prefer the more specific play when two players qualify at once.
 return pick.sort((a,b)=>b.priority-a.priority||a.key-b.key)[0]||null
}
