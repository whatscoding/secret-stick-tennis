import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync,existsSync} from 'node:fs'
import {build,transform} from 'esbuild'
import {library,toData} from './library.mjs'
import {createHash} from 'node:crypto'
import {reservedServiceGuides} from '../src/serve-takes.js'
const text=f=>read(f,'utf8')
const release=process.argv.includes('--release')
const js=await build({entryPoints:['src/main.js'],bundle:true,platform:'browser',write:false,format:'iife',target:['chrome109','firefox115','safari16.4'],minify:true,legalComments:'none',define:{__TESTING__:process.argv.includes('--testing')?'true':'false'}})
for(const id of Object.keys(reservedServiceGuides)){
 if(js.outputFiles[0].text.includes(id))throw Error('Inactive player data in game bundle')
}
const css=['base','menus','play','intro','touch','studio','park','review','map','friends','posters','finish','finale','pair'].map(n=>text('src/'+n+'.css')).join('\n').replaceAll(/font\((\w+)\)/g,(_,v)=>'url("'+toData('assets/fonts/'+v+'.woff2','font/woff2')+'")')
const style=(await transform(css,{loader:'css',minify:true,target:['chrome109','safari16.4','firefox115']})).code
const data=library()+'globalThis.GAME_ASSETS.logo="'+toData('assets/logo.svg','image/svg+xml')+'";'
const license=['node_modules/three/LICENSE','assets/fonts/barlow.LICENSE','assets/fonts/anton.LICENSE','assets/qrcode.LICENSE'].map(text).join('\n\n').replaceAll('*/','* /')
const source=text('src/index.html')
 .replace('<html lang="en">',tag=>process.argv.includes('--follow')?'<html lang="en" data-camera="follow">':tag)
 .replace('/*CSS*/',()=>style)
 .replace('/*MARK*/',()=>toData('assets/logo.svg','image/svg+xml'))
 .replace('/*LIBRARY*/',()=>data)
 .replace('/*APP*/',()=>js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')+'\n/*!\n'+license+'\n*/')
if(process.argv.includes('--testing'))mkdirSync('qa',{recursive:true})
const file=process.argv.includes('--testing')?'qa/test.html':'index.html'
write(file,source)
if(release){
 if(file!=='index.html')throw new Error('Cannot package the test hook')
 copyFileSync(file,'Secret Stick Tennis.html')
}
console.log(file,(Buffer.byteLength(source)/1048576).toFixed(2)+' MiB',createHash('sha256').update(source).digest('hex').slice(0,20))
