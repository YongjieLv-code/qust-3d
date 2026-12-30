import * as T from 'three'

export const SKY_NOISE_GLSL = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=.0;float a=.52;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.73,1.,-1.,1.73)*p+4.3;a*=.5;}return v;}`

export function unpackElevation(raw) {
  const unpack = g => {
    const bin = atob(g.d), out = new Float32Array(g.w * g.h)
    let p = 0, k = 0
    for (let y = 0; y < g.h; y++) {
      let prev = 0
      for (let x = 0; x < g.w; x++) {
        let b = bin.charCodeAt(p++); if (b > 127) b -= 256
        if (b === 127) {
          const lo = bin.charCodeAt(p++), hi = bin.charCodeAt(p++)
          let v = lo | (hi << 8); if (v > 32767) v -= 65536
          prev = v
        } else prev += b
        out[k++] = prev * .1
      }
    }
    return { x: g.x, z: g.z, step: g.step, w: g.w, h: g.h, data: out }
  }
  return { wide: unpack(raw.wide), near: unpack(raw.near) }
}

export function createCampusRenderer(world, onLost, onRestored) {
  let renderer
  try {
    renderer = new T.WebGLRenderer({ canvas: world, antialias: true, alpha: false, powerPreference: 'high-performance' })
  } catch (e) {
    const loader = document.getElementById('loader')
    if (loader) loader.innerText = '请使用支持 WebGL 2 的浏览器，并开启图形加速。'
    throw e
  }
  world.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    onLost?.()
    let tip = document.getElementById('glLost')
    if (!tip) {
      tip = document.createElement('div')
      tip.id = 'glLost'
      tip.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;background:rgba(12,33,52,.86);color:#fff;font:500 15px/1.6 system-ui,sans-serif;text-align:center;padding:24px'
      tip.innerHTML = '<div>三维画面因切换应用暂时挂起，正在尝试恢复…</div><button type="button" style="padding:8px 18px;border:0;border-radius:999px;background:#fff;color:#0c2134;font-weight:600;cursor:pointer">重新加载场景</button>'
      tip.querySelector('button').onclick = () => location.reload()
      document.body.append(tip)
    }
  }, false)
  world.addEventListener('webglcontextrestored', () => {
    document.getElementById('glLost')?.remove()
    renderer.shadowMap.needsUpdate = true
    onRestored?.()
  }, false)
  return renderer
}

export function resolveSkyUrl(source, small) {
  if (source && typeof source === 'object') return small ? (source.lite || source.full) : source.full
  return source
}

export function createSkyDome({ host, skyU, radius, widthSegs = 48, heightSegs = 28 }) {
  const sky = new T.Mesh(
    new T.SphereGeometry(radius, widthSegs, heightSegs),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: skyU,
      vertexShader: `
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: `uniform sampler2D env;varying vec3 dir;uniform vec3 horizon,zenith,cloud,sunDir;uniform float night,wxCloud;
${SKY_NOISE_GLSL}
void main(){
 vec3 v=normalize(dir);float h=max(0.,v.y);
 float s=max(0.,dot(sunDir,v));
 vec3 col=mix(horizon,zenith,1.-exp(-4.6*h));
 vec2 p=v.xz/(h+.1)*1.08-wxCloud*vec2(.025,.011);
 float c=smoothstep(.44,.72,fbm(p*vec2(.69,1.05)))*smoothstep(0.,.19,h);
 col=mix(col,cloud,c*.87);
 col+=vec3(1.,.73,.37)*(pow(s,10.)*.32+pow(s,900.)*1.6)*(1.-night);
 float drift=wxCloud*.0035;
 vec3 cloudDir=normalize(v-vec3(.13,0.,.055)*h*sin(wxCloud*.032));
 vec3 photo=texture2D(env,vec2(fract(atan(cloudDir.z,cloudDir.x)/6.283185+.19-drift),.5+asin(max(0.,cloudDir.y))/3.141592)).rgb;
 photo=mix(horizon,photo*vec3(.97,1.24,1.48),smoothstep(-.04,.10,h));
 col=mix(col,photo,.80*(1.-smoothstep(0.,.13,night)));
 col=mix(col,horizon,c*night*.22);
 vec2 sUV=vec2(atan(v.z,v.x)*190.,asin(h)*190.);
 col+=night*(1.-c)*step(.993,hash(floor(sUV)))*smoothstep(.22,.04,length(fract(sUV)-.5))*smoothstep(.08,.42,h)*.95;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
    })
  )
  sky.castShadow = false
  sky.receiveShadow = false
  sky.frustumCulled = false
  sky.renderOrder = 8
  host.add(sky)
  return sky
}

export function createCanopyMaterials(crowns, onLoad) {
  return [0, 1, 2, 3, 4].map(type => {
    const t = new T.TextureLoader().load(crowns[type], onLoad)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 2
    const m = new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, alphaTest: .38, shadowSide: T.DoubleSide })
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(-.16,.92,.04));'
      )
    }
    m.customProgramCacheKey = () => 'q_canopy'
    return m
  })
}

export function parseSharedView(hash, { setSunHour, timeOfDay, legacyMax = 2 } = {}) {
  const m = hash.split('&', 1)[0].match(/^#v=([-\d.,]+)$/)
  if (!m) return null
  const a = m[1].split(',').map(Number)
  if (a.length < 6 || a.slice(0, 6).some(n => !Number.isFinite(n))) return null
  if (Math.abs(a[0]) > 3000 || Math.abs(a[2]) > 3000 || a[3] < 3 || a[3] > 4500 || a[5] < -.2 || a[5] > 1.55) return null
  if (a.length >= 7 && Number.isFinite(a[6])) {
    if (a[6] >= 5 && a[6] <= 23) setSunHour?.(T.MathUtils.clamp(a[6], 5.5, 22))
    else if (timeOfDay) timeOfDay(T.MathUtils.clamp(Math.round(a[6]), 0, legacyMax))
  }
  return a.slice(0, 6)
}

export function bindCampusChrome({ stop, walk, releaseCursor }) {
  const fullBtn = document.getElementById('full')
  const modals = [['about','help'], ['project','infoBtn']]
  const settings = document.querySelectorAll('#tourSettings [data-control]')
  // The toolbar buttons remain the source of truth, including keyboard changes.
  function syncSettings() {
    for (const field of settings) {
      const control = document.getElementById(field.dataset.control)
      field.checked = control.getAttribute('aria-pressed') === 'true'
      field.disabled = field.dataset.control === 'audioBtn' && !walk.active
    }
  }
  for (const field of settings) {
    field.onchange = () => {
      document.getElementById(field.dataset.control).click()
      syncSettings()
    }
  }
  if (/^https?:$/.test(location.protocol)) {
    document.getElementById('homeLink').href = '/'
    if (!location.hash.startsWith('#review')) {
      try { localStorage.setItem('qust.lastCampus', document.body.dataset.campus) } catch {}
    }
  }
  for (const [id, btn] of modals) {
    const d = document.getElementById(id)
    document.getElementById(btn).onclick = () => {
      if (walk.active) releaseCursor()
      stop()
      if (id === 'about') syncSettings()
      d.showModal()
    }
    d.querySelector('.head button').onclick = () => d.close()
    d.onclick = e => {
      const r = d.getBoundingClientRect()
      if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close()
    }
  }
  document.querySelectorAll('a:not(#campus a):not(.jump):not([href^="mailto:"])').forEach(a => {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  })
  fullBtn.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      fullBtn.title = '请按 F11 切换全屏'
    }
  }
  document.addEventListener('fullscreenchange', () => {
    fullBtn.title = document.fullscreenElement ? '退出全屏' : '全屏'
  })
}

export function createFootstepAudio({ walk, audioBtn, setHint }) {
  let audioCtx, noiseBuffer
  function setSound(on) {
    if (on) {
      try {
        if (!audioCtx) {
          audioCtx = new AudioContext()
          noiseBuffer = audioCtx.createBuffer(1, Math.floor(.22 * audioCtx.sampleRate), audioCtx.sampleRate)
          const buf = noiseBuffer.getChannelData(0)
          for (let i = 0; i < buf.length; i++) buf[i] = Math.random() * 2 - 1
        }
        audioCtx.resume()
      } catch {
        setHint('当前浏览器无法启用音效')
        return
      }
    }
    walk.sound = on
    audioBtn.setAttribute('aria-pressed', on)
    if (walk.active) setHint(on ? '脚步声已开启' : '脚步声已关闭', 1700)
  }
  function play(running, filters, gainScale = 1) {
    if (!walk.sound || audioCtx?.state !== 'running') return
    const ctx = audioCtx, t = ctx.currentTime
    filters.forEach((f, i) => {
      const source = ctx.createBufferSource(), eq = ctx.createBiquadFilter(), amp = ctx.createGain()
      source.buffer = noiseBuffer
      eq.type = i ? 'bandpass' : 'lowpass'
      eq.frequency.value = f * (.92 + Math.random() * .16)
      const a = t + i * .044
      amp.gain.setValueAtTime(0, a)
      amp.gain.linearRampToValueAtTime((i ? .045 : .49) * (running ? 1.16 : 1) * gainScale, a + .009)
      amp.gain.exponentialRampToValueAtTime(.0001, a + .19)
      source.connect(eq).connect(amp).connect(ctx.destination)
      source.start(a)
      source.stop(a + .21)
    })
  }
  return { setSound, play }
}

export function createPointerLook({ world, body, walk, modalOpen, setHint, clearControls, aim }) {
  const locked = () => document.pointerLockElement === world
  let ignoreWarpUntil = 0
  function releaseCursor() {
    clearControls()
    if (locked()) document.exitPointerLock()
  }
  function grabCursor() {
    if (!walk.active || walk.touch || locked() || modalOpen()) return
    const fallback = () => {
      if (walk.active && !locked()) setHint('按住左键拖动环视 · WASD 行走 · P 返回航拍')
    }
    if (!world.requestPointerLock) { fallback(); return }
    ignoreWarpUntil = performance.now() + 220
    try { world.requestPointerLock()?.catch(fallback) } catch { fallback() }
  }
  document.addEventListener('pointerlockchange', () => {
    if (locked() && !walk.active) { document.exitPointerLock(); return }
    body.classList.toggle('captured', locked())
    if (!walk.active) return
    walk.drag = null
    if (locked()) {
      ignoreWarpUntil = performance.now() + 220
      setHint('WASD 行走　 Shift 跑步　 M 地图　 Esc 释放鼠标　 P 航拍', 5500)
    } else {
      clearControls()
      if (!modalOpen()) setHint('点击画面继续环视 · P 返回航拍')
    }
  })
  document.addEventListener('mousemove', e => {
    if (!walk.active || !locked() || modalOpen()) return
    // Do not rotate when the browser merely warps the pointer on acquisition.
    if (performance.now() < ignoreWarpUntil && Math.max(Math.abs(e.movementX), Math.abs(e.movementY)) > 115) return
    aim(e.movementX, e.movementY, .00223)
  })
  return { locked, releaseCursor, grabCursor }
}
