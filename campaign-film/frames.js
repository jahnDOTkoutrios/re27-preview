// One pose per WebP. The campaign owns the scroll clock and the canvas layout.
// src takes a six-frame pack number. still takes a frame number (optional).
window.createSequence = function createSequence(canvas, {last, src, still, initial=0, present}) {
  const phone = matchMedia('(max-width:820px), (pointer:coarse)').matches
  const capacity = phone ? 10 : 14
  const parallel = phone ? 2 : 3
  const network = phone ? 3 : 4
  const group = i => Math.floor(i/6)
  const end = group(last)
  const files = new Map(), images = new Map()
  const loading = new Map(), decoding = new Set(), failed = new Set()
  const missingStills = new Set()
  const endpoint = i => still && (i === 0 || i === last) && !missingStills.has(i)
  let ctx, target = -1, painted = -1, direction = 1, packs = [], nearby = []
  let stopped = false, paused = false, repaint = 0, resolve
  const ready = new Promise(done => { resolve = done })

  // An asynchronous result must never overshoot the new target, erase a
  // frame or pull the image backwards when the reader changes direction.
  const along = i => painted >= 0 && i !== painted &&
    i >= Math.min(painted,target) && i <= Math.max(painted,target)
  function closest(collection) {
    let next, distance = Infinity
    for (const i of collection.keys()) {
      if (failed.has(i) || !(i === target || along(i) || (painted < 0 && failed.has(target)))) continue
      const d = Math.abs(i-target)
      if (d < distance) { next = i; distance = d }
    }
    return next
  }
  function paint() {
    repaint = 0
    if (paused || painted === target) return
    const next = images.has(target) ? target : closest(images)
    if (next == null) return
    const im = images.get(next)
    if (!ctx) {
      canvas.width = im.naturalWidth || im.width
      canvas.height = im.naturalHeight || im.height
      ctx = canvas.getContext('2d',{alpha:false})
    }
    if (!ctx) { resolve(false); return }
    if (ctx.isContextLost?.()) return
    ctx.drawImage(im,0,0)
    painted = next
    resolve(true)
    present?.(next)
  }

  // Each .bin is up to six complete WebPs prefixed by uint32 LE lengths.
  // Validate the whole response before publishing any of its frames.
  async function load(key) {
    const controller = new AbortController()
    const {signal} = controller
    const start = key*6, count = Math.min(6,last-start+1)
    loading.set(key,controller)
    try {
      for (let attempt=0; attempt<2 && !signal.aborted; attempt++) {
        try {
          const priority = key === group(target) ? 'high' : 'low'
          const res = await fetch(src(key), {signal,priority})
          if (!res.ok) throw Error(res.status)
          const data = await res.arrayBuffer()
          if (signal.aborted) return
          const view = new DataView(data), batch = []
          let offset = 0
          for (let j=0; j<count; j++) {
            const bytes = view.getUint32(offset,true)
            offset += 4
            if (bytes < 12 || offset+bytes > data.byteLength) throw Error('Incomplete frame')
            batch.push(new Blob([new Uint8Array(data,offset,bytes)],{type:'image/webp'}))
            offset += bytes
          }
          batch.forEach((file,j)=>files.set(start+j,file))
          return
        } catch {
          if (attempt === 1 && !signal.aborted) {
            for (let j=0; j<count; j++) failed.add(start+j)
          }
        }
      }
    } finally {
      if (loading.get(key) === controller) { loading.delete(key); pump() }
    }
  }
  async function bitmap(i,blob) {
    if (blob && window.createImageBitmap) {
      try { return await createImageBitmap(blob) } catch { /* use the image decoder */ }
    }
    const image = new Image()
    image.src = blob ? URL.createObjectURL(blob) : still(i)
    try { await image.decode(); return image }
    finally { if (blob) URL.revokeObjectURL(image.src) }
  }
  function discard(i) {
    images.get(i).close?.()
    images.delete(i)
  }
  async function decode(i) {
    decoding.add(i)
    const file = files.get(i)
    try {
      const image = await bitmap(i,file)
      if (paused || (!nearby.includes(i) && !along(i))) image.close?.()
      else {
        images.set(i,image)
        if (!repaint && (i === target || along(i) || failed.has(target))) repaint = requestAnimationFrame(paint)
      }
    } catch {
      // A missing poster should never block its matching packed pose.
      if (!paused) (file ? failed : missingStills).add(i)
    } finally {
      decoding.delete(i)
      pump()
    }
  }
  function request(i) {
    if (i == null || decoding.size >= parallel || images.has(i) || decoding.has(i)) return
    if (files.has(i) ? !failed.has(i) : endpoint(i)) decode(i)
  }
  function pump() {
    if (paused) return
    // Warm a few packs on either side, with a free lane for a large seek.
    // Parking on the opening image must not download the entire assembly.
    for (const key of packs) {
      if (loading.size >= network - (key === group(target) ? 0 : 1)) break
      if (!loading.has(key) && !files.has(key*6) && !failed.has(key*6)) load(key)
    }
    request(target)
    if (!files.has(target) && painted !== target) request(closest(files))
    for (const i of nearby) {
      if (decoding.size >= parallel) break
      request(i)
    }
    if (painted < 0 && !loading.size && !decoding.size && failed.has(target)) {
      if (!images.size) resolve(false)
      else if (!repaint) repaint = requestAnimationFrame(paint)
    }
  }

  function draw(progress) {
    const n = Math.round(Math.min(1,Math.max(0,progress))*last)
    if (stopped || !Number.isFinite(n) || n === target) return
    const speed = target < 0 ? 1 : Math.min(6,Math.abs(n-target))
    direction = n === 0 ? 1 : n === last ? -1 : n > target ? 1 : -1
    target = n
    if (paused) return
    // Paint any available intermediate before discarding the old window.
    cancelAnimationFrame(repaint)
    paint()
    const key = group(n)
    const reach = navigator.connection?.saveData ? 2 : n === 0 || n === last ? 3 : phone ? 6 : 8
    packs = [key]
    for (let j=1; j<=reach; j++) {
      const ahead = key+j*direction, behind = key-j*direction
      if (ahead >= 0 && ahead <= end) packs.push(ahead)
      if (j <= 2 && behind >= 0 && behind <= end) packs.push(behind)
    }
    // Prioritize the next likely pose on a flick, then consecutive frames.
    const order = new Set([n,n+direction*speed])
    for (let d=1; d<=capacity; d++) {
      order.add(n+direction*(2*d-1))
      order.add(n-direction*d)
      order.add(n+direction*(2*d))
    }
    nearby = [...order].filter(i => i>=0 && i<=last).slice(0,capacity)
    for (const i of images.keys()) if (!nearby.includes(i)) discard(i)
    pump()
  }

  function pause() {
    if (paused) return
    paused = true
    cancelAnimationFrame(repaint)
    repaint = 0
    for (const controller of loading.values()) controller.abort()
    loading.clear()
    for (const i of images.keys()) discard(i)
    // The canvas itself retains the last visible frame. Keep only the two
    // endpoint packs and the current pack compressed for a quick return.
    for (const i of files.keys()) {
      if (group(i) !== group(target) && group(i) !== 0 && group(i) !== end) files.delete(i)
    }
    failed.clear()
    missingStills.clear()
  }
  function resume(progress = target/(last || 1)) {
    if (stopped) return
    if (paused) { paused = false; target = -1 }
    draw(progress)
  }
  function restore() { painted = -1; paint(); pump() }
  function destroy() {
    pause()
    stopped = true
    files.clear()
    canvas.removeEventListener('contextrestored',restore)
    resolve(false)
  }
  canvas.addEventListener('contextrestored',restore)
  draw(initial)
  return {draw, ready, pause, resume, destroy}
}
