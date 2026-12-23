(() => {
  const dialog=document.querySelector('#inspection')
  const magnify=dialog.querySelector('.magnify')
  const pictures=[...magnify.querySelectorAll('img')]
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const notify=open=>document.dispatchEvent(new CustomEvent('reviewchange',{detail:{open}}))
  let part=0, zoom=false, origin=null, moved=false
  if(navigator.connection?.saveData)document.documentElement.classList.add('save-data')
  function enter(el,from=12){
    if(reduce.matches)return
    el.animate([{opacity:0,translate:from+'px 0'},{opacity:1,translate:'0 0'}],
      {duration:380,easing:'cubic-bezier(.2,.8,.2,1)'})
  }
  for(const study of document.querySelectorAll('.study')){
    const buttons=study.querySelectorAll('[data-part]'), text=study.querySelector('.part-text')
    for(const button of buttons)button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true')return
      const index=button.dataset.part
      for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
      for(const art of study.querySelectorAll('.line-art')){
        art.hidden=art.dataset.inspect!==index
        if(!art.hidden&&!document.querySelector('#linework'))enter(art,button===buttons[0]?-24:24)
      }
      text.textContent=pictures[index].dataset.copy
      enter(text,button===buttons[0]?-8:8)
    }
  }
  function enlarge(status){
    zoom=status
    magnify.setAttribute('aria-pressed',String(status))
    magnify.setAttribute('aria-label',status?'Reduce drawing':'Magnify drawing')
  }
  function select(n,direction=1){
    part=(n+pictures.length)%pictures.length
    enlarge(false)
    for(const [i,img] of pictures.entries())img.hidden=i!==part
    const current=pictures[part]
    current.loading='eager'
    dialog.querySelector('h2').textContent=current.dataset.title
    dialog.querySelector('p').textContent=current.dataset.copy
    if(dialog.open)enter(current,direction*26)
  }
  for(const b of document.querySelectorAll('[data-inspect]'))b.onclick=()=>{
    select(+b.dataset.inspect)
    dialog.showModal()
    notify(true)
  }
  const locate=dialog.querySelector('.locate')
  if(locate)locate.onclick=e=>{
    const spot=document.querySelectorAll('#exploded [data-focus]')[part]
    if(spot){
      e.preventDefault()
      dialog.close()
      spot.dispatchEvent(new CustomEvent('locatepart'))
      spot.focus({preventScroll:true})
      return
    }
    const entry=document.querySelectorAll('#exploded .part-list details')[part]
    dialog.close()
    // A previous manual scrub can have collapsed an already selected part.
    if(entry.open)document.querySelector('#exploded [data-frame="32"]').click()
    else entry.open=true
    entry.querySelector('summary').focus({preventScroll:true})
  }
  dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close()
  dialog.onclose=()=>notify(false)
  for(const b of dialog.querySelectorAll('[data-step]'))b.onclick=()=>select(part+Number(b.dataset.step),Number(b.dataset.step))
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      const sign=e.key==='ArrowRight'?1:-1
      select(part+sign,sign)
    }
  }
  function point(e){
    const r=magnify.getBoundingClientRect()
    const pct=n=>Math.min(100,Math.max(0,n*100))+'%'
    magnify.style.setProperty('--x',e.detail===0&&e.type==='click'?'50%':pct((e.clientX-r.left)/r.width))
    magnify.style.setProperty('--y',e.detail===0&&e.type==='click'?'50%':pct((e.clientY-r.top)/r.height))
  }
  magnify.onpointerdown=e=>{
    origin=[e.clientX,e.clientY]
    moved=false
    if(zoom)magnify.setPointerCapture(e.pointerId)
  }
  magnify.onpointermove=e=>{
    if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>6)moved=true
    if(zoom&&(origin||e.pointerType==='mouse'))point(e)
  }
  magnify.onpointerup=magnify.onpointercancel=()=>{origin=null}
  magnify.onclick=e=>{
    if(moved&&e.detail)return
    if(!zoom)point(e)
    enlarge(!zoom)
  }
  const printImages=[...document.querySelectorAll('.spec-figures img')]
  const ready=()=>Promise.allSettled(printImages.map(img=>{img.loading='eager';return img.decode()}))
  const print=document.querySelector('#print-sheet')
  if(print)print.onclick=async()=>{await ready();window.print()}
  addEventListener('beforeprint',ready)
})()
