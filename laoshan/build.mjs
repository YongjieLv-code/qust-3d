import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {packElevationFile} from '../shared/pack-elevation.mjs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8'), b64=p=>fs.readFileSync(p).toString('base64')
// Check model coverage after regenerating the map or editing the facade table.
const plan=JSON.parse(read('plan.json')),facades=JSON.parse(read('facades.json'))
const kinds=['library','ring','hall','arts','dorm','food','study']
for(const id of new Set([...Object.keys(plan),...Object.keys(facades)])){
 const cfg=facades[id]
 if(Boolean(cfg)!==kinds.includes(plan[id]?.kind))throw new Error('Unmatched facade '+id)
 if(!cfg)continue
 if(!Number.isInteger(cfg.floors)||cfg.floors<1||!(cfg.floorHeight>0&&cfg.bay>0)||!cfg.source)
  throw new Error('Invalid facade parameters '+id)
 if(cfg.family==='eastLab'&&(cfg.floors!==6||plan[id].h!==6))throw new Error('D block storeys '+id)
}
const skySrc=JSON.stringify('data:image/webp;base64,'+b64('../shared/sky.webp'))
const source=['base','terrain','library','buildings','axis','place','facades','landscape','navigation','light','views','input','atlas','../shared/gestures','walk','../shared/walk-controls','../shared/photos']
 .map(x=>read(x+'.part')).join('\n')
 .replace('__ELEV__',()=>packElevationFile('elevation.json'))
 .replace('__SKY_SRC__',()=>skySrc)
 .replace('__CROWNS__', JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+b64('../shared/crown'+i+'.webp'))))
const r=await build({stdin:{contents:source,resolveDir:process.cwd(),sourcefile:'laoshan.js'},bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
const output=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__WALK__',()=>read('../shared/walk-ui.html').replaceAll('明镜湖畔','松岭路东门')).replace('__STYLE__',()=>read('../shared/style.css')+'\n'+read('laoshan.css')+read('../shared/photos.css')).replaceAll('__ICON__',b64('../shared/icon.png')).replace('__LOGO__',b64('../shared/logo.png')).replace('__JS__',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('__LICENSE__',read('../node_modules/three/LICENSE'))
if(/__(SKY|SKY_SRC|LOGO|ICON|CROWNS|PHOTOS|WALK|STYLE|JS|LICENSE|ELEV)__/.test(output))throw new Error('Missing inline asset')
fs.writeFileSync('青岛科技大学崂山校区.html',output)
console.log('Built',Buffer.byteLength(output),'bytes')
