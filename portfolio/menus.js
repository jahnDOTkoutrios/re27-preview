// Each menu keeps the campaign's chapter links, focus order and popover.
;(() => {
  const params = new URLSearchParams(location.search)
  const study = params.get('nav')
  const menu = document.querySelector('#sections')
  const trigger = document.querySelector('.dock .chapter-label')
  if (!/^[0-6]$/.test(study) || !menu || !trigger) return

  if (params.get('open') === '1') preview()
  if (study === '0') return

  const links = [...menu.querySelectorAll('a')]
  const current = () => menu.querySelector('a[aria-current]') || links[0]
  const body = document.createElement('div')
  body.className = 'nav-layout'
  body.append(...menu.children)
  menu.append(body)
  menu.dataset.nav = study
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
  if (marks[study]) {
    const icon = trigger.querySelector('svg')
    const path = document.createElementNS(icon.namespaceURI,'path')
    path.setAttribute('d',marks[study])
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
  if (study === '2') {
    const side = (label, items) => {
      const col = document.createElement('div')
      const name = document.createElement('p')
      name.textContent = label
      col.append(name,...items)
      return col
    }
    const split = links.findIndex(link => link.hash === '#collaborations')
    links[0].textContent = 'Film'
    body.replaceChildren(side('Re27',links.slice(0,split)),side('iiode',links.slice(split)))
  }
  if (study === '3') {
    divide.remove()
    links.forEach(link => link.prepend(imageFor(link,true)))
    onOpen = () => {
      links.forEach(link => { link.querySelector('img').src = '../' + pictures[link.hash] })
      onOpen = () => {}
    }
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
