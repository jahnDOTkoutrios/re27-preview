// D on the tour and D on the drawing sheet share one camera.
(() => {
  const find = s => document.querySelector(s)
  const tour = find('#exploded'), stage = tour.querySelector('.optic-pass')
  const sheet = find('#inspection'), modal = find('#foam')
  const canvas = modal.querySelector('canvas'), ctx = canvas.getContext('2d',{alpha:false})
  if (!ctx || !modal.showModal) return
  const caption = find('#description-3'), rail = tour.querySelector('.part-rail')
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const save = navigator.connection?.saveData
  const meter = modal.querySelector('.foam-depth')
  const arc = meter.querySelector('circle:last-child'), readout = meter.querySelector('span')
  const status = modal.querySelector('.foam-loading')
  const close = modal.querySelector('.foam-close')
  const clamp = (x,a=0,b=1) => Math.min(b,Math.max(a,x))
  const mix = (a,b,t) => a+(b-a)*t
  const ease = x => {const t=clamp(x);return t*t*(3-2*t)}
  const tall = () => innerWidth/innerHeight < .94
  let portrait, source, fromDrawing, run=0, frame=0, magnification=0, motion, drag
  let align=0,ready=false, leaving=false, waitText
  let W,H,startHeight,startY
  // Gate heights sampled from the physical camera track in millimetres.
  const fields = [
    [90,89.8,89,86.94,82.49,75.08,65.14,54.22,44.48,36.41,29.23,23.15,18.19,14.26,11.216,8.9,7.15,5.83,4.83,4.08,3.52,3.12,2.83,2.62,2.46,2.33,2.23,2.16,2.12,2.11],
    [139,138.38,136.4,132,123.9,111.4,95.61,78.98,64.71,53.16,42.9,34.18,27.02,21.29,16.801,13.35,10.74,8.77,7.3,6.19,5.36,4.75,4.32,4,3.76,3.56,3.42,3.32,3.27,3.25]
  ]
  // Like the assembly, keep a compact traversal and a small moving window
  // of decoded sheets. Only compressed bytes can be prefetched before entry.
  const slow=save || /2g|3g/.test(navigator.connection?.effectiveType)
  const minimal=matchMedia('(pointer:coarse)').matches ||
    (navigator.deviceMemory||8)<=4 || (navigator.hardwareConcurrency||8)<=4
  const url=(key,vertical=portrait)=>'./heatsink/'+(vertical?'tall':'wide')+key+'.webp?v=2'
  const bytes=new Map(), work=new Map(), decoded=new Map(), dead=new Set()
  let wanted=[], jobs=[], worker, decoding=false, redraw, suspended=true
  let mayTransfer=!!(window.Worker && window.createImageBitmap)
  function fetchSheet(path,priority) {
    if (bytes.has(path)) return Promise.resolve(bytes.get(path))
    const existing=work.get(path)
    if (existing && !existing.controller.signal.aborted) return existing.promise
    const task={controller:new AbortController()}
    task.promise=(async()=>{
      for(let i=0;i<2;i++){
        const timer=setTimeout(()=>task.controller.abort(),slow?8500:4600)
        try {
          const res=await fetch(path,{priority,signal:task.controller.signal,cache:i?'reload':'default'})
          if (!res.ok) throw Error('Unavailable')
          const blob=await res.blob()
          if (!blob.type.startsWith('image/') || blob.size<20) throw Error('Invalid sheet')
          bytes.set(path,blob)
          return blob
        } catch {
          if (task.controller.signal.aborted) break
        } finally {clearTimeout(timer)}
      }
      return null
    })().finally(()=>{if (work.get(path)===task) work.delete(path)})
    work.set(path,task)
    return task.promise
  }
  function prime() {
    if (!slow && !document.hidden && !modal.open) fetchSheet(url('',tall()),'low')
  }
  // Share the transfer decoder with motion-lab. Serial decoding limits peak
  // GPU memory. Use the image element path on older versions of WebKit.
  async function decode(blob,background=false) {
    if (!blob) return null
    if (background && mayTransfer) {
      const bitmap=await new Promise(resolve=>{
        const finish=im=>{
          clearTimeout(timer)
          if (!im) { worker?.terminate();worker=null;mayTransfer=false }
          resolve(im)
        }
        const timer=setTimeout(()=>finish(null),1200)
        try {
          worker??=new Worker('./motion-lab/decode.js?v=1')
          worker.onmessage=e=>finish(e.data)
          worker.onerror=e=>{e.preventDefault();finish(null)}
          worker.postMessage(blob)
        } catch {finish(null)}
      })
      if (bitmap) return bitmap
    }
    if (window.createImageBitmap) {
      try {return await createImageBitmap(blob)} catch {}
    }
    const im=new Image()
    im.src=URL.createObjectURL(blob)
    try {await im.decode();return im} catch {return null}
    finally {URL.revokeObjectURL(im.src)}
  }
  function release(all=false) {
    for (const [key,im] of decoded) if (all || (key!=='' && key!=='-drawing' && !wanted.includes(key))) {
      im.close?.()
      decoded.delete(key)
    }
  }
  function pause(all=false) {
    suspended=true
    cancelAnimationFrame(redraw)
    wanted=[];jobs=[];pack=-1
    for(const [path,task] of work) if (all || /-m\d/.test(path)) task.controller.abort()
    release(all)
    if (!decoding) {worker?.terminate();worker=null}
  }
  const get=key=>decoded.get(key)
  async function resident(key,id) {
    const path=url(key)
    const blob=await fetchSheet(path,'high')
    if (id!==run || !modal.open) return false
    const image=await decode(blob)
    if (!image) {bytes.delete(path);return false}
    if (id!==run || !modal.open) {image.close?.();return false}
    decoded.set(key,image)
    return true
  }
  function pump() {
    if (suspended || !ready || !modal.open) return
    const id=run
    for(const k of jobs) {
      if (work.size>=(slow?1:minimal?2:3)) break
      const path=url(k)
      if (dead.has(k) || bytes.has(path) || work.has(path)) continue
      fetchSheet(path,wanted.includes(k)?'high':'low').then(blob=>{
        if (run!==id || suspended) return
        if (!blob) dead.add(k)
        pump()
      })
    }
    if (decoding) return
    const k=wanted.find(k=>!get(k) && !dead.has(k) && bytes.has(url(k)))
    if (!k) return
    decoding=true
    decode(bytes.get(url(k)),true).then(image=>{
      if (id!==run || suspended || !wanted.includes(k)) {image?.close?.();return}
      if (!image) {dead.add(k);bytes.delete(url(k));return}
      decoded.set(k,image)
      cancelAnimationFrame(redraw)
      redraw=requestAnimationFrame(()=>{if (!suspended && id===run && ready) paint(frame)})
    }).finally(()=>{
      decoding=false
      if (suspended) {worker?.terminate();worker=null}
      else pump()
    })
  }
  let pack=-1, bearing=1
  function detail(i) {
    const group=clamp(Math.floor((i-1)/12),0,9)
    if (suspended || pack===group || !ready) return
    bearing=group<pack?-1:1
    pack=group
    wanted=[];jobs=[]
    const add=(j,hot=true)=>{
      if (j<0 || j>9) return
      if (hot) wanted.push('-m'+j)
      jobs.push('-m'+j)
    }
    if (group>=8) {wanted.push('-58');jobs.push('-58')}
    if (!save) {
      add(group)
      if (!slow) {
        add(group+bearing)
        if (!minimal && !portrait) add(group-bearing)
        add(group+2*bearing,false)
      }
    }
    release()
    pump()
  }
  function measure() {
    W=modal.clientWidth; H=modal.clientHeight
    const dpr=Math.min(devicePixelRatio||1, 2688/Math.max(W,H), 3)
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
    ctx.imageSmoothingQuality='high'
    if (fromDrawing) {
      const box=(sheet.querySelector('.drawing-stage svg:last-child') || sheet).getBoundingClientRect()
      const h=Math.min(box.height,box.width*396.52/360.1)
      startHeight=h*(portrait?3840/1908:2160/1605)
      startY=box.top+box.height/2-startHeight*(portrait?92/3840:2/2160)
    } else {
      const box=stage.getBoundingClientRect()
      startHeight=box.height*(portrait?139/90:1)
      startY=box.top+box.height/2
    }
  }
  function tile(im,n,cols,rows,h,y) {
    const w=(im.naturalWidth||im.width)/cols, hh=(im.naturalHeight||im.height)/rows, width=h*w/hh
    // Inset the sampling bounds slightly so bilinear interpolation cannot
    // bring the edge of the adjacent exposure into an otherwise black frame.
    ctx.drawImage(im,n%cols*w+.5,Math.floor(n/cols)*hh+.5,w-1,hh-1,
      (W-width)/2,y-h/2,width,h)
  }
  // The shot's field of view is non-linear. Use the same camera coordinates
  // for the rendered frame, the meter and the in-between optical scale.
  function field(n) {
    const gates=fields[+portrait], v=clamp(n/2,0,29), j=Math.floor(v)
    return mix(gates[j],gates[Math.min(29,j+1)],v-j)
  }
  function paint(n) {
    frame=n
    // Fit from the wider pose so the interpolated field always covers the viewport.
    const i=Math.floor(n*2), end=portrait?9/16:16/9
    const drawing=fromDrawing && i<=28
    const move=fromDrawing ? ease((n+8)/31) : ease(n/23)
    const y=mix(startY,H/2,move)
    const h=mix(startHeight,Math.max(H,W/end),move)
    const gate=field(n)
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
    if (drawing) {
      const j=clamp(Math.round((n+24)/2),0,19)
      tile(get('-drawing'),j,portrait?5:4,portrait?4:5,h,y)
    } else if (i===0) {
      const im=stage.querySelector('canvas')
      if (im?.width && im.style.visibility==='visible') tile(im,0,1,1,h*1.75/(portrait?139/90:1),y-h*.25/(portrait?139/90:1))
      else if (get('')) tile(get(''),0,portrait?15:8,portrait?8:15,h,y)
    } else {
      const key='-m'+Math.floor((i-1)/12)
      const still=i===116 && get('-58')
      // Use the neighbouring real pose; fit the angular field between
      // exposures without crossfading or doubling the fine cell edges.
      const fitted=h*field(i/2)/gate
      if (still) tile(still,0,1,1,fitted,y)
      else if (get(key)) tile(get(key),(i-1)%12,portrait?3:4,portrait?4:3,fitted,y)
      else tile(get(''),i-1,portrait?15:8,portrait?8:15,fitted,y)
    }
    if (i>0) detail(i)
    modal.toggleAttribute('data-end',i>=116)
    const mag=field(0)/gate
    const value=Number(mag.toFixed(mag<10?1:0))
    const progress=clamp(Math.log(mag)/Math.log(field(0)/field(58)))
    arc.setAttribute('stroke-dashoffset',100*(1-progress))
    if (value!==magnification) {
      magnification=value
      meter.setAttribute('aria-valuenow',value)
      readout.textContent=value+'×'
    }
  }
  function move(to,done) {
    cancelAnimationFrame(motion)
    const first=frame
    const duration=Math.min(1980,Math.abs(first-to)*(leaving?13:23)+130)
    if (reduce.matches || Math.abs(first-to)<.01) {paint(to);done?.();return}
    let begin
    function tick(now) {
      begin??=now
      const t=clamp((now-begin)/duration)
      // Short ramps at the two ends preserve the filmed acceleration.
      const r=.17
      const a=t<r?t*t/(2*r):t>1-r?1-r-(1-t)*(1-t)/(2*r):t-r/2
      if (t===1) {paint(to);done?.();return}
      paint(mix(first,to,a/(1-r)))
      motion=requestAnimationFrame(tick)
    }
    motion=requestAnimationFrame(tick)
  }
  // A click plays the shot, but the first scroll immediately takes over at
  // the displayed position. No chapters or snap points own the camera.
  let target=0, following=false, lastTick=0, lastWheel=0, lastDelta=0
  function stop() {
    cancelAnimationFrame(motion)
    following=false
    target=frame
  }
  function drive(delta) {
    if (following) {
      target=clamp(target+delta,0,58)
      if (target===0) zoomOut()
      return
    } else {
      stop()
      lastTick=performance.now()
      following=true
    }
    target=clamp(target+delta,0,58)
    if (target===0) return zoomOut()
    const tick=now=>{
      const elapsed=clamp(now-lastTick,1,48)
      lastTick=now
      const next=mix(frame,target,1-Math.exp(-elapsed/64))
      if (reduce.matches || Math.abs(next-target)<.025) {
        paint(target)
        following=false
      } else {
        paint(next)
        motion=requestAnimationFrame(tick)
      }
    }
    cancelAnimationFrame(motion)
    motion=requestAnimationFrame(tick)
  }
  // A flick can outlive the dialog. Discard its decaying tail only; the next
  // deliberate scroll, including a quick reversal, goes to the native rail.
  function releaseWheel() {
    if (lastDelta>=0 || performance.now()-lastWheel>120) return
    const stream=new AbortController(), options={signal:stream.signal,capture:true}
    let timer
    const release=()=>{clearTimeout(timer);stream.abort()}
    const expire=()=>{clearTimeout(timer);timer=setTimeout(release,120)}
    addEventListener('wheel',e=>{
      const dy=e.deltaY
      if (dy>=0 || e.ctrlKey || e.metaKey || e.shiftKey || e.deltaMode ||
          Math.abs(e.deltaX)>Math.abs(dy) || performance.now()-lastWheel>=120 ||
          Math.abs(dy)>Math.abs(lastDelta)*1.5+2 || (dy===lastDelta && dy<=-4)) return release()
      if (e.cancelable) e.preventDefault()
      e.stopPropagation()
      lastDelta=dy;lastWheel=performance.now()
      expire()
    },{...options,passive:false})
    for (const type of ['touchstart','pointerdown','keydown','pagehide'])
      addEventListener(type,release,{...options,passive:true})
    expire()
  }
  const notify = open => document.dispatchEvent(new CustomEvent('reviewchange',{detail:{open,dialog:modal}}))
  async function open(button) {
    if (modal.open || align) return
    // D is a range on the unsnapped tour. Re-aim from any point in that
    // interval before taking over the exact registered model camera.
    if (button!==drawingButton && Math.abs(Number(stage.dataset.frame)-432)>1) {
      const start=performance.now()
      find('[data-focus="3"]').dispatchEvent(new Event('locatepart'))
      const settle=now=>{
        align=0
        if (!tour.classList.contains('in-scene') || now-start>1750) return
        if (Math.abs(Number(stage.dataset.frame)-432)<=1) return open(button)
        align=requestAnimationFrame(settle)
      }
      align=requestAnimationFrame(settle)
      return
    }
    const id=++run
    fromDrawing=button===drawingButton
    source=button
    if (fromDrawing && sheet.classList.contains('playing')) sheet.querySelector('[data-slide="3"]').click()
    portrait=tall()
    ready=leaving=false
    pack=-1
    magnification=0
    drag=null
    lastWheel=lastDelta=0
    frame=fromDrawing?-24:0
    status.textContent=''
    modal.classList.remove('exiting')
    modal.classList.toggle('waiting',fromDrawing)
    modal.showModal()
    notify(true)
    measure()
    dead.clear()
    suspended=document.hidden
    if (!fromDrawing) paint(0)
    waitText=setTimeout(()=>status.textContent='Loading detail…',400)
    const preview=resident('',id)
    // Fetch the first matched exposures alongside the compact pass. They
    // must never delay opening or compete with the drawing on a slow link.
    if (!fromDrawing && !slow && !suspended) {
      fetchSheet(url('-m0'),'high').then(blob=>{
        if (id!==run || suspended) return
        if (!blob) dead.add('-m0')
        pump()
      })
    }
    const images=await Promise.all([preview,fromDrawing?resident('-drawing',id):true])
    if (id!==run || !modal.open) return
    clearTimeout(waitText)
    if (!images.every(Boolean)) {
      modal.classList.remove('waiting')
      status.textContent='Couldn’t load detail. Close and try again.'
      return
    }
    status.textContent=''
    ready=true
    modal.classList.remove('waiting')
    paint(frame)
    detail(1)
    // Start the move on the sharp sheet when it is already being decoded.
    // Otherwise the compact pass takes over after a short, bounded wait.
    const start=performance.now()
    const begin=now=>{
      if (id!==run || leaving || !ready) return
      if (!fromDrawing && !slow && !get('-m0') && !dead.has('-m0') && now-start<85)
        motion=requestAnimationFrame(begin)
      else move(58)
    }
    motion=requestAnimationFrame(begin)
  }
  function exit() {
    if (leaving) return
    stop()
    leaving=true
    drag=null
    modal.classList.add('exiting')
    if (!ready) modal.close()
    else move(fromDrawing?-24:0,()=>modal.close())
  }
  // The X always goes back to the source. Zooming all the way out continues
  // into the assembly even when we entered through the specification drawing.
  function zoomOut() {
    if (leaving) return
    if (!fromDrawing || !stage || !rail || !window.re27Study?.returnToPart) return exit()
    stop()
    drag=null
    leaving=true
    modal.classList.add('exiting')
    sheet.addEventListener('close',()=>{
      if (!modal.open) return
      window.re27Study.returnToPart(3)
      source=button
      const start=performance.now()
      const reveal=now=>{
        if (!modal.open) return
        if (Number(stage.dataset.frame)!==432 && now-start<1100) {
          motion=requestAnimationFrame(reveal)
          return
        }
        fromDrawing=false
        measure()
        move(0,()=>modal.close())
      }
      motion=requestAnimationFrame(reveal)
    },{once:true})
    sheet.close()
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();exit()})
  close.onclick=exit
  modal.onclose=()=>{
    ++run
    clearTimeout(waitText)
    stop()
    ready=false
    pause(true)
    releaseWheel()
    canvas.width=canvas.height=1
    notify(!!document.querySelector('dialog[open]'))
    source.focus({preventScroll:true})
  }
  window.addEventListener('resize',()=>{
    if (!modal.open) return
    measure()
    if (ready) paint(frame)
  })
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) pause(!modal.open)
    else if (modal.open) {
      suspended=false
      if (ready) paint(frame)
    }
  })
  modal.onkeydown=e=>{
    if (!ready || leaving || e.metaKey || e.ctrlKey || e.altKey) return
    const by={ArrowUp:3,ArrowRight:3,ArrowDown:-3,ArrowLeft:-3,PageUp:-10,PageDown:10}
    if (e.key==='Home' || e.key==='End' || Object.hasOwn(by,e.key)) {
      e.preventDefault()
      if (e.key==='Home') zoomOut()
      else if (e.key==='End') {stop();move(58)}
      else drive(by[e.key])
    }
  }
  modal.addEventListener('wheel',e=>{
    if (e.ctrlKey || e.metaKey) return
    if (e.cancelable) e.preventDefault()
    const dy=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if (!dy) return
    lastWheel=performance.now()
    lastDelta=e.deltaMode?0:e.deltaY
    if (!ready || leaving || drag) return
    const pixels=dy*(e.deltaMode===1?16:e.deltaMode===2?H:1)
    drive(pixels*58/clamp(H*.92,510,970))
  },{passive:false})
  canvas.onpointerdown=e=>{
    if (e.button!==0 || !e.isPrimary || !ready || leaving) return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  }
  canvas.onpointermove=e=>{
    if (e.pointerId!==drag?.id) return
    const x=drag.x-e.clientX, y=drag.y-e.clientY
    if (!drag.moved && Math.max(Math.abs(x),Math.abs(y))<5) return
    if (!drag.moved) {
      stop()
      drag.start=Math.max(frame,0)
      drag.horizontal=Math.abs(x)>Math.abs(y)
      drag.moved=true
    }
    paint(clamp(drag.start+58*(drag.horizontal?x/W:y/H)*1.55,0,58))
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if (e.pointerId!==drag?.id) return
    const moved=drag.moved
    drag=null
    if (moved) {
      if (frame===0) zoomOut()
    } else if (e.type==='pointerup') {
      stop()
      if (frame>=57.75) zoomOut()
      else move(58)
    }
  }

  function trigger(parent,id) {
    const button=find('#foam-trigger').content.firstElementChild.cloneNode(true)
    button.id=id
    button.onclick=()=>open(button)
    parent.append(button)
    return button
  }
  // Anchor both controls to the top-right shoulder of D. The circular rim
  // projects to an ellipse, leaving room just above its right edge.
  function position(button,x,y) {
    const margin=button.offsetWidth/2+16
    button.style.left=clamp(x,margin,document.documentElement.clientWidth-margin)+'px'
    button.style.top=Math.max(margin,y)+'px'
  }
  const drawingButton=trigger(sheet,'draw-foam')
  const drawingStage=sheet.querySelector('.drawing-stage')
  function placeDrawing() {
    if (!sheet.open) return
    const svg=drawingStage.lastElementChild
    if (!svg) return
    const box=drawingStage.getBoundingClientRect()
    const h=Math.min(svg.clientHeight,svg.clientWidth*396.52/360.1)
    position(drawingButton,box.left+box.width/2+h*.44,box.top+box.height/2-h*.47)
  }
  new ResizeObserver(placeDrawing).observe(drawingStage)
  new MutationObserver(()=>{
    if (sheet.open && sheet.querySelector('[data-slide="3"][aria-pressed=true]')) {
      placeDrawing()
      prime()
    }
  }).observe(sheet,{subtree:true,attributes:true,attributeFilter:['open','aria-pressed']})

  if (!stage || !rail) {
    // On reduced motion and the static layout, retain the drawing entry.
    if (location.hash==='#exploded' && new URLSearchParams(location.search).get('part')==='D') {
      requestAnimationFrame(()=>find('[data-inspect="3"]').click())
    }
    return
  }
  for(const e of ['pointerdown','wheel','keydown']) addEventListener(e,()=>{
    if (align) { cancelAnimationFrame(align);align=0 }
  },{capture:true,passive:true})
  const button=trigger(tour,'open-foam')
  function place() {
    const box=stage.getBoundingClientRect()
    const right=box.left+box.width/2+box.height*.331
    const top=box.top+box.height*.14
    position(button,right,top)
  }
  let timer
  function sync() {
    clearTimeout(timer)
    const d=tour.classList.contains('in-scene') && caption.getAttribute('aria-hidden')==='false'
    const still=d && Math.abs(Number(stage.dataset.frame)-432)<69
    if (!still) button.classList.remove('ready')
    if (still) timer=setTimeout(()=>{place();button.classList.add('ready');prime()},130)
  }
  const watch=new MutationObserver(sync)
  watch.observe(stage,{attributeFilter:['data-frame']})
  watch.observe(tour,{attributeFilter:['class']})
  watch.observe(caption,{attributeFilter:['aria-hidden']})
  const resize=new ResizeObserver(place)
  resize.observe(stage)
  resize.observe(document.documentElement)
  sync()
  // A tap on the actual model uses the same entry. Never intercept vertical
  // pans or put a hit target over the scrolling rail.
  let tap
  rail.addEventListener('pointerdown',e=>{
    tap=e.isPrimary && e.button===0 && button.classList.contains('ready') ? [e.clientX,e.clientY] : null
  },{passive:true})
  rail.addEventListener('pointercancel',()=>tap=null)
  rail.addEventListener('click',e=>{
    if (!tap || Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>7 || !button.classList.contains('ready')) return
    tap=null
    const r=stage.getBoundingClientRect()
    const x=(e.clientX-r.left-r.width/2)/r.height, y=(e.clientY-r.top)/r.height-.5
    if (Math.abs(y)<.35 && Math.abs(x)<.34-.16*ease((y+.14)/.40)) open(button)
  })
  if (location.hash==='#exploded' && new URLSearchParams(location.search).get('part')==='D') {
    // Use the tour's existing travel clock so the rail and the selected letter
    // always arrive together. A gesture cancels the shortcut.
    const onLoad=()=>{
      const jump=setTimeout(()=>{
        if (tour.classList.contains('in-scene') && !document.querySelector('dialog[open]'))
          find('[data-focus="3"]').dispatchEvent(new Event('locatepart'))
      },250)
      for(const event of ['pointerdown','wheel','keydown']) addEventListener(event,()=>clearTimeout(jump),{once:true,passive:true})
    }
    if (document.readyState==='complete') onLoad()
    else addEventListener('load',onLoad,{once:true})
  }
})()
