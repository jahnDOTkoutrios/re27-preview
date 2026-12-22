(() => {
  const menu=document.querySelector('.chapters')
  const trigger=menu.querySelector('button'), shots=menu.querySelector('.shots')
  const thumb=trigger.querySelector('img'), name=trigger.querySelector('span')
  const links=[...shots.querySelectorAll('a')]
  const sections=links.map(link=>document.querySelector(link.hash))
  let current=-1, pending=false, opened=false
  function mark(i){shots.style.setProperty('--row',i)}
  function setOpen(value){
    opened=value
    trigger.setAttribute('aria-expanded',String(value))
    shots.inert=!value
    mark(current)
  }
  function update(){
    pending=false
    const i=sections.findLastIndex(section=>section.getBoundingClientRect().top<=innerHeight*.45)
    const shown=i>=0
    menu.classList.toggle('shown',shown)
    menu.inert=!shown
    if(!shown){if(opened)setOpen(false);return}
    if(i===current)return
    current=i
    links.forEach((link,j)=>{
      if(j===i)link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    })
    mark(i)
    thumb.src=links[i].querySelector('img').src
    name.textContent=links[i].textContent
    trigger.setAttribute('aria-label','Chapters · '+name.textContent)
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(update)}}
  trigger.onclick=()=>setOpen(!opened)
  trigger.onkeydown=e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      setOpen(true)
      links[current].focus()
    }
  }
  links.forEach((link,i)=>{
    link.onpointerenter=link.onfocus=()=>mark(i)
    link.onclick=()=>{
      const section=sections[i]
      if(section.id==='specifications')section.querySelector('details').open=true
      setOpen(false)
      const target=section.querySelector('h2,.model-head h3,summary')
      if(target.tagName!=='SUMMARY')target.tabIndex=-1
      target.focus({preventScroll:true})
    }
    link.onkeydown=e=>{
      const step={ArrowDown:1,ArrowUp:-1}[e.key]
      if(!step)return
      e.preventDefault()
      links[(i+step+links.length)%links.length].focus()
    }
  })
  shots.onpointerleave=()=>mark(current)
  menu.onfocusout=e=>{if(opened&&e.relatedTarget&&!menu.contains(e.relatedTarget))setOpen(false)}
  document.addEventListener('pointerdown',e=>{if(opened&&!menu.contains(e.target))setOpen(false)})
  document.addEventListener('keydown',e=>{
    if(opened&&e.key==='Escape'){setOpen(false);trigger.focus({preventScroll:true})}
  })
  document.addEventListener('reviewchange',()=>{if(opened)setOpen(false)})
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',queue)
  update()
})()
