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
  const sources=[...document.querySelectorAll('.chapter .learn,#finale[data-directory] .chapter-card')]
  if(!pair||!sources.length)return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const keys=[...pair.querySelectorAll('button')]
  const directory=document.querySelector('#finale[data-directory] nav')
  const modules=document.body.classList.contains('frame-compact-chapters')
  const items=sources.map(source=>{
    const region=source.closest('.caption,.chapter-module,.chapter-card')
    // Relocate the actual caption link so it never competes with the dock.
    // Campaign keeps its three image links and shares the current title.
    const link=directory?document.createElement('a'):source
    const label=directory?document.createElement('span'):link.querySelector('span')
    const plus=directory?document.createElement('i'):link.querySelector('i')
    if(directory){
      link.href=source.hash
      link.setAttribute('aria-haspopup','dialog')
      label.textContent=source.querySelector('h3').textContent
      link.append(label)
    }
    link.className='dock-detail'
    link.removeAttribute('data-glass')
    link.removeAttribute('data-grow')
    link.setAttribute('aria-controls',source.hash.slice(1))
    link.inert=true
    plus.setAttribute('aria-hidden','true')
    label.append(plus)
    pair.append(link)
    return {region,link,label}
  })

  // The three cards share one plus. Reserve the longest label once so
  // the plus and Pre-Order stay anchored when the pointer changes cards.
  pair.classList.toggle('card-labels',!!directory)
  let active,chosen,motion,frame
  function fit(){
    if(!active){pair.style.width='';return}
    const width=directory?Math.max(...items.map(item=>item.label.offsetWidth)):active.label.offsetWidth
    pair.style.width=width+'px'
  }
  function show(next){
    if(next===active)return
    // A reversal starts at the painted width, even halfway through a morph.
    const swap=directory&&active&&next
    const from=swap?0:pair.offsetWidth
    if(!swap)motion?.cancel()
    const focused=pair.contains(document.activeElement)
    if(active){
      active.link.inert=true
      if(directory)active.region.removeAttribute('aria-current')
    }
    active=next
    for(const key of keys)key.inert=!!active
    if(active){
      active.link.inert=false
      if(directory)active.region.setAttribute('aria-current','true')
    }
    pair.classList.toggle('reading',!!active)
    if(!swap)fit()
    const to=swap?0:pair.offsetWidth
    if(!reduced.matches&&from!==to){
      motion=pair.animate([{width:from+'px'},{width:to+'px'}],{
        duration:460,easing:'cubic-bezier(.21,.81,.18,1)'
      })
    }
    if(focused)(active?.link||keys[0]).focus({preventScroll:true})
  }

  // A shared row starts with Light. In the stacked layout use the card
  // nearest the centre, unless the reader selects a different visible one.
  function currentCard(){
    if(directory.getBoundingClientRect().top>innerHeight-90){
      chosen=undefined
      return
    }
    let nearest,distance=Infinity
    for(const item of items){
      const {top,bottom}=item.region.getBoundingClientRect()
      if(top>innerHeight-75||bottom<0)continue
      if(item===chosen)return item
      const d=Math.abs((top+bottom-innerHeight)/2)
      if(d<distance){nearest=item;distance=d}
    }
    chosen=undefined
    return nearest
  }
  if(directory){
    for(const item of items){
      const choose=()=>{chosen=item;queue()}
      item.region.addEventListener('focus',choose)
      // Starting a swipe on a mobile card is not a selection.
      item.region.addEventListener('click',choose)
      item.region.addEventListener('pointermove',e=>{
        if(e.pointerType==='mouse'&&chosen!==item)choose()
      })
    }
    // Continuing past the directory can open Light without a card click.
    document.addEventListener('reviewchange',()=>{
      const panel=document.querySelector('.campaign-sheet[open]')
      if(panel)chosen=items.find(item=>item.region.hash==='#'+panel.id)
    })
  }

  function currentSection(){
    if(directory)return currentCard()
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

  // A full-height CSS snap area can pull short scrolls back towards the dock.
  // Finish only a near landing in the direction of a completed gesture.
  // Browsers without scrollend keep uninterrupted native scrolling.
  if(modules){
    let previous=scrollY,manual=false,dir=0
    function reset(){manual=false;dir=0}
    function begin(e){
      if(e.ctrlKey||e.touches?.length>1)return reset()
      manual=true
    }
    addEventListener('wheel',begin,{passive:true})
    addEventListener('touchmove',begin,{passive:true})
    for(const type of ['pointerdown','keydown','pagehide','popstate','hashchange']){
      addEventListener(type,reset,{passive:true})
    }
    document.addEventListener('reviewchange',reset)
    addEventListener('scroll',()=>{
      if(manual&&previous!==scrollY)dir=Math.sign(scrollY-previous)
      previous=scrollY
    },{passive:true})
    document.addEventListener('scrollend',()=>{
      const direction=dir
      reset()
      if(!direction||reduced.matches||innerHeight<480||document.body.classList.contains('section-trip')||
         document.querySelector('dialog[open]'))return
      const limit=Math.min(64,innerHeight*.08)
      for(const {region} of items){
        const {top}=region.getBoundingClientRect()
        if(top*direction>1&&top*direction<=limit){
          scrollBy({top,behavior:'smooth'})
          break
        }
      }
    })
  }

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
