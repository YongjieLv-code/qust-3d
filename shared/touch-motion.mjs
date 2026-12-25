const radians = Math.PI / 180
const beyond = (value, threshold) => Math.sign(value) * Math.max(0, Math.abs(value) - threshold)

// A tap followed by a vertical drag zooms around the second contact.
// Decide the axis once. Returning to the origin restores the starting scale.
export function tapDragZoom(g, dx, dy, height) {
  if (g.quick === 'pending') {
    if (Math.hypot(dx,dy) < 8) return null
    g.quick = Math.abs(dy) > Math.abs(dx) * 1.2 ? 'zoom' : 'drag'
  }
  if (g.quick !== 'zoom') return null
  const step = Math.max(92,Math.min(170,height*.18))
  return 2 ** (-beyond(dy,6) / step)
}

// Evaluate both fingers together once per frame. An ordinary pinch often
// contains a few degrees of twist, especially when the thumbs are asymmetric.
export function pairMotion(g, current, a, b) {
  const dx = current.x - g.start.x, dy = current.y - g.start.y
  const da = a.y - g.leftY, db = b.y - g.rightY
  const span = Math.max(24, g.start.d)
  const spread = current.d - g.start.d
  const delta = current.angle - g.lastAngle
  if (current.d >= 28 && g.lastSpan >= 28) {
    g.turn += Math.atan2(Math.sin(delta), Math.cos(delta))
  }
  g.lastSpan = current.d
  g.lastAngle = current.angle
  const twist = Math.abs(g.turn) / radians
  const pinchThreshold = Math.max(6, span * .035)
  if (!g.intent) {
    const parallel = da * db > 0 && Math.min(Math.abs(da), Math.abs(db)) >= 5
    if (parallel && Math.abs(dy) >= 9 && Math.abs(dy) > Math.abs(dx) * 1.35 &&
        Math.abs(spread) < pinchThreshold * 1.6 && twist < 5) g.intent = 'tilt'
    else if (Math.abs(spread) >= pinchThreshold || twist >= 5 || Math.abs(dx) >= 9) g.intent = 'transform'
    else return null
  }
  if (g.intent === 'tilt') {
    // Rebase at the current pose before switching to a deliberate pinch/twist.
    if (Math.abs(spread) > Math.max(24, span * .16) || twist > 13) return {rebase:true}
    return {tilt:beyond(dy, 6)}
  }
  const rotation = beyond(g.turn, 5 * radians)
  // Smooth the onset of zoom, then use the actual finger span for full travel.
  const weight = Math.min(1, Math.max(0, Math.abs(spread) / pinchThreshold - .5))
  const zoom = span / Math.max(24, span + spread * weight)
  return {rotation,zoom}
}

// Use a short trailing window, not the last event alone. A held finger,
// a slow adjustment or a short tap must come to rest immediately.
export function flick(samples, releasedAt, screenSize) {
  const end = samples.at(-1)
  if (!end || releasedAt - end.time > 70) return null
  const start = samples.find(p => end.time - p.time <= 100)
  const dt = end.time - start.time
  const dx = end.x - start.x, dy = end.y - start.y
  const distance = Math.hypot(dx,dy)
  if (dt < 8 || distance < 15 || distance / dt < .35) return null
  const speed = Math.min(1.8, distance / dt)
  const duration = Math.min(320, 180 + speed * 90)
  const factor = Math.min(screenSize * .22, speed * duration / 3) / distance
  return {dx:dx*factor, dy:dy*factor, duration}
}
