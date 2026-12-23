// A small reflected light appears on the surface being touched. No canvas,
// tracking loop or continuous animation when the pointer is still.
(() => {
  const menu=document.querySelector('#menu .menu-inner')
  const dock=document.querySelector('.dock')
  const quiet=matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce)')
  const selector='.dock,.learn,.more-info,.splice,.choice,.figure-switch,.wire-view,.menu-inner,.tour-index button,.panel-bar button,.reserve'
  function light(el,event){
    const r=el.getBoundingClientRect()
    const x=event?event.clientX-r.left:r.width/2
    const y=event?event.clientY-r.top:r.height/2
    el.style.setProperty('--x',x+'px')
    el.style.setProperty('--y',y+'px')
  }
  function reflect(event){
    if(quiet.matches)return
    const el=event.target.closest(selector)
    if(!el||el===menu)return
    light(el,event.type==='keydown'?null:event)
    el.classList.remove('lit')
    void el.offsetWidth
    el.classList.add('lit')
  }
  document.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary)reflect(e)},{passive:true})
  document.addEventListener('keydown',e=>{if(!e.repeat&&['Enter',' '].includes(e.key))reflect(e)})
  document.addEventListener('animationend',e=>{if(e.animationName==='illuminate')e.target.classList.remove('lit')})
  function illuminate(e){
    if(quiet.matches)return
    const link=e.target.closest('button,a')
    if(link)light(menu,e)
    menu.style.setProperty('--lit',link?1:0)
  }
  menu.addEventListener('pointermove',illuminate,{passive:true})
  menu.addEventListener('pointerdown',illuminate,{passive:true})
  for(const event of ['pointerleave','pointercancel','touchend']){
    menu.addEventListener(event,()=>menu.style.setProperty('--lit',0),{passive:true})
  }
  // Carry the iiode name into the compact menu as it leaves the cover.
  const masthead=new IntersectionObserver(entries=>{
    const away=entries[0].intersectionRatio<.68
    document.body.classList.toggle('past-title',away)
    dock.querySelector('.menu-key').title=away?'Menu':''
  },{threshold:[0,.68,1]})
  masthead.observe(document.querySelector('.cover'))
})()
