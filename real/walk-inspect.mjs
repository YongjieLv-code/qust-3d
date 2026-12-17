import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:800}})
p.on('pageerror',console.error)
const read=f=>readFileSync(f,'utf8')
const entry=read('campus.js')+`\n window.qa={starts,walk,moveBy,spawn,freePoint,walkwayHeight,mapSpots,moveToSpot,setMode,camera};`
const js=(await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})).outputFiles[0].text
const html=read('template.html').replace('__STYLE__',()=>read('style.css')).replace('__WALK__',()=>read('walk-ui.html')).replace('__LOGO__',readFileSync('../ref/logo.png').toString('base64')).replace('__JS__',()=>js.replaceAll('</script','<\\/script')).replace('__GROUND__',readFileSync('ground.webp').toString('base64')).replace('__SKY__',readFileSync('sky.webp').toString('base64'))
await p.setContent(html)
await p.waitForSelector('#loader',{state:'detached'})
const reports=await p.evaluate(()=>{
 const {walk:w,starts,freePoint,moveBy,spawn,moveToSpot,mapSpots}=qa
 const reports=[]
 w.touch=true;qa.setMode(true);document.body.classList.remove('useTouch')
 for(const [i,loc] of starts.entries()){
  spawn(loc);const [x,z]=w.home;moveBy(w,15*Math.sin(w.bearing),-15*Math.cos(w.bearing))
  reports.push([i,loc[4],x.toFixed(1),z.toFixed(1),Math.hypot(x-w.x,z-w.z).toFixed(1)])
 }
 for(const spot of mapSpots){
  moveToSpot(spot);if(!freePoint(w.x,w.z)||spot.h&&![3982,4077,4091].includes(spot.id)&&spot.name!==w.source)reports.push(['bad',spot.name])
 }
 const stairs={x:-2.78,z:27}
 moveBy(stairs,0,-25)
 if(qa.walkwayHeight(stairs.x,stairs.z)<4.2||stairs.z<9)reports.push(['bad','library stairs'])
 moveBy(stairs,0,19)
 if(stairs.z<26||qa.walkwayHeight(stairs.x,stairs.z)>0)reports.push(['bad','descent'])
 const edge={x:43,z:213}
 moveBy(edge,0,-35)
 if(edge.z<210||edge.z>212)reports.push(['bad','shore'])
 const court={x:-195,z:92}
 moveBy(court,-65,0)
 if(court.x> -247||court.x< -250)reports.push(['bad','M1 courtyard'])
 return reports
})
console.log(reports)
assert.equal(reports.filter(r=>r[0]==='bad').length,0)

await p.evaluate(()=>{qa.spawn(qa.starts[0]);document.getElementById('walkHint').classList.remove('show')})
await p.waitForTimeout(420)
await p.screenshot({path:'shots/walk-preview.jpg',quality:95})
const scenes=[[-111,-410,1.57,.12],[105,225,2.58,.16],[-215,-182,.04,.194],[104,115,-.03,.01],[21,43,2.92,.021],[45,200,-.19,.04],[-23.8,115.4,.26,.068],[-25,149,.102,.053],[-19.1,99.1,.32,.08],[104.5,169,-.325,.054],[43,212.8,-.209,.068],[-2.77,25,0,.32],[-209,237,1.57,.035]]
for(const [i,s] of scenes.entries()){
 await p.evaluate(s=>{qa.spawn([...s,'明镜湖畔']);document.querySelector('#walkHint').style.display='none'},s)
 await p.waitForTimeout(270);await p.screenshot({path:'shots/view'+i+'.jpg',quality:89})
}
}finally{await b.close()}
