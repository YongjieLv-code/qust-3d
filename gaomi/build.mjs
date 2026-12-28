import {campusSource,writeOffline} from '../shared/campus-page.mjs'
import {fileURLToPath} from 'node:url'
import {build} from "esbuild"
import fs from "node:fs"
import sharp from 'sharp'
import {studentFiles} from '../shared/student-files.mjs'
import {gunzipSync} from 'node:zlib'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const embed=(id,data)=>'<script type="application/octet-stream" id="'+id+'">'+data.toString('base64')+'</script>'
const ground=fs.readFileSync('ground.webp')
await sharp(ground).resize(2048).webp({quality:84,effort:5}).toFile('ground-lite.webp')
const offline=embed('groundData',ground)+studentFiles.map(file=>{
 const src='../shared/models/optimized/'+file
 const compressed=fs.readFileSync(src+'.gz')
 if(!gunzipSync(compressed).equals(fs.readFileSync(src)))throw Error('Mismatched student model: '+file)
 return embed(file,compressed)
}).join('')
fs.writeFileSync('campus.js',campusSource('gaomi'))
const r=await build({absWorkingDir:process.cwd(),entryPoints:['campus.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
writeOffline('gaomi',r.outputFiles[0].text,offline)
