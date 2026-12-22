const menu = document.querySelector('#menu')
const toggle = document.querySelector('#toggle')
function showMenu(open) {
  menu.hidden = !open
  toggle.setAttribute('aria-expanded', String(open))
  document.body.classList.toggle('menu-open',open)
  if(!open) toggle.focus({preventScroll:true})
  sync()
}
toggle.onclick = () => showMenu(menu.hidden)
menu.addEventListener('click',event=>{
  if(event.target.closest('a')) showMenu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.hidden) showMenu(false)
})
document.addEventListener('click',e=>{
  if(!menu.hidden&&!e.target.closest('#menu,#toggle')) showMenu(false)
})
document.addEventListener('focusin',e=>{
  if(!menu.hidden&&!e.target.closest('#menu,header')) {
    menu.hidden=true
    document.body.classList.remove('menu-open')
    toggle.setAttribute('aria-expanded','false')
    sync()
  }
})

const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const buttons=[...document.querySelectorAll('[data-motion]')]
const videos=[...document.querySelectorAll('video')]
const visible=new Set()
let paused=reduce.matches||!!navigator.connection?.saveData
let blocked=false, reviewing=false
document.addEventListener('reviewchange',e=>{reviewing=e.detail.open;sync()})
function sync(){
  for (const button of buttons) {
    const text=paused || blocked?'Play':'Pause'
    button.lastChild.textContent=text
    button.dataset.paused=String(paused||blocked)
    button.setAttribute('aria-label',text+' motion')
  }
  videos.forEach(v=>{
    if (reviewing||paused||blocked||!visible.has(v)||document.hidden||!menu.hidden) {
      v.pause()
      if (reduce.matches&&paused) v.classList.remove('playing')
      return
    }
    if(!v.src){
      const portrait=matchMedia('(max-width: 760px) and (orientation:portrait)').matches
      v.src=portrait?v.dataset.portrait:v.dataset.src
    }
    v.muted=true
    v.play().catch(e=>{
      if(e.name==='NotAllowedError'){blocked=true;sync()}
    })
  })
}
for(const video of videos){
  video.onplaying=()=>video.classList.add('playing')
  video.onerror=()=>{video.classList.remove('playing');video.closest('.opener,.cover')?.querySelector('button')?.setAttribute('hidden','')}
}
buttons.forEach(b=>b.onclick=()=>{
  paused=!(paused||blocked);blocked=false
  if(!menu.hidden) showMenu(false)
  else sync()
})
reduce.onchange=()=>{paused=reduce.matches;sync()}
document.addEventListener('visibilitychange',sync)
const observe=new IntersectionObserver(entries=>{
  for(const e of entries) e.isIntersecting?visible.add(e.target):visible.delete(e.target)
  sync()
},{threshold:0})
videos.forEach(v=>observe.observe(v))
sync()

const links = document.querySelectorAll('nav [data-id]')
const chapters = [...document.querySelectorAll('[data-chapter]')]
const panel = document.querySelector('header')
function markChapter(){
  const active=chapters.find(c=>c.getBoundingClientRect().bottom>80&&c.getBoundingClientRect().top<=80)
  links.forEach(l=>l.dataset.id===active?.id ? l.setAttribute('aria-current','location') : l.removeAttribute('aria-current'))
  panel.classList.toggle('scrolled',window.scrollY>40)
}
addEventListener('scroll',markChapter,{passive:true})
markChapter()

const dot=document.querySelector('.pointer')
const parts=document.querySelectorAll('.parts details')
parts.forEach((part,i)=>part.addEventListener('toggle',()=>{
  dot.hidden=![...parts].some(p=>p.open)
  if (part.open){
    dot.textContent=String.fromCharCode(65+i)
    dot.style.top=[10,31,44,60,78,91][i]+'%'
  }
}))
