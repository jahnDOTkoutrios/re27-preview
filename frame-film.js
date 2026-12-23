// Full Frame IV onwards can show a large film and a smaller inset together.
// Earlier studies still give playback to the most visible film only.
(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let save=!!navigator.connection?.saveData
  const singleLanding=document.body.classList.contains('frame-six')
  const finale=document.querySelector('#finale')
  const footer=finale&&document.querySelector('main footer')
  const footerLinks=footer&&footer!==finale?footer:null
  const dock=footerLinks&&document.querySelector('.dock')
  const toggle=document.querySelector('#motion')
  let manualOff=false, enabled=!reduce.matches&&!save, pending=false, hidden=false
  const reels=[...document.querySelectorAll('.reel')].map(node=>{
    const shots=[...node.querySelectorAll('.shot')]
    const buttons=[...node.querySelectorAll('.splice button')]
    const videos=shots.map(shot=>shot.querySelector('video'))
    const track=node.parentElement?.classList.contains('film-track')?node.parentElement:null
    const reel={node,shots,buttons,videos,track,i:0,hold:false,playing:null,tick:0,request:null,blocked:false}
    videos.forEach((v,i)=>{
      v.onplaying=()=>{
        if(reel.playing!==v)return v.pause()
        v.classList.add('loaded')
        dissolve(reel)
      }
      v.onerror=()=>{v.classList.remove('loaded');v.classList.add('unavailable');if(reel.playing===v)layout()}
      v.onended=()=>{if(reel.playing===v&&!v.loop&&shots.length>1)choose(reel,i+1)}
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
        if(e.target.closest('button,a')||!e.isPrimary||e.button!==0)return
        drag={x:e.clientX,y:e.clientY,id:e.pointerId,start:reel.i}
        node.setPointerCapture(e.pointerId)
      })
      node.addEventListener('pointerup',e=>{
        if(e.pointerId!==drag?.id)return
        // If playback ends mid-swipe, count from the shot under the finger.
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y,start=drag.start
        drag=null
        if(Math.abs(dx)>Math.max(38,Math.abs(dy)*1.6))choose(reel,start-Math.sign(dx))
      })
      node.addEventListener('pointercancel',()=>{drag=null})
    }
    return reel
  })
  // The outgoing shot stays paused above the new one until either the
  // incoming poster or a video frame is available. Keep the splice on top.
  function finish(r,keep=r.shots[r.i]){
    if(!r.fade)return
    const {front,back,motion,poster}=r.fade
    r.fade=null
    poster.onload=null
    if(motion){motion.onfinish=null;motion.cancel()}
    back.style.zIndex=''
    for(const shot of [front,back]){
      shot.hidden=shot!==keep
      shot.inert=false
    }
  }
  function dissolve(r){
    const fade=r.fade
    if(!fade||fade.motion)return
    const {front,poster}=fade
    if(!(poster.complete&&poster.naturalWidth)&&!r.videos[r.i].classList.contains('loaded'))return
    fade.motion=front.animate([{opacity:1},{opacity:0}],{duration:280,easing:'ease-in-out',fill:'both'})
    fade.motion.onfinish=()=>finish(r)
  }
  function reveal(r,front,back){
    if(!r.track||reduce.matches||hidden||document.hidden){
      finish(r)
      front.hidden=true
      back.hidden=false
      return
    }
    if(r.fade){
      const {motion}=r.fade
      if(!back.hidden){
        // Returning to the previous image reverses the existing blend.
        if(!motion?.currentTime)return finish(r)
        front.inert=true
        back.inert=false
        motion.reverse()
        return
      }
      // A third choice replaces the less visible of the two layers.
      front=!motion||motion.currentTime<140?r.fade.front:r.fade.back
      finish(r,front)
    }
    const poster=back.querySelector('img')
    r.fade={front,back,poster}
    front.inert=true
    back.style.zIndex='-1'
    back.hidden=false
    poster.onload=()=>dissolve(r)
    poster.loading='eager'
    dissolve(r)
  }
  function select(r,i){
    if(i===r.i)return
    const prev=r.i
    r.i=i
    r.hold=false
    r.buttons[prev].setAttribute('aria-pressed','false')
    r.buttons[r.i].setAttribute('aria-pressed','true')
    reveal(r,r.shots[prev],r.shots[i])
    const next=r.videos[r.i]
    if(next.readyState>0)next.currentTime=0
    r.node.style.setProperty('--played',0)
  }
  function position(r,height=r.node.getBoundingClientRect().height){
    const rect=r.track.getBoundingClientRect()
    // VI never maps vertical movement to clips, even if the browser rounds
    // the two measured heights differently during a toolbar resize.
    if(singleLanding)return {travel:0,interval:0,offset:-rect.top,pinned:false}
    const travel=reduce.matches?0:rect.height-height
    const style=getComputedStyle(r.node)
    const offset=(parseFloat(style.top)||0)-rect.top
    // The track adds a fraction of one interval to the final shot only.
    const extra=parseFloat(style.getPropertyValue('--last-hold'))||0
    const interval=travel/(r.shots.length+extra)
    return {travel,interval,offset,pinned:offset>=0&&offset<=travel}
  }
  function choose(r,i){
    const count=r.shots.length
    i=(i+count)%count
    if(r.track){
      const {travel,interval,offset,pinned}=position(r)
      // Only realign while the film itself will stay still on screen.
      r.manual=travel>0&&!pinned
      if(travel>0&&pinned){
        const end=i===count-1?travel:(i+1)*interval
        scrollTo({top:scrollY-offset+(i*interval+end)/2,behavior:'instant'})
      }
    }
    select(r,i)
    layout()
  }
  function follow(r,height){
    const {travel,interval,offset,pinned}=position(r,height)
    // The portrait heading passes under a sticky 34px selector on exit.
    if(r.track.parentElement?.classList.contains('chapter-module')){
      r.node.style.setProperty('--film-exit',Math.max(0,offset)+'px')
    }
    // Drop the native snap target at alignment. Keep it disabled while
    // leaving, including a little recoil at the end of a trackpad gesture.
    if(singleLanding&&!reduce.matches){
      if(Math.abs(offset)<=1)r.track.classList.add('released')
      else if(Math.abs(offset)>height*.55)r.track.classList.remove('released')
    }
    if(pinned||travel<=0)r.manual=false
    if(travel>0&&!r.manual){
      // Keep a small margin so a touchpad settling on a boundary won't replay a cut.
      const count=r.shots.length,slot=offset/interval
      if(slot<r.i-.04||slot>r.i+1.04)select(r,Math.max(0,Math.min(count-1,Math.floor(slot))))
    }
    if(r.videos[r.i].loop!==(travel>0))r.videos[r.i].loop=travel>0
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
    const open=document.querySelector('#rev-drawer[open]')||document.querySelector('dialog[open]')
    // Wave extends the dock over the current film without interrupting it.
    const panel=open?.dataset?.rail==='wave'?null:open
    const clip=finale&&panel?panel.getBoundingClientRect():null
    // Older studies have a separate footer with clickable links. Clear
    // those links only while they pass behind the dock. The closing film
    // in VI and VII has no links, so its navigation stays available.
    if(footerLinks&&dock){
      const classes=document.body.classList
      const margin=classes.contains('last-shot')?12:0
      const {top,bottom}=footerLinks.getBoundingClientRect()
      const key=dock.getBoundingClientRect()
      classes.toggle('last-shot',top<key.bottom+margin&&bottom>key.top-margin)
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
        if(amount>0){
          if(r.track)follow(r,height)
          visible.add(r)
        }
      }else if(amount>best&&amount>Math.min(height,innerHeight)*.18){best=amount;lead=r}
    }
    if(lead)visible.add(lead)
    for(const r of reels){
      r.node.classList.toggle('featured',visible.has(r))
      if(!visible.has(r)||hidden||document.hidden||reduce.matches)finish(r)
      if(!visible.has(r)){
        if(!panel&&r.track?.classList.contains('released'))r.track.classList.remove('released')
        play(r,null)
      }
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
    if(footerLinks)arrivals.observe(footerLinks)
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
  addEventListener('pagehide',()=>{hidden=true;for(const r of reels){finish(r);play(r,null)}})
  document.addEventListener('visibilitychange',layout)
  document.addEventListener('reviewchange',layout)
  layout()
})()
