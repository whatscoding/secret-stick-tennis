// Server-only short-lived room proof. No signing material in the browser,
// no seat credentials or room identifiers in the HTTP request URL.
const text=new TextEncoder()
const alphabet=/^[\w-]+$/
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('/','_').replaceAll('+','-').replace(/=+$/,'')
const unpack=string=>Uint8Array.from(atob(string.replaceAll('_','/').replaceAll('-','+')),c=>c.charCodeAt(0))
const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)))
const hmac=(secret,op)=>crypto.subtle.importKey('raw',unpack(secret),{name:'HMAC',hash:'SHA-256'},false,[op])
export const roomId=()=>random(18)
export async function joinPass(secret,id,create,now=Date.now()){
 const payload=[create?'new':'join',id,Math.floor(now/1000),random(12)].join('.')
 const signed=await crypto.subtle.sign('HMAC',await hmac(secret,'sign'),text.encode(payload))
 return payload+'.'+b64(signed)
}
export async function validatePass(secret,pass,now=Date.now()){
 if(!secret||typeof pass!=='string'||pass.length>114)return
 const tokens=pass.split('.'),[action,id,time,nonce,sig]=tokens
 if(tokens.length!==5||!['new','join'].includes(action)||!tokens.every(v=>alphabet.test(v))||id.length!==24||nonce.length!==16||sig.length!==43||!/^\d{10}$/.test(time)||Math.abs(now/1000-Number(time))>150)return
 const bytes=unpack(sig)
 if(b64(bytes)!==sig)return
 if(!await crypto.subtle.verify('HMAC',await hmac(secret,'verify'),bytes,text.encode(tokens.slice(0,-1).join('.'))))return
 return {id,create:action==='new',nonce}
}
