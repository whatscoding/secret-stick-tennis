import {readFileSync as read,readdirSync as list} from 'node:fs'
export const toData=(file,type)=>'data:'+type+';base64,'+read(file).toString('base64')
export function library(sounds=true){
 const records={}
 for(const [dir,suffix,mime] of [['art','webp','image/webp'],['music','mp3','audio/mpeg']]){
  if(!sounds&&dir==='music')continue
  for(let f of list('assets/'+dir)){
   if(f.startsWith('encore'))continue
   if(!(f!=='sidelineCels.webp'&&/(Cels|intense[0-9]+)\.webp$/.test(f))&&!['victorArt.webp','victorCels.webp','stands.mp3','riverview.webp','mcguire.webp','encinal.webp'].includes(f)&&f.endsWith('.'+suffix))records[f==='victorCourt.webp'?'victorArt':f.split('.')[0]]=toData('assets/'+dir+'/'+f,mime)
  }
 }
 return 'globalThis.GAME_ASSETS='+JSON.stringify(records)+';'
}
