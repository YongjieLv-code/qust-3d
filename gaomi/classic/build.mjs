import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
import {build} from "esbuild"
import fs from "node:fs"
const read=p=>fs.readFileSync(p,"utf8")
const r=await build({absWorkingDir:process.cwd(),entryPoints:['campus.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
const page=read('template.html').replace('__STYLE__',()=>read("style.css")).replace('__LOGO__',fs.readFileSync('../../shared/logo.png').toString('base64')).replace('__JS__',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('__LICENSE__',read('../../node_modules/three/LICENSE'))
fs.writeFileSync('青岛科技大学高密校区.html',page)
console.log('Built',Buffer.byteLength(page),'bytes')
