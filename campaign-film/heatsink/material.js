// D on the tour and D on the drawing sheet share one camera.
(() => {
  const find = s => document.querySelector(s)
  const tour = find('#exploded'), stage = tour.querySelector('.optic-pass')
  const sheet = find('#inspection'), modal = find('#foam')
  const canvas = modal.querySelector('canvas')
  let surface=canvas, ctx=canvas.getContext('2d',{alpha:false})
  if (!ctx || !modal.showModal) return
  const caption = find('#description-3'), rail = tour.querySelector('.part-rail')
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const save = navigator.connection?.saveData
  const meter = modal.querySelector('.foam-depth')
  const arc = meter.querySelector('circle:last-child'), readout = meter.querySelector('.foam-value')
  const digits = readout.firstElementChild
  const status = modal.querySelector('.foam-loading')
  const close = modal.querySelector('.foam-close')
  const clamp = (x,a=0,b=1) => Math.min(b,Math.max(a,x))
  const mix = (a,b,t) => a+(b-a)*t
  const ease = x => {const t=clamp(x);return t*t*(3-2*t)}
  const tall = () => innerWidth/innerHeight < .94
  let portrait, source, fromDrawing, run=0, frame=0, magnification=0, motion, drag
  let align=0,ready=false, leaving=false, waitText
  let W,H,screenHeight,startHeight,startY
  // The dedicated 6× exposure is half-frame 51 on both camera tracks.
  const landing=25.5
  // Sample each actual gate (µm) so the interpolated scale, indicator and
  // high-resolution detail agree across the whole move.
  const fields = [
    [90000,89986,89947,89882,89796,89676,89517,89307,89030,88672,88216,87644,86938,
      86084,85066,83871,82492,80922,79160,77211,75084,72792,70355,67796,65142,62423,
      59674,56928,54220,51584,49057,46677,44477,42395,40351,38353,36407,34518,32690,
      30927,29232,27607,26052,24567,23154,21799,20496,19254,18080,16978,15951,15000,
      14123,13313,12559,11855,11193,10569,9977,9419,8900,8416,7965,7544,7151,
      6785,6444,6125,5829,5552,5294,5054,4830,4622,4428,4248,4081,3925,
      3781,3647,3523,3408,3302,3205,3116,3034,2959,2891,2830,2774,2720,
      2669,2622,2576,2534,2493,2456,2420,2387,2356,2327,2300,2274,2251,
      2230,2211,2193,2177,2163,2150,2140,2131,2123,2117,2113,2111,2110],
    [139000,138959,138839,138645,138384,138042,137610,137070,136405,135592,134607,133427,132029,
      130392,128500,126337,123898,121178,118184,114927,111426,107709,103807,99760,95612,91410,
      87204,83043,78979,75063,71346,67878,64706,61722,58797,55939,53158,50458,47846,
      45326,42901,40573,38344,36213,34181,32291,30560,28950,27429,25972,24556,23167,
      21796,20463,19191,17994,16885,15872,14960,14127,13350,12625,11951,11323,10738,
      10193,9686,9213,8773,8364,7982,7627,7296,6988,6701,6434,6186,5956,
      5742,5543,5359,5188,5031,4885,4751,4628,4516,4413,4320,4234,4153,
      4076,4004,3936,3872,3812,3755,3702,3653,3607,3564,3524,3488,3454,
      3423,3394,3369,3346,3325,3308,3292,3279,3269,3260,3255,3251,3250]
  ]
  // Like the assembly, keep a compact traversal and a small moving window
  // of decoded sheets. Only compressed bytes can be prefetched before entry.
  const slow=save || /2g|3g/.test(navigator.connection?.effectiveType)
  const minimal=matchMedia('(pointer:coarse)').matches ||
    (navigator.deviceMemory||8)<=4 || (navigator.hardwareConcurrency||8)<=4
  const url=(key,vertical=portrait)=>'./heatsink/'+(vertical?'tall':'wide')+key+'.webp?v=4'
  // Six 1280×720 exposures per sheet keep both axes below 4096px.
  const perSheet=6
  const groupFor=i=>Math.max(0,Math.floor((i-1)/perSheet))
  const landingPack=groupFor(landing*2), lastPack=groupFor(116)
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
    for (const [key,im] of decoded) if (all || (key!=='' && !key.startsWith('-drawing') && !wanted.includes(key))) {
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
  let pack=-1, opening=false
  function detail(i) {
    const first=fromDrawing ? groupFor(29) : 0
    const group=Math.max(first,groupFor(i))
    if (suspended || pack===group || !ready) return
    const bearing=group<pack?-1:1
    pack=group
    wanted=[];jobs=[]
    const add=(j,hot=true)=>{
      if (j<first || j>lastPack || (opening && j>landingPack)) return
      if (hot) wanted.push('-m'+j)
      jobs.push('-m'+j)
    }
    // Give the 6× still priority as we approach it, retaining it for
    // small reversals. The deep end loads only on further exploration.
    if (opening || Math.abs(group-landingPack)<=1) {wanted.push('-6x');jobs.push('-6x')}
    if (group>=lastPack-2) {wanted.push('-58');jobs.push('-58')}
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
  // The native dialog sits above the dock and its live region. Reuse the
  // original words without moving either of those nodes out of the tour.
  const view=modal.querySelector('.foam-view')
  const phone=matchMedia('(max-width:860px)')
  const bottomExit=matchMedia('(max-width:860px), (pointer:coarse) and (max-height:500px)')
  const skip=tour.querySelector('.skip-parts')
  const copy=caption.cloneNode(true)
  copy.removeAttribute('id')
  copy.removeAttribute('aria-hidden')
  copy.classList.add('foam-caption')
  copy.querySelector('h4').id='foam-title'
  copy.querySelector('p').id='foam-copy'
  view.prepend(copy)

  // Safari can end the native modal surface at its floating toolbars. Paint
  // the camera straight into the page on touch layouts. The top layer keeps
  // the accessible image, its gesture target, controls and native focus trap.
  const edgeLayout=matchMedia('(pointer:coarse), (max-width:860px)')
  function usePageCamera(on) {
    if (on===(surface!==canvas)) return
    if (on) {
      const page=document.createElement('canvas')
      const context=page.getContext('2d',{alpha:false})
      if (!context) return
      page.className='foam-image'
      page.setAttribute('aria-hidden','true')
      canvas.width=canvas.height=1
      surface=page
      ctx=context
      document.body.append(page)
    } else {
      surface.remove()
      surface.width=surface.height=1
      surface=canvas
      ctx=canvas.getContext('2d')
    }
    modal.classList.toggle('page-camera',on)
  }
  function pinView() {
    const y=Math.max(0,scrollY)+'px'
    modal.style.setProperty('--page-y',y)
    if (surface!==canvas) surface.style.setProperty('--page-y',y)
  }
  function alignView() {
    const bounds=view.getBoundingClientRect()
    const x=skip?.getBoundingClientRect()
    if (!bottomExit.matches && x?.width && x.top>=0 && x.bottom<=bounds.bottom+1) {
      view.style.setProperty('--exit-x',bounds.right-x.right+'px')
      view.style.setProperty('--exit-y',x.top-bounds.top+'px')
    } else {
      view.style.removeProperty('--exit-x')
      view.style.removeProperty('--exit-y')
    }
    if (!fromDrawing) {
      const ref=(phone.matches && tour.querySelector('.part-readout')) || caption
      const b=ref.getBoundingClientRect()
      if (b.width && b.height) {
        copy.style.setProperty('--copy-width',b.width+'px')
        copy.style.setProperty('--copy-x',b.left-bounds.left+'px')
        copy.style.setProperty('--copy-y',b.top-bounds.top+'px')
        copy.style.setProperty('--copy-bottom','auto')
      }
    } else copy.removeAttribute('style')
  }

  // D is the actual meter during the transition. Its neighbours are inert
  // glass faces, so keyboard focus never enters a second set of controls.
  const row=modal.querySelector('.foam-keys')
  const letter=meter.querySelector('.foam-letter')
  const links=[...document.querySelectorAll('.tour-index [data-focus]')]
  const faces=links.map((link,i)=>{
    if (i===3) return meter
    const face=document.createElement('span')
    face.className='foam-key'
    face.setAttribute('aria-hidden','true')
    face.append(link.firstElementChild.cloneNode(true))
    row.append(face)
    return face
  })
  let folds=[]
  const foldMs=460
  function resetKeys() {
    for (const a of folds) {a.onfinish=null;a.cancel()}
    folds=[]
    row.style.cssText=''
    letter.hidden=true
    for (const el of faces) if (el!==meter) el.hidden=true
  }
  function foldKeys(back=false,delay=0) {
    resetKeys()
    if (reduce.matches || !row.animate || links.length!==6) return
    const boxes=links.map(el=>el.getBoundingClientRect())
    const key=boxes[3]
    if (!key.width || !key.height || !links[3].closest('.show-parts')) return
    const origin=row.getBoundingClientRect()
    const size=meter.offsetWidth
    const scale=key.width/size
    const y=key.top+key.height/2-origin.top
    const dx=b=>b.left+b.width/2-origin.left
    const animate=(el,frames)=>{
      const a=el.animate(frames,{duration:foldMs,delay,fill:'both',
        direction:back?'reverse':'normal',easing:'cubic-bezier(.44,0,.23,1)'})
      folds.push(a)
    }
    row.style.setProperty('--disc',key.width+'px')
    faces.forEach((face,i)=>{
      if (face===meter) return
      const x=dx(boxes[i])
      const offset=getComputedStyle(links[i].firstElementChild).getPropertyValue('--letter-x')
      face.style.setProperty('--offset',offset||'0em')
      face.hidden=false
      if (bottomExit.matches && i===5) {
        // Carry F's glass to the exit and exchange just the glyph.
        const end=close.getBoundingClientRect()
        const tx=end.left+end.width/2-origin.left, ty=end.top+end.height/2-origin.top
        const ratio=key.width/end.width
        animate(face,[
          {transform:'translate('+x+'px,'+y+'px)',opacity:1},
          {opacity:1,offset:.4},{opacity:0,offset:.64},
          {transform:'translate('+tx+'px,'+ty+'px) scale('+(1/ratio)+')',opacity:0}
        ])
        animate(face.firstElementChild,[{opacity:1},{opacity:1,offset:.2},{opacity:0,offset:.52},{opacity:0}])
        animate(close,[
          {transform:'translate('+(x-tx)+'px,'+(y-ty)+'px) scale('+ratio+')',opacity:0},
          {opacity:0,offset:.4},{opacity:1,offset:.64},{transform:'none',opacity:1}
        ])
        animate(close.firstElementChild,[
          {opacity:0,transform:'rotate(-35deg) scale(.7)'},
          {opacity:0,offset:.36},{opacity:1,transform:'none'}
        ])
        return
      }
      animate(face,[
        {transform:'translate('+x+'px,'+y+'px)',opacity:1},
        {transform:'translate('+x*.59+'px,'+y*.75+'px) scale(.88)',opacity:.92,offset:.37},
        {transform:'translate(0,0) scale(.52)',opacity:0,offset:.79},
        {transform:'scale(.52)',opacity:0}
      ])
    })
    letter.hidden=false
    const x=dx(key)
    const font=parseFloat(getComputedStyle(links[3]).fontSize)
    letter.style.fontSize=font/scale+'px'
    animate(meter,[
      {transform:'translate('+x+'px,'+y+'px) scale('+scale+')'},
      {transform:'scale(1.025)',offset:.84},
      {transform:'none'}
    ])
    animate(letter,[{opacity:1},{opacity:1,offset:.38},{opacity:0,offset:.67},{opacity:0}])
    animate(readout,[{opacity:0},{opacity:0,offset:.55},{opacity:1}])
    const ring=meter.querySelector('svg')
    animate(ring,[{opacity:0},{opacity:0,offset:.34},{opacity:1}])
    // Match the live progress ring, including a partially selected frame.
    const prior=links[3].querySelector('.part-progress')
    if (prior) {
      const ring=prior.cloneNode(true)
      const style=getComputedStyle(prior)
      ring.style.strokeDashoffset=style.strokeDashoffset
      ring.style.opacity=style.opacity
      ring.removeAttribute('class')
      letter.replaceChildren('D',ring)
    }
    if (!back) {
      const entry=folds[0]
      entry.onfinish=()=>{if (entry===folds[0] && !leaving) resetKeys()}
    }
  }
  function returnCamera() {
    const to=fromDrawing?-24:0
    const time=reduce.matches?0:Math.abs(frame-to)*13+130
    let duration=time
    if (!fromDrawing && !reduce.matches) {
      if (folds.length) {
        // Closing on the first few frames should retrace the partial fold.
        duration=Math.max(time,folds[0].currentTime||0)
        for (const a of folds) {a.onfinish=null;a.reverse()}
      } else {
        foldKeys(true,Math.max(0,time-foldMs))
        if (folds.length) duration=Math.max(foldMs,time)
      }
    }
    move(to,()=>{
      // Drop the document camera in the same paint as the modal keys.
      usePageCamera(false)
      modal.close()
    },duration)
  }

  function measure() {
    usePageCamera(edgeLayout.matches)
    pinView()
    W=modal.clientWidth; H=modal.clientHeight
    screenHeight=view.clientHeight
    const cameraTop=modal.getBoundingClientRect().top
    alignView()
    const dpr=Math.min(devicePixelRatio||1, 2688/Math.max(W,H), 3)
    surface.width=Math.round(W*dpr);surface.height=Math.round(H*dpr)
    ctx.setTransform(surface.width/W,0,0,surface.height/H,0,0)
    ctx.imageSmoothingQuality='high'
    if (fromDrawing) {
      const box=(sheet.querySelector('.drawing-stage svg:last-child') || sheet).getBoundingClientRect()
      const h=Math.min(box.height,box.width*396.52/360.1)
      startHeight=h*(portrait?3840/1908:2160/1605)
      startY=box.top-cameraTop+box.height/2-startHeight*(portrait?92/3840:2/2160)
    } else {
      const box=stage.getBoundingClientRect()
      startHeight=box.height*(portrait?139/90:1)
      startY=box.top-cameraTop+box.height/2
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
    const gates=fields[+portrait], v=clamp(n*2,0,gates.length-1), j=Math.floor(v)
    return mix(gates[j],gates[Math.min(gates.length-1,j+1)],v-j)
  }
  // Invert the optical path so doubling finger spacing doubles actual
  // magnification, including on the slower approach to the surface.
  function frameAtField(width) {
    const gates=fields[+portrait]
    if (width>=gates[0]) return 0
    const i=gates.findIndex(v=>v<=width)
    if (i<0) return 58
    return (i-1+(gates[i-1]-width)/(gates[i-1]-gates[i]))/2
  }
  function paint(n) {
    frame=n
    // Fit from the wider pose so the interpolated field always covers the viewport.
    const i=Math.floor(n*2), end=portrait?9/16:16/9
    const drawing=fromDrawing && i<=28
    const move=fromDrawing ? ease((n+8)/31) : ease(n/23)
    copy.style.setProperty('--shade',ease((n-6)/14).toFixed(3))
    const y=mix(startY,H/2,move)
    const h=mix(startHeight,Math.max(H,W/end),move)
    const gate=field(n)
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
    if (drawing) {
      const j=clamp(Math.round((n+24)/2),0,19)
      tile(get('-drawing'+Math.floor(j/10)),j%10,portrait?5:2,portrait?2:5,h,y)
    } else if (i===0) {
      const im=stage.querySelector('canvas')
      if (im?.width && im.style.visibility==='visible') tile(im,0,1,1,h*1.75/(portrait?139/90:1),y-h*.25/(portrait?139/90:1))
      else if (get('')) tile(get(''),0,portrait?15:8,portrait?8:15,h,y)
    } else {
      const key='-m'+groupFor(i)
      const still=i===landing*2 ? get('-6x') : i===116 && get('-58')
      // Use the neighbouring real pose; fit the angular field between
      // exposures without crossfading or doubling the fine cell edges.
      const fitted=h*field(i/2)/gate
      if (still) tile(still,0,1,1,fitted,y)
      else if (get(key)) tile(get(key),(i-1)%perSheet,portrait?2:3,portrait?3:2,fitted,y)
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
      digits.textContent=value.toFixed(value<10?1:0)
    }
  }
  function move(to,done,ms) {
    cancelAnimationFrame(motion)
    const first=frame
    const duration=ms??Math.min(1980,Math.abs(first-to)*(leaving?13:23)+130)
    if (reduce.matches || !duration || (!ms && Math.abs(first-to)<.01)) {paint(to);done?.();return}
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
  // Only the initial click targets 6×. Scroll or drag can take over at
  // any position and move freely through the landing in either direction.
  let target=0, following=false, lastTick=0, lastWheel=0, lastDelta=0
  function stop() {
    cancelAnimationFrame(motion)
    if (opening) pack=-1
    opening=false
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
  // A CSS scroll pixel can straddle the exact centre exposure.
  const onAxis=()=>Math.abs(Number(stage.dataset.frame)-432)<.15
  async function open(button) {
    if (modal.open || align) return
    button.classList.remove('over')
    // D is a range on the unsnapped tour. Re-aim from any point in that
    // interval before taking over the exact registered model camera.
    if (button!==drawingButton && !onAxis()) {
      const start=performance.now()
      find('[data-focus="3"]').dispatchEvent(new Event('locatepart'))
      const settle=now=>{
        align=0
        if (!tour.classList.contains('in-scene') || now-start>1750) return
        if (onAxis()) return open(button)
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
    opening=true
    pack=-1
    magnification=0
    clearTouch()
    lastWheel=lastDelta=0
    frame=fromDrawing?-24:0
    status.textContent=''
    modal.classList.remove('exiting')
    modal.classList.toggle('from-drawing',fromDrawing)
    resetKeys()
    modal.classList.toggle('waiting',fromDrawing)
    const lensBox=button.getBoundingClientRect()
    // Focusing the exit at the bottom of an absolute dialog can scroll
    // the document to centre it. Retain the original assembly registration.
    const pageY=scrollY
    pinView()
    modal.showModal()
    if (scrollY!==pageY) window.scrollTo({top:pageY,behavior:'instant'})
    notify(true)
    measure()
    // The real lens is now behind the modal. Fade its face at the exact
    // tap position, without delaying the camera or intercepting touches.
    if (!reduce.matches && lensBox.width && button.animate) {
      const ghost=button.cloneNode(true)
      ghost.removeAttribute('id')
      ghost.removeAttribute('style')
      ghost.className='foam-fade'
      ghost.inert=true
      ghost.setAttribute('aria-hidden','true')
      const box=modal.getBoundingClientRect()
      ghost.style.left=lensBox.left-box.left+'px'
      ghost.style.top=lensBox.top-box.top+'px'
      ghost.style.width=lensBox.width+'px'
      ghost.style.height=lensBox.height+'px'
      modal.append(ghost)
      const fade=ghost.animate([{opacity:1},{opacity:0}],{duration:170,fill:'forwards'})
      fade.onfinish=()=>ghost.remove()
    }
    dead.clear()
    suspended=document.hidden
    if (!fromDrawing) {
      paint(0)
      foldKeys()
    }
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
    const images=await Promise.all(fromDrawing
      ? [preview,resident('-drawing0',id),resident('-drawing1',id)] : [preview])
    if (id!==run || !modal.open || leaving) return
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
      else move(landing,null,fromDrawing?1390:870)
    }
    motion=requestAnimationFrame(begin)
  }
  function exit() {
    if (leaving) return
    stop()
    leaving=true
    clearTouch()
    modal.classList.add('exiting')
    clearTimeout(waitText)
    if (!ready && fromDrawing) modal.close()
    else returnCamera()
  }
  // The X always goes back to the source. Zooming all the way out continues
  // into the assembly even when we entered through the specification drawing.
  function zoomOut() {
    if (leaving) return
    if (!fromDrawing || !stage || !rail || !window.re27Study?.returnToPart) return exit()
    stop()
    clearTouch()
    leaving=true
    modal.classList.add('exiting')
    modal.classList.remove('from-drawing')
    sheet.addEventListener('close',()=>{
      if (!modal.open) return
      window.re27Study.returnToPart(3)
      source=button
      const start=performance.now()
      const reveal=now=>{
        if (!modal.open) return
        if (!onAxis() && now-start<1100) {
          motion=requestAnimationFrame(reveal)
          return
        }
        fromDrawing=false
        measure()
        returnCamera()
      }
      motion=requestAnimationFrame(reveal)
    },{once:true})
    sheet.close()
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();exit()})
  close.onclick=exit
  modal.onclose=()=>{
    ++run
    clearTouch()
    clearTimeout(waitText)
    stop()
    ready=false
    pause(true)
    releaseWheel()
    resetKeys()
    modal.querySelector('.foam-fade')?.remove()
    usePageCamera(false)
    canvas.width=canvas.height=1
    notify(!!document.querySelector('dialog[open]'))
    if (!fromDrawing && stage && rail) {place();follow()}
    source.classList.remove('over')
    source.focus({preventScroll:true})
  }
  function resizeView() {
    if (!modal.open) return
    measure()
    // The artwork can resize independently of the key animation.
    if (ready || !fromDrawing) paint(frame)
  }
  window.addEventListener('scroll',()=>{if (modal.open) pinView()},{passive:true})
  window.addEventListener('resize',resizeView)
  window.visualViewport?.addEventListener('resize',resizeView)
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
  // A trackpad reports its pinch as pixel wheel events in Chromium and
  // as a cumulative scale in Safari. Touchscreens use the pointer pair below.
  let trackpadWidth
  modal.addEventListener('gesturestart',e=>{
    if (!ready || leaving || drag || matchMedia('(pointer:coarse)').matches) return
    e.preventDefault()
    stop()
    trackpadWidth=field(frame)
  },{passive:false})
  modal.addEventListener('gesturechange',e=>{
    if (!trackpadWidth || drag || leaving || !(e.scale>0)) return
    e.preventDefault()
    paint(frameAtField(trackpadWidth/e.scale))
  },{passive:false})
  modal.addEventListener('gestureend',()=>{
    if (trackpadWidth && !drag && frame===0) zoomOut()
    trackpadWidth=null
  })
  modal.addEventListener('wheel',e=>{
    if (e.metaKey || (e.ctrlKey && e.deltaMode!==0)) return
    if (e.cancelable) e.preventDefault()
    if (e.ctrlKey) {
      if (!ready || leaving || drag || trackpadWidth) return
      stop()
      paint(frameAtField(field(frame)*Math.exp(e.deltaY/100)))
      if (frame===0) zoomOut()
      return
    }
    const dy=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if (!dy) return
    lastWheel=performance.now()
    lastDelta=e.deltaMode?0:e.deltaY
    if (!ready || leaving || drag) return
    const pixels=dy*(e.deltaMode===1?16:e.deltaMode===2?screenHeight:1)
    drive(pixels*58/clamp(screenHeight*.92,510,970))
  },{passive:false})
  const touches=new Map()
  let pinch
  function clearTouch() {
    touches.clear()
    trackpadWidth=null
    pinch=drag=null
  }
  function span() {
    const [a,b]=touches.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  canvas.onpointerdown=e=>{
    if (e.button!==0 || !ready || leaving || touches.size>=2 ||
        (!e.isPrimary && !touches.size) || (touches.size && e.pointerType!=='touch')) return
    const point={id:e.pointerId,x:e.clientX,y:e.clientY}
    touches.set(point.id,point)
    canvas.setPointerCapture(point.id)
    if (touches.size===2) {
      stop()
      pinch={span:span(),width:field(frame)}
      drag.moved=true
    } else drag={...point,moved:false}
  }
  canvas.onpointermove=e=>{
    const point=touches.get(e.pointerId)
    if (!point) return
    point.x=e.clientX;point.y=e.clientY
    if (pinch) {
      const distance=span()
      paint(frameAtField(pinch.width*pinch.span/distance))
      if (frame===0 || frame===58) pinch={span:distance,width:field(frame)}
      return
    }
    if (e.pointerId!==drag?.id) return
    const x=drag.x-e.clientX, y=drag.y-e.clientY
    if (drag.start===undefined) {
      if (Math.max(Math.abs(x),Math.abs(y))<5) return
      stop()
      drag.start=Math.max(frame,0)
      drag.horizontal=Math.abs(x)>Math.abs(y)
      drag.moved=true
    }
    paint(clamp(drag.start+58*(drag.horizontal?x/W:y/screenHeight)*1.55,0,58))
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if (!touches.delete(e.pointerId)) return
    if (pinch) {
      pinch=null
      // Rebase the remaining finger, without turning its release into a tap.
      drag={...touches.values().next().value,moved:true}
      return
    }
    const moved=drag.moved
    drag=null
    if (moved) {
      if (frame===0 && e.type==='pointerup') zoomOut()
    } else if (e.type==='pointerup') {
      stop()
      if (frame>=57.75) zoomOut()
      else move(58)
    }
  }

  function pressFeedback(el) {
    el.addEventListener('pointerdown',e=>{
      if (e.pointerType==='touch' && e.isPrimary) el.classList.add('pressed')
    })
    for (const type of ['pointerup','pointercancel','lostpointercapture','pointerleave','blur'])
      el.addEventListener(type,()=>el.classList.remove('pressed'))
  }
  pressFeedback(close)
  function trigger(parent,id) {
    const button=find('#foam-trigger').content.firstElementChild.cloneNode(true)
    button.id=id
    pressFeedback(button)
    // Restoring focus or removing a dialog can synthesize :hover. Only
    // real mouse movement over the exposed lens should light the glass.
    button.addEventListener('pointermove',e=>{
      if (e.pointerType==='mouse' && !e.buttons && !modal.open && !align)
        button.classList.add('over')
    })
    for (const event of ['pointerleave','pointerdown','pointercancel','blur'])
      button.addEventListener(event,()=>button.classList.remove('over'))
    button.onclick=()=>open(button)
    parent.append(button)
    return button
  }
  // Preserve a keyboard-only focus cue without a halo on pointer return.
  const cues=[close]
  const keyboard=on=>cues.forEach(el=>el.classList.toggle('by-key',on))
  document.addEventListener('keydown',e=>{if(e.key==='Tab')keyboard(true)},true)
  document.addEventListener('pointerdown',()=>keyboard(false),true)
  const drawingButton=trigger(sheet,'draw-foam')
  cues.push(drawingButton)
  const drawingStage=sheet.querySelector('.drawing-stage')
  function placeDrawing() {
    if (!sheet.open) return
    const box=drawingStage.getBoundingClientRect()
    drawingButton.style.left=box.left+box.width/2+'px'
    drawingButton.style.top=box.top+box.height/2+'px'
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
  // A swipe starting on the lens should scroll the same native rail.
  // Keep the overlay out of the snap positions and expose its real button.
  const anchor=document.createElement('span')
  anchor.className='foam-anchor'
  rail.prepend(anchor)
  rail.removeAttribute('aria-hidden')
  const button=trigger(anchor,'open-foam')
  cues.push(button)
  let stageY=0,stageH=0,centreY=.5,selected=false,primeTimer
  function place() {
    const box=stage.getBoundingClientRect(), origin=anchor.getBoundingClientRect()
    stageY=box.top-origin.top
    stageH=box.height
    button.style.left=box.left+box.width/2-origin.left+'px'
  }
  function follow() {
    if (!selected) return
    const pose=Number(stage.dataset.frame)
    if (!Number.isFinite(pose)) return
    // Fit to the centre of D on the 360–504 assembly exposures. Keep the
    // fractional motion of the canvas independent of the icon's entrance.
    const t=clamp((pose-432)/72,-1,1)
    const offset=-t*(.37836+t*(.04796+.00927*t))
    centreY=.49825+offset
    // Enter near centre in either direction. A wider exit band prevents
    // small reversals from restarting the entrance or hiding the lens.
    const shown=button.classList.contains('ready')
    const visible=Math.abs(offset)<(shown ? .235 : .065)
    // The drawing can select D before the first camera exposure has
    // removed the hero's offset. Measure once on arrival, never per tick.
    if (visible && !shown) place()
    button.style.translate='0 '+(stageY+stageH*centreY)+'px'
    button.classList.toggle('ready',visible)
    if (!visible) button.classList.remove('over')
  }
  function sync() {
    const active=tour.classList.contains('in-scene') && !tour.classList.contains('wide-view')
      && caption.getAttribute('aria-hidden')==='false'
    if (active===selected) return
    selected=active
    clearTimeout(primeTimer)
    if (active) {
      follow()
      primeTimer=setTimeout(prime,160)
    } else button.classList.remove('ready','over')
  }
  new MutationObserver(follow).observe(stage,{attributeFilter:['data-frame']})
  const watch=new MutationObserver(sync)
  watch.observe(tour,{attributeFilter:['class']})
  watch.observe(caption,{attributeFilter:['aria-hidden']})
  const resize=new ResizeObserver(()=>{if (selected) {place();follow()}})
  resize.observe(stage)
  resize.observe(document.documentElement)
  resize.observe(rail)
  window.addEventListener('pageshow',sync)
  sync()
  // A tap on the actual model uses the same entry. Never intercept vertical
  // pans or put a hit target over the scrolling rail.
  let tap
  rail.addEventListener('pointerdown',e=>{
    tap=!button.contains(e.target) && e.isPrimary && e.button===0 && selected ? [e.clientX,e.clientY] : null
  },{passive:true})
  rail.addEventListener('pointercancel',()=>tap=null)
  rail.addEventListener('click',e=>{
    if (!tap || Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>7 || !selected) return
    tap=null
    const r=stage.getBoundingClientRect()
    const x=(e.clientX-r.left-r.width/2)/r.height
    const y=(e.clientY-r.top)/r.height-centreY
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
