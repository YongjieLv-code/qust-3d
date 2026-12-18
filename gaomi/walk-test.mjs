import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function start(touch=false){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch,isMobile:touch})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url())})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL('高密校区·实景比例版.html').href)
 await p.waitForSelector('#loader',{state:'detached',timeout:22000})
 p.setDefaultTimeout(5000)
 return p
}
try{
 const p=await start()
 const sleep=t=>p.waitForTimeout(t),shot=async n=>{await sleep(300);await p.screenshot({path:'shots/'+n+'.jpg',quality:93})}
 const key=k=>p.keyboard.press(k),hold=async(k,t)=>{await p.keyboard.down(k);await sleep(t);await p.keyboard.up(k);await sleep(260)}
 const pos=async()=>{await key('m');await p.waitForSelector('#atlas[open]');const v=await p.locator('#site > g:last-child').getAttribute('transform');await p.click('#atlasClose');return v.match(/-?[0-9.]+/g).map(Number)}
 const teleport=async id=>{await key('m');await p.locator('[data-key="'+id+'"]').click();await sleep(300);return p.textContent('#walkName')}
 await shot('flight');await p.click('#walkMode');await sleep(700)
 console.log('lock',await p.evaluate(()=>!!document.pointerLockElement))
 await sleep(1100);await shot('lake-walk');await key('h')
 assert.equal(await p.getAttribute('#peopleBtn','aria-pressed'),'false');await key('h')
 assert.equal(await p.getAttribute('#peopleBtn','aria-pressed'),'true');await p.mouse.move(290,310,{steps:8});await sleep(350)
 console.log('orientation after mouse',await p.textContent('#direction'))
 await key('r');await sleep(300)
 const initial=await pos()
 await hold('w',2200);const shore=await pos()
 await hold('w',680);const edge=await pos()
 console.log('walk',initial,shore,edge);assert(initial[1]-edge[1]>2)
 await hold('d',900);const right=await pos()
 await hold('a',920);const left=await pos()
 await hold('s',840);const back=await pos()
 console.log('strafe and back',right,left,back)
 assert(right[0]>left[0]+.6&&back[1]>left[1]+.45)
 console.log(await teleport(0));await shot('gate-walk')
 const gate=await pos()
 await p.keyboard.down('Shift');await hold('w',5800);await p.keyboard.up('Shift')
 const through=await pos()
 console.log('crossed gate',gate,through);assert(through[0]>-434)
 await shot('avenue')
 for(const [id,n] of [[3982,'siyuan'],[4077,'huizhong'],[9001,'wish'],[3867,'library-walk'],[4104,'m5-walk'],[4091,'hall-walk'],[3779,'track-walk'],[3837,'dorm-walk']]){
  console.log(n,await teleport(id),await pos());await shot(n)
  if(id===4104){await p.keyboard.down('Shift');await hold('w',4400);await p.keyboard.up('Shift');const wall=await pos();console.log('at wall',wall);assert(wall[1]>48&&wall[1]<54)}
 }
 await key('v');await hold('w',640);await key('v');await key('b')
 await key('3');await shot('night-walk');await key('1')
 await key('p');await sleep(500);assert(await p.isVisible('nav'))
 await p.close()
 const m=await start(true)
 await m.tap('#walkMode');await m.waitForTimeout(650)
 await m.screenshot({path:'shots/mobile-walk.jpg',quality:92})
 const session=await m.context().newCDPSession(m)
 const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points})
 const stick=await m.locator('#stick').boundingBox()
 const leftThumb={id:1,x:stick.x+55,y:stick.y+21},rightThumb={id:2,x:273,y:427}
 const direction=await m.textContent('#direction')
 await touch('touchStart',[leftThumb]);await m.waitForTimeout(850)
 await touch('touchStart',[leftThumb,rightThumb])
 for(let i=1;i<7;i++)await touch('touchMove',[leftThumb,{...rightThumb,x:273-i*8}])
 await touch('touchEnd',[]);await m.waitForTimeout(430)
 assert.notEqual(direction,await m.textContent('#direction'))
 await m.tap('#walkMap')
 const arrow=await m.locator('#site > g:last-child').getAttribute('transform')
 console.log('touch map',arrow)
 assert(Number(arrow.match(/-?[0-9.]+/g)[1])<99)
 await m.tap('[data-key="4104"]');await m.waitForTimeout(400);await m.tap('#leaveWalk')
 assert(await m.isVisible('nav'));assert.deepEqual(errors,[])
 console.log('PASS')
}finally{await browser.close()}
