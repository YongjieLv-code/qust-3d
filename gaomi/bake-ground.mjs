import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import fs from 'node:fs'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',console.error)
 page.on('console',msg=>console.log(msg.text().slice(0,240)))
 const src=fs.readFileSync('campus.js','utf8')
 const entry=src.slice(0,src.indexOf('const groundTex='))+src.slice(src.indexOf('function segmentDistance('),src.indexOf('// A short surface-dependent'))
 const bake=entry.replace('const bakeGround=false','const bakeGround=true').replaceAll('__SKY__',fs.readFileSync('../shared/sky.webp').toString('base64'))+"\nlet lastPose=[];window.result=G.canvas.toDataURL('image/webp',.93)"
 const {outputFiles}=await build({stdin:{contents:bake,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})
 await page.setContent('<canvas id="world"></canvas>')
 await page.addScriptTag({content:outputFiles[0].text})
 const payload=await page.evaluate(()=>window.result)
 fs.writeFileSync('ground.webp',Buffer.from(payload.split(',')[1],'base64'))
}finally{await browser.close()}
