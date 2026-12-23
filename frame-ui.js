(() => {
  const q=s=>document.querySelector(s)
  const all=s=>[...document.querySelectorAll(s)]
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const cover=q('.cover'),title=q('.cover h1'),dock=q('.dock')
  const menu=q('#menu')
  const panels=new Map(all('.panel').map(el=>['#'+el.id,el]))
  const targets=all('#menu nav:first-child a').map(a=>[a,q(a.hash)])
  const names=all('.dock .section-name span')
  if(names.length)targets.push([q('#menu a.reserve'),q('#preorder')])
  // Keep the visual label and menu marker on the same scroll threshold.
  // Reuse the same button so a label change cannot lose focus or a touch.
  function label(index,previous){
    if(!names.length)return
    const current=names[index],old=names[previous]
    const track=current.parentElement
    // Measure the text itself. The dock scales during arrival and when
    // a sheet opens, so a transformed rectangle would clip the last glyph.
    track.style.setProperty('--name-width',current.offsetWidth+'px')
    if(index===previous)return
    for(const el of names){
      for(const motion of el.getAnimations())motion.cancel()
      el.classList.toggle('current',el===current)
    }
    if(!old||reduce.matches)return
    const dir=index>previous?1:-1
    const ease='cubic-bezier(.2,.78,.17,1)'
    old.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-dir*85)+'%'}],
      {duration:245,easing:ease})
    current.animate([{opacity:0,translate:'0 '+dir*85+'%'},{opacity:1,translate:'0 0'}],
      {duration:380,delay:45,fill:'backwards',easing:ease})
  }
  const notify=open=>document.dispatchEvent(new CustomEvent('reviewchange',{detail:{open}}))
  const views=q('.wire-view')
  if(views){
    const [solid,line]=views.querySelectorAll('button')
    solid.textContent='Solid'
    line.textContent='Outline'
    const scrub=q('#exploded .scrub')
    if(scrub)scrub.before(views)
    else q('#exploded .model').append(views)
  }
  let pending=false, current=null, last=-1, source=null, origin='', closing=null
  history.scrollRestoration='auto'
  function position(){
    pending=false
    const height=cover.offsetHeight
    const y=Math.min(1,Math.max(0,-cover.getBoundingClientRect().top/height))
    title.style.setProperty('--leave',reduce.matches?0:Math.min(1,y*2.65))
    const index=Math.max(0,targets.findLastIndex(([,el])=>el.getBoundingClientRect().top<=innerHeight*.4))
    if(index!==last){
      targets.forEach(([a],i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
      label(index,last)
      last=index
    }
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(position)}}
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',queue)
  position()
  if(names.length){
    const fit=()=>label(last,last)
    document.fonts?.ready.then(fit)
    addEventListener('resize',fit)
  }
  const arrive=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)continue
      e.target.classList.add('entered')
      arrive.unobserve(e.target)
    }
  },{rootMargin:'0px 0px -7% 0px'})
  // Animate at the film edge itself, once it clears the floating dock.
  // Re-arm only when fully off screen so small scroll reversals stay still.
  const grip=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)e.target.classList.remove('entered')
      else if(e.intersectionRatio>=.4)e.target.classList.add('entered')
    }
  },{threshold:[0,.4],rootMargin:'0px 0px -60px 0px'})
  for(const el of all('[data-enter],[data-grow],.splice,.figure-switch,.scrub,.wire-view,.part-list,.spec-figures,.register')){
    // This switch stays close to the viewport edge for the whole tour.
    // It must be usable as soon as the stage enters the screen.
    if(el===views&&el.closest('[data-tour]'))continue
    el.classList.add('waiting')
    if(names.length&&el.matches('.splice'))grip.observe(el)
    else arrive.observe(el)
  }
  // The plates keep their static image fallback for printing, reduced motion
  // and standalone use. Only trace a shape when someone can actually see it.
  const artwork=q('#linework').content.querySelectorAll('svg')
  const trace=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const slot=entry.target
      if(!entry.isIntersecting)continue
      const drawing=artwork[+slot.dataset.inspect].cloneNode(true)
      slot.prepend(drawing)
      drawing.classList.add('draw')
      trace.unobserve(slot)
    }
  },{threshold:.14})
  if(!reduce.matches){
    for(const el of all('.line-art,.spec-figures button'))trace.observe(el)
  }
  // Each secondary page has its own address. Switching sheets keeps a single
  // history entry so Back can return to the film at the exact same position.
  function show(el,trigger){
    if(!el||el===current)return
    if(closing){closing.cancel();closing=null}
    if(!current){
      source=trigger||dock.querySelector('button')
      origin=panels.has(location.hash)?'':location.hash
    }
    if(current)current.close()
    current=el
    const rect=trigger?.getBoundingClientRect()
    el.style.setProperty('--origin',rect&&rect.width?
      (rect.left+rect.width/2>innerWidth*.5?'70%':'30%')+' '+(rect.top>innerHeight*.5?'90%':'10%'):'50% 90%')
    el.showModal()
    el.scrollTop=0
    // Start on the sheet. Tab moves to its first link without flashing a ring on Close.
    el.focus({preventScroll:true})
    notify(true)
  }
  function finish(restore=true){
    if(!current)return
    if(closing){closing.cancel();closing=null}
    current.close()
    current=null
    if(restore&&source?.isConnected)source.focus({preventScroll:true})
    source=null
    notify(false)
    queue()
  }
  function hide(){
    if(!current||closing)return
    const done=()=>{
      finish()
      if(history.state?.re27Panel)history.back()
      else if(panels.has(location.hash))history.replaceState(null,'',location.pathname+location.search+origin)
    }
    if(reduce.matches){done();return}
    const isMenu=current===menu
    closing=current.animate([{opacity:1,transform:'none'},{opacity:0,transform:isMenu?'translateY(24px) scale(.86)':'translateY(18px) scale(.978)'}],
      {duration:190,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'})
    closing.onfinish=done
  }
  function address(hash,trigger){
    if(!history.state?.re27Panel&&!panels.has(location.hash)){
      show(panels.get(hash),trigger)
      history.pushState({re27Panel:true},'',hash)
    }else{
      show(panels.get(hash),trigger)
      history.replaceState(history.state,'',hash)
    }
  }
  for(const panel of [menu,...panels.values()]){
    panel.addEventListener('cancel',e=>{e.preventDefault();hide()})
    panel.addEventListener('click',e=>{if(e.target===panel||e.target.closest('[data-close]'))hide()})
    // Drag the sheet down by its bar to dismiss, without intercepting body scrolling.
    const bar=panel.querySelector('.panel-bar')
    if(!bar)continue
    let pull=null
    bar.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||e.target!==bar||panel.scrollTop>0)return
      bar.setPointerCapture(e.pointerId)
      pull=e.clientY
    }
    bar.onpointermove=e=>{if(pull!==null)panel.style.translate='0 '+Math.max(0,e.clientY-pull)*.6+'px'}
    bar.onpointerup=bar.onpointercancel=e=>{
      if(pull===null)return
      if(e.type==='pointerup'&&e.clientY-pull>82)hide()
      panel.animate([{translate:panel.style.translate},{translate:'0 0'}],{duration:reduce.matches?0:230,easing:'ease-out'})
      panel.style.translate=''
      pull=null
    }
  }
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    const key=e.target.closest('.menu-key')
    if(key){show(menu,key);return}
    const a=e.target.closest('a[href^="#"]')
    if(!a)return
    if(panels.has(a.hash)){
      e.preventDefault()
      if(a.hasAttribute('data-edition'))chooseEdition(Number(a.dataset.edition))
      address(a.hash,a)
      return
    }
    if(!current)return
    e.preventDefault()
    const dest=q(a.hash)
    finish(false)
    if(history.state?.re27Panel||panels.has(location.hash))history.replaceState(null,'',a.hash)
    else if(a.hash!==location.hash)history.pushState(null,'',a.hash)
    dest.tabIndex=-1
    dest.focus({preventScroll:true})
    dest.scrollIntoView({behavior:reduce.matches?'instant':'smooth'})
  })
  function sync(){
    if(panels.has(location.hash))show(panels.get(location.hash))
    else if(current)finish(false)
  }
  addEventListener('popstate',sync)
  addEventListener('hashchange',sync)
  const pictures=all('.edition-pictures > *')
  const variants=all('.choice button')
  function chooseEdition(i){
    variants.forEach((btn,n)=>{
      btn.setAttribute('aria-pressed',String(i===n))
      pictures[n].hidden=i!==n
    })
  }
  variants.forEach((b,i)=>{
    b.onclick=()=>chooseEdition(i)
    b.onkeydown=e=>{
      const dir={ArrowLeft:-1,ArrowRight:1}[e.key]
      if(!dir)return
      e.preventDefault()
      const next=variants[(i+dir+variants.length)%variants.length]
      next.focus();next.click()
    }
  })
  sync()
})()
