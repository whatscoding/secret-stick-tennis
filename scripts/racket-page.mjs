// Independent entry point. A phone never downloads the game or its player artwork.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
export async function racketPage(online){
 const js=(await build({entryPoints:['src/phone.js'],platform:'browser',bundle:true,write:false,format:'iife',target:'es2020',minify:true,legalComments:'none',define:{PAD_ORIGIN:JSON.stringify(online)}})).outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
 const data=(path,mime)=>'data:'+mime+';base64,'+readFileSync('assets/'+path).toString('base64')
 const html=readFileSync('src/phone.html','utf8').replace('/*GAME*/',data('fonts/game.woff2','font/woff2')).replace('/*BODY*/',data('fonts/body.woff2','font/woff2')).replace('/*LOGO*/',data('logo.svg','image/svg+xml')).replace('/*CLIENT*/',()=>js)
 return {html,hash:createHash('sha256').update(js).digest('base64')}
}
