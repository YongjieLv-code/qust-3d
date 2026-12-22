import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:800}})
p.on('pageerror',console.error)
const read=f=>readFileSync(f,'utf8')
const entry=read('campus.js')+`\n window.qa={walkers,pOffset,pTangent,starts,walk,moveBy,spawn,freePoint,walkwayHeight,mapSpots,moveToSpot,setMode,camera};`
const js=(await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})).outputFiles[0].text
const offline=read('高密校区·实景比例版.html').split('<!--gaomi-offline-->')[1].split('<!--/gaomi-offline-->')[0]
const html=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__STYLE__',()=>read('../shared/style.css')+read('../shared/photos.css')+read('style.css')).replace('__WALK__',()=>read('../shared/walk-ui.html')).replace('__LOGO__',readFileSync('../shared/logo.png').toString('base64')).replace('__JS__',()=>js.replaceAll('</script','<\\/script')).replace('__OFFLINE__',()=>offline).replace('__SKY__',readFileSync('../shared/sky.webp').toString('base64'))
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
 const hits=[]
 for(const [i,a] of qa.walkers.entries()){
  if(a.radius){
   for(let j=0;j<a.len;j+=.48){
    const r=a.radius,k= Math.PI*r
    const x=j<82?-r:j<82+k?-r*Math.cos((j-82)/r):j<164+k?r:r*Math.cos((j-164-k)/r)
    const z=j<82?-108.7-j:j<82+k?-190.7-r*Math.sin((j-82)/r):j<164+k?-190.7+j-82-k:-108.7+r*Math.sin((j-164-k)/r)
    if(!freePoint(229.5+x,z)){hits.push(['track',i,j]);break}
   }
   continue
  }
  for(let j=0;j<a.len;j+=.32){
   const point=a.route.getPointAt(j/a.len),dir=a.route.getTangentAt(j/a.len)
   const x=point.x+dir.z*a.offset,z=point.z-dir.x*a.offset
   if(!freePoint(x,z)&&(!hits.length||hits.at(-1)[0]!==i||j-hits.at(-1)[1]>4)){
    hits.push([i,Math.round(j),x.toFixed(2),z.toFixed(2)])
   }
  }
 }
 if(hits.length) reports.push(['bad','blocked',...hits])
 const stairs={x:-2.78,z:27}
 moveBy(stairs,0,-25)
 if(qa.walkwayHeight(stairs.x,stairs.z)<4.2||stairs.z<9)reports.push(['bad','library stairs'])
 moveBy(stairs,0,19)
 if(stairs.z<26||qa.walkwayHeight(stairs.x,stairs.z)>0)reports.push(['bad','descent'])
 const edge={x:43,z:213}
 moveBy(edge,0,-35)
 if(edge.z<210||edge.z>212)reports.push(['bad','shore'])
 // The old centre-line route now intersects the real plinth. Check both bypasses too.
 const approach={x:-195,z:90.6}
 moveBy(approach,-65,0)
 if(Math.abs(approach.x+202.025)>.15)reports.push(['bad','M1 statue plinth',approach])
 // The new north pier occupies the z=87 line. Pass outside its footing and up the southern steps.
 for(const z of [85,94]){
  const court={x:-195,z}
  moveBy(court,-65,0)
  if(court.x> -247||court.x< -250)reports.push(['bad','M1 courtyard',z])
  if(z===94&&Math.abs(qa.walkwayHeight(court.x,court.z)-.48)>.001)reports.push(['bad','M1 landing'])
 }
 return reports
})
console.log(reports)
assert.equal(reports.filter(r=>r[0]==='bad').length,0)

await p.evaluate(()=>{qa.spawn(qa.starts[0]);document.getElementById('walkHint').classList.remove('show')})
await p.waitForTimeout(420)
await p.screenshot({path:'shots/walk-preview.jpg',quality:95})
await p.evaluate(()=>{qa.spawn(qa.starts[5]);document.getElementById('walkHint').style.display='none'})
await p.waitForTimeout(440)
await p.screenshot({path:'shots/track-preview.jpg',quality:95})
await p.keyboard.press('3');await p.waitForTimeout(480)
await p.screenshot({path:'shots/track-night.jpg',quality:95})
await p.keyboard.press('1')
for(const [name,spot] of [['steps',[-2.76,31,0,.307,'图书馆广场']],['promenade',[105,155,-.192,.037,'笃学路']],['crosswalk',[103,190,-.087,.037,'笃学路']],['hongyi',[-359,231,1.57,.034,'弘毅路']],['dorm-front',[145,64,-.27,.221,'南苑公寓']],['waterfront',[10,47,1.84,.014,'明镜湖 · 北岸']],['east',[135,88,3.12,.213,'南苑公寓']]]){
 await p.evaluate(s=>{qa.spawn(s);document.getElementById('walkHint').style.display='none'},spot)
 await p.waitForTimeout(260);await p.screenshot({path:'shots/'+name+'.jpg',quality:95})
}
const scenes=[[-111,-410,1.57,.12],[172.7,217.5,3.14159,.147],[-215,-182,.04,.194],[104,115,-.03,.01],[21,43,2.92,.021],[45,200,-.19,.04],[-23.8,115.4,.26,.068],[-25,149,.102,.053],[-19.1,99.1,.32,.08],[104.5,169,-.325,.054],[43,212.8,-.209,.068],[-2.77,25,0,.32],[-209,237,1.57,.035]]
for(const [i,s] of scenes.entries()){
 await p.evaluate(s=>{qa.spawn(s);document.querySelector('#walkHint').style.display='none'},[...s,['惠众餐厅','思源餐厅','许愿树','笃学路','图书馆广场','明镜湖 · 南岸步道','明镜湖 · 西岸步道','明镜湖 · 西岸步道','明镜湖 · 西岸步道','笃学路','明镜湖 · 南岸步道','图书馆广场','弘毅路'][i]])
 await p.waitForTimeout(270);await p.screenshot({path:'shots/view'+i+'.jpg',quality:89})
}
}finally{await b.close()}

