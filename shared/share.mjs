// Keep URL serialization paired with the viewer's parseSharedView contract.
export function viewHash(pose,hour){
  const values=pose.map((n,i)=>Number(n.toFixed(i<4?1:3)))
  return '#v='+values.join(',')+','+Number(hour.toFixed(2))
}

let timer
function host(){
  return document.querySelector('dialog[open]')||document.body
}
export function showToast(text,ms=2800){
  let el=document.getElementById('toast')
  if(!el){
    el=document.createElement('output')
    el.id='toast'
    el.setAttribute('role','status')
  }
  host().append(el)
  el.textContent=text
  el.classList.add('show')
  clearTimeout(timer)
  timer=setTimeout(()=>el.classList.remove('show'),ms)
}

async function share(hash,message){
  const campus=document.body.dataset.campus
  const online=/^https?:$/.test(location.protocol)
  const url=(online?location.origin+'/'+campus:location.href.split('#')[0])+hash
  try{history.replaceState(null,'',hash)}catch{}
  try{
    await navigator.clipboard.writeText(url)
  }catch{
    const field=document.createElement('textarea')
    field.value=url
    field.style.cssText='position:fixed;opacity:0'
    host().append(field)
    field.select()
    let copied=false
    try{copied=document.execCommand('copy')}catch{}
    field.remove()
    if(!copied)return showToast('请长按或手动复制地址栏链接')
  }
  showToast(message)
}
export const shareView=(pose,hour,suffix='')=>share(viewHash(pose,hour)+suffix,'已复制当前视角链接，发给校友可直达同款机位')
export const shareSpot=spot=>share('#spot='+spot.id,'已复制「'+spot.title+'」分享链接')
