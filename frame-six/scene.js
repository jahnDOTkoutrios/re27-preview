// Shared film transition, native rail and optional wide opening.
window.sceneRe27=function({trial,root,bench,model,skip,stops,index,dock,trace,partsMode,select,change,beginJoin,undoJoin,follow,current,busy,end,scrub,queue,resize,camera,revealLens}){
  const hero=document.querySelector('#top')
  const flower=!!trial.flower
  const lastFilm=flower&&document.querySelector('#assembly .film-track')
  const overview=trial.mode==='wide'||flower
  const railMode=!trial.spring&&(trial.mode==='rail'||overview), travel=trial.mode==='travel'
  const edges=trial.edgeScroll&&railMode
  const cards=document.querySelector('#versions')
  // In the long layouts the document can coast through the landing from
  // either side. The visible section and its separate A-F rail stay still.
  const runway=flower&&document.createElement('div')
  if(flower){
    runway.className='assembly-runway'
    root.before(runway)
    runway.append(root)
  }
  const edge=bottom=>{
    const bounds=runway.getBoundingClientRect()
    return scrollY+(bottom?bounds.bottom-root.offsetHeight:bounds.top)
  }
  let pageFrame=0,side=0
  let cameraAnimations=[]
  const clamp=v=>Math.max(0,Math.min(1,v))
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
  // A sheet can already be closed when Safari restores scroll and focus.
  // Ignore those transient offsets just as we do with a visible dialog.
  const dialog=()=>trial.cardReturn||document.body.classList.contains('section-trip')||document.querySelector('dialog[open],#sections.expanded')||(window.visualViewport?.scale||1)!==1
  const origin=()=>scrollY+root.getBoundingClientRect().top
  const traceStage=i=>trace?.('stage',Math.round(scrollY),i)
  const capture={capture:true,passive:false}
  let flightFrame=0
  let rail,stopHeight,point=0,phase=0,frame=0,last,engaged=false,tween=0
  let finger,tail=0,direction=0,savedPart=-1
  let join=null,runwayTrip=null
  let landing=false,filmAnimation,stageAnimation
  const html=document.documentElement
  const notify=()=>window.dispatchEvent(new Event('assemblyview'))
  function setFilm(visible){
    trial.film=visible
    html.classList.toggle('film-home',visible)
    hero.inert=!visible
    notify()
  }
  // Safari clips anything above document zero. Create real page space
  // there only during inspection. Counter-scroll in the same layout pass.
  // The lit bulb stays at zero to catch even a long flick from Editions.
  const roomMedia=matchMedia('(max-width:860px)')
  let narrowRoom=roomMedia.matches
  function room(on){
    if(travel||flower||html.classList.contains('part-room')===on)return
    narrowRoom=roomMedia.matches
    const before=root.getBoundingClientRect().top
    html.classList.toggle('part-room',on)
    const delta=root.getBoundingClientRect().top-before
    if(delta)scrollTo({top:Math.max(0,scrollY+delta),behavior:'instant'})
    trace?.('room',+on,Math.round(scrollY),Math.round(root.getBoundingClientRect().top))
  }
  function title(on){
    if(root.classList.contains('claim-ready')===on)return
    if(on)root.classList.remove('claim-cleared')
    root.classList.toggle('claim-ready',on)
    trace?.('claim',+on)
  }
  trial.settled=i=>title(i===0&&engaged&&!tween)
  trace?.('engine',trial.mode)
  function show(i){
    // Edge mode uses the real fractional rail offset. Only captions and
    // button states round to the nearest letter.
    if(edges&&i>=0&&i<=5&&!tween){
      follow(i)
      i=Math.round(i)
      if(i===savedPart)return
    }
    const showKeys=i>=0&&i<6
    root.classList.toggle('part-steps',showKeys)
    root.classList.toggle('assembly-pinned',showKeys)
    root.classList.toggle('inner-step',!railMode&&showKeys&&(i>0||!!trial.spring))
    skip.disabled=!showKeys
    partsMode(showKeys)
    if(i!==0)title(false)
    if(i===savedPart)return
    savedPart=i
    // The chapter layouts keep Editions beyond the lazy-load threshold.
    // Warm the photos during the last parts, including a direct skip to lit.
    if(i>=4&&cards){
      for(const image of cards.querySelectorAll('img[loading="lazy"]')){
        image.loading='eager'
        image.decode().catch(()=>{}) // A failed decode must not block navigation.
      }
    }
    traceStage(i)
    if(i===6&&(current()===5||edges&&current()>=0))join=beginJoin()
    else if(i<0)select(-1)
    else if(i!==current())change(i===6?-1:i,!(i===0&&current()<0))
    if(i===0&&!busy()&&engaged&&!tween)title(true)
  }
  function report(){
    trace?.('view',root.getBoundingClientRect().top,bench.offsetHeight,camera(),busy()||!!frame||!!tween,true)
  }
  // The return sequence has its own reversible clock, as in the campaign.
  const joinMs=trial.sequence?1120:edges?920:window.re27Reassembly.duration
  function finish(now){
    frame=0
    const toLight=point===6
    const duration=join?(toLight?joinMs:trial.sequence?-890:-720):(toLight?1280:-570)
    phase=clamp(phase+Math.max(0,now-last)/duration)
    last=now
    // Consume the remaining sticky distance while the bulb reassembles.
    // The next scroll then moves the visible row from its very first pixel.
    if(runwayTrip){
      const {from,to,begin}=runwayTrip
      if(!toLight||dialog())runwayTrip=null
      else{
        const t=smooth((phase-begin)/(1-begin))
        scrollTo({top:from+(to-from)*t,behavior:'instant'})
        if(phase===1)runwayTrip=null
      }
    }
    const u=join?phase:clamp((phase*1280-280)/735)
    if(join){
      // Give the pullback a slight lead, then ease into the socket.
      // The camera, part spacing and light all sample the same clock.
      join(edges&&toLight?phase+.12*phase*(1-phase):phase)
      // A native scroll callback can run in the same frame as this tick.
      // Zero elapsed time is a valid first sample, not a completed reversal.
      if(toLight?phase===1:phase===0)join=null
    }else{
      const power=smooth((phase*1280-1029)/210)
      scrub(end*(1-u*(.15+.6*u+.25*u*u)),phase>0,power)
    }
    if(toLight&&phase===1){
      // The next downward tick belongs to the page. Otherwise steady
      // wheel clicks keep renewing the join's 125 ms hold indefinitely.
      if(edges&&direction>0)direction=0
      room(false)
    }
    root.classList.toggle('show-message',phase===1)
    root.classList.toggle('lighting',phase>0&&phase<1)
    if(!toLight&&u===0&&savedPart!==point)show(point)
    if(toLight?phase<1:phase>0)frame=requestAnimationFrame(finish)
    else trace?.('settled',point)
    report()
  }
  function choose(i,source){
    if(i<0||i>6)return
    if(i<6)room(true)
    if(flower&&i===6&&point!==6&&phase<1){
      coast=0
      const to=Math.floor(edge(true))
      if(to>scrollY+1)runwayTrip={from:scrollY,to,begin:phase}
    }
    if(i!==point)trace?.('hold',i,source)
    point=i
    if(i===6||phase>0||frame){
      if(i===6)show(6)
      if(!frame){last=performance.now();frame=requestAnimationFrame(finish)}
    }else show(i)
    report()
  }
  // One page movement after the light. No document-wide snap points.
  // Let the browser own vertical scrolling again once the row arrives.
  let wheelAt=0,wheelDelta=0
  function blockPage(e){
    if(e.type==='wheel'&&e.deltaY){
      wheelAt=performance.now()
      wheelDelta=e.deltaY
    }
    if(e.cancelable&&!e.ctrlKey&&(!e.touches||e.touches.length===1))e.preventDefault()
  }
  // A trackpad flick can outlive the snap and switch targets from the lamp
  // to a card. Follow only that stream, even after the row has landed.
  function containShopFlick(){
    const gap=120
    if(wheelDelta<=0||performance.now()-wheelAt>=gap)return
    const stream=new AbortController()
    const options={capture:true,signal:stream.signal}
    let timer
    function release(){clearTimeout(timer);stream.abort()}
    function expire(){clearTimeout(timer);timer=setTimeout(release,gap)}
    window.addEventListener('wheel',e=>{
      const now=performance.now(),dy=e.deltaY
      // Sideways-only ticks can occur between the final vertical deltas.
      // Leave them alone without ending the vertical gesture.
      if(!dy)return
      // Let a reversal, renewed push or discrete mouse wheel through.
      if(now-wheelAt>=gap||e.ctrlKey||e.metaKey||e.shiftKey||e.deltaMode||
        dy<0||Math.abs(e.deltaX)>Math.max(4,dy)||dy>wheelDelta*1.5+2||dy===wheelDelta&&dy>=40)return release()
      if(e.cancelable)e.preventDefault()
      e.stopPropagation()
      wheelDelta=dy
      wheelAt=now
      expire()
    },{...options,passive:false})
    for(const type of ['touchstart','pointerdown','keydown','pagehide']){
      window.addEventListener(type,release,{...options,passive:true})
    }
    expire()
  }
  function endPage(){
    pageFrame=0
    root.classList.remove('page-moving')
    for(const type of ['wheel','touchmove'])window.removeEventListener(type,blockPage,capture)
  }
  function pageTo(goal,name,duration=670,start=scrollY){
    const from=performance.now()
    approach=coast=0
    clearTimeout(restTimer)
    root.classList.add('page-moving')
    for(const type of ['wheel','touchmove'])window.addEventListener(type,blockPage,capture)
    trace?.('pageSnap',name,Math.round(start),Math.round(goal))
    // Scroll the document itself. Translating main also changes the scroll
    // range, so the scrollbar would jump and then resize under the gesture.
    const shop=name==='editions'
    let previous=scrollY,changed=from
    if(shop){
      wheelDelta=0
      scrollTo({top:goal,behavior:'smooth'})
    }
    function tick(now){
      if(dialog()){endPage();return}
      if(shop){
        // Release at the real landing, or if the browser interrupted the trip.
        if(scrollY!==previous){previous=scrollY;changed=now}
        if(Math.abs(scrollY-goal)>1&&now-changed<160){
          pageFrame=requestAnimationFrame(tick)
          return
        }
      }else{
        const t=clamp((now-from)/duration)
        const ease=1-(1-t)**3*(1+3*t)
        scrollTo({top:start+(goal-start)*ease,behavior:'instant'})
        if(t<1){pageFrame=requestAnimationFrame(tick);return}
      }
      endPage()
      if(shop)containShopFlick()
      trace?.('pageRest',name,Math.round(scrollY))
      sync()
    }
    pageFrame=requestAnimationFrame(tick)
  }
  function cardsInset(){
    const height=bench.offsetHeight
    return Math.max(0,Math.min(height*.10,(height-86-cards.offsetHeight)/2))
  }
  function cardsGoal(){
    return scrollY+cards.getBoundingClientRect().top-cardsInset()
  }
  // Keep the dropdown and the last swipe aligned, including after rotation.
  if(flower&&cards){
    const alignCards=()=>{cards.style.scrollMarginTop=cardsInset()+'px'}
    alignCards()
    const measureCards=new ResizeObserver(alignCards)
    measureCards.observe(cards)
    measureCards.observe(bench)
  }
  function advancePage(){
    pageTo(cardsGoal(),'editions')
  }
  // Both layouts share the same entrance and anchored zoom.
  const iris=trial.sequence?.useIris
  const elastic=edges&&trial.sequence&&!flower&&!iris&&new URLSearchParams(location.search).get('entrySnap')!=='classic'
  const slideInMs=iris?570:760,zoomInMs=iris?280:490,zoomOutMs=iris?160:420
  // Follow the actual compositor clock. Showing the controls must not
  // interrupt the camera animation or start a second move to A.
  let cueFrame=0,pendingTap=null
  function cueLens(flight,zoomStart){
    function cue(){
      if(cameraAnimations[0]!==flight)return
      if((flight.currentTime??0)<zoomStart+65){
        cueFrame=requestAnimationFrame(cue)
        return
      }
      cueFrame=0
      select(0)
      show(0)
      title(true)
      trace?.('lensUI',Math.round(flight.currentTime),zoomStart)
    }
    cueFrame=requestAnimationFrame(cue)
  }
  let previousTop,stackSince=0,approach=0,coast=0,restTimer,touching=false
  // A partial approach can finish once the browser is really at rest.
  // Never start an ease under a finger or during native deceleration.
  function atRest(){
    clearTimeout(restTimer)
    if(touching||pageFrame||dialog())return
    coast=0
    if(trial.crossing)return
    const top=root.getBoundingClientRect().top
    // Only finish a partial approach from the film above. From Editions
    // the document scrolls freely right up to the lit bulb, as in Campaign.
    if(approach<0&&side===-1&&top>1.5&&top<=bench.offsetHeight*.48){
      pageTo(edge(false),'stack',Math.min(380,165+top*.6))
    }
    approach=0
  }
  function scheduleRest(){
    clearTimeout(restTimer)
    if(!touching)restTimer=setTimeout(atRest,115)
  }
  if(flower){
    // Some web views emit scrollend between two wheel ticks. Use the
    // same short idle check for momentum, wheel and touch input.
    addEventListener('touchstart',()=>{
      touching=true
      clearTimeout(restTimer)
    },{passive:true,capture:true})
    for(const type of ['touchend','touchcancel'])addEventListener(type,e=>{
      touching=!!e.touches.length
      if(!touching&&approach)scheduleRest()
    },{passive:true,capture:true})
  }
  function followPage(){
    if(pageFrame||dialog())return
    // Only an unusually long fling can exhaust the sticky travel. Stop
    // it once inside the stationary portion, before the far side appears.
    const entering=coast||(side&&Math.abs(previousTop)<bench.offsetHeight*1.7?side:0)
    if(entering){
      const bounds=runway.getBoundingClientRect()
      const left=entering<0?bounds.bottom-root.offsetHeight:-bounds.top
      if(left<bench.offsetHeight*.55){
        coast=0
        trace?.('coastStop',Math.round(left))
        const stop=left>2?scrollY+entering:scrollY+bounds.top+(bounds.height-root.offsetHeight)/2
        scrollTo({top:stop,behavior:'instant'})
      }
    }
    sync()
    scheduleRest()
  }
  function resetAbove(){
    side=-1;engaged=landing=false
    runwayTrip=null
    cancelAnimationFrame(frame);frame=phase=point=0
    root.classList.remove('in-scene','lighting','show-message')
    show(-1)
    rail.scrollTop=0
    scrub(end)
    change(-2,false)
  }
  function staggerStack(){
    if(root.classList.contains('stack-arrival'))return
    stackSince=performance.now()
    root.classList.add('stack-arrival')
  }
  function flowerZoom(forward){
    if(tween)return
    if(forward)staggerStack()
    else show(-1)
    engaged=false
    trial.crossing=true
    root.classList.add('wide-view','in-scene')
    for(const type of ['wheel','touchmove'])window.addEventListener(type,blockPage,capture)
    // Fast arrivals can overlap the last pieces with the first zoom.
    const hold=forward?Math.max(0,245-(performance.now()-stackSince)):0
    const duration=hold+(forward?zoomInMs:315)
    const motion={duration,fill:'both',direction:forward?'normal':'reverse'}
    cameraAnimations=revealLens(motion,hold/duration)
    const flight=cameraAnimations[0]
    if(forward)cueLens(flight,hold)
    tween=1
    trace?.('overview',+forward)
    flight.onfinish=()=>{
      if(cameraAnimations[0]!==flight)return
      change(forward?0:-2,false)
      completeEntrance()
      trace?.('overview',+!forward)
      side=0
      savedPart=-1
      if(forward){
        engaged=true
        direction=1;tail=performance.now()
        show(0)
      }else{
        root.classList.remove('in-scene')
        previousTop=0
        const start=edge(false)
        pageTo(Math.max(0,start-lastFilm.offsetHeight),'assembly',470,start)
      }
    }
  }
  function sync(){
    if(travel||trial.crossing||pageFrame||dialog())return
    let top=root.getBoundingClientRect().top
    // Rotating an iPad can add or remove the safe-area spacer. Keep
    // the pinned assembly at the same rail position across that change.
    if(narrowRoom!==roomMedia.matches){
      narrowRoom=roomMedia.matches
      if(edges&&engaged&&html.classList.contains('part-room')&&Math.abs(top)>1.5){
        scrollTo({top:Math.max(0,scrollY+top),behavior:'instant'})
        top=root.getBoundingClientRect().top
      }
    }
    if(flower){
      const delta=previousTop===undefined?0:top-previousTop
      previousTop=top
      if(Math.abs(delta)>.1)approach=Math.sign(delta)===Math.sign(top)?0:Math.sign(delta)
      if(top>1.5){
        if(side!==-1)resetAbove()
        if(top>=bench.offsetHeight)root.classList.remove('stack-arrival')
        if(approach<0&&top<bench.offsetHeight*.91)staggerStack()
        return
      }
      if(top< -1.5){
        root.classList.remove('stack-arrival')
        side=1
      }else{
        if(side){
          coast=side
          direction=-side;tail=performance.now()
          trace?.('land',side,Math.round(scrollY))
        }
        side=approach=0
        if(!engaged&&!landing&&point===0)return flowerZoom(true)
      }
    }
    // Only a deliberate reverse at A can show the film. Negative scroll
    // offsets from rubber-banding still belong to the lit landing.
    if(top < -1.5){
      if(trial.film)setFilm(false)
      if(engaged){
        engaged=false
        root.classList.remove('in-scene')
        show(-1)
      }
      if(phase!==1){
        runwayTrip=null
        cancelAnimationFrame(frame);frame=0
        join=null;point=6;phase=1
        change(-1,false);scrub(0,true,1)
        root.classList.add('show-message')
        root.classList.remove('lighting')
        if(rail)rail.scrollTop=6*stopHeight
      }
      room(false)
      landing=true
      return
    }
    if(trial.film||engaged)return
    engaged=true
    root.classList.add('in-scene')
    if(landing){
      // Wheel inertia can keep sending events to the newly revealed
      // lamp. A new touch or a fresh wheel gesture may reopen it.
      direction=-1;tail=performance.now()
      trial.coastIn?.()
      trace?.('reentry',Math.round(scrollY),point,Math.round(rail?.scrollTop||0))
      landing=false
    }
    if(point!==6)room(true)
    show(point)
    report()
  }
  function glide(forward){
    // Transfer the exact preview displacement into the normal WAAPI path.
    const lead=pull?.px||0
    resetPull()
    room(true)
    if(overview){
      root.classList.add('wide-view')
      if(forward)change(-2,false)
    }
    const pin=bench.parentElement
    // Freeze both distances for the whole gesture. The film must clear
    // the space above Safari's viewport. Only the film travels that far.
    const filmHeight=hero.querySelector('.reel').offsetHeight
    const clearance=html.classList.contains('part-room')?Math.ceil(Math.max(0,scrollY)):0
    const filmRun=filmHeight+clearance
    const screenHeight=window.visualViewport?.height||bench.offsetHeight
    const stageRun=Math.min(hero.offsetHeight,Math.round(screenHeight))
    // Keep the stagger and zoom on the same timeline, with independent lengths.
    const slideMs=forward?(overview?slideInMs:893):580
    const zoomMs=forward?zoomInMs:zoomOutMs
    const duration=overview?slideMs+zoomMs:(forward?980:645)
    const easing=forward?'cubic-bezier(.42,0,.14,1)':'cubic-bezier(.55,0,.22,1)'
    trace?.('intro',forward?'start':'return',filmHeight,filmRun,stageRun)
    trial.crossing=true
    hero.classList.add('in-transit')
    root.classList.add(forward?'intro-in':'intro-out')
    if(!forward){
      engaged=false
      root.classList.remove('in-scene')
      show(-1)
    }
    // Use the same compositor timeline for the outgoing film and incoming
    // artwork. The film clears the status bar before either layer retires.
    const offset=px=>({transform:'translate3d(0,'+px+'px,0)'})
    // In 11 the stack is a pose along the path, never a scroll stop.
    // Finish the slide before scaling so the rim is stationary.
    const slideEnd=slideMs/duration
    const motion={duration,fill:'both',direction:forward?'normal':'reverse'}
    const path=(from,to)=>overview?[
      {...offset(from),easing},{...offset(to),offset:slideEnd},offset(to)
    ]:[{...offset(from),easing},offset(to)]
    if(iris){
      filmAnimation=trial.sequence.iris(hero,motion,slideEnd)
    }else{
      // On phones the film can overlap the empty area above the entering lens.
      // Clear the extra toolbar bleed during the zoom, after the image has
      // left the screen. The rail itself and both resting poses stay put.
      const compact = overview && trial.sequence && matchMedia('(max-width:700px) and (orientation:portrait)').matches
      const filmPath = path(forward?-lead:0,-filmRun)
      if (compact) {
        filmPath[1] = {...offset(-filmHeight),offset:slideEnd,easing:'ease-out'}
      }
      filmAnimation=hero.animate(filmPath,motion)
      // Bring the desktop lens into the film's trailing space. Both
      // directions meet the same stationary rim before the zoom.
      const desktop = overview && trial.sequence && matchMedia('(min-width:861px) and (orientation:landscape)').matches
      const startRun = compact ? stageRun*.86 : desktop ? stageRun*.82 : stageRun
      stageAnimation=pin.animate(path(startRun,forward?0:lead),motion)
    }
    setFilm(!forward)
    const flight=filmAnimation
    tween=1
    if(overview){
      trace?.('overview',forward?1:0)
      cameraAnimations=revealLens(motion,slideEnd)
      if(iris)cameraAnimations.push(hero.querySelector('h1').animate(
        [{opacity:1},{opacity:0,offset:.22},{opacity:0}],motion))
      if(forward)cueLens(cameraAnimations[0],slideMs)
    }
    const done=()=>{
      if(filmAnimation!==flight)return
      if(overview){
        change(forward?0:-2,false)
        trace?.('overview',forward?0:1)
      }
      if(!forward)room(false)
      trace?.('clearance',Math.round(hero.getBoundingClientRect().bottom),Math.round(bench.getBoundingClientRect().top))
      completeEntrance()
      sync()
      notify()
      trace?.('intro','done',Math.round(scrollY))
    }
    flight.onfinish=done
  }
  function completeEntrance(){
    const target=pendingTap
    cancel()
    if(target!==null)requestAnimationFrame(()=>{
      if(engaged&&!tween&&!dialog()&&point===0)visit(target)
    })
  }
  function cancel(){
    pendingTap=null
    cancelAnimationFrame(cueFrame)
    cueFrame=0
    if(flower&&tween){
      root.classList.remove('stack-arrival')
      for(const type of ['wheel','touchmove'])window.removeEventListener(type,blockPage,capture)
    }
    for(const animation of cameraAnimations)animation.cancel()
    cameraAnimations=[]
    if(travel)cancelAnimationFrame(tween)
    filmAnimation?.cancel()
    stageAnimation?.cancel()
    filmAnimation=stageAnimation=null
    tween=0
    trial.crossing=false
    root.classList.remove('intro-in','intro-out','wide-view')
    hero.classList.remove('in-transit')
  }
  function fly(forward){
    if(tween)return
    if(!travel)return glide(forward)
    const start=scrollY,goal=forward?Math.ceil(origin()):0
    const t0=performance.now(),duration=forward?790:610
    trace?.('intro',forward?'start':'return',Math.round(start),goal)
    trial.crossing=true
    hero.classList.add('in-transit')
    root.classList.add(forward?'intro-in':'intro-out')

    function tick(now){
      if(dialog()){cancel();return}
      const u=clamp((now-t0)/duration)
      const f=1-(1-u)**3*(1+3*u)
      scrollTo({top:start+(goal-start)*f,behavior:'instant'})
      if(u<1){tween=requestAnimationFrame(tick);return}
      if(forward)root.classList.add('at-lens')
      cancel()
      queue()
      trace?.('intro','done',Math.round(scrollY))
    }
    tween=requestAnimationFrame(tick)
  }
  function action(dir){
    if(tween||pageFrame)return 'wait'
    if(trial.film)return dir>0?'film':''
    if(!travel&&!engaged)return ''
    if(edges){
      // Native rail movement needs no page measurements between the ends.
      let next=''
      if(frame)next='wait'
      else if(point===6)next=dir<0?'undo':''
      else if(dir<0&&rail.scrollTop<=.5)next='back'
      else if(dir>0&&rail.scrollTop>=5*stopHeight-1.5)next='join'
      return next&&root.getBoundingClientRect().top>=-1.5?next:''
    }
    const top=root.getBoundingClientRect().top
    if(travel&&top>1.5)return dir>0?'film':''
    if(top< -1.5&&!(travel&&current()===0&&dir<0))return ''
    if((travel?current():point)===0&&dir<0)return busy()?'wait':flower?'previous':'back'
    if(travel)return ''
    if(point===6&&dir>0)return phase===1?(cards?'advance':''):'wait'
    if(trial.spring)return frame?'wait':'step'
    if(railMode)return point===6&&phase===1&&dir<0?'undo':''
    if(busy()&&point!==6||point!==6&&frame)return 'wait'
    return 'step'
  }
  function execute(a,dir,source){
    if(a==='film'||a==='back')fly(a==='film')
    else if(a==='advance')advancePage()
    else if(a==='previous')flowerZoom(false)
    else if(a==='join')choose(6,source)
    else if(a==='undo')visit(5)
    else if(a==='step')choose(point+dir,source)
    else if(a==='wait')trace?.('blocked',travel?current():point,source)
  }
  // Preview the boundary on the outgoing compositor layer. Page position,
  // film playback, the camera and the A-F rail stay at their resting state.
  const pullRange=1.5 // Scale the distance for both steady pulls and quick flicks.
  let pull=null,releaseTimer=0,returnFrame=0
  function resetPull(){
    if(!pull)return
    clearTimeout(releaseTimer)
    cancelAnimationFrame(returnFrame)
    releaseTimer=returnFrame=0
    pull.node.style.translate=''
    pull=null
  }
  function releasePull(){
    if(!pull)return
    const {node,dir,px}=pull
    const start=performance.now()
    clearTimeout(releaseTimer)
    cancelAnimationFrame(returnFrame)
    function settle(now){
      const t=clamp((now-start)/285)
      if(t===1||dialog()){resetPull();return}
      pull.px=px*(1-t)**3*(1+3*t)
      node.style.translate='0 '+(-dir*pull.px)+'px'
      returnFrame=requestAnimationFrame(settle)
    }
    returnFrame=requestAnimationFrame(settle)
  }
  function preview(dir,distance,touch){
    const now=performance.now()
    if(!pull){
      const limit=pullRange*Math.min(138,Math.max(80,innerHeight*(touch ? .115 : .14)))
      pull={dir,node:dir>0?hero:bench.parentElement,limit,start:now,amount:0,px:0}
    }
    clearTimeout(releaseTimer)
    if(returnFrame){
      cancelAnimationFrame(returnFrame)
      returnFrame=0
      // Recover the pull distance from the resisted position on re-grab.
      pull.amount=2*pull.px/(.8+Math.sqrt(.64-.96*pull.px/pull.limit))
      pull.start=now
    }
    pull.amount=touch?distance:pull.amount+distance
    const ratio=clamp(pull.amount/pull.limit)
    pull.px=pull.limit*ratio*(.8-.24*ratio)
    pull.node.style.translate='0 '+(-dir*pull.px)+'px'
    if(!touch)releaseTimer=setTimeout(releasePull,125)
    return ratio===1||(!touch&&now-pull.start<85&&pull.amount>=Math.max(68*pullRange,.7*pull.limit))
  }
  if(elastic)for(const ev of ['resize','blur','pagehide','re27sectiontrip','reviewchange']){
    // The section and dialog events are dispatched on document without bubbling.
    addEventListener(ev,()=>{if(pull){resetPull();finger=null}},true)
  }
  // A wheel stream can stay latched to the exhausted inner rail even
  // after it loses pointer events. Give native page scrolling first refusal.
  let wheelExit=0
  function cancelWheelExit(){
    clearTimeout(wheelExit)
    wheelExit=0
  }
  function lampReady(){
    return edges&&cards&&engaged&&point===6&&phase===1&&!frame&&!pageFrame&&
      !tween&&!trial.film&&!trial.crossing&&!dialog()
  }
  function watchWheelExit(){
    if(wheelExit)return
    const y=scrollY
    wheelExit=setTimeout(()=>{
      wheelExit=0
      if(scrollY===y&&lampReady()&&Math.abs(root.getBoundingClientRect().top)<=1.5)advancePage()
    },110)
  }
  if(edges)for(const type of ['touchstart','pointerdown','keydown','pagehide','hashchange','scroll']){
    window.addEventListener(type,cancelWheelExit,{passive:true})
  }
  let panTime=-Infinity,panDelta=0
  function wheel(e){
    if(e.deltaY<0)cancelWheelExit()
    if(e.ctrlKey||e.shiftKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||dialog())return
    const dir=Math.sign(e.deltaY),now=performance.now()
    if(dir>0&&lampReady()){
      direction=0
      if(!e.defaultPrevented)watchWheelExit()
      return
    }
    const a=action(dir)
    if(pull&&(dir!==pull.dir||!a))resetPull()
    // Let native momentum come to rest at A or F. A new push may
    // leave either end immediately, even before the wheel goes quiet.
    const coasting=edges&&(a==='back'||a==='join')&&!e.deltaMode&&now-panTime<125&&
      Math.sign(panDelta)===dir&&Math.abs(e.deltaY)<Math.abs(panDelta)*1.5+2&&
      !(panDelta===e.deltaY&&Math.abs(panDelta)>=(a==='join'?4:40))
    const residual=direction===dir&&now-tail<125
    if(edges&&(!a||coasting)){panTime=now;panDelta=e.deltaY}
    if(!a&&!residual){direction=0;return}
    if(!e.cancelable)return
    e.preventDefault();e.stopPropagation()
    if(coasting)return
    if(elastic&&!residual&&(a==='film'||a==='back')){
      const unit=e.deltaMode===2?innerHeight:e.deltaMode===1?16:1
      if(!preview(dir,Math.abs(e.deltaY)*unit,false))return
    }
    tail=now;direction=dir
    if(!residual)execute(a,dir,'wheel')
  }
  let exitCheck=0
  function start(e){
    clearTimeout(exitCheck)
    resetPull()
    if(!travel)direction=0
    if(e.touches.length!==1||dialog()||e.target.closest?.('button,a,input,select,textarea,#study-tools')){finger=null;return}
    const p=e.touches[0]
    // Only retain a release candidate within the last few poses of F.
    // The F caption itself becomes active half a component earlier.
    const gap=edges&&engaged&&stopHeight&&!trial.film&&!frame&&point<6
      ? Math.max(0,5*stopHeight-rail.scrollTop) : Infinity
    finger={id:p.identifier,x:p.clientX,y:p.clientY,time:performance.now(),taken:false,
      baseGap:gap<=Math.min(18,stopHeight/48)?gap:null,
      fromLamp:edges&&point===6&&engaged&&!trial.film&&!pageFrame&&!tween,
      locked:!!tween||!!pageFrame||(!travel&&!railMode&&point!==6&&busy())}
  }
  function drag(e){
    if(!finger||finger.native||e.touches.length!==1||e.touches[0].identifier!==finger.id||!e.cancelable)return
    if(finger.taken){e.preventDefault();e.stopPropagation();return}
    const p=e.touches[0],dy=finger.y-p.clientY,dx=finger.x-p.clientX
    if(pull&&dy*pull.dir<=0){resetPull();finger=null;return}
    if(Math.abs(dy)<3||Math.abs(dy)<=Math.abs(dx))return
    const dir=Math.sign(dy)
    const a=finger.locked?'wait':action(dir)
    if(!a){
      resetPull()
      if(finger.fromLamp||finger.baseGap!=null)finger.native=true
      else finger=null
      return
    }
    e.preventDefault();e.stopPropagation()
    if(elastic&&(a==='film'||a==='back')){
      if(!preview(dir,Math.abs(dy),true))return
      finger.taken=true
      execute(a,dir,'touch')
      return
    }
    const edgeSwipe=flower&&(a==='previous'||a==='undo')
    if(Math.abs(dy)<(a==='film'||edgeSwipe?5:18))return
    finger.taken=true
    execute(a,dir,'touch')
  }
  // A swipe can straddle the last frame of the join. WebKit cannot
  // resume a pan whose first touchmove was cancelled. Allow native
  // scrolling to start before recovering a swipe that went nowhere.
  function checkLampExit(e){
    if(!finger?.fromLamp||!cards||e.type!=='touchend'||e.touches.length||phase!==1)return
    const p=e.changedTouches[0]
    if(!p||p.identifier!==finger.id||finger.y-p.clientY<Math.max(44,1.25*Math.abs(p.clientX-finger.x)))return
    const y=scrollY
    exitCheck=setTimeout(()=>{
      if(scrollY!==y||!engaged||point!==6||phase!==1||frame||pageFrame||tween||trial.film||dialog())return
      if(Math.abs(root.getBoundingClientRect().top)<1.5)advancePage()
    },100)
  }
  // WebKit can commit a pan to the rail before the threshold is met.
  // At the end of the rail that pan cannot move anything. Recover it
  // only on release, after accounting for the last pixels travelled.
  function finishTouch(e){
    if(finger?.baseGap!=null&&!finger.locked&&!finger.taken&&e.type==='touchend'&&!e.touches.length){
      const p=e.changedTouches[0]
      if(p&&p.identifier===finger.id&&finger.y-p.clientY>=Math.max(18+finger.baseGap,1.25*Math.abs(p.clientX-finger.x))&&
        !dialog()&&action(1)==='join')execute('join',1,'touch')
    }
    checkLampExit(e)
    if(pull&&finger&&!finger.taken){
      const {dir,amount,limit}=pull
      const dt=performance.now()-finger.time
      const a=dir>0?'film':'back'
      if(e.type==='touchend'&&!dialog()&&dt<145&&amount>=Math.max(limit*.45,dt*.55*pullRange)&&action(dir)===a)
        execute(a,dir,'touch')
      else releasePull()
    }
    finger=null
  }
  if(trial.bindGestures)trial.bindGestures({hero,root,model,action,execute,dialog,trace})
  else for(const node of flower?[root]:[hero,root]){
    node.addEventListener('wheel',wheel,capture)
    node.addEventListener('touchstart',start,{capture:true,passive:true})
    node.addEventListener('touchmove',drag,capture)
    for(const ev of ['touchend','touchcancel'])node.addEventListener(ev,finishTouch,{capture:true,passive:true})
  }
  addEventListener('keydown',e=>{
    if(dialog()||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,button,select,a'))return
    const dir=['PageUp','ArrowUp'].includes(e.key)||e.key===' '&&e.shiftKey?-1:['PageDown','ArrowDown',' '].includes(e.key)?1:0
    if(!dir)return
    resetPull()
    const a=action(dir)
    if(a){e.preventDefault();execute(a,dir,'key')}
    else if(edges&&engaged&&point<6){
      e.preventDefault()
      rail.scrollBy({top:dir*(e.key.startsWith('Arrow')?40:stopHeight),behavior:'smooth'})
    }else if(railMode&&engaged&&point+dir>=0&&point+dir<=6){e.preventDefault();visit(point+dir)}
  })
  addEventListener('pagehide',()=>{cancelAnimationFrame(pageFrame);endPage();cancel()})
  if(travel)return
  // A transition can finish while a sheet is open, when sync() is suspended.
  trial.syncScene=sync
  if(!flower)hero.inert=!trial.film
  trial.arrive=(dest,replay=false)=>{
    stopFlight()
    resetPull()
    if(flower){
      runwayTrip=null
      coast=approach=0;previousTop=undefined
      if(tween)cancel()
      if(dest===root){
        side=0
        phase=point=0
        cancelAnimationFrame(frame);frame=0
        rail.scrollTop=0
        root.classList.remove('show-message','lighting')
        scrub(end)
        change(-2,false)
        savedPart=-1;engaged=landing=false
      }else side=0
      sync()
      return
    }
    if(dest!==hero&&dest!==root)return
    if(tween)cancel()
    if(dest===hero&&trial.film)return
    if(dest===root&&trial.film)return glide(true)
    if(point!==0){
      cancelAnimationFrame(frame);frame=0
      join=null;point=phase=0
      if(rail)rail.scrollTop=0
      root.classList.remove('show-message','lighting')
      scrub(end)
      change(0,false)
    }
    savedPart=-1
    engaged=false
    // A footer replay is already covered by a fade. Restore the hero
    // directly so its first frame never exposes the assembly underneath.
    if(dest===hero&&replay){
      // The next entrance starts at the film, not from the Editions side.
      landing=false
      tail=direction=0
      root.classList.remove('in-scene')
      room(false)
      setFilm(true)
      change(-2,false)
    }else if(dest===hero)glide(false)
    else sync()
  }
  addEventListener('hashchange',event=>{
    // Back restores the page under a card, even if a fresh gesture released
    // its scroll hold before the asynchronous hashchange arrived.
    if(html.hasAttribute('data-open-cards')&&/^#(order|light-notes|material-notes|assembly-notes|downloads)$/.test(new URL(event.oldURL).hash))return
    if(flower)side=0
    if(location.hash==='#top')trial.arrive(hero)
    else if(location.hash==='#exploded')trial.arrive(root)
  })
  // The transparent native scroll surface contains only snap positions.
  // Artwork is a sibling, so the scrollport cannot crop it at either edge.
  if(railMode){
    rail=document.createElement('div')
    rail.className='part-rail'
    rail.setAttribute('aria-hidden','true')
    rail.tabIndex=-1
    const intervals=edges?5:6
    for(let i=0;i<=intervals;i++)rail.append(document.createElement('div'))
    root.append(rail)
    const measure=()=>{
      stopHeight=(rail.scrollHeight-rail.clientHeight)/intervals
      if(stopHeight)rail.scrollTop=point*stopHeight
    }
    measure()
    new ResizeObserver(measure).observe(rail)
    // A full pullback from the material viewer can start in Specifications.
    // Seat both the document and its native rail under the opaque viewer.
    if(edges&&!flower&&trial.sequence)trial.returnToPart=i=>{
      if(!Number.isInteger(i)||i<0||i>intervals)return false
      stopFlight()
      resetPull()
      cancelWheelExit()
      if(tween)cancel()
      if(pageFrame){cancelAnimationFrame(pageFrame);endPage()}
      cancelAnimationFrame(frame)
      frame=phase=tail=direction=0
      landing=false
      join=null
      if(trial.film)setFilm(false)
      root.classList.remove('show-message','lighting')
      root.classList.add('in-scene')
      engaged=true
      room(true)
      scrollTo({top:origin(),behavior:'instant'})
      point=i
      measure()
      scrub(end)
      savedPart=-1
      show(point)
      const url=new URL(location.href)
      url.hash=root.id
      url.searchParams.set('part',stops[i].querySelector('span').textContent)
      history.replaceState(history.state,'',url)
      return true
    }
    let timer
    rail.addEventListener('scroll',()=>{
      if(flightFrame||!engaged||tween||!stopHeight)return
      const x=rail.scrollTop/stopHeight
      trace?.('rail',Math.round(rail.scrollTop),Math.round(x*100)/100)
      if(edges){
        if(frame||point===6||dialog())return
        point=Math.max(0,Math.min(5,x))
        show(point)
      }else if(Math.abs(point-x)>.52)choose(Math.round(x),'native')
      if(trace){
        clearTimeout(timer)
        timer=setTimeout(()=>trace('railEnd',point,Math.round(rail.scrollTop)),140)
      }
    },{passive:true})
  }
  // A-F taps have a different clock from free scrolling. Keep the native
  // rail at the actual pose so a gesture can take over without a jump.
  function stopFlight(){
    cancelAnimationFrame(flightFrame)
    flightFrame=0
  }
  if(edges&&trial.sequence?.travelTo){
    for(const event of ['wheel','touchstart','pointerdown','keydown','pagehide']){
      window.addEventListener(event,stopFlight,{capture:true,passive:true})
    }
    document.addEventListener('visibilitychange',stopFlight)
  }
  function flyTo(i){
    const advance=trial.sequence?.travelTo?.(i)
    if(!advance)return false
    const tick=now=>{
      if(!engaged||tween||frame||dialog()||trial.film||point===6)return stopFlight()
      const next=advance(now)
      if(next!==point||next===i){
        point=next
        rail.scrollTop=next*stopHeight
        show(next)
      }
      flightFrame=point===i?0:requestAnimationFrame(tick)
    }
    flightFrame=requestAnimationFrame(tick)
    return true
  }
  function visit(i){
    stopFlight()
    resetPull()
    if(overview&&tween){
      // Only explicit controls can request the next move during the zoom.
      if(root.classList.contains('claim-ready'))pendingTap=i
      return
    }
    trace?.('jump',i)
    if(edges&&i<6){
      if(point<6){
        if(engaged&&!frame&&flyTo(i))return
        rail.scrollTo({top:i*stopHeight,behavior:'smooth'})
        return
      }
      join=undoJoin()
    }
    if(rail)rail.scrollTo({top:i*stopHeight,behavior:'instant'})
    choose(i,'tap')
  }
  stops.forEach((key,i)=>{
    key.addEventListener('click',()=>visit(i))
    key.addEventListener('locatepart',()=>visit(i))
    key.addEventListener('keydown',e=>{
      const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
      if(!dir)return
      e.preventDefault()
      const next=(i+dir+6)%6
      stops[next].focus({preventScroll:true})
      visit(next)
    })
  })
  skip.addEventListener('click',()=>visit(6))
  model.onpointerdown=model.onpointermove=model.onpointerup=null
  addEventListener('scroll',flower?followPage:sync,{passive:true})
  addEventListener('pageshow',sync)
  new ResizeObserver(()=>{
    resize()
    sync()
    if(edges&&engaged&&point<6&&!tween&&!frame)follow(point)
  }).observe(bench)
  new MutationObserver(()=>{
    if(document.body.classList.contains('section-trip')){
      side=approach=coast=0;previousTop=undefined;tail=0
      clearTimeout(restTimer)
      if(flower&&tween)cancel()
    }
    sync()
  }).observe(document.body,{attributes:true,attributeFilter:['class']})
  sync()
}
