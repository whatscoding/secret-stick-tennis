// Progressive loader for the open website.
// A hosted build opens the menu first. Offline play never requires this code.
export async function browserStart(manifest){
 const $=id=>document.getElementById(id)
 const opening=$('opening'),label=$('entry-label'),bar=$('entry-progress'),retry=$('entry-retry'),help=$('entry-help'),app=$('app')
 const size=manifest.map(group=>group.reduce((n,f)=>n+f.bytes,0))
 let phase=0,done=0,pending=null,goal=1,failed=false
 const names=['Loading game','Preparing players','Preparing courts']
 const paint=()=>{
  const total=size.slice(0,goal).reduce((x,y)=>x+y,0)
  const value=Math.min(100,Math.floor(done*100/total))
  label.textContent=names[Math.min(phase,names.length-1)]
  $('entry-count').textContent=value+'%'
  bar.style.setProperty('--done',value+'%')
  bar.setAttribute('aria-valuenow',String(value))
 }
 function show(on){
  app.inert=on
  opening.hidden=!on
  if(on)paint()
 }
 const error=(title,hint,again=true)=>{
  failed=true;show(true)
  opening.dataset.error='1'
  label.textContent=title
  help.hidden=false;help.textContent=hint
  retry.hidden=!again
  retry.onclick=()=>location.reload()
  if(again)retry.focus()
 }
 // Legacy game links may contain a key and an optional room id. Keep
 // only the room. The menu is open on every device, with no saved secret.
 const parseRoom=()=>location.hash.match(/^#(?:court=|(?:play=)?[\w-]{43}(?:\.|&court=))([\w-]{24})(?:[&?].*)?$/)?.[1]||''
 const requested=parseRoom()
 const url=id=>location.origin+location.pathname+(id?'#court='+id:'')
 globalThis.gameSite={
  room:requested,url,
  setRoom(id=''){
   this.room=id
   try{history.replaceState(null,'',url(id))}catch{}
  }
 }
 if(location.hash)gameSite.setRoom(requested)
 try{localStorage.removeItem('sst.device.v1')}catch{}
 addEventListener('hashchange',()=>{
  if(parseRoom()!==gameSite.room)location.reload()
  else gameSite.setRoom(gameSite.room)
 })
 const gate=globalThis.courtGate={
  home(){if(!pending&&!failed)show(false)},
  wait(cmd,again){
   if(failed||pending)return true
   const need=cmd==='invitation'?requested?3:0:
    ['quick','training','cup','records'].includes(cmd)?2:
    ['friends','lab','showcase','mix','situation','start','playCup','radio','settings'].includes(cmd)?3:0
   if(phase>=need)return false
   goal=need;pending=again;show(true)
   return true
  }
 }
 show(true)
 if(!globalThis.DecompressionStream)return error('Browser update needed','Open the link in a current version of Safari, Chrome, Firefox or Edge.',false)
 async function read(part){
  const {url,bytes}=part
  for(let i=0;i<3;i++){
   let received=0,timeout
   try{
    const cancel=new AbortController()
    const extend=()=>{clearTimeout(timeout);timeout=setTimeout(()=>cancel.abort(),18000)}
    extend()
    const res=await fetch(url,{signal:cancel.signal,cache:i?'reload':'default',referrerPolicy:'no-referrer',redirect:'error'})
    if(!res.ok)throw Error('Download')
    const reader=res.body.getReader(),out=new Uint8Array(bytes)
    for(;;){
     const {done:end,value}=await reader.read()
     if(end)break
     out.set(value,received);received+=value.length;done+=value.length;extend()
     if(!opening.hidden)paint()
    }
    if(received!==bytes)throw Error('Incomplete')
    return out
   }catch(e){
    done-=received
    if(i===2)throw e
    await new Promise(ok=>setTimeout(ok,i?900:280))
   }finally{clearTimeout(timeout)}
  }
 }
 async function group(parts){
  const pieces=new Array(parts.length)
  let i=0
  const pull=async()=>{
   while(i<parts.length&&!failed){
    const j=i++
    pieces[j]=await read(parts[j])
   }
  }
  await Promise.all(Array.from({length:Math.min(4,parts.length)},pull))
  const packet=new Blob(pieces)
  const content=new Response(packet.stream().pipeThrough(new DecompressionStream('gzip')))
  return JSON.parse(await content.text())
 }
 try{
  globalThis.GAME_ASSETS={}
  for(const parts of manifest){
   const {engine,assets,online}=await group(parts)
   if(online)gameSite.online=online
   Object.assign(GAME_ASSETS,assets)
   phase++
   if(engine){
    // A normal script element executes the packaged game. No eval.
    const url=URL.createObjectURL(new Blob([engine],{type:'text/javascript'}))
    const script=document.createElement('script')
    try{
     await new Promise((ok,no)=>{
      script.onload=ok;script.onerror=no;script.src=url;document.body.append(script)
     })
     if(!gate.loadArt)throw Error('Startup')
    }finally{URL.revokeObjectURL(url);script.remove()}
   }else{
    await Promise.allSettled(gate.loadArt(assets))
    gate.onAssets?.(assets)
   }
   if(pending&&phase>=goal){
    const next=pending;pending=null;show(false);next()
   }
  }
  if(!pending&&!failed)opening.remove()
  delete globalThis.courtGate
 }catch(e){
  error('Loading interrupted','Check your connection and try again.')
 }
}
