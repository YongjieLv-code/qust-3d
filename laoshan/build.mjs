import {campusSource,writeOffline} from '../shared/campus-page.mjs'
import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8')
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
const source=campusSource('laoshan')
const r=await build({stdin:{contents:source,resolveDir:process.cwd(),sourcefile:'laoshan.js'},bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'none'})
writeOffline('laoshan',r.outputFiles[0].text)
