// Capture the actual three-dimensional venue for the court selector.
import {browser} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const b=await browser()
try{
 const p=await b.newPage({viewport:{width:1760,height:726}})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL('qa/test.html').href+'?court=99')
 await p.waitForFunction(()=>window.SST)
 const image=await p.evaluate(()=>{
  const a=SST;a.controlled=true;a.pref.cam=0
  a.begin({...a.cfg,mode:'solo',stage:4})
  const v=a.view,c=v.camera,w=v.world
  for(const obj of w.children)obj.visible=obj===v.venue.arena
  c.position.set(-1.58,2.31,8.126)
  c.lookAt(.11,3.97,-24.7);c.fov=25.9
  c.updateProjectionMatrix();c.updateMatrixWorld(true)
  v.venue.track(c)
  v.renderer.render(w,c)
  return v.canvas.toDataURL('image/png').split(',')[1]
 })
 assert(image.length>10000)
 console.log(await sharp(Buffer.from(image,'base64')).resize(1280).webp({quality:90}).toFile('assets/art/ranch.webp'))
}finally{await b.close()}
