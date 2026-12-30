// Keep the pill's glass, icon and hit area intact. The fill reads the
// photographs themselves, so dragging, keys and vertical scroll all agree.
;(() => {
  const mode = document.documentElement.dataset.meter
  if (document.documentElement.dataset.view !== 'flow' || mode === 'dots') return
  const chapter = document.querySelector('#sections a[href="#collaborations"]')
  const button = document.querySelector('.dock .nav-pair .chapter-label')
  const pictures = document.querySelector('#collaborations .pictures')
  if (!chapter || !button || !pictures) return

  const meter = document.createElement('span')
  const surface = mode === 'text' ? button.querySelector('.gallery-name') : meter
  meter.className = 'gallery-meter'
  meter.setAttribute('role','progressbar')
  meter.setAttribute('aria-label','Collaboration photographs')
  button.before(meter)
  pictures.closest('#collaborations').classList.add('has-dock-meter')

  let previous
  function draw() {
    const travel = pictures.scrollWidth - pictures.clientWidth
    const fraction = travel > 0 ? Math.min(1,Math.max(0,pictures.scrollLeft / travel)) : 0
    if (previous === fraction) return
    previous = fraction
    surface.style.setProperty('--gallery-fill',fraction)
    meter.setAttribute('aria-valuenow',Math.round(100 * fraction))
  }
  function sync() {
    const active = chapter.hasAttribute('aria-current')
    meter.setAttribute('aria-hidden',!active)
    // The page updates scrollLeft during its own scroll event. Sample it
    // in that frame too, without waiting for a second scroll notification.
    if (active) {
      draw()
      addEventListener('scroll',draw,{passive:true})
    } else removeEventListener('scroll',draw)
  }
  new MutationObserver(sync).observe(chapter,{attributeFilter:['aria-current']})
  new ResizeObserver(draw).observe(pictures)
  pictures.addEventListener('scroll',draw,{passive:true})
  sync()
})()
