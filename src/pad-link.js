// Use the game's existing short-lived setup ticket. A distinct WebSocket
// protocol and room namespace isolate controllers from seats and voice.
export class PadLink{
 constructor(online,id,receive,close){
  this.receive=receive;this.close=close
  this.timeout=setTimeout(()=>this.stop(),11800)
  this.abort=new AbortController()
  this.open(online,id).catch(()=>this.stop())
 }
 async open(origin,id){
  const res=await fetch(origin.ticket,{method:'POST',body:id||'new',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:this.abort.signal})
  if(!res.ok)throw Error()
  const pass=await res.text()
  if(this.ended)return
  const ws=this.ws=new WebSocket(origin.socket,['sst-stick',pass])
  ws.onmessage=e=>{
   if(this.ended)return
   const a=JSON.parse(e.data)
   if(a[0]==='pong'){this.lag=Math.round(performance.now()-a[1]);this.last=performance.now()}
   else this.receive(a)
  }
  ws.onopen=()=>{
   if(this.ended){ws.close();return}
   clearTimeout(this.timeout)
   this.last=performance.now()
   const ping=()=>{
    if(performance.now()-this.last>17900){this.stop();return}
    this.send(['ping',Math.round(performance.now())])
   }
   this.heart=setInterval(ping,4100);ping()
  }
  ws.onclose=ws.onerror=()=>this.stop()
 }
 send(a){
  const socket=this.ws
  if(socket?.readyState!==1||this.ended)return false
  if(socket.bufferedAmount>12000){this.stop();return false}
  socket.send(JSON.stringify(a))
  return true
 }
 stop(silent=false){
  if(this.ended)return
  this.ended=true;this.abort.abort()
  clearTimeout(this.timeout);clearInterval(this.heart)
  this.ws?.close()
  if(!silent)this.close()
 }
}
