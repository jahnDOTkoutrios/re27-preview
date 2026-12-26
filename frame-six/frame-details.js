// Full Frame VI. Keep one glass lens next to Pre-Order. The current
// chapter opens its own sheet, with the same URL and focus restoration.
;(() => {
  // WebKit also exposes pinch as a gesture. Leave single-finger panning,
  // tap targets, and the assembly's own camera controls alone.
  const mobile=matchMedia('(pointer:coarse), (max-width:860px)')
  function preventPinch(event){
    if(mobile.matches&&event.cancelable)event.preventDefault()
  }
  for(const type of ['gesturestart','gesturechange']){
    document.addEventListener(type,preventPinch,{passive:false,capture:true})
  }
  const pair=document.querySelector('.dock .nav-pair')
  // Only film captions move their link into the dock. Campaign cards
  // already have a plus on each link and keep the section menu visible.
  const sources=[...document.querySelectorAll('.chapter .learn')]
  if(!pair||!sources.length)return
  const keys=[...pair.querySelectorAll('button')]
  const modules=document.body.classList.contains('frame-compact-chapters')
  const items=sources.map(link=>{
    const region=link.closest('.caption,.chapter-module,.film-track')
    const label=link.querySelector('span'),plus=link.querySelector('i')
    link.className='dock-detail'
    link.removeAttribute('data-glass')
    link.removeAttribute('data-grow')
    link.setAttribute('aria-controls',link.hash.slice(1))
    link.inert=true
    plus.setAttribute('aria-hidden','true')
    // The text rolls inside a stationary mask. The plus stays outside it.
    const track=document.createElement('span'),text=document.createElement('span')
    track.className='detail-name'
    text.textContent=label.textContent
    track.append(text)
    label.replaceChildren(track,plus)
    pair.append(link)
    return {region,link,label}
  })

  let active,frame
  function fit(){
    if(!active){pair.style.removeProperty('--detail-width');return}
    pair.style.setProperty('--detail-width',getComputedStyle(active.label).width)
  }
  function show(next){
    if(next===active)return
    const focused=pair.contains(document.activeElement)
    if(active)active.link.inert=true
    active=next
    for(const key of keys)key.inert=!!active
    if(active)active.link.inert=false
    // Resolve the size before enabling its rule. A style read with an
    // unset variable in between would interrupt the transition with auto.
    fit()
    pair.classList.toggle('reading',!!active)
    if(focused)(active?.link||keys[0]).focus({preventScroll:true})
  }

  function currentSection(){
    // Adjacent chapter films change at the centre without a flash of the
    // normal navigation between them. Plain captions have two distinct edges.
    if(modules){
      const focus=innerHeight/2
      return items.find(item=>{
        const {top,bottom}=item.region.getBoundingClientRect()
        return top<=focus&&bottom>focus
      })
    }
    return items.find(item=>{
      const {top,bottom,height}=item.region.getBoundingClientRect()
      const reading=item===active
      const enter=innerHeight*(reading ? .75 : .68)
      const leave=Math.min(innerHeight*(reading ? .13 : .20),height*(reading ? .24 : .32))
      return top<enter&&bottom>leave
    })
  }
  function update(){
    frame=0
    if(!document.querySelector('dialog[open]'))show(currentSection())
  }
  function queue(){
    if(!frame)frame=requestAnimationFrame(update)
  }
  addEventListener('scroll',queue,{passive:true})
  addEventListener('pageshow',queue)
  addEventListener('resize',()=>{fit();queue()})
  document.addEventListener('reviewchange',queue)
  document.fonts.ready.then(()=>{fit();queue()})
  queue()

  // Correct a direct caption visit once after layout settles. Never
  // override history restoration or input from a reader who's moved on.
  const hash=location.hash
  const target=items.find(item=>item.region.id&&'#'+item.region.id===hash)
  if(!target||performance.getEntriesByType('navigation')[0]?.type==='back_forward')return
  const pending=new AbortController()
  const options={passive:true,signal:pending.signal}
  for(const event of ['wheel','touchstart','pointerdown','keydown','pagehide','hashchange']){
    addEventListener(event,()=>pending.abort(),options)
  }
  addEventListener('load',()=>document.fonts.ready.then(()=>requestAnimationFrame(()=>{
    if(pending.signal.aborted)return
    pending.abort()
    if(location.hash===hash&&!document.querySelector('dialog[open]')){
      target.region.scrollIntoView({block:'start',behavior:'instant'})
    }
  })),options)
})()
