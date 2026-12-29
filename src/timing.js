// Seconds before impact, except the serve threshold (fraction of the toss).
export const CLEAN_RELEASE=.205, LATE_RELEASE=.085, LATE_HIT=.093, SERVE_MARK=.73
export const RALLY_METER=.82
// Green means a command can be played now, including a single tap.
// A remote device sees a buffered frame. Give it an earlier cue without
// extending the physical reach or backdating an input on the server.
export const releaseWindow=m=>m.opts?.guided?.325:CLEAN_RELEASE
export const cueWindow=m=>releaseWindow(m)+(m.opts?.connected?Math.min(.156,Math.max(0,m.inputLead||0)):0)
export function returnOpen(m,p){
 return !!p?.plan&&m.indicator>=-LATE_HIT&&(p.z-m.ball.z)*p.side>=-.175
}
// A companion input crosses a second connection. Give the *visual cue*
// enough lead for a short gesture to complete. Physics still judges contact.
export function padLead(m,lag=0,otherLag=0){
 const transit=Math.min(.16,(Math.min(lag,260)+Math.min(otherLag,260))*.0005)
 return Math.min(.6,Math.max(.362,cueWindow(m)+.093)+transit)
}
// One presentation clock for the game screen, its captions and the phone.
// Neither this clock nor either link's delay is used by the simulation.
export function phoneCue(m,lag=0,otherLag=0){
 const transit=.0005*(Math.min(260,lag||0)+Math.min(260,otherLag||0))
 const lead=Math.min(.182,.085+transit)
 const serve=SERVE_MARK-lead/(m?.duration||1)
 const rally=padLead(m,lag||0,otherLag||0)
 return {serve,rally}
}
export function swingCue(m,cue){
 if(m.serving===m.me&&m.phase==='toss'){
  if(m.serveBoost)return 'SET'
  return m.serveStep>=(cue?.serve??SERVE_MARK)?'CONTACT':''
 }
 const p=m.me
 if(m.phase!=='live'||m.active!==p||!returnOpen(m,p)||m.indicator>=(cue?.rally??cueWindow(m))||m.indicator<0)return ''
 return !p.charge?'SWING':p.charge.held?'RELEASE':'SET'
}
