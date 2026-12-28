const cards=[...document.querySelectorAll('.campus')]
const local=location.protocol==='file:'
const lastKey='qust.lastCampus'
let warmed=false
function warmCampusRuntime(){
  if(warmed||local||navigator.connection?.saveData)return
  warmed=true
  const list=document.querySelector('meta[name="qust-warmup"]')?.content
  if(!list)return
  for(const href of list.split(',').filter(Boolean)){
    const link=document.createElement('link')
    link.rel='prefetch'
    link.as=href.endsWith('.css')?'style':'script'
    link.href=href
    document.head.append(link)
  }
}
for(const card of cards){
  if(!local)card.href='/'+card.dataset.id
  card.addEventListener('pointerenter',warmCampusRuntime,{once:true})
  card.addEventListener('focus',warmCampusRuntime,{once:true})
  card.addEventListener('click',()=>{try{localStorage.setItem(lastKey,card.dataset.id)}catch{}})
}
async function updateHome(){
  let last
  try{last=localStorage.getItem(lastKey)}catch{}
  for(const card of cards){
    const recent=last===card.dataset.id
    card.classList.toggle('recent',recent)
    const action=recent?'继续漫游':'进入漫游'
    card.querySelector('.enter span').textContent=action
    card.setAttribute('aria-label',card.querySelector('h2').textContent+'，'+action)
  }
  if(local){
    for(const card of cards)card.querySelector('.badge')?.remove()
    return
  }
  try{
    const res=await fetch('/api/photo-counts',{cache:'no-store'})
    if(!res.ok)return
    const counts=await res.json()
    for(const card of cards){
      const n=counts[card.dataset.id]
      if(Number.isSafeInteger(n))card.querySelector('.badge span').textContent=n+' 张实景'
    }
  }catch{/* The campus links remain available without the album service. */}
}
window.addEventListener('pageshow',updateHome)

const slides=[...document.querySelectorAll('.slide')]
const images=[...document.querySelectorAll('#backdrop img')]
const pause=document.querySelector('#pause')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const compact=matchMedia('(max-width: 780px)')
let paused=motion.matches||compact.matches,index=0,timer,request=0
function autoplay(){
  clearTimeout(timer)
  pause.classList.toggle('paused',paused)
  pause.setAttribute('aria-label',paused?'播放背景轮换':'暂停背景轮换')
  if(!paused&&!document.hidden&&!document.querySelector('dialog[open]')){
    timer=setTimeout(()=>change((index+1)%slides.length),12000)
  }
}
async function change(next){
  const id=++request
  const img=images[next]
  const source=img.parentElement?.querySelector('source[data-srcset]')
  if(source&&!source.hasAttribute('srcset'))source.srcset=source.dataset.srcset
  if(!img.hasAttribute('src'))img.src=img.dataset.src
  try{await img.decode()}catch{autoplay();return}
  if(id!==request)return
  index=next
  images.forEach((el,i)=>el.classList.toggle('current',i===index))
  slides.forEach((el,i)=>el.setAttribute('aria-pressed',i===index))
  autoplay()
}
slides.forEach((b,i)=>b.onclick=()=>change(i))
pause.onclick=()=>{paused=!paused;autoplay()}
motion.addEventListener('change',()=>{paused=motion.matches||compact.matches;autoplay()})
document.addEventListener('visibilitychange',autoplay)
autoplay()

const notice=document.querySelector('#notice')
let removeNotice
function notify(text){
  clearTimeout(removeNotice)
  const container=document.querySelector('dialog[open]')||document.body
  container.append(notice)
  notice.textContent=text
  notice.hidden=false
  removeNotice=setTimeout(()=>{notice.hidden=true},2400)
}
for(const button of document.querySelectorAll('.copy')){
  button.onclick=async()=>{
    const number=button.querySelector('b')
    try{
      await navigator.clipboard.writeText(number.textContent)
      notify('已复制 QQ 群号')
    }catch{
      const range=document.createRange()
      range.selectNodeContents(number)
      const selection=getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      let copied=false
      try{copied=document.execCommand('copy')}catch{}
      notify(copied?'已复制 QQ 群号':'群号已选中，请手动复制')
    }
  }
}
for(const button of document.querySelectorAll('[data-dialog]')){
  button.onclick=()=>{
    document.querySelector('dialog[open]')?.close()
    document.getElementById(button.dataset.dialog).showModal()
    autoplay()
  }
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('.close').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    const box=dialog.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close()
  }
  dialog.onclose=()=>{notice.hidden=true;autoplay()}
}

const finder=window.mountCampusSearch(document.querySelector('#findCampus'),null,()=>clearTimeout(timer))
finder.onclose=autoplay
