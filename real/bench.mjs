import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',console.error)
page.on('console',e=>{if(e.type()==='error')console.error(e.text())})
const start=Date.now()
await page.goto(pathToFileURL('高密校区·实景比例版.html').href)
await page.waitForSelector('#loader',{state:'detached',timeout:40000})
console.log('ready',Date.now()-start)
console.log(await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
await page.evaluate(()=>document.querySelector('#play').click())
console.log(await page.evaluate(async()=>{const res=[];let t=performance.now();for(let j=0;j<6;j++){for(let i=0;i<36;i++) await new Promise(requestAnimationFrame);const now=performance.now();res.push([Math.round(36000/(now-t)),document.querySelector('canvas').width]);t=now}return res}))
}finally{await browser.close()}
