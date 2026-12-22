(() => {
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
  const index=$('#directory'),trigger=$('#contents'),label=trigger.querySelector('span')
  const areas=all('[data-chapter]'), pictures=all('.picture')
  const shots=pictures.map(p=>({p,film:p.querySelector('video'),button:p.querySelector('button')}))
  const less=matchMedia('(prefers-reduced-motion:reduce)')
  let paused=less.matches||!!navigator.connection?.saveData,reviewing=false,waiting=false
  let chosen=null
  function play(){
    for(const {p,film,button} of shots){
      const on=p===chosen&&!paused&&!document.hidden&&!reviewing&&index.hidden
      button.textContent=on?'Pause':'Play'
      button.setAttribute('aria-label',(on?'Pause':'Play')+' shot '+(pictures.indexOf(p)+1))
      if(!on){film.pause();if(less.matches&&paused)film.classList.remove('running');continue}
      if(!film.src)film.src=film.dataset.src
      film.muted=true
      film.play().catch(e=>{if(e.name==='NotAllowedError'&&chosen===p){paused=true;play()}})
    }
  }
  for(const {p,film,button} of shots){
    film.onplaying=()=>film.classList.add('running')
    film.onerror=()=>{film.classList.remove('running');button.hidden=true}
    button.onclick=()=>{paused=p===chosen?!paused:false;chosen=p;play()}
  }
  function toggle(open){
    index.hidden=!open
    trigger.setAttribute('aria-expanded',String(open))
    play()
  }
  trigger.onclick=()=>toggle(index.hidden)
  index.onclick=e=>{if(e.target.closest('a'))toggle(false)}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!index.hidden){toggle(false);trigger.focus()}})
  for(const e of ['focusin','pointerdown'])document.addEventListener(e,event=>{
    if(!index.hidden&&!event.target.closest('.indexer'))toggle(false)
  })
  document.addEventListener('reviewchange',e=>{reviewing=e.detail.open;if(reviewing)index.hidden=true;toggle(!index.hidden)})
  function update(){
    waiting=false
    const h=innerHeight,chapter=areas.filter(b=>b.getBoundingClientRect().top<h*.32).at(-1)||areas[0]
    if(label.textContent!==chapter.dataset.chapter){
      label.textContent=chapter.dataset.chapter
      if(!less.matches)label.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:200})
    }
    let best=null,score=0
    for(const p of pictures){
      const rect=p.getBoundingClientRect()
      if(rect.bottom<0||rect.top>h)continue
      const visible=Math.min(rect.bottom,h)-Math.max(rect.top,0)
      const value=visible/rect.height-.5*Math.abs((rect.top+rect.bottom)/2-h*.5)/h
      if(value>score){score=value;best=p}
      if(p.parentNode.classList.contains('cover')){
        const start=innerWidth<=760?5:20
        const travel=less.matches?0:Math.min(1,Math.max(0,(100-rect.top)/(rect.height*.85)+.72))
        p.style.setProperty('--inset',(start*(1-travel)).toFixed(2)+'%')
      }
    }
    if(chosen!==best){chosen=best;play()}
  }
  function schedule(){if(!waiting){waiting=true;requestAnimationFrame(update)}}
  addEventListener('resize',schedule)
  addEventListener('scroll',schedule,{passive:true})
  less.onchange=()=>{paused=less.matches;play();update()}
  document.addEventListener('visibilitychange',play)
  document.fonts.ready.then(update)
  update()
})()
