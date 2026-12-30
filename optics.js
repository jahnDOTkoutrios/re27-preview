// A small reflection follows the surface being touched. Stop once it settles.
(() => {
  const menu=document.querySelector('#menu .menu-inner, #sections[data-rail]')
  const split=menu.closest('[data-rail]')
  const quiet=matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce)')
  const pair=document.querySelector('.nav-pair')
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
    if(!el||menu.contains(el)||el.matches('.dismiss'))return
    if(split&&el.matches('.dock,.has-film-glass'))return
    // The continuous hover already supplies the light on these surfaces.
    // A second flash on pointerdown would only appear as the dialog opens.
    if(pair&&el.matches('.learn,.reserve'))return
    light(el,event.type==='keydown'?null:event)
    el.classList.remove('lit')
    void el.offsetWidth
    el.classList.add('lit')
  }
  document.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary)reflect(e)},{passive:true})
  document.addEventListener('keydown',e=>{if(!e.repeat&&['Enter',' '].includes(e.key))reflect(e)})
  document.addEventListener('animationend',e=>{if(e.animationName==='illuminate')e.target.classList.remove('lit')})
  // Measure the joined surface once per pointer event. Crossing from the
  // icon to the title should not restart the reflection at a new origin.
  if(split){
    const keys=pair?'#menu nav a':'#menu nav a,.dock .menu-key,.dock .chapter-label,.dock .reserve'
    if(pair){
      const lens=pair.querySelector('[data-glass]')
      for(const key of [pair,...document.querySelectorAll('.learn')]){
        const face=key===pair?lens:key
        if(face?.hasAttribute('data-hover-glass'))continue
        const track=e=>{
          if(quiet.matches||e.pointerType==='touch')return
          face.style.setProperty('--ray',(e.clientX-key.getBoundingClientRect().left)+'px')
        }
        for(const type of ['pointerenter','pointermove'])key.addEventListener(type,track,{passive:true})
      }
    }
    document.addEventListener('pointermove',e=>{
      const key=e.target.closest(keys)
      if(!key||quiet.matches||key.classList.contains('has-film-glass'))return
      key.style.setProperty('--ray',(e.clientX-key.getBoundingClientRect().left)+'px')
    },{passive:true})
    return
  }
  // A quick reflection tracks the pointer. A broader pool of light follows
  // the text more slowly. Fractional coordinates survive the sheet opening.
  const axes=['--x','--y','--glint-x','--glint-y']
  let target,position,frame=0,last=0,exited=Infinity
  function paint(now){
    const dt=Math.min(64,Math.max(1,now-last))
    last=now
    let moving=false
    axes.forEach((key,i)=>{
      const delta=target[i]-position[i]
      if(Math.abs(delta)<.025)position[i]=target[i]
      else{
        position[i]+=delta*(1-Math.exp(-dt/(i<2?32:76)))
        moving=true
      }
      menu.style.setProperty(key,position[i].toFixed(2)+'%')
    })
    frame=moving?requestAnimationFrame(paint):0
  }
  function fade(){
    if(frame)cancelAnimationFrame(frame)
    frame=0
    exited=performance.now()
    menu.style.setProperty('--lit',0)
  }
  function illuminate(e){
    if(quiet.matches||e.isPrimary===false)return
    const link=e.target.closest('nav a')
    const keyboard=e.type==='focusin'
    if(keyboard&&!link?.matches(':focus-visible'))return
    if(!link&&e.target.closest('button'))return fade()
    const r=menu.getBoundingClientRect()
    if(!r.width||!r.height)return
    const row=link?.getBoundingClientRect()
    const x=100*((keyboard?row.left+row.width*.28:e.clientX)-r.left)/r.width
    const y=100*((keyboard?row.top+row.height*.5:e.clientY)-r.top)/r.height
    const u=row?100*(row.left+row.width*.3-r.left)/r.width:x
    const v=row?100*(row.top+row.height*.5-r.top)/r.height:y
    target=[x,y,.47*x+.53*u,.21*y+.79*v]
    // Fade in at the point of entry. Cross the gap between columns without
    // restarting the animation or illuminating an unrelated menu item.
    if(!position||performance.now()-exited>300)position=target.slice()
    exited=Infinity
    menu.style.setProperty('--lit',link ? (e.buttons ? 1 : .82) : .3)
    if(!frame){
      last=performance.now()
      frame=requestAnimationFrame(paint)
    }
  }
  for(const type of ['pointermove','pointerdown','pointerup','focusin']){
    menu.addEventListener(type,illuminate,{passive:true})
  }
  for(const type of ['pointerleave','pointercancel','touchend']){
    menu.addEventListener(type,fade,{passive:true})
  }
  menu.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget))fade()})
  menu.closest('dialog').addEventListener('close',fade)
  quiet.addEventListener('change',fade)
})()
