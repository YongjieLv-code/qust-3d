// Also bundled into each standalone viewer. Only public albums are requested.
window.mountCampusSearch=function(trigger,visit,prepare=()=>{}){
  const campuses=window.qustPlaces
  const here=document.body.dataset.campus
  const online=/^https?:$/.test(location.protocol)
  const dialog=document.createElement('dialog')
  dialog.id='finder'
  dialog.setAttribute('aria-label','全局搜索')
  dialog.innerHTML=`
    <div class="findHead"><input type="search" placeholder="搜索景点、楼号、食堂或实景" aria-label="搜索三校区" autofocus autocomplete="off"><button type="button">取消</button></div>
    <div class="findTabs"></div><div class="findStatus" role="status"></div>
    <div class="findRows"></div>`
  document.body.append(dialog)
  const input=dialog.querySelector('input'),tabs=dialog.querySelector('.findTabs')
  const rows=dialog.querySelector('.findRows'),status=dialog.querySelector('.findStatus')
  const ids=Object.keys(campuses).sort((a,b)=>Number(b===here)-Number(a===here))
  const base=[]
  for(const id of ids){
    campuses[id].stops.forEach(([title,en],i)=>base.push({id,title,key:'s'+i,type:'景点',extra:en}))
    for(const [key,title,kind] of campuses[id].buildings)
      base.push({id,title,key:'b'+key,type:'楼栋',extra:kind==='dormitory'?'宿舍 公寓':''})
  }
  let filter='',albums=[],generation=0,failed=0,pending=0
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·-]/g,'')
    .replaceAll('校区','').replaceAll('学生','').replaceAll('宿舍','公寓').replaceAll('食堂','餐厅')
    .replaceAll('运动场','田径场').replace(/(\d+)号楼/g,'$1')
  function go(item,onFoot){
    dialog.close()
    const {id,key,spot}=item
    if(id===here)return visit(item,onFoot)
    try{localStorage.setItem('qust.lastCampus',id)}catch{}
    const url=online?'/'+id:(here?'../':'')+id+'/'+campuses[id].page
    location.href=url+(spot?'#spot='+spot.id:'#place='+key+(onFoot?'.walk':''))
  }
  function draw(reset=false){
    const terms=input.value.trim().split(/\s+/).map(normalize).filter(Boolean)
    const found=[]
    for(const item of [...base,...albums]){
      if(filter&&filter!==item.id)continue
      const title=normalize(item.title),campus=campuses[item.id].name
      const aliases=title.replace('公寓','').replace(/^m(\d+)$/,'m$1教学楼')
      const haystack=campus+title+' '+campus+aliases+' '+normalize(item.type+item.extra)
      if(!terms.every(q=>haystack.includes(q)))continue
      const rank=terms.length?terms.reduce((r,q)=>r+(title===q?0:title.startsWith(q)?1:title.includes(q)?2:3),0):0
      found.push({item,rank})
    }
    found.sort((a,b)=>a.rank-b.rank)
    status.textContent=(found.length?found.length+' 个结果':'未找到地点，试试「图书馆」或「M3」')+
      (pending?' · 正在加载实景':failed?' · 部分相册暂不可用':'')
    const fragment=document.createDocumentFragment()
    for(const {item} of found){
      const row=document.createElement('div'),main=document.createElement('button')
      const title=document.createElement('strong'),info=document.createElement('small')
      title.textContent=item.title
      info.textContent=campuses[item.id].name+'校区 · '+item.type
      main.append(title,info)
      row.dataset.result=item.id+':'+(item.key||item.spot.id)
      main.title=item.spot?'查看实景':'飞往这里'
      main.onclick=()=>go(item,false)
      row.append(main)
      if(!item.spot){
        const walk=document.createElement('button')
        walk.textContent='步行抵达'
        walk.setAttribute('aria-label','步行抵达'+item.title)
        walk.onclick=()=>go(item,true)
        row.append(walk)
      }
      fragment.append(row)
    }
    const focused=rows.contains(document.activeElement)?document.activeElement:null
    const previous=rows.scrollTop
    rows.replaceChildren(fragment)
    if(focused){
      const row=Array.from(rows.children).find(el=>el.dataset.result===focused.parentNode.dataset.result)
      row?.children[focused===focused.parentNode.firstChild?0:1]?.focus({preventScroll:true})
    }
    rows.scrollTop=reset?0:previous
  }
  for(const id of ['',...ids]){
    const tab=document.createElement('button')
    tab.textContent=id?campuses[id].name:'全部校区'
    tab.onclick=()=>{
      filter=id
      for(const el of tabs.children)el.setAttribute('aria-pressed',String(el===tab))
      draw(true)
    }
    tabs.append(tab)
  }
  input.oninput=()=>draw(true)
  dialog.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){e.preventDefault();dialog.close();return}
    if(e.target===input&&e.key==='Enter'){e.preventDefault();rows.querySelector('button')?.click()}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault()
      const choices=[input,...rows.querySelectorAll('button:first-child')]
      choices[Math.max(0,choices.indexOf(e.target)+(e.key==='ArrowDown'?1:-1))]?.focus()
    }
  }
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    const r=dialog.getBoundingClientRect()
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
  }
  trigger.onclick=()=>{
    prepare()
    const token=++generation
    input.value='';albums=[];failed=0;pending=online?ids.length:0
    tabs.firstChild.click()
    dialog.showModal();input.focus()
    if(online)for(const id of ids){
      fetch('/api/spots?campus='+id,{cache:'no-store'}).then(res=>res.json()).then(list=>{
        if(generation!==token)return
        for(const spot of list)albums.push({id,spot,title:spot.title,type:'实景相册',extra:spot.description||''})
      }).catch(()=>{if(generation===token)failed++}).finally(()=>{
        if(generation===token){pending--;if(dialog.open)draw()}
      })
    }
  }
  return dialog
}
