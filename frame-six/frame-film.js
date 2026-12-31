// Full Frame IV onwards can show a large film and a smaller inset together.
// Earlier studies still give playback to the most visible film only.
(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let save=!!navigator.connection?.saveData
  const link=navigator.connection
  const slowLink=()=>['slow-2g','2g','3g'].includes(link?.effectiveType)||
    (link?.downlink>0&&link.downlink<=2)
  const freeFilms=document.body.classList.contains('frame-six')
  const chapterPosters=document.currentScript?.hasAttribute('data-chapter-posters')
  const mobile=matchMedia('(max-width:860px), (pointer:coarse)')
  const finale=document.querySelector('#finale')
  const footer=finale&&document.querySelector('main footer')
  const footerLinks=footer&&footer!==finale?footer:null
  const dock=footerLinks&&document.querySelector('.dock')
  const toggle=document.querySelector('#motion')
  let manualOff=false, enabled=!reduce.matches&&!save, pending=false, hidden=false
  const opening=document.querySelector('.frame-compact-campaign #top video')
  // The browser may keep downloading a paused movie. Yield bandwidth
  // to the frame sequence without resetting the movie or its last frame.
  opening?.addEventListener('pause',()=>{if(opening.paused)opening.preload='none'})
  opening?.addEventListener('play',()=>{opening.preload='auto'})
  const reels=[...document.querySelectorAll('.reel')].map(node=>{
    const shots=[...node.querySelectorAll('.shot')]
    const buttons=[...node.querySelectorAll('.splice button')]
    const videos=shots.map(shot=>shot.querySelector('video'))
    const track=node.parentElement?.classList.contains('film-track')?node.parentElement:null
    const chapter=chapterPosters&&node.closest('.chapter-sheet')
    const reel={node,shots,buttons,videos,track,chapter,i:0,hold:false,playing:null,tick:0,request:null,blocked:false}
    if(chapter)prepareChapter(reel)
    videos.forEach((v,i)=>{
      const showFrame=()=>{
        if(chapter&&(reel.playing!==v||v.paused||v.seeking||v.error||v.readyState<2))return
        v.classList.remove('unavailable')
        v.classList.add('loaded')
        dissolve(reel)
      }
      v.onplaying=()=>{
        if(reel.playing!==v)return v.pause()
        cancelRecovery(reel)
        const resumed=reel.blocked
        reel.blocked=false
        if(resumed)draw(reel)
        // Some mobile decoders signal playing while the poster stays still.
        // Require the clock to move before considering startup successful.
        if(freeFilms&&Math.abs(v.currentTime-reel.startAt)<.08)recover(reel,v,true,3200)
        // Safari can signal playback before the inline layer has a frame.
        // Keep the poster underneath until the decoder hands one over.
        if(chapter&&v.requestVideoFrameCallback)v.requestVideoFrameCallback(showFrame)
        else if(chapter)requestAnimationFrame(()=>requestAnimationFrame(showFrame))
        else showFrame()
        if(!mobile.matches)warmNext(reel)
      }
      v.onerror=()=>{
        v.classList.remove('loaded')
        v.classList.add('unavailable')
        if(reel.playing===v){
          if(freeFilms)recover(reel,v,true,400)
          else layout()
        }
      }
      if(freeFilms){
        v.onwaiting=v.onstalled=()=>recover(reel,v,true,6000)
        v.onpause=()=>{if(v.paused&&!v.ended)recover(reel,v,false,220)}
        v.ontimeupdate=()=>{
          if(reel.playing!==v||v.paused||v.readyState<3)return
          if(chapter&&!v.classList.contains('loaded')&&Math.abs(v.currentTime-reel.startAt)>.08)showFrame()
          if((mobile.matches||reel.deferredWarm)&&Math.abs(v.currentTime-reel.startAt)>.25)warmNext(reel)
          if(reel.timer&&Math.abs(v.currentTime-reel.watchedAt)>.08)cancelRecovery(reel)
          if(reel.retried&&Math.abs(v.currentTime-reel.retryAt)>.5)reel.retried=false
        }
      }
      v.onended=()=>{if(reel.playing===v&&!v.loop&&shots.length>1)choose(reel,i+1)}
    })
    buttons.forEach((b,i)=>{
      b.onclick=()=>{
        if(i!==reel.i)choose(reel,i)
        else if(enabled){
          reel.hold=!reel.blocked&&!reel.hold
          unblock(reel)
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
  // The card is lazy-loaded as the directory approaches. Warm its matching
  // still then, without fetching a movie for a closed sheet. Material uses
  // a separate portrait crop, so retain the card as the first layer.
  function prepareChapter(r){
    const thumb=document.querySelector('.chapter-card:is([href="#'+r.chapter.id+'"],[data-dialog="#'+r.chapter.id+'"]) img')
    if(!thumb)return
    const poster=r.shots[0].querySelector('img')
    const warm=()=>{
      if(!thumb.naturalWidth)return
      if(poster.closest('picture'))poster.style.background='center/cover no-repeat url("'+thumb.currentSrc+'")'
      if(save)return
      poster.loading='eager'
      poster.decode?.().catch(()=>{})
    }
    if(thumb.complete)warm()
    else thumb.addEventListener('load',warm,{once:true})
  }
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
    const ready=fade.decoded??(poster.complete&&poster.naturalWidth)
    if(!ready&&!r.videos[r.i].classList.contains('loaded'))return
    if(reduce.matches)return finish(r)
    fade.motion=front.animate([{opacity:1},{opacity:0}],{duration:280,easing:'ease-in-out',fill:'both'})
    fade.motion.onfinish=()=>finish(r)
  }
  function reveal(r,front,back){
    if((!r.chapter&&(!r.track||reduce.matches))||hidden||document.hidden){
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
    const fade=r.fade={front,back,poster}
    front.inert=true
    back.style.zIndex='-1'
    back.hidden=false
    poster.loading='eager'
    if(r.chapter&&poster.decode){
      fade.decoded=false
      const decoded=()=>{
        if(r.fade!==fade)return
        fade.decoded=poster.complete&&poster.naturalWidth>0
        dissolve(r)
      }
      poster.decode().then(decoded,decoded)
    }else poster.onload=()=>dissolve(r)
    dissolve(r)
  }
  function select(r,i){
    if(i===r.i)return
    const prev=r.i
    r.i=i
    r.hold=false
    r.buttons[prev].setAttribute('aria-pressed','false')
    r.buttons[r.i].setAttribute('aria-pressed','true')
    const next=r.videos[r.i]
    if(r.chapter&&r.shots[i].hidden)next.classList.remove('loaded')
    reveal(r,r.shots[prev],r.shots[i])
    if(next.readyState>0)next.currentTime=0
    r.node.style.setProperty('--played',0)
  }
  function position(r,height=r.node.getBoundingClientRect().height){
    const rect=r.track.getBoundingClientRect()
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
    if(r.track&&!freeFilms){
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
    if(pinned||travel<=0)r.manual=false
    if(travel>0&&!r.manual){
      // Keep a small margin so a touchpad settling on a boundary won't replay a cut.
      const count=r.shots.length,slot=offset/interval
      if(slot<r.i-.04||slot>r.i+1.04)select(r,Math.max(0,Math.min(count-1,Math.floor(slot))))
    }
    if(r.videos[r.i].loop!==(travel>0))r.videos[r.i].loop=travel>0
  }
  function warmNext(reel){
    if(!freeFilms||save||reduce.matches||reel.videos.length<2)return
    const v=reel.playing
    if(v&&slowLink()&&bufferedAhead(v)<Math.min(2,v.duration-v.currentTime)){
      reel.deferredWarm=true
      return
    }
    reel.deferredWarm=false
    const following=reel.videos[(reel.i+1)%reel.videos.length]
    if(!following.src)attach(following)
  }
  function bufferedAhead(v){
    const buffer=v.buffered
    for(let i=0;i<buffer.length;i++){
      if(buffer.start(i)<=v.currentTime+.05&&buffer.end(i)>v.currentTime)
        return buffer.end(i)-v.currentTime
    }
    return 0
  }
  function draw(reel,now){
    const {playing}=reel
    if(!playing||!reel.buttons.length||reel.blocked)return
    // A decoder can freeze after startup without firing waiting or pause.
    // Reuse the progress bar's clock rather than polling every video.
    if(freeFilms&&now!==undefined){
      if(reel.clock!==playing.currentTime||reel.advancedAt===undefined){
        reel.clock=playing.currentTime
        reel.advancedAt=now
      }else if(now-reel.advancedAt>2200&&!reel.timer&&!playing.ended){
        recover(reel,playing,true,350)
      }
    }
    const t=playing.duration?playing.currentTime/playing.duration:0
    reel.node.style.setProperty('--played',t.toFixed(4))
    reel.tick=requestAnimationFrame(time=>draw(reel,time))
  }
  function attach(v){
    if(freeFilms){
      v.playsInline=true
      v.preload='auto'
    }
    v.muted=true
    const portrait=v.dataset.portrait&&matchMedia('(max-width:860px) and (orientation:portrait)').matches
    const small=portrait?v.dataset.verticalSrc:v.dataset.mobileSrc
    v.src=mobile.matches&&small?small:portrait?v.dataset.portrait:v.dataset.src
  }
  function unblock(r){
    if(!r.blocked)return
    // A stalled play promise can leave paused=false. Reset it only on
    // a real gesture, so a late playing event can still recover by itself.
    r.playing?.pause()
    r.blocked=false
  }
  function cancelRecovery(r){
    if(r.timer)clearTimeout(r.timer)
    r.timer=0
  }
  // Safari can interrupt a muted clip without rejecting play(). Give
  // buffering a chance, then make one attempt until playback advances.
  function recover(r,v,reload,delay){
    if(r.playing!==v||r.blocked||r.hold||v.ended)return
    if(r.timer&&delay>=6000&&r.watchedAt===v.currentTime)return
    cancelRecovery(r)
    const at=r.watchedAt=v.currentTime
    const ahead=bufferedAhead(v)
    r.timer=setTimeout(()=>{
      r.timer=0
      if(r.playing!==v||r.hold||r.blocked||hidden||document.hidden||!enabled||v.ended)return
      if(!v.paused&&!v.error&&Math.abs(v.currentTime-at)>.08)return
      // A slow download may take more than one timeout. Keep bytes that
      // are still coming in. A real stall still gets the existing retry.
      if(reload&&!v.error&&v.readyState<3&&v.networkState===v.NETWORK_LOADING&&
        bufferedAhead(v)>ahead+.01){
        recover(r,v,true,6000)
        return
      }
      if(r.retried){
        r.blocked=true
        r.request=null
        cancelAnimationFrame(r.tick)
        return
      }
      r.retried=true
      r.retryAt=reload?0:at
      play(r,v,true,reload)
    },delay)
  }
  function play(reel,next,retrying=false,reload=false){
    if(reel.playing===next&&!retrying){
      // Some browsers suspend a visible video while switching tabs or
      // sheets. A cached reference does not mean it is still running.
      if(!finale||!next||(!next.paused&&!next.error)||reel.request||reel.blocked||reel.timer)return
    }else if(reel.playing!==next){
      reel.retried=false
      reel.playing?.pause()
    }
    cancelRecovery(reel)
    cancelAnimationFrame(reel.tick)
    reel.playing=next
    reel.request=null
    reel.blocked=false
    if(!next)return
    if(!next.src)attach(next)
    else if(reload||next.error){
      if(reel.chapter)next.classList.remove('loaded')
      next.load()
    }
    if(!save&&reel.shots.length>1){
      const upcoming=reel.shots[(reel.i+1)%reel.shots.length]
      upcoming.querySelector('img').loading='eager'
    }
    reel.advancedAt=undefined
    reel.startAt=next.currentTime
    const request=reel.request=next.play()
    if(freeFilms&&!reel.timer)recover(reel,next,true,next.readyState<3?6000:3200)
    request.then(()=>{
      if(reel.request===request)reel.request=null
    },e=>{
      if(reel.request!==request)return
      reel.request=null
      if(finale){
        cancelRecovery(reel)
        if(freeFilms&&e.name!=='NotAllowedError'){
          recover(reel,next,e.name!=='AbortError',350)
          return
        }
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
    // A VI sheet starts below the viewport. Measure inside its own bounds
    // so play() runs on the opening tap, even before the slide is visible.
    const start=freeFilms&&clip?clip.top:Math.max(0,clip?.top??0)
    const end=freeFilms&&clip?clip.bottom:Math.min(innerHeight,clip?.bottom??innerHeight)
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
      const amount=Math.min(end,bottom)-Math.max(start,top)
      if(finale){
        if(amount>0){
          // VI scrolls with the page. Only the portrait text mask follows
          // the film edge, keeping the copy clear of its sticky selector.
          if(r.track&&!freeFilms)follow(r,height)
          else if(r.track?.parentElement?.classList.contains('chapter-module')){
            r.node.style.setProperty('--film-exit',Math.max(0,-top)+'px')
          }
          visible.add(r)
        }
      }else if(amount>best&&amount>Math.min(height,innerHeight)*.18){best=amount;lead=r}
    }
    if(lead)visible.add(lead)
    for(const r of reels){
      r.node.classList.toggle('featured',visible.has(r))
      if(!visible.has(r)||hidden||document.hidden||(reduce.matches&&!r.chapter))finish(r)
      if(!visible.has(r))play(r,null)
    }
    for(const r of visible){
      const video=r.videos[r.i]
      play(r,enabled&&!r.hold&&!hidden&&!document.hidden&&(freeFilms||!video.error)?video:null)
      r.node.classList.toggle('holding',r.hold)
    }
    toggle?.setAttribute('aria-checked',String(enabled))
    document.body.classList.toggle('films-off',!enabled)
  }
  function queue(){
    if(!pending){pending=true;requestAnimationFrame(layout)}
  }
  if(freeFilms){
    // Give the first slide the same head start as subsequent clips.
    // Never prime a closed sheet or start playback outside the viewport.
    // A deep link to Contact may not have loaded the opening reel yet.
    const returnLink = document.querySelector('.return-film')
    const approaching=new IntersectionObserver(entries=>{
      if(!enabled||save||reduce.matches||hidden||document.hidden)return
      for(const entry of entries){
        if(!entry.isIntersecting)continue
        const first=entry.target===returnLink?document.querySelector('#top .reel video'):entry.target.querySelector('video')
        if(first&&!first.src)attach(first)
        approaching.unobserve(entry.target)
      }
    },{rootMargin:'50% 0px'})
    for(const r of reels)if(r.shots.length>1&&!r.node.closest('dialog'))approaching.observe(r.node)
    if(returnLink)approaching.observe(returnLink)
  }
  if(finale){
    // Animated panels, sticky captions and late layout changes can bring
    // a film on screen without a scroll or resize event.
    const arrivals=new IntersectionObserver(queue)
    for(const r of reels)arrivals.observe(r.node)
    if(footerLinks)arrivals.observe(footerLinks)
    function resumeBlocked(){
      // A flick can end before the scroll frame that first reveals a
      // film. Start it during this gesture while Safari still allows it.
      if(!enabled||hidden||document.hidden)return
      let update=freeFilms&&pending
      for(const r of reels){
        if(r.blocked){
          unblock(r)
          update=true
        }else if(freeFilms&&r.timer&&r.playing?.paused&&!r.request&&!r.playing.error){
          // A native pause may still be waiting on the recovery timer.
          cancelRecovery(r)
          update=true
        }
      }
      if(update)layout()
    }
    document.addEventListener('click',resumeBlocked)
    // A swipe often yields no click. Give a blocked inline film a chance
    // on touch release, without restarting paused or offscreen reels.
    if(freeFilms)document.addEventListener('touchend',e=>{
      if(!e.touches.length&&!e.target.closest('a,button'))resumeBlocked()
    },{passive:true})
    navigator.connection?.addEventListener?.('change',()=>{
      save=!!navigator.connection.saveData
      enabled=!manualOff&&!save&&!reduce.matches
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
  addEventListener('assemblyview',queue)
  // Only the transparent A–F rail moves. Reels stay fixed until the
  // document, a sheet, or the assembly view itself changes.
  addEventListener('scroll',event=>{
    if(!event.target.classList?.contains('part-rail'))queue()
  },{passive:true,capture:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',()=>{hidden=false;layout()})
  addEventListener('pagehide',()=>{hidden=true;for(const r of reels){finish(r);play(r,null)}})
  document.addEventListener('visibilitychange',layout)
  document.addEventListener('reviewchange',layout)
  layout()
})()
