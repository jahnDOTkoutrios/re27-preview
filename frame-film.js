// Keep the film sequence independent of scroll speed. Only the most visible
// reel plays. The frames in the background keep their place under a sheet.
(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const save=!!navigator.connection?.saveData
  const finale=document.querySelector('#finale')
  const toggle=document.querySelector('#motion')
  let manualOff=false, enabled=!reduce.matches&&!save, active=null, playing=null, tick=0, pending=false
  const reels=[...document.querySelectorAll('.reel')].map(node=>{
    const shots=[...node.querySelectorAll('.shot')]
    const buttons=[...node.querySelectorAll('.splice button')]
    const videos=shots.map(shot=>shot.querySelector('video'))
    const reel={node,shots,buttons,videos,i:0,hold:false}
    videos.forEach((v,i)=>{
      v.onplaying=()=>v.classList.add('loaded')
      v.onerror=()=>{v.classList.remove('loaded');v.classList.add('unavailable');if(playing===v)layout()}
      v.onended=()=>{if(active===reel&&playing===v&&shots.length>1)choose(reel,i+1)}
    })
    buttons.forEach((b,i)=>{
      b.onclick=()=>{
        if(i!==reel.i)choose(reel,i)
        else if(enabled){reel.hold=!reel.hold;layout()}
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
  function draw(){
    if(!playing||!active?.buttons.length)return
    const t=playing.duration?playing.currentTime/playing.duration:0
    active.node.style.setProperty('--played',t.toFixed(4))
    tick=requestAnimationFrame(draw)
  }
  function play(next){
    if(playing===next)return
    if(playing)playing.pause()
    cancelAnimationFrame(tick)
    playing=next
    if(!next)return
    if(!next.src){
      const portrait=next.dataset.portrait&&matchMedia('(max-width:860px) and (orientation:portrait)').matches
      next.src=portrait?next.dataset.portrait:next.dataset.src
    }
    if(!save&&active.shots.length>1){
      const upcoming=active.shots[(active.i+1)%active.shots.length]
      upcoming.querySelector('img').loading='eager'
    }
    next.play().catch(e=>{
      if(playing!==next||e.name==='AbortError')return
      if(e.name==='NotAllowedError'){enabled=false;layout()}
    })
    draw()
  }
  function layout(){
    pending=false
    const panel=document.querySelector('#rev-drawer[open]')||document.querySelector('dialog[open]')
    // Let the last image stand alone. Keyboard focus can recall the dock.
    if(finale)document.body.classList.toggle('last-shot',finale.getBoundingClientRect().top<innerHeight*.33)
    let best=0,lead=null
    for(const r of reels){
      if(r.node.closest('dialog')!==panel)continue
      const {top,bottom,height}=r.node.getBoundingClientRect()
      // Bring the grip down with the film until its bottom edge clears
      // the fixed dock. Only the last few pixels of overlap need adjustment.
      if(!finale&&r.buttons.length&&bottom>=0&&top<innerHeight){
        r.node.style.setProperty('--film-edge',Math.min(0,bottom-innerHeight)+'px')
      }
      const amount=Math.min(innerHeight,bottom)-Math.max(0,top)
      if(amount>best&&amount>Math.min(height,innerHeight)*.18){best=amount;lead=r}
    }
    if(active!==lead){
      active?.node.classList.remove('featured')
      active=lead
      active?.node.classList.add('featured')
    }
    const video=active?.videos[active.i]
    play(enabled&&video&&!active.hold&&!document.hidden&&!video.error?video:null)
    toggle?.setAttribute('aria-checked',String(enabled))
    document.body.classList.toggle('films-off',!enabled)
    if(active)active.node.classList.toggle('holding',active.hold)
  }
  function queue(){
    if(!pending){pending=true;requestAnimationFrame(layout)}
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
  addEventListener('pageshow',layout)
  addEventListener('pagehide',()=>play(null))
  document.addEventListener('visibilitychange',layout)
  document.addEventListener('reviewchange',layout)
  layout()
})()
