(() => {
  const view = document.documentElement.dataset.view
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const narrow = matchMedia('(max-width:760px),(max-aspect-ratio:10/11)')
  const show = document.querySelector('.show')
  const header = show.querySelector('.exhibition')
  const pictures = show.querySelector('.pictures')
  const works = [...pictures.querySelectorAll('.work')]
  const name = work => work.querySelector('figcaption span:last-child').textContent
  const clamp = n => Math.max(0, Math.min(1, n))
  const loop = (i, count) => (i + count) % count

  // Use D to compare the same chapter, including the last two sections.
  const studies = document.querySelectorAll('#rev-drawer [data-study]')
  const menus = document.querySelectorAll('#rev-drawer [data-menu-study]')
  const nav = new URLSearchParams(location.search).get('nav') || '0'
  // Vary one thing at a time. Retain both the chapter and the other choice.
  for (const link of menus) {
    const url = new URL(link.href)
    url.searchParams.set('view',view)
    link.classList.toggle('current-menu',link.dataset.menuStudy === nav)
    link.href = url.href
  }
  for (const link of studies) {
    if (nav !== '0') {
      const url = new URL(link.href)
      url.searchParams.set('nav',nav)
      link.href = url.href
    }
    if (link.dataset.study === view) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
  document.addEventListener('reviewchange', e => {
    if (!e.detail.open) return
    const part = document.querySelector('#sections [aria-current]')?.hash
    for (const link of studies) link.hash = part || '#collaborations'
    for (const link of menus) link.hash = part === '#exploded' ? '#top' : part || '#top'
  })

  function horizontalKeys(e, index, count, choose) {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[e.key]
    if (next == null || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    choose(loop(next, count))
  }

  // Native horizontal scrolling for the spreads and the portrait rail.
  // In the latter the last snap can be a partial step, so use measured stops.
  function gallery() {
    const cards = view === 'cards'
    const pages = document.createElement('div')
    pages.className = 'spreads'
    pages.setAttribute('role','group')
    pages.setAttribute('aria-label','Exhibition photographs')
    const container = cards ? header : view === 'gallery' ? show : pictures.parentElement
    container.append(pages)
    const drive = view === 'flow' ? horizontalScroll() : null
    pictures.tabIndex = 0
    let stops = [], active = 0, measure = null
    const choose = (i, instant = false) => {
      if (drive?.enabled()) {
        if (instant) drive.render()
        else drive.select(i)
      } else pictures.scrollTo({left:stops[i].x,behavior:instant || reduce.matches ? 'instant' : 'smooth'})
    }
    let marked = -1
    function mark() {
      const x = pictures.scrollLeft
      active = stops.reduce((best,stop,i) => Math.abs(x-stop.x)<Math.abs(x-stops[best].x) ? i : best,0)
      if (active === marked) return
      marked = active
      show.classList.toggle('turned', active > 0)
      Array.from(pages.children).forEach((dot,i) => {
        dot.setAttribute('aria-pressed', i === active)
        dot.tabIndex = i === active ? 0 : -1
      })
    }
    function layout() {
      const width = [pictures.clientWidth,works[0].offsetWidth,pictures.scrollWidth,narrow.matches].join(':')
      if (width === measure) return
      measure = width
      const first = stops[active]?.index || 0
      const step = (cards || narrow.matches) ? 1 : 2
      const end = pictures.scrollWidth - pictures.clientWidth
      const start = works[0].offsetLeft
      stops = []
      for (let i=0;i<works.length;i+=step) {
        const x = Math.min(end,works[i].offsetLeft-start)
        if (stops.length && x-stops.at(-1).x<2) break
        stops.push({index:i,x})
      }
      marked = -1
      pages.replaceChildren()
      stops.forEach(({index}, i) => {
        const dot = document.createElement('button')
        dot.type = 'button'
        dot.setAttribute('aria-label', works.slice(index,stops[i+1]?.index).map(name).join(', '))
        dot.addEventListener('click', () => choose(i))
        pages.append(dot)
      })
      choose(Math.min(stops.length-1,Math.floor(first/step)),true)
      mark()
    }
    layout()
    const resize = new ResizeObserver(layout)
    resize.observe(works[0])
    resize.observe(pictures)
    pictures.addEventListener('scroll',mark,{passive:true})
    pictures.addEventListener('keydown',e => horizontalKeys(e,active,stops.length,choose))
    pages.addEventListener('keydown',e => horizontalKeys(e,[...pages.children].indexOf(e.target),stops.length,i => {
      pages.children[i].focus({preventScroll:true})
      choose(i)
    }))
    let down
    pictures.addEventListener('pointerdown',e => { down = [e.clientX,e.clientY] })
    pictures.addEventListener('pointercancel',() => { down = null })
    pictures.addEventListener('click',e => {
      if (!down || Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>9) return
      const x = e.clientX - pictures.getBoundingClientRect().left
      const next = active + (x < pictures.clientWidth*.42 ? -1 : 1)
      if (drive?.enabled() && next === stops.length) {
        document.querySelector('#about').scrollIntoView({behavior:'smooth'})
      } else choose(drive?.enabled() ? Math.max(0,next) : loop(next,stops.length))
    })
  }

  // 01D. Turn the same diptychs with the document. The incoming and
  // outgoing edges rest for 14svh so the end photographs can be read.
  // The page always owns vertical input, including momentum and reversals.
  function horizontalScroll() {
    const mode = matchMedia('(prefers-reduced-motion:no-preference) and (min-height:451px)')
    const enabled = () => mode.matches
    const count = () => works.length / (narrow.matches ? 1 : 2)
    const reach = () => show.offsetHeight - header.offsetHeight - pictures.offsetHeight
    const padding = () => reach() * 14 / (narrow.matches ? 518 : 313)
    const stride = () => (reach()-padding()*2) / (count()-1)
    let request = 0
    function render() {
      request = 0
      if (!enabled() || !pictures.clientWidth || stride() <= 0) return
      const travel = Math.max(0, -header.getBoundingClientRect().bottom - padding()) / stride()
      const step = Math.floor(travel)
      const t = clamp((travel-step-.065) / .87)
      pictures.scrollLeft = (step+t*t*(3-2*t)) * pictures.clientWidth
    }
    function schedule() {
      if (!request) request = requestAnimationFrame(render)
    }
    function select(index) {
      const start = window.scrollY + header.getBoundingClientRect().bottom
      window.scrollTo({top:start + padding() + index * stride(),behavior:'smooth'})
    }
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) addEventListener('scroll',schedule,{passive:true})
      else removeEventListener('scroll',schedule)
      schedule()
    },{rootMargin:'100% 0px'}).observe(show)
    new ResizeObserver(schedule).observe(show)
    // Hidden overflow can defer off-screen loading. Fetch the rest of the
    // photographs as the project approaches, before a long swipe needs them.
    const warm = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      works.forEach(work => { work.querySelector('img').loading = 'eager' })
      warm.disconnect()
    },{rootMargin:'75% 0px'})
    warm.observe(show)
    mode.addEventListener('change',schedule)
    addEventListener('pageshow', schedule)

    // Sideways gestures remain useful on the pinned gallery. Convert only
    // clear horizontal input here, never on the rest of the site.
    pictures.addEventListener('wheel',e => {
      if (!enabled() || e.ctrlKey || e.metaKey || !e.cancelable || Math.abs(e.deltaX)<Math.max(1,Math.abs(e.deltaY)*1.5)) return
      const y = -header.getBoundingClientRect().bottom
      if (y < -1 || y > reach()+1) return
      e.preventDefault()
      const dx = e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pictures.clientWidth : 1)
      const next = Math.min(reach(),Math.max(0,y+dx*stride()/pictures.clientWidth))
      window.scrollBy({top:next-y,behavior:'instant'})
    },{passive:false})
    let swipe
    pictures.addEventListener('pointerdown',e => {
      swipe = enabled() && e.isPrimary ? [e.clientX,e.clientY] : null
    })
    pictures.addEventListener('pointercancel',() => {swipe = null})
    pictures.addEventListener('pointerup',e => {
      if (!swipe) return
      const dx = swipe[0]-e.clientX, dy = swipe[1]-e.clientY
      swipe = null
      if (Math.abs(dx) < Math.max(34,Math.abs(dy)*1.35)) return
      const i = Math.round(pictures.scrollLeft/pictures.clientWidth) + Math.sign(dx)
      select(Math.max(0,Math.min(count()-1,i)))
    })
    return {enabled,render,select}
  }

  function foldout() {
    // Reach the full bleed just before the first photograph hits the top.
    // Scroll changes only the two visual insets, never the page geometry.
    let pending = false
    const draw = () => {
      pending = false
      const rect = header.getBoundingClientRect()
      const t = reduce.matches ? 0 : clamp((rect.bottom - rect.height*.09) / (rect.height + innerHeight*.13))
      show.style.setProperty('--edge',(t*t*(3-2*t)).toFixed(4))
    }
    const schedule = () => {
      if (!pending) requestAnimationFrame(draw)
      pending = true
    }
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) addEventListener('scroll',schedule,{passive:true})
      else removeEventListener('scroll',schedule)
      schedule()
    },{rootMargin:'150px'}).observe(header)
    new ResizeObserver(schedule).observe(header)
    reduce.addEventListener('change',draw)
    draw()
  }

  function portraits() {
    const observer = new IntersectionObserver(entries => {
      let delay = 0
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.style.setProperty('--wait',Math.min(3,delay++)*75+'ms')
        entry.target.classList.add('arrived')
        observer.unobserve(entry.target)
      }
    },{threshold:.06})
    works.forEach(el => observer.observe(el))
  }

  function index() {
    const list = document.createElement('div')
    list.className = 'designer-list'
    list.setAttribute('role', 'group')
    list.setAttribute('aria-label', 'Exhibiting designers')
    header.append(list)
    let active
    const buttons = works.map((work, i) => {
      const item = document.createElement('button')
      item.type = 'button'
      item.innerHTML = work.querySelector('figcaption').innerHTML
      item.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') choose(i) })
      item.addEventListener('focus', () => choose(i))
      item.addEventListener('click', () => choose(i))
      list.append(item)
      return item
    })
    function choose(i) {
      if (active === i) return
      active = i
      works.forEach((work, n) => {
        work.classList.toggle('is-current', n === i)
        work.setAttribute('aria-hidden', n !== i)
        buttons[n].setAttribute('aria-pressed', n === i)
      })
    }
    choose(0)
    list.addEventListener('keydown', e => {
      horizontalKeys(e,active,works.length,i => buttons[i].focus())
    })
    let start
    pictures.addEventListener('touchstart', e => {
      start = e.touches.length === 1 ? e.touches[0] : null
    }, {passive:true})
    pictures.addEventListener('touchend', e => {
      if (!start) return
      const dx = e.changedTouches[0].clientX - start.clientX
      const dy = e.changedTouches[0].clientY - start.clientY
      if (Math.abs(dx) > Math.max(36, Math.abs(dy)*1.4)) choose(loop(active-Math.sign(dx),works.length))
      start = null
    }, {passive:true})
    pictures.addEventListener('touchcancel', () => { start = null })
  }

  function panorama() {
    const frame = document.createElement('div')
    const track = document.createElement('div')
    const meter = document.createElement('div')
    frame.className = 'panorama'
    track.className = 'panorama-track'
    meter.className = 'pano-position'
    track.append(...show.children)
    frame.append(track,meter)
    show.append(frame)
    const staticView = matchMedia('(prefers-reduced-motion: reduce),(max-height:450px)')
    let queued = false, visible = false
    function draw() {
      queued = false
      if (staticView.matches) {
        track.style.transform = ''
        return
      }
      const distance = show.offsetHeight - frame.offsetHeight
      const progress = clamp(-show.getBoundingClientRect().top / distance)
      track.style.transform = 'translate3d(' + (-progress * pictures.offsetWidth) + 'px,0,0)'
      meter.style.transform = 'scaleX(' + progress + ')'
    }
    function schedule() {
      if (!visible || queued) return
      queued = true
      requestAnimationFrame(draw)
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      schedule()
    }, { rootMargin:'200px' }).observe(show)
    new ResizeObserver(schedule).observe(show)
    staticView.addEventListener('change', draw)
    addEventListener('scroll', schedule, { passive:true })
    addEventListener('pageshow', draw)
    draw()
  }

  if (view === 'index') index()
  else if (view === 'sequence') panorama()
  else if (view === 'compare') window.re27Compare(show)
  else {
    gallery()
    if (view === 'expand' || view === 'flow') foldout()
    if (view === 'cards') portraits()
  }

  // One observer for the new chapters. Off-screen captions remain legible
  // if a deep link or a fast scroll overtakes their first animation.
  if (!reduce.matches) {
    const reveals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        reveals.unobserve(entry.target)
      }
    })
    document.querySelectorAll('[data-reveal]').forEach(el => reveals.observe(el))
  }

  const bridge = document.querySelector('.return-film')
  const hero = document.querySelector('#top')
  let returning = false
  function restart() {
    if (returning || document.querySelector('body.section-trip,dialog[open],#sections.expanded')) return
    returning = true
    function reset() {
      history.replaceState(null,'','#top')
      window.scrollTo({top:0, behavior:'instant'})
      window.re27Study?.arrive?.(hero, true)
      hero.tabIndex = -1
      hero.focus({preventScroll:true})
    }
    if (reduce.matches) {
      reset()
      returning = false
      return
    }
    const veil = document.createElement('div')
    veil.className = 'return-veil'
    veil.setAttribute('aria-hidden','true')
    // Keep the very same crop while the footer photograph grows to the
    // edges. Only reset the document underneath a fully opaque frame.
    const motion = {duration:670,easing:'cubic-bezier(.63,0,.18,1)',fill:'both'}
    const start = bridge.getBoundingClientRect()
    const poster = bridge.querySelector('picture')
    const photo = poster.cloneNode(true)
    photo.querySelector('img').loading = 'eager'
    const shade = document.createElement('i')
    veil.append(photo,shade)
    document.body.append(veil)
    const height = veil.offsetHeight
    const top = Math.max(0,start.top)
    const from = start.top + (start.height-height)/2
    const layer = getComputedStyle(poster)
    const cover = view === 'index'
      ? veil.animate([{opacity:0},{opacity:1}],{duration:320,fill:'both'})
      : veil.animate([{clipPath:'inset('+top+'px 0 0)'},{clipPath:'inset(0px 0 0)'}],motion)
    if (view !== 'index') veil.animate([{opacity:0},{opacity:1}],{duration:125})
    photo.animate([
      {transform:'translateY('+from+'px) scale(1.08)',filter:layer.filter},
      {transform:'translateY(0) scale(1)',filter:'blur(0px) brightness(1)'}
    ],motion)
    shade.animate([{top:start.top+'px',height:start.height+'px',opacity:1},{top:'0px',height:height+'px',opacity:0}],motion)
    const hideLabel = bridge.querySelector('span').animate([{opacity:1},{opacity:0}],{duration:150,fill:'both'})
    // Suppress only the momentum that triggered this return. A tail
    // reaching the film would otherwise immediately advance to the bulb.
    const protect = e => {
      if (e.ctrlKey || e.metaKey || e.touches?.length > 1) return
      if (e.cancelable) e.preventDefault()
      e.stopPropagation()
    }
    const lock = new AbortController()
    for (const type of ['wheel','touchmove']) addEventListener(type,protect,{capture:true,passive:false,signal:lock.signal})
    cover.onfinish = () => {
      reset()
      hideLabel.cancel()
      const reveal = veil.animate([{opacity:1},{opacity:0}], {duration:460,delay:45,easing:'ease-in-out',fill:'both'})
      reveal.onfinish = () => {
        lock.abort()
        veil.remove()
        returning = false
      }
    }
  }
  bridge.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    restart()
  })

  // The image endings return to the first frame. Arm at rest, then wait
  // for another deliberate gesture so a long coast cannot skip the footer.
  if (view !== 'index') {
    const bottom = () => !reduce.matches && bridge.getBoundingClientRect().bottom <= innerHeight + 2
    let armed = false, idle, finger, delta = 0, last = 0
    function settle() {
      armed = false
      delta = 0
      clearTimeout(idle)
      idle = null
      if (bottom()) idle = setTimeout(() => {
        if (!bottom()) return
        armed = true
        bridge.classList.add('at-end')
      }, 210)
      else bridge.classList.remove('at-end')
    }
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        addEventListener('scroll', settle, {passive:true})
        settle()
      } else {
        removeEventListener('scroll', settle)
        clearTimeout(idle)
        idle = null
        armed = false
        bridge.classList.remove('at-end')
      }
    }).observe(bridge)
    addEventListener('wheel', e => {
      if (returning || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY) || (!armed && !idle) || !bottom()) return
      if (!armed || e.deltaY<=0) return settle()
      if (performance.now()-last>140) delta = 0
      last = performance.now()
      delta += e.deltaY*(e.deltaMode ? 16 : 1)
      if (delta>34) restart()
    },{passive:true})
    addEventListener('touchstart', e => {
      finger = armed && bottom() && !e.target.closest('dialog,nav,button') && e.touches.length === 1 ? e.touches[0] : null
    },{passive:true})
    addEventListener('touchend',e => {
      const end = e.changedTouches[0]
      if (finger && bottom() && finger.clientY-end.clientY>Math.max(52,1.2*Math.abs(finger.clientX-end.clientX))) restart()
      finger = null
    },{passive:true})
    addEventListener('touchcancel', () => { finger=null })
  }
})()
