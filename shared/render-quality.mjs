// Select geometry and texture budgets once. Resizing only changes the drawing buffer.
export function deviceProfile(renderer) {
  const gl = renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const adapter = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
  const software = /swiftshader|llvmpipe|software|lavapipe/i.test(adapter)
  const phone = innerWidth < 750 || (matchMedia('(pointer:coarse)').matches && innerHeight < 750)
  return {software, small: software || phone || (navigator.deviceMemory || 8) < 5}
}

export function createRenderQuality({small, software}) {
  const maxDpr = software ? 1 : small ? 1.5 : 1.85
  const pixels = small ? 2200000 : 3400000
  const shadowSize = software ? 1024 : small ? 2048 : 4096
  let scale = software ? .55 : 1
  let previous = null, elapsed = 0, samples = 0, fastWindows = 0

  function ratio(width, height, dpr, touchMoving) {
    const cap = Math.sqrt(pixels / Math.max(1, width * height))
    return Math.min(dpr, maxDpr, cap, touchMoving ? 1.25 : Infinity) * scale
  }

  function resize(renderer, canvas, touchMoving) {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight)
    const dpr = ratio(width, height, devicePixelRatio, touchMoving)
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

  return {shadowSize, ratio, resize, resetSamples, sample, animationDue}
}
