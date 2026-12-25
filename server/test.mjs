import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomBytes,randomUUID} from 'node:crypto'
import {mkdtempSync,unlinkSync,rmdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {DatabaseSync} from 'node:sqlite'
import {photoServer} from './server.mjs'
import {studentFiles} from '../shared/student-files.mjs'

const dir=mkdtempSync(join(tmpdir(),'qust-photo-')),path=join(dir,'test.sqlite')
const secret=randomUUID(),key=()=>randomBytes(24).toString('hex')
let server,root,cookie=''
async function start(opts={}){
 server=photoServer({path,secret,...opts})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 root='http://127.0.0.1:'+server.address().port
}
async function stop(){
 const done=once(server,'close')
 server.close()
 await done
}
async function request(route,data,status=200,auth=false){
 const headers={'X-QUST':data instanceof FormData?JSON.parse(data.get('meta')).campus:'gaomi'}
 if(auth)headers.Cookie=cookie
 const opt={headers}
 if(data){
  opt.method='POST'
  opt.body=data instanceof FormData?data:JSON.stringify(data)
 }
 const res=await fetch(root+'/api/'+route,opt)
 if(res.status!==status)assert.fail(route+' returned '+res.status+' instead of '+status+' '+(await res.text()).slice(0,150))
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 return res.headers.get('content-type').includes('image')?Buffer.from(await res.arrayBuffer()):res.json()
}
const photo=await sharp({create:{width:2200,height:800,channels:3,background:'#abc'}}).jpeg().withMetadata().toBuffer()
const post=(receipt,extra={},files=[photo],status=201)=>{
 const form=new FormData()
 form.set('meta',JSON.stringify({campus:'gaomi',consent:true,title:'明镜湖',description:'测试',view:[8,7,26,239,.079,.205],position:[41,1,115],...extra}))
 form.set('receipt',receipt)
 for(const f of files)form.append('photos',new Blob([f],{type:'image/jpeg'}),'image.jpg')
 return request('submissions',form,status)
}
const list=(campus='gaomi')=>request('spots?campus='+campus)
const admin=(path,data,status)=>request('admin/'+path,data,status,true)
const queued=async()=> (await admin('queue')).posts[0]
try{
 await start()
 await request('admin/queue',null,401)
 await request('admin/review',{},401)
 await request('admin/login',{secret:'incorrect'},401)
 await request('spots?campus=unknown',null,400)
 await request('spots',null,400)
 await post(key(),{position:[509,1,20]},undefined,400)
 await post(key(),{},[Buffer.from('invalid')],400)
 const badForm=new FormData()
 badForm.set('meta',JSON.stringify({campus:'gaomi',consent:true,title:'明镜湖',description:'',view:[8,7,26,239,.079,.205],position:[41,1,115]}))
 badForm.set('receipt',key())
 badForm.append('photos','not-a-file')
 const badRes=await request('submissions',badForm,400)
 assert.equal(badRes.error,'上传文件格式无效')
 await post(key(),{},Array(7).fill(photo),400)
 await post(key(),{consent:false},undefined,400)
 const receipt=key()
 const row=await post(receipt,{},[photo,photo])
 // Simulate the previous single-campus schema with an existing submission.
 await stop()
 const old=new DatabaseSync(path)
 old.exec('ALTER TABLE posts DROP COLUMN campus')
 old.close()
 await start()
 assert.equal(row.id,(await post(receipt,{},[photo],200)).id)
 assert.deepEqual(await list(),[])
 assert.deepEqual(await request('photo-counts'),{gaomi:0,laoshan:0,sifang:0})
 await admin('login',{secret})
 const first=await queued()
 assert.equal(first.campus,'gaomi')
 const [a,b]=first.photos
 await request('photos/'+a,null,404)
 await request('photos/'+a+'/thumb',null,404)
 const metadata=await sharp(await request('photos/'+a,null,200,true)).metadata()
 assert.equal(metadata.width,1920)
 assert.equal(metadata.exif,undefined)
 await admin('review',{id:row.id,photos:[]},400)
 await admin('review',{id:row.id,photos:[a],title:'明镜湖东岸'})
 await admin('review',{id:row.id,photos:[a]},409)
 await request('withdraw',{key:receipt},409)
 await request('photos/'+b,null,404)
 const [spot]=await list()
 assert.deepEqual(spot.photos,[a])
 assert.equal(spot.title,'明镜湖东岸')
 assert.equal((await sharp(await request('photos/'+a+'/thumb')).metadata()).width,320)
 const target=spot.id
 const next=key()
 await post(next,{target})
 assert.deepEqual(await list(),[spot])
 const second=await queued()
 await admin('review',{id:second.id,photos:second.photos})
 assert.equal((await list())[0].photos.length,2)
 await admin('edit-spot',{id:target,campus:'gaomi',title:'明镜湖东岸·修订',description:'新说明',cover:second.photos[0]})
 const edited=(await list())[0]
 assert.equal(edited.title,'明镜湖东岸·修订')
 assert.equal(edited.description,'新说明')
 assert.equal(edited.photos[0],second.photos[0])
 assert.equal(edited.cover,second.photos[0])
 await admin('edit-spot',{id:target,campus:'gaomi',cover:a})
 assert.equal((await list())[0].photos[0],a)
 await post(key(),{target})
 const third=await queued()
 await admin('review',{id:third.id,reject:true,reason:'重复'})
 await request('photos/'+third.photos[0],null,404)
 const cancel=key()
 await post(cancel)
 assert.equal((await request('withdraw',{key:cancel})).status,'withdrawn')
 await request('report',{id:a,reason:'重复'})
 assert.equal((await admin('queue')).reports[0].campus,'gaomi')
 const east={campus:'laoshan',title:'东门',position:[490,7.2,119],view:[392,16.9,119,225,1.565,.142]}
 const south={campus:'sifang',title:'南一门',position:[-285,5,122],view:[-296,6,158,64,-.44,.16]}
 await post(key(),{...east,target},undefined,409)
 await post(key(),{...south,position:east.position},undefined,400)
 await post(key(),east)
 await post(key(),south)
 const {posts}=await admin('queue')
 assert.deepEqual(posts.map(p=>p.campus),['laoshan','sifang'])
 await admin('review',{...posts[0],target},409)
 await admin('review',{...posts[1],campus:'laoshan'},409)
 await admin('review',{...posts[1],position:east.position},400)
 for(const item of posts)await admin('review',item)
 for(const place of [east,south]){
  const published=await list(place.campus)
  assert.deepEqual(published.map(s=>s.title),[place.title])
  assert.deepEqual(published[0].position,place.position)
 }
 assert.equal((await admin('queue')).spots.length,3)
 assert.deepEqual(await request('photo-counts'),{gaomi:2,laoshan:1,sifang:1})
 await stop()
 await start()
 await admin('queue',null,401)
 await admin('login',{secret})
 assert.equal((await request('status',{key:next})).status,'approved')
 assert.equal((await list())[0].photos.length,2)
 await admin('hide',{id:a})
 await request('photos/'+a,null,404)
 assert.equal((await admin('queue')).reports.length,0)
 assert.deepEqual((await list())[0].photos,second.photos)
 await admin('hide',{id:target,whole:true})
 assert.deepEqual(await request('photo-counts'),{gaomi:0,laoshan:1,sifang:1})
 assert.deepEqual(await list(),[])
 assert.equal((await list('laoshan')).length,1)
 assert.equal((await list('sifang')).length,1)
 await request('photos/'+second.photos[0]+'/thumb',null,404)
 // Concurrent batches share conversion slots. Invalid input must not leak a slot.
 const retry=key(),other=key()
 await Promise.all([
  post(retry,{},[Buffer.from('invalid'),photo],400),
  post(other,{},[photo,photo,photo])
 ])
 await post(retry,{},[photo,photo])
 assert.deepEqual((await admin('queue')).posts.map(p=>p.photos.length),[3,2])
 for(const k of [other,retry])await request('withdraw',{key:k})
 await admin('logout',{})
 await admin('queue',null,401)
 // Public deployment features: healthz, compression, ETag 304, WebP negotiation, proxy HTTPS cookie.
 const health=await fetch(root+'/healthz')
 assert.equal(health.status,200)
 assert.deepEqual(await health.json(),{ok:true})
 const headHealth=await fetch(root+'/healthz',{method:'HEAD'})
 assert.equal(headHealth.status,200)
 const fav=await fetch(root+'/favicon.ico')
 assert.equal(fav.status,200)
 assert.equal(fav.headers.get('content-type'),'image/png')
 assert.equal(fav.headers.get('cross-origin-resource-policy'),'cross-origin')
 for(const name of ['home','gaomi','laoshan','sifang']){
  const cov=await fetch(root+'/share-cover/'+name+'.jpg')
  assert.equal(cov.status,200)
  assert.equal(cov.headers.get('content-type'),'image/jpeg')
  assert.equal(cov.headers.get('cross-origin-resource-policy'),'cross-origin')
  const meta=await sharp(Buffer.from(await cov.arrayBuffer())).metadata()
  assert.equal(meta.width,400)
  assert.equal(meta.height,400)
 }
 const homeBr=await fetch(root+'/',{headers:{'Accept-Encoding':'br'}})
 assert.equal(homeBr.status,200)
 assert.equal(homeBr.headers.get('content-encoding'),'br')
 assert.ok(homeBr.headers.get('content-security-policy')?.includes("default-src 'self'"))
 const homeEtag=homeBr.headers.get('etag')
 assert.ok(homeEtag)
 const home304=await fetch(root+'/',{headers:{'Accept-Encoding':'br','If-None-Match':homeEtag}})
 assert.equal(home304.status,304)
 const html=await homeBr.text()
 for(const [accept,encoding] of [
  ['br;q=0, gzip','gzip'],['gzip;q=0.9, br;q=0.4','gzip'],
  ['GZIP, BR','br'],['br;q=0, gzip;q=0',null],['identity, gzip;q=0.5',null]
 ]){
  const res=await fetch(root+'/',{headers:{'Accept-Encoding':accept}})
  assert.equal(res.headers.get('content-encoding'),encoding,accept)
  assert.equal(await res.text(),html)
  assert.equal(res.headers.get('etag')===homeEtag,encoding==='br')
 }
 assert.equal((await fetch(root+'/',{headers:{'Accept-Encoding':'*;q=0'}})).status,406)
 assert.equal((await fetch(root+'/',{headers:{'If-None-Match':'*'}})).status,304)
 assert.ok(homeBr.headers.get('content-security-policy').includes("connect-src 'self';"))
 const gaomi=await fetch(root+'/gaomi',{method:'HEAD'})
 assert.ok(gaomi.headers.get('content-security-policy').includes("connect-src 'self' blob:;"))
 for(const [file,size] of [['ground.webp',4096],['ground-lite.webp',2048]]){
  const res=await fetch(root+'/gaomi/'+file)
  assert.equal(res.headers.get('content-type'),'image/webp')
  const meta=await sharp(Buffer.from(await res.arrayBuffer())).metadata()
  assert.deepEqual([meta.width,meta.height],[size,size])
 }
 for(const file of studentFiles){
  const url=root+'/shared/models/optimized/'+file
  const res=await fetch(url,{headers:{'Accept-Encoding':'br'}})
  assert.equal(res.headers.get('content-type'),'model/gltf-binary')
  assert.equal(res.headers.get('content-encoding'),'br')
  assert.match(res.headers.get('cache-control'),/max-age=86400/)
  const bytes=Buffer.from(await res.arrayBuffer())
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const cached=await fetch(url,{headers:{'Accept-Encoding':'br','If-None-Match':res.headers.get('etag')}})
  assert.equal(cached.status,304)
 }
 assert.equal((await fetch(root+'/shared/models/optimized/unknown.glb')).status,404)
 const cardWebp=await fetch(root+'/home/laoshan.jpg',{headers:{Accept:'image/webp,*/*'}})
 assert.equal(cardWebp.status,200)
 assert.equal(cardWebp.headers.get('content-type'),'image/webp')
 assert.equal(cardWebp.headers.get('vary'),'Accept')
 assert.ok((await cardWebp.arrayBuffer()).byteLength<220000)
 const cardJpg=await fetch(root+'/home/laoshan.jpg',{headers:{Accept:'image/jpeg'}})
 assert.equal(cardJpg.headers.get('content-type'),'image/jpeg')
 for(const accept of ['image/webp;q=0,*/*','image/jpeg,image/webp;q=0.5']){
  const jpeg=await fetch(root+'/home/laoshan.jpg',{method:'HEAD',headers:{Accept:accept}})
  assert.equal(jpeg.headers.get('content-type'),'image/jpeg')
  assert.equal(jpeg.headers.get('etag'),cardJpg.headers.get('etag'))
 }
 await stop()
 await start({trustProxy:true})
 const proxyLogin=await fetch(root+'/api/admin/login',{
  method:'POST',
  headers:{'X-QUST':'gaomi','Content-Type':'application/json','X-Forwarded-Proto':'https','X-Forwarded-For':'203.0.113.9'},
  body:JSON.stringify({secret})
 })
 assert.equal(proxyLogin.status,200)
 assert.ok(proxyLogin.headers.get('set-cookie')?.includes('; Secure'))
 const proxyHome=await fetch(root+'/',{headers:{'X-Forwarded-Proto':'https','X-Forwarded-Host':'qust3d.example.com'}})
 const homeHtml=await proxyHome.text()
 assert.ok(homeHtml.includes('property="og:image" content="https://qust3d.example.com/share-cover/home.jpg"'))
 assert.ok(homeHtml.includes('itemprop="image" content="https://qust3d.example.com/share-cover/home.jpg"'))
 const proxyLaoshan=await fetch(root+'/laoshan/'+encodeURIComponent('青岛科技大学崂山校区.html'),{headers:{'X-Forwarded-Proto':'https','X-Forwarded-Host':'qust3d.example.com'}})
 const laoshanHtml=await proxyLaoshan.text()
 assert.ok(laoshanHtml.includes('property="og:image" content="https://qust3d.example.com/share-cover/laoshan.jpg"'))
 assert.ok(laoshanHtml.includes('<img src="https://qust3d.example.com/share-cover/laoshan.jpg" alt="" width="320" height="320" decoding="async" fetchpriority="low">'))
 // Verify online split assets are served with immutable caching and compression.
 const moduleSrc=laoshanHtml.match(/<script type="module" src="(\/assets\/[^"]+\.js)"><\/script>/)?.[1]
 assert.ok(moduleSrc,'online campus page must reference split module asset')
 assert.ok(laoshanHtml.includes('rel="modulepreload"'))
 const modRes=await fetch(root+moduleSrc,{headers:{'Accept-Encoding':'br'}})
 assert.equal(modRes.status,200)
 assert.equal(modRes.headers.get('content-encoding'),'br')
 assert.match(modRes.headers.get('cache-control'),/immutable/)
 assert.equal((await fetch(root+'/assets/nonexistent.js')).status,404)
 assert.ok(homeHtml.includes('name="qust-warmup"'))
 // Verify spoofed CF-Connecting-IP and prepended X-Forwarded-For cannot bypass rate limiting in standard proxy mode.
 for(let i=0;i<10;i++){
  const attempt=await fetch(root+'/api/admin/login',{
   method:'POST',
   headers:{'X-QUST':'gaomi','Content-Type':'application/json','CF-Connecting-IP':'198.51.100.'+i,'X-Forwarded-For':'192.0.2.'+i+', 203.0.113.77'},
   body:JSON.stringify({secret:'wrong-password'})
  })
  assert.equal(attempt.status,401)
 }
 const throttled=await fetch(root+'/api/admin/login',{
  method:'POST',
  headers:{'X-QUST':'gaomi','Content-Type':'application/json','CF-Connecting-IP':'198.51.100.99','X-Forwarded-For':'192.0.2.99, 203.0.113.77'},
  body:JSON.stringify({secret:'wrong-password'})
 })
 assert.equal(throttled.status,429)
 await stop()
 await start({trustProxy:true,publicOrigin:'https://campus.qust.example/'})
 const lockedHome=await fetch(root+'/',{headers:{'X-Forwarded-Proto':'https','X-Forwarded-Host':'evil.example'}})
 const lockedHtml=await lockedHome.text()
 assert.ok(lockedHtml.includes('property="og:image" content="https://campus.qust.example/share-cover/home.jpg"'))
 assert.ok(!lockedHtml.includes('evil.example'))
 console.log('OK · validation, access, retry, partial approval, edit/cover, supplement, rejection, withdrawal, feedback, restart, removal and public-deploy checks')
}finally{
 if(server?.listening)await stop()
 for(const file of [path,path+'-wal',path+'-shm'])if(existsSync(file))unlinkSync(file)
 rmdirSync(dir)
}
