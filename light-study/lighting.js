// One moving strip light, rendered at 30° intervals. Only these highlights
// interpolate. The original photograph, camera and scroll clock are untouched.
window.re27StudioLight = (planes, root) => {
  // Keep the original diffuse values readable on white and polished metal.
  const gains = [.78, .68, .56, .74, .56, .74, .76]
  const sweep = .32    // fraction of exploded height for a full traverse
  const lag = 48       // ms for the lamp to follow a change of focus
  const maps = Array.from({length:9}, (_, i) => './rig/0' + i + '.webp?v=2')
  const bands = new Map()
  let readyAt, near = true, frame = 0, previous, aim, light, zoom, spacing, mix

  const smooth = n => {
    const x = Math.max(0, Math.min(1, n))
    return x*x*(3 - 2*x)
  }
  function setup(layer) {
    const host = document.createElement('span')
    host.className = 'studio-light'
    host.style.setProperty('--part-mask', layer.style.backgroundImage)
    host.style.setProperty('--part-position', layer.style.backgroundPosition)
    host.style.setProperty('--part-size', layer.style.backgroundSize)
    const slots = [document.createElement('span'), document.createElement('span')]
    host.append(...slots)
    layer.append(host)
    const band = {host, slots, directions:[-1,-1]}
    bands.set(layer, band)
    return band
  }
  function expose(band, direction, weight) {
    // Even and odd maps alternate slots. Crossing a sample boundary keeps
    // the dominant pass in place and only replaces the dark pass.
    const i = direction % 2
    const slot = band.slots[i]
    if (weight > 0 && band.directions[i] !== direction) {
      slot.style.backgroundImage = 'url("' + maps[direction] + '")'
      band.directions[i] = direction
    }
    slot.style.opacity = weight.toFixed(4)
  }
  function draw(now) {
    const warm = smooth((now - readyAt) / 220)
    for (const [id, {layer, center, spacingOffset}] of planes.entries()) {
      const axis = center + spacingOffset*spacing
      const distance = Math.abs(axis - aim)*zoom
      const level = gains[id] * warm * mix * (1 - smooth((distance - .06)/.65))
      let band = bands.get(layer)
      if (level < .001) {
        if (band) band.host.hidden = true
        continue
      }
      if (!band) band = setup(layer)
      band.host.hidden = false
      // Tilt the source across the stack. Keep the first and last parts
      // in three-quarter light even at the two ends of the camera path.
      const angle = 8 * smooth(.5 + (light - axis)/sweep + .34*(center - .5))
      const index = Math.min(7, Math.floor(angle))
      const fraction = angle - index
      expose(band, index, level * (1 - fraction))
      expose(band, index + 1, level * fraction)
    }
    if (warm < 1 || light !== aim) queue()
  }
  function queue() {
    if (!frame && near && readyAt != null && aim != null) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (light == null) light = aim
    const elapsed = Math.max(0, now - previous)
    light += (aim - light) * (1 - Math.exp(-elapsed / lag))
    if (Math.abs(light - aim) < .00008) light = aim
    previous = now
    draw(now)
  }
  function sleep() {
    cancelAnimationFrame(frame)
    frame = 0
    light = null
    for (const {host} of bands.values()) host.hidden = true
  }
  function reset() {
    if (aim == null) return
    aim = null
    sleep()
  }
  function update(focus, z, gap, depthMix) {
    if (depthMix <= 0 || z <= 1.005) return reset()
    if (!frame) previous = performance.now()
    aim = focus
    zoom = z
    spacing = gap
    mix = depthMix
    // Release the light on the exact existing handover frame, without lag.
    if (mix < 1 && light != null && near) draw(performance.now())
    else queue()
  }

  // Decode at low priority in pairs. A failed map leaves the original
  // lighting intact. No animation clock runs at rest or below the section.
  async function load(parity) {
    for (let i = parity; i < maps.length; i += 2) {
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = maps[i]
      await image.decode()
    }
  }
  Promise.all([load(0), load(1)]).then(() => {
    readyAt = performance.now()
    queue()
  }).catch(() => reset())
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting
      if (near) queue()
      else sleep()
    }, {rootMargin:'240px 0px'}).observe(root)
  }
  return {update, reset}
}
