// Reuse the plotted outlines already embedded for the specification sheet.
// Leave the server-rendered drawing and its caption in place without motion.
(() => {
  const drawings=document.querySelector('#linework').content.querySelectorAll('svg')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const connection=navigator.connection
  // Keep the full rotation for inline studies. Each card only traces its
  // own parts, starting with the same drawing as its static fallback.
  const cardDrawings={
    'light-notes':[0,1],      // Lens, LED board
    'material-notes':[3],     // Aluminium heatsink
    'assembly-notes':[5,4,2]  // E27 base, driver, control board
  }
  const allDrawings=Array.from(drawings.keys())
  for(const figure of document.querySelectorAll('[data-plates]')){
    const sheet=figure.closest('dialog')
    const sequence=cardDrawings[sheet?.id]??allDrawings
    const ink=figure.querySelector('.plate-ink')
    const keys=figure.querySelectorAll('.plate-key>div')
    let index=Number(figure.dataset.plates),visible=false,current=null,timer,running=false

    function show(next){
      const art=drawings[next].cloneNode(true)
      art.classList.add('draw')
      if(current&&next!==index){
        const previous=current
        const fade=previous.animate([{opacity:1},{opacity:0}],{duration:200,fill:'forwards'})
        fade.onfinish=()=>previous.remove()
        ink.append(art)
      }else ink.replaceChildren(art)
      keys[index].setAttribute('aria-hidden','true')
      keys[next].setAttribute('aria-hidden','false')
      current=art
      index=next
    }
    function schedule(advance=false){
      clearTimeout(timer)
      const still=reduce.matches||connection?.saveData
      const open=document.querySelector('dialog[open]')
      const play=visible&&!still&&!document.hidden&&(!open||sheet===open)
      figure.classList.toggle('cycling',play)
      if(still&&current)current.classList.remove('draw')
      const resume=play&&!running
      running=play
      if(!play)return
      if(resume)show(index)
      else if(advance===true)show(sequence[(sequence.indexOf(index)+1)%sequence.length])
      if(sequence.length>1)timer=setTimeout(()=>schedule(true),4800)
    }
    const observer=new IntersectionObserver(entries=>{
      const entry=entries.at(-1)
      visible=entry.isIntersecting&&entry.intersectionRatio>=.12
      schedule()
    },{threshold:.12})
    observer.observe(figure)
    document.addEventListener('visibilitychange',schedule)
    document.addEventListener('reviewchange',schedule)
    reduce.addEventListener('change',schedule)
    connection?.addEventListener?.('change',schedule)
  }
})()
