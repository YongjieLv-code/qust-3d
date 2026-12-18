import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
fs.mkdirSync('shots',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const url=pathToFileURL('青岛科技大学四方校区.html').href
const failures=[],remote=[]
async function start(phone=false){
 const page=await b.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,isMobile:phone,offline:true})
 page.on('pageerror',e=>{failures.push(e.message);console.log('ERROR',e.stack?.slice(0,800))})
 page.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.type(),e.text().slice(0,300))})
 page.on('request',r=>{if(r.url().startsWith('http'))remote.push(r.url())})
 await page.goto(url)
 await page.waitForSelector('#loader',{state:'detached',timeout:35000})
 return page
}
const shot=async(p,name)=>{await p.screenshot({path:'shots/'+name+'.jpg',quality:90,timeout:40000});console.log('shot:',name)}
const wait=async(page,ms=1800)=>{await page.waitForTimeout(ms);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))}

try{
 const p=await start()
 await wait(p,400)
 await shot(p,'01-gate')

 const names=await p.locator('#list button').evaluateAll(els=>els.map(e=>e.lastChild.textContent))
 assert.equal(names.length,17)

 // Check header layout
 const headerOk=await p.evaluate(()=>{
  const brand=document.querySelector('.brand').getBoundingClientRect()
  const campus=document.querySelector('#campus').getBoundingClientRect()
  const period=document.querySelector('#period').getBoundingClientRect()
  return brand.right<campus.left-8 && campus.right<period.left-4
 })
 assert.ok(headerOk,'Desktop header has no overlap')

 // Open 2D Atlas
 await p.locator('#mapBtn').click()
 await wait(p,250)
 await shot(p,'atlas')
 await p.locator('[data-key="1"]').click()
 await wait(p)
 assert.equal(await p.locator('h1').innerText(),names[1])
 await shot(p,'02-building1')

 // Visit key stops
 for(const [idx,tag] of [[2,'03-wusi-square'],[4,'05-first-academic'],[7,'08-aixin-pavilion'],[14,'15-stadium'],[16,'17-overview']]){
  await p.locator('#grid').click()
  await p.locator('#list button').nth(idx).click()
  await wait(p)
  assert.equal(await p.locator('h1').innerText(),names[idx])
  await shot(p,tag)
 }

 // Sunset & Night
 await p.locator('#grid').click()
 await p.locator('#list button').nth(1).click()
 await wait(p)
 await p.locator('#period button').nth(1).click();await wait(p,300);await shot(p,'sunset')
 await p.locator('#period button').nth(2).click();await wait(p,300);await shot(p,'night')
 await p.locator('#period button').nth(0).click();await wait(p,250)

 // Walk mode & W motion
 await p.locator('#walkMode').click()
 await wait(p,350)
 assert.ok(await p.locator('#walkHud').isVisible())
 await shot(p,'walk')
 await p.keyboard.press('m')
 const arrow=()=>p.evaluate(()=>document.querySelector('#site>g:last-child').getAttribute('transform'))
 const startPos=await arrow()
 assert.ok(startPos)
 await p.locator('#atlasClose').click()
 await p.keyboard.down('w');await p.waitForTimeout(1200);await p.keyboard.up('w')
 await p.keyboard.press('m');const endPos=await arrow();assert.notEqual(startPos,endPos)
 await p.locator('#atlasClose').click()
 await p.keyboard.press('p')
 assert.ok(await p.locator('#walkHud').isHidden())

 // 3-campus cycle jump: Sifang -> Gaomi -> Laoshan -> Sifang
 await Promise.all([p.waitForNavigation(),p.locator('#campus a').first().click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('高密校区'))

 await Promise.all([p.waitForNavigation(),p.locator('#campus a').first().click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('崂山校区'))

 await Promise.all([p.waitForNavigation(),p.locator('#campus a').nth(1).click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('四方校区'))

 await p.close()

 // Mobile layout check
 const phone=await start(true)
 await wait(phone,350)
 await shot(phone,'portrait')
 const mobileOk=await phone.evaluate(()=>{
  const brand=document.querySelector('.brand').getBoundingClientRect()
  const campus=document.querySelector('#campus').getBoundingClientRect()
  const period=document.querySelector('#period').getBoundingClientRect()
  const help=document.querySelector('#help').getBoundingClientRect()
  const ov=(a,b)=>!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)
  return !ov(brand,campus)&&!ov(period,campus)&&!ov(help,campus)&&campus.left>=0&&campus.right<=window.innerWidth
 })
 assert.ok(mobileOk,'Mobile header has no overlap')
 await phone.close()

 assert.deepEqual(remote,[])
 assert.deepEqual(failures,[])
 console.log('PASS: Sifang offline 3D scene, atlas, day/night, walking, mobile layout & 3-campus cycle verified!')
}finally{await b.close()}
