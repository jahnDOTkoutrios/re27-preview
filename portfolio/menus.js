// Each menu keeps the campaign's chapter links, focus order and popover.
;(() => {
  const params = new URLSearchParams(location.search)
  const study = params.get('nav')
  const menu = document.querySelector('#sections')
  const trigger = document.querySelector('.dock .chapter-label')
  if (!/^(?:[0-6]|[23][abc])$/.test(study) || !menu || !trigger) return

  if (params.get('open') === '1') preview()
  if (study === '0') return

  const body = document.createElement('div')
  body.className = 'nav-layout'
  body.append(...menu.children)
  menu.append(body)
  menu.dataset.nav = study
  if (study === '3b') {
    // The opening film still has a dock label.
    // Keep its marker outside the visible links and the thumbnail loader.
    const film = body.querySelector('a[href="#top"]')
    film.hidden = true
    menu.prepend(film)
    const compact = menu.hasAttribute('data-compact')
    const services = document.createElement('a')
    services.href = 'https://services.iiode.com/'
    services.textContent = 'Services'
    body.append(services)
    if (params.get('labels') === 'on') menu.dataset.labels = 'on'
    // Desktop variants share 3b's markup, tab order and phone layout.
    const layouts = document.querySelectorAll('#rev-drawer [data-menu-study="3b"]')
    const picker = params.get('picker') ?? (compact && !menu.dataset.labels ? 'bottom' : null)
    if (picker && [...layouts].some(a => a.dataset.picker === picker)) menu.dataset.picker = picker
    for (const a of layouts) a.classList.toggle('current-menu',a.dataset.picker === menu.dataset.picker)
  }
  const links = [...body.querySelectorAll('a')]
  const current = () => body.querySelector('a[aria-current]') || links[0]
  const divide = body.querySelector('hr')
  links.forEach((a,i) => {
    a.style.setProperty('--order', i)
    a.dataset.no = String(i + 1).padStart(2,'0')
  })

  // Open-state cross stays on the original button, irrespective of the study.
  const marks = {
    2:'M2 3h4M2 8h4M2 13h4M10 3h4M10 8h4M10 13h4',
    3:'M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z',
    4:'M2 3h1M2 8h1M2 13h1M6 3h8M6 8h8M6 13h8',
    5:'M2 6h1v4H2zM6 6h4v4H6zM13 6h1v4h-1z',
    6:'M1.5 6V2h4M10.5 2h4v4M1.5 10v4h4M10.5 14h4v-4'
  }
  // The filmstrip keeps the original two strokes, which rotate into the cross.
  const mark = study === '3b' ? null : marks[study[0]]
  if (mark) {
    const icon = trigger.querySelector('svg')
    const path = document.createElementNS(icon.namespaceURI,'path')
    path.setAttribute('d',mark)
    path.setAttribute('class','nav-mark')
    icon.classList.add('has-mark')
    icon.append(path)
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const pictures = {
    '#top':'cuts/Re27-intro-film.webp',
    '#exploded':'assembly/032.webp',
    '#versions':'site/duo-1200.webp',
    '#specifications':'site/part-d.svg',
    '#finale':'macro/Re27_C1S3_06.webp',
    '#collaborations':'portfolio/gerber.webp',
    '#about':'site/group.webp',
    '#contact':'site/iiode.svg'
  }
  const parts = study === '3b' && params.get('stills') === 'parts'
  if (study === '3b') {
    Object.assign(pictures, {
      '#exploded':parts ? 'assembly/024.webp' : 'cuts/Re27_C3S1_06.webp',
      '#specifications':parts ? 'site/part-a.svg' : 'site/part-b.svg'
    })
  } else if (study === '3a' || study === '3c') {
    Object.assign(pictures, {
      '#top':'media/Re27_C3S1_05_web-1920.webp',
      '#versions':'site/pendant-1200.webp',
      '#specifications':'site/part-b.svg',
      '#contact':'site/iiode-touch.png'
    })
  }
  const imageFor = (link, defer = false) => {
    const img = new Image()
    img.draggable = false
    img.alt = ''
    img.decoding = 'async'
    img.className = 'nav-picture'
    img.dataset.chapter = link.hash.slice(1)
    if (!defer) img.src = '../' + pictures[link.hash]
    return img
  }
  let onOpen = () => {}
  const split = links.findIndex(link => link.hash === '#collaborations')
  const hybrid = study === '3b' || study === '3c'
  if (study.startsWith('2') || hybrid) {
    const side = (label, items) => {
      const col = document.createElement('div')
      const name = document.createElement('p')
      col.setAttribute('role','group')
      col.setAttribute('aria-label',label)
      name.textContent = label
      col.append(name,...items)
      return col
    }
    if (links[0].hash === '#top') links[0].textContent = 'Film'
    body.replaceChildren(side('Re27',links.slice(0,split)),side('iiode',links.slice(split)))
  }
  if (study.startsWith('3')) {
    divide.remove()
    const frames = hybrid ? links.slice(0,split) : links
    const clips = new Map()
    for (const link of frames) {
      const img = imageFor(link,true)
      if (study === '3') link.prepend(img)
      else {
        const label = document.createElement('span')
        label.textContent = link.textContent
        if (study === '3b' && !parts && link.dataset.preview) {
          const clip = document.createElement('video')
          clip.className = 'nav-picture'
          clip.setAttribute('aria-hidden','true')
          clip.defaultMuted = clip.muted = true
          clip.playsInline = true
          clip.poster = link.dataset.preview + '.webp'
          clip.preload = 'none'
          clips.set(link,clip)
          link.replaceChildren(clip,label)
        } else if (study === '3b' && (link.hash === '#versions' || (parts && link.hash === '#exploded'))) {
          const frame = document.createElement('picture')
          frame.append(img)
          link.replaceChildren(frame,label)
        } else link.replaceChildren(img,label)
      }
    }
    const motionAllowed = () => !reduced.matches && !navigator.connection?.saveData
    const prepare = () => {
      if (!motionAllowed()) return
      for (const [link,clip] of clips) {
        if (clip.hasAttribute('src')) continue
        clip.preload = 'auto'
        clip.src = link.dataset.preview + '.mp4'
      }
    }
    const pause = () => { for (const clip of clips.values()) clip.pause() }
    const replay = clip => {
      if (!motionAllowed()) return
      if (clip.currentTime) clip.currentTime = 0
      clip.play().catch(() => {}) // The poster remains if playback is blocked.
    }
    if (clips.size) {
      // Enter once per row. Leaving it lets that film play through independently.
      for (const [link,clip] of clips) {
        link.addEventListener('pointerenter', event => {
          if (event.pointerType === 'touch' || menu.inert || document.hidden) return
          prepare()
          replay(clip)
        })
      }
      // Warm the tiny silent films once the initial page is painted. A tap
      // can also prepare them immediately, within Safari's user gesture.
      if ('requestIdleCallback' in window) requestIdleCallback(prepare,{timeout:1800})
      else setTimeout(prepare,900)
      trigger.addEventListener('pointerenter',prepare,{once:true})
      trigger.addEventListener('pointerdown',prepare,{once:true})
      new MutationObserver(() => {
        if (menu.inert) pause()
      }).observe(menu,{attributes:true,attributeFilter:['inert']})
      reduced.addEventListener('change',() => { if (reduced.matches) pause() })
      document.addEventListener('visibilitychange',() => {
        if (document.hidden) pause()
        else if (!menu.inert) onOpen()
      })
    }
    const loadFrames = () => {
      prepare()
      for (const link of frames) {
        const clip = clips.get(link)
        if (clip) {
          replay(clip)
          continue
        }
        const img = link.querySelector('img')
        if (!img.hasAttribute('src')) img.src = '../' + pictures[link.hash]
      }
    }
    onOpen = loadFrames
    if (study === '3c') {
      const roll = body.firstElementChild
      const caption = document.createElement('span')
      caption.setAttribute('aria-hidden','true')
      roll.querySelector('p').append(caption)
      const previewFrame = link => {
        for (const frame of frames) frame.classList.toggle('preview',frame === link)
        caption.textContent = link?.textContent || ''
      }
      const restore = () => previewFrame(roll.querySelector('a:focus-visible, a[aria-current]'))
      onOpen = () => {
        loadFrames()
        restore()
      }
      roll.addEventListener('focusin',e => previewFrame(e.target.closest('a')))
      roll.addEventListener('focusout',restore)
      roll.addEventListener('pointerover',e => {
        const frame = e.target.closest('a')
        if (frame) previewFrame(frame)
      })
      roll.addEventListener('pointerleave',restore)
      // A tap is a normal link. Dragging across the roll previews the
      // chapter under the finger. Release off the strip to cancel.
      let start = null
      roll.addEventListener('pointerdown',e => {
        if (e.isPrimary && e.button === 0 && !e.metaKey && !e.ctrlKey && e.target.closest('a')) {
          start = {id:e.pointerId,x:e.clientX}
        }
      })
      const frameAt = e => frames.find(frame => {
        const r = frame.getBoundingClientRect()
        return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom
      })
      roll.addEventListener('pointermove',e => {
        if (start?.id !== e.pointerId || !e.buttons) return
        if (!roll.hasPointerCapture(e.pointerId)) {
          if (Math.abs(e.clientX - start.x) < 6) return
          roll.setPointerCapture(e.pointerId)
        }
        previewFrame(frameAt(e))
      })
      roll.addEventListener('pointerup',e => {
        start = null
        if (roll.hasPointerCapture(e.pointerId)) frameAt(e)?.click()
      })
      roll.addEventListener('pointercancel',() => { start = null; restore() })
    }
  }
  if (study === '2a') {
    const cursor = document.createElement('i')
    cursor.className = 'nav-display'
    cursor.setAttribute('aria-hidden','true')
    body.prepend(cursor)
    const point = link => {
      if (!link) return
      cursor.style.width = link.offsetWidth + 'px'
      cursor.style.height = link.offsetHeight + 'px'
      cursor.style.transform = 'translate(' + link.offsetLeft + 'px,' + link.offsetTop + 'px)'
    }
    const restore = () => point(menu.querySelector('a:focus-visible') || current())
    onOpen = restore
    menu.addEventListener('pointerover',e => point(e.target.closest('a')))
    menu.addEventListener('focusin',e => point(e.target.closest('a')))
    menu.addEventListener('pointerleave',restore)
    new ResizeObserver(() => { if (!menu.inert) restore() }).observe(body)
  }
  if (study === '5') {
    onOpen = () => {
      const link = current()
      menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2
    }
  }
  if (study === '1' || study === '6') {
    const display = document.createElement('div')
    display.className = 'nav-display'
    display.setAttribute('aria-hidden','true')
    body.prepend(display)
    const select = link => {
      if (!link) return
      if (study === '1') {
        display.style.transform = 'translateY(' + (link.offsetTop + link.offsetHeight/2 - 3) + 'px)'
      } else {
        Array.from(display.children).forEach((img,i) => img.classList.toggle('selected',links[i] === link))
      }
    }
    onOpen = () => {
      if (study === '6' && !display.childElementCount) display.append(...links.map(link => imageFor(link)))
      select(current())
    }
    menu.addEventListener('pointerover',e => {
      if (e.pointerType !== 'touch') select(e.target.closest('a'))
    })
    menu.addEventListener('focusin',e => select(e.target.closest('a')))
    menu.addEventListener('pointerleave',() => select(menu.querySelector('a:focus-visible') || current()))
  }
  trigger.addEventListener('click',() => {
    if (menu.classList.contains('expanded')) onOpen()
  })
  // The studies change row count at phone widths. Follow the rendered
  // positions, retaining the campaign's Home, End and Escape handling.
  if (study.length > 1) menu.addEventListener('keydown',e => {
    if (!e.key.startsWith('Arrow') || e.ctrlKey || e.metaKey || e.altKey || !links.includes(e.target)) return
    const horizontal = ['ArrowLeft','ArrowRight'].includes(e.key)
    const sign = ['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1
    const centre = link => {
      const r = link.getBoundingClientRect()
      const x = r.left + r.width/2, y = r.top + r.height/2
      return horizontal ? [x,y] : [y,x]
    }
    const [x,y] = centre(e.target)
    let next, best = Infinity
    for (const link of links) {
      const [u,v] = centre(link)
      const distance = sign * (u-x)
      const score = distance + Math.abs(v-y)*3
      if (distance > 1 && score < best) { next = link; best = score }
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    next?.focus()
  },true)
  // Up, down, Home, End and Escape already belong to the campaign.
  menu.addEventListener('keydown',e => {
    if (!['ArrowRight','ArrowLeft'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
    const i = links.indexOf(e.target)
    if (i < 0) return
    let step = e.key === 'ArrowRight' ? 1 : -1
    if (study === '2') step = i < 5 ? Math.min(5,links.length - 1 - i) : -5
    e.preventDefault()
    const next = links[(i + step + links.length) % links.length]
    next.focus()
    if (study === '5') menu.scrollTo({left:next.offsetLeft-(menu.clientWidth-next.offsetWidth)/2,behavior:reduced.matches?'instant':'smooth'})
  })

  // Preview URLs reveal the chosen menu once. The hash stays shareable.
  function preview() {
    const url = new URL(location.href)
    url.searchParams.delete('open')
    history.replaceState(history.state,'',url)
    if (location.hash === '#exploded') return
    let interacted = false
    const stop = () => { interacted = true }
    const inputs = ['pointerdown','keydown','wheel']
    for (const type of inputs) addEventListener(type,stop,{once:true,passive:true})
    addEventListener('pageshow',() => requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const type of inputs) removeEventListener(type,stop)
      if (interacted || trigger.closest('[inert],.show-parts') || !menu.inert ||
          document.querySelector('dialog[open]') || !trigger.getClientRects().length) return
      document.body.classList.add('using-pointer')
      trigger.click()
    })),{once:true})
  }
})()
