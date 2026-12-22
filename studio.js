(() => {
  const $ = query => document.querySelector(query)
  const all = query => [...document.querySelectorAll(query)]
  const atlas = document.body.classList.contains('atlas')
  const scenes = all('.scene')
  const nav = all('[data-nav]')
  const bar = $('.bar')
  const menu = $('#index')
  const choice = $('.open-map')
  const less = matchMedia('(prefers-reduced-motion: reduce)')
  const cache = new Map()
  let paused = less.matches || !!navigator.connection?.saveData
  let reviewing = false, active = null, pending = false

  function sync() {
    for (const scene of scenes) {
      const {video,button}=cache.get(scene)
      const play = !paused && scene === active && !menu.open && !reviewing && !document.hidden
      button.dataset.playing=String(play)
      button.textContent=play?'Pause':'Play'
      button.setAttribute('aria-label',button.textContent+' '+scene.querySelector('.slug').textContent)
      if(!play) {
        video.pause()
        if (less.matches && paused) video.classList.remove('playing')
      } else {
        if(!video.src) video.src=video.dataset.src
        video.muted=true
        if(video.paused) video.play().catch(error=>{
          if(error.name==='NotAllowedError' && scene===active) { paused=true;sync() }
        })
      }
    }
  }
  function choose(scene){
    if(active===scene)return
    active=scene
    if(scene) scene.classList.add('play-in')
    sync()
  }
  for(const scene of scenes) {
    const video=scene.querySelector('video'), button=scene.querySelector('[data-play]')
    cache.set(scene,{video,button})
    video.onplaying=()=>video.classList.add('playing')
    video.onerror=()=>{video.classList.remove('playing');button.hidden=true}
    button.onclick=()=>{
      paused=scene===active?!paused:false
      if(scene!==active)choose(scene)
      else sync()
    }
    if(atlas) {
      scene.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')choose(scene)})
      scene.addEventListener('focusin',e=>{if(e.target!==button)choose(scene)})
    }
  }
  function update(){
    pending=false
    const limit=bar.offsetHeight+(innerWidth<=800?44:0)
    const bounds=scenes.map(el=>el.getBoundingClientRect())
    const height=innerHeight
    const score=rect=>Math.max(0,Math.min(rect.bottom,height)-Math.max(rect.top,limit))
    const best=Math.max(...bounds.map(score))
    const index=best>24?bounds.findIndex(r=>score(r)===best):-1
    if(!(atlas && active && score(bounds[scenes.indexOf(active)])>64)) choose(scenes[index]||null)
    bar.classList.toggle('ink',atlas||!bounds.some(r=>r.top<limit/2 && r.bottom>limit/2))
    const page=all('[data-section]').filter(el=>el.getBoundingClientRect().top<limit+36).at(-1)
    const onPage=page && page.getBoundingClientRect().bottom>limit
    nav.forEach((a,i)=>{
      const current=onPage && i===Number(page.dataset.section)
      if(current)a.setAttribute('aria-current','location')
      else a.removeAttribute('aria-current')
      a.style.setProperty('--progress',current ? (Number(page.dataset.shot)%3+1)/3 || 1 : 0)
    })
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  less.onchange=()=>{paused=less.matches;sync()}
  document.addEventListener('visibilitychange',sync)
  document.addEventListener('reviewchange',event=>{reviewing=event.detail.open;sync()})

  const note=$('.map-note')
  function hint(scene){
    const copy=scene.querySelector('.scene-copy').lastElementChild.textContent
    if(note.textContent===copy)return
    note.textContent=copy
    if(!less.matches)note.animate([{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:210})
  }
  function open(){
    if(menu.open)return
    hint(active||scenes[0])
    menu.showModal()
    menu.scrollTop=0
    sync()
  }
  choice.onclick=open
  $('.map-top button').onclick=()=>menu.close()
  menu.addEventListener('click',event=>{
    if(event.target.closest('a')||event.target===menu&&event.clientY>menu.getBoundingClientRect().bottom)menu.close()
  })
  menu.onclose=()=>{
    if(location.hash==='#index')history.replaceState(null,'',location.pathname+location.search)
    sync()
  }
  for(const a of all('.map-shots a')) {
    const preview=()=>hint(scenes[Number(a.dataset.shot)])
    a.onpointerenter=a.onfocus=preview
  }
  const onHash=()=>{
    if(location.hash==='#index')open()
    else if(menu.open)menu.close()
    const jump=scenes.find(el=>'#'+el.id===location.hash)
    if(jump)choose(jump)
    schedule()
  }
  addEventListener('hashchange',onHash)
  sync();update();onHash()
})()
