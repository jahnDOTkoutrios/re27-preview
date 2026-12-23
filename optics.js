// A small reflected light appears on the surface being touched. No canvas,
// tracking loop or continuous animation when the pointer is still.
(() => {
  const menu=document.querySelector('#menu .menu-inner')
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
    if(!el||el===menu||el.matches('.dismiss'))return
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
    const link=e.target.closest('nav a')
    if(link){
      const bounds=link.getBoundingClientRect()
      // Temper small movements. The two highlights follow the row and
      // drift towards one another as the pointer crosses the curved glass.
      const r=menu.getBoundingClientRect()
      const u=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))
      menu.style.setProperty('--glint-x',(u*100).toFixed(2)+'%')
      menu.style.setProperty('--glint-y',(bounds.top+bounds.height/2-r.top).toFixed(1)+'px')
    }
    menu.style.setProperty('--lit',link?1:0)
  }
  menu.addEventListener('pointermove',illuminate,{passive:true})
  menu.addEventListener('pointerdown',illuminate,{passive:true})
  for(const event of ['pointerleave','pointercancel','touchend','focusout']){
    menu.addEventListener(event,()=>menu.style.setProperty('--lit',0),{passive:true})
  }
})()
