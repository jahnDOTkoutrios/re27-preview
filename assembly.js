(() => {
  const root=document.querySelector('#exploded')
  if(!root)return
  const model=root.querySelector('.render'), bitmap=root.querySelector('.object')
  const drawing=root.querySelector('.drawing'), button=root.querySelector('[data-diagram]')
  const pin=root.querySelector('.pin'), slider=root.querySelector('input')
  const details=[...root.querySelectorAll('details')], note=root.querySelector('.model-note')
  const scrub=root.querySelector('.scrub'), cycle=root.querySelector('.cycle')
  const bench=root.querySelector('.bench'), ruler=root.querySelector('.travel i')
  const tour=root.dataset?.tour
  const ends=[...root.querySelectorAll('[data-frame]')]
  const [file,release]=bitmap.getAttribute('src').split('?')
  const end=Number(slider.max), base=file.slice(0,-8), suffix=release?'?'+release:''
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const memory=new Map()
  const relight=!!root.dataset?.return
  const closing=i=>relight&&!!slider.dataset.returning&&i<5
  const source=i=>closing(i)&&seated.has(i)?seated.get(i):load(i)
  const seated=new Map()
  let preparing=false
  function prepareReturn(){
    if(!relight||preparing||navigator.connection?.saveData)return
    preparing=true
    for(let i=0;i<5;i++){
      const image=new Image()
      image.decoding='async'
      image.onload=()=>{
        seated.set(i,image)
        if(value===i&&closing(i)&&!bitmap.hidden)bitmap.src=image.src
      }
      image.src=base+'seat-'+String(i).padStart(3,'0')+'.webp'+suffix
    }
    const on=new Image()
    on.alt=''
    on.draggable=false
    on.className='illuminated'
    on.decoding='async'
    on.onload=()=>{
      model.append(on)
      model.classList.add('wired')
    }
    on.src=base+'illuminated.webp'+suffix
  }
  let value=0, moving=0, drag=null, warm=false, failed=false
  let playing=false, controlled=false, reviewing=false, direction=1, pending=0
  const clamp=n=>Math.round(Math.max(0,Math.min(end,n)))
  function load(i){
    if(memory.has(i))return memory.get(i)
    const image=new Image()
    memory.set(i,image)
    image.onload=()=>{if(i===value&&source(i)===image&&!bitmap.hidden)bitmap.src=image.src}
    image.onerror=()=>{if(memory.get(i)===image&&(i===end||i===0))fallback()}
    image.src=base+String(i).padStart(3,'0')+'.webp'+suffix
    return image
  }
  // Only the final pose is magnified. The narrow strip shares its vertical
  // projection with 032 and object-fit:contain centres it in the same square.
  let requested=0
  function detail(inspect=false){
    if(!tour||failed||navigator.connection?.saveData)return
    const height=model.parentElement?.clientHeight||innerHeight
    // Budget for the largest inspection stop. A phone also needs space
    // for the caption when the overview gives way to a close-up.
    const mobile=window.innerWidth<=860
    const available=height-(mobile&&!root.classList.contains('inspecting')?108:0)
    const pixels=available*(window.devicePixelRatio||1)*3.2
    // The wide pose uses the small strip. Only a manual zoom on VI needs more.
    const closeup=!root.dataset?.overview||inspect
    const size=closeup&&pixels>(mobile?5120:4096)&&!(navigator.deviceMemory<=4)?8192:4096
    if(size<=requested)return
    requested=size
    const hi=new Image()
    hi.decoding='async'
    hi.onload=async()=>{
      try{await hi.decode()}catch{return}
      if(requested!==size||failed)return
      memory.set(end,hi)
      if(value===end&&!bitmap.hidden)bitmap.src=hi.src
    }
    // A slow or missing detail file leaves the original frame available.
    hi.src=base+'detail-'+size+'.webp'+suffix
  }
  if(root.dataset?.overview)model.addEventListener('assemblyinspect',()=>detail(true))
  function preload(){
    if(warm||failed)return
    warm=true
    for(const i of [end,0,16])load(i)
    if(navigator.connection?.saveData)return
    detail()
    for(let n=1;n<end;n++)load(n)
  }
  function mark(){
    const i=details.findIndex(d=>d.open)
    const located=i>=0&&(bitmap.hidden||value===end)
    if(cycle||bench){
      if(located)pin.hidden=false
      pin.classList.toggle('is-located',located)
      pin.setAttribute('aria-hidden',String(!located))
    }else pin.hidden=!located
    if(!located)return
    pin.style.top=(bitmap.hidden?[10,31,44,60,78,91]:[13.003,33.173,41.364,55.2,73.775,89.67])[i]+'%'
    pin.textContent=String.fromCharCode(65+i)
  }
  function sync(){
    slider.value=value
    slider.setAttribute('aria-valuetext',value===0?'Assembled':value===end?'Separated':Math.round(value/end*100)+'% separated')
    for(const el of ends)el.classList.toggle('reached',+el.dataset.frame===value)
    if(ruler)ruler.style.setProperty('--progress',100*value/end+'%')
  }
  // Interpolate neighbouring, already loaded poses in both directions.
  // At rest always leave one sharp image.
  const blendable=relight&&!navigator.connection?.saveData&&CSS.supports('mix-blend-mode','plus-lighter')
  let between,shown=0,blendFrame=0
  function still(){
    if(blendFrame)cancelAnimationFrame(blendFrame)
    blendFrame=0
    shown=value
    if(between){
      between.hidden=true
      bitmap.style.opacity=''
    }
    const next=source(value)
    if(next.complete&&next.naturalWidth)bitmap.src=next.src
  }
  function glide(){
    if(blendFrame)return
    let last=performance.now()
    function step(now){
      // Follow the latest input with one clock, independent of display Hz.
      shown=value+(shown-value)*Math.exp(-Math.max(0,now-last)/23)
      last=now
      if(Math.abs(shown-value)<.02||reduce.matches||bitmap.hidden)return still()
      const low=Math.floor(shown),f=shown-low
      const a=source(low),b=source(low+1)
      if(!a.complete||!a.naturalWidth||!b.complete||!b.naturalWidth)return still()
      if(!between){
        between=new Image()
        between.className='between'
        between.alt=''
        between.draggable=false
        model.append(between)
      }
      if(bitmap.src!==a.src)bitmap.src=a.src
      if(between.src!==b.src)between.src=b.src
      between.hidden=false
      between.style.opacity=f
      bitmap.style.opacity=1-f
      blendFrame=requestAnimationFrame(step)
    }
    blendFrame=requestAnimationFrame(step)
  }
  function render(n){
    value=clamp(n)
    sync()
    if(value===end)detail()
    if(value===end||closing(value))prepareReturn()
    // Switch directly at the high-resolution detail and at the five
    // individually rendered seating poses, including on reversal.
    const regular=shown<end&&value<end&&value>0&&!closing(value)&&!closing(shown)
    if(blendable&&!reduce.matches&&!drag&&regular&&Math.abs(shown-value)<5)glide()
    else still()
    mark()
  }
  function setPlaying(state){
    playing=state
    if(!cycle)return
    cycle.setAttribute('aria-pressed',String(state))
    cycle.setAttribute('aria-label',state?'Pause assembly':'Play assembly')
  }
  function finish(){
    cancelAnimationFrame(moving)
    moving=0
    if(playing)setPlaying(false)
  }
  function control(){
    controlled=true
    finish()
  }
  function go(to,loop=false){
    if(bitmap.hidden)return
    preload()
    const from=value, start=performance.now()
    if(!loop&&(reduce.matches||from===to||navigator.connection?.saveData)){render(to);return}
    const duration=loop?1850:680
    // Starting at the inverse eased position avoids a jump after a mid-stroke pause.
    const offset=loop?Math.acos(1-2*(to===end?from:end-from)/end)/Math.PI:0
    function step(now){
      const progress=offset+Math.max(0,now-start)/duration
      const t=Math.min(1,progress)
      const eased=(1-Math.cos(Math.PI*t))*.5
      const frame=clamp(loop?(to===end?eased:1-eased)*end:from+(to-from)*eased)
      if(frame!==value)render(frame)
      if(t<1||(loop&&progress<1.22))moving=requestAnimationFrame(step)
      else if(loop&&playing){direction*=-1;go(to===end?0:end,true)}
      else moving=0
    }
    moving=requestAnimationFrame(step)
  }
  function mode(flat){
    control()
    if(blendFrame)still()
    bitmap.hidden=flat
    drawing.hidden=!flat
    if(scrub)scrub.hidden=flat
    if(button){
      button.setAttribute('aria-pressed',String(flat))
      button.textContent=flat?'Rendered view':'Line drawing'
    }
    note.textContent=flat?'Select a part to locate it in the drawing.':'Illustrative model · Drag sideways or select a part'
    model.style.cursor=flat?'default':'ew-resize'
    if(!flat)render(details.some(d=>d.open)?end:value)
    mark()
  }
  function fallback(){failed=true;mode(true);if(button)button.hidden=true}
  if(button)button.onclick=()=>mode(!bitmap.hidden)
  bitmap.onerror=()=>{
    // If the large strip fails on the visible image, stay interactive on
    // the standard frame. Only a failed base asset needs the SVG fallback.
    if(bitmap.src.includes('/detail-')){
      memory.delete(end)
      bitmap.src=load(end).src
      return
    }
    fallback()
  }
  if(bitmap.complete&&!bitmap.naturalWidth&&bitmap.loading!=='lazy')fallback()
  for(const el of details)el.addEventListener('toggle',()=>{
    // A named details group emits both close and open on a part swap.
    if(el.open){
      control()
      for(const other of details)if(other!==el)other.open=false
      go(end)
    }else if(!details.some(d=>d.open))control()
    mark()
  })
  for(const el of ends)el.onclick=()=>{control();go(+el.dataset.frame)}
  slider.onpointerdown=control
  slider.oninput=()=>{control();render(+slider.value)}
  model.onpointerdown=event=>{
    if(bitmap.hidden||!event.isPrimary||event.button!==0)return
    control();preload()
    drag={start:event.clientX,y:event.clientY,initial:value,id:event.pointerId,
      active:!tour,threshold:event.pointerType==='touch'?9:4}
    model.setPointerCapture(event.pointerId)
  }
  model.onpointermove=event=>{
    if(!drag||drag.id!==event.pointerId)return
    const dx=event.clientX-drag.start
    if(!drag.active){
      const dy=Math.abs(event.clientY-drag.y)
      if(dy>=drag.threshold&&dy>Math.abs(dx)){drag=null;return}
      if(Math.abs(dx)<drag.threshold||Math.abs(dx)<dy*1.25)return
      drag.active=true
      model.dispatchEvent(new Event('assemblydrag'))
    }
    render(drag.initial+end*dx/((tour?model.parentElement.clientWidth:model.offsetWidth)*.44))
  }
  model.onpointerup=model.onpointercancel=model.onlostpointercapture=()=>{drag=null}

  sync()
  if(cycle||bench){
    if(cycle)cycle.onclick=()=>{
      const wasPlaying=playing
      control()
      if(wasPlaying||bitmap.hidden||document.hidden||reviewing)return
      if(value===0)direction=1
      if(value===end)direction=-1
      setPlaying(true)
      go(direction>0?end:0,true)
    }
    const visible=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.target===scrub&&entry.isIntersecting){
          scrub.classList.add('arrived')
          visible.unobserve(scrub)
        }
        if(entry.target===model&&!entry.isIntersecting)finish()
      }
    })
    visible.observe(model)
    if(scrub)visible.observe(scrub)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();else schedule()})
    document.addEventListener('reviewchange',event=>{
      reviewing=event.detail.open
      if(reviewing)finish()
      else schedule()
    })
    addEventListener('pagehide',finish)
    reduce.addEventListener?.('change',()=>{finish();schedule()})
  }

  // Only a pinned desktop sequence follows native page movement.
  // Manual input takes ownership until the visitor leaves this page.
  function follow(){
    pending=0
    if(controlled||reviewing||document.hidden||reduce.matches||navigator.connection?.saveData)return
    const rect=root.getBoundingClientRect()
    if(rect.bottom<0||rect.top>innerHeight||getComputedStyle(bench).position!=='sticky')return
    const travel=rect.height-bench.getBoundingClientRect().height
    if(travel<=0)return
    const next=clamp(-rect.top/travel*end)
    if(next!==value)render(next)
  }
  function schedule(){
    if(bench&&!tour&&!controlled&&!pending)pending=requestAnimationFrame(follow)
  }
  if(bench&&!tour){
    addEventListener('scroll',schedule,{passive:true})
    addEventListener('resize',schedule)
    addEventListener('pageshow',schedule)
    schedule()
  }
  const near=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){if(!reduce.matches)preload();near.disconnect()}
  },{rootMargin:relight?'100% 0px':'450px'})
  near.observe(root)
})()
