// A small resident rail supplies every camera position. More detailed pages
// can improve the sample being drawn but never own playback time.
window.createMotionRail = function(canvas, {portrait,traverse,still,cover,present,unavailable}) {
  const layout = portrait ? 'p' : 'w'
  const key = traverse ? 't' : layout
  const rail = window.re27Motion[key]
  // Keep every sheet paired with its own crop coordinates, even in cached tabs.
  const track = rail.folder || key
  const span = rail.span || 48
  const finish = window.re27Motion[layout]
  const H = portrait ? 864 : 1152, W = H*5/6, height = H*7/4
  canvas.width = W
  canvas.height = height
  const ctx = canvas.getContext('2d',{alpha:false})
  if (!ctx) {
    // On an exhausted canvas budget show the stills and leave the
    // document scrollable. A fresh visit can retry the full sequence.
    const show = n => {
      const key = Math.min(5,Math.round(n/144))
      const url = n>720 ? still(840) : !key ? still(0) : './motion-lab/'+track+'/s'+key+'.webp'
      if (cover.getAttribute('src')!==url) cover.src=url
    }
    return {seek:show,resume:show,pause(){},ready:()=>true}
  }
  const minimal = portrait || matchMedia('(pointer:coarse)').matches ||
    (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4
  const slow = navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType)
  const bytes = new Map(), work = new Set(), decoded = new Map(), dead = new Set()
  const root = './motion-lab/'
  let target = 0, bearing = 1, plan = [], decodePlan = [], painting = false
  let active = false, suspended = false, failed = false, recheck, decoding = false, previous = ''
  const closePage = k => k === 'close' || k[0] === 'j'
  const path = k => k === 's0' ? still(0) : k === 'lit' ? still(840) :
    root + (closePage(k) ? layout : track) + '/' + k + '.webp' +
      (k === 'close' || k === 'j8' || k === 'j9' ? '?v=2' : '')
  const specs = k => (closePage(k) ? finish : rail)[k]
  const bounded = (x,lo,hi) => Math.max(lo,Math.min(hi,x))
  const prime = k => {
    if (!plan.includes(k)) plan.push(k)
    if (!decodePlan.includes(k)) decodePlan.push(k)
  }
  // Reuse the image primed by the document, including on a cold reversal.
  const reuseCover = () => {
    if (!cover.naturalWidth || failed) return
    decoded.set('s0',cover)
    draw()
  }
  if (cover.complete && cover.naturalWidth) decoded.set('s0',cover)
  else cover.addEventListener('load',reuseCover,{once:true})

  // Stream one complete traversal first. Keep compressed pages for reversal
  // but only hold decoded detail in a moving window around the playhead.
  function schedule() {
    if (suspended || failed) return
    const f = target, closing = f > 720
    const slot = closing ? bounded(Math.floor((f-721)/12),0,9) : bounded(Math.floor(f/span),0,720/span-1)
    const stop = Math.round(Math.min(f,720)/144)
    // Keep both pages across a boundary, even if a small reversal
    // changes direction on consecutive ticks.
    const fraction = closing ? (f-721)/12-slot : f/span-slot
    const adjacent = fraction < .27 && slot>0 ? -1 : fraction > .73 ? 1 : bearing
    const key = [slot,bearing,adjacent,stop,closing,active,f>=840,f===720].join(':')
    if (key === previous) return
    previous = key
    plan = []
    decodePlan = []
    if (f === 840) prime('lit')
    if (!closing || f < 735) {
      prime('rail')
      prime('tail')
    }
    if (active) {
      const group = closing ? 'j' : 'r'
      const count = closing ? 10 : 720/span
      if (closing || f>=528) prime('close')
      if (!closing) prime('s'+stop)
      if (closing && f<735) prime('s5')
      if (closing || f>=672) prime('lit')
      const page = (i,decode) => {
        if (i < 0 || i >= count) return
        if (decode) prime(group+i)
        else if (!plan.includes(group+i)) plan.push(group+i)
      }
      if (f < 840) {
        page(slot,true)
        page(slot+adjacent,true)
        if (!minimal) page(slot-adjacent,true)
        else if (!slow) page(slot-adjacent,false)
        if (!closing && stop+bearing>=0 && stop+bearing<=5) prime('s'+(stop+bearing))
        if (f>=672 && !closing) prime('j0')
        if (!slow) {
          // A fast sweep may outrun detail. Stay on the resident rail until
          // new pages are ready. Fetch ahead without decoding the full film.
          for (let i=2; i<=4; i++) page(slot+i*bearing,false)
          if (!closing) {
            if (f>=480) plan.push('j0','j1','j2')
            else plan.push('close')
          }
        }
      }
    }
    for (const [k,im] of decoded) {
      if (decodePlan.includes(k) || k==='s0' || k==='rail' || k==='tail' || k==='close') continue
      im.close?.()
      decoded.delete(k)
    }
    pump()
  }
  async function request(k) {
    work.add(k)
    try {
      for (let retry=0;retry<2;retry++) {
        const controller = new AbortController()
        const timer = setTimeout(()=>controller.abort(), slow ? 8000 : 4500)
        try {
          const priority = active && decodePlan.includes(k) ? 'high' : 'low'
          const response = await fetch(path(k),{
            priority, signal:controller.signal, cache:retry?'reload':'default'
          })
          if (!response.ok) throw Error('Missing page')
          const blob = await response.blob()
          if (blob.size<20 || !blob.type.startsWith('image/')) throw Error('Invalid page')
          bytes.set(k,blob)
          return
        } catch {
          if (retry || controller.signal.aborted || failed) { failure(k); return }
        } finally { clearTimeout(timer) }
      }
    } finally {
      work.delete(k)
      pump()
    }
  }
  function failure(k) {
    if (failed) return
    dead.add(k)
    if (k==='rail' || k==='tail' || k==='close') {
      failed=true
      pause()
      bytes.clear()
      unavailable()
    }
  }
  let worker, mayTransfer = Boolean(window.Worker && window.createImageBitmap)
  // Keep image decoding away from input and compositing. Older WebKit,
  // failed worker loads and transfer errors use the local decoder.
  function background(blob) {
    return new Promise(resolve=>{
      const finish = im => {
        clearTimeout(timeout)
        if (!im) {
          worker?.terminate()
          worker=null
          mayTransfer=false
        }
        resolve(im)
      }
      const timeout=setTimeout(()=>finish(null),1200)
      try {
        worker ??= new Worker(root+'decode.js?v=1')
        worker.onmessage=e=>finish(e.data)
        worker.onerror=e=>{e.preventDefault();finish(null)}
        worker.postMessage(blob)
      } catch { finish(null) }
    })
  }
  async function image(blob,k) {
    if (mayTransfer && k!=='rail') {
      const im=await background(blob)
      if (im) return im
    }
    if (window.createImageBitmap) {
      try { return await createImageBitmap(blob) } catch {}
    }
    const el = new Image()
    el.src = URL.createObjectURL(blob)
    try { await el.decode(); return el }
    finally { URL.revokeObjectURL(el.src) }
  }
  async function decode(k) {
    decoding = true
    try {
      const im = await image(bytes.get(k),k)
      if (suspended || !decodePlan.includes(k)) im.close?.()
      else {
        decoded.set(k,im)
        if (!painting && active) {
          painting = true
          requestAnimationFrame(()=>{painting=false;draw()})
        }
      }
    } catch { failure(k) }
    finally {
      decoding = false
      pump()
    }
  }
  function pump() {
    if (suspended || failed) return
    // Give the first usable rail the entire connection on cold entry.
    const starting = target<=720 && (!bytes.has('rail') || !bytes.has('tail'))
    const cap = starting ? 1 : slow ? 2 : 3
    for (const k of plan) {
      if (work.size>=cap) break
      if (k==='s0' && (!cover.complete || cover.naturalWidth)) continue
      if (!work.has(k) && !bytes.has(k) && !dead.has(k)) request(k)
    }
    if (decoding || !active) return
    const k = decodePlan.find(k=>bytes.has(k) && !decoded.has(k) && !dead.has(k))
    if (k) decode(k)
  }

  // Each mark is a physical camera sample in mm and degrees.
  // Reproject the optical axis and its local Jacobian into the requested
  // gate before mixing the two adjacent exposures. No temporal smoothing.
  const marks = rail.track.map(([pitch,field,z,d])=>{
    const angle = pitch*Math.PI/1800000
    return [Math.sin(angle),Math.cos(angle),field/10000,z/10000,d/10000]
  })
  const markStep = rail.markStep || 4
  const tailStep = rail.tailStep || 12
  const inspection = n => rail.single && n>=rail.single[0] && n<=rail.single[1]
  const spacing = n => rail.fine && n>=rail.fine[0] && n<rail.fine[1] ? 2 : 4
  const camera = new Float64Array(5)
  function sample(n) {
    const last = marks.length-2, i = Math.min(last,Math.floor(n/markStep)), t = n/markStep-i
    const a = marks[Math.max(0,i-1)], b = marks[i], c = marks[i+1], d = marks[Math.min(last+1,i+2)]
    for (let j=0;j<5;j++) {
      const m = i ? (c[j]-a[j])*.5 : c[j]-b[j]
      const p = i<last ? (d[j]-b[j])*.5 : c[j]-b[j]
      camera[j] = b[j] + t*(m+t*(3*(c[j]-b[j])-2*m-p+t*(2*(b[j]-c[j])+m+p)))
    }
  }
  // Resolve a range in constant time. A detail page that lands after a
  // reversal may be retained but never paints the obsolete request.
  function exposure(n,full) {
    const exact = n===840 ? 'lit' : n%144===0 && n<=720 ? 's'+n/144 : ''
    if (exact && decoded.has(exact)) {
      const im = decoded.get(exact)
      const w=im.naturalWidth||im.width, h=im.naturalHeight||im.height
      return {key:exact,im,gate:h*4/7,rect:[0,0,w,h,0,0],n}
    }
    let key,index
    if (n>720) {
      key='j'+Math.floor((n-721)/12)
      index=(n-721)%12
      if (!full || !decoded.has(key)) {
        if ((n-720)%2) return
        key='close';index=(n-720)/2
      }
    } else {
      key='r'+Math.floor(n/span)
      index=(n%span)/spacing(n)
      if (!full || !decoded.has(key)) {
        if (n%(n>288 ? tailStep : 12)) return
        // Eighteen extra half-size samples in the opening sheet let a
        // direct A-to-F flight finish even if only that sheet arrived.
        if (n>288 && !decoded.has('tail')) {
          if (n%24) return
          const im=decoded.get('rail')
          if (!im) return
          return {key:'quick',im,gate:rail.rail[0]/2,rect:rail.rail[3+24+(n-288)/24],n}
        }
        key=n>288 ? 'tail' : 'rail';index=n>288 ? (n-288)/tailStep : n/12
      }
    }
    const im=decoded.get(key)
    if (!im) return
    const data=specs(key)
    return {key,im,gate:data[0],rect:data[3+index],n}
  }
  function paint(p,weight) {
    const [x,y,w,h,left,top] = p.rect
    let sx=H/p.gate, sy=sx, rise=0
    if (target<=720 && p.n!==target) {
      const src=marks[p.n/markStep]
      const dz=camera[3]-src[3]
      const k=1/(1+dz*camera[0]/camera[4])
      sx*=k*src[2]/camera[2]
      sy=sx*k*camera[1]/src[1]
      rise=H*k*dz*camera[1]/camera[2]
      if (inspection(target)) {
        // Anchor the forward surface, not the empty optical axis behind
        // it. Its height in a tilted camera changes slightly faster.
        const t=bounded(Math.min(target-330,542-target)/54,0,1)
        const z=marks[432/markStep][3]+1
        const y=m=>{
          const v=z-m[3]
          return (20*m[0]-v*m[1])/(m[2]*(1-(v*m[0]+20*m[1])/m[4]))
        }
        rise+=(H*y(camera)-sy*p.gate*y(src)-rise)*t*t*(3-2*t)
      }
    }
    ctx.globalAlpha=weight
    ctx.drawImage(p.im,x,y,w,h,W/2+(left-p.gate*5/12)*sx,
      H*1.125+(top-p.gate*1.125)*sy+rise,w*sx,h*sy)
  }
  let lastDraw = ''
  function draw() {
    if (!active || suspended || failed) return
    let a,b,mix=0,n=target
    if (n>720) {
      n=Math.max(721,Math.round(n))
      a=exposure(n,true)
      // All 121 assembly frames are independent. The lightweight page
      // retains alternate exposures for an immediate cold start.
      if (!a) {
        n=720+Math.round((n-720)/2)*2
        a=exposure(n,false)
      }
    } else {
      sample(n)
      if (inspection(n)) {
        // A different angle exposes a different wall inside each pore.
        // Project one real orientation to the continuous scroll position
        // at every quality level, including a cold or reversed swipe.
        const step=spacing(n)
        a=exposure(Math.round(n/step)*step,true)
          || exposure(Math.round(n/tailStep)*tailStep,false)
          || exposure(Math.round(n/24)*24,false)
      } else for (const stride of [4,12,24]) {
        const k=Math.floor(n/stride)*stride
        a=exposure(k,stride===4)
        if (!a) continue
        if (n===k) break
        b=exposure(k+stride,stride===4)
        if (b) {mix=(n-k)/stride;break}
        a=null
      }
    }
    if (!a) return
    const signature=n+' '+a.key+' '+(b?.key||'')
    if (lastDraw===signature) return
    lastDraw=signature
    ctx.clearRect(0,0,W,height)
    paint(a,1-mix)
    if (b) {
      ctx.globalCompositeOperation='lighter'
      paint(b,mix)
      ctx.globalCompositeOperation='source-over'
    }
    ctx.globalAlpha=1
    present(n)
  }
  function seek(n) {
    if (suspended && !failed) {
      clearTimeout(recheck)
      suspended=false
      previous=''
    }
    if (target!==n) bearing=n>target ? 1 : -1
    target=n
    active=true
    schedule()
    draw()
  }
  function pause() {
    suspended=true
    clearTimeout(recheck)
    recheck=setTimeout(()=>{
      if (!suspended) return
      for (const im of decoded.values()) im.close?.()
      decoded.clear()
      if (!decoding) { worker?.terminate(); worker=null }
      if (!failed && cover.naturalWidth) decoded.set('s0',cover)
      previous=''
    },failed ? 0 : 900)
  }
  function resume(n) {
    suspended=false
    previous=''
    clearTimeout(recheck)
    seek(n)
  }
  canvas.addEventListener('contextrestored',()=>{ lastDraw='';draw() })
  schedule()
  return {seek,pause,resume,ready:()=>decoded.has('rail')}
}
