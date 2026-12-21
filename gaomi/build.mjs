import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
import {build} from "esbuild"
import fs from "node:fs"
const read=p=>fs.readFileSync(p,"utf8")
fs.writeFileSync('campus.js',['base','ground','water','dorm','architecture','trees','street','exterior','landscape','navigation','light','views','input','atlas','../shared/gestures','walk','../shared/walk-controls','life'].map(x=>read(x+'.part')).join('\n').replace('__CROWNS__',JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+fs.readFileSync('../shared/crown'+i+'.webp').toString('base64')))))
const r=await build({absWorkingDir:process.cwd(),entryPoints:['campus.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
const page=read('template.html').replace('__WALK__',()=>read('../shared/walk-ui.html')).replace('__STYLE__',()=>read("../shared/style.css")+read('style.css')).replace('__LOGO__',fs.readFileSync('../shared/logo.png').toString('base64')).replace('__JS__',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('__LICENSE__',read('../node_modules/three/LICENSE'))
const output=page.replace('__GROUND__',fs.readFileSync('ground.webp').toString('base64')).replace('__SKY__',fs.readFileSync('../shared/sky.webp').toString('base64'));fs.writeFileSync('高密校区·实景比例版.html',output)
console.log('Built',Buffer.byteLength(output),'bytes')
