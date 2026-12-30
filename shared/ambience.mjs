// Locally synthesised environmental sound effects. No media downloads.
function shoreDistance({x,y,z},shore){
  if(!shore)return Infinity
  let best=Infinity
  for(let i=0;i<shore.length;i++){
    const [a,b]=shore[i],[c,d]=shore[(i+1)%shore.length]
    const dx=c-a,dz=d-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,(x-a-t*dx)**2+(z-b-t*dz)**2)
  }
  return Math.sqrt(best)
}

function createLayers(ctx,output){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*9,ctx.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  function noise(hz,q,rate){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    gain.gain.value=0
    source.buffer=buffer;source.loop=true;source.playbackRate.value=rate
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
    source.connect(filter);filter.connect(gain);gain.connect(output)
    source.start(0,Math.random()*8)
    return value=>gain.gain.setTargetAtTime(value,ctx.currentTime,.28)
  }
  const wind=noise(330,.72,.83),leaves=noise(1750,.85,1.13)
  const rain=noise(4300,.62,.97),shore=noise(780,1.35,.71)
  let nextBird=0,nextDrop=0
  function chirp(at,frequency){
    const voice=ctx.createOscillator(),volume=ctx.createGain()
    voice.frequency.setValueAtTime(frequency,at)
    voice.frequency.exponentialRampToValueAtTime(frequency*1.48,at+.045)
    voice.frequency.exponentialRampToValueAtTime(frequency*.89,at+.135)
    volume.gain.setValueAtTime(0,at)
    volume.gain.linearRampToValueAtTime(.026,at+.022)
    volume.gain.exponentialRampToValueAtTime(.0001,at+.146)
    voice.connect(volume);volume.connect(output)
    voice.start(at);voice.stop(at+.15)
  }
  return ({season,weather,day,water,gust})=>{
    const t=ctx.currentTime,wet=weather==='rain',winter=season==='winter'
    wind((.105+.14*gust)*(wet?1.45:1))
    leaves((winter ? .012 : .051)*gust)
    rain(wet ? .15+.044*gust : 0)
    shore(water*(.085+.09*Math.sin(t*1.6)**4))
    if(wet&&t>=nextDrop){
      const drop=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
      drop.buffer=buffer
      filter.type='bandpass';filter.frequency.value=900+Math.random()*3100;filter.Q.value=4
      gain.gain.setValueAtTime(.18,t);gain.gain.exponentialRampToValueAtTime(.001,t+.064)
      drop.connect(filter);filter.connect(gain);gain.connect(output)
      drop.start(t,Math.random()*8,.07)
      nextDrop=t+.06+Math.random()*.14
    }
    if(day&&!wet&&!winter&&t>=nextBird){
      const f=1900+Math.random()*1200
      chirp(t,f)
      if(Math.random()>.33)chirp(t+.18+Math.random()*.1,f*1.09)
      nextBird=t+(season==='spring'?3:6)+Math.random()*8
    }
  }
}

export function ambience(camera,shore,elevation){
  const button=document.getElementById('ambientToggle'),volume=document.getElementById('ambientVolume')
  let ctx,master,mix,enabled=false,last=-1,conditions
  function adjust(){
    if(!master)return
    master.gain.setTargetAtTime(enabled&&!document.hidden?Number(volume.value)/100:0,ctx.currentTime,.05)
  }
  function update(){
    if(!enabled||document.hidden||!conditions||ctx.currentTime-last<.12)return
    last=ctx.currentTime
    const {season,weather,day}=conditions
    const distance=Math.hypot(shoreDistance(camera.position,shore),camera.position.y-elevation)
    const gust=.52+.28*Math.sin(last*.69)+.19*Math.sin(last*1.65)
    mix({season,weather,day,water:Math.max(0,1-distance/52),gust})
  }
  button.onclick=async()=>{
    button.disabled=true
    try{
      if(!ctx){
        ctx=new AudioContext()
        master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
        mix=createLayers(ctx,master)
      }
      if(!enabled)await ctx.resume()
      enabled=!enabled
      button.setAttribute('aria-pressed',String(enabled))
      clearInterval(timer)
      if(enabled)timer=setInterval(update,150)
      adjust();update()
      if(!enabled)await ctx.suspend()
    }catch{button.textContent='音效不可用'}
    finally{button.disabled=false}
  }
  volume.oninput=adjust
  document.addEventListener('visibilitychange',()=>{
    if(!enabled)return
    adjust()
    if(document.hidden)ctx.suspend()
    else ctx.resume()
  })
  // Audio continues even when rendering is idle or the weather panel is open.
  let timer
  window.addEventListener('pagehide',e=>{
    if(!e.persisted){clearInterval(timer);ctx?.close()}
  })
  return (season,weather,day)=>{conditions={season,weather,day}}
}
