import {chromium,webkit} from 'playwright-core'
import {existsSync} from 'node:fs'
export async function browser({fakeAudio=false}={}) {
 if(process.env.SST_WEBKIT==='1')return webkit.launch({headless:true})
 const candidates=[process.env.CHROME,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].filter(Boolean)
 return chromium.launch({executablePath:candidates.find(existsSync),headless:true,args:[...(fakeAudio?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[]),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--mute-audio']})
}
// Chromium can inject native, simultaneous touches. Playwright WebKit
// has taps only. Feed the same traces into the page's actual pointer
// listeners in WebKit, with per-finger hit testing and capture. This
// checks routing and shot interpretation, not hardware input latency.
export async function touchTrace(page){
 if(page.context().browser().browserType().name()==='chromium'){
  const c=await page.context().newCDPSession(page)
  return (event,points)=>c.send('Input.dispatchTouchEvent',{type:'touch'+event,touchPoints:points})
 }
 console.log('WebKit • simulated touch pointers')
 return (event,points)=>page.evaluate(({event,points})=>{
  const memory=window.__traceFingers??=new Map()
  const capture=Element.prototype.setPointerCapture
  Element.prototype.setPointerCapture=function(id){
   if(memory.has(id))memory.get(id).target=this
   else capture.call(this,id)
  }
  try{
   const send=(kind,info)=>{
    const {x,y,id,primary,target}=info
    const node=target?.isConnected?target:document.elementFromPoint(x,y)
    if(!node)throw new Error('Touch left viewport at '+x+' '+y)
    const ev=new PointerEvent('pointer'+kind,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,
     button:kind==='move'?-1:0,buttons:kind==='down'||kind==='move'?1:0,isPrimary:primary,
     bubbles:true,cancelable:true,composed:true})
    node.dispatchEvent(ev)
   }
   for(const [id,last] of memory){
    if(points.some(p=>p.id===id))continue
    send(event==='Cancel'?'cancel':'up',last)
    memory.delete(id)
   }
   for(const p of points){
    const last=memory.get(p.id)
    if(last&&last.x===p.x&&last.y===p.y)continue
    const point={primary:!memory.size,...last,...p}
    memory.set(p.id,point)
    send(last?'move':'down',point)
   }
  }finally{
   Element.prototype.setPointerCapture=capture
  }
 },{event,points})
}
if(process.argv[1]?.endsWith('browser.mjs')){
 const b=await browser()
 const page=await b.newPage()
 console.log(await page.evaluate(()=>{let gl=document.createElement('canvas').getContext('webgl2');return [navigator.userAgent,gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]}))
 await b.close()
}
