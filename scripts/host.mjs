// Mac launcher. The controller has its own loopback-only listener. Neither
// the Wi-Fi server nor the HTTPS relay receives a controller endpoint.
import {createServer} from 'node:http'
import {spawn,execFile} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {once} from 'node:events'
import {hostPage} from './host-page.mjs'
const binary=()=>['/opt/homebrew/bin/cloudflared','/usr/local/bin/cloudflared'].find(p=>existsSync(p))
const nonce=()=>randomBytes(18).toString('base64url')
const install='Install cloudflared on this Mac with Homebrew, or choose the backup under More options.'
const unavailable='The internet link could not start. Check your connection and try again, or use Wi-Fi.'
export function openTunnel(local,ended){
 if(!binary())throw Error(install)
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(local))throw Error('The game must run locally.')
 return new Promise((resolve,reject)=>{
  const cp=spawn(binary(),['tunnel','--no-autoupdate','--metrics','127.0.0.1:0','--url',local],{
   stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:process.env.HOME,TMPDIR:process.env.TMPDIR}
  })
  // Don't print the generated invite, the path, or cloudflared diagnostics.
  let tail='',running=false,done=false
  const timer=setTimeout(()=>{stop();reject(Error(unavailable))},40000)
  function stop(){
   if(done)return
   done=true;clearTimeout(timer)
   if(cp.exitCode==null&&cp.signalCode==null){
    cp.kill('SIGTERM')
    setTimeout(()=>{if(cp.exitCode==null&&cp.signalCode==null)cp.kill('SIGKILL')},2800).unref()
   }
  }
  const accept=b=>{
   if(done||running)return
   tail=(tail+b.toString()).slice(-12288)
   const origin=tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s|\|)/i)?.[0]
   if(!origin||!tail.includes('Registered tunnel connection'))return
   clearTimeout(timer);running=true;tail=''
   resolve({origin,stop})
  }
  cp.stdout.on('data',accept);cp.stderr.on('data',accept)
  cp.once('error',()=>{stop();reject(Error(unavailable))})
  cp.once('exit',()=>{
   if(done)return
   done=true;clearTimeout(timer)
   if(running)ended()
   else reject(Error(unavailable))
  })
 })
}
export async function desk(startServer,{open=false,quiet=false,lifetime=2*3600000}={}){
 const path='/'+nonce()+'/',guard=nonce()
 let active=null,opening=false,deadline=0,mode='',last='',expiry,origin,closed=false,stay
 const assets={}
 for(const [name,type] of [['fonts/body.woff2','font/woff2'],['fonts/game.woff2','font/woff2'],['logo.svg','image/svg+xml'],['art/coverCourt.webp','image/webp']]){
  assets[path+name]=[type,readFileSync(new URL('../assets/'+name,import.meta.url))]
 }
 const page=Buffer.from(hostPage(guard,!!binary()))
 function stop(reason=''){
  clearTimeout(expiry);last=reason
  stay?.kill();stay=null
  const prior=active;active=null;deadline=0;mode=''
  prior?.close()
 }
 function status(){
  const rooms=active?[...active.rooms.all.values()]:[]
  return {mode,link:active?.rooms.link,opening,remaining:Math.max(0,deadline-Date.now()),last,
    rooms:rooms.length,players:rooms.reduce((n,r)=>n+r.seats.filter(s=>s?.peer).length,0),
    url:active?active.hostUrl+'#host':'',canHost:!!binary()}
 }
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'nonce-"+guard+"'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  function respond(type,body,code=200){res.writeHead(code,{'Content-Type':type});res.end(body)}
  const deny=()=>respond('text/plain','Unavailable',404)
  const json=()=>respond('application/json',JSON.stringify(status()))
  if(!origin||req.headers.host!==new URL(origin).host)return deny()
  if(req.method==='GET'){
   if(req.url===path)return respond('text/html; charset=utf-8',page)
   if(req.url===path+'status')return json()
   const asset=assets[req.url]
   if(asset)return respond(...asset)
   return deny()
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-court']!==guard)return deny()
  if(req.url===path+'stop'&&!opening){stop('Hosting stopped. All previous invitations have expired.');return json()}
  if(active||opening)return json()
  const wifi=req.url===path+'wifi'
  const backup=req.url===path+'backup'
  if(!wifi&&!backup&&req.url!==path+'internet')return deny()
  opening=true;last=''
  try{
   const app=await startServer({wifi,backup,remote:!wifi,control:origin+path,stopped:()=>stop('The internet connection closed. Start again for a new invitation.')})
   if(closed){app.close();return deny()}
   active=app;deadline=Date.now()+lifetime;mode=wifi?'Wi-Fi':backup?'Internet · localhost.run':'Internet'
   expiry=setTimeout(()=>stop('Time is up. Start a new session to keep playing.'),lifetime)
   if(open&&process.platform==='darwin'){
    // Sleep prevention lasts only as long as an active hosted match session.
    stay=spawn('/usr/bin/caffeinate',['-i','-w',String(process.pid)],{stdio:'ignore'})
    stay.on('error',()=>{})
   }
  }catch(e){last=wifi?'Connect this Mac to a private Wi-Fi or Ethernet network, then try again.':e.message===install?install:backup?'The backup relay could not start. Try Cloudflare or use Wi-Fi.':unavailable}
  finally{opening=false}
  json()
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 origin='http://127.0.0.1:'+server.address().port
 const url=origin+path
 if(!quiet)console.log('Secret Stick Tennis   /   Host controls\n'+url+'\nKeep this window open. Stop hosting in your browser or press Control+C.')
 if(open&&process.platform==='darwin')execFile('/usr/bin/open',[url])
 const close=()=>{
  if(closed)return
  closed=true;stop()
  for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.off(sig,close)
  server.close();server.closeAllConnections()
 }
 for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,close)
 return {url,close,status}
}
