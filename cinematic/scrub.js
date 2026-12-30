// Adapted from MotionSites cinematic-scroll, MIT. See assets/licenses.txt.
// The page positions a 16:9 canvas and calls film.draw(t), where a unit
// of time is one clip. Consecutive clips share the same rendered frame.
const series = (name, ext, n = 3) => Array.from({ length: n }, (_, i) => 'assets/' + name + '-' + (i + 1) + ext)
const small = matchMedia('(max-width:820px), (pointer:coarse)').matches
const clamp = (x, end) => Math.min(end, Math.max(0, x))

export function createFilm(canvas, {
  clips = series('clip', '.mp4'), mobileClips = series('small', '.mp4'),
  stills = series('still', '.webp', 4)
} = {}) {
  const urls = (small && mobileClips.length ? mobileClips : clips).map(src => new URL(src, location.href).href)
  // Keep the CSS poster visible until the first decoded frame.
  const cx = canvas.getContext('2d')
  const posters = stills.map(src => {
    const im = new Image()
    im.decoding = 'async'
    im.src = src
    return im
  })
  const parts = urls.map(() => ({ count: 0, received: 0, blobs: [], ready: false }))
  const film = { clips: parts, progress: 0, ready: false, error: null, draw }
  const maxWidth = small ? 1280 : 1600
  const cache = new Map(), loading = new Set()
  const limit = small ? 20 : 60
  let worker, last = 0, dir = 1, painted = -1, picture, mix, blend

  // Decode each clip once, in story order. Only compressed frames persist.
  function receive(id, index, blob) {
    const part = parts[id]
    if (!part.blobs[index]) part.received++
    part.blobs[index] = blob
    film.progress = parts.reduce((sum, c) => sum + (c.ready ? 1 : c.received / (c.count || 1)), 0) / parts.length
  }
  function done(id) {
    const part = parts[id]
    part.ready = !!part.received
    if (id + 1 < urls.length) return load(id + 1)
    worker?.terminate()
    film.ready = true
    film.progress = 1
  }
  function fallback(id) {
    worker?.terminate()
    worker = null
    capture(urls[id], n => { parts[id].count = n }, (i,b) => receive(id,i,b))
      .catch(e => { film.error = String(e) })
      .finally(() => done(id))
  }
  function load(id) {
    if (!worker) return fallback(id)
    worker.onmessage = ({ data }) => {
      if (data.id !== id) return
      if (data.error) return fallback(id)
      if (data.count) parts[id].count = data.count
      if (data.blob) receive(id, data.index, data.blob)
      if (data.done) done(id)
    }
    worker.onerror = () => fallback(id)
    worker.postMessage({ id, maxWidth, url: urls[id] })
  }
  if ('VideoDecoder' in window && 'OffscreenCanvas' in window) {
    try { worker = new Worker(new URL('./assets/frames.js', import.meta.url)) }
    catch { /* older browsers use the sequential capture below */ }
  }
  load(0)

  // Keep a bounded moving window around the playhead. Jumping many scenes
  // skips obsolete work. Decode the requested pair before looking ahead.
  const stride = 10000
  const position = key => Math.floor(key/stride) + (key%stride) / Math.max(1,parts[Math.floor(key/stride)].count-1)
  function request(key) {
    if (cache.has(key) || loading.has(key) || loading.size >= 12) return
    const blob = parts[Math.floor(key/stride)]?.blobs[key%stride]
    if (!blob) return
    loading.add(key)
    bitmap(blob).then(im => {
      cache.set(key, im)
      if (cache.size > limit) {
        let far = key
        for (const k of cache.keys()) {
          if (Math.abs(position(k)-last) > Math.abs(position(far)-last)) far = k
        }
        cache.get(far)?.close?.()
        cache.delete(far)
      }
    }).catch(() => { /* keep the nearest good frame */ }).finally(() => loading.delete(key))
  }
  function draw(t) {
    t = clamp(t, parts.length)
    if (t !== last) dir = Math.sign(t - last)
    last = t
    // Keep the preceding clip's terminal frame at exact joins, even
    // while the following clip is buffering.
    const id = Math.max(0, Math.ceil(t) - 1), c = parts[id]
    const x = (t - id) * Math.max(0, c.count - 1), i = Math.floor(x), key = id*stride + i
    const f = x - i
    if (c.count) {
      request(key)
      request(key+1)
      for (let n = 1; n <= 8; n++) {
        request(key+n*dir)
        if (n <= 3) request(key-n*dir)
      }
      if (id+1 < parts.length && i >= c.count - 3) request((id+1)*stride)
      if (id && i < 3) request((id-1)*stride + parts[id-1].count - 1)
    }
    let a = cache.get(key), b = f > .001 && cache.get(key+1)
    let at = b && a ? t : id + i/Math.max(1, c.count-1)
    if (!a) {
      // Keep the last good image until a closer bitmap or poster arrives.
      // A rapid reversal must never expose an empty or unrelated frame.
      let distance = painted < 0 ? Infinity : Math.abs(t-painted)
      posters.forEach((im,p) => {
        if (im.naturalWidth && Math.abs(t-p) < distance) {
          distance = Math.abs(t-p)
          a = im
          at = p
        }
      })
      for (const [k,im] of cache) {
        const p = position(k)
        if (Math.abs(t-p) < distance) {
          distance = Math.abs(t-p)
          a = im
          at = p
        }
      }
      b = null
    }
    if (!a) return painted >= 0
    if (a === picture && b === mix && (!b || blend === f)) return true
    const w = maxWidth, h = Math.round(w * 9/16)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    cx.drawImage(a,0,0,w,h)
    if (b) {
      cx.globalAlpha = f
      cx.drawImage(b,0,0,w,h)
      cx.globalAlpha = 1
    }
    picture = a
    mix = b
    blend = f
    painted = at
    return true
  }
  return film
}

async function bitmap(blob) {
  if ('createImageBitmap' in window) return createImageBitmap(blob)
  const img = new Image()
  img.src = URL.createObjectURL(blob)
  try { await img.decode(); return img }
  finally { URL.revokeObjectURL(img.src) }
}

// Without WebCodecs, read each muted clip once in playback order. No
// scroll handler seeks or controls a decoder. Missing frames use posters.
function capture(url, count, receive) {
  return new Promise((resolve,reject) => {
    const video = document.createElement('video'), cv = document.createElement('canvas')
    const ctx = cv.getContext('2d', { alpha: false })
    const jobs = []
    let prev = -1, raf, ended = false
    const timeout = setTimeout(() => finish('Movie unavailable'), 15000)
    function finish(reason) {
      if (ended) return
      ended = true
      clearTimeout(timeout)
      cancelAnimationFrame(raf)
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (reason) reject(Error(reason))
      else Promise.all(jobs).then(resolve, reject)
    }
    function take() {
      if (ended) return
      if (video.readyState >= 2) {
        const index = clamp(Math.round(video.currentTime*25), Math.round(video.duration*25)-1)
        if (index !== prev) {
          prev = index
          ctx.drawImage(video,0,0,cv.width,cv.height)
          jobs.push(new Promise(ok => cv.toBlob(blob => {
            if (blob) receive(index,blob)
            ok()
          },'image/jpeg',.9)))
        }
      }
      raf = requestAnimationFrame(take)
    }
    video.muted = true
    video.playsInline = true
    video.onloadedmetadata = () => {
      cv.width = Math.min(video.videoWidth, small ? 960 : 1280)
      cv.height = Math.round(cv.width * video.videoHeight/video.videoWidth)
      count(Math.round(video.duration*25))
      video.playbackRate = 1.5
      take()
    }
    video.onerror = () => finish('Movie unavailable')
    video.onended = () => finish()
    video.src = url
    video.play().catch(e => finish(e.message))
  })
}
