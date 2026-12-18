import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
fs.mkdirSync('shots',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const url=pathToFileURL('青岛科技大学崂山校区.html').href
const failures=[],remote=[]
async function start(phone=false){
 const page=await b.newPage({viewport:phone?{width:390,height:844}:{width:1350,height:840},hasTouch:phone,isMobile:phone,offline:true})
 page.on('pageerror',e=>{failures.push(e.message);console.log('ERROR',e.stack?.slice(0,800))})
 page.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.type(),e.text().slice(0,300))})
 page.on('request',r=>{if(r.url().startsWith('http'))remote.push(r.url())})
 await page.goto(url)
 await page.waitForSelector('#loader',{state:'detached',timeout:35000})
 return page
}
const shot=async(p,name)=>{await p.screenshot({path:'shots/'+name+'.jpg',quality:91,timeout:40000});console.log(name)}
try{
 const p=await start()

 const wp=async()=>{
  await p.keyboard.press('m');await p.waitForSelector('#atlas[open]')
  const pose=await p.evaluate(()=>document.querySelector('#site>g:last-child').getAttribute('transform'))
  await p.locator('#atlasClose').click()
  return pose.match(/[-.\d]+/g).slice(0,2).map(Number)
 }
 await p.locator('#walkMode').click()
 const initial=await wp()
 if(!process.argv.includes('--spawns-only')){
 await p.keyboard.down('Shift');await p.keyboard.down('w')
 const progress=[]
 for(let i=0;i<9;i++){
  await p.waitForTimeout(6000)
  await p.keyboard.up('w');await p.keyboard.up('Shift')
  const pos=await wp();console.log('route',i,pos);progress.push(pos)
  if(i===2||i===3||i===6||i===8)await shot(p,'approach-'+i)
  if(pos[0]<271)break
  await p.keyboard.down('Shift');await p.keyboard.down('w')
 }
 await p.keyboard.up('w');await p.keyboard.up('Shift')
 const last=progress.at(-1)
 assert.ok(last[0]<323&&last[0]>241,'Expected to reach the Mingde atrium via the library steps')
 assert.ok(Math.abs(last[1]-initial[1])<.01)
 await p.keyboard.press('r');assert.deepEqual(await wp(),initial)
 }
 for(let n=0;n<16;n++){
  await p.keyboard.press('m')
  await p.locator('[data-key="'+n+'"]').click()
  const spawn=await wp()
  await p.keyboard.down('w');await p.waitForTimeout(2250);await p.keyboard.up('w')
  const after=await wp()
  const d=Math.hypot(after[0]-spawn[0],after[1]-spawn[1])
  console.log('spawn',n,spawn,d)
  assert.ok(d>.06,'obstructed spawn '+n)
 }
 assert.deepEqual(remote,[]);assert.deepEqual(failures,[])
 console.log(process.argv.includes('--spawns-only')?'PASS: all 16 atlas points and movement':'PASS: main route, reset, all 16 atlas points and movement')
}finally{await b.close()}
