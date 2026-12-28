import {filmCard} from './film-card.mjs'

// A single live WebGL view sits underneath the optional photo overlay.
// Local references never enter the export canvas or the album upload path.
export function mountStudio({camera,renderer,scene,world,campusName,prepare,refresh,notify}){
  const get=id=>document.getElementById(id)
  const studio=get('studio'),split=get('split'),photo=get('reference'),lens=get('lens')
  const division=get('division'),file=get('refFile'),shutter=get('shutter')
  let localURL='',returnToAlbum=null,oldZoom
  function zoom(value){
    camera.zoom=value
    camera.updateProjectionMatrix()
    refresh()
  }
  lens.oninput=()=>{
    get('zoomText').textContent=Number(lens.value)+'×'
    zoom(oldZoom*Number(lens.value))
  }
  function toggle(id,fn=()=>{}){
    const button=get(id)
    button.onclick=()=>{
      const next=button.getAttribute('aria-pressed')!=='true'
      button.setAttribute('aria-pressed',String(next))
      fn(next)
    }
  }
  toggle('guideGrid',on=>get('thirds').hidden=!on)
  toggle('postcard',on=>shutter.textContent=on?'预览明信片':'保存照片')
  toggle('fitRef',on=>photo.classList.toggle('fit',on))
  const preview=get('cardPreview'),print=get('cardPrint'),title=get('cardTitle')
  const campus=document.body.dataset.campus
  let film=true,frame,inscribe
  function showStyle(useFilm){
    film=useFilm
    title.hidden=!film
    get('filmStyle').setAttribute('aria-pressed',String(film))
    get('simpleStyle').setAttribute('aria-pressed',String(!film))
    if(film){
      inscribe=filmCard(print,frame,campusName,campus)
      inscribe(title.value)
    }else{
      const w=frame.width,h=frame.height,size=Math.max(14,Math.round(Math.min(w,h)*.038))
      print.width=w;print.height=h+size*3
      const ctx=print.getContext('2d')
      ctx.drawImage(frame,0,0)
      ctx.fillStyle='#fbfaf4';ctx.fillRect(0,h,w,size*3)
      ctx.textBaseline='middle'
      ctx.fillStyle='#163f43';ctx.font='bold '+size+'px sans-serif'
      ctx.fillText('青岛科技大学 · '+campusName+'校区',size,h+size*1.5,w*.68)
      ctx.textAlign='right';ctx.fillStyle='#087d79';ctx.font='bold '+size*.7+'px sans-serif'
      ctx.fillText('QUST-3D',w-size,h+size*1.5,w*.21)
    }
  }
  title.oninput=()=>inscribe(title.value)
  get('filmStyle').onclick=()=>{if(!film)showStyle(true)}
  get('simpleStyle').onclick=()=>{if(film)showStyle(false)}
  get('retake').onclick=()=>preview.close()
  preview.onclose=()=>{
    frame=inscribe=null
    print.width=print.height=0
  }
  function open(){
    if(!studio.hidden)return
    prepare()
    oldZoom=camera.zoom
    document.body.classList.add('framing')
    studio.hidden=false
  }
  function resetReference(){
    photo.removeAttribute('src')
    if(localURL)URL.revokeObjectURL(localURL)
    localURL=''
    split.hidden=get('fitRef').hidden=get('endCompare').hidden=true
    shutter.hidden=get('postcard').hidden=false
  }
  function exit(){
    resetReference()
    studio.hidden=true
    document.body.classList.remove('framing')
    lens.value='1';get('zoomText').textContent='1×'
    zoom(oldZoom)
    const back=returnToAlbum
    returnToAlbum=null
    back?.()
  }
  get('shoot').onclick=open
  get('exitStudio').onclick=exit
  get('endCompare').onclick=resetReference
  division.oninput=()=>split.style.setProperty('--portion',division.value+'%')
  function compare(url,title,back){
    open()
    resetReference()
    if(back)returnToAlbum=back
    if(url.startsWith('blob:'))localURL=url
    division.value=50;division.oninput()
    split.hidden=get('fitRef').hidden=get('endCompare').hidden=false
    shutter.hidden=get('postcard').hidden=true
    get('compareName').textContent='实景  /  3D  ·  '+title
    photo.onerror=()=>{
      if(!photo.hasAttribute('src'))return
      resetReference();notify('照片加载失败，请换一张照片')
    }
    photo.src=url
  }
  get('importRef').onclick=()=>file.click()
  file.onchange=()=>{
    const image=file.files[0]
    if(image)compare(URL.createObjectURL(image),'本地照片')
    file.value=''
  }
  // Suppress tour shortcuts without blocking normal camera drag and wheel events.
  window.addEventListener('keydown',e=>{
    if(studio.hidden)return
    e.stopImmediatePropagation()
    if(preview.open)return
    if(e.key==='Escape'){e.preventDefault();exit()}
  },true)
  async function save(canvas,suffix){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    if(!blob)throw Error()
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='QUST-3D-'+campusName+'-'+suffix+Date.now()+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
  get('saveCard').onclick=async()=>{
    const button=get('saveCard')
    button.disabled=true
    try{
      await save(print,film?'胶片-':'简约-')
      preview.close()
    }catch{button.textContent='保存失败，重试'}
    finally{button.disabled=false}
  }
  shutter.onclick=async()=>{
    shutter.disabled=true
    try{
      if(renderer.getContext().isContextLost())throw Error()
      // Read before the browser discards the WebGL back buffer.
      renderer.render(scene,camera)
      if(get('postcard').getAttribute('aria-pressed')==='true'){
        frame=document.createElement('canvas')
        frame.width=world.width;frame.height=world.height
        frame.getContext('2d').drawImage(world,0,0)
        title.value=(document.body.classList.contains('onFoot')?get('walkName'):document.querySelector('#caption h1')).textContent
        get('saveCard').textContent='保存明信片'
        showStyle(film)
        preview.showModal()
      }else await save(world,'')
    }catch{notify('暂时无法导出照片，请稍后重试')}
    finally{shutter.disabled=false}
  }
  return {compare}
}
