(() => {
  const q=s=>document.querySelector(s)
  const all=s=>[...document.querySelectorAll(s)]
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const cover=q('.cover'),title=q('.cover h1'),dock=q('.dock')
  const menu=q('#menu')
  const split=menu.dataset?.rail!==undefined
  // A native dialog restores focus even after a tap. Only Tab navigation
  // should draw a keyboard ring on the returned control.
  document.addEventListener('pointerdown',()=>dock.classList.remove('tabbed'),true)
  document.addEventListener('keydown',e=>{if(e.key==='Tab')dock.classList.add('tabbed')},true)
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
  // In IV the entrances can play again. Reset beyond the viewport so
  // the animation's own translation cannot immediately trigger an exit.
  const replay=q('#finale')
  const reset=replay&&new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)continue
      target.classList.remove('entered')
      target.querySelector('.tracing')?.classList.remove('draw')
    }
  },{rootMargin:'40px 0px'})
  const arrive=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)continue
      e.target.classList.add('entered')
      if(!replay)arrive.unobserve(e.target)
    }
  },{rootMargin:replay?'0px':'0px 0px -7% 0px'})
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
    else{
      arrive.observe(el)
      reset?.observe(el)
    }
  }
  // The plates keep their static image fallback for printing, reduced motion
  // and standalone use. Only trace a shape when someone can actually see it.
  const artwork=q('#linework').content.querySelectorAll('svg')
  const trace=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const slot=entry.target
      if(!entry.isIntersecting)continue
      const drawing=slot.querySelector('.tracing')||artwork[+slot.dataset.inspect].cloneNode(true)
      if(!drawing.parentNode)slot.prepend(drawing)
      drawing.classList.add('draw')
      if(!replay)trace.unobserve(slot)
    }
  },{threshold:.14})
  if(!reduce.matches){
    for(const el of all('.line-art,.spec-figures button')){
      trace.observe(el)
      reset?.observe(el)
    }
  }
  // Unfold each row from the actual three resting centres. Measure the final
  // layout via offsets so a resize or an interrupted opening can reverse
  // without jumping. The menu inner is the offset parent of both rows.
  function unfold(opening){
    const panel=menu.querySelector('.menu-inner')
    const box=panel.getBoundingClientRect()
    const keys=[...dock.querySelectorAll(':scope > :not(.tour-index)')].map(el=>el.getBoundingClientRect())
    const items=[...panel.querySelectorAll('a,.dismiss')]
    const poses=items.map(el=>{
      const x=el.offsetLeft+el.offsetWidth/2, y=el.offsetTop+el.offsetHeight/2
      const key=keys[Math.min(2,Math.floor(x*3/box.width))]
      const dx=key.left+key.width/2-box.left-x
      const dy=key.top+key.height/2-box.top-y
      const distance=Math.abs(x/box.width-.5)*2
      const tier=Math.max(0,1-y/box.height)
      const delay=opening ? (distance*62+tier*76) : ((1-distance)*28+(1-tier)*26)
      const folded={opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.72)'}
      const style=getComputedStyle(el)
      return {el,delay,folded,from:{opacity:style.opacity,transform:style.transform}}
    })
    let last,latest=0
    const duration=opening?488:304
    for(const {el,delay,folded,from} of poses){
      for(const motion of el.getAnimations())if(motion.id==='rail')motion.cancel()
      const rest={opacity:1,transform:'none'}
      const frames=opening?[folded,{opacity:0,offset:.19},{opacity:1,offset:.88},rest]:[from,folded]
      const motion=el.animate(frames,{
        id:'rail',delay,duration,fill:opening?'backwards':'both',
        easing:opening?'cubic-bezier(.2,.83,.19,1)':'cubic-bezier(.45,0,.28,1)'
      })
      if(delay+duration>latest){last=motion;latest=delay+duration}
    }
    return last
  }
  function closeCurrent(){
    current.close()
    current.classList.remove('leaving')
    if(split&&current===menu){
      for(const motion of menu.getAnimations({subtree:true}))if(motion.id==='rail')motion.cancel()
    }
  }
  // Each secondary page has its own address. Switching sheets keeps a single
  // history entry so Back can return to the film at the exact same position.
  function show(el,trigger){
    if(!el||el===current)return
    if(closing){closing.cancel();closing=null;current.classList.remove('leaving')}
    if(!current){
      source=trigger||dock.querySelector('button')
      origin=panels.has(location.hash)?'':location.hash
    }
    if(current)closeCurrent()
    current=el
    const rect=trigger?.getBoundingClientRect()
    el.style.setProperty('--origin',rect&&rect.width?
      (rect.left+rect.width/2>innerWidth*.5?'70%':'30%')+' '+(rect.top>innerHeight*.5?'90%':'10%'):'50% 90%')
    if(el===menu&&!split)menu.style.setProperty('--mouth',dock.offsetWidth/2+'px')
    el.showModal()
    if(el.id==='order')fitEdition()
    el.scrollTop=0
    if(el===menu&&split&&!reduce.matches)unfold(true)
    // Start on the sheet. Tab moves to its first link without flashing a ring on Close.
    el.focus({preventScroll:true})
    notify(true)
  }
  function finish(restore=true){
    if(!current)return
    if(closing){closing.cancel();closing=null}
    closeCurrent()
    current=null
    if(restore&&source?.isConnected)source.focus({preventScroll:true})
    source=null
    notify(false)
    queue()
  }
  function hide(after){
    if(!current||closing)return
    const done=()=>{
      finish(!after)
      if(after){after();return}
      if(history.state?.re27Panel)history.back()
      else if(panels.has(location.hash))history.replaceState(null,'',location.pathname+location.search+origin)
    }
    if(reduce.matches){done();return}
    const isMenu=current===menu
    const sheet=!isMenu&&matchMedia('(max-width:680px)').matches
    const duration=isMenu?(split?360:314):sheet?312:248
    current.style.setProperty('--exit',duration+'ms')
    current.classList.add('leaving')
    if(isMenu&&split){
      closing=unfold(false)
      closing.onfinish=done
      return
    }
    // Start from the actual pose, even if the incoming motion is interrupted.
    const to=isMenu?'translateY(12px) scale(.94)':sheet?'translateY(100%)':'translateY(13px) scale(.972)'
    const frames=isMenu&&names.length?[
      {offset:.54,opacity:.97,transform:'translateY(1px) scale(.99)',clipPath:'inset(40% 7% 0 round 36px)'},
      {offset:1,opacity:0,transform:'none',clipPath:'inset(calc(100% - 52px) max(0px, 50% - var(--mouth)) 0 round 28px)'}
    ]:[{offset:1,opacity:sheet ? .3 : 0,transform:to}]
    closing=current.animate(frames,{duration,easing:'cubic-bezier(.42,0,.29,1)',fill:'forwards'})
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
    if(!dest)return
    hide(()=>{
      if(history.state?.re27Panel||panels.has(location.hash))history.replaceState(null,'',a.hash)
      else if(a.hash!==location.hash)history.pushState(null,'',a.hash)
      dest.tabIndex=-1
      dest.focus({preventScroll:true})
      dest.scrollIntoView({behavior:reduce.matches?'instant':'smooth'})
    })
  })
  function sync(){
    if(panels.has(location.hash))show(panels.get(location.hash))
    else if(current)finish(false)
  }
  addEventListener('popstate',sync)
  addEventListener('hashchange',sync)
  const pictures=all('.edition-pictures > *')
  const variants=all('.choice button')
  const rail=variants.length&&q('#versions')?variants[0].parentElement:null
  let edition=0
  function fitEdition(){
    if(!rail||!panels.get('#order').open)return
    // Ratios stay exact during the sheet's scale animation and preserve
    // the different widths of the three names, even at fractional pixels.
    const track=rail.getBoundingClientRect()
    const item=variants[edition].getBoundingClientRect()
    if(!track.width||!item.width)return
    rail.style.setProperty('--start',(item.left-track.left)/track.width*100+'%')
    rail.style.setProperty('--size',item.width/track.width*100+'%')
    rail.classList.add('tracked')
  }
  function showEdition(i){
    pictures.forEach((picture,n)=>{
      if(rail)picture.setAttribute('aria-hidden',String(n!==i))
      else picture.hidden=n!==i
    })
  }
  if(rail){
    pictures[0].parentElement.classList.add('stacked')
    showEdition(edition)
    for(const picture of pictures)picture.hidden=false
    if(typeof ResizeObserver!=='undefined'){
      const fit=new ResizeObserver(fitEdition)
      for(const button of variants)fit.observe(button)
    }else{
      addEventListener('resize',fitEdition)
      document.fonts?.ready.then(fitEdition)
    }
  }
  async function chooseEdition(i){
    if(!variants[i])return
    edition=i
    variants.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(i===n)))
    if(!rail||!panels.get('#order').open){showEdition(i);return}
    fitEdition()
    // Keep the current image in place while the next one decodes. A late
    // response from a skipped option must never replace a newer selection.
    const photo=pictures[i]
    photo.loading='eager'
    if(photo.decode){
      try{await photo.decode()}catch{if(!photo.naturalWidth)return}
    }
    if(edition===i)showEdition(i)
  }
  variants.forEach((b,i)=>{
    b.onclick=()=>chooseEdition(i)
    b.onkeydown=e=>{
      const dir={ArrowLeft:-1,ArrowRight:1}[e.key]
      if(!dir)return
      e.preventDefault()
      const next=variants[(i+dir+variants.length)%variants.length]
      next.focus({preventScroll:true});next.click()
    }
  })
  sync()
})()
