import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
mkdirSync('shots',{recursive:true})
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:process.env.GPU!=='0'?['--enable-unsafe-swiftshader']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await b.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>console.log('ERROR',e))
page.on('console',e=>console.log(e.type(),e.text().slice(0,1400)))
await page.goto(pathToFileURL('高密校区·实景比例版.html').href)
await page.waitForSelector('#loader',{state:'detached',timeout:30000})
const shot=async name=>{await page.waitForTimeout(450);await page.screenshot({path:'shots/'+name+'.jpg',quality:91,timeout:35000});console.log(name)}
await shot('first')
if(process.argv.includes('quick'))process.exitCode=0
else{
const wait=async()=>page.evaluate(()=>new Promise(resolve=>{let n=0;function tick(){if(++n>16)resolve();else requestAnimationFrame(tick)}requestAnimationFrame(tick)}))
const go=async n=>{await page.evaluate(n=>document.querySelector('#list').children[n].click(),n);await page.waitForTimeout(1800);await wait()}
await go(1);await shot('library')
await page.locator('#period button').nth(1).click();await shot('sunset')
await page.locator('#period button').nth(2).click();await shot('night')
await page.locator('#period button').nth(0).click()
for(let i of [15,14,13,12,11,6,2,3,4,5,7,8,9,10]){await go(i);await shot('scene'+i)}
await page.setViewportSize({width:390,height:844})
await go(0);await shot('portrait')
}
}finally{await b.close()}

