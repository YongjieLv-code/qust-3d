import {fileURLToPath} from 'node:url'
import {build} from "esbuild"
import fs from "node:fs"
import sharp from 'sharp'
import {studentFiles} from '../shared/student-files.mjs'
import {gunzipSync} from 'node:zlib'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>fs.readFileSync(p,"utf8")
const embed=(id,data)=>'<script type="application/octet-stream" id="'+id+'">'+data.toString('base64')+'</script>'
const ground=fs.readFileSync('ground.webp')
await sharp(ground).resize(2048).webp({quality:84,effort:5}).toFile('ground-lite.webp')
const offline=embed('groundData',ground)+studentFiles.map(file=>{
 const src='../shared/models/optimized/'+file
 const compressed=fs.readFileSync(src+'.gz')
 if(!gunzipSync(compressed).equals(fs.readFileSync(src)))throw Error('Mismatched student model: '+file)
 return embed(file,compressed)
}).join('')
const crowns=JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+fs.readFileSync('../shared/crown'+i+'.webp').toString('base64')))
const skySrc=JSON.stringify('data:image/webp;base64,'+fs.readFileSync('../shared/sky.webp').toString('base64'))
fs.writeFileSync('campus.js',['base','ground','water','dorm','architecture','trees','street','exterior','landscape','navigation','light','views','input','atlas','../shared/gestures','walk','../shared/walk-controls','life','../shared/photos'].map(x=>read(x+'.part')).join('\n').replace('__CROWNS__',()=>crowns).replace('__SKY_SRC__',()=>skySrc))
const r=await build({absWorkingDir:process.cwd(),entryPoints:['campus.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
const page=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__WALK__',()=>read('../shared/walk-ui.html')).replace('__STYLE__',()=>read("../shared/style.css")+read('style.css')+read('../shared/photos.css')).replaceAll('__ICON__',fs.readFileSync('../shared/icon.png').toString('base64')).replace('__LOGO__',fs.readFileSync('../shared/logo.png').toString('base64')).replace('__JS__',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('__LICENSE__',read('../node_modules/three/LICENSE'))
const output=page.replace('__OFFLINE__',()=>offline)
if(!page.includes('<!--gaomi-offline-->__OFFLINE__<!--/gaomi-offline-->')||
   /__(SKY|SKY_SRC|LOGO|ICON|CROWNS|PHOTOS|WALK|STYLE|JS|LICENSE|GROUND|OFFLINE)__/.test(output))throw new Error('Missing inline asset')
fs.writeFileSync('高密校区·实景比例版.html',output)
console.log('Built',Buffer.byteLength(output),'bytes')
