// Material study 02. D on the tour and D on the drawing sheet share one camera.
(() => {
  const find = s => document.querySelector(s)
  const tour = find('#exploded'), stage = tour.querySelector('.optic-pass')
  const sheet = find('#inspection'), modal = find('#foam')
  const canvas = modal.querySelector('canvas'), ctx = canvas.getContext('2d',{alpha:false})
  if (!ctx || !modal.showModal) return
  const caption = find('#description-3'), rail = tour.querySelector('.part-rail')
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const compact = matchMedia('(max-width:860px),(max-aspect-ratio:1/1)')
  const save = navigator.connection?.saveData
  const keys = Array.from(modal.querySelectorAll('.foam-tabs button'))
  const thumb = modal.querySelector('.foam-tabs span')
  const bar = modal.querySelector('.foam-scale i')
  const note = find('#foam-note'), status = modal.querySelector('.foam-loading')
  const close = modal.querySelector('.foam-close')
  const labels = [
    'The heatsink carries heat away from the LEDs.',
    'Air passes through the open cells of the recycled aluminium.',
    'Fine lines trace the path of the cutting tool across the metal.'
  ]
  const clamp = (x,a=0,b=1) => Math.min(b,Math.max(a,x))
  const mix = (a,b,t) => a+(b-a)*t
  const ease = x => {const t=clamp(x);return t*t*(3-2*t)}
  const tall = () => innerWidth/innerHeight < .94
  let portrait, source, fromDrawing, run=0, frame=0, level=0, motion, drag
  let align=0,ready=false, leaving=false, lastWheel=0, wheelSum=0, waitText
  let W,H,startHeight,startY
  // Gate heights sampled from the physical camera track in millimetres.
  const fields = [
    [90,89.8,89,86.94,82.49,75.08,65.14,54.22,44.48,36.41,29.23,23.15,18.19,14.26,11.216,8.9,7.15,5.83,4.83,4.08,3.52,3.12,2.83,2.62,2.46,2.33,2.23,2.16,2.12,2.11],
    [139,138.38,136.4,132,123.9,111.4,95.61,78.98,64.71,53.16,42.9,34.18,27.02,21.29,16.801,13.35,10.74,8.77,7.3,6.19,5.36,4.75,4.32,4,3.76,3.56,3.42,3.32,3.27,3.25]
  ]
  const cache = new Map()
  const url = (key,vertical=portrait) => './heatsink/'+(vertical?'tall':'wide')+key+'.webp'
  const get = key => cache.get(url(key))?.image
  function load(key,vertical=portrait) {
    const path=url(key,vertical)
    if (cache.has(path)) return cache.get(path).promise
    const item={}, image=new Image()
    image.decoding='async'
    item.promise=new Promise(resolve=>{
      image.onload=async()=>{
        try { await image.decode() } catch {}
        item.image=image
        resolve(image)
      }
      image.onerror=()=>{cache.delete(path);resolve(null)}
      image.src=path
    })
    cache.set(path,item)
    return item.promise
  }
  // One small sheet contains the entire movement. Higher resolution exposures
  // follow the playhead without ever pausing it or owning the clock.
  let pack=-1
  function detail(i) {
    const group=clamp(Math.floor((i-1)/6),0,9)
    if (pack===group || save || reduce.matches) return
    const dir=pack>group?-1:1
    pack=group
    for (const [key] of cache) {
      const m=key.match(/-m(\d)\.webp$/)
      if (m && Math.abs(Number(m[1])-group)>1) cache.delete(key)
    }
    const id=run
    for (const index of [group,group+dir]) {
      if (index<0 || index>9) continue
      load('-m'+index).then(im=>{
        if (im && run===id && modal.open && pack===index && frame>0) paint(frame)
      })
    }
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
  function paint(n) {
    frame=n
    const i=Math.round(n), end=portrait?9/16:16/9
    const drawing=fromDrawing && i<=14
    const origin=fromDrawing?-24:0
    const H1=Math.max(H,W/end)
    const move=fromDrawing ? ease((n+8)/31) : ease((n-origin)/(23-origin))
    const y=mix(startY,H/2,move)
    const h=mix(startHeight,H1,move)
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
    if (drawing) {
      const j=clamp(Math.round((i+24)/2),0,19)
      tile(get('-drawing'),j,portrait?5:4,portrait?4:5,h,y)
    } else if (i===0) {
      const im=stage.querySelector('canvas')
      if (im.width>0 && im.style.visibility==='visible') tile(im,0,1,1,h*1.75/(portrait?139/90:1),y-h*.25/(portrait?139/90:1))
      else if (get('')) tile(get(''),0,portrait?10:6,portrait?6:10,h,y)
    } else {
      const key='-m'+Math.floor((i-1)/6)
      const still=(i===28 || i===58) && get('-'+i)
      if (still) tile(still,0,1,1,h,y)
      else if (get(key)) tile(get(key),(i-1)%6,portrait?3:2,portrait?2:3,h,y)
      else tile(get(''),i-1,portrait?10:6,portrait?6:10,h,y)
    }
    if (i>0) detail(i)
    const dist=clamp(n/28,0,1)+clamp((n-28)/30)
    thumb.style.transform='translateX('+dist*100+'%)'
    const active=Math.round(dist)
    if (active!==level) {
      level=active
      keys.forEach((key,k)=>key.setAttribute('aria-pressed',String(k===level)))
      note.textContent=labels[level]
      if (!reduce.matches) note.animate([{opacity:0},{opacity:1}],{duration:240})
    }
    modal.toggleAttribute('data-end',active===2)
    const gates=fields[+portrait]
    const v=clamp(n/2,0,29), j=Math.floor(v)
    const gate=mix(gates[j],gates[Math.min(29,j+1)],v-j)
    const pixels=h/(drawing ? mix(portrait?135:90.45,gate,ease((n+24)/38)) : gate)
    const mm=[20,10,5,2,1,.5,.2,.1,.05].find(m=>m*pixels<Math.min(106,W*.203)) || .05
    bar.style.width=mm*pixels+'px'
    bar.previousElementSibling.textContent=mm+' mm'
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
  function choose(k) {
    if (!ready || leaving) return
    move([0,28,58][clamp(k,0,2)])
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
    pack=level=-1
    drag=null
    lastWheel=wheelSum=0
    frame=fromDrawing?-24:0
    status.textContent=''
    modal.classList.remove('exiting')
    modal.classList.toggle('waiting',fromDrawing)
    modal.showModal()
    notify(true)
    measure()
    const initial=[load('')]
    if (fromDrawing) initial.push(load('-drawing'))
    else if (!reduce.matches && !save) detail(1)
    for(const n of [58,28]) load('-'+n).then(image=>{
      if (image && id===run && ready && Math.round(frame)===n) paint(frame)
    })
    if (!fromDrawing) paint(0)
    waitText=setTimeout(()=>status.textContent='Loading detail…',400)
    const images=await Promise.all(initial)
    if (id!==run || !modal.open) return
    clearTimeout(waitText)
    if (images.includes(null)) {
      modal.classList.remove('waiting')
      status.textContent='Couldn’t load detail. Close and try again.'
      return
    }
    status.textContent=''
    ready=true
    modal.classList.remove('waiting')
    paint(frame)
    choose(2)
  }
  function exit() {
    if (leaving) return
    leaving=true
    drag=null
    modal.classList.add('exiting')
    if (!ready) modal.close()
    else move(fromDrawing?-24:0,()=>modal.close())
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();exit()})
  close.onclick=exit
  modal.onclose=()=>{
    ++run
    clearTimeout(waitText)
    cancelAnimationFrame(motion)
    ready=false
    canvas.width=canvas.height=1
    cache.clear()
    notify(!!document.querySelector('dialog[open]'))
    source.focus({preventScroll:true})
  }
  window.addEventListener('resize',()=>{
    if (!modal.open) return
    measure()
    if (ready) paint(frame)
  })
  keys.forEach((key,i)=>key.onclick=()=>choose(i))
  modal.onkeydown=e=>{
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const goto={ArrowUp:level+1,ArrowRight:level+1,ArrowDown:level-1,ArrowLeft:level-1,Home:0,End:2}
    if (goto[e.key]!==undefined) {
      e.preventDefault()
      choose(goto[e.key])
    }
  }
  modal.addEventListener('wheel',e=>{
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    if (!ready || leaving) return
    const now=performance.now()
    if (now-lastWheel>165) wheelSum=0
    lastWheel=now
    const dx=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if (Math.sign(dx)!==Math.sign(wheelSum)) wheelSum=0
    if (Math.abs(wheelSum)>=32) return
    wheelSum+=dx*(e.deltaMode?32:1)
    if (Math.abs(wheelSum)>=32) choose(level+Math.sign(dx))
  },{passive:false})
  canvas.onpointerdown=e=>{
    if (e.button!==0 || !e.isPrimary || !ready || leaving) return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  }
  canvas.onpointermove=e=>{
    if (e.pointerId!==drag?.id) return
    const x=drag.x-e.clientX, y=drag.y-e.clientY
    if (!drag.moved && Math.max(Math.abs(x),Math.abs(y))<7) return
    if (!drag.moved) {
      drag.start=frame
      drag.horizontal=Math.abs(x)>Math.abs(y)
      drag.moved=true
      cancelAnimationFrame(motion)
    }
    paint(clamp(drag.start+58*(drag.horizontal?x/W:y/H)*1.4,fromDrawing?-24:0,58))
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if (e.pointerId!==drag?.id) return
    if (drag.moved || e.type!=='pointerup') choose(level)
    else choose(level===2?0:level+1)
    drag=null
  }

  function trigger(parent,id) {
    const button=find('#foam-trigger').content.firstElementChild.cloneNode(true)
    button.id=id
    button.onclick=()=>open(button)
    parent.append(button)
    return button
  }
  const drawingButton=trigger(sheet,'draw-foam')
  new MutationObserver(()=>{
    if (sheet.open && sheet.querySelector('[data-slide="3"][aria-pressed=true]') && !save) {
      load('-drawing',tall())
      load('',tall())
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
    const text=caption.querySelector('p').getBoundingClientRect()
    const small=compact.matches
    const x=small?box.left+box.width/2+box.height*.15:text.left
    const y=small?box.top+box.height*.57:text.bottom+20
    button.style.setProperty('--trigger-x',x+'px')
    button.style.setProperty('--trigger-y',y+'px')
  }
  let timer
  function sync() {
    clearTimeout(timer)
    const d=tour.classList.contains('in-scene') && caption.getAttribute('aria-hidden')==='false'
    const still=d && Math.abs(Number(stage.dataset.frame)-432)<69
    if (!still) button.classList.remove('ready')
    if (d && !save && !modal.open) load('',tall())
    if (still) timer=setTimeout(()=>{place();button.classList.add('ready')},130)
  }
  const watch=new MutationObserver(sync)
  watch.observe(stage,{attributeFilter:['data-frame']})
  watch.observe(tour,{attributeFilter:['class']})
  watch.observe(caption,{attributeFilter:['aria-hidden']})
  const resize=new ResizeObserver(place)
  resize.observe(stage)
  resize.observe(caption)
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
