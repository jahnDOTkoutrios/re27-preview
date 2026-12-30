// One rendered WebP per pose. The caller owns the scroll clock and layout.
window.createSequence = function createSequence(canvas, {last, src, present}) {
  const small = matchMedia('(max-width:820px), (pointer:coarse)').matches
  const capacity = small ? 12 : 20
  const network = small ? 3 : 4
  const chunk = 6
  const group = i => Math.floor(i/chunk)
  const parallel = small ? 2 : 3
  const files = new Map(), images = new Map()
  const fetching = new Set(), decoding = new Set(), failed = new Set()
  const controller = new AbortController()
  let target = -1, painted = -1, direction = 1, order = [], nearby = []
  let ctx, repaint = 0, stopped = false, resolve
  const ready = new Promise(done => { resolve = done })

  // Only advance along the path to the latest request. A late decode from
  // a previous scroll must never overshoot, undo a reversal or clear a pose.
  function paint() {
    repaint = 0
    if (stopped || painted === target) return
    let next = target
    if (!images.has(next)) {
      if (painted < 0 && !failed.has(target) && !images.size) return
      const low = painted < 0 ? 0 : Math.min(painted,target)
      const high = painted < 0 ? (failed.has(target) ? last : target) : Math.max(painted,target)
      next = painted
      for (const i of images.keys()) {
        if (i >= low && i <= high && (next < 0 || Math.abs(i-target) < Math.abs(next-target))) next = i
      }
      if (next === painted) return
    }
    const im = images.get(next)
    if (!ctx) {
      canvas.width = im.naturalWidth || im.width
      canvas.height = im.naturalHeight || im.height
      ctx = canvas.getContext('2d', {alpha:false})
    }
    if (!ctx || ctx.isContextLost?.()) return
    ctx.drawImage(im,0,0)
    painted = next
    present(next)
    resolve(true)
  }

  // Each response holds up to six complete WebPs, each prefixed with
  // its little-endian byte length. No frame depends on its neighbours.
  async function load(key) {
    const first = key*chunk
    const end = Math.min(last+1,first+chunk)
    fetching.add(key)
    try {
      for (let attempt = 0; attempt < 2 && !stopped; attempt++) {
        try {
          const response = await fetch(src(key), {signal:controller.signal})
          if (!response.ok) throw Error(response.status)
          const data = await response.arrayBuffer()
          if (stopped) return
          const view = new DataView(data), batch = []
          let offset = 0
          for (let i=first; i<end; i++) {
            const bytes = view.getUint32(offset,true)
            offset += 4
            batch.push(new Blob([new Uint8Array(data,offset,bytes)],{type:'image/webp'}))
            offset += bytes
          }
          batch.forEach((file,i) => files.set(first+i,file))
          return
        } catch {
          if (attempt === 1) for (let i=first; i<end; i++) failed.add(i)
        }
      }
    } finally {
      fetching.delete(key)
      pump()
    }
  }

  async function bitmap(blob) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(blob) } catch { /* use native image decoding */ }
    }
    const image = new Image()
    image.src = URL.createObjectURL(blob)
    try { await image.decode(); return image }
    finally { URL.revokeObjectURL(image.src) }
  }

  // While a fast seek is still in flight, use the nearest full-resolution
  // picture already available between the last pose and the destination.
  function along(i) {
    return i >= Math.min(painted,target) && i <= Math.max(painted,target)
  }
  async function decode(i) {
    decoding.add(i)
    try {
      const image = await bitmap(files.get(i))
      if (stopped || (!nearby.includes(i) && !along(i))) image.close?.()
      else images.set(i,image)
    } catch {
      failed.add(i)
    } finally {
      decoding.delete(i)
      pump()
    }
  }

  // Prewarm compressed files progressively. Leave a slot for a sudden jump
  // and keep only the small directional window as decoded image surfaces.
  function pump() {
    if (stopped) return
    if (failed.size === last+1) { resolve(false); return }
    for (const i of order) {
      if (!files.size && fetching.size && fetching.has(group(target))) break
      if (fetching.size >= network - (i === target ? 0 : 1)) break
      if (!files.has(i) && !fetching.has(group(i)) && !failed.has(i)) load(group(i))
    }
    if (!files.has(target) && decoding.size < parallel) {
      const candidate = order.find(i => along(i) && i !== painted && files.has(i) && !failed.has(i))
      if (candidate != null && !images.has(candidate) && !decoding.has(candidate)) decode(candidate)
    }
    for (const i of nearby) {
      if (decoding.size >= parallel) break
      if (files.has(i) && !images.has(i) && !decoding.has(i) && !failed.has(i)) decode(i)
    }
    if (!repaint && target !== painted && (images.size || failed.has(target))) {
      repaint = requestAnimationFrame(paint)
    }
  }

  function draw(progress) {
    const n = Math.round(Math.min(1,Math.max(0,progress))*last)
    if (stopped || !Number.isFinite(n) || n === target) return
    direction = n > target ? 1 : -1
    target = n
    order = [target]
    const add = i => { if (i >= 0 && i <= last) order.push(i) }
    for (let d = 1; order.length < last+1; d++) {
      add(n+direction*(2*d-1))
      add(n-direction*d)
      add(n+direction*(2*d))
    }
    nearby = order.filter(i => !failed.has(i)).slice(0,capacity)
    for (const [i,image] of images) {
      if (!nearby.includes(i)) { image.close?.(); images.delete(i) }
    }
    cancelAnimationFrame(repaint)
    paint()
    pump()
  }

  function restore() { painted = -1; paint() }
  function destroy() {
    stopped = true
    controller.abort()
    cancelAnimationFrame(repaint)
    canvas.removeEventListener('contextrestored',restore)
    for (const image of images.values()) image.close?.()
    images.clear()
    files.clear()
    resolve(false)
  }
  canvas.addEventListener('contextrestored',restore)
  draw(0)
  return {draw, ready, destroy}
}
