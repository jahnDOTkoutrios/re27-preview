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
  const campaignGallery = compactSpread && view === 'flow' && document.currentScript.hasAttribute('data-mobile-gallery')
  const nativeGallery = () => campaignGallery && narrow.matches
  const stage = pictures.parentElement
  let printLabels
  if (compactSpread) {
    // A shared caption line never leaves half a name at a screen edge.
    // Preserve each original figure caption for assistive technology.
    const credit = document.createElement('div')
    credit.className = 'print-credit'
    credit.setAttribute('aria-hidden','true')
    printLabels = works.map(work => {
      const line = document.createElement('div')
      line.append(...work.querySelector('figcaption').cloneNode(true).children)
      credit.append(line)
      return line
    })
    pictures.before(credit)
    header.replaceChildren(document.querySelector('#studio-intro').content.cloneNode(true))
    // Oversize crops stay inside their own photo windows on mobile.
    for (const work of works) {
      const image = work.querySelector('img')
      const crop = document.createElement('div')
      crop.className = 'print-window'
      image.replaceWith(crop)
      crop.append(image)
    }
    // Group the introduction with the shorter cards on a phone.
    // On desktop the introduction scrolls away before the cards pin.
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
  // Ease the pin and release over the same short distance. Give the four
  // opening prints more room to grow before the horizontal rail starts.
  const soften = compactSpread && params.get('turn') !== 'classic'
  const corner = () => soften && !narrow.matches && !reduce.matches && innerHeight > 450
    ? Math.min(220,Math.round(innerHeight * .18)) : 0
  // Desktop campaign entrance: start growing as the four prints
  // reach the bottom of the viewport, instead of lifting them first.
  // The main campaign opts in by default. Keep classic available as a
  // stable comparison URL, and leave other campaign studies untouched.
  const shadeZoom = params.get('shadezoom') || document.currentScript.dataset.shadezoomDefault
  const earlyZoom = () => campaignGallery && entrance === 'spread' &&
    shadeZoom === 'early' && !narrow.matches && !reduce.matches && innerHeight > 450 &&
    matchMedia('(hover:hover) and (pointer:fine)').matches
  const opening = () => {
    if (entrance === 'strip') return works[0].offsetWidth
    const turn = corner()
    if (earlyZoom() && turn) return Math.round(innerHeight * .18)
    return campaignGallery && turn ? Math.min(470,Math.round(innerHeight * .38)) : turn
  }
  // Hold the first full spread briefly in scroll space. The same pixels
  // retrace on reversal, with no timer or change to the enlargement.
  const settle = () => campaignGallery ? Math.round(corner() * .6) : 0
  const railStart = () => opening() + settle()
  const meter = document.documentElement.dataset.meter
  // Keep the other choices when comparing one aspect in the D drawer.
  const ending = document.documentElement.dataset.return || 'focus'
  const snap = document.documentElement.dataset.snap
  const free = snap === 'off'
  const scrollMode = free ? 'free' : snap || 'guided'
  const card = document.documentElement.dataset.card || 'outline'
  const about = params.get('about') || (view === 'flow' ? 'scenes' : 'original')
  const cardMotion = params.get('reveal') === 'scroll' ? 'scroll' : 'classic'
  const outlineView = ['flow','sideways'].includes(view)
  const choices = document.querySelectorAll('#rev-drawer :is([data-reveal-study],[data-type-study],[data-entry-study],[data-meter-study],[data-scroll-study],[data-return-study],[data-card-study],[data-about-study],[data-menu-study],[data-study])')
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
    if ((item.revealStudy || cardMotion) === 'scroll') url.searchParams.set('reveal','scroll')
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
      || item.scrollStudy === scrollMode || item.returnStudy === ending || item.revealStudy === cardMotion) {
      link.setAttribute('aria-current','true')
    } else link.removeAttribute('aria-current')
  }
  document.addEventListener('reviewchange', e => {
    if (!e.detail.open) return
    const part = document.querySelector('#sections [aria-current]')?.hash
    for (const link of document.querySelectorAll('[data-reveal-study]')) {
      link.hash = ['#versions','#finale','#about'].includes(part) ? part : '#versions'
    }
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
    let down
    const drive = view === 'flow' ? horizontalScroll(() => { down = null }) : null
    if (entrance === 'strip') {
      pictures.style.setProperty('--count',works.length)
      works.forEach((work,i) => work.style.setProperty('--order',i))
    }
    pictures.tabIndex = 0
    let stops = [], active = 0, measure = null
    const looping = () => nativeGallery() && !free && works.length >= 5
    let origin = 0, near = false
    // The next print may currently be on the other end of the row.
    // Prepare it by logical number, before Safari sees the new order.
    function prepare(index) {
      if (!near || !looping()) return
      for (const offset of [0,1,-1,2,-2]) {
        const image = works[loop(index+offset,works.length)].querySelector('img')
        if (image.loading !== 'eager') image.loading = 'eager'
        if (offset) image.decode?.().catch(()=>{})
      }
    }
    // Put a few prints on either side of the current one. Only the visual
    // order changes. Captions, keyboard stops and reading order stay 01–08.
    function arrange(index) {
      origin = loop(index - Math.floor((works.length - 1) / 2),works.length)
      works.forEach((work,i) => { work.style.order = i < origin ? '1' : '' })
      // The first print alone is inset to the text margin.
      const inset = parseFloat(getComputedStyle(works[0]).scrollMarginInlineStart)
      const left = works[origin].offsetLeft - (origin === 0 ? inset : 0)
      stops = works.map((work,i) => ({index:i,x:work.offsetLeft - left - (i === 0 ? inset : 0)}))
    }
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
      prepare(active)
      printLabels?.forEach((label,i) => label.classList.toggle('visible', i === stops[active].index))
      show.classList.toggle('turned', active > 0)
      Array.from(pages.children).forEach((dot,i) => {
        dot.setAttribute('aria-pressed', i === active)
        dot.tabIndex = i === active ? 0 : -1
      })
    }
    function layout() {
      const width = [pictures.clientWidth,works[0].offsetWidth,pictures.scrollWidth,narrow.matches,opening(),corner()].join(':')
      if (width === measure) return
      measure = width
      const first = stops[active]?.index
      const step = (cards || narrow.matches) ? 1 : 2
      const end = pictures.scrollWidth - pictures.clientWidth
      if (nativeGallery()) show.style.removeProperty('--travel')
      else if (drive) show.style.setProperty('--travel', (end + railStart() + corner())+'px')
      if (campaignGallery) pictures.classList.toggle('looping',looping())
      if (looping()) arrange(first ?? 0)
      else {
        if (origin) {
          works.forEach(work => { work.style.order = '' })
          origin = 0
        }
        const start = works[0].offsetLeft
        stops = []
        for (let i=0;i<works.length;i+=step) {
          const x = Math.min(end,works[i].offsetLeft-start)
          if (stops.length && x-stops.at(-1).x<2) break
          stops.push({index:i,x})
        }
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
      // Respect a restored horizontal offset on entry. On resize align
      // the chosen print with its new measured position.
      if (looping() || !nativeGallery() || first != null) choose(Math.min(stops.length-1,Math.floor((first ?? 0)/step)),true)
      mark()
    }
    layout()
    const resize = new ResizeObserver(layout)
    resize.observe(works[0])
    resize.observe(pictures)
    if (drive) {
      // Start as the section approaches. On a direct link the visitor
      // can swipe before the first intersection callback.
      const warm = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) loadPrints()
      },{rootMargin:'75% 0px'})
      function loadPrints() {
        warm.disconnect()
        near = true
        prepare(active)
        if (!nativeGallery() || !navigator.connection?.saveData) {
          works.forEach(work => { work.querySelector('img').loading = 'eager' })
        }
      }
      if (nativeGallery() && location.hash === '#collaborations') loadPrints()
      else warm.observe(show)
    }
    if (campaignGallery) {
      narrow.addEventListener('change',layout)
      addEventListener('pageshow',mark)
      // Never rewrite scrollLeft during a swipe or its momentum. Once the
      // browser snaps, rotate only when we run low on prints on either side.
      let timer, touching = false
      function settlePrints() {
        clearTimeout(timer)
        if (touching || !looping()) return
        mark()
        const slot = loop(active - origin,works.length)
        // Keep at least three prints ahead on an eight-print rail.
        // A rapid second swipe can start before the first scrollend.
        const buffer = Math.min(3,Math.floor((works.length - 1)/2))
        if (slot >= buffer && slot < works.length - buffer) return
        arrange(active)
        choose(active,true)
      }
      // A touch can interrupt a snap without delivering scrollend.
      // Wait for quiet on both paths and never recenter under a finger.
      function idle() {
        clearTimeout(timer)
        if (!touching && looping()) timer = setTimeout(settlePrints,100)
      }
      for (const event of ['touchstart','touchend','touchcancel']) {
        pictures.addEventListener(event,e => { touching = !!e.touches.length; idle() },{passive:true})
      }
      pictures.addEventListener('scrollend',settlePrints)
      pictures.addEventListener('scroll',idle,{passive:true})
    }
    pictures.addEventListener('scroll',mark,{passive:true})
    // A focused spread can stay focused long after scrolling back to the bulb.
    const inView = () => {
      const {top,bottom} = pictures.getBoundingClientRect()
      return bottom > 0 && top < innerHeight
    }
    pictures.addEventListener('keydown',e => {
      if (inView()) horizontalKeys(e,active,stops.length,choose)
    })
    pages.addEventListener('keydown',e => {
      if (!inView()) return
      horizontalKeys(e,[...pages.children].indexOf(e.target),stops.length,i => {
        pages.children[i].focus({preventScroll:true})
        choose(i)
      })
    })
    pictures.addEventListener('pointerdown',e => { down = [e.clientX,e.clientY] })
    pictures.addEventListener('pointercancel',() => { down = null })
    pictures.addEventListener('click',e => {
      if (!down || Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>9) return
      // A tap on the next partially visible print brings it into view.
      if (nativeGallery()) {
        const index = works.indexOf(e.target.closest('.work'))
        if (index >= 0) choose(Math.min(index,stops.length-1))
        return
      }
      // The smaller desktop prints span two different spreads.
      const prints = compactSpread && !narrow.matches
      if (drive?.enabled() && (((entrance === 'strip' || prints) && pinTop() + opening() > 2) ||
          (prints && show.getBoundingClientRect().bottom < innerHeight + corner() - 2))) {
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
    if (campaignGallery) narrow.addEventListener('change',() => {
      if (!nativeGallery()) return
      bookmark = null
      show.classList.remove('held','passing')
      removeEventListener('scroll',release,true)
    })
    document.addEventListener('re27sectiontrip', ({detail:trip}) => {
      if (nativeGallery() || getComputedStyle(frame).position !== 'sticky') return
      // On the main desktop study, select the fully opened first pair
      // rather than the introduction or an old horizontal bookmark.
      // Keep the rail expanded during this trip so the visual zoom
      // follows native scrolling and a wheel interruption stays natural.
      if (trip.dest === chapter && earlyZoom()) {
        bookmark = null
        show.classList.remove('held','passing')
        removeEventListener('scroll',release,true)
        trip.top = scrollY + pinTop() + railStart()
        return
      }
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
        if (nativeGallery()) return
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

  // Round just the change of direction at either end. The middle remains
  // one-to-one, including reverse scroll, without a time-based catch-up.
  function horizontalScroll(cancelClick) {
    const mode = matchMedia('(prefers-reduced-motion:no-preference) and (min-height:451px)')
    const enabled = () => mode.matches && !nativeGallery()
    const position = () => -pinTop() - railStart()
    const reach = () => pictures.scrollWidth - pictures.clientWidth
    // Use the chapter picker's existing route. It bookmarks the active
    // photograph, collapses the extra travel and moves focus to About.
    const aboutLink = document.querySelector('#sections a[href="#about"]')
    const skip = document.querySelector('#exploded .skip-parts')?.cloneNode(true)
    if (skip && aboutLink) {
      skip.className = 'skip-gallery'
      skip.setAttribute('aria-label','Skip gallery and go to Beyond the bulb')
      skip.addEventListener('click', () => aboutLink.click())
      pictures.before(skip)
    }
    function render() {
      if (!enabled()) return
      const end = reach()
      const y = position()
      if (skip) {
        const disabled = end <= 0 || y < -settle()-1 || y > end + 1
        if (skip.disabled !== disabled) skip.disabled = disabled
      }
      if (show.classList.contains('held')) return
      let x = show.classList.contains('passing') ? 0 : Math.max(0,Math.min(y,end))
      if (soften) {
        const span = Math.min(end / 2,innerHeight * .085,94)
        const distance = Math.min(x,end - x)
        if (distance < span) {
          const offset = distance * (1 - distance / span) ** 2
          x += x < end / 2 ? -offset : offset
        }
      }
      if (Math.abs(pictures.scrollLeft-x) >= .5) pictures.scrollLeft = x
    }
    function select(x) {
      window.scrollTo({top:window.scrollY - position() + x,behavior:'smooth'})
    }
    // Scroll events already arrive in the browser's rendering cycle.
    // Avoid a second frame of latency on the entry and on fast reversals.
    addEventListener('scroll',render,{passive:true})
    new ResizeObserver(render).observe(show)
    mode.addEventListener('change',render)
    addEventListener('pageshow',render)

    // Sideways input moves the same distance while the gallery is pinned.
    // Vertical gestures, including their momentum, stay with the browser.
    const pinned = y => y >= -railStart()-1 && y <= reach()+corner()+1
    function move(start,dx,y = start) {
      // A deliberate sideways drag can turn the first spread immediately.
      const from = dx > 0 && start >= -settle() ? Math.max(0,start) : start
      const target = Math.min(reach()+corner(),Math.max(-railStart(),from+dx))
      window.scrollBy({top:target-y,behavior:'instant'})
    }
    pictures.addEventListener('wheel',e => {
      if (!enabled() || e.ctrlKey || e.metaKey || !e.cancelable || Math.abs(e.deltaX)<Math.max(1,Math.abs(e.deltaY)*1.5)) return
      const y = position()
      if (!pinned(y)) return
      e.preventDefault()
      const dx = e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pictures.clientWidth : 1)
      move(y,dx)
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
      if (!e.buttons || !enabled() || !pinned(position())) {
        cancelClick()
        release()
        return
      }
      const dx = drag.x - e.clientX
      if (!drag.active) {
        if (Math.abs(dx) < 8) return
        if (Math.abs(dx) < Math.abs(drag.y-e.clientY)) {drag = null;return}
        drag.active = true
        // A drag ending near its origin must not also advance a spread.
        cancelClick()
        pictures.setPointerCapture(e.pointerId)
      }
      move(drag.start,dx,position())
    })
    const release = () => {drag = null}
    // Before capture, a press can be released outside the pictures.
    addEventListener('pointerup',release,true)
    addEventListener('blur',release)
    pictures.addEventListener('lostpointercapture',release)
    pictures.addEventListener('pointercancel',release)
    return {enabled,render,select}
  }

  function foldout() {
    // Finish opening before the photographs start travelling sideways.
    // Scroll changes only the visual crops, never the page geometry.
    // A fling or a chapter link can jump over the entire header between
    // frames. Update the crop even when the header never intersected.
    const chapter = show.closest('#collaborations')
    let lastEdge, lastApproach, lastClosing, lastOffset
    const draw = () => {
      if (nativeGallery() || show.classList.contains('held')) return
      const rect = header.getBoundingClientRect()
      const top = chapter.getBoundingClientRect().top
      const bounds = show.getBoundingClientRect()
      const passing = show.classList.contains('passing')
      const bottom = (introInside() ? bounds.top : rect.bottom) - (passing ? top : 0)
      const turn = passing ? 0 : corner()
      // Rise into place before the section reaches its anchor. Keep this
      // separate from the later expansion and the horizontal travel.
      if (compactSpread) {
        const approach = reduce.matches ? 1 : clamp(1 - top / Math.max(innerHeight * .4, innerHeight - (rect.bottom - top)))
        if (approach !== lastApproach) {
          lastApproach = approach
          pictures.style.setProperty('--approach',approach.toFixed(4))
        }
        // The top edge normally goes from moving with the page to stopped
        // in a single frame at the sticky boundary. Ease off that velocity
        // over the last part of the lift. Mirror it at the bottom edge.
        const remaining = bounds.bottom - innerHeight
        const easePin = y => Math.max(0,turn - Math.abs(y)) ** 2 / (4 * turn)
        const offset = turn ? easePin(bottom) - easePin(remaining) : 0
        if (offset !== lastOffset) {
          lastOffset = offset
          pictures.style.setProperty('--pin-offset',offset.toFixed(2)+'px')
        }
        const exit = (turn - remaining) / (innerHeight * .4 + turn)
        const closing = reduce.matches || narrow.matches || passing ? 0 : clamp(exit)
        if (closing !== lastClosing) {
          lastClosing = closing
          pictures.style.setProperty('--closing',(closing * closing * (3 - 2 * closing)).toFixed(5))
        }
      }
      const grow = campaignGallery && !passing ? opening() : turn
      const inset = entrance === 'strip' ? opening() : 0
      // Match the compact four-up crop (scale .432, height capped at
      // 122% of the stage). Begin with its bottom just inside the screen.
      // The same scroll mapping retraces on reverse scroll.
      const start = earlyZoom() && !passing
        ? innerHeight * .96 - .432 * Math.min(innerWidth * .625,pictures.clientHeight * 1.22)
        : rect.bottom - top
      const t = reduce.matches || (entrance && innerHeight <= 450) || introInside() ? 0
        : compactSpread
        ? clamp((bottom + grow) / (start + grow))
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
  // Both entrance studies keep the card-to-sheet transition.
  document.documentElement.dataset.openCards = cardMotion
  if (cardMotion === 'scroll') openCards()
  else {
    // On a native view timeline leave the animation attached. Adding it
    // on intersection can paint a full-size photo for one frame in Safari.
    const trackPlates = CSS.supports('(view-timeline-name:--editions) and (animation-range:entry 0% entry 80%)')
    for (const card of document.querySelectorAll('#finale .chapter-card,.studio-plates figure')) {
      const image = card.querySelector('img')
      const frame = document.createElement('picture')
      image.replaceWith(frame)
      frame.append(image)
      card.classList.add('edition-entry')
      if (trackPlates && card.matches('.studio-plates figure')) card.classList.add('entered')
      else card.dataset.enter = ''
    }
  }

  // Measure the untransformed rows. Nothing here changes the assembly
  // landing, the mobile swipe distance or the length of a section jump.
  function openCards() {
    const shop = document.querySelector('#versions')
    const chapters = document.querySelector('#finale nav')
    const plates = [...document.querySelectorAll('.studio-plates figure')]
    const rows = [shop,chapters,...plates]
    const visible = new Set()
    shop.removeAttribute('data-enter')
    for (const card of chapters.children) card.removeAttribute('data-enter')
    function draw() {
      if (!visible.size) return
      const changes = []
      for (const row of visible) {
        const {top,height} = row.getBoundingClientRect()
        const travel = Math.min(innerHeight * .60, height * .96)
        const t = reduce.matches ? 1 : clamp((innerHeight - top) / Math.max(1,travel))
        const rest = t === 1 ? '' : (1 - t*t*(3-2*t)).toFixed(4)
        if (row.style.getPropertyValue('--fold') !== rest) changes.push([row,rest])
      }
      for (const [row,rest] of changes) row.style.setProperty('--fold',rest)
    }
    const watch = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (isIntersecting) visible.add(target)
        else {
          visible.delete(target)
          target.style.removeProperty('--fold')
        }
      }
      draw()
    },{rootMargin:'25% 0px'})
    for (const row of rows) watch.observe(row)
    addEventListener('scroll',draw,{passive:true})
    addEventListener('resize',draw)
    reduce.addEventListener('change',draw)
  }

  // Use stills throughout the triptych. The separate scenes study keeps
  // its own controls and films.
  function studioTriptych() {
    const section = document.querySelector('#about')
    const source = section.querySelector('template').content.cloneNode(true)
    const heading = section.querySelector('.practice')
    const photo = section.querySelector('.installation img')
    const row = document.createElement('div')
    row.className = 'studio-plates'
    const statement = heading.querySelector('.statement').textContent.trim()
    heading.replaceChildren(heading.querySelector('h2'))
    source.querySelectorAll('.practice-notes button').forEach(note => {
      const {plate:still,plateAlt} = note.dataset
      const plate = document.createElement('figure')
      const copy = document.createElement('figcaption')
      note.querySelector('span').remove() // Only the numbered version uses the index.
      copy.textContent = still ? note.textContent.trim() :
        statement + ' Here, eight Re27 pendants hang at different heights.'
      const image = still ? new Image() : photo
      if (still) {
        image.loading = 'lazy'
        image.src = '../portfolio/' + still + '.webp'
        image.alt = plateAlt
      }
      plate.append(image,copy)
      row.append(plate)
    })
    section.classList.add('triptych')
    section.replaceChildren(heading,row)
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
  const campaignReturn = document.body.classList.contains('frame-compact-campaign')
  const reel = hero.querySelector('.reel')
  const movie = reel.querySelector('video')
  function cueOpening() {
    // Never show a frame left over from the previous visit to the film.
    // The poster is frame zero and remains in place until 'playing'.
    if (movie.paused && movie.currentTime > 0 && !movie.seeking) {
      movie.classList.remove('loaded')
      movie.currentTime = 0
    }
  }
  const scrollKey = e => ['ArrowDown','PageDown',' ','End'].includes(e.key)
  let returning = false
  function restart(speed = 0) {
    if (returning || document.querySelector('body.section-trip,dialog[open],#sections.expanded,#rev-drawer[open]')) return
    returning = true
    const guardFilm = campaignReturn && focusReturn
    const page = document.documentElement
    const touchLayout = matchMedia('(max-width:860px), (any-pointer:coarse)').matches
    // Opt-in study: never replace Safari's native document scrollport.
    // The first opening already paints correctly with that scrollport.
    const nativeReturn = guardFilm && touchLayout &&
      page.classList.contains('re27-overlay') && page.dataset.replay === 'native'
    function reset() {
      history.replaceState(null,'','#top')
      window.scrollTo({top:0, behavior:'instant'})
      window.re27Study?.arrive?.(hero, true)
      hero.tabIndex = -1
      if (!nativeReturn) hero.focus({preventScroll:true})
    }
    if (reduce.matches && !guardFilm) {
      reset()
      returning = false
      return
    }
    // Suppress only the momentum that triggered this return. A tail
    // reaching the film would otherwise immediately advance to the bulb.
    const lock = new AbortController()
    const holdPage = !nativeReturn && guardFilm && page.classList.contains('re27-overlay') &&
      touchLayout && page.clientWidth === innerWidth
    let tail = 0, lastWheel = 0, lastDelta = 0
    const quiet = guardFilm ? 130 : 120
    function release() {
      clearTimeout(tail)
      lock.abort()
      if (holdPage) page.classList.remove('replay-held')
      if (nativeReturn) page.classList.remove('replay-native')
      hero.classList.remove('replaying')
    }
    function drain(delay = quiet) {
      clearTimeout(tail)
      tail = setTimeout(release,delay)
    }
    const protect = e => {
      if (e.ctrlKey || e.metaKey || e.touches?.length > 1) return
      if (e.type === 'keydown' && !scrollKey(e)) return
      if (tail) {
        // A single trackpad fling can grow again or deliver identical
        // ticks across the jump. Wait for silence, not a change of size.
        if (guardFilm) {
          if (e.type === 'keydown' && !e.repeat) return release()
          if (e.type === 'wheel' && (e.deltaY <= 0 || Math.abs(e.deltaX) > e.deltaY)) return
        } else if (e.type !== 'wheel' || !lastDelta || e.deltaMode || e.deltaY < 0 ||
            e.deltaY > lastDelta*1.5+2 || (e.deltaY === lastDelta && lastDelta >= 40)) return release()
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
    function openFilm(cue = true) {
      if (cue) cueOpening()
      // Stop native momentum under the bridge, before the page jumps.
      // Keep the hero in document coordinates for Safari's toolbars.
      if (holdPage) page.classList.add('replay-held')
      if (nativeReturn) page.classList.add('replay-native')
      reset()
      // A scroll already running on the compositor can still deliver a
      // final offset after the reset, even with new wheel events blocked.
      // Keep it out of the assembly until the film is uncovered.
      addEventListener('scroll', e => {
        if (e.target === document && scrollY > 0) {
          e.stopImmediatePropagation()
          if (tail) drain()
          window.scrollTo({top:0,behavior:'instant'})
        }
      },{capture:true,passive:true,signal:lock.signal})
    }
    function complete() {
      // Touch inertia can survive scrollTo without another touchmove.
      // Allow a new touch immediately, even while wheel input drains.
      if (guardFilm) hero.classList.remove('replaying')
      if (performance.now()-lastWheel >= 120) lastDelta = 0
      if (lastDelta > 0 || focusReturn) {
        for (const type of ['pointerdown','touchstart','pagehide']) {
          addEventListener(type, release, {capture:true,passive:true,signal:lock.signal})
        }
        // Count silence during the reveal as well. A continuing fling
        // still renews the full guard, but a new swipe can start promptly.
        const elapsed = performance.now() - lastWheel
        drain(guardFilm ? Math.max(78,quiet - elapsed) : quiet)
      } else release()
      returning = false
    }

    if (reduce.matches) {
      openFilm()
      complete()
      return
    }

    if (focusReturn) {
      // Measure the visible footer before either path changes the page.
      const bounds = details.getBoundingClientRect()
      const {transform,filter} = getComputedStyle(poster)
      const distance = Math.max(0,bounds.bottom)
      const duration = Math.min(570, 300 + distance * .5, speed ? Math.max(180, 2.5 * distance / speed) : Infinity)
      // First control point sets the initial velocity, final one lands flat.
      const slope = speed ? Math.min(3, speed * duration / Math.max(1,distance)) : 1.25
      const html = document.documentElement
      const floating = html.classList.contains('re27-overlay')
      // A full-width fixed layer at the top can make Safari paint a solid
      // bar. Return to the real hero first and lift the footer above it
      // in document coordinates. Keep this choice stable during rotation.
      const inPage = floating && campaignReturn && touchLayout
      cueOpening()
      contact.style.setProperty('--replay-height',contact.offsetHeight+'px')
      if (inPage) {
        html.classList.add('replay-in-page')
        contact.classList.add('bridging')
      }
      hero.classList.add('replaying')
      contact.classList.add('replaying')
      if (!floating || nativeReturn) openFilm(false)
      const lift = details.animate([
        {transform:'translateY(' + bounds.top + 'px)'},
        {transform:'translateY(-100%)'}
      ],{duration,endDelay:guardFilm ? Math.max(0,410-duration) : 0,easing:'cubic-bezier(.3,'+(slope*.3)+',.48,1)',fill:'both'})
      const sharpen = node => node.animate([
        {transform,filter},
        {transform:'scale(1)',filter:'blur(0px) brightness(1)'}
      ],{duration:Math.max(560,duration),easing:'cubic-bezier(.27,.56,.3,1)'})
      // On the native study the poster alone supplies the focus transition.
      // Leave the actual hero unfiltered in its original document layer.
      const focus = nativeReturn ? null : sharpen(reel)
      // Continue the gesture on this frame, even when the compositor
      // needs another frame to bring the movie onscreen.
      const start = document.timeline.currentTime
      if (start != null) {
        lift.startTime = start
        if (focus) focus.startTime = start
      }
      let jump = 0, cover, fade
      function uncover() {
        contact.classList.remove('bridging')
        cover?.cancel()
        fade?.cancel()
      }
      if (inPage) {
        // Safari can briefly unpaint the document when the toolbar
        // expands on scrollTo(0). Keep the already visible photo on its
        // own layer across the jump, following the very same focus curve.
        cover = sharpen(poster)
        if (start != null) cover.startTime = start
        if (nativeReturn) {
          // The poster is already at document zero, alongside the real
          // hero. No fixed, full-width layer has to cross the toolbar.
          fade = bridge.animate([{opacity:1},{opacity:0}],{delay:110,duration:190,fill:'forwards'})
          fade.onfinish = uncover
        } else {
          jump = requestAnimationFrame(() => {
            jump = requestAnimationFrame(() => {
              jump = 0
              openFilm(false)
              fade = bridge.animate([{opacity:1},{opacity:0}],{delay:65,duration:90,fill:'forwards'})
              fade.onfinish = uncover
            })
          })
        }
      }
      // Let the footer edge clear the centre line before the title appears.
      for (const word of hero.querySelectorAll('h1 span')) {
        word.animate([{opacity:0,transform:'translateX(var(--inset-x, 0px))'},
          {opacity:1,transform:'none'}],{
          delay:duration * .24,duration:430,easing:'cubic-bezier(.21,.66,.24,1)',fill:'backwards'
        })
      }
      // Let the final blur fade finish independently of input. By this
      // point the footer has cleared and the mobile cover is gone.
      const landing = guardFilm ? lift : focus
      landing.onfinish = landing.oncancel = () => {
        landing.onfinish = landing.oncancel = null
        if (jump) cancelAnimationFrame(jump)
        if (floating && (!inPage || jump)) openFilm(false)
        if (inPage) uncover()
        hero.querySelector('h1').classList.remove('departed')
        contact.classList.remove('replaying')
        contact.style.removeProperty('--replay-height')
        lift.cancel()
        if (inPage) {
          // Restore hit testing before the next touch. The momentum
          // guard can drain independently of the visual transition.
          hero.classList.remove('replaying')
          html.classList.remove('replay-in-page')
        }
        complete()
      }
      return
    }

    // Keep the original wipe and index studies available for comparison.
    const veil = document.createElement('div')
    veil.className = 'return-veil'
    veil.setAttribute('aria-hidden','true')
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
    photo.animate([{transform:'scale(1)',filter:'blur(0px) brightness(1)'}],
      {duration:620,delay:cover.effect.getTiming().duration,
       easing:'cubic-bezier(.22,.64,.24,1)',fill:'both'})
    cover.onfinish = () => {
      openFilm()
      const reveal = veil.animate([{opacity:1},{opacity:0}], {duration:480,delay:140,easing:'ease-in-out',fill:'both'})
      reveal.onfinish = () => {
        veil.remove()
        complete()
      }
    }
  }
  bridge.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    restart()
  })

  if (focusReturn) {
    // Match the actual video crop, including the extra area behind iOS chrome.
    const matchReel = () => {
      poster.style.height = reel.offsetHeight + 'px'
      poster.style.setProperty('--edge-shade',getComputedStyle(reel,'::after').backgroundImage)
    }
    new ResizeObserver(matchReel).observe(reel)
    matchReel()
    // Measure the edge of the black page above the stationary picture.
    // Follow the actual scroll, including inertial scrolling after touchend.
    const returnAt = campaignReturn ? .66 : .5
    let previous = scrollY, clarity = 0, lastScroll = 0, speed = 0
    function focusFrame(e) {
      const y = scrollY
      const down = e.type === 'scroll' && y > previous
      if (e.type === 'scroll') {
        const dt = e.timeStamp - lastScroll
        const sample = Math.min(6,(y-previous)/Math.max(8,dt))
        speed = !down || dt > 95 ? 0 : speed ? speed * .4 + sample * .6 : sample
        lastScroll = e.timeStamp
      }
      previous = y
      if (returning || reduce.matches || (window.visualViewport?.scale || 1) !== 1) return
      const rect = details.getBoundingClientRect()
      const amount = Math.min(returnAt,clamp(1 - rect.bottom / innerHeight))
      if (amount !== clarity) {
        if (!clarity) cueOpening()
        clarity = amount
        poster.style.setProperty('--clarity',clarity)
        if (campaignReturn) {
          // Ease only the extra blur away. At the trigger the original
          // filter and its rate of change match the film handoff again.
          const t = clarity / returnAt
          poster.style.setProperty('--defocus',1 - t * t * (3 - 2 * t))
        }
      }
      // Leave the footer under direct scroll control for longer. Reversing
      // or stopping on a contact link never starts a delayed return.
      if (down && rect.top < -2 && amount >= returnAt && !window.re27Study?.cardReturn) restart(speed)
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
