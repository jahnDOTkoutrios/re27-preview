// Full Frame III and IV. Native scrolling drives the existing two image sequences.
// A stop is a camera centre on the final frame, in lens-to-base order.
(() => {
  const root=document.querySelector('[data-tour]')
  if(!root)return
  const find=s=>root.querySelector(s)
  const all=s=>[...root.querySelectorAll(s)]
  const bench=find('.bench'), model=find('.render'), viewport=find('.viewport')
  const slider=find('[data-pose]'), photo=find('.object')
  const index=find('.tour-index'), cards=all('.tour-card'), stops=all('[data-focus]')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const save=!!navigator.connection?.saveData
  const centers=[.13003,.33173,.41364,.552,.73775,.8967]
  const zooms=[2.25,3.05,3.2,2.2,2.65,2.8]
  const stopsAt=centers.map((_,i)=>.325+i*.11)
  // Preserve the original length of each inspection stop. IV extends the
  // track past the last one so the two motions have a separate beat.
  const relight=!!root.dataset?.return
  const duration=relight?1.38:1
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
  let target=overview, pose=overview, moving=0
  let width=0, height=0, maxZoom=1, visible=false
  function select(part){
    if(part===active)return
    const reverse=part<active
    const old=cards[active], next=cards[part]
    old?.setAttribute('aria-hidden','true')
    next?.setAttribute('aria-hidden','false')
    if(!reduce.matches){
      for(const card of cards)for(const a of card.getAnimations({subtree:true}))a.cancel()
      const direction=reverse?-1:1
      old?.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-16*direction)+'px'}],
        {duration:180,easing:'ease-out'})
      if(next)[...next.children].forEach((el,i)=>el.animate([
        {opacity:0,translate:'0 '+(22*direction)+'px'}, {opacity:1,translate:'0 0'}
      ],{duration:390,delay:82+32*i,easing:'cubic-bezier(.2,.78,.17,1)',fill:'backwards'}))
    }
    active=part
    root.classList.toggle('inspecting',active>=0)
    index.style.setProperty('--stop',Math.max(0,active))
    index.classList.toggle('selected',active>=0)
    stops.forEach((el,i)=>el.setAttribute('aria-pressed',String(active===i)))
  }
  function paint(){
    // Size the graphic itself to preserve the SVG's one-pixel non-scaling lines.
    const z=Math.min(maxZoom,pose.z)
    model.style.height=z*height+'px'
    model.style.top='calc(50% + '+(height*pose.y*z/pose.z)+'px)'
    const fade=clamp((z-1)*1.45)
    viewport.style.setProperty('--margin',fade*11+'%')
    viewport.style.setProperty('--fade',(.5+fade*30)+'%')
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
  function scrub(n,returning=false,power=0){
    if(relight){
      model.classList.toggle('seated',returning&&n===0)
      model.style.setProperty('--power',power)
      if(!!slider.dataset.returning!==returning){
        if(returning)slider.dataset.returning='true'
        else delete slider.dataset.returning
      }else if(+slider.value===n)return
    }else if(+slider.value===n)return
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
    const t=clamp(-top/travel)*duration
    if(relight&&t>1){
      // Come back to the closed pose in darkness. Allow a pause for the
      // last contact before the light rises, even when scrolling backwards.
      const joined=smooth((t-1.012)/.215)
      const power=smooth((t-1.25)/.078)
      scrub(Math.round(end*(1-joined)),true,power)
    }else scrub(Math.round(end*smooth(t/.24)))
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
    if(relight)model.style.setProperty('--power',0)
    if(target.z!==1||target.part!==-1)move(overview,true)
  }
  slider.addEventListener('input',takeOver)
  // The shared assembly handler distinguishes swipes from vertical scrolling.
  model.addEventListener('assemblydrag',takeOver)
  stops.forEach((button,i)=>{
    function visit(reset){
      const t=reset ? .25 : stopsAt[i]
      const {top,travel}=measure()
      // Go directly to the chosen stop instead of flashing through five captions.
      if(guided&&travel)scrollTo({top:scrollY+top+travel*t/duration,behavior:'instant'})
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
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(viewport)
  // Restore a full view if the connection drops and the fallback drawing appears.
  if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
    if(photo.hidden)move(overview)
  }).observe(photo,{attributes:true,attributeFilter:['hidden']})
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',resize)
  addEventListener('pageshow',resize)
  reduce.addEventListener('change',resize)
  resize()
})()
