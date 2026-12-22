(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const clamp=n=>Math.max(0,Math.min(1,n))
  for(const film of document.querySelectorAll('.film')){
    const video=film.querySelector('video'),button=film.querySelector('.transport')
    if(!video||!button||button.hidden||film.querySelector('.film-control'))continue

    // Keep quiet.js in charge of playback, visibility and the accessible button label.
    const control=document.createElement('div')
    control.className='film-control'
    control.setAttribute('role','group')
    control.setAttribute('aria-label',film.querySelector('img')?.alt||'Film')
    control.innerHTML=`<div class="film-ruler">
      <span class="film-clock" aria-hidden="true">0.0 s</span>
      <div class="film-ticks"><input type="range" min="0" max="100" value="0" step="any" aria-label="Film position"></div>
    </div>`
    button.innerHTML=`<svg viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="15" opacity=".36"/>
      <circle class="elapsed" cx="17" cy="17" r="15" pathLength="1" stroke-dashoffset="1"/>
      <path class="start" d="M13 11.8Q13 10.3 14.3 11.1L23 16.2Q24.3 17 23 17.8L14.3 22.9Q13 23.7 13 22.2Z"/>
      <path class="stop" d="M13.8 11.8V22.2M20.2 11.8V22.2" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    </svg>`
    button.before(control)
    control.prepend(button)
    const ring=button.querySelector('.elapsed'),clock=control.querySelector('.film-clock')
    const ticks=control.querySelector('.film-ticks'),range=control.querySelector('input')
    let frame=0,pending=null,drag=false,stamp=''
    const duration=()=>Number.isFinite(video.duration)&&video.duration>0?video.duration:0

    function draw(value){
      const ratio=clamp(value)
      ring.style.strokeDashoffset=String(1-ratio)
      ticks.style.setProperty('--at',ratio*100+'%')
      if(!drag)range.value=String(ratio*100)
      const seconds=(ratio*duration()).toFixed(1)
      if(stamp!==seconds){
        clock.textContent=seconds+' s'
        stamp=seconds
      }
      const readout=duration()?seconds+' of '+duration().toFixed(1)+' seconds':Math.round(100*ratio)+'%'
      if(range.getAttribute('aria-valuetext')!==readout)range.setAttribute('aria-valuetext',readout)
    }
    function update(){
      if(!drag&&pending===null)draw(duration()?video.currentTime/duration():0)
    }
    function tick(){
      frame=0
      update()
      if(!video.paused&&!video.ended&&!video.error&&!reduce.matches&&!document.hidden)frame=requestAnimationFrame(tick)
    }
    function sync(){
      cancelAnimationFrame(frame)
      tick()
    }
    function seek(ratio){
      ratio=clamp(ratio)
      draw(ratio)
      if(duration()){
        pending=null
        video.currentTime=ratio*duration()
      }else{
        // A visitor can seek a poster before pressing Play, even with autoplay off.
        pending=ratio
        if(!video.src){
          const d=video.dataset
          video.preload='metadata'
          video.src=innerWidth<700&&d.portrait?d.portrait:d.src
        }
      }
    }
    // Some touch browsers do not focus a tapped button on their own.
    button.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch')button.focus({preventScroll:true})
    })
    range.addEventListener('pointerdown',()=>{drag=true})
    range.addEventListener('input',()=>seek(range.valueAsNumber/100))
    for(const type of ['pointerup','pointercancel','blur','change']){
      range.addEventListener(type,()=>{
        if(!drag)return
        drag=false
        seek(range.valueAsNumber/100)
      })
    }
    range.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
      e.preventDefault()
      const step=(e.shiftKey?1:.1)/(duration()||5)
      const sign=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1
      seek(e.key==='Home'?0:e.key==='End'?1:range.valueAsNumber/100+sign*step)
    })
    video.addEventListener('loadedmetadata',()=>{
      if(pending!==null)seek(pending)
      else update()
    })
    video.addEventListener('seeked',()=>{video.classList.add('loaded');update()})
    for(const type of ['timeupdate','durationchange'])video.addEventListener(type,update)
    for(const type of ['playing','pause','ended'])video.addEventListener(type,sync)
    video.addEventListener('error',()=>{control.hidden=true;cancelAnimationFrame(frame)})
    document.addEventListener('visibilitychange',sync)
    reduce.addEventListener('change',sync)
    sync()
  }
})()
