import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'
import { photoServer } from './server.mjs'

const dir=process.env.QUST_DATA_DIR
  ? resolve(process.env.QUST_DATA_DIR)
  : fileURLToPath(new URL('../photo-data/',import.meta.url))
mkdirSync(dir,{recursive:true,mode:0o700})
let secret=process.env.QUST_ADMIN_PASSWORD
if(!secret){
  const file=join(dir,'admin-key.txt')
  if(!existsSync(file))writeFileSync(file,randomBytes(18).toString('base64url'),{flag:'wx',mode:0o600})
  secret=readFileSync(file,'utf8').trim()
  console.log('本机审核口令文件',file)
}
const host=process.env.HOST||'127.0.0.1'
const port=Number(process.env.PORT||3310)
const trustProxy=process.env.QUST_TRUST_PROXY||false
const publicOrigin=process.env.QUST_PUBLIC_ORIGIN||''
// Keep the original database path so existing albums and receipts survive upgrades.
const server=photoServer({path:join(dir,'gaomi.sqlite'),secret,trustProxy,publicOrigin})
server.listen(port,host,()=>{
  const shownHost=host==='0.0.0.0'?'127.0.0.1':host
  console.log('三校区漫游首页 http://'+shownHost+':'+server.address().port+'/')
  console.log('统一审核后台 http://'+shownHost+':'+server.address().port+'/admin')
  console.log('健康检查 http://'+shownHost+':'+server.address().port+'/healthz')
  if(trustProxy)console.log('已启用反代信任模式 (QUST_TRUST_PROXY='+trustProxy+')')
  if(publicOrigin)console.log('已锁定公网域名 (QUST_PUBLIC_ORIGIN='+publicOrigin+')')
})
let stopping=false
for(const signal of ['SIGINT','SIGTERM']){
  process.on(signal,()=>{
    if(stopping)return
    stopping=true
    server.close(()=>process.exit(0))
    server.closeIdleConnections?.()
    setTimeout(()=>{server.closeAllConnections?.();setTimeout(()=>process.exit(0),500).unref()},4500).unref()
  })
}
