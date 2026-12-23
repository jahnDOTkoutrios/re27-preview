(() => {
 const root=document.querySelector('#exploded')
 if(!root||root.querySelector('.wire-view'))return
 const q=s=>root.querySelector(s), model=q('.render'), object=q('.object')
 const button=q('[data-diagram]'), range=q('input[type=range]'), pin=q('.pin')
 if(!q('.drawing')||!model||!object||!button||!range||object.hidden||button.hidden)return
 // Resolve from the script, including on nested routes of the GitHub Pages build.
 const base=document.currentScript.src
 const wireFrame=i=>new URL('wire/'+String(i).padStart(3,'0')+'.svg',base).href
 const group=document.createElement('div'), solid=document.createElement('button')
 const original=button.onclick,title=button.textContent,note=q('.model-note'),normal=note.textContent
 group.className='wire-view'
 group.setAttribute('role','group')
 group.setAttribute('aria-label','Assembly view')
 button.before(group)
 group.append(solid,button)
 solid.type='button'
 solid.textContent='Render'
 button.textContent='Wireframe'

 // Frame 029 includes the fasteners between the lens and LED board.
 // Each letter targets the center of that module's visible bounds.
 const centers=[12.9939,33.17318,41.36449,55.19991,73.7748,89.67036]
 const renderCenters=[13.003,33.173,41.364,55.2,73.775,89.67]
 // In the tour the two views share a split screen. The supplied drawing
 // zooms out earlier than the render. Pair by projected lens diameter at
 // 1280 px, preserving the first and final poses, without warping either.
 const paired=root.dataset?.tour?[0,1,2,2,3,3,4,4,5,5,6,6,7,8,8,9,10,11,11,12,13,14,15,16,17,18,19,21,22,23,25,27,29]:null
 const frames=new Map(), loaded=new WeakSet(), last=29
 const reduce=matchMedia('(prefers-reduced-motion:reduce)')
 let active=false, current=null, requested=-1, broken=false, near=false
 function locate(){
  if(pin.hidden||object.hidden)return
  const i='ABCDEF'.indexOf(pin.textContent.trim())
  if(i>=0)pin.style.top=(current?centers:renderCenters)[i]+'%'
  pin.style.visibility=current&&current!==frames.get(requested)?'hidden':''
 }

 // Keep the previous image on screen while a new drawing loads. Swapping
 // the loaded element also avoids a second request on no-store servers.
 function show(image){
  if(!active||image!==frames.get(requested)||image===current)return
  current?.remove()
  current=image
  pin.before(image)
  object.style.visibility='hidden'
  object.setAttribute('aria-hidden','true')
  locate()
  if(navigator.connection?.saveData||reduce.matches)return
  for(const i of [requested+1,requested-1,requested+2,requested-2,last,0]){
   if(i>=0&&i<=last&&!frames.has(i))load(i)
  }
 }
 function load(i){
  const image=new Image()
  image.alt='Line drawing of the Re27 assembly from lens to E27 base.'
  image.className='wire-art'
  image.draggable=false
  image.fetchPriority=i===requested?'auto':'low'
  image.onload=()=>{loaded.add(image);show(image)}
  image.onerror=()=>{
   frames.delete(i)
   if(active&&i===requested)disable(true)
  }
  frames.set(i,image)
  image.src=wireFrame(i)
 }
 function paint(){
  if(!active||broken||!near)return
  // 33 rendered frames and 30 discrete hidden-line views share one scrubber.
  requested=paired?.[+range.value]??Math.round(last*range.value/Number(range.max))
  const image=frames.get(requested)
  if(!image)load(requested)
  else if(loaded.has(image))show(image)
  locate()
 }
 function choose(lines){
  active=lines
  group.classList.toggle('lines',active)
  solid.setAttribute('aria-pressed',String(!active))
  button.setAttribute('aria-pressed',String(active))
  if(!active){
   current?.remove()
   current=null
   object.style.visibility=''
   object.removeAttribute('aria-hidden')
   pin.style.visibility=''
  }
  if(!object.hidden)note.textContent=active?'Line drawing · Drag sideways or select a part':normal
  if(active)paint()
  else locate()
 }
 function disable(failedFrame){
  if(broken)return
  choose(false)
  broken=true
  observer.disconnect()
  proximity.disconnect()
  group.before(button)
  group.remove()
  frames.clear()
  button.onclick=original
  if(!object.hidden)button.textContent=title
  if(failedFrame&&!object.hidden)button.click()
 }
 const observer=new MutationObserver(records=>{
  if(object.hidden||button.hidden)disable(false)
  else if(records.some(r=>r.target===range))paint()
  else if(active)locate()
 })
 observer.observe(range,{attributes:true,attributeFilter:['aria-valuetext','value']})
 observer.observe(object,{attributes:true,attributeFilter:['hidden']})
 observer.observe(button,{attributes:true,attributeFilter:['hidden']})
 observer.observe(pin,{childList:true,characterData:true,subtree:true})
 const proximity=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  near=true
  proximity.disconnect()
  paint()
 },{rootMargin:'450px'})
 range.addEventListener('input',paint)
 solid.onclick=()=>choose(false)
 button.onclick=()=>{near=true;choose(true)}
 if(new URLSearchParams(location.search).get('view')==='wire'){
  proximity.observe(model)
  choose(true)
 }else choose(false)
})()
