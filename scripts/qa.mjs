// Run with node scripts/build.mjs --testing first. No player data leaves the browser.
import {roster} from '../src/roster.js'
import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import {existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['scripts/build.mjs','--testing'])
const b=await browser()
const errors=[]
let page
const fresh=async(opts={})=>{
 const target=await b.newPage({viewport:{width:1320,height:782},...opts})
 target.setDefaultTimeout(6700)
 target.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 target.on('console',e=>{if(e.type()==='error'||e.type()==='warning'&&!/stall|software WebGL/.test(e.text()))errors.push(e.text().slice(0,200))})
 target.on('request',r=>{if(r.url().startsWith('http'))errors.push('network request '+r.url().slice(0,75))})
 target.on('dialog',async d=>{errors.push('unexpected dialog');await d.dismiss()})
 await target.addInitScript(()=>{
  // Fix only random seeds. Every shot still has to be played on the court.
  let s=1701
  Math.random=()=>{s=Math.imul(1664525,s)+1013904223|0;return (s>>>0)/4294967296}
 })
 await target.goto(pathToFileURL('qa/test.html').href)
 await target.waitForFunction(()=>window.SST)
 page=target
 await driver()
}
async function driver(){
 await page.evaluate(()=>{
  const a=window.SST;a.controlled=true
  window.advance=(n,end)=>{
   const m=a.match
   for(let j=0;j<n&&a.playing;j++){
    if(end&&m.phase===end)break
    a.step(1/120,false)
   }
   a.step(0)
  }
  window.play=(until='result',skipHuman=false)=>{
   const me=a.match.me,m=a.match
   const key=(k,n,on,human=0)=>{
    const h=a.inputs.hands[human]
    if(h.down.get(k)!==(on?n:undefined)){
     h.set(k,null,false)
     if(on)h.set(k,n,true)
    }
   }
   for(let i=0;i<205000&&a.playing;i++){
    if(until===m.phase||until==='practiceRally'&&m.phase==='break'&&m.rally>=2||until==='firstReturn'&&m.rally>=2||until==='target'&&m.practice.attempts>0)break
    if(m.phase==='break'||m.phase==='fault'){if(m.timer>.38)m.skip()}
    for(let p of m.actors){
     if(p.human<0)continue
     const serve=m.serving===p&&(m.phase==='serve'||m.phase==='toss'&&m.serveStep<.846)
     const can=(m.drill!=='rally'||m.rally<10)&&m.phase==='live'&&!m.freeze&&!m.cut&&m.active===p&&p.plan&&m.indicator>.055&&(!skipHuman||p.human===1)
     const kind=serve?(m.drill&&m.drill!=='serve'?'top':'flat'):'top'
     const other=m.actors[p.side>0?1:0]
     const left=m.drill==='serve'?m.target.x<0:other.x>=0
     const aim=can||serve&&(!m.drill||m.drill==='serve')
     key('testL','left',aim&&left,p.human)
     key('testR','right',aim&&!left,p.human)
     key('testS',kind,can||serve,p.human)
     key('testQ','ignite',!skipHuman&&p.stars===5&&!p.armed,p.human)
    }
    a.step(1/120,false)
   }
   if(m.phase==='break'&&m.timer<.45){a.view.sparks=[];a.view.pulses=[];advance(66)}
   a.step(0)
   return {page:a.page,phase:m.phase,score:m.score.pts,attempts:m.practice.attempts,winner:m.winner,hits:m.rally,stats:m.stats.map(t=>[t.hits,t.perfect]),stage:m.opts.stage}
  }
 })
}
const el=id=>page.locator(':is(#panel:not([hidden]), #screen:not([inert])) [data-do="'+id+'"]:visible').first()
const click=async(...ids)=>{for(const id of ids)await el(id).click()}
const st=async expr=>page.evaluate(s=>(new Function('return SST.'+s))(),expr)
const press=code=>page.keyboard.press(code)
const snap=async name=>{
 await page.mouse.move(1,1)
 await page.waitForTimeout(360)
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{SST.step(0);r()})))
 await page.screenshot({path:'qa/test-'+name+'.png'})
}
const begin=async()=>{
 await click('start')
 if(await st('intro'))await press('Space')
 assert.equal(await st('page'),'play')
 assert.equal(await st('intro'),0)
}
const leave=async()=>{
 await press('Escape');await click('leave')
 if(await st('popup')==='leave')await click('leaveNow')
}
const auto=async (...args)=>page.evaluate(a=>play(...a),args)

try{
 await fresh()
 await snap('home')
 await click('settings','pref-motion','detail-2','cam-1','touch-2')
 assert.equal(await st('pref.motion'),false)
 await click('cam-0','pref-motion','close','how','howPage-2')
 await snap('controls')
 await press('Escape');await click('quick')
 const names=await page.locator('.tile[data-player]').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')))
 assert.equal(names.length,roster.length)
 assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b)))
 await click('choose-9','slot-1','choose-8','slot-0','profile','bio-2')
 assert.ok(await page.locator('.scout').count()>0)
 await click('lab','compare','contact')
 await snap('comparison')
 await click('close','close')
 await click('arena','court-0','options','format-quick')
 await snap('options')
 await click('close')
 await snap('select')
 await begin()
 await snap('scu')
 await press('Space')
 await page.evaluate(()=>advance(45))
 assert.equal(await st('match.phase'),'toss')
 await snap('toss')
 await press('Escape')
 assert.equal(await st('popup'),'pause')
 const clock=await st('match.clock')
 await page.evaluate(()=>advance(120))
 assert.equal(await st('match.clock'),clock)
 await click('close')
 const first=await auto('break')
 console.log('First point',first)
 await snap('point')
 assert.equal(first.phase,'break')
 await click('replay');await page.evaluate(()=>{SST.step(.17);SST.step(.17)})
 await press('KeyF')
 assert.equal(await st('view.film.delta'),0)
 await press('ArrowRight');await press('ArrowRight')
 assert.equal((await st('view.film.delta')).toFixed(4),'0.0167')
 await click('replayRate');await press('KeyC')
 assert.equal(await st('view.film.rate'),1)
 await click('skipReplay')
 assert.equal(await st('match.phase'),'break')
 await press('Escape');await click('replay')
 await press('Escape');assert.equal(await st('popup'),'pause')
 await click('close','nextPoint')
 await page.evaluate(()=>SST.step(.01))
 const end=await auto()
 assert.equal(end.page,'result');assert.ok(end.score.includes(5))
 await snap('results')
 const before=await st('save.log.length')
 await click('best')
 assert.equal(await st('replayingFrom'),'result')
 await page.evaluate(()=>{for(let j=0;j<1200&&SST.replaying;j++)SST.step(1/30,false)})
 assert.equal(await st('page'),'result')
 assert.equal(await st('save.log.length'),before)
 await click('rematch')
 if(await st('intro'))await press('Space')
 await press('Escape');await click('restart','restartNow');await press('Enter')
 await leave();await click('records')
 assert.equal(await page.locator('.games>div').count(),1)
 await click('close')
 console.log('Singles, replay, restart, rematch, records passed')
 for(const [i,format] of ['breaker','eleven','team'].entries()){
  const mode=format==='eleven'?'solo':'duo'
  await click('quick')
  assert.equal(await page.locator('[data-do="mode-versus"],[data-do="mode-coop"]').count(),0)
  await click('mode-'+(format==='team'?'team':mode),'arena','court-'+(i+1),'options','opt-alt','close')
  if(format!=='team')await click('scoring','format-'+format,'close')
  if(mode==='duo'){
   await click('slot-2','choose-10','slot-3','random')
   assert.equal(new Set(await st('cfg.players')).size,4)
  }
  await begin();await snap(mode+'-'+format)
  assert.equal(await st('match.opts.format'),format)
  assert.equal(await st('match.actors.length'),i===0?4:2)
  const r=await auto()
  assert.equal(r.page,'result');assert.equal(r.stage,i+1)
  assert.ok(r.stats.every(t=>t[0]>1))
  assert.ok(Math.max(...r.score)>=[7,11,21][i])
  assert.ok(Math.abs(r.score[0]-r.score[1])>=2)
  await snap(mode+'-'+format+'-result')
  console.log(mode,format,r.score,r.stats)
  await click('home')
 }
 await click('training')
 for(const kind of ['rally','serve','target']){
  await click('drill-'+kind)
  await begin()
  assert.equal(await st('match.drill'),kind)
  const out=await auto(kind==='target'?'target':kind==='rally'?'practiceRally':'break')
  if(kind==='rally')assert.ok(out.hits>=2)
  assert.ok(out.attempts>=1,kind)
  assert.equal(await st('match.score.total'),0)
  await snap('practice-'+kind)
  await leave()
  assert.equal(await st('page'),'picker')
 }
 await press('Escape');console.log('Training drills passed')
 await click('cup','choose-6','options','close','start')
 assert.equal(await st('page'),'cup')
 assert.equal(new Set(await st('save.cup.rivals')).size,4)
 assert.ok(!(await st('save.cup.rivals')).includes(6))
 const stages=[]
 for(let i=0;i<4;i++){
  assert.equal(await st('save.cup.round'),i)
  if(i===1){
   await page.reload();await page.waitForFunction(()=>window.SST)
   await driver();await click('cup')
   assert.equal(await st('save.cup.round'),1)
  }
  await snap('round'+i)
  await click('playCup')
  if(await st('intro'))await press('Space')
  if(!i){
   const lost=await auto('result',true)
   assert.equal(lost.winner,-1);assert.equal(await st('save.cup.round'),0)
   await click('rematch');await press('Space')
  }
  let r=await auto()
  for(let n=0;r.winner<0&&n<5;n++){
   await click('rematch');await press('Space');r=await auto()
  }
  assert.equal(r.winner,1)
  stages.push(r.stage)
  if(i<3)await click('cup')
 }
 assert.equal(stages.at(-1),0);assert.equal(new Set(stages).size,4)
 assert.equal(await st('save.cups'),1);assert.equal(await st('save.cup'),null)
 await snap('champion')
 console.log('Cup win, loss, retry, persistence and champion',stages)
 await page.close()
 await fresh({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await snap('phone')
 await click('quick');await snap('phone-grid')
 await begin()
 await snap('phone-court')
 assert.equal(await page.evaluate(()=>SST.swipeOn),true)
 await page.touchscreen.tap(165,420)
 await page.evaluate(()=>advance(48))
 assert.equal(await st('match.phase'),'toss')
 await snap('phone-toss')
 await page.evaluate(()=>advance(290,'live'))
 await page.setViewportSize({width:844,height:390})
 await snap('phone-wide')
 await page.evaluate(()=>advance(250,'live'))
 await click('pause')
 await snap('phone-pause')
 await click('settings','pref-motion','close','close')
 await leave()
 assert.equal(await st('pref.motion'),false)
 console.log('Touch and landscape passed')
 assert.deepEqual(errors,[])
 console.log('All browser checks passed')
} catch (err){
 console.error('Page errors',errors)
 if(page&&!page.isClosed()){
  console.error(await page.evaluate(()=>[SST.page,SST.popup,SST.match?.phase,document.body.innerText.slice(0,360)]))
  await snap('failure')
 }
 throw err
}finally{await b.close()}
