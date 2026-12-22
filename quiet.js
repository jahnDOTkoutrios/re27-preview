(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const save=!!navigator.connection?.saveData
  const cover=document.querySelector('.cover'), windowPhoto=document.querySelector('.window')
  const words=cover.querySelector('h1')
  let paused=reduce.matches||save, review=false, pending=false
  const films=[...document.querySelectorAll('.film')].map(el=>{
    const video=el.querySelector('video'), control=el.querySelector('button')
    const state=playing=>{
      control.classList.toggle('playing',playing)
      control.setAttribute('aria-label',playing?'Pause film':'Play film')
    }
    video.onplaying=()=>{video.classList.add('loaded');state(true)}
    video.onpause=()=>state(false)
    video.onerror=()=>{video.classList.remove('loaded');control.hidden=true}
    control.onclick=()=>{paused=!video.paused;run(paused?null:video)}
    return {el,video}
  })
  function run(active){
    for(const {video} of films){
      if(video!==active||paused||review||document.hidden){
        if(!video.paused)video.pause()
      }else if(video.paused&&!video.error){
        const d=video.dataset
        if(!video.src)video.src=innerWidth<700&&d.portrait?d.portrait:d.src
        video.play().catch(e=>{if(e.name==='NotAllowedError')paused=true})
      }
    }
  }
  function layout(){
    pending=false
    const height=innerHeight
    let best=0,active=null
    for(const {el,video} of films){
      const b=el.getBoundingClientRect()
      const visible=Math.min(height,b.bottom)-Math.max(0,b.top)
      if(visible>Math.min(height,b.height)*.16&&visible>best){active=video;best=visible}
    }
    run(active)
    const y=Math.max(0,Math.min(1,-cover.getBoundingClientRect().top/cover.offsetHeight))
    document.body.classList.toggle('past-cover',y>.16)
    const t=reduce.matches?0:y
    words.style.opacity=String(Math.max(0,1-t*2.8))
    if(windowPhoto)windowPhoto.style.transform='scale('+(1+t*.65)+')'
  }
  function request(){if(!pending){pending=true;requestAnimationFrame(layout)}}
  addEventListener('scroll',request,{passive:true})
  addEventListener('resize',request)
  document.addEventListener('visibilitychange',layout)
  document.addEventListener('reviewchange',e=>{review=e.detail.open;layout()})
  reduce.addEventListener('change',()=>{paused=reduce.matches||save;layout()})
  const entering=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){
      entering.unobserve(e.target)
      if(!reduce.matches)e.target.animate([{opacity:0,transform:'translateY(19px)'},{opacity:1,transform:'translateY(0)'}],{duration:700,easing:'cubic-bezier(.19,.8,.21,1)'})
    }
  },{threshold:.12})
  for(const el of document.querySelectorAll('h2,.legend'))entering.observe(el)
  if(location.hash==='#specifications')document.querySelector('#specifications details').open=true
  layout()
})()
