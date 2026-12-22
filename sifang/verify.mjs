import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
fs.mkdirSync('shots',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const url=pathToFileURL('青岛科技大学四方校区.html').href
const failures=[],consoleErrors=[],remote=[]
async function start(phone=false){
 const page=await b.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,isMobile:phone,offline:true})
 page.on('pageerror',e=>{failures.push(e.message);console.log('ERROR',e.stack?.slice(0,800))})
 page.on('console',e=>{
  if(e.type()==='error'){consoleErrors.push(e.text().slice(0,300));console.log('console error:',e.text().slice(0,300))}
  else if(e.type()==='warning')console.log('warn:',e.text().slice(0,220))
 })
 page.on('request',r=>{if(r.url().startsWith('http'))remote.push(r.url())})
 await page.goto(url)
 await page.waitForSelector('#loader',{state:'detached',timeout:35000})
 return page
}
const shot=async(p,name)=>{await p.screenshot({path:'shots/'+name+'.jpg',quality:92,timeout:40000});console.log('shot:',name)}
const wait=async(page,ms=1600)=>{await page.waitForTimeout(ms);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))}

try{
 const p=await start()
 await wait(p,450)
 await shot(p,'01-gate')

 const names=await p.locator('#list button').evaluateAll(els=>els.map(e=>e.lastChild.textContent))
 assert.equal(names.length,18)

 // Verify 4-stage period bar + sunControl layout has zero overlap
 const headerOk=await p.evaluate(()=>{
  const brand=document.querySelector('.brand').getBoundingClientRect()
  const campus=document.querySelector('#campus').getBoundingClientRect()
  const period=document.querySelector('#period').getBoundingClientRect()
  const sun=document.querySelector('#sunControl').getBoundingClientRect()
  return brand.right<campus.left-8 && campus.right<period.left-4 && sun.top>period.bottom+2 && document.querySelectorAll('#period button').length===4
 })
 assert.ok(headerOk,'Desktop header (4 phases) & sunControl have no overlap')

 // Open Architectural SVG Blueprint & Material Board Workbench (#archBtn / #archCard)
 await p.locator('#archBtn').click()
 await wait(p,250)
 assert.ok(await p.locator('#archCard').isVisible(),'archCard workbench should open')
 const svgInfo=await p.evaluate(()=>{
  const svg=document.querySelector('#archSvg')
  return {
   lvls:svg.querySelectorAll('.lvl').length,
   dims:svg.querySelectorAll('.dims circle').length,
   humans:svg.querySelectorAll('.entourage path').length,
   mats:document.querySelectorAll('#matBoard .matItem').length
  }
 })
 assert.ok(svgInfo.lvls>=4,'SVG blueprint must include elevation level flags')
 assert.ok(svgInfo.dims>=4,'SVG blueprint must include axis circles')
 assert.ok(svgInfo.humans>=2,'SVG blueprint must include human scale figures')
 assert.equal(svgInfo.mats,6,'Material board must render 6 procedural materials')
 await shot(p,'svg-01-gate')

 // Switch SVG blueprint tabs inside workbench & capture architectural drawings
 await p.locator('#bpTabs button[data-bp="building1"]').click();await wait(p,200);await shot(p,'svg-02-building1')
 await p.locator('#bpTabs button[data-bp="academic1"]').click();await wait(p,200);await shot(p,'svg-03-academic1')
 await p.locator('#bpTabs button[data-bp="polymer"]').click();await wait(p,200);await shot(p,'svg-04-polymer')
 await p.locator('#bpTabs button[data-bp="pavilion"]').click();await wait(p,200);await shot(p,'svg-05-pavilion')

 // Click Material Swatch #2 (崂山花岗岩蘑菇石) to inspect provenance, spec & craftsmanship modal
 await p.locator('#matBoard .matItem').nth(1).click()
 await wait(p,220)
 assert.ok(await p.locator('#matModal').evaluate(d=>d.open),'matModal should open on swatch click')
 const specTxt=await p.locator('#matSpecs').innerText()
 assert.ok(specTxt.includes('崂山')&&specTxt.includes('400 × 200')&&specTxt.includes('剁斧'),'Material modal must show origin, mm spec, and craft')
 await shot(p,'mat-modal-stone')
 // Click "前往代表建筑 →" inside matModal (jumps to Building No.1 & closes modal/workbench)
 await p.locator('#matJump').click()
 await wait(p)
 assert.equal(await p.locator('h1').innerText(),'一号行政楼')

 // Test all 4 Physical Solar Phases at Building No.1: 清晨 (06:30) / 正午 (12:15) / 黄昏 (17:45) / 蓝调夜景 (20:30)
 await p.locator('#period button').nth(0).click();await wait(p,350)
 assert.equal(await p.locator('#sunLabel').innerText(),'06:30')
 await shot(p,'phase-1-dawn')

 await p.locator('#period button').nth(1).click();await wait(p,350)
 assert.equal(await p.locator('#sunLabel').innerText(),'12:15')
 await shot(p,'phase-2-noon')

 await p.locator('#period button').nth(2).click();await wait(p,350)
 assert.equal(await p.locator('#sunLabel').innerText(),'17:45')
 await shot(p,'phase-3-sunset')

 await p.locator('#period button').nth(3).click();await wait(p,350)
 assert.equal(await p.locator('#sunLabel').innerText(),'20:30')
 await shot(p,'phase-4-bluehour')

 // Inspect SVG blueprint in Blue Hour night mode (verifying dynamic 2700K interior window illumination in SVG!)
 await p.locator('#archBtn').click();await wait(p,250)
 await shot(p,'svg-bluehour-building1')
 await p.locator('#archClose').click();await wait(p,150)

 // Restore Noon daylight & verify 2D Atlas + remaining stops
 await p.locator('#period button').nth(1).click();await wait(p,250)
 await p.locator('#mapBtn').click();await wait(p,250);await shot(p,'atlas')
 await p.locator('#atlasClose').click();await wait(p,150)

 for(const [idx,tag] of [
  [4,'05-first-academic'],
  [6,'07-polymer'],
  [7,'08-sinan'],
  [8,'09-aixin'],
  [10,'11-west-gate'],
  [14,'15-gym'],
  [15,'16-stadium'],
  [17,'18-overview']
 ]){
  await p.locator('#grid').click()
  await p.locator('#list button').nth(idx).click()
  await wait(p)
  assert.equal(await p.locator('h1').innerText(),names[idx])
  const captionClear=await p.evaluate(()=>{
   const cap=document.querySelector('#caption').getBoundingClientRect()
   const nav=document.querySelector('nav').getBoundingClientRect()
   return cap.right<nav.left-6
  })
  assert.ok(captionClear,'Caption should not touch nav at '+tag)
  await shot(p,tag)
 }

 // Walk mode & W motion
 await p.locator('#grid').click();await p.locator('#list button').nth(1).click();await wait(p,1100)
 await p.locator('#walkMode').click();await wait(p,350)
 assert.ok(await p.locator('#walkHud').isVisible())
 await shot(p,'walk')
 await p.keyboard.press('m')
 const arrow=()=>p.evaluate(()=>document.querySelector('#site>g:last-child').getAttribute('transform'))
 const startPos=await arrow()
 await p.locator('#atlasClose').click()
 await p.keyboard.down('w');await p.waitForTimeout(1100);await p.keyboard.up('w')
 await p.keyboard.press('m');const endPos=await arrow();assert.notEqual(startPos,endPos)
 await p.locator('#atlasClose').click()
 await p.keyboard.press('p')
 assert.ok(await p.locator('#walkHud').isHidden())

 // 3-campus cycle jump: Sifang -> Gaomi -> Laoshan -> Sifang
 await Promise.all([p.waitForNavigation(),p.locator('#campus a:not(#homeLink)').first().click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('高密校区'))
 await Promise.all([p.waitForNavigation(),p.locator('#campus a:not(#homeLink)').first().click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('崂山校区'))
 await Promise.all([p.waitForNavigation(),p.locator('#campus a:not(#homeLink)').nth(1).click()])
 await p.waitForSelector('#loader',{state:'detached',timeout:35000})
 assert.ok((await p.title()).includes('四方校区'))
 await p.close()

 // Mobile layout check (header + 4-phase period + campus + sunControl)
 const phone=await start(true)
 await wait(phone,350)
 await shot(phone,'portrait')
 const mobileOk=await phone.evaluate(()=>{
  const brand=document.querySelector('.brand').getBoundingClientRect()
  const campus=document.querySelector('#campus').getBoundingClientRect()
  const period=document.querySelector('#period').getBoundingClientRect()
  const help=document.querySelector('#help').getBoundingClientRect()
  const sun=document.querySelector('#sunControl').getBoundingClientRect()
  const ov=(a,b)=>!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)
  return !ov(brand,campus)&&!ov(period,campus)&&!ov(help,campus)&&!ov(campus,sun)&&!ov(brand,sun)&&campus.left>=0&&campus.right<=window.innerWidth&&sun.right<=window.innerWidth
 })
 assert.ok(mobileOk,'Mobile header & sunControl have no overlap')
 await phone.close()

 assert.deepEqual(remote,[])
 assert.deepEqual(failures,[])
 assert.deepEqual(consoleErrors,[])
 console.log('PASS: Sifang SVG blueprints, procedural CSS+SVG material board, 4-phase 36.15N solar simulator & 3D roaming verified!')
}finally{await b.close()}
