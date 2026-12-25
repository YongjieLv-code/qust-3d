import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {photoServer} from '../server/server.mjs'
import campuses from '../shared/campuses.json' with {type:'json'}
import {studentFiles} from '../shared/student-files.mjs'

const server=photoServer({path:':memory:',secret:randomUUID()})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const root='http://127.0.0.1:'+server.address().port
const near='#v=0,2,43,30,0,0.2,12'
const ready=()=>performance.getEntriesByType('mark').filter(m=>m.name.startsWith('qust:student-ready:')).length
let browser
try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  for(const mode of ['default','mobile','offline']){
    const offline=mode==='offline',mobile=mode==='mobile'
    const page=await browser.newPage({
      offline,viewport:mobile?{width:390,height:844}:{width:1200,height:760},
      reducedMotion:mode==='default'?'no-preference':'reduce'
    })
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{
      if(m.type()==='error'||m.text().includes('Student model decode failed'))errors.push(m.text().slice(0,200))
    })
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(new URL(r.url()).pathname)})
    const models=()=>requests.filter(p=>p.endsWith('.glb'))
    const url=offline?pathToFileURL('gaomi/'+campuses.gaomi.page).href:root+'/gaomi'
    await page.goto(url+(mode==='default'?'':near))
    await page.locator('#loader').waitFor({state:'detached',timeout:60000})
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(ready),0)
    assert.deepEqual(models(),[])
    assert.equal(await page.locator('script[type="application/octet-stream"]').count(),offline?5:0)
    if(!offline){
      const ground=mobile?'/gaomi/ground-lite.webp':'/gaomi/ground.webp'
      assert.deepEqual(requests.filter(p=>p.includes('/ground')), [ground])
      assert.ok(requests.some(p=>p.includes(mobile?'/assets/sky-lite-':'/assets/sky-')),mode+' sky variant')
      const bytes=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].encodedBodySize+
        performance.getEntriesByType('resource').reduce((n,e)=>n+(e.encodedBodySize||0),0))
      assert.ok(bytes>0&&bytes<(mobile?980000:1600000),mode+' initial total bytes '+bytes)
      console.log(mode,'initial total bytes',bytes)
    }
    if(mode!=='default'){
      await page.keyboard.press('h')
      await page.waitForFunction(ready,null,{timeout:30000})
      await page.waitForTimeout(600)
      const count=await page.evaluate(ready)
      assert.ok(count>0&&count<studentFiles.length)
      if(offline){
        assert.deepEqual(requests,[])
        assert.equal(await page.locator('script[type="application/octet-stream"]').count(),5-count)
      }else{
        assert.ok(models().length>=count)
        assert.ok(models().every(p=>studentFiles.includes(p.split('/').pop())))
      }
      await page.keyboard.press('h')
      await page.keyboard.press('h')
      await page.waitForTimeout(400)
      assert.equal(new Set(models()).size,models().length)
      console.log(mode,'nearby rigs decoded',count)
    }
    assert.deepEqual(errors,[])
    if(mode==='mobile'){
      // Switching to another campus in the same browser context must reuse cached shared chunks & textures.
      const switchReqs=[]
      const onReq=r=>{if(/^https?:/.test(r.url()))switchReqs.push(new URL(r.url()).pathname)}
      page.on('request',onReq)
      await page.goto(root+'/laoshan')
      await page.locator('#loader').waitFor({state:'detached',timeout:60000})
      const switchBytes=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].encodedBodySize+
        performance.getEntriesByType('resource').reduce((n,e)=>n+(e.transferSize>0?e.encodedBodySize:0),0))
      assert.ok(switchBytes>0&&switchBytes<260000,'mobile switch to laoshan wire bytes '+switchBytes)
      console.log('mobile switch gaomi->laoshan wire bytes',switchBytes)
      page.off('request',onReq)
    }
    await page.close()
  }
}finally{
  await browser?.close()
  server.close()
}
