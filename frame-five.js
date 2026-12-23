// The clear lens uses the same live film texture as the glass controls.
// Rest just above the centre of the flower and let a touch point at detail
// without taking over dragging, pinch zoom or native page scrolling.
(() => {
  const cover=document.querySelector('.cover')
  const lens=cover.querySelector('.loupe')
  const films=[...document.querySelectorAll('.film-track>.reel')]
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const still=matchMedia('(prefers-reduced-transparency: reduce)')
  const clamp=(value,low=0,high=1)=>Math.max(low,Math.min(high,value))
  let pointer=null,x,y,frame=0,time=0
  function queue(){if(!frame)frame=requestAnimationFrame(draw)}
  function draw(now){
    frame=0
    const dt=clamp(now-time,1,48)
    time=now
    if(reduce.matches){
      for(const film of films)film.style.removeProperty('--matte')
      cover.style.removeProperty('--drift')
      return
    }
    const rect=cover.getBoundingClientRect()
    const entries=films.map(film=>film.getBoundingClientRect().top-(parseFloat(getComputedStyle(film).top)||0))
    // Only the side masks move. The film keeps its natural framing and
    // the sticky transport has the viewport as its scroll container.
    for(const [i,top] of entries.entries()){
      if(top<=0&&films[i].style.getPropertyValue('--matte')==='0px')continue
      const p=clamp(top/innerHeight)
      const inset=+(p*p*(3-2*p)*innerWidth*.13).toFixed(2)+'px'
      if(films[i].style.getPropertyValue('--matte')!==inset)films[i].style.setProperty('--matte',inset)
    }
    if(rect.bottom<=0||rect.top>=innerHeight||document.hidden){pointer=null;return}
    const {width:w,height:h}=rect
    const drift=clamp(-rect.top,0,h)*.19
    cover.style.setProperty('--drift',drift+'px')
    if(still.matches||navigator.connection?.saveData)return
    const radius=lens.offsetWidth/2
    const tx=pointer ? clamp(pointer.x,radius,w-radius) : w*.5+Math.min(w*.16,h*.165)
    const ty=pointer ? clamp(pointer.y-rect.top,radius,h-radius) : h*.41+drift
    const f=1-Math.exp(-dt/(pointer?68:165))
    x=x===undefined?tx:x+(tx-x)*f
    y=y===undefined?ty:y+(ty-y)*f
    lens.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)'
    if(Math.hypot(tx-x,ty-y)>.08)queue()
  }
  function point(e){
    if(!e.isPrimary||reduce.matches||still.matches)return
    pointer={x:e.clientX,y:e.clientY}
    queue()
  }
  function rest(){pointer=null;queue()}
  for(const type of ['pointermove','pointerdown'])cover.addEventListener(type,point,{passive:true})
  for(const type of ['pointerleave','pointercancel'])cover.addEventListener(type,rest)
  cover.addEventListener('pointerup',e=>{if(e.pointerType==='touch')rest()})
  for(const type of ['scroll','resize','pageshow'])addEventListener(type,queue,{passive:true})
  for(const query of [reduce,still])query.addEventListener('change',rest)
  document.addEventListener('visibilitychange',rest)
  if(navigator.connection?.saveData)lens.hidden=true
  queue()
})()
