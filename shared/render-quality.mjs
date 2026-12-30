// Select geometry and texture budgets once. Resizing only changes the drawing buffer.
export function deviceProfile(renderer) {
  const gl = renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const adapter = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
  const software = /swiftshader|llvmpipe|software|lavapipe/i.test(adapter)
  const phone = innerWidth < 750 || (matchMedia('(pointer:coarse)').matches && innerHeight < 750)
  return {software, small: software || phone || (navigator.deviceMemory || 8) < 5}
}

export const presets={
  low:      {title:'流畅',dpr:1,   pixels:1200000,shadow:1024,ao:0,radius:1},
  standard: {title:'标准',dpr:1.5, pixels:2200000,shadow:2048,ao:0,radius:1.15},
  high:     {title:'高清',dpr:1.85,pixels:3400000,shadow:4096,ao:8,radius:1.55},
  ultra:    {title:'极致',dpr:2.25,pixels:5200000,shadow:4096,ao:16,radius:1.85}
}

export function createRenderQuality({small, software}) {
  const recommended=small||software?'standard':'high'
  let mode=recommended,scale=software ? .55 : 1
  function choose(name){
    if(!Object.hasOwn(presets,name))return false
    mode=name
    scale=software ? ({low:.48,standard:.55,high:.85,ultra:1})[name] : 1
    resetSamples()
    return true
  }
  let previous = null, elapsed = 0, samples = 0, fastWindows = 0

  function ratio(width, height, dpr) {
    const {dpr:maxDpr,pixels}=presets[mode]
    const cap = Math.sqrt(pixels / Math.max(1, width * height))
    return Math.min(dpr, software?1:maxDpr, cap) * scale
  }

  function resize(renderer, canvas) {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight)
    const dpr = ratio(width, height, devicePixelRatio)
    if (renderer.getPixelRatio() === dpr && canvas.width === Math.floor(width * dpr) &&
        canvas.height === Math.floor(height * dpr)) return false
    renderer.setDrawingBufferSize(width, height, dpr)
    return true
  }

  function resetSamples() {
    previous = null
    elapsed = samples = fastWindows = 0
  }

  // Count only adjacent moving frames. Idle water, loading, tabs and dialogs
  // must not look like a slow GPU. One second down, three stable seconds up.
  function sample(now, moving) {
    if (software) return false
    if (!moving) {
      previous = null
      return false
    }
    const dt = previous === null ? 0 : now - previous
    previous = now
    if (dt <= 0 || dt > 250) return false
    elapsed += dt
    samples++
    if (elapsed < 1000) return false
    const fps = samples * 1000 / elapsed
    elapsed = samples = 0
    fastWindows = fps >= 55 ? fastWindows + 1 : 0
    const next = fps < 36 ? Math.max(.73, scale - .09)
      : fastWindows >= 3 ? Math.min(1, scale + .045) : scale
    if (next === scale) return false
    fastWindows = 0
    scale = next
    return true
  }

  function animationDue(sinceDraw, water, people = false) {
    if (!water && !people) return false
    const fps = scale < .8 ? (people ? 20 : 12) : (people ? 30 : 24)
    return sinceDraw >= 1000 / fps - 1
  }

  return {
    get shadowSize(){return Math.min(presets[mode].shadow,software?(presets[mode].ao?2048:1024):small?2048:4096)},
    get mode(){return mode},get profile(){return presets[mode]},recommended,choose,ratio, resize, resetSamples, sample, animationDue}
}
