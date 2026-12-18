import {chromium} from 'playwright-core'
import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const trees=read('canopy.src'),base=read('base.part')
const program='const mix=(a,b,t)=>a+(b-a)*t,TAU=2*Math.PI,cos=Math.cos,sin=Math.sin,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));'+base.slice(base.indexOf('let seed='),base.indexOf('const tex='))+
trees.slice(trees.indexOf('function canopy'),trees.indexOf(' const t=tex(ctx)'))+
"return ctx.canvas.toDataURL('image/webp',.96)}; window.trees=[0,1,2,3,4].map(canopy);"
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const p=await b.newPage()
 p.on('pageerror',console.error);await p.addScriptTag({content:program})
 const data=await p.evaluate(()=>window.trees)
 for(let i=0;i<data.length;i++)fs.writeFileSync('../shared/crown'+i+'.webp',Buffer.from(data[i].split(',')[1],'base64'))
}finally{await b.close()}


