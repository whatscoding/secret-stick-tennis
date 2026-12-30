import {browser} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const b=await browser()
const dir='qa/market/'+(process.env.SST_WEBKIT==='1'?'webkit':'chrome')
mkdirSync(dir,{recursive:true})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:1366,height:768},hasTouch:true})
 await p.context().setOffline(true)
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,380))})
 p.on('console',e=>{if(e.type()==='error'){console.log(e.text().slice(0,900));errors.push(e.text().slice(0,220))}})
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url().slice(0,68))})
 p.setDefaultTimeout(6500)
 await p.goto(pathToFileURL('qa/test.html').href+'?court=99')
 await p.waitForFunction(()=>window.SST)
 const tap=cmd=>p.locator('button[data-do="'+cmd+'"]:visible').last().click()
 const checkStorefront=async()=>{
  // The lettering occupies the middle 58% of the 1280×528 art.
  // Leave clearance on both sides and keep the crest above it visible.
  const vista=await p.locator('.market-card .vista').boundingBox()
  assert(vista&&vista.width/vista.height>=1.54&&vista.width/vista.height<=5.95,
   'Cropped Milpitas storefront at '+JSON.stringify(p.viewportSize()))
 }
 const snap=async (name,wide=904)=>{
  const buf=await p.screenshot({type:'png',path:dir+'/'+name+'.png'})
  await sharp(buf).resize({width:wide,withoutEnlargement:true}).jpeg({quality:87}).toFile(dir+'/'+name+'.jpg')
 }
 const size=async (w,h)=>{await p.setViewportSize({width:w,height:h});await p.waitForTimeout(160)}
 await p.addStyleTag({content:'#curtain{display:none!important}*{animation:none!important;transition:none!important}'})
 await p.mouse.click(2,4)
 const open=await p.evaluate(()=>{const a=SST;a.controlled=true;a.pref.motion=true;a.audio.unlock();return [a.page,a.cfg.stage]})
 assert.deepEqual(open,['picker',4])
 assert.equal(await p.locator('.thumbCourt.market-badge path').count(),14)
 await tap('arena');await checkStorefront();await snap('picker')
 await tap('court-4')
 await p.evaluate(()=>{const a=SST;a.pref.cam=3;a.begin({...a.cfg,mode:'solo',players:[8,3,5,1]});a.action('skipIntro');a.step(.023)})
 await p.waitForFunction(()=>SST.audio.market?.loop?.buffer&&SST.audio.market.announcements)
 const sound=await p.evaluate(()=>{
  const a=SST.audio,m=a.market
  const before=m.index
  m.due=0
  m.tick('live')
  a.speech(true);m.tick('serve');a.speech(false)
  a.pref.announcements=false;m.tick('break');a.pref.announcements=true
  a.pref.mute=true;m.tick('serve');a.pref.mute=false
  const gated=m.index===before
  m.tick('serve')
  const spoke=m.index===before+1&&m.voices.length===2&&m.due-m.ctx.currentTime>40
  m.tick('break')
  const once=m.index===before+1
  return {gated,spoke,once,loop:m.loop.loop,music:m.loop.loopEnd-m.loop.loopStart,pa:m.announcements.duration}
 })
 assert.ok(sound.gated&&sound.spoke&&sound.once&&sound.loop&&Math.abs(sound.music-55.2)<.001&&sound.pa>19,JSON.stringify(sound))
 console.log('Speaker decoded, muted and checked against chat and live play',sound)
 const display=await p.evaluate(()=>{
  const a=SST,v=a.view,m=a.match
  const map=v.venue.arena.getObjectByName('Checkout • led').material.map
  const version=map.version
  v.draw(0)
  const unchanged=map.version===version
  m.score.pts[0]++;v.draw(.03)
  const updated=map.version>version
  m.score.pts[0]--;v.draw(.03)
  return unchanged&&updated
 })
 assert.ok(display,'Register updates with the score and skips idle frames')
 await snap('eyes')
 for(const cam of [0,1,2]){
  console.log('View',cam,await p.evaluate(cam=>{
   const a=SST;a.pref.cam=cam;a.view.initial=true;a.view.draw(.08)
   return [a.view.renderer.info.render.calls,a.view.renderer.info.render.triangles,a.view.camera.position.toArray().map(n=>+n.toFixed(2))]
  },cam));await snap('cam'+cam)
 }
 await p.evaluate(()=>SST.action('pause'))
 assert.equal(await p.evaluate(()=>SST.audio.market.voices.length),0)
 await tap('settings');await tap('pref-announcements')
 assert.equal(await p.evaluate(()=>SST.pref.announcements),false)
 await tap('pref-announcements');await tap('close')
 await tap('tour')
 for(const id of [0,1,2,4,5,6]){
  await tap('angle-'+id)
  await p.evaluate(()=>SST.step(.022))
  await snap('tour'+id)
 }
 await tap('close');await tap('close')
 const changed=await p.evaluate(()=>{
  const a=SST
  a.stop();a.begin({...a.cfg,mode:'solo',stage:2});a.action('skipIntro');a.step(.024)
  const m=a.audio.market
  return [a.audio.selected,m.active,m.voices.length,!!m.loop,!!a.view.venue.tour]
 })
 assert.deepEqual(changed,['river',false,0,false,false])
 if(process.argv.includes('--short')){assert.deepEqual(errors,[]);process.exitCode=0}
 else{
  for(const [w,h] of [[390,844],[844,390],[320,568]]){
   await size(w,h)
   await p.evaluate(()=>{const a=SST;a.stop();a.pick('quick')})
   await tap('arena');await checkStorefront();await snap('picker'+w)
   await tap('court-4')
   await p.evaluate(()=>{const a=SST;a.pref.cam=3;a.begin({...a.cfg,mode:'duo',players:[9,2,3,8]});a.action('skipIntro');a.step(.021)})
   await snap('phone'+w)
   await p.evaluate(()=>{SST.pref.cam=0;SST.view.initial=true;SST.view.draw(.05)})
   await snap('follow'+w)
   await p.evaluate(()=>SST.action('pause'))
   await tap('tour');await tap('angle-1');await snap('fish'+w)
   await tap('close');await tap('close')
  }
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
