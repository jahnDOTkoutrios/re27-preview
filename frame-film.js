// Full Frame IV can show a large film and a smaller inset together.
// Earlier studies still give playback to the most visible film only.
(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let save=!!navigator.connection?.saveData
  const finale=document.querySelector('#finale')
  const footer=finale&&document.querySelector('main footer')
  const toggle=document.querySelector('#motion')
  let manualOff=false, enabled=!reduce.matches&&!save, pending=false, hidden=false
  const reels=[...document.querySelectorAll('.reel')].map(node=>{
    const shots=[...node.querySelectorAll('.shot')]
    const buttons=[...node.querySelectorAll('.splice button')]
    const videos=shots.map(shot=>shot.querySelector('video'))
    const reel={node,shots,buttons,videos,i:0,hold:false,playing:null,tick:0,request:null,blocked:false}
    videos.forEach((v,i)=>{
      v.onplaying=()=>{
        if(reel.playing!==v)return v.pause()
        v.classList.add('loaded')
      }
      v.onerror=()=>{v.classList.remove('loaded');v.classList.add('unavailable');if(reel.playing===v)layout()}
      v.onended=()=>{if(reel.playing===v&&shots.length>1)choose(reel,i+1)}
    })
    buttons.forEach((b,i)=>{
      b.onclick=()=>{
        if(i!==reel.i)choose(reel,i)
        else if(enabled){
          reel.hold=!reel.blocked&&!reel.hold
          reel.blocked=false
          layout()
        }
      }
      b.onkeydown=e=>{
        const dir={ArrowLeft:-1,ArrowRight:1}[e.key]
        if(!dir)return
        e.preventDefault()
        choose(reel,reel.i+dir)
        buttons[reel.i].focus({preventScroll:true})
      }
    })
    if(buttons.length){
      // Horizontal swipes change shots. Vertical swipes remain native page scrolls.
      let drag=null
      node.addEventListener('pointerdown',e=>{
        if(e.target.closest('button')||!e.isPrimary||e.button!==0)return
        drag={x:e.clientX,y:e.clientY,id:e.pointerId}
        node.setPointerCapture(e.pointerId)
      })
      node.addEventListener('pointerup',e=>{
        if(e.pointerId!==drag?.id)return
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y
        drag=null
        if(Math.abs(dx)>Math.max(38,Math.abs(dy)*1.6))choose(reel,reel.i-Math.sign(dx))
      })
      node.addEventListener('pointercancel',()=>{drag=null})
    }
    return reel
  })
  function choose(r,i){
    const prev=r.i
    r.i=(i+r.shots.length)%r.shots.length
    r.hold=false
    r.shots[prev].hidden=true
    r.buttons[prev].setAttribute('aria-pressed','false')
    r.shots[r.i].hidden=false
    r.buttons[r.i].setAttribute('aria-pressed','true')
    const next=r.videos[r.i]
    if(next.readyState>0)next.currentTime=0
    r.node.style.setProperty('--played',0)
    layout()
  }
  function draw(reel){
    const {playing}=reel
    if(!playing||!reel.buttons.length)return
    const t=playing.duration?playing.currentTime/playing.duration:0
    reel.node.style.setProperty('--played',t.toFixed(4))
    reel.tick=requestAnimationFrame(()=>draw(reel))
  }
  function play(reel,next){
    if(reel.playing===next){
      // Some browsers suspend a visible video while switching tabs or
      // sheets. A cached reference does not mean it is still running.
      if(!finale||!next?.paused||reel.request||reel.blocked)return
    }else reel.playing?.pause()
    cancelAnimationFrame(reel.tick)
    reel.playing=next
    reel.request=null
    reel.blocked=false
    if(!next)return
    if(!next.src){
      next.muted=true
      const portrait=next.dataset.portrait&&matchMedia('(max-width:860px) and (orientation:portrait)').matches
      next.src=portrait?next.dataset.portrait:next.dataset.src
    }
    if(!save&&reel.shots.length>1){
      const upcoming=reel.shots[(reel.i+1)%reel.shots.length]
      upcoming.querySelector('img').loading='eager'
    }
    const request=reel.request=next.play()
    request.then(()=>{
      if(reel.request===request)reel.request=null
    },e=>{
      if(reel.request!==request)return
      reel.request=null
      if(finale){
        // Retry this shot on a gesture or the next entry, without
        // suppressing other films or retrying on every scroll event.
        reel.blocked=true
        cancelAnimationFrame(reel.tick)
      }else if(e.name==='NotAllowedError'){enabled=false;layout()}
    })
    draw(reel)
  }
  function layout(){
    pending=false
    const panel=document.querySelector('#rev-drawer[open]')||document.querySelector('dialog[open]')
    const clip=finale&&panel?panel.getBoundingClientRect():null
    // Clear the footer links before they pass behind the dock. Allow a little
    // trackpad recoil on the return trip. Keyboard focus can recall the dock.
    if(footer){
      const classes=document.body.classList
      const margin=classes.contains('last-shot')?48:16
      classes.toggle('last-shot',footer.getBoundingClientRect().top<innerHeight+margin)
    }
    const visible=new Set()
    let best=0,lead=null
    for(const r of reels){
      if(r.node.closest('dialog')!==panel)continue
      const {top,bottom,height}=r.node.getBoundingClientRect()
      // Bring the grip down with the film until its bottom edge clears
      // the fixed dock. Only the last few pixels of overlap need adjustment.
      if(!finale&&r.buttons.length&&bottom>=0&&top<innerHeight){
        r.node.style.setProperty('--film-edge',Math.min(0,bottom-innerHeight)+'px')
      }
      const amount=Math.min(innerHeight,bottom,clip?.bottom??innerHeight)-Math.max(0,top,clip?.top??0)
      if(finale){
        if(amount>0)visible.add(r)
      }else if(amount>best&&amount>Math.min(height,innerHeight)*.18){best=amount;lead=r}
    }
    if(lead)visible.add(lead)
    for(const r of reels){
      r.node.classList.toggle('featured',visible.has(r))
      if(!visible.has(r))play(r,null)
    }
    for(const r of visible){
      const video=r.videos[r.i]
      play(r,enabled&&!r.hold&&!hidden&&!document.hidden&&!video.error?video:null)
      r.node.classList.toggle('holding',r.hold)
    }
    toggle?.setAttribute('aria-checked',String(enabled))
    document.body.classList.toggle('films-off',!enabled)
  }
  function queue(){
    if(!pending){pending=true;requestAnimationFrame(layout)}
  }
  if(finale){
    // Animated panels, sticky captions and late layout changes can bring
    // a film on screen without a scroll or resize event.
    const arrivals=new IntersectionObserver(queue)
    for(const r of reels)arrivals.observe(r.node)
    document.addEventListener('click',()=>{
      if(!reels.some(r=>r.blocked))return
      for(const r of reels)r.blocked=false
      layout()
    })
    navigator.connection?.addEventListener?.('change',()=>{
      save=!!navigator.connection.saveData
      enabled=!save&&!reduce.matches
      layout()
    })
  }
  if(toggle)toggle.onclick=()=>{
    enabled=!enabled
    manualOff=!enabled
    if(enabled)for(const reel of reels)reel.hold=false
    layout()
  }
  reduce.addEventListener?.('change',()=>{enabled=!manualOff&&!save&&!reduce.matches;layout()})
  addEventListener('scroll',queue,{passive:true,capture:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',()=>{hidden=false;layout()})
  addEventListener('pagehide',()=>{hidden=true;for(const r of reels)play(r,null)})
  document.addEventListener('visibilitychange',layout)
  document.addEventListener('reviewchange',layout)
  layout()
})()
