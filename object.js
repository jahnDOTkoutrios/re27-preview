(() => {
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
  const orb=$('.orb'), image=$('.orb img'), slider=$('.slide input'), mode=$('[data-mode]')
  const endpoints=all('.slide [data-frame]')
  const pins=all('.pins button'), parts=all('.part'), chapters=all('[data-chapter]')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const [source,release]=image.src.split('?')
  const base=source.slice(0,-8), frames=[]
  let value=0, frameId=0, drag, part=0, section=-1, beat=0, active
  let paused=reduced.matches||!!navigator.connection?.saveData, reviewing=false, visible=true
  function load(i){
    if(!frames[i]){
      const next=frames[i]=new Image()
      next.onload=()=>{if(value===i)image.src=next.src}
      next.src=base+String(i).padStart(3,'0')+'.webp'+(release?'?'+release:'')
    }
    return frames[i]
  }
  function warm(){
    if(navigator.connection?.saveData)return
    for(let i=0;i<=32;i++)load(i)
  }
  function mark(){
    const open=value===32
    $('.pins').hidden=!open
    $('.intro').hidden=open
    parts.forEach((p,i)=>{
      p.hidden=!open||part!==i
      pins[i].setAttribute('aria-pressed',String(part===i))
    })
    if(section<0)mode.textContent=open?'Assemble −':'Explore the parts +'
  }
  function render(n){
    value=Math.max(0,Math.min(32,Math.round(n)))
    const next=load(value)
    if(next.complete && next.naturalWidth)image.src=next.src
    slider.value=value
    slider.setAttribute('aria-valuetext',value===0?'Assembled':value===32?'Separated':Math.round(value/32*100)+'% separated')
    for(const button of endpoints)button.setAttribute('aria-pressed',String(value===Number(button.dataset.frame)))
    mark()
  }
  function move(target){
    cancelAnimationFrame(frameId)
    if(reduced.matches||navigator.connection?.saveData||value===target)return render(target)
    warm()
    const start=performance.now(), from=value
    function step(now){
      const t=Math.min(1,(now-start)/710)
      render(from+(target-from)*t*t*(3-2*t))
      if(t<1)frameId=requestAnimationFrame(step)
    }
    frameId=requestAnimationFrame(step)
  }
  endpoints.forEach(button=>button.onclick=()=>move(Number(button.dataset.frame)))
  slider.onpointerdown=()=>{cancelAnimationFrame(frameId);warm()}
  slider.oninput=()=>{cancelAnimationFrame(frameId);render(+slider.value)}
  orb.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return
    cancelAnimationFrame(frameId)
    warm()
    drag={x:e.clientX,from:value,id:e.pointerId}
    orb.setPointerCapture(e.pointerId)
  }
  orb.onpointermove=e=>{
    if(drag?.id===e.pointerId)render(drag.from+(e.clientX-drag.x)*32/(orb.offsetWidth*.42))
  }
  orb.onpointerup=e=>{
    if(!drag)return
    if(Math.abs(drag.x-e.clientX)<4)move(value===32?0:32)
    else if(value>27)move(32)
    else if(value<5)move(0)
    drag=null
  }
  orb.onpointercancel=orb.onlostpointercapture=()=>{drag=null}
  pins.forEach((pin,i)=>pin.onclick=()=>{part=i;mark()})

  const play=$('[data-play]'), videos=all('.screen video')
  function sync(){
    const running=!paused&&!reviewing&&!document.hidden&&visible
    play.textContent=paused?'Play':'Pause'
    play.hidden=beat===3
    for(const v of videos){
      if(v!==active||!running){
        v.pause()
        if(reduced.matches&&paused)v.classList.remove('ready')
      }else{
        if(!v.src)v.src=v.dataset.src
        v.muted=true
        v.play().catch(error=>{
          if(v===active&&error.name!=='AbortError'){paused=true;sync()}
        })
      }
    }
  }
  videos.forEach(v=>{
    v.onplaying=()=>v.classList.add('ready')
    v.onerror=()=>v.classList.remove('ready')
  })
  function select(index,n=0){
    section=index
    beat=n
    const film=index>=0
    $('.lamp').hidden=$('.slide').hidden=film
    $('.transport').hidden=!film
    all('[data-select]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    all('[data-beat]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===n)))
    chapters.forEach((c,i)=>{
      c.hidden=i!==index
      c.querySelectorAll('.take').forEach((take,j)=>take.hidden=j!==Math.min(2,n))
      c.querySelectorAll('.take .side').forEach(p=>p.hidden=n===3)
      c.querySelector('.proof').hidden=n!==3
    })
    active=film&&n!==3?videos[3*index+n]:null
    if(film)mode.textContent='Back to Re27 ×'
    else mark()
    sync()
  }
  all('[data-select]').forEach((button,i)=>button.onclick=()=>select(i===section?-1:i))
  all('[data-beat]').forEach((button,i)=>button.onclick=()=>select(section,i))
  all('[data-jump]').forEach(button=>button.onclick=()=>{
    const i=Number(button.dataset.jump)
    select(i)
    all('[data-select]')[i].focus()
  })
  play.onclick=()=>{paused=!paused;sync()}
  mode.onclick=()=>section>=0?select(-1):move(value===32?0:32)
  $('[data-inside]').onclick=()=>{select(-1);move(32);mode.focus()}
  all('[data-home]').forEach(button=>button.onclick=()=>{
    select(-1);move(0);$('.lamp').closest('main').scrollIntoView()
    $('[data-home]').focus({preventScroll:true})
  })
  reduced.onchange=()=>{paused=reduced.matches;sync()}
  document.addEventListener('reviewchange',e=>{reviewing=e.detail.open;sync()})
  document.addEventListener('visibilitychange',sync)
  document.addEventListener('keydown',e=>{
    if(reviewing||e.defaultPrevented||section<0||e.metaKey||e.altKey||e.ctrlKey)return
    if(e.key==='Escape'){select(-1);mode.focus()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();select(section,(beat+(e.key==='ArrowRight'?1:3))%4)
      all('[data-beat]')[beat].focus()
    }
  })
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;sync()
  },{threshold:.35}).observe($('main'))
})()
