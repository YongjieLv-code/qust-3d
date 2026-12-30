import fs from 'node:fs'
import campuses from './campuses.json' with {type:'json'}
import pages from './campus-pages.json' with {type:'json'}
import {catalog} from './build-search.mjs'
import {packElevationFile} from './pack-elevation.mjs'

const file=path=>new URL('../'+path,import.meta.url)
const read=path=>fs.readFileSync(file(path),'utf8')
const image=path=>fs.readFileSync(file(path)).toString('base64')
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const sceneParts={
  gaomi:['ground','water','dorm','architecture','library-detail','trees','street','exterior','landscape'],
  laoshan:['terrain','library','buildings','axis','library-detail','place','facades','landscape'],
  sifang:['materials','terrain','hall-detail','buildings','landmarks','landscape']
}
export const campusIds=Object.keys(campuses)
export const campusCss=id=>read(id+'/'+(id==='gaomi'?'style':id)+'.css')
export const toolsCss=()=>read('shared/photos.css')+read('home/search.css')

// Both bundles and the inspection tools use exactly the same module order.
export function campusSource(id,{sky,crowns}={}){
  const parts=['base',...sceneParts[id],'navigation','light','views','input']
  if(pages[id].architecture)parts.push('study')
  parts.push('atlas','../shared/gestures','walk','../shared/walk-controls')
  if(pages[id].people)parts.push('life')
  parts.push('../shared/chrome','../shared/photos')
  return parts.map(name=>read(id+'/'+name+'.part')).join('\n')
    .replace('__ELEV__',()=>packElevationFile(file(id+'/elevation.json')))
    .replace('__SKY_SRC__',()=>JSON.stringify(sky??'data:image/webp;base64,'+image('shared/sky.webp')))
    .replace('__CROWNS__',()=>JSON.stringify(crowns??Array.from({length:5},(_,i)=>'data:image/webp;base64,'+image('shared/crown'+i+'.webp'))))
}

const standard=[['sun','晴昼'],['sunset','黄昏'],['moon','夜景']]
const fourPeriods=[['dawn','清晨','清晨 (06:30 · 东偏北低阳)'],['sun','正午','正午 (12:15 · 高仰角正阳)'],
  ['sunset','黄昏','黄昏 (17:45 · 西偏北斜阳)'],['moon','蓝调','蓝调夜景 (20:30 · 暮光透灯)']]

function campusLinks(current){
  const navigation=[],introductions=[]
  for(const id of campusIds){
    const name=escape(campuses[id].name),page=pages[id],active=id===current
    const href='../'+id+'/'+escape(campuses[id].page)
    const label=name+'<b>校区</b>'
    navigation.push(active
      ?`<span class="active" aria-current="page" title="当前：${name}校区">${label}</span>`
      :`<a href="${href}" title="切换至${name}校区">${label}</a>`)
    const jump=active?'':`<a class="jump" href="${href}">前往漫游 →</a>`
    const tag=page.inProgress?'开发完善中':escape(page.version)
    const text=escape(page.intro.replace('{count}',catalog[id].stops.length))
    introductions.push(`<div><strong><span>${name}校区${jump}</span><span class="tag${page.inProgress?' wip':''}">${tag}${active?' · 当前':page.inProgress?'':' · 已开放'}</span></strong>${text}</div>`)
  }
  return {navigation:navigation.join(''),introductions:introductions.join('\n')}
}

export function campusPage(id){
  const cfg=pages[id],first=escape(catalog[id].stops[0][0])
  const presets=cfg.fourPeriods?fourPeriods:standard
  const minutes=Math.round(Number(cfg.sunHour)*60)
  const fields={
    ...Object.fromEntries(Object.entries(cfg).map(([k,v])=>[k,escape(v)])),
    ...campusLinks(id),id,name:escape(campuses[id].name),english:id.toUpperCase(),first,
    time:Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0'),
    phase:cfg.fourPeriods?'正午':'晴昼',
    periods:presets.map(([icon,label,title=label])=>`<button data-i="${icon}" title="${title}">${label}</button>`).join(''),
    sunKeys:'数字 '+presets.map((_,i)=>i+1).join('、')+' 切换'+presets.map(p=>p[1]).join('、')+'。拖动右上角滑块可调整日照时刻。',
    peopleKey:cfg.people?'，H 切换模拟行人':'',
    peopleSetting:cfg.people?'<div id="peopleRow"><span>校园行人和跑者</span><button id="peopleBtn" data-i="people" title="显示或隐藏模拟行人"></button></div>':'',
    architecture:cfg.architecture?read(id+'/architecture-ui.part'):'',
    archButton:cfg.architecture?'<button id="archBtn" class="glass" data-i="book" title="展开 SVG 建筑立面测绘图与材料肌理板" aria-expanded="false">建筑图解 · 材料板</button>':'',
    archHelp:cfg.architecture?'<dt>建筑图解</dt><dd>点左下角「建筑图解 · 材料板」查看立面线稿和材料肌理，点材料块查看产地、规格与工艺。</dd>':'',
    photos:read('shared/photos-ui.html'),
    walk:read('shared/walk-ui.html').replace('{{first}}',()=>first),
    details:read(id+'/template.html').replace('{{credits}}',()=>read('shared/credits.html')),
    offline:id==='gaomi'?'<!--gaomi-offline-->__OFFLINE__<!--/gaomi-offline-->':''
  }
  return read('shared/campus.html').replace(/{{(\w+)}}/g,(_,key)=>{
    if(!Object.hasOwn(fields,key))throw Error('Missing campus field: '+key)
    return fields[key]
  }).replace('__LICENSE__',()=>read('node_modules/three/LICENSE'))
}

export function offlinePage(id,js,assets=''){
  if(id==='gaomi'&&!assets)throw Error('Missing offline ground and student models')
  const html=campusPage(id)
    .replace('__STYLE__',()=>read('shared/style.css')+campusCss(id)+toolsCss())
    .replaceAll('__ICON__',()=>image('shared/icon.png'))
    .replace('__LOGO__',()=>image('shared/logo.png'))
    .replace('__OFFLINE__',()=>assets)
    .replace('__JS__',()=>js.replace(/<\/script/gi,'<\\/script'))
  if(/__(SKY|SKY_SRC|LOGO|ICON|CROWNS|PHOTOS|WALK|STYLE|JS|LICENSE|ELEV|GROUND|OFFLINE)__/.test(html))throw Error('Missing inline asset: '+id)
  return html
}

export function writeOffline(id,js,assets){
  const html=offlinePage(id,js,assets)
  fs.writeFileSync(file(id+'/'+campuses[id].page),html)
  console.log('Built',id,Buffer.byteLength(html),'bytes')
}
