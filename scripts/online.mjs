import {openBackup,readBackupAddress} from './backup.mjs'
import {desk,openTunnel} from './host.mjs'
import {gzipSync} from 'node:zlib'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {setTimeout as delay} from 'node:timers/promises'
import {Rooms} from './rooms.mjs'
import {execFile} from 'node:child_process'
function localAddress(){
 const network=networkInterfaces()
 for(const iface of new Set(['en0',...Object.keys(network).filter(n=>/^(en|eth|wl|Wi-Fi)/.test(n))])){
  const v=network[iface]?.find(q=>q.family==='IPv4'&&!q.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(q.address))
  if(v)return v.address
 }
 throw new Error('Connect to Wi-Fi or start without --wifi for localhost.')
}
// Probe the invitation from the Mac without downloading the game. A room
// is not created and no microphone or identity data are sent.
export async function checkConnection(url,signal){
 let result='offline'
 for(const wait of [500,2100,4000,7200]){
  if(signal.aborted)break
  let peer
  try{
   await delay(wait,undefined,{signal})
   const head=await fetch(url,{method:'HEAD',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(3800)])})
   if(!head.ok||head.headers.get('x-court-link')!=='ready')continue
   result='socket'
   peer=new WebSocket(url.replace('https:','wss:').replace('http:','ws:')+'live',{origin:new URL(url).origin,handshakeTimeout:4000})
   peer.on('error',()=>{})
   const limited=AbortSignal.any([signal,AbortSignal.timeout(4800)])
   await once(peer,'open',{signal:limited})
   const pong=once(peer,'message',{signal:limited})
   peer.send('{"t":"ping","n":42}')
   const reply=JSON.parse((await pong)[0].toString())
   if(reply.t==='pong'&&reply.n===42)return 'ready'
  }catch(e){
   if(e?.cause?.code==='ENOTFOUND'||e?.cause?.code==='EAI_AGAIN')result='dns'
  }finally{peer?.terminate()}
 }
 return result
}
export async function startServer({port=0,wifi=false,publicOrigin,testing=false,localHost=false,remote=false,control='',stopped=()=>{},backup=false,tunnel=backup?openBackup:openTunnel,probe=checkConnection}={}){
 if(backup&&!remote)throw Error('Select internet play to use the backup.')
 if(remote&&(wifi||testing||publicOrigin))throw Error('Select just one hosting mode.')
 const host=wifi?localAddress():'127.0.0.1'
 const localTLS=testing&&/^https:\/\/127\.0\.0\.1:\d+$/.test(publicOrigin)
 if(publicOrigin&&(wifi||(testing&&!localTLS)||!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(publicOrigin)))throw Error('Use an HTTPS origin on a local reverse proxy.')
 const route=wifi||remote||localTLS?'/'+randomBytes(18).toString('base64url'):'/'
 const local=new URL('../index.html',import.meta.url)
 const game=testing?new URL('../qa/test.html',import.meta.url):existsSync(local)?local:new URL('../Secret Stick Tennis.html',import.meta.url)
 const relay=remote||!!publicOrigin||testing&&!wifi
 const meta='<meta name="sst-match" content="2">'+(relay?'<meta name="sst-relay" content="1">':'')
 const roomPage=readFileSync(game,'utf8').replace('<head>','<head>'+meta)
 const rooms=new Rooms(relay)
 const stopCheck=new AbortController()
 rooms.link=remote?'checking':'local'
 const ws=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false})
 ws.on('connection',peer=>rooms.onClient(peer))
 let pipe,run,ping,closed=false
 const listeners=[]
 async function endpoint(address,requested,invite){
  // Wi-Fi guests get the network URL. The Mac can use its own loopback
  // origin for microphone access, while copying the same guest link.
  const label=remote||publicOrigin?'Internet':wifi?'Wi-Fi':'Local'
  let tags='<meta name="sst-scope" content="'+label+'">'
  if(invite)tags+='<meta name="sst-invite" content="'+invite+'">'
  if(invite&&control)tags+='<meta name="sst-desk" content="'+control+'">'
  const html=Buffer.from(roomPage.replace('<head>','<head>'+tags))
  // Compress once per public game page, never on the simulation tick.
  const compressed=(remote||publicOrigin)&&!invite?gzipSync(html,{level:2}):null
  let origin
  const server=createServer((req,res)=>{
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('X-Frame-Options','DENY')
   res.setHeader('Permissions-Policy','microphone=(self), camera=()')
   res.setHeader('Referrer-Policy','no-referrer')
   if(!origin||req.headers.host!==new URL(origin).host||!['GET','HEAD'].includes(req.method)||req.url!==route){
    res.writeHead(404);res.end();return
   }
   const zip=compressed&&/\bgzip\b/.test(req.headers['accept-encoding']||'')
   const payload=zip?compressed:html
   if(zip)res.setHeader('Content-Encoding','gzip')
   if(compressed)res.setHeader('Vary','Accept-Encoding')
   res.setHeader('X-Court-Link','ready')
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':payload.length})
   res.end(req.method==='GET'?payload:undefined)
  })
  server.on('upgrade',(req,socket,head)=>{
   if(!origin||req.url!==route+'live'||req.headers.host!==new URL(origin).host||req.headers.origin!==origin||ws.clients.size>=128){
    socket.destroy();return
   }
   ws.handleUpgrade(req,socket,head,peer=>{
    ws.emit('connection',peer)
    // A successful HTTP upgrade alone cannot prove traffic flows both ways.
    if(remote&&!invite&&rooms.link!=='ready'){
     peer.once('pong',()=>{if(!closed)rooms.setLink('ready')})
     peer.ping()
    }
   })
  })
  server.listen(requested,address)
  await once(server,'listening')
  listeners.push(server)
  const localOrigin='http://'+address+':'+server.address().port
  if(remote&&!invite){
   try{
    pipe=await tunnel(localOrigin,()=>{if(!closed){close();stopped()}})
    if(typeof pipe.origin!=='string'||(backup?readBackupAddress(pipe.origin)!==pipe.origin:!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(pipe.origin)))throw Error('Unexpected tunnel URL.')
    origin=pipe.origin
   }catch(e){server.close();pipe?.stop();throw e}
  }else origin=!invite&&publicOrigin||localOrigin
  return {server,url:origin+route}
 }
 const {server,url}=await endpoint(host,port)
 let hostUrl=url
 if(wifi||remote||testing&&localHost){
  try{hostUrl=(await endpoint('127.0.0.1',0,url)).url}
  catch(e){server.close();ws.close();pipe?.stop();throw e}
 }
 if(remote)probe(url,stopCheck.signal).then(state=>{
  if(!closed&&rooms.link!=='ready')rooms.setLink(state)
 }).catch(()=>{if(!closed&&rooms.link!=='ready')rooms.setLink('offline')})
 run=setInterval(()=>rooms.tick(performance.now()),5)
 ping=setInterval(()=>{
  const now=performance.now()
  for(const s of ws.clients){
   if(now-s.valid>16000||!s.player&&now-s.began>9000)s.terminate()
   else if(s.readyState===1)s.ping()
  }
 },5000)
 function close(){
  if(closed)return
  closed=true
  stopCheck.abort();pipe?.stop()
  clearInterval(run);clearInterval(ping)
  for(const p of ws.clients)p.terminate()
  ws.close()
  for(const s of listeners){s.close();s.closeAllConnections()}
 }
 return {server,rooms,close,url,hostUrl}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.includes('--host'))await desk(startServer,{open:process.argv.includes('--open')})
 else{
 const wifi=process.argv.includes('--wifi')
 const port=Number(wifi?0:process.env.PORT||process.argv[2]||4147)
 const app=await startServer({port,wifi,publicOrigin:process.env.SST_ORIGIN})
 console.log('Secret Stick Tennis   /   Private matches')
 console.log('Open '+app.hostUrl)
 console.log('Choose Play friends, then copy the room invitation. Control+C stops the server.')
 if(wifi){
  console.log('The page is available on your local network for 60 minutes. Share links only with people you trust.')
  setTimeout(()=>{console.log('Wi-Fi session ended.');app.close()},60*60000).unref()
 }
 if(process.argv.includes('--open')&&process.platform==='darwin')execFile('/usr/bin/open',[app.hostUrl])
 }
}
