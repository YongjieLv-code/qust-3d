import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import campuses from './campuses.json' with {type:'json'}
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const d of ['laoshan','gaomi']){
  const p=await b.newPage({viewport:{width:1200,height:820},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,350))})
  await p.goto(pathToFileURL(d+'/'+campuses[d].page).href+'#confucius')
  await p.waitForSelector('#loader',{state:'detached',timeout:60000})
  const shot=async (name,ms)=>{
   await p.waitForTimeout(ms)
   await p.screenshot({path:tmpdir()+'/statue-'+d+'-'+name+'.jpg',quality:95})
   console.log(d,name)
  }
  assert.equal(await p.locator('h1').innerText(),'孔子圣像')
  await shot('front',500)
  await p.locator('#period button').nth(1).click()
  await p.mouse.move(600,194);await p.mouse.wheel(0,-960);await p.waitForTimeout(700);await p.mouse.wheel(0,-690)
  await shot('close',1250)
  await p.locator('#period button').first().click()
  await p.click('#mapBtn')
  await p.locator('.sitePoint[aria-label="孔子圣像"]').click()
  await p.waitForTimeout(2250)
  await p.locator('#walkMode').tap()
  assert.equal(await p.locator('#walkName').innerText(),'孔子圣像')
  await shot('walk',900)
  await p.locator('#leaveWalk').tap()
  await p.setViewportSize({width:390,height:844})
  await p.click('#grid')
  await p.locator('#list button').filter({hasText:'孔子圣像'}).click()
  await shot('mobile',2400)
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await b.close()}
