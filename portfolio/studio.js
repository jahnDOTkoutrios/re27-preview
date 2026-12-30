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
  const heading = document.documentElement.dataset.heading || 'original'
  const compactSpread = heading === 'studio'
  const stage = pictures.parentElement
  if (compactSpread) {
    header.replaceChildren(document.querySelector('#studio-intro').content.cloneNode(true))
    // On a phone keep the introduction and the shorter cards in one
    // sticky frame. Move the same heading back above it on desktop.
    function placeIntro() {
      if (narrow.matches) stage.prepend(header)
      else stage.before(header)
    }
    placeIntro()
    narrow.addEventListener('change',placeIntro)
  } else if (heading !== 'original') {
    // Arrange the same four lines on a common grid. Reveal them as one unit.
    const head = header.querySelector('.project-head')
    head.removeAttribute('data-reveal')
    for (const line of head.children) line.setAttribute('data-reveal','')
  }
  const introInside = () => header.parentElement === stage
  const pinTop = () => introInside() ? show.getBoundingClientRect().top : header.getBoundingClientRect().bottom
  // One portrait width to open eight slices into the normal 01D layout.
  // This is part of the runway, so the last photograph ends at the same pin.
  const opening = () => entrance === 'strip' ? works[0].offsetWidth : 0
  const meter = document.documentElement.dataset.meter
  // Keep the other choices when comparing one aspect in the D drawer.
  const ending = document.documentElement.dataset.return || 'focus'
  const snap = document.documentElement.dataset.snap
  const free = snap === 'off'
  const scrollMode = free ? 'free' : snap || 'guided'
  const card = document.documentElement.dataset.card || 'outline'
  const about = params.get('about') || (view === 'flow' ? 'scenes' : 'original')
  const outlineView = ['flow','sideways'].includes(view)
  const choices = document.querySelectorAll('#rev-drawer :is([data-type-study],[data-entry-study],[data-meter-study],[data-scroll-study],[data-return-study],[data-card-study],[data-about-study],[data-menu-study],[data-study])')
  for (const link of choices) {
    const url = new URL(link.href)
    const item = link.dataset
    const flowOnly = item.typeStudy || item.entryStudy || item.meterStudy || (item.cardStudy && !outlineView)
    const nextView = item.study || (flowOnly ? 'flow' : view)
    url.searchParams.set('view',nextView)
    if (nextView === 'flow') {
      const entry = item.typeStudy ? 'spread' : item.entryStudy || (!item.cardStudy && entrance)
      if (entry) url.searchParams.set('entry',entry)
      const type = item.typeStudy || heading
      if (entry === 'spread' && (item.typeStudy || entrance === 'spread')) url.searchParams.set('type',type)
      url.searchParams.set('meter',item.meterStudy || meter)
    }
    url.searchParams.set('nav',item.menuStudy || nav)
    if ((item.returnStudy || ending) === 'wipe') url.searchParams.set('return','wipe')
    const nextScroll = item.scrollStudy || scrollMode
    url.searchParams.set('snap',nextScroll === 'free' ? 'off' : nextScroll)
    if (item.aboutStudy || params.has('about') || (!item.study && nextView !== view)) url.searchParams.set('about',item.aboutStudy || about)
    if ((item.cardStudy || card) === 'grey') url.searchParams.set('card','grey')
    link.href = url.href
    if (item.menuStudy) link.classList.toggle('current-menu',item.menuStudy === nav)
    if (item.study === view) link.setAttribute('aria-current','page')
    else if ((entrance === 'spread' && item.typeStudy === heading) || item.aboutStudy === about || (outlineView && !entrance && item.cardStudy === card)
      || (entrance && item.entryStudy === entrance) || (view === 'flow' && item.meterStudy === meter)
      || item.scrollStudy === scrollMode || item.returnStudy === ending) {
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
      if (compactSpread && !narrow.matches && drive.enabled() && pinTop() > 2) {
        if (e.target.closest('.work')) choose(0)
        return
      }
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

  // Section links pass the pinned photographs as a single page. Remove
  // only the extra sticky travel, accounting for the part already scrolled
  // before measuring the link. Keep the same view if we link back to it.
  function galleryShortcut(frame) {
    const chapter = show.closest('#collaborations')
    const box = view === 'compare' ? frame.parentElement : show
    let bookmark = null

    // Don't let offscreen scroll events replace the photograph we left.
    // A manual approach from either side resumes the regular scroll mapping.
    function release() {
      if (show.classList.contains('passing')) return
      const rect = frame.getBoundingClientRect()
      if (rect.bottom <= 0 || rect.top >= innerHeight) return
      show.classList.remove('held')
      bookmark = null
      removeEventListener('scroll',release,true)
    }
    document.addEventListener('re27sectiontrip', ({detail:trip}) => {
      if (getComputedStyle(frame).position !== 'sticky') return
      const y = scrollY
      const rect = box.getBoundingClientRect()
      const intro = box === show && view !== 'sequence' && !introInside() ? header.getBoundingClientRect().height : 0
      const start = y + rect.top + intro
      const travel = rect.height - intro - frame.getBoundingClientRect().height
      const to = y + trip.dest.getBoundingClientRect().top
      const returning = trip.dest === chapter && bookmark !== null
      if (travel < 1 || (!returning && (Math.max(y,to) < start || Math.min(y,to) > start + travel))) return

      const used = clamp((y-start)/travel)
      if (y >= start-1 && y <= start+travel+1) bookmark = used
      if (trip.dest === chapter && bookmark !== null) trip.target = frame
      // A first visit from below should show the introduction throughout.
      // Otherwise freeze both the strip and the precise offset between works.
      const hold = trip.dest !== chapter || trip.target === frame
      const land = hold ? bookmark ?? used : 0
      show.classList.toggle('held',hold)
      show.classList.add('passing')
      const jump = top => window.scrollTo({top,behavior:'instant'})
      jump(y - used * travel)
      trip.signal.addEventListener('abort', () => {
        const top = frame.getBoundingClientRect().top
        const here = scrollY
        const height = box.getBoundingClientRect().height
        show.classList.remove('passing')
        const extra = box.getBoundingClientRect().height - height
        // Reinsert above, below, or through the pin. The middle case
        // restores exactly the same photograph, including a partial one.
        jump(here + extra * (Math.abs(top) < 1 ? land : top < 0 ? 1 : 0))
        if (hold) {
          addEventListener('scroll',release,{capture:true,passive:true})
          release()
        }
      },{once:true})
    })
  }

  // 01D. Each pixel of page scroll moves the photographs one pixel.
  // Only the ends are clamped. No snapping or easing between spreads.
  function horizontalScroll() {
    const mode = matchMedia('(prefers-reduced-motion:no-preference) and (min-height:451px)')
    const enabled = () => mode.matches
    const position = () => -pinTop() - opening()
    const reach = () => pictures.scrollWidth - pictures.clientWidth
    function render() {
      if (!enabled() || show.classList.contains('held')) return
      const x = show.classList.contains('passing') ? 0 : Math.max(0,Math.min(position(),reach()))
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
      if (show.classList.contains('held')) return
      const rect = header.getBoundingClientRect()
      const top = show.closest('#collaborations').getBoundingClientRect().top
      const bottom = (introInside() ? show.getBoundingClientRect().top : rect.bottom) -
        (show.classList.contains('passing') ? top : 0)
      const inset = opening()
      const t = reduce.matches || introInside() || (entrance && innerHeight <= 450) ? 0 : compactSpread
        ? clamp(bottom / (rect.bottom - top))
        : entrance
        ? clamp((bottom + inset) / (rect.height + inset))
        : clamp((bottom - rect.height*.09) / (rect.height + innerHeight*.13))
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
    galleryShortcut(frame)
    const staticView = matchMedia('(prefers-reduced-motion: reduce),(max-height:450px)')
    let queued = false, visible = false
    function draw() {
      queued = false
      if (show.classList.contains('held')) return
      if (staticView.matches) {
        track.style.transform = ''
        return
      }
      const distance = show.offsetHeight - frame.offsetHeight
      const progress = distance > 0 ? clamp(-show.getBoundingClientRect().top / distance) : 0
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

  if (view === 'flow' || view === 'expand') galleryShortcut(pictures.parentElement)
  if (view === 'compare') galleryShortcut(pictures)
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

  // The three-column version pairs the studio introduction with the
  // installation and uses its own films for the two product stories.
  function studioTriptych() {
    const section = document.querySelector('#about')
    const source = section.querySelector('template').content.cloneNode(true)
    const heading = section.querySelector('.practice')
    const photo = section.querySelector('.installation img')
    const row = document.createElement('div')
    row.className = 'studio-plates'
    const statement = heading.querySelector('.statement').textContent.trim()
    heading.replaceChildren(heading.querySelector('h2'))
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
      const {plate:clip,plateAlt} = note.dataset
      const plate = document.createElement('figure')
      plate.dataset.reveal = ''
      const copy = document.createElement('figcaption')
      note.querySelector('span').remove() // Only the numbered version uses the index.
      copy.textContent = clip ? note.textContent.trim() :
        statement + ' Here, eight Re27 pendants hang at different heights.'
      if (clip) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'plate-film'
        button.setAttribute('aria-label','Play or pause film. ' + plateAlt)
        button.setAttribute('aria-pressed','false')
        button.dataset.clip = '../portfolio/' + clip + '.mp4'
        const image = new Image()
        image.loading = 'lazy'
        image.src = '../portfolio/' + clip + '.webp'
        image.alt = plateAlt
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
  const contact = bridge.closest('#contact')
  const details = contact.querySelector('.contact-body')
  const poster = bridge.querySelector('picture')
  const focusReturn = view !== 'index' && ending === 'focus'
  const scrollKey = e => ['ArrowDown','PageDown',' ','End'].includes(e.key)
  let returning = false
  function restart() {
    if (returning || document.querySelector('body.section-trip,dialog[open],#sections.expanded,#rev-drawer[open]')) return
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
    // Both layers use the same source, crop and filter. At the end of
    // the scroll the photograph already covers the whole viewport.
    const photo = poster.cloneNode(true)
    photo.querySelector('img').loading = 'eager'
    veil.append(photo)
    document.body.append(veil)
    const top = Math.max(0,details.getBoundingClientRect().bottom)
    const wipe = ending === 'wipe' && view !== 'index'
    const covered = view !== 'index' && top < 2
    const cover = wipe
      ? veil.animate([{clipPath:'inset('+top+'px 0 0)'},{clipPath:'inset(0px 0 0)'}],
          {duration:Math.min(560,310 + top*.33),easing:'cubic-bezier(.53,0,.22,1)',fill:'both'})
      : veil.animate([{opacity:covered ? 1 : 0},{opacity:1}],{duration:covered ? 34 : 240,fill:'both'})
    // Continue from the sharpness reached by scrolling, including when
    // the visitor clicks during the reveal. The clone carries --clarity.
    photo.animate([{transform:'scale(1)',filter:'blur(0px) brightness(1)'}],
      {duration:focusReturn ? 590 : 620,delay:focusReturn ? 0 : cover.effect.getTiming().duration,
       easing:'cubic-bezier(.22,.64,.24,1)',fill:'both'})
    // Suppress only the momentum that triggered this return. A tail
    // reaching the film would otherwise immediately advance to the bulb.
    const lock = new AbortController()
    let tail = 0, lastWheel = 0, lastDelta = 0
    function release() {
      clearTimeout(tail)
      lock.abort()
    }
    function drain() {
      clearTimeout(tail)
      tail = setTimeout(release,120)
    }
    const protect = e => {
      if (e.ctrlKey || e.metaKey || e.touches?.length > 1) return
      if (e.type === 'keydown' && !scrollKey(e)) return
      if (tail) {
        // A fresh push, reversal or discrete wheel tick belongs to the hero.
        if (e.type !== 'wheel' || e.deltaMode || e.deltaY < 0 || e.deltaY > lastDelta*1.5+2 ||
            (e.deltaY === lastDelta && lastDelta >= 40)) return release()
        drain()
      }
      if (e.type === 'wheel' && e.deltaY) {
        lastWheel = performance.now()
        lastDelta = e.deltaY
      }
      if (e.cancelable) e.preventDefault()
      e.stopPropagation()
    }
    for (const type of ['wheel','touchmove','keydown']) addEventListener(type,protect,{capture:true,passive:false,signal:lock.signal})
    cover.onfinish = () => {
      const movie = hero.querySelector('video')
      if (movie?.readyState && movie.currentTime > 0) movie.currentTime = 0
      reset()
      // A scroll already running on the compositor can still deliver a
      // final offset after the reset, even with new wheel events blocked.
      // Keep it out of the assembly until the film is uncovered.
      addEventListener('scroll', e => {
        if (e.target === document && scrollY > 0) window.scrollTo({top:0,behavior:'instant'})
      },{capture:true,passive:true,signal:lock.signal})
      const reveal = veil.animate([{opacity:1},{opacity:0}], {duration:480,delay:focusReturn ? 60 : 140,easing:'ease-in-out',fill:'both'})
      reveal.onfinish = () => {
        if (lastDelta > 0 && performance.now()-lastWheel < 120) drain()
        else release()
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

  if (focusReturn) {
    // The image is sticky. Measure the edge of the black page above it.
    // Follow the actual scroll, including inertial scrolling after touchend.
    let previous = scrollY, clarity = 0
    function focusFrame(e) {
      const y = scrollY
      const down = e.type === 'scroll' && y > previous
      if (e.type !== 'resize') previous = y
      if (returning || reduce.matches || (window.visualViewport?.scale || 1) !== 1) return
      const rect = details.getBoundingClientRect()
      const amount = Math.min(.5,clamp(1 - rect.bottom / innerHeight))
      if (amount !== clarity) {
        clarity = amount
        poster.style.setProperty('--clarity',clarity)
      }
      // Landing on Contact itself must always leave its links usable.
      if (down && rect.top < -2 && amount >= .5) restart()
    }
    for (const type of ['scroll','resize','pageshow']) addEventListener(type,focusFrame,{passive:true})
  }

  // The shorter wipe waits for a separate gesture. Also allow a fresh
  // gesture if a browser restored Focus at the very bottom of the page.
  if (view !== 'index') {
    // A sticky image touches the viewport edge even while covered. Use
    // the actual end of the page so an earlier scroll can't fire a return.
    const bottom = () => !reduce.matches && contact.getBoundingClientRect().bottom <= innerHeight + 2
    let armed = false, idle, finger, delta = 0, last = 0
    function settle() {
      armed = false
      delta = 0
      clearTimeout(idle)
      idle = null
      if (bottom()) idle = setTimeout(() => {
        armed = bottom()
        idle = null
      }, 140)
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
    addEventListener('keydown', e => {
      if (!armed || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !bottom()) return
      if (!scrollKey(e) || e.target.closest('dialog,nav,button,input,textarea,select')) return
      e.preventDefault()
      restart()
    })
    addEventListener('touchstart', e => {
      finger = bottom() && !e.target.closest('dialog,nav,button') && e.touches.length === 1 ? e.touches[0] : null
    },{passive:true})
    addEventListener('touchend',e => {
      const end = e.changedTouches[0]
      if (finger && bottom() && finger.clientY-end.clientY>Math.max(52,1.2*Math.abs(finger.clientX-end.clientX))) restart()
      finger = null
    },{passive:true})
    addEventListener('touchcancel', () => { finger=null })
  }
})()
