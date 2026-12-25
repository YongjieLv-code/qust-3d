import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {packElevationFile} from '../shared/pack-elevation.mjs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8'), b64=p=>fs.readFileSync(p).toString('base64')
const skySrc=JSON.stringify('data:image/webp;base64,'+b64('../shared/sky.webp'))
const source=['base','materials','terrain','buildings','landmarks','landscape','navigation','light','views','input','study','atlas','../shared/gestures','walk','../shared/walk-controls','../shared/photos']
 .map(x=>read(x+'.part')).join('\n')
 .replace('__ELEV__',()=>packElevationFile('elevation.json'))
 .replace('__SKY_SRC__',()=>skySrc)
 .replace('__CROWNS__', JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+b64('../shared/crown'+i+'.webp'))))
const r=await build({stdin:{contents:source,resolveDir:process.cwd(),sourcefile:'sifang.js'},bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
const output=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__WALK__',()=>read('../shared/walk-ui.html').replaceAll('明镜湖畔','郑州路南一门')).replace('__STYLE__',()=>read('../shared/style.css')+'\n'+read('sifang.css')+read('../shared/photos.css')).replaceAll('__ICON__',b64('../shared/icon.png')).replace('__LOGO__',b64('../shared/logo.png')).replace('__JS__',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('__LICENSE__',read('../node_modules/three/LICENSE'))
if(/__(SKY|SKY_SRC|LOGO|ICON|CROWNS|PHOTOS|WALK|STYLE|JS|LICENSE|ELEV)__/.test(output))throw new Error('Missing inline asset')
fs.writeFileSync('青岛科技大学四方校区.html',output)
console.log('Built',Buffer.byteLength(output),'bytes')
