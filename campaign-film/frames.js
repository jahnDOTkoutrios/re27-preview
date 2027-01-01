// One pose per WebP. The campaign owns the scroll clock and the canvas layout.
// src takes a pack number. still takes a frame number (optional).
window.createSequence = function createSequence(canvas, {last, src, fallback, still, warm=false, initial=0, present, packSize=6, scrollEnd=0}) {
  const phone = matchMedia('(max-width:820px), (pointer:coarse)').matches
  // Keep every pose at its native resolution. A decoded wide frame alone
  // takes about 7.4 MiB, so retain fewer neighbours on modest devices.
  const {deviceMemory, hardwareConcurrency, connection} = navigator
  const limited = (deviceMemory > 0 && deviceMemory <= 4) ||
    (hardwareConcurrency > 0 && hardwareConcurrency <= 4)
  const capacity = limited ? (phone ? 5 : 7) : (phone ? 8 : 12)
  const parallel = limited || phone ? 2 : 3
  const slow = connection?.saveData || ['slow-2g','2g','3g'].includes(connection?.effectiveType) ||
    (connection?.downlink > 0 && connection.downlink <= 2)
  const network = slow ? 2 : phone ? 3 : 4
  const group = i => Math.floor(i/packSize)
  const end = group(last)
  const files = new Map(), images = new Map()
  const loading = new Map(), decoding = new Map(), failed = new Set()
  const missingStills = new Set()
  const endpoint = i => still && (i === 0 || i === last) && !missingStills.has(i)
  let ctx, target = -1, painted = -1, replacing = false, packs = [], nearby = []
  // Leave a third of the input interval for painting. Use a slowly
  // decaying peak so a single cheap decode cannot mask a busy device.
  let sampleTime = 0, decodeMs = 0
  let travel = 0, priorSpeed = 0, streak = 0, previousPose = 0, stride = 0, repeats = 0, decodeLimit = capacity
  let stopped = false, paused = false, fast = false, repaint = 0, resolve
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
    if (paused || (painted === target && !replacing)) return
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
    // Full-frame replacement also clears the transparent background of the
    // lit poses to black on this opaque canvas, including on reverse seeks.
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(im,0,0)
    painted = next
    replacing = false
    resolve(true)
    present?.(next)
  }

  // Each .bin contains complete WebPs prefixed by uint32 LE lengths.
  // Some browsers expose a response stream. Start decoding complete WebPs
  // as they arrive instead of blocking on the last frame of a large pack.
  async function streamFrames(res, start, count, signal) {
    const reader = res.body.getReader()
    const header = new Uint8Array(4)
    let index = 0, used = 0, frame = null
    try {
      while (!signal.aborted && index < count) {
        const {done,value} = await reader.read()
        if (signal.aborted) return
        if (done) throw Error('Incomplete pack')
        const first = index
        let cursor = 0
        while (cursor < value.length && index < count) {
          // Both length and image can straddle chunks. Allocate once
          // per WebP, even on connections delivering tiny fragments.
          if (!frame) {
            while (used<4 && cursor<value.length) header[used++] = value[cursor++]
            if (used<4) break
            const bytes = new DataView(header.buffer).getUint32(0,true)
            if (bytes<20 || bytes>8*1024*1024) throw Error('Invalid frame')
            frame = new Uint8Array(bytes)
            used = 0
          }
          const take = Math.min(frame.length-used,value.length-cursor)
          frame.set(value.subarray(cursor,cursor+take),used)
          cursor += take
          used += take
          if (used<frame.length) break
          const view = new DataView(frame.buffer)
          if (view.getUint32(0)!==0x52494646 || view.getUint32(8)!==0x57454250 ||
              view.getUint32(4,true)+8!==used) throw Error('Invalid WebP')
          files.set(start+index++,new Blob([frame],{type:'image/webp'}))
          frame = null
          used = 0
        }
        if (index!==first && index<count && target>=0) pump()
      }
    } finally {
      if (index<count && !signal.aborted) reader.cancel().catch(()=>{})
      reader.releaseLock()
    }
  }
  async function load(key) {
    const controller = new AbortController()
    const {signal} = controller
    const start = key*packSize, count = Math.min(packSize,last-start+1)
    loading.set(key,controller)
    try {
      const primary = src(key), backup = fallback?.(key)
      const urls = [primary,primary]
      if (backup && backup !== primary) urls.push(backup)
      for (let attempt=0; attempt<urls.length && !signal.aborted; attempt++) {
        try {
          const priority = target<0 ? 'low' : key === packs[0] ? 'high' : key === packs[1] ? 'auto' : 'low'
          const res = await fetch(urls[attempt], {signal,priority})
          if (!res.ok) throw Error(res.status)
          if (res.body?.getReader) {
            await streamFrames(res,start,count,signal)
            return
          }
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
          // An idle transfer is optional. Discard a partial pack and
          // let the first real seek retry it at the normal priority.
          if (!signal.aborted && target < 0) {
            packs = []
            for (let j=0; j<count; j++) files.delete(start+j)
            return
          }
          if (attempt === urls.length-1 && !signal.aborted) {
            for (let j=0; j<count; j++) if (!files.has(start+j)) failed.add(start+j)
          }
        }
      }
    } finally {
      if (loading.get(key) === controller) { loading.delete(key); pump() }
    }
  }
  // A partial response must not make a cancelled pack look complete.
  function abortPack(key, controller) {
    controller.abort()
    loading.delete(key)
    const start = key*packSize
    for (let j=start;j<start+packSize;j++) files.delete(j)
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
    decoding.set(i,true)
    const file = files.get(i)
    try {
      const started = phone && performance.now()
      const image = await bitmap(i,file)
      if (phone && file) decodeMs = Math.max(decodeMs*.98,performance.now()-started)
      if (paused || !decoding.get(i) || (!nearby.includes(i) && !along(i))) image.close?.()
      else {
        images.set(i,image)
        if (!repaint && (i === target || along(i) || failed.has(target))) repaint = requestAnimationFrame(paint)
      }
    } catch {
      // A missing poster should never block its matching packed pose.
      if (!paused && decoding.get(i)) (file ? failed : missingStills).add(i)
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
    // Leave a slot for a seek, even during a flick on a slow link.
    // Let in-flight intermediates finish so there's always progress.
    for (const key of packs) {
      // A button can request a pose outside the free-scroll window.
      const urgent = key === packs[0] || (fast && !slow)
      if (loading.size >= network - (urgent ? 0 : 1)) break
      const start = key*packSize
      // The last pack can be just a duplicate of the final poster.
      if (start === last && endpoint(last)) continue
      if (!loading.has(key) && !files.has(start) && !failed.has(start)) load(key)
    }
    if (target < 0) return
    request(target)
    if (decoding.size < parallel && !files.has(target) && painted !== target) request(closest(files))
    for (let j=0; j<nearby.length && j<decodeLimit && decoding.size<parallel; j++) {
      request(nearby[j])
    }
    if (painted < 0 && !loading.size && !decoding.size && failed.has(target)) {
      if (!images.size) resolve(false)
      else if (!repaint) repaint = requestAnimationFrame(paint)
    }
  }

  function draw(progress, forecast) {
    const pose = Math.min(1,Math.max(0,progress))*last
    if (stopped || !Number.isFinite(pose)) return
    const now = phone && performance.now()
    const interval = Math.min(17,now-sampleTime)
    sampleTime = now
    const velocity = pose - previousPose
    // Two successive deltas larger than a pack are a continuous flick,
    // not isolated seeks. Let useful in-flight frames finish even when
    // the predicted pose is too uncertain to expand the download window.
    const flick = !forecast && target >= 0 && pose > 0 && pose < scrollEnd &&
      Math.abs(velocity) > packSize && priorSpeed*Math.sign(velocity) > packSize
    streak = Math.abs(velocity - priorSpeed)<0.5 && !forecast ? streak + 1 : 0
    const trend = (velocity+priorSpeed)/2
    priorSpeed = velocity
    previousPose = pose
    const n = Math.round(pose)
    if (n === target) return
    const direction = n === 0 ? 1 : n === last ? -1 : n > target ? 1 : -1
    const delta = Math.abs(n-target)
    const jump = target < 0 || delta > packSize
    const speed = jump ? 1 : delta
    travel = jump || forecast || n >= scrollEnd ? 0 : delta + (direction === Math.sign(stride) ? travel : 0)
    target = n
    if (paused) return
    // Paint any available intermediate before discarding the old window.
    cancelAnimationFrame(repaint)
    paint()
    const key = group(n)
    fast = speed > 1
    // A direct landing on the lit bulb needs only its poster. Never drop
    // the matching pack from the queue, in case the poster fails to load.
    const parked = n === 0 || n === last
    // Once a finger swipe is underway, use the existing compressed
    // window for a longer lead. Keep the ordinary idle, button and
    // data-saving budgets, with no extra decoded images.
    const swiping = phone && !slow && !parked && travel >= 4*packSize
    const reach = jump && n === last && endpoint(n) ? 0 :
      slow ? (parked ? 0 : 1) : parked ? 2 : !fast ? 3 : phone ? 4 : 5
    // Don't extend prefetch past the last scroll stop into the join.
    const lead = swiping ? Math.max(reach, Math.min(7, direction>0 ? group(scrollEnd)-key : key)) : reach
    packs = [key]
    for (let j=1; j<=lead; j++) {
      const ahead = key+j*direction
      if (ahead >= 0 && ahead <= end) packs.push(ahead)
    }
    // When a sustained swipe outruns the stream, promote one pack
    // roughly six ticks ahead. Keep the exact target next in line.
    if (swiping && fast) {
      if (!files.has(n) && Math.abs(n-painted) >= 2*packSize) {
        const limit = direction > 0 ? group(scrollEnd)-key : key
        const slot = Math.min(limit,packs.length-1,Math.max(1,Math.round(Math.abs(velocity)*6/packSize)))
        if (slot > 0) packs.unshift(...packs.splice(slot,1))
      }
      // When F is already in range, put its landing ahead of speculative
      // neighbours so the first frame of the join is ready on release.
      const landing = direction > 0 ? packs.indexOf(group(scrollEnd)) : -1
      if (landing > 1) packs.splice(1,0,...packs.splice(landing,1))
    }
    const behind = key-direction
    if (behind >= 0 && behind <= end) packs.push(behind)
    // Keep in-flight intermediates during a sustained flick, or slower
    // connections could keep cancelling every request before it arrives.
    for (const [k,controller] of loading) {
      if (Math.abs(k-key) <= 2 || packs.includes(k)) continue
      // On a reversal old predictions beyond the painted pose cannot
      // contribute an intermediate image. Release their network slots.
      const edge = direction > 0 ? (k+1)*packSize-1 : k*packSize
      const useful = fast || (flick && (painted < 0 || along(edge)))
      // Reserve a slot for the final pose if the swipe lands on F.
      if (useful && (key-k)*direction > 0 && (n !== scrollEnd || loading.size < network)) continue
      abortPack(k,controller)
    }
    // Retain a little extra compressed history for quick reversals.
    for (const i of files.keys()) {
      if (Math.abs(group(i)-key) <= 7) continue
      files.delete(i)
      failed.delete(i)
    }
    // Button flights supply their next two samples. Avoid decoding
    // intervening poses. Use the same limit for steady fast scrolling.
    const step = direction*speed
    // Wheel deltas often repeat briefly during acceleration.
    repeats = !forecast && fast && step === stride ? repeats + 1 : 0
    const predictable = repeats >= (phone ? 1 : 4)
    decodeLimit = forecast || predictable ? 3 : capacity
    stride = step
    // An even 1.5-frame scroll alternates between integer steps of 1
    // and 2. Predict in continuous rail space, then round each sample.
    let order
    // A third parallel decoder already covers the slower desktop strides.
    const threshold = parallel === 3 ? 2.5 : 1
    // On a responsive touch decoder, predict sooner from the last two
    // deltas. The second slot covers rounding on a slightly uneven swipe.
    const quick = phone && interval > 10 && decodeMs < interval*2/3 &&
      (!jump || flick) && n < scrollEnd && velocity*direction > 1 && streak >= 1
    if (!forecast && !parked && Math.abs(velocity-step) > 1e-6 &&
        (quick || (!jump && velocity*direction > threshold && streak >= 8))) {
      const next = pose+(quick ? trend : velocity)
      const first = Math.round(next)
      const side = next >= first ? 1 : -1
      const second = Math.round(next+velocity)
      order = new Set(quick ? [n,first,first+side,second,first-side] : [n,first,second,first+side,first-side])
      decodeLimit = quick || (predictable && Math.abs(next-first)<0.25) ? 3 : 4
    } else {
      order = new Set(forecast ? [n,...forecast] : [n,n+step,n+2*step])
    }
    for (let d=1; d<=capacity; d++) {
      order.add(n+direction*(2*d-1))
      order.add(n-direction*d)
      order.add(n+direction*(2*d))
    }
    // At the lit bulb keep just the endpoint and two reverse frames
    // ready while the visitor scrolls on to the shop.
    nearby = n === last ? [last,last-1,last-2].filter(i => i>=0)
      : [...order].filter(i => i>=0 && i<=last).slice(0,capacity)
    for (const i of images.keys()) if (!nearby.includes(i)) discard(i)
    pump()
  }

  // Buttons can wait for their next decoded frame. On reversal that
  // neighbour may be behind the prefetch window, especially on a phone.
  function canStep(i) {
    if (images.has(i) || failed.has(i)) return true
    if (paused || stopped) return false
    if (decoding.has(i)) return false
    const key = group(i)
    if (packs[0] !== key && !files.has(i)) packs = [key,...packs.filter(k=>k!==key)]
    if (nearby[0] !== i) nearby = [i,...nearby.filter(n=>n!==i)].slice(0,capacity)
    pump()
    return false
  }

  // A replacement pack has the same poses and dimensions. The old pixels
  // stay on the canvas until the new pose arrives, even at a stationary
  // scroll position. Keep shared packs and the current travel direction.
  function invalidate(changedPack) {
    if (stopped) return
    const changed = i => changedPack(group(i))
    if (painted >= 0 && changed(painted)) replacing = true
    for (const [key,controller] of loading) {
      if (!changedPack(key)) continue
      abortPack(key,controller)
    }
    // Bitmap decodes cannot be aborted. Retain their slots until they
    // finish, then close stale results without retiring a new request.
    for (const i of decoding.keys()) if (changed(i)) decoding.set(i,false)
    for (const i of images.keys()) if (changed(i)) discard(i)
    for (const i of files.keys()) if (changed(i)) files.delete(i)
    for (const i of failed) if (changed(i)) failed.delete(i)
    pump()
  }

  function pause() {
    if (paused) return
    paused = true
    cancelAnimationFrame(repaint)
    repaint = 0
    for (const [key,controller] of loading) abortPack(key,controller)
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
    if (paused) {
      paused = false
      // Returning to the hero tab isn't an instruction to start decoding.
      if (warm && target < 0 && progress <= 0) { pump(); return }
      target = -1
    }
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
  if (warm) {
    // Compressed only. Never compete with the hero on slow links.
    if (!slow) { packs = [0]; pump() }
  } else draw(initial)
  return {draw, ready, pause, resume, invalidate, canStep, destroy}
}
