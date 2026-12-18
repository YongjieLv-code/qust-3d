import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const page=await b.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',console.error)
page.on('console',e=>{if(e.type()==='error')console.error(e.text())})
await page.context().setOffline(true)
for(const file of (process.argv[2]==='compare'?['archive/室外更新版.html','高密校区·实景比例版.html']:[process.argv[2]||'高密校区·实景比例版.html'])){
 const start=Date.now()
 await page.goto(pathToFileURL(file).href)
 await page.waitForSelector('#loader',{state:'detached',timeout:45000})
 console.log(file,'ready',Date.now()-start)
 console.log(await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 await page.click('#walkMode')
 const wait=t=>page.waitForTimeout(t)
 for(let id of ['lake',0,3779,'orbit']){
  if(id==='orbit'){await page.keyboard.press('p');await page.click('#play');await wait(1550)}
  else{
   if(id!=='lake'){await page.keyboard.press('m');await page.locator('[data-key="'+id+'"]').click()}
   await wait(400);await page.keyboard.down('w')
  }
  const r=await page.evaluate(async()=>{
   const stamps=[],widths=[]
   const first=await new Promise(requestAnimationFrame)
   let last=first
   while(last-first<3700){const now=await new Promise(requestAnimationFrame);if(last-first>=600){stamps.push(now-last);widths.push(document.querySelector('#world').width)}last=now}
   stamps.sort((a,b)=>a-b)
   return {fps:Math.round(stamps.length*10000/stamps.reduce((a,b)=>a+b))/10,p95ms:+stamps[Math.floor(stamps.length*.95)].toFixed(2),over40:stamps.filter(t=>t>40).length,avgWidth:Math.round(widths.reduce((a,b)=>a+b)/widths.length)}
  })
  await page.keyboard.up('w');console.log(id,r)
 }
}
}finally{await b.close()}
