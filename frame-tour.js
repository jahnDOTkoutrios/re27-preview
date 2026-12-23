// Full Frame III. Native scrolling drives the existing two image sequences.
// A stop is a camera centre on the final frame, in lens-to-base order.
(() => {
  const root=document.querySelector('[data-tour]')
  if(!root)return
  const find=s=>root.querySelector(s)
  const all=s=>[...root.querySelectorAll(s)]
  const bench=find('.bench'), model=find('.render'), viewport=find('.viewport')
  const slider=find('.travel input'), photo=find('.object'), modes=find('.wire-view')
  const index=find('.tour-index'), cards=all('.tour-card'), stops=all('[data-focus]')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const save=!!navigator.connection?.saveData
  const centers=[.13003,.33173,.41364,.552,.73775,.8967]
  const zooms=[2.25,3.05,3.2,2.2,2.65,2.8]
  const stopsAt=centers.map((_,i)=>.325+i*.11)
  const end=Number(slider.max)
  const clamp=x=>Math.max(0,Math.min(x,1))
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
  const mix=(from,to,p)=>from+(to-from)*p
  const overview={z:1,y:0,part:-1}
  const cameras=centers.map((center,i)=>({z:zooms[i],y:(.5-center)*zooms[i],part:i}))
  function camera(t){
    let from=overview
    for(let i=0;i<=cameras.length;i++){
      const to=cameras[i]||overview
      const start=i?stopsAt[i-1]+.025:.26
      const finish=i===cameras.length ? .985 : stopsAt[i]-.008
      if(t<finish){
        const f=smooth((t-start)/(finish-start))
        return {z:mix(from.z,to.z,f),y:mix(from.y,to.y,f),part:f<.44?from.part:to.part}
      }
      from=to
    }
    return overview
  }

  let guided=false, manual=null, internal=false, active=-1, scheduled=0
  let target=overview, pose=overview, moving=0, split=null, comparing=false
  let width=0, height=0, maxZoom=1, visible=false
  function select(part){
    if(part===active)return
    const reverse=part<active
    const old=cards[active+1], next=cards[part+1]
    old.setAttribute('aria-hidden','true')
    next.setAttribute('aria-hidden','false')
    if(!reduce.matches){
      for(const card of cards)for(const a of card.getAnimations({subtree:true}))a.cancel()
      const direction=reverse?-1:1
      old.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-16*direction)+'px'}],
        {duration:180,easing:'ease-out'})
      ;[...next.children].forEach((el,i)=>el.animate([
        {opacity:0,translate:'0 '+(22*direction)+'px'}, {opacity:1,translate:'0 0'}
      ],{duration:390,delay:82+32*i,easing:'cubic-bezier(.2,.78,.17,1)',fill:'backwards'}))
    }
    active=part
    index.style.setProperty('--stop',Math.max(0,active))
    index.classList.toggle('selected',active>=0)
    stops.forEach((el,i)=>el.setAttribute('aria-pressed',String(active===i)))
  }
  function align(){
    if(!comparing||!split)return
    const pct=Number(split.value)
    viewport.style.setProperty('--split',pct+'%')
    // Clip in image coordinates. The handle stays still during a camera move.
    const offset=(pct/100-.5)*width
    model.style.setProperty('--cut',offset+'px')
    split.setAttribute('aria-valuetext',pct+'% solid, '+(100-pct)+'% outline')
  }
  function paint(){
    // Size the graphic itself to preserve the SVG's one-pixel non-scaling lines.
    const z=Math.min(maxZoom,pose.z)
    model.style.height=z*height+'px'
    model.style.top='calc(50% + '+(height*pose.y*z/pose.z)+'px)'
    const fade=clamp((z-1)*1.45)
    viewport.style.setProperty('--margin',fade*11+'%')
    viewport.style.setProperty('--fade',(.5+fade*30)+'%')
    align()
  }
  function move(to,animate=false){
    target=to
    select(to.part)
    if(moving)cancelAnimationFrame(moving)
    moving=0
    if(!animate||reduce.matches||!visible){
      pose=target
      paint()
      return
    }
    const origin=pose, start=performance.now()
    function step(now){
      const f=1-Math.pow(1-clamp((now-start)/530),4)
      pose={z:mix(origin.z,target.z,f),y:mix(origin.y,target.y,f)}
      paint()
      moving=f<1?requestAnimationFrame(step):0
    }
    moving=requestAnimationFrame(step)
  }
  function scrub(n){
    if(+slider.value===n)return
    internal=true
    slider.value=n
    slider.dispatchEvent(new Event('input'))
    internal=false
  }
  function measure(){
    const rect=root.getBoundingClientRect()
    return {top:rect.top,travel:rect.height-bench.offsetHeight,bottom:rect.bottom}
  }
  function read(){
    scheduled=0
    const {top,travel,bottom}=measure()
    visible=top<innerHeight&&bottom>0
    document.body.classList.toggle('in-tour',top<innerHeight*.48&&bottom>innerHeight*.55)
    if(!visible){manual=null;return}
    if(!guided||!travel||photo.hidden)return
    if(manual!==null&&Math.abs(scrollY-manual)<48)return
    const resume=manual!==null
    manual=null
    const t=clamp(-top/travel)
    scrub(Math.round(end*smooth(t/.24)))
    const view=camera(t)
    if(target.z!==view.z||target.y!==view.y||target.part!==view.part)move(view,resume)
  }
  function queue(){if(!scheduled)scheduled=requestAnimationFrame(read)}
  function resize(){
    guided=!reduce.matches&&!save&&innerHeight>=590
    root.classList.toggle('guided',guided)
    width=viewport.clientWidth
    height=Math.min(viewport.clientHeight,width*1.84)
    maxZoom=Math.max(1,width/(height*.19))
    paint()
    queue()
  }
  function takeOver(){
    if(internal)return
    manual=scrollY
    if(target.z!==1||target.part!==-1)move(overview,true)
  }
  slider.addEventListener('input',takeOver)
  for(const b of all('[data-frame]'))b.addEventListener('click',takeOver)
  // A vertical pan over the bulb should not cancel a close-up.
  let pointer=null
  model.addEventListener('pointerdown',e=>{pointer=e.clientX})
  model.addEventListener('pointermove',e=>{
    if(pointer===null||Math.abs(e.clientX-pointer)<4)return
    pointer=null
    takeOver()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    model.addEventListener(type,()=>{pointer=null})
  }
  stops.forEach((button,i)=>{
    function visit(reset){
      const t=reset ? .25 : stopsAt[i]
      const {top,travel}=measure()
      // Go directly to the chosen stop instead of flashing through five captions.
      if(guided&&travel)scrollTo({top:scrollY+top+travel*t,behavior:'instant'})
      else if(top>100||top< -100)bench.scrollIntoView({behavior:'instant',block:'start'})
      manual=scrollY
      if(photo.hidden)select(reset?-1:i)
      else{
        scrub(end)
        move(reset?overview:cameras[i],true)
      }
    }
    button.addEventListener('click',()=>visit(active===i))
    button.addEventListener('locatepart',()=>visit(false))
    button.addEventListener('keydown',e=>{
      const dir={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key]
      if(!dir)return
      e.preventDefault()
      const next=stops[(i+dir+stops.length)%stops.length]
      next.focus({preventScroll:true})
      next.click()
    })
  })
  if(modes){
    const [solid,outline]=modes.querySelectorAll('button')
    const hint=find('.for-scroll'), simpleHint=find('.by-hand')
    const normal=hint.textContent, simple=simpleHint.textContent
    const compare=document.createElement('button')
    compare.textContent='Compare'
    compare.type='button'
    compare.setAttribute('aria-pressed','false')
    outline.before(compare)
    const divider=document.createElement('div')
    divider.className='divider'
    divider.hidden=true
    divider.innerHTML='<i></i><input type="range" min="0" max="100" value="50" aria-label="Compare solid and outline">'
    viewport.append(divider)
    split=divider.querySelector('input')
    split.addEventListener('input',align)
    function set(state){
      comparing=state
      hint.textContent=state?'Drag the line to compare. Scroll to follow each part.':normal
      simpleHint.textContent=state?'Drag the line to compare, or choose a part.':simple
      divider.hidden=!state
      viewport.classList.toggle('split',state)
      modes.classList.toggle('comparing',state)
      compare.setAttribute('aria-pressed',String(state))
      if(state){
        outline.setAttribute('aria-pressed','false')
        align()
      }
    }
    for(const b of [solid,outline])b.addEventListener('click',()=>set(false))
    compare.onclick=()=>{
      if(comparing){split.value=50;align();return}
      outline.click()
      set(true)
    }
    // If the sequence fails to load, release the split and show the shared fallback.
    new MutationObserver((_,observer)=>{
      if(modes.isConnected)return
      set(false)
      move(overview)
      observer.disconnect()
    }).observe(modes.parentElement,{childList:true})
    if(new URLSearchParams(location.search).get('view')==='compare')compare.click()
  }
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',resize)
  addEventListener('pageshow',resize)
  reduce.addEventListener('change',resize)
  resize()
})()
