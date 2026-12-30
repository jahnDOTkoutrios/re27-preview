// Keep the lettering separate from the glass, icon and hit area. Each label
// retains its own last value while it rolls out of the chapter picker.
;(() => {
  const {view, meter:mode, return:ending} = document.documentElement.dataset
  if (view !== 'flow' || mode === 'dots') return
  const menu = document.querySelector('#sections')
  const button = document.querySelector('.dock .nav-pair .chapter-label')
  const pictures = document.querySelector('#collaborations .pictures')
  if (!menu || !button || !pictures) return

  // Retain every menu slot, including static labels that never run a meter.
  const labels = [...button.querySelectorAll('.section-name > span')]
    .map(label => label.hasAttribute('data-no-meter') ? null : label)
  const chapters = [...menu.querySelectorAll('a[href^="#"]')].map((link,i) => ({
    link, label:labels[i], section:document.querySelector(link.hash)
  }))
  const movie = labels[0] && document.querySelector('#top video')
  const assembly = document.querySelector('#exploded')
  const pose = assembly.querySelector('[data-pose]')
  const editions = document.querySelector('#versions')
  const contact = document.querySelector('#contact .contact-body')
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  const meter = document.createElement('span')
  meter.className = 'gallery-meter'
  meter.setAttribute('role','progressbar')
  button.before(meter)
  pictures.closest('#collaborations').classList.add('has-dock-meter')

  // Use the actual media/rail offset so touch, buttons, menu jumps and
  // reverse travel agree. The sixth interval is the return from F to lit.
  function fraction(section,next) {
    if (section.id === 'top' && !reduced.matches) {
      if (Number.isFinite(movie.duration) && movie.duration > 0) return movie.currentTime / movie.duration
      // Film and assembly can share document zero. Wait for metadata
      // instead of treating that zero-length interval as already complete.
      if (window.re27Study?.film) return 0
    }
    if (section === assembly) {
      const rail = assembly.querySelector('.part-rail')
      if (rail && rail.scrollHeight > rail.clientHeight) {
        if (assembly.classList.contains('show-message')) return 1
        if (pose.dataset.returning) return 1 - pose.value / pose.max / 6
        const intervals = rail.childElementCount - 1
        return rail.scrollTop / (rail.scrollHeight - rail.clientHeight) * intervals / 6
      }
    }
    if (section.id === 'collaborations' || section === editions) {
      const row = section === editions ? editions : pictures
      const travel = row.scrollWidth - row.clientWidth
      if (travel > 1) return row.scrollLeft / travel
    }
    // Match the 40% line where frame-ui switches the current chapter.
    // Focus returns to the film once half the photo is uncovered.
    const start = section.getBoundingClientRect().top - innerHeight * .4
    const end = next ? next.getBoundingClientRect().top - innerHeight * .4
      : ending === 'wipe' || reduced.matches ? section.getBoundingClientRect().bottom - innerHeight
      : contact.getBoundingClientRect().bottom - innerHeight * .5
    return end > start ? -start / (end - start) : 1
  }

  let current, next, surface, previous
  function draw() {
    if (!surface) return
    const amount = Math.min(1,Math.max(0,fraction(current.section,next)))
    if (previous === amount || !Number.isFinite(amount)) return
    surface.style.setProperty('--gallery-fill',amount.toFixed(4))
    const percent = Math.round(100 * amount)
    if (percent !== Math.round(100 * previous)) meter.setAttribute('aria-valuenow',percent)
    previous = amount
  }
  function sync() {
    const i = chapters.findIndex(({link}) => link.hasAttribute('aria-current'))
    current = chapters[i]
    next = chapters[i+1]?.section
    previous = undefined
    surface = mode === 'text' ? current?.label : current?.section.id === 'collaborations' ? meter : null
    meter.setAttribute('aria-hidden',!surface)
    if (!surface) return
    meter.setAttribute('aria-label',current.section.id === 'top' ? 'Re27 film' : current.label.textContent)
    draw()
  }
  new MutationObserver(sync).observe(menu,{subtree:true,attributeFilter:['aria-current']})
  for (const type of ['scroll','resize','pageshow','assemblyview']) addEventListener(type,draw,{passive:true})
  for (const row of [pictures,editions,assembly]) row.addEventListener('scroll',draw,{passive:true,capture:true})
  for (const type of ['timeupdate','loadedmetadata','seeked','emptied','durationchange']) {
    movie?.addEventListener(type,() => { if (current?.section.id === 'top') draw() })
  }
  pose.addEventListener('input',() => { if (current?.section === assembly) draw() })
  reduced.addEventListener('change',draw)
  const resize = new ResizeObserver(draw)
  for (const {section} of chapters) resize.observe(section)
  resize.observe(pictures)
  sync()
})()
