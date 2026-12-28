import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {photoServer} from '../server/server.mjs'
import campuses from '../shared/campuses.json' with {type:'json'}

const server=photoServer({path:':memory:',secret:randomUUID()})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true})
  const errors=[],requests=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{
    if(msg.type()==='error'||msg.text().includes('Student model decode failed'))errors.push(msg.text().slice(0,300))
  })
  page.on('request',r=>requests.push(r.url()))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  page.setDefaultTimeout(18000)
  // Exercise the copy interaction without replacing the operating system clipboard.
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.lastCopy=text}}}))
  await page.goto(url)
  await page.getByText('0 张实景').first().waitFor()
  const order=['laoshan','sifang','gaomi']
  assert.deepEqual(await page.locator('.campus').evaluateAll(cards=>cards.map(el=>el.dataset.id)),order)
  assert.ok(!requests.some(path=>decodeURI(path).endsWith('.html')))
  await page.locator('#pause').click()
  for(const i of [1,2,0]){
    await page.locator('.slide').nth(i).click()
    await page.locator('#backdrop img.current').and(page.locator('#backdrop img').nth(i)).waitFor()
    assert.equal(await page.locator('#backdrop img.current').getAttribute('src'),'home/'+order[i]+'.jpg')
  }
  for(const [width,height] of [[1440,900],[1280,720],[800,600],[768,1024],[320,640],[390,844]]){
    await page.setViewportSize({width,height})
    // Crossing the mobile breakpoint swaps the backdrop sources asynchronously.
    await page.waitForFunction(()=>[...document.images].every(img=>{
      const source=img.closest('picture')?.querySelector('source[srcset]')
      const expected=source&&matchMedia(source.media).matches?new URL(source.srcset,document.baseURI).href:img.src
      return img.currentSrc===expected&&img.complete&&img.naturalWidth>0
    }))
    const layout=await page.evaluate(()=>({
      width:document.documentElement.scrollWidth,
      images:[...document.images].every(i=>i.naturalWidth>0),
      tops:[...document.querySelectorAll('.campus')].map(el=>el.getBoundingClientRect().top)
    }))
    assert.ok(layout.images)
    assert.equal(layout.width,width)
    assert.equal(new Set(layout.tops).size,width<=780?3:1)
  }
  await page.getByText('关于项目',{exact:true}).first().tap()
  await page.locator('#about .action').tap()
  await page.locator('#contact .copy').tap()
  assert.equal(await page.evaluate(()=>window.lastCopy),'1080730818')
  await page.keyboard.press('Escape')
  await page.locator('#contact').waitFor({state:'hidden'})
  console.log('Homepage images, controls, copy action and six viewport sizes OK')
  for(const [id,info] of Object.entries(campuses)){
    const card=page.locator('[data-id="'+id+'"]')
    await card.tap()
    await page.locator('#loader').waitFor({state:'detached',timeout:60000})
    assert.equal(await page.locator('body').getAttribute('data-campus'),id)
    for(const [width,height] of [[320,568],[667,375],[740,600],[844,390],[932,430],[390,844]]){
      await page.setViewportSize({width,height})
      const overlaps=await page.evaluate(()=>{
        const controls=['.brand','#campus','#period','#help','#full','#sunControl','#toast','#side','#caption','nav','#exploreTools']
        const boxes=controls.map(s=>[s,document.querySelector(s)?.getBoundingClientRect()]).filter(([,r])=>r?.width&&r.height)
        const conflicts=[]
        for(const [i,[a,r]] of boxes.entries()){
          for(const [b,s] of boxes.slice(i+1)){
            if(r.left<s.right&&r.right>s.left&&r.top<s.bottom&&r.bottom>s.top)conflicts.push([a,b])
          }
        }
        return conflicts
      })
      assert.deepEqual(overlaps,[],id+' '+width+'×'+height+' '+JSON.stringify(overlaps))
    }
    await page.locator('#homeLink').tap()
    await page.waitForURL(url+'/')
    await card.getByText('继续漫游').waitFor()
    assert.equal(await page.locator('.recent').count(),1)
    console.log(info.name+' mobile navigation and last campus OK')
  }
  await page.goto(pathToFileURL('index.html').href)
  assert.equal(await page.locator('.badge').count(),0)
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.scene img')].every(i=>i.naturalWidth>0)))
  assert.deepEqual(errors,[])
}finally{await browser?.close();server.close()}
