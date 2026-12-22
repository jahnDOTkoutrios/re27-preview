(() => {
  const root=document.querySelector('#exploded')
  if(!root)return
  const model=root.querySelector('.render'), bitmap=root.querySelector('.object')
  const drawing=root.querySelector('.drawing'), button=root.querySelector('[data-diagram]')
  const pin=root.querySelector('.pin'), slider=root.querySelector('input')
  const details=[...root.querySelectorAll('details')], note=root.querySelector('.model-note')
  const end=Number(slider.max), base=bitmap.getAttribute('src').slice(0,-8)
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const memory=new Map()
  let value=0, moving=0, drag=null, warm=false, failed=false
  const clamp=n=>Math.round(Math.max(0,Math.min(end,n)))
  function load(i){
    if(memory.has(i))return memory.get(i)
    const image=new Image()
    memory.set(i,image)
    image.onload=()=>{if(i===value&&!bitmap.hidden)bitmap.src=image.src}
    image.onerror=()=>{if(i===end||i===0)fallback()}
    image.src=base+String(i).padStart(3,'0')+'.webp'
    return image
  }
  function preload(){
    if(warm||failed)return
    warm=true
    for(const i of [end,0,16])load(i)
    if(navigator.connection?.saveData)return
    for(let n=1;n<end;n++)load(n)
  }
  function mark(){
    const i=details.findIndex(d=>d.open)
    pin.hidden=i<0||(!bitmap.hidden&&value<end)
    if(pin.hidden)return
    pin.style.top=(bitmap.hidden?[10,31,44,60,78,91]:[11.9,27.6,35.8,49.8,69.5,88])[i]+'%'
    pin.textContent=String.fromCharCode(65+i)
  }
  function render(n){
    value=clamp(n)
    slider.value=value
    slider.setAttribute('aria-valuetext',value===0?'Assembled':value===end?'Separated':Math.round(value/end*100)+'% separated')
    const next=load(value)
    if(next.complete&&next.naturalWidth)bitmap.src=next.src
    mark()
  }
  function finish(){cancelAnimationFrame(moving);moving=0}
  function go(to){
    finish()
    if(bitmap.hidden)return
    preload()
    const from=value, start=performance.now()
    if(reduce.matches||from===to||navigator.connection?.saveData){render(to);return}
    function step(now){
      const t=Math.min(1,(now-start)/680)
      render(from+(to-from)*t*t*(3-2*t))
      if(t<1)moving=requestAnimationFrame(step)
    }
    moving=requestAnimationFrame(step)
  }
  function mode(flat){
    finish()
    bitmap.hidden=flat
    drawing.hidden=!flat
    root.querySelector('.scrub').hidden=flat
    button.setAttribute('aria-pressed',String(flat))
    button.textContent=flat?'Rendered view':'Line drawing'
    note.textContent=flat?'Select a part to locate it in the drawing.':'Illustrative model · Drag sideways or select a part'
    model.style.cursor=flat?'default':'ew-resize'
    if(!flat)render(details.some(d=>d.open)?end:value)
    mark()
  }
  function fallback(){failed=true;mode(true);button.hidden=true}
  button.onclick=()=>mode(!bitmap.hidden)
  bitmap.onerror=fallback
  if(bitmap.complete&&!bitmap.naturalWidth&&bitmap.loading!=='lazy')fallback()
  for(const el of details)el.addEventListener('toggle',()=>{
    if(el.open){
      for(const other of details) if(other!==el)other.open=false
      go(end)
    }
    mark()
  })
  for(const el of root.querySelectorAll('[data-frame]'))el.onclick=()=>go(+el.dataset.frame)
  slider.oninput=()=>{finish();render(+slider.value)}
  model.onpointerdown=event=>{
    if(bitmap.hidden||!event.isPrimary||event.button!==0)return
    finish();preload()
    drag={start:event.clientX,initial:value,id:event.pointerId}
    model.setPointerCapture(event.pointerId)
  }
  model.onpointermove=event=>{
    if(!drag||drag.id!==event.pointerId)return
    render(drag.initial+end*(event.clientX-drag.start)/(model.offsetWidth*.44))
  }
  model.onpointerup=model.onpointercancel=model.onlostpointercapture=()=>{drag=null}
  const near=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){if(!reduce.matches)preload();near.disconnect()}
  },{rootMargin:'450px'})
  near.observe(root)
})()
