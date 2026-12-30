// Full Frame IV. The drawing is always shown at its fitted size.
(() => {
  const dialog=document.querySelector('#inspection')
  const field=dialog.querySelector('.drawing-stage')
  const art=document.querySelector('#linework').content.querySelectorAll('svg')
  const tabs=[...dialog.querySelectorAll('[data-slide]')]
  const caption=dialog.querySelector('p')
  const title=dialog.querySelector('h2')
  // Keep the tallest label in layout, so wrapping cannot move the drawing
  // or the first baseline when switching between short and long captions.
  function stack(parent,key){
    const labels=tabs.map(tab=>{
      const span=document.createElement('span')
      const text=tab.dataset[key]
      const parts=parent.hasAttribute('data-circled')&&/^([A-Z])\.\s+(.+)$/.exec(text)
      if(parts){
        const letter=document.createElement('i')
        letter.textContent=parts[1]
        span.append(letter,' '+parts[2])
      }else span.textContent=text
      span.setAttribute('aria-hidden','true')
      return span
    })
    parent.replaceChildren(...labels)
    return labels
  }
  const titles=stack(title,'title'), captions=stack(caption,'copy')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const notify=open=>document.dispatchEvent(new CustomEvent('reviewchange',{detail:{open,dialog}}))
  const wrap=n=>(n+tabs.length)%tabs.length
  const ease='cubic-bezier(.19,.78,.17,1)'
  let part=0, paused=false, progress=null, drag=null, closing=false
  const automatic=()=>!reduce.matches&&!navigator.connection?.saveData

  // A single clock drives both the selected mark and slide advance. Tapping
  // that mark pauses it. Manual navigation leaves time to read the drawing.
  function playback(){
    const playing=automatic()&&!paused
    const tab=tabs[part]
    dialog.classList.toggle('playing',playing)
    title.setAttribute('aria-live',playing?'off':'polite')
    tab.setAttribute('aria-label',tab.dataset.title+(automatic()?(playing?', pause gallery':', play gallery'):''))
    if(!playing||document.hidden||drag||closing||!dialog.open){
      progress?.pause()
      return
    }
    if(progress)return progress.play()
    progress=tab.querySelector('i').animate(
      [{'--elapsed':'0%'},{'--elapsed':'100%'}],{duration:6200,fill:'both'})
    progress.onfinish=()=>select(part+1,1)
  }
  function stop(){
    if(progress){progress.onfinish=null;progress.cancel();progress=null}
  }
  function select(index,direction=0){
    stop()
    part=wrap(index)
    const tab=tabs[part]
    for(const key of tabs){
      key.setAttribute('aria-pressed',String(key===tab))
      key.setAttribute('aria-label',key.dataset.title)
    }
    const next=art[part].cloneNode(true)
    const before=field.lastElementChild
    const offset=drag?.dx||0
    drag=null
    field.classList.remove('dragging')
    if(before&&direction&&!reduce.matches){
      field.replaceChildren(before,next)
      const exit=before.animate([{opacity:1,translate:offset+'px 0'},{opacity:0,translate:(offset-direction*50)+'px 0'}],
        {duration:220,easing:ease,fill:'forwards'})
      exit.onfinish=()=>before.remove()
    }else field.replaceChildren(next)
    for(const row of [titles,captions]){
      row.forEach((label,i)=>label.setAttribute('aria-hidden',String(i!==part)))
    }
    if(!reduce.matches){
      next.classList.add('draw')
      if(direction)next.animate([{translate:direction*48+'px 0'},{translate:'0 0'}],{duration:520,easing:ease})
    }
    playback()
  }
  function step(delta){
    if(closing)return
    paused=true
    select(part+delta,delta)
  }
  // Start under the fading backdrop so the finished sheet never flashes
  // before the reveal. Keep scroll entrances and keyboard focus intact.
  const sheet=document.querySelector('.frame-six #specifications')
  let fromSheet=false
  function revealSheet(delay){
    const fade=(element,lag)=>element.animate([{opacity:0},{opacity:1}],
      {delay:delay+lag,duration:360,easing:'ease-out',fill:'backwards'})
    fade(sheet.querySelector('.sheet-title'),0)
    sheet.querySelectorAll('.spec-figures [data-inspect]').forEach(button=>{
      const lag=35*Math.abs(Number(button.dataset.inspect)-part)
      fade(button,lag)
      // All paths have unit length. Inherit the dash from the SVG so each
      // component only needs one animation, even for the porous heatsink.
      button.querySelector('.tracing.draw')?.animate(
        {strokeDasharray:['1 1','1 1'],strokeDashoffset:[1,0]},
        {delay:delay+lag,duration:510,easing:'cubic-bezier(.2,.64,.25,1)',fill:'backwards'})
    })
    sheet.querySelectorAll('.register > div,.sheet-notes > div').forEach((column,i)=>fade(column,95+i*45))
  }
  function dismiss(){
    if(closing)return
    closing=true
    stop()
    if(reduce.matches)return dialog.close()
    // Rewind the same stagger, starting at the actual point reached if
    // the visitor closes a drawing before it has finished tracing.
    const paths=field.lastElementChild?.getAnimations({subtree:true})
      .filter(m=>m.animationName==='trace-line')||[]
    const elapsed=Math.max(0,...paths.map(m=>Math.min(m.currentTime||0,m.effect.getComputedTiming().endTime)))
    for(const path of paths){
      path.currentTime=elapsed
      path.playbackRate=-3
      path.play()
    }
    const delay=Math.round(elapsed/5)
    const opacity=getComputedStyle(dialog).opacity
    dialog.style.setProperty('--erase-delay',delay+'ms')
    dialog.classList.add('leaving')
    if(fromSheet&&Number(opacity)>.95)revealSheet(delay+65)
    const fade=dialog.animate([{opacity},{opacity:0}],{delay,duration:220,easing:'ease-in-out',fill:'both'})
    fade.onfinish=()=>{
      dialog.close()
      fade.cancel()
    }
  }
  function open(index,source){
    fromSheet=sheet?.contains(source)
    paused=closing=false
    // Give native dialog dismissal a nearby focus target, including in Safari.
    source.focus({preventScroll:true})
    dialog.showModal()
    select(index)
    notify(true)
  }
  for(const button of document.querySelectorAll('.spec-figures [data-inspect]')){
    button.onclick=()=>open(Number(button.dataset.inspect),button)
  }
  // Read the visible caption at activation, even if the drawing advanced
  // while the pointer was resting on the study.
  for(const button of document.querySelectorAll('.open-plate')){
    const labels=[...button.closest('.study').querySelectorAll('.plate-key>div')]
    button.onclick=()=>open(labels.findIndex(el=>el.getAttribute('aria-hidden')==='false'),button)
  }
  for(const button of dialog.querySelectorAll('[data-step]'))button.onclick=()=>step(Number(button.dataset.step))
  tabs.forEach((tab,i)=>tab.onclick=()=>{
    if(closing)return
    if(i===part){
      paused=!paused
      playback()
    }else{
      paused=true
      select(i,Math.sign(i-part))
    }
  })
  dialog.querySelector('[data-dismiss]').onclick=dismiss
  dialog.oncancel=e=>{e.preventDefault();dismiss()}
  dialog.onclose=()=>{
    stop()
    drag=null
    field.replaceChildren()
    dialog.classList.remove('leaving')
    notify(false)
  }
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      step(e.key==='ArrowRight'?1:-1)
    }else if(e.key===' '&&e.target===dialog){
      e.preventDefault()
      tabs[part].click()
    }
  }
  field.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||closing)return
    field.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0}
    field.classList.add('dragging')
    playback()
  }
  field.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    drag.dx=(e.clientX-drag.x)*.48
    if(!reduce.matches)field.lastElementChild.style.translate=drag.dx+'px 0'
  }
  field.onpointerup=field.onpointercancel=field.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    const delta=e.clientX-drag.x
    if(e.type==='pointerup'&&Math.abs(delta)>Math.max(28,Math.abs(e.clientY-drag.y)))return step(delta<0?1:-1)
    const picture=field.lastElementChild
    picture.style.translate=''
    if(!reduce.matches)picture.animate([{translate:drag.dx+'px 0'},{translate:'0 0'}],{duration:290,easing:ease})
    drag=null
    field.classList.remove('dragging')
    playback()
  }
  function resume(){
    if(!dialog.open||closing)return
    if(!document.hidden&&!paused)select(part)
    else playback()
  }
  document.addEventListener('visibilitychange',resume)
  reduce.addEventListener('change',resume)
  navigator.connection?.addEventListener?.('change',resume)
})()
