(() => {
  const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
  const slots=all('.insert'), media=slots.map(n=>n.querySelector('video'))
  const chapters=all('main .leaf'), nav=all('.reading nav a'), toggles=all('[data-motion]')
  const dialog=one('#lens'), film=one('#lens video'), still=one('#lens img'), caption=one('.lens-bottom p')
  const less=matchMedia('(prefers-reduced-motion:reduce)')
  let paused=less.matches||!!navigator.connection?.saveData, blocked=false, review=false, selected=0, focus=null, chosen=-1
  const playing=new Set()

  function sync(){
    const stop=paused||blocked||review||document.hidden
    for(const button of toggles){
      button.textContent=paused||blocked?'Play':'Pause'
      button.setAttribute('aria-label',button.textContent+' motion')
    }
    for(const v of media.concat(film)){
      const on=!stop&&(dialog.open?v===film:v===media[chosen])
      if(on && !playing.has(v)){
        playing.add(v)
        if(!v.src)v.src=v.dataset.src
        v.muted=true
        v.play().catch(e=>{if(e.name==='NotAllowedError'){blocked=true;sync()}})
      } else if(!on && playing.has(v)){
        playing.delete(v)
        v.pause()
        if(less.matches&&paused)v.classList.remove('is-active')
      }
    }
  }
  function update(){
    const centre=innerHeight*.5
    const distances=slots.map(s=>{
      const r=s.getBoundingClientRect()
      return r.top<innerHeight&&r.bottom>0?Math.abs(r.top+r.height/2-centre):Infinity
    })
    const best=Math.min(...distances)
    chosen=focus!==null && isFinite(distances[focus])?focus:isFinite(best)?distances.indexOf(best):-1
    const chapter=chapters.findIndex(c=>c.getBoundingClientRect().bottom>centre)
    nav.forEach((a,i)=>i===chapter?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
    sync()
  }
  function expand(i,fromSlot=false){
    selected=(i+slots.length)%slots.length
    const slot=slots[selected], source=media[selected], box=slot.getBoundingClientRect()
    const x=source.currentTime
    playing.delete(film)
    film.pause()
    film.classList.remove('is-active')
    still.src=slot.querySelector('img').src
    caption.textContent=slot.parentNode.textContent.replace(/\s+/g,' ').trim()

    film.dataset.src=source.dataset.src
    film.removeAttribute('src')
    film.onloadedmetadata=()=>{if(fromSlot&&x>0&&x<film.duration)film.currentTime=x}
    film.load()
    if(!dialog.open)dialog.showModal()
    if(!less.matches && fromSlot){
      const crop='inset('+[box.top,innerWidth-box.right,innerHeight-box.bottom,box.left].map(n=>n+'px').join(' ')+')'
      dialog.animate([{clipPath:crop},{clipPath:'inset(0px 0px 0px 0px)'}],{duration:465,easing:'cubic-bezier(.19,.76,.22,1)'})
    }
    sync()
  }
  media.concat(film).forEach(v=>{
    v.onplaying=()=>v.classList.add('is-active')
    v.onerror=()=>v.classList.remove('is-active')
  })
  slots.forEach((slot,i)=>{
    slot.onclick=()=>expand(i,true)
    slot.onpointerenter=e=>{if(e.pointerType==='mouse'){focus=i;update()}}
    slot.onfocus=()=>{focus=i;update()}
    slot.onblur=slot.onpointerleave=()=>{focus=null;update()}
  })
  toggles.forEach(b=>b.onclick=()=>{paused=!(paused||blocked);blocked=false;sync()})
  one('.lens-top button').onclick=()=>dialog.close()
  all('.lens-bottom>div button').forEach((b,i)=>b.onclick=()=>expand(selected+(i?1:-1)))
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();expand(selected+(e.key==='ArrowRight'?1:-1))}
  }
  dialog.onclose=()=>{film.pause();focus=null;update()}
  less.onchange=()=>{paused=less.matches;sync()}
  document.addEventListener('visibilitychange',sync)
  document.addEventListener('reviewchange',e=>{review=e.detail.open;sync()})
  let waiting=false
  addEventListener('scroll',()=>{if(!waiting){waiting=true;requestAnimationFrame(()=>{waiting=false;update()})}},{passive:true})
  addEventListener('resize',update)
  document.fonts.ready.then(update)
  update()
})()
