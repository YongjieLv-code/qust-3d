import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import sharp from 'sharp'
import campuses from './campuses.json' with {type:'json'}

const shots=process.env.QUALITY_SHOTS
if(shots)fs.mkdirSync(shots,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [id,c] of Object.entries(campuses)){
  const page=await browser.newPage({viewport:{width:960,height:600},reducedMotion:'reduce',offline:true})
  const errors=[]
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|Shader Error/.test(m.text())){
      if(!errors.length)console.error(m.text().slice(0,1200))
      errors.push(m.text().slice(0,100))
    }
  })
  const click=selector=>page.locator(selector).click()
  const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const ready=()=>page.waitForSelector('#loader',{state:'detached',timeout:60000})
  await page.goto(pathToFileURL(id+'/'+c.page).href)
  await ready()
  const capture=async label=>{
    await wait()
    assert.deepEqual(errors,[])
    const data=await page.screenshot()
    if(shots)await sharp(data).jpeg({quality:92}).toFile(shots+'/'+id+'-'+label+'.jpg')
    assert.ok((await sharp(data).stats()).channels[0].stdev>10)
  }
  await page.addStyleTag({content:'body>:not(#world):not(dialog){visibility:hidden}#labels,#photoLayer{display:none}'})
  const act=selector=>page.locator(selector).evaluate(el=>el.click())
  for(const mode of ['low','standard','high','ultra']){
    await act('#help')
    assert.equal(await page.locator('#qualityModes button').count(),4)
    await click('[data-mode='+mode+']')
    const status=await page.innerText('#qualityNote')
    console.log(id,mode,status)
    if(mode==='high'||mode==='ultra')assert.match(status,/环境光遮蔽|回退/)
    if(mode==='high')await capture('settings')
    await click('#about .head button')
    await capture(mode)
  }
  await act('#walkMode')
  await capture('walk')
  await act('#leaveWalk')
  await act('#weatherBtn')
  await click('#climate [data-weather=rain]')
  await click('#climate [data-close]')
  await capture('rain')
  await act('#weatherBtn')
  await click('#climate [data-weather=clear]')
  await click('#climate [data-close]')
  await act('#period button:last-child')
  await capture('night')
  await act('#shoot')
  const [download]=await Promise.all([page.waitForEvent('download'),act('#shutter')])
  assert.ok((await sharp(await download.path()).stats()).channels[0].stdev>4)
  await page.reload()
  await ready()
  assert.equal(await page.getAttribute('[data-mode=ultra]','aria-pressed'),'true')
  await page.setViewportSize({width:390,height:844})
  await capture('portrait')
  await page.close()
 }
}finally{await browser.close()}
