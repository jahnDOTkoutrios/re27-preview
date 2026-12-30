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
  const params = new URLSearchParams(location.search)
  const nav = params.get('nav') || '0'
  const entrance = document.documentElement.dataset.entry
  // One portrait width to open eight slices into the normal 01D layout.
  // This is part of the runway, so the last photograph ends at the same pin.
  const opening = () => entrance === 'strip' ? works[0].offsetWidth : 0
  const meter = params.get('meter') === 'fill' ? 'fill' : 'dots'
  // Keep the other choices when comparing one aspect in the D drawer.
  const free = document.documentElement.dataset.snap === 'off'
  const card = document.documentElement.dataset.card || 'outline'
  const about = params.get('about') || (view === 'flow' ? 'scenes' : 'original')
  const outlineView = ['flow','sideways'].includes(view)
  const choices = document.querySelectorAll('#rev-drawer :is([data-entry-study],[data-meter-study],[data-scroll-study],[data-card-study],[data-about-study],[data-menu-study],[data-study])')
  for (const link of choices) {
    const url = new URL(link.href)
    const item = link.dataset
    const flowOnly = item.entryStudy || item.meterStudy || (item.cardStudy && !outlineView)
    const nextView = item.study || (flowOnly ? 'flow' : view)
    url.searchParams.set('view',nextView)
    if (nextView === 'flow') {
      const entry = item.entryStudy || (!item.cardStudy && entrance)
      if (entry) url.searchParams.set('entry',entry)
      if ((item.meterStudy || meter) === 'fill') url.searchParams.set('meter','fill')
    }
    url.searchParams.set('nav',item.menuStudy || nav)
    if (item.scrollStudy ? item.scrollStudy === 'free' : free) url.searchParams.set('snap','off')
    if (item.aboutStudy || params.has('about') || (!item.study && nextView !== view)) url.searchParams.set('about',item.aboutStudy || about)
    if ((item.cardStudy || card) === 'grey') url.searchParams.set('card','grey')
    link.href = url.href
    if (item.menuStudy) link.classList.toggle('current-menu',item.menuStudy === nav)
    if (item.study === view) link.setAttribute('aria-current','page')
    else if (item.aboutStudy === about || (outlineView && !entrance && item.cardStudy === card)
      || (entrance && item.entryStudy === entrance) || (view === 'flow' && item.meterStudy === meter)
      || item.scrollStudy === (free ? 'free' : 'guided')) {
      link.setAttribute('aria-current','true')
    } else link.removeAttribute('aria-current')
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
    if (entrance === 'strip') {
      pictures.style.setProperty('--count',works.length)
      works.forEach((work,i) => work.style.setProperty('--order',i))
    }
    pictures.tabIndex = 0
    let stops = [], active = 0, measure = null
    const choose = (i, instant = false) => {
      if (drive?.enabled()) {
        if (instant) drive.render()
        else drive.select(stops[i].x)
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
      if (drive) show.style.setProperty('--travel', (end + opening())+'px')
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
      // The opening strip consists of the real photographs. Select the
      // spread that contains the clicked piece, even halfway through opening.
      if (entrance === 'strip' && drive.enabled() && header.getBoundingClientRect().bottom + opening() > 2) {
        const index = works.indexOf(e.target.closest('.work'))
        if (index !== -1) choose(stops.findLastIndex(stop => stop.index <= index))
        return
      }
      const x = e.clientX - pictures.getBoundingClientRect().left
      const next = active + (x < pictures.clientWidth*.42 ? -1 : 1)
      if (drive?.enabled() && next === stops.length) {
        document.querySelector('#about').scrollIntoView({behavior:'smooth'})
      } else choose(drive?.enabled() ? Math.max(0,next) : loop(next,stops.length))
    })
  }

  // 01D. Each pixel of page scroll moves the photographs one pixel.
  // Only the ends are clamped. No snapping or easing between spreads.
  function horizontalScroll() {
    const mode = matchMedia('(prefers-reduced-motion:no-preference) and (min-height:451px)')
    const enabled = () => mode.matches
    const position = () => -header.getBoundingClientRect().bottom - opening()
    const reach = () => pictures.scrollWidth - pictures.clientWidth
    function render() {
      if (!enabled()) return
      const x = Math.max(0,Math.min(position(),reach()))
      if (Math.abs(pictures.scrollLeft-x) >= .5) pictures.scrollLeft = x
    }
    function select(x) {
      window.scrollTo({top:window.scrollY - position() + x,behavior:'smooth'})
    }
    // Scroll events already arrive in the browser's rendering cycle.
    // Avoid a second frame of latency on the entry and on fast reversals.
    addEventListener('scroll',render,{passive:true})
    new ResizeObserver(render).observe(show)
    // Hidden overflow can defer off-screen loading. Fetch the rest of the
    // photographs as the project approaches, before a long swipe needs them.
    const warm = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      works.forEach(work => { work.querySelector('img').loading = 'eager' })
      warm.disconnect()
    },{rootMargin:'75% 0px'})
    warm.observe(show)
    mode.addEventListener('change',render)
    addEventListener('pageshow',render)

    // Sideways input moves the same distance while the gallery is pinned.
    // Vertical gestures, including their momentum, stay with the browser.
    const pinned = y => y >= -opening()-1 && y <= reach()+1
    const move = (x,y) => window.scrollBy({top:Math.min(reach(),Math.max(-opening(),x))-y,behavior:'instant'})
    pictures.addEventListener('wheel',e => {
      if (!enabled() || e.ctrlKey || e.metaKey || !e.cancelable || Math.abs(e.deltaX)<Math.max(1,Math.abs(e.deltaY)*1.5)) return
      const y = position()
      if (!pinned(y)) return
      e.preventDefault()
      const dx = e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pictures.clientWidth : 1)
      move(y+dx,y)
    },{passive:false})
    let drag
    pictures.addEventListener('pointerdown',e => {
      drag = null
      if (!enabled() || !e.isPrimary || e.button !== 0) return
      const y = position()
      if (pinned(y)) drag = {id:e.pointerId,x:e.clientX,y:e.clientY,start:y}
    })
    pictures.addEventListener('pointermove',e => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = drag.x - e.clientX
      if (!drag.active) {
        if (Math.abs(dx) < 8) return
        if (Math.abs(dx) < Math.abs(drag.y-e.clientY)) {drag = null;return}
        drag.active = true
        pictures.setPointerCapture(e.pointerId)
      }
      move(drag.start+dx,position())
    })
    const release = () => {drag = null}
    pictures.addEventListener('pointerup',release)
    pictures.addEventListener('pointercancel',release)
    return {enabled,render,select}
  }

  function foldout() {
    // Finish opening before the photographs start travelling sideways.
    // Scroll changes only the visual crops, never the page geometry.
    // A fling or a chapter link can jump over the entire header between
    // frames. Update the crop even when the header never intersected.
    let lastEdge
    const draw = () => {
      const rect = header.getBoundingClientRect()
      const inset = opening()
      const t = reduce.matches || (entrance && innerHeight <= 450) ? 0 : entrance
        ? clamp((rect.bottom + inset) / (rect.height + inset))
        : clamp((rect.bottom - rect.height*.09) / (rect.height + innerHeight*.13))
      // Grow the visible width by the same ratio at each step. A linear
      // mask would push most of the eight lamps away in the first few pixels.
      const eased = t*t*(3-2*t)
      const ratio = (narrow.matches ? 1 : 2) / works.length
      const edge = (inset && ratio < 1 ? (1 - ratio ** eased) / (1 - ratio) : eased).toFixed(5)
      if (edge === lastEdge) return
      lastEdge = edge
      show.style.setProperty('--edge',edge)
    }
    addEventListener('scroll',draw,{passive:true})
    const resize = new ResizeObserver(draw)
    resize.observe(header)
    if (entrance) resize.observe(pictures)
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
    if (document.documentElement.hasAttribute('data-foldout')) foldout()
    if (view === 'cards') portraits()
  }

  if (about === 'triptych') studioTriptych()
  else if (about === 'scenes') practiceScenes()

  // Use the same stories and photography as Three scenes, with each text
  // immediately beside its subject even when the columns wrap on a phone.
  function studioTriptych() {
    const section = document.querySelector('#about')
    const source = section.querySelector('template').content.cloneNode(true)
    const heading = section.querySelector('.practice')
    const photo = section.querySelector('.installation img')
    const row = document.createElement('div')
    row.className = 'studio-plates'
    heading.querySelector('.practice-body').remove()
    const films = new Map()
    const auto = () => !reduce.matches && !navigator.connection?.saveData
    const touch = matchMedia('(hover:none) and (max-width:760px)')

    function pause(button) {
      films.get(button)?.pause()
      button.setAttribute('aria-pressed','false')
    }
    function play(button) {
      if (document.hidden) return
      for (const other of films.keys()) if (other !== button) pause(other)
      let video = films.get(button)
      if (!video) {
        video = document.createElement('video')
        films.set(button,video)
        video.muted = true
        video.playsInline = true
        video.setAttribute('aria-hidden','true')
        video.src = button.dataset.clip
        video.addEventListener('playing',() => {
          video.classList.add('visible')
          button.setAttribute('aria-pressed','true')
        })
        video.addEventListener('ended',() => pause(button))
        video.addEventListener('error',() => {
          video.classList.remove('visible')
          pause(button)
        })
        button.append(video)
      }
      video.play().catch(() => { if (video.paused) pause(button) })
    }
    // On a narrow touch screen, preview each film once as it comes into
    // view. A deliberate tap can always pause or play it, including with
    // reduced motion or data saving, where the still is the default.
    const inView = new IntersectionObserver(entries => {
      for (const {target,intersectionRatio} of entries) {
        if (!intersectionRatio) pause(target)
        else if (intersectionRatio >= .8 && auto() && touch.matches && !films.has(target)) play(target)
      }
    },{threshold:[0,.8]})
    source.querySelectorAll('.practice-notes button').forEach(note => {
      const {caption,still,description} = note.dataset
      const plate = document.createElement('figure')
      plate.dataset.reveal = ''
      const copy = document.createElement('figcaption')
      note.querySelector('span').remove() // Only the numbered version uses the index.
      copy.textContent = note.textContent.trim()
      if (still) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'plate-film'
        button.setAttribute('aria-label','Play or pause film: ' + caption)
        button.setAttribute('aria-pressed','false')
        button.dataset.clip = '../cuts/' + still + '.mp4'
        const image = new Image()
        image.loading = 'lazy'
        image.src = '../cuts/' + still + '.webp'
        image.alt = description
        button.append(image)
        button.addEventListener('pointerenter',e => {
          if (e.pointerType === 'mouse' && auto()) play(button)
        })
        button.addEventListener('pointerleave',e => {
          if (e.pointerType === 'mouse' && auto()) pause(button)
        })
        button.addEventListener('click',() => {
          if (button.getAttribute('aria-pressed') === 'true') pause(button)
          else play(button)
        })
        plate.append(button)
        inView.observe(button)
      } else plate.append(photo)
      plate.append(copy)
      row.append(plate)
    })
    function updateMedia() {
      if (document.hidden || !auto()) films.forEach((_,button) => pause(button))
    }
    section.classList.add('triptych')
    section.replaceChildren(heading,row,source.querySelector('.practice-link'))
    reduce.addEventListener('change',updateMedia)
    document.addEventListener('visibilitychange',updateMedia)
    updateMedia()
  }

  // Let each sentence illustrate itself. Keep the original photograph as
  // the poster, and only request moving footage on deliberate interaction.
  function practiceScenes() {
    const section = document.querySelector('#about')
    const figure = section.querySelector('.installation')
    const caption = figure.querySelector('figcaption')
    const original = figure.querySelector('img')
    const screen = document.createElement('button')
    screen.type = 'button'
    screen.className = 'practice-screen'
    screen.setAttribute('aria-label','Show next studio image')
    screen.id = 'studio-images'
    const label = document.createElement('span')
    const strip = document.createElement('div')
    strip.className = 'practice-strip'
    strip.setAttribute('role','group')
    strip.setAttribute('aria-label','Studio images')
    caption.replaceChildren(label,strip)
    figure.prepend(screen)
    section.querySelector('.practice-body').replaceWith(section.querySelector('template').content.cloneNode(true))
    section.classList.add('with-scenes')
    const notes = [...section.querySelectorAll('.practice-notes button')]
    let active = 0, inView = false
    const frames = notes.map((note,i) => {
      const {still,caption,description} = note.dataset
      const image = i ? new Image() : original
      if (i) {
        image.alt = description
        image.loading = 'lazy'
        image.src = '../cuts/' + still + '.webp'
      }
      const thumb = document.createElement('button')
      thumb.type = 'button'
      thumb.append(image.cloneNode())
      thumb.setAttribute('aria-label',caption)
      strip.append(thumb)
      const frame = document.createElement('span')
      frame.append(image)
      screen.append(frame)
      for (const control of [note,thumb]) {
        control.setAttribute('aria-controls',screen.id)
        control.addEventListener('click',() => select(i))
        control.addEventListener('pointerenter',e => {
          if (e.pointerType === 'mouse') select(i)
        })
      }
      return {image,frame,note,thumb,still,caption}
    })
    function play() {
      const scene = frames[active]
      if (!inView || document.hidden || reduce.matches || navigator.connection?.saveData || !scene.still) {
        scene.video?.pause()
        return
      }
      if (!scene.video) {
        const video = scene.video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.setAttribute('aria-hidden','true')
        video.addEventListener('playing',() => video.classList.add('playing'))
        video.src = '../cuts/' + scene.still + '.mp4'
        scene.frame.append(video)
      }
      scene.video.play().catch(() => {})
    }
    function select(index) {
      active = index
      frames.forEach(({frame,note,thumb,video},i) => {
        const chosen = i === index
        frame.classList.toggle('showing',chosen)
        frame.setAttribute('aria-hidden',!chosen)
        note.setAttribute('aria-pressed',chosen)
        thumb.setAttribute('aria-pressed',chosen)
        if (!chosen && video) video.pause()
      })
      label.textContent = frames[index].caption
      play()
    }
    select(0)
    screen.addEventListener('click',() => select(loop(active+1,frames.length)))
    section.addEventListener('keydown',e => {
      if (!e.target.closest('button')) return
      horizontalKeys(e,active,frames.length,i => {
        select(i)
        if (e.target !== screen) frames[i][strip.contains(e.target) ? 'thumb' : 'note'].focus({preventScroll:true})
      })
    })
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      play()
    }).observe(screen)
    document.addEventListener('visibilitychange',play)
    reduce.addEventListener('change',play)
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
  if (!free && view !== 'index') {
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
