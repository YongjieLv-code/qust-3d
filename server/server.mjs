import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { brotliCompress, gzip, constants as zc } from 'node:zlib'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { openStore,check,digest,campusId } from './store.mjs'
import campuses from '../shared/campuses.json' with {type:'json'}
import {studentFiles} from '../shared/student-files.mjs'

const brAsync=promisify(brotliCompress), gzAsync=promisify(gzip)
const MB=1024*1024
const pages=new Map(Object.entries(campuses).map(([id,c])=>['/'+id,'/'+id+'/'+c.page]))
const pagePaths=new Set(pages.values())
const homeFiles=new Map([
  ['/', 'text/html; charset=utf-8'],['/index.html','text/html; charset=utf-8'],
  ['/home/search.css','text/css; charset=utf-8'],['/home/places.js','text/javascript; charset=utf-8'],
  ['/home/search.js','text/javascript; charset=utf-8'],
  ['/home/home.css','text/css; charset=utf-8'],['/home/home.js','text/javascript; charset=utf-8'],
  ['/gaomi/ground.webp','image/webp'],['/gaomi/ground-lite.webp','image/webp'],
  ...studentFiles.map(file=>['/shared/models/optimized/'+file,'model/gltf-binary']),
  ['/shared/logo.png','image/png'],['/shared/icon.png','image/png'],['/favicon.ico','image/png'],
  ...['/gaomi/shots/scene11.jpg','/laoshan/崂山校区·正门视角.jpg','/sifang/shots/phase-2-noon.jpg',
    '/home/gaomi.jpg','/home/laoshan.jpg','/home/sifang.jpg',
    '/home/gaomi-m.jpg','/home/laoshan-m.jpg','/home/sifang-m.jpg',
    '/home/card-gaomi.jpg','/home/card-laoshan.jpg','/home/card-sifang.jpg'].map(path=>[path,'image/jpeg'])
])
const webpTargets=new Map([
  ['/gaomi/shots/scene11.jpg',{width:960,quality:82}],
  ['/laoshan/崂山校区·正门视角.jpg',{width:960,quality:82}],
  ['/sifang/shots/phase-2-noon.jpg',{width:960,quality:82}],
  ['/home/gaomi.jpg',{width:1600,quality:80}],
  ['/home/laoshan.jpg',{width:1600,quality:80}],
  ['/home/sifang.jpg',{width:1600,quality:80}],
  ['/home/gaomi-m.jpg',{width:720,quality:78}],
  ['/home/laoshan-m.jpg',{width:720,quality:78}],
  ['/home/sifang-m.jpg',{width:720,quality:78}],
  ['/home/card-gaomi.jpg',{width:800,quality:80}],
  ['/home/card-laoshan.jpg',{width:800,quality:80}],
  ['/home/card-sifang.jpg',{width:800,quality:80}]
])
const shareCovers=new Map([
  ['/share-cover/home.jpg',{src:'/home/laoshan.jpg',crop:1}],
  ['/share-cover/gaomi.jpg',{src:'/gaomi/shots/scene11.jpg',crop:1.45}],
  ['/share-cover/laoshan.jpg',{src:'/laoshan/崂山校区·正门视角.jpg',crop:1.13}],
  ['/share-cover/sifang.jpg',{src:'/sifang/shots/phase-2-noon.jpg',crop:1.49}]
])
const pageCampus=new Map([...pages.entries()].map(([route,filePath])=>[filePath,route.slice(1)]))
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
// Three.js uses fetch(blob:) to decode embedded GLB textures in the Gaomi scene.
const gaomiCSP=CSP.replace("connect-src 'self'","connect-src 'self' blob:")

const assetCache=new Map(), coverCache=new Map(), htmlCache=new Map(), inFlight=new Map()
let manifestCache={stamp:'',data:null}
async function loadManifest(){
  const fileUrl=new URL('../dist/manifest.json',import.meta.url)
  try{
    const info=await stat(fileUrl)
    const stamp=info.mtimeMs+':'+info.size
    if(manifestCache.stamp===stamp)return manifestCache.data
    const data=JSON.parse(await readFile(fileUrl,'utf8'))
    manifestCache={stamp,data}
    return data
  }catch{
    manifestCache={stamp:'',data:null}
    return null
  }
}
function dedupe(key,fn){
  const active=inFlight.get(key)
  if(active)return active
  const promise=Promise.resolve().then(fn).finally(()=>{if(inFlight.get(key)===promise)inFlight.delete(key)})
  inFlight.set(key,promise)
  return promise
}
async function loadShareCover(route){
  const {src:srcPath,crop}=shareCovers.get(route)
  const fileUrl=new URL('..'+srcPath,import.meta.url)
  const info=await stat(fileUrl)
  const stamp=info.mtimeMs+':'+info.size+':'+crop
  const cached=coverCache.get(route)
  if(cached&&cached.stamp===stamp)return cached
  return dedupe('cover:'+route+':'+stamp,async()=>{
    const again=coverCache.get(route)
    if(again&&again.stamp===stamp)return again
    const raw=await readFile(fileUrl)
    let pipe=sharp(raw)
    if(crop>1){
      const meta=await pipe.metadata()
      const side=Math.floor(Math.min(meta.width,meta.height)/crop)
      pipe=pipe.extract({
        left:Math.floor((meta.width-side)/2),
        top:Math.floor((meta.height-side)/2),
        width:side,height:side
      })
    }
    const bytes=await pipe.resize(400,400,{fit:'cover',position:'centre'}).jpeg({quality:84,mozjpeg:true}).toBuffer()
    const etag='"sc-'+createHash('sha1').update(bytes).digest('base64url').slice(0,20)+'"'
    const entry={stamp,bytes,etag}
    coverCache.set(route,entry)
    return entry
  })
}
async function loadHtmlWithShareMeta(filePath,origin,campus=pageCampus.get(filePath),warmup=''){
  const base=await loadAsset(filePath,'text/html; charset=utf-8',campus)
  const key=filePath+'|'+base.stamp+'|'+origin+'|'+warmup
  const cached=htmlCache.get(key)
  if(cached)return cached
  return dedupe('html:'+key,async()=>{
    const again=htmlCache.get(key)
    if(again)return again
    const coverPath=campus?'/share-cover/'+campus+'.jpg':'/share-cover/home.jpg'
    const absCover=origin+coverPath
    const absUrl=origin+(campus?'/'+campus:'/')
    let html=base.raw.toString('utf8')
    const ogTitle=html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/)?.[1]||''
    const ogDesc=html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/)?.[1]||''
    const warmupTag=warmup&&!campus?`<meta name="qust-warmup" content="${warmup}">`:''
    const extraMeta=`<meta property="og:url" content="${absUrl}"><meta property="og:image" content="${absCover}"><meta property="og:image:width" content="400"><meta property="og:image:height" content="400"><meta itemprop="name" content="${ogTitle}"><meta itemprop="description" content="${ogDesc}"><meta itemprop="image" content="${absCover}">${warmupTag}`
    html=html.replace(/<meta\s+property="og:image"\s+content="[^"]*">/,()=>extraMeta)
    if(campus){
      // WeChat in-app share without JS-SDK often picks the first >=300x300 <img> in DOM.
      html=html.replace(/(<body[^>]*>)/,(_,m)=>`${m}<div aria-hidden="true" style="position:fixed;left:-9999px;top:0;width:320px;height:320px;overflow:hidden;opacity:.001;pointer-events:none"><img src="${absCover}" alt="" width="320" height="320" decoding="async" fetchpriority="low"></div>`)
    }
    const raw=Buffer.from(html,'utf8')
    const etag='"'+createHash('sha1').update(raw).digest('base64url').slice(0,22)+'"'
    const entry={raw,etag}
    if(htmlCache.size>=8)htmlCache.delete(htmlCache.keys().next().value)
    htmlCache.set(key,entry)
    return entry
  })
}
async function loadAsset(filePath,type,campus=pageCampus.get(filePath)){
  const fileUrl=new URL('..'+filePath,import.meta.url)
  const info=await stat(fileUrl)
  const stamp=info.mtimeMs+':'+info.size
  const cached=assetCache.get(filePath)
  if(cached&&cached.stamp===stamp)return cached
  return dedupe('asset:'+filePath+':'+stamp,async()=>{
    const again=assetCache.get(filePath)
    if(again&&again.stamp===stamp)return again
    let raw=await readFile(fileUrl)
    if(campus==='gaomi'){
      // Strip the inert offline payload once per build, before caching or inserting share tags.
      const endTag='<!--/gaomi-offline-->'
      const start=raw.indexOf('<!--gaomi-offline-->'),end=raw.indexOf(endTag)
      if(start>=0&&end>start)raw=Buffer.concat([raw.subarray(0,start),raw.subarray(end+endTag.length)])
    }
    const etag='"'+createHash('sha1').update(raw).digest('base64url').slice(0,22)+'"'
    const entry={stamp,type,raw,etag,webp:null,webpEtag:null}
    assetCache.set(filePath,entry)
    return entry
  })
}
// Only compress the final representation, after share metadata and ETag validation.
async function encodedBytes(entry,encoding){
  if(!encoding)return entry.raw
  if(!entry[encoding]){
    entry[encoding]=await dedupe('encode:'+entry.etag+':'+encoding,()=>encoding==='br'
      ?brAsync(entry.raw,{params:{[zc.BROTLI_PARAM_QUALITY]:5}})
      :gzAsync(entry.raw,{level:6}))
  }
  return entry[encoding]
}
function preferences(header=''){
  const weights=new Map()
  for(const item of header.toLowerCase().split(',')){
    const [name,...params]=item.split(';').map(s=>s.trim())
    const q=params.find(p=>/^q\s*=/.test(p))
    const value=q===undefined?1:Number(q.split('=')[1])
    weights.set(name,value>=0&&value<=1?value:0)
  }
  return weights
}
function chooseEncoding(header){
  const q=preferences(header)
  const br=q.get('br')??q.get('*')??0
  const gz=q.get('gzip')??q.get('*')??0
  const best=Math.max(br,gz)
  if(best>0&&best>=(q.get('identity')??0))return br>=gz?'br':'gzip'
  return (q.get('identity')??q.get('*'))===0?null:''
}
async function ensureWebp(filePath,entry){
  if(entry.webp)return entry
  const cfg=webpTargets.get(filePath)
  if(!cfg)return null
  return dedupe('webp:'+filePath+':'+entry.stamp,async()=>{
    if(entry.webp)return entry
    const webp=await sharp(entry.raw).resize(cfg.width,null,{withoutEnlargement:true}).webp({quality:cfg.quality,effort:5}).toBuffer()
    entry.webp=webp
    entry.webpEtag='"w-'+createHash('sha1').update(webp).digest('base64url').slice(0,20)+'"'
    return entry
  })
}
function matchEtag(req,etag){
  const header=req.headers['if-none-match']
  if(!header)return false
  return header.trim()==='*'||header.split(',').some(tag=>tag.trim().replace(/^W\//,'')===etag)
}
async function body(req,limit){
  const cl=req.headers['content-length']
  if(cl!==undefined){
    const len=Number(cl)
    check(Number.isFinite(len)&&len>=0&&len<=limit,'请求过大或长度无效',413)
  }
  const chunks=[]
  let size=0
  for await(const part of req){
    size+=part.length
    check(size<=limit,'请求超过上限',413)
    chunks.push(part)
  }
  return Buffer.concat(chunks)
}
function parsed(fn){
  try{return fn()}catch{check(false,'请求格式错误')}
}
async function processOne(file,i){
  check(file.size>0&&file.size<=10*MB,'第 '+(i+1)+' 张文件无效或超过 10 MB')
  try{
    const buf=Buffer.from(await file.arrayBuffer())
    const image=sharp(buf,{limitInputPixels:40000000,failOn:'error'})
    const meta=await image.metadata()
    if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)throw Error()
    const full=await image.rotate().resize(1920,1920,{fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer()
    const thumb=await sharp(full).resize(320,320,{fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer()
    return {full,thumb}
  }catch{check(false,'第 '+(i+1)+' 张无法读取，请选用 4000 万像素以内的 JPEG、PNG 或静态 WebP')}
}
async function readImages(files,convert){
  check(files.length>=1&&files.length<=6,'每次请上传 1–6 张照片')
  check(files.every(file=>file instanceof Blob),'上传文件格式无效')
  check(files.reduce((n,file)=>n+file.size,0)<=30*MB,'照片总大小不能超过 30 MB')
  const images=Array(files.length)
  for(let i=0;i<files.length;i+=2){
    const batch=files.slice(i,i+2).map((f,k)=>convert(f,i+k))
    // Finish both jobs before releasing an upload slot, even on invalid input.
    const done=await Promise.allSettled(batch)
    for(const [k,result] of done.entries()){
      if(result.status==='rejected')throw result.reason
      images[i+k]=result.value
    }
  }
  return images
}

export function photoServer({path,secret,trustProxy=process.env.QUST_TRUST_PROXY||false,publicOrigin=process.env.QUST_PUBLIC_ORIGIN||''}){
  check(typeof secret==='string'&&secret.length>=12,'管理员口令至少 12 位')
  const proxyMode=trustProxy===true||trustProxy==='1'?'proxy':trustProxy==='cloudflare'?'cloudflare':false
  const fixedOrigin=(()=>{
    if(!publicOrigin)return ''
    try{const u=new URL(publicOrigin);return u.protocol==='http:'||u.protocol==='https:'?u.origin:''}catch{return ''}
  })()
  const store=openStore(path), sessions=new Map(), limits=new Map()
  let uploads=0
  // The two concurrent submissions share the same two image conversion slots.
  const waiting=[]
  let available=2
  async function convert(file,index){
    if(available>0)available--
    else await new Promise(resolve=>waiting.push(resolve))
    try{return await processOne(file,index)}
    finally{
      if(waiting.length)waiting.shift()()
      else available++
    }
  }
  function clientIp(req){
    if(proxyMode==='cloudflare'){
      const cf=req.headers['cf-connecting-ip']
      if(typeof cf==='string'&&cf.trim())return cf.trim()
    }
    if(proxyMode){
      const real=req.headers['x-real-ip']
      if(typeof real==='string'&&real.trim())return real.trim()
      const xff=req.headers['x-forwarded-for']
      if(typeof xff==='string'&&xff.trim()){
        const hops=xff.split(',').map(s=>s.trim()).filter(Boolean)
        if(hops.length)return hops[hops.length-1]
      }
    }
    return req.socket.remoteAddress||'unknown'
  }
  function isSecure(req){
    return Boolean(req.socket.encrypted||(proxyMode&&req.headers['x-forwarded-proto']?.split(',')[0].trim()==='https'))
  }
  function requestOrigin(req){
    if(fixedOrigin)return fixedOrigin
    const rawHost=(proxyMode&&req.headers['x-forwarded-host']?.split(',')[0].trim())||req.headers.host||'127.0.0.1'
    const safeHost=/^[a-zA-Z0-9._:\-[\]]+$/.test(rawHost)?rawHost:'127.0.0.1'
    return (isSecure(req)?'https':'http')+'://'+safeHost
  }
  function rate(req,group,max){
    const now=Date.now()
    if(limits.size>500){
      for(const [k,v] of limits)if(v.until<=now)limits.delete(k)
    }
    const key=group+':'+clientIp(req)
    const entry=limits.get(key)
    if(!entry||entry.until<=now)limits.set(key,{until:now+60000,n:1})
    else check(++entry.n<=max,'操作频繁，请稍后再试',429)
  }
  function validOrigin(req){
    const origin=req.headers.origin
    if(!origin)return true
    if(fixedOrigin&&origin===fixedOrigin)return true
    const hosts=[req.headers.host]
    if(proxyMode&&req.headers['x-forwarded-host'])hosts.push(req.headers['x-forwarded-host'].split(',')[0].trim())
    return hosts.some(h=>h&&(origin==='http://'+h||origin==='https://'+h))
  }
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','same-origin')
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
    const head=req.method==='HEAD'
    const send=(value={},status=200,type='application/json; charset=utf-8',extra={})=>{
      const payload=typeof value==='string'||value instanceof Uint8Array?value:JSON.stringify(value)
      const len=typeof payload==='string'?Buffer.byteLength(payload):payload.byteLength
      res.writeHead(status,{'Content-Type':type,'Content-Length':len,...extra})
      res.end(head?undefined:payload)
    }
    const sendAsset=async(filePath,type,cacheControl,campus=pageCampus.get(filePath),warmup='')=>{
      const entry=type.startsWith('text/html')
        ? await loadHtmlWithShareMeta(filePath,requestOrigin(req),campus,warmup)
        : await loadAsset(filePath,type,campus)
      if(type.startsWith('text/html'))res.setHeader('Content-Security-Policy',campus==='gaomi'?gaomiCSP:CSP)
      res.setHeader('Cache-Control',cacheControl)
      if(webpTargets.has(filePath)){
        res.setHeader('Vary','Accept')
        const q=preferences(req.headers.accept)
        const webp=q.get('image/webp')??0
        const jpeg=q.get('image/jpeg')??q.get('image/*')??q.get('*/*')??0
        if(webp>0&&webp>=jpeg){
          await ensureWebp(filePath,entry)
          if(matchEtag(req,entry.webpEtag)){res.writeHead(304,{ETag:entry.webpEtag});return res.end()}
          return send(entry.webp,200,'image/webp',{ETag:entry.webpEtag})
        }
      }
      if(type.startsWith('text/')||type==='model/gltf-binary'){
        const enc=chooseEncoding(req.headers['accept-encoding'])
        res.setHeader('Vary','Accept-Encoding')
        if(enc===null){res.writeHead(406);return res.end()}
        const etag=enc?entry.etag.slice(0,-1)+'-'+enc+'"':entry.etag
        if(matchEtag(req,etag)){res.writeHead(304,{ETag:etag});return res.end()}
        const payload=await encodedBytes(entry,enc)
        const headers={ETag:etag}
        if(enc)headers['Content-Encoding']=enc
        return send(payload,200,type,headers)
      }
      if(matchEtag(req,entry.etag)){res.writeHead(304,{ETag:entry.etag});return res.end()}
      return send(entry.raw,200,type,{ETag:entry.etag})
    }
    try{
      const url=new URL(req.url,'http://localhost')
      const p=parsed(()=>decodeURIComponent(url.pathname))
      const token=req.headers.cookie?.match(/(?:^|; *)qust_session=([a-f0-9]{64})(?:;|$)/)?.[1]
      const expiry=token?sessions.get(token):0
      const admin=expiry>Date.now()
      if(expiry&&!admin)sessions.delete(token)
      if(req.method==='GET'||head){
        if(p==='/healthz'){
          check(store.healthy(),'存储不可用',503)
          return send({ok:true})
        }
        if(shareCovers.has(p)){
          const cover=await loadShareCover(p)
          res.setHeader('Cross-Origin-Resource-Policy','cross-origin')
          res.setHeader('Cache-Control','public, max-age=86400')
          if(matchEtag(req,cover.etag)){res.writeHead(304,{ETag:cover.etag});return res.end()}
          return send(cover.bytes,200,'image/jpeg',{ETag:cover.etag})
        }
        if(p.startsWith('/assets/')){
          const manifest=await loadManifest()
          const item=manifest?.assets?.[p]
          if(!item)return send({error:'未找到资源'},404)
          return await sendAsset('/dist/'+item.file,item.type,'public, max-age=31536000, immutable',undefined)
        }
        if(homeFiles.has(p)){
          const type=homeFiles.get(p)
          const filePath=p==='/'?'/index.html':p==='/favicon.ico'?'/shared/icon.png':p
          if(p==='/favicon.ico'||p==='/shared/icon.png')res.setHeader('Cross-Origin-Resource-Policy','cross-origin')
          const cache=type.startsWith('text/html')
            ? 'public, no-cache'
            : type.startsWith('text/')
              ? 'public, max-age=300, stale-while-revalidate=86400'
              : 'public, max-age=86400'
          const warmup=type.startsWith('text/html')?(await loadManifest())?.warmup?.join(',')||'':''
          return await sendAsset(filePath,type,cache,undefined,warmup)
        }
        if(p==='/api/photo-counts')return send(store.counts())
        if(p==='/admin'||pages.has(p)){
          res.writeHead(302,{Location:encodeURI(pages.get(p)??pages.get('/gaomi'))+(p==='/admin'?'#review':'')})
          return res.end()
        }
        if(pagePaths.has(p)){
          const campus=pageCampus.get(p)
          const manifest=await loadManifest()
          const onlineFile=manifest?.pages?.[campus]?'/dist/'+manifest.pages[campus]:p
          return await sendAsset(onlineFile,'text/html; charset=utf-8','public, no-cache',campus)
        }
        if(p==='/api/spots'){
          return send(store.list(url.searchParams.get('campus')))
        }
        const match=p.match(/^\/api\/photos\/([a-f0-9-]{36})(\/thumb)?$/)
        if(match){
          const item=store.image(match[1],!!match[2],admin)
          check(item,'照片不可用',404)
          if(item.visible){
            const etag='"p-'+match[1]+(match[2]?'-t':'-f')+'"'
            res.setHeader('Cache-Control','public, max-age=600, must-revalidate')
            if(matchEtag(req,etag)){res.writeHead(304,{ETag:etag});return res.end()}
            return send(item.bytes,200,'image/webp',{ETag:etag})
          }
          return send(item.bytes,200,'image/webp')
        }
        if(p==='/api/admin/queue'){
          check(admin,'请登录审核后台',401)
          return send({...store.queue(),spots:Object.keys(campuses).flatMap(id=>store.list(id))})
        }
        return send({error:'未找到页面'},404)
      }
      check(req.method==='POST'&&Object.hasOwn(campuses,req.headers['x-qust']),'无效请求',403)
      check(validOrigin(req),'来源不匹配',403)
      if(p==='/api/submissions'){
        rate(req,'upload',15)
        const bytes=await body(req,31*MB)
        let form
        try{form=await new Response(bytes,{headers:{'content-type':req.headers['content-type']}}).formData()}
        catch{check(false,'无效的上传表单')}
        const data=parsed(()=>JSON.parse(form.get('meta')))
        check(campusId(data?.campus)===req.headers['x-qust'],'投稿校区与当前页面不符')
        const key=form.get('receipt'),previous=store.receipt(key)
        check(!previous||previous.campus===data.campus,'该凭证已用于其他校区',409)
        if(previous)return send(previous)
        store.prepare(data)
        const files=form.getAll('photos')
        check(uploads<2,'图片正在处理中，请稍后再试',429)
        uploads++
        let images
        try{images=await readImages(files,convert)}finally{uploads--}
        return send(store.add(key,data,images),201)
      }
      const raw=await body(req,16384)
      const data=parsed(()=>JSON.parse(raw))
      check(data&&typeof data==='object','请求内容错误')
      if(p==='/api/status'||p==='/api/withdraw'){
        rate(req,'status',60)
        const row=p==='/api/status'?store.receipt(data.key):store.withdraw(data.key)
        check(row,'未找到该投稿',404)
        return send(row)
      }
      if(p==='/api/report'){
        rate(req,'report',8)
        store.report(data)
        return send()
      }
      const cookie=(value,age)=>res.setHeader('Set-Cookie','qust_session='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(isSecure(req)?'; Secure':''))
      if(p==='/api/admin/login'){
        rate(req,'login',10)
        check(typeof data.secret==='string'&&timingSafeEqual(Buffer.from(digest(secret)),Buffer.from(digest(data.secret))),'管理口令不正确',401)
        for(const [key,expiry] of sessions)if(expiry<Date.now())sessions.delete(key)
        const id=randomBytes(32).toString('hex')
        sessions.set(id,Date.now()+8*3600000)
        cookie(id,28800)
        return send()
      }
      check(admin,'请重新登录审核后台',401)
      switch(p){
        case '/api/admin/logout': sessions.delete(token);cookie('',0);break
        case '/api/admin/review': store.review(data);break
        case '/api/admin/edit-spot': store.editSpot(data);break
        case '/api/admin/hide': store.hide(data);break
        case '/api/admin/resolve': store.resolve(data);break
        default: check(false,'未知操作',404)
      }
      send()
    }catch(e){
      if(!e.status)console.error(e)
      send({error:e.status?e.message:'操作失败，请稍后再试'},e.status||500)
    }
  })
  server.requestTimeout=120000
  server.headersTimeout=15000
  server.keepAliveTimeout=60000
  server.once('listening',()=>{
    const warmFiles=[
      '/home/laoshan-m.jpg','/home/laoshan.jpg',
      '/home/card-laoshan.jpg','/home/card-sifang.jpg','/home/card-gaomi.jpg',
      '/home/sifang-m.jpg','/home/gaomi-m.jpg','/home/sifang.jpg','/home/gaomi.jpg'
    ]
    const timer=setTimeout(async()=>{
      for(const filePath of warmFiles){
        if(!server.listening)return
        try{
          const entry=await loadAsset(filePath,'image/jpeg')
          await ensureWebp(filePath,entry)
        }catch{}
      }
    },120)
    timer.unref()
  })
  server.on('close',()=>store.close())
  return server
}
