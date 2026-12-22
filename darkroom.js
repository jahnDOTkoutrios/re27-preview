(() => {
  const $ = s => document.querySelector(s)
  const all = s => [...document.querySelectorAll(s)]
  const directory = $('#directory'), menu = $('#contents'), name = menu.querySelector('span')
  const chapters = all('[data-chapter]')
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  const shots = all('.scene').map((el,i)=>({
    el,i,video:el.querySelector('video'),frame:el.querySelector('.plate'),play:el.querySelector('.play'),
    current:el.querySelector('.strip a[aria-current]'),failed:false
  }))
  let paused = reduced.matches || !!navigator.connection?.saveData
  let selected = null, archive = false, scheduled = false, prefer = null
  const enabled = shot => shot===selected && !paused && !shot.failed && !document.hidden && !archive && directory.hidden
  function show(shot,playing){
    shot.play.classList.toggle('playing',playing)
    shot.play.setAttribute('aria-label',(playing?'Pause':'Play')+' shot '+(shot.i+1))
  }
  function sync(){
    for(const s of shots){
      if(!enabled(s)){
        s.video.pause()
        show(s,false)
        if(reduced.matches && paused)s.video.classList.remove('running')
        continue
      }
      if(!s.video.src)s.video.src=s.video.dataset.src
      s.video.muted=true
      s.video.play().catch(err=>{
        if(!enabled(s)||err.name==='AbortError')return
        paused=true
        show(s,false)
      })
    }
  }
  for(const s of shots){
    s.video.onplaying=()=>{
      if(!enabled(s)){s.video.pause();return}
      s.video.classList.add('running')
      show(s,true)
    }
    s.video.onpause=()=>show(s,false)
    s.video.onerror=()=>{
      s.failed=true
      s.video.classList.remove('running')
      s.play.hidden=true
      s.current.style.removeProperty('--progress')
    }
    s.video.ontimeupdate=()=>{
      if(!reduced.matches && s.video.duration && enabled(s)){
        s.current.style.setProperty('--progress',String(s.video.currentTime/s.video.duration))
      }
    }
    s.play.onclick=()=>{
      paused=selected===s && !paused
      prefer=paused?null:s
      selected=s
      sync()
    }
  }

  function toggle(open){
    directory.hidden=!open
    menu.setAttribute('aria-expanded',String(open))
    sync()
  }
  menu.onclick=()=>toggle(directory.hidden)
  directory.onclick=e=>{if(e.target.closest('a'))toggle(false)}
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!directory.hidden){toggle(false);menu.focus()}
  })
  for(const type of ['focusin','pointerdown'])document.addEventListener(type,e=>{
    if(!directory.hidden&&!e.target.closest('.indexer'))toggle(false)
  })
  document.addEventListener('reviewchange',e=>{
    archive=e.detail.open
    if(archive&&!directory.hidden)toggle(false)
    else sync()
  })

  function update(){
    scheduled=false
    if(document.body?.matches('.dissolve'))document.dispatchEvent(new Event('re27tick'))
    const h=innerHeight
    const chapter=chapters.filter(el=>el.getBoundingClientRect().top<h*.34).at(-1)||chapters[0]
    if(name.textContent!==chapter.dataset.chapter){
      name.textContent=chapter.dataset.chapter
      if(!reduced.matches)name.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:200})
    }
    let winner=null,best=0
    for(const shot of shots){
      const r=shot.frame.getBoundingClientRect()
      const visible=Math.min(h,r.bottom)-Math.max(0,r.top)
      if(shot.el.inert||visible<20 || shot.failed){if(prefer===shot)prefer=null;continue}
      if(prefer===shot && visible<Math.min(h,r.height)*.18)prefer=null
      const score=visible/h+(selected === shot ? .05 : 0)+(prefer === shot ? .45 : 0)
      if(score>best){best=score;winner=shot}
    }
    if(selected!==winner){selected=winner;prefer=null;sync()}
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update)}}
  window.addEventListener('resize',schedule)
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('hashchange',()=>{prefer=null;schedule()})
  reduced.onchange=()=>{
    paused=reduced.matches
    if(paused)for(const s of shots)s.current.style.removeProperty('--progress')
    sync()
  }
  document.addEventListener('visibilitychange',sync)
  document.fonts.ready.then(schedule)
  update()
})()
