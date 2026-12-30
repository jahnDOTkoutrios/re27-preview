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
  for (const link of studies) {
    if (link.dataset.study === view) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
  document.addEventListener('reviewchange', e => {
    if (!e.detail.open) return
    const part = document.querySelector('#sections [aria-current]')?.hash
    for (const link of studies) link.hash = part || '#collaborations'
  })

  function horizontalKeys(e, index, count, choose) {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[e.key]
    if (next == null || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    choose(loop(next, count))
  }

  function diptychs() {
    const pages = document.createElement('div')
    pages.className = 'spreads'
    pages.setAttribute('role','group')
    pages.setAttribute('aria-label','Exhibition photographs')
    show.append(pages)
    pictures.tabIndex = 0
    let count, active = 0, single = 1
    const choose = (i, instant = false) => {
      pictures.scrollTo({ left: i * pictures.clientWidth, behavior: instant || reduce.matches ? 'instant' : 'smooth' })
    }
    function mark() {
      active = Math.round(clamp(pictures.scrollLeft / (pictures.clientWidth * (count - 1))) * (count - 1))
      show.classList.toggle('turned', active > 0)
      Array.from(pages.children).forEach((dot,i) => dot.setAttribute('aria-pressed', i === active))
    }
    function layout() {
      const first = active * single
      single = narrow.matches ? 1 : 2
      count = works.length / single
      pages.replaceChildren()
      for (let i = 0; i < count; i++) {
        const dot = document.createElement('button')
        dot.type = 'button'
        dot.setAttribute('aria-label', works.slice(i*single, (i+1)*single).map(name).join(', '))
        dot.addEventListener('click', () => choose(i))
        pages.append(dot)
      }
      choose(Math.floor(first / single), true)
      mark()
    }
    layout()
    narrow.addEventListener('change', layout)
    pictures.addEventListener('scroll', mark, { passive:true })
    pictures.addEventListener('keydown', e => horizontalKeys(e,active,count,choose))
    pages.addEventListener('keydown', e => horizontalKeys(e,active,count,i => pages.children[i].focus()))
    pages.addEventListener('focusin', e => {
      if (e.target.matches(':focus-visible')) choose([...pages.children].indexOf(e.target))
    })
    // Trackpads and touch scroll this rail natively. Click a half to turn a page.
    let down
    pictures.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY] })
    pictures.addEventListener('pointercancel', () => { down = null })
    pictures.addEventListener('click', e => {
      if (!down || Math.hypot(down[0] - e.clientX, down[1] - e.clientY) > 9) return
      choose(loop(active + (e.clientX < pictures.clientWidth * .42 ? -1 : 1), count))
    })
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
  else diptychs()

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
    if (returning || document.querySelector('dialog[open],#sections.expanded')) return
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
    if (view !== 'index') veil.append(bridge.querySelector('picture').cloneNode(true))
    document.body.append(veil)
    const fade = veil.animate([{opacity:0},{opacity:1}], {duration:240,easing:'ease-out',fill:'both'})
    fade.onfinish = () => {
      reset()
      const reveal = veil.animate([{opacity:1},{opacity:0}], {duration:480,delay:90,easing:'ease-in-out',fill:'both'})
      reveal.onfinish = () => {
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

  // Only Panorama continues through its end frame. Arm at rest, then wait
  // for another deliberate gesture so a long coast cannot skip the footer.
  if (view === 'sequence') {
    const bottom = () => !reduce.matches && bridge.getBoundingClientRect().bottom <= innerHeight + 2
    let armed = false, idle, finger, delta = 0, last = 0
    function settle() {
      armed = false
      delta = 0
      clearTimeout(idle)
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
        armed = false
      }
    }).observe(bridge)
    bridge.addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY) || !bottom()) return
      if (!armed || e.deltaY<=0) return settle()
      if (performance.now()-last>140) delta = 0
      last = performance.now()
      delta += e.deltaY*(e.deltaMode ? 16 : 1)
      if (delta>34) restart()
    },{passive:true})
    bridge.addEventListener('touchstart', e => {
      finger = armed && bottom() && e.touches.length === 1 ? e.touches[0].clientY : null
    },{passive:true})
    bridge.addEventListener('touchend',e => {
      if (finger != null && bottom() && finger-e.changedTouches[0].clientY>52) restart()
      finger = null
    },{passive:true})
    bridge.addEventListener('touchcancel', () => { finger=null })
  }
})()
