import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
// Opt in on the Mac only. The OS client has no identity or agent access.
// We pin the provider's published ED25519 fingerprint in verify-localhost.sh.
export function readBackupAddress(log){
 return log.match(/https:\/\/[a-z0-9-]{8,63}\.(?:[a-z0-9-]{2,12}\.)?lhr\.life(?=[\s/]|$)/i)?.[0]
}
export function openBackup(local,ended){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(local))throw Error('Local game server required')
 return new Promise((resolve,reject)=>{
  const port=new URL(local).port
  const ask=fileURLToPath(new URL('./verify-localhost.sh',import.meta.url))
  const proc=spawn('/usr/bin/ssh',['-F','/dev/null','-T','-o','HostKeyAlgorithms=ssh-ed25519','-o','StrictHostKeyChecking=ask','-o','UserKnownHostsFile=/dev/null','-o','GlobalKnownHostsFile=/dev/null','-o','IdentityAgent=none','-o','IdentityFile=none','-o','PubkeyAuthentication=no','-o','PasswordAuthentication=no','-o','KbdInteractiveAuthentication=no','-o','ExitOnForwardFailure=yes','-o','ConnectTimeout=12','-o','ServerAliveInterval=20','-R','80:127.0.0.1:'+port,'nokey@localhost.run'],{env:{SSH_ASKPASS_REQUIRE:'force',SSH_ASKPASS:ask,DISPLAY:'localhost:0',PATH:'/usr/bin:/bin'},stdio:['ignore','pipe','pipe']})
  let log='',live=false,closed=false
  const stop=()=>{
   if(closed)return
   closed=true;clearTimeout(timer)
   if(proc.exitCode==null&&proc.signalCode==null)proc.kill('SIGTERM')
  }
  const fail=msg=>{if(closed)return;stop();if(live)ended();else reject(Error(msg))}
  const timer=setTimeout(()=>fail('Could not open the backup relay.'),24000)
  const read=buf=>{
   if(live||closed)return
   log=(log+buf.toString()).slice(-9000).replace(/\x1b\[[\d;]*m/g,'')
   const origin=readBackupAddress(log)
   if(!origin)return
   live=true;clearTimeout(timer);log=''
   resolve({origin,stop})
  }
  proc.stdout.on('data',read);proc.stderr.on('data',read)
  proc.once('error',()=>fail('Could not launch the system client.'))
  proc.once('exit',code=>fail('Service unavailable ('+code+'). '+(log.match(/Connection refused|Connection closed|Operation timed out|Host key verification failed|Connection timed out|Permission denied|Could not resolve hostname|Connection reset|No route to host/i)?.[0]||'Unknown response')))
 })
}
