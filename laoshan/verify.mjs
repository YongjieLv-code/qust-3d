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
 page.on('console',e=>{if(e.type()==='error')failures.push(e.text());if(['error','warning'].includes(e.type()))console.log(e.type(),e.text().slice(0,300))})
 page.on('request',r=>{if(r.url().startsWith('http'))remote.push(r.url())})
 await page.goto(url)
 await page.waitForSelector('#loader',{state:'detached',timeout:35000})
 return page
}
const shot=async(p,name)=>{await p.screenshot({path:'shots/'+name+'.jpg',quality:91,timeout:40000});console.log(name)}
try{
 const p=await start()
 await shot(p,'first')

 const wait=async(page,ms=1950)=>{await page.waitForTimeout(ms);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))}
 const names=await p.locator('#list button').evaluateAll(els=>els.map(e=>e.lastChild.textContent))
 assert.equal(names.length,17)
 if(!process.argv.includes('quick')){
  await p.locator('#mapBtn').click();await shot(p,'atlas')
  await p.locator('[data-key="1"]').click();await wait(p)
  assert.equal(await p.locator('h1').innerText(),names[1])
  await shot(p,'library')
  for(let k of [1,2,0]){
   await p.locator('#period button').nth(k).click()
   await wait(p,230)
   if(k)await shot(p,['day','sunset','night'][k])
  }
  for(let i=2;i<names.length;i++){
   await p.locator('#grid').click()
   await p.locator('#list button').nth(i).click()
   await wait(p)
   assert.equal(await p.locator('h1').innerText(),names[i])
   await shot(p,'stop'+i)
  }
  await p.keyboard.press('ArrowRight');await wait(p)
  assert.equal(await p.locator('h1').innerText(),names[0])
  await p.keyboard.press('Space')
  assert.equal(await p.locator('#play').getAttribute('aria-label'),'暂停导览')
  await p.waitForFunction(s=>document.querySelector('h1').textContent===s,names[1],{timeout:30000})
  await p.keyboard.press('Space')
  assert.equal(await p.locator('#play').getAttribute('aria-label'),'自动导览')
  await p.locator('#grid').click();await p.locator('#list button').first().click();await wait(p)
 }
 await p.locator('#walkMode').click()
 await wait(p,300)
 assert.ok(await p.locator('#walkHud').isVisible())
 await shot(p,'walk')
 await p.keyboard.press('m')
 const at=()=>p.locator('#site g[style*="display"]:has(path)').last().evaluate(e=>e.getAttribute('transform')).catch(()=>null)
 const arrow=()=>p.evaluate(()=>document.querySelector('#site>g:last-child').getAttribute('transform'))
 const startPos=await arrow()
 assert.ok(startPos)
 await p.locator('#atlasClose').click()
 await p.keyboard.down('w');await p.waitForTimeout(1500);await p.keyboard.up('w')
 await p.keyboard.press('m');const endPos=await arrow();assert.notEqual(startPos,endPos)
 console.log('W motion',startPos,endPos)
 await p.locator('[data-key="3"]').click()
 await wait(p,250)
 assert.equal(await p.locator('#walkName').innerText(),names[3])
 await shot(p,'hongyi-walk')
 await p.keyboard.press('2');await p.keyboard.press('3')
 await wait(p,250);await shot(p,'night-walk')
 await p.keyboard.press('1');await p.keyboard.press('p');assert.ok(await p.locator('#walkHud').isHidden())
 await p.close()
 const phone=await start(true);await shot(phone,'portrait')
 await phone.locator('#grid').tap();await shot(phone,'menu')
 await phone.locator('#list button').last().tap();await wait(phone);await shot(phone,'portrait-overview')
 await phone.locator('#walkMode').tap();assert.ok(await phone.locator('#stick').isVisible())
 await wait(phone,350);await shot(phone,'mobile-walk')
 await phone.locator('#walkMap').tap();await shot(phone,'mobile-atlas')
 await phone.locator('[data-key="2"]').tap();await wait(phone,280)
 assert.equal(await phone.locator('#walkName').innerText(),names[2])
 await phone.locator('#leaveWalk').tap();assert.ok(await phone.locator('#walkHud').isHidden())
 assert.deepEqual(remote,[]);assert.deepEqual(failures,[])
 console.log('PASS: offline, navigation, walking, mobile controls and no browser errors.')
}finally{await b.close()}
