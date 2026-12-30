import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import campuses from './campuses.json' with {type:'json'}
import sharp from 'sharp'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [id,info] of Object.entries(campuses)){
  const page=await browser.newPage({viewport:{width:850,height:550},hasTouch:true,offline:true})
  const errors=[]
  await page.addInitScript(()=>{
    // Tap only the Web Audio output created by this page.
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...rest){
      if(dest===this.context.destination){
        window.monitor=this.context.createAnalyser()
        connect.call(this,window.monitor)
      }
      return connect.call(this,dest,...rest)
    }
  })
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|Shader Error/.test(m.text())){
      if(!errors.length)console.error(m.text().slice(0,1400))
      errors.push(m.text().slice(0,140))
    }
  })
  const click=selector=>page.locator(selector).click()
  const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const capture=async label=>{
    await wait()
    if(errors.length)throw Error(errors[0])
    const image=await page.screenshot()
    if(process.env.WEATHER_SHOTS)await sharp(image).jpeg({quality:92}).toFile(process.env.WEATHER_SHOTS+'/'+id+'-'+label+'.jpg')
    return sharp(image).resize(48,32).removeAlpha().raw().toBuffer()
  }
  await page.goto(pathToFileURL(id+'/'+info.page).href)
  await page.locator('#loader').waitFor({state:'detached',timeout:60000})
  const original=await capture('summer')
  await click('#weatherBtn')
  assert.equal(await page.getAttribute('#ambientToggle','aria-pressed'),'false')
  await click('#ambientToggle')
  await page.waitForFunction(()=>{
    const samples=new Float32Array(1024)
    window.monitor?.getFloatTimeDomainData(samples)
    return samples.some(n=>Math.abs(n)>.0001)
  },null,{timeout:6000})
  await click('#ambientToggle')
  await page.waitForFunction(()=>window.monitor.context.state==='suspended')
  await click('#windMotion')
  assert.ok(!await page.isChecked('#windMotion'))
  await click('#windMotion')
  await click('#cicadas')
  assert.equal(await page.getAttribute('#cicadas','aria-pressed'),'true')
  await click('#cicadas')
  if(process.env.WEATHER_SHOTS)await capture('panel')
  for(const season of ['spring','autumn','winter']){
    await click('[data-season='+season+']')
    assert.equal(await page.getAttribute('#weatherBtn','data-weather'),season==='winter'?'snow':'clear')
    await click('[data-close]')
    const pixels=await capture(season)
    const difference=pixels.reduce((sum,n,i)=>sum+Math.abs(n-original[i]),0)/pixels.length
    console.log(id,season,difference.toFixed(1))
    assert.ok(difference>1)
    await click('#weatherBtn')
  }
  // Winter branches and snow must not remain on the next summer visit.
  await click('[data-season=summer]')
  await click('[data-close]')
  const restored=await capture('restored')
  const winterDifference=restored.reduce((sum,n,i)=>sum+Math.abs(n-original[i]),0)/restored.length
  assert.ok(winterDifference<6,id+' did not restore summer: '+winterDifference)
  await click('#weatherBtn')
  await click('[data-weather=rain]')
  await click('[data-close]')
  await capture('rain')
  await click('#shareView')
  assert.match(page.url(),/season=summer&weather=rain/)
  await page.locator('#walkMode').tap()
  await capture('street')
  await click('#weatherBtn')
  await click('[data-season=autumn]')
  await click('[data-close]')
  await capture('leaves')
  await click('#weatherBtn')
  await click('[data-season=winter]')
  await click('#fallMotion')
  await click('[data-close]')
  await capture('snow-walk')
  await page.locator('#leaveWalk').click()
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
