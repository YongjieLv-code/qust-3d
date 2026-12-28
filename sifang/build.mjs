import {campusSource,writeOffline} from '../shared/campus-page.mjs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const source=campusSource('sifang')
const r=await build({stdin:{contents:source,resolveDir:process.cwd(),sourcefile:'sifang.js'},bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
writeOffline('sifang',r.outputFiles[0].text)
