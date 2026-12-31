// Keep the card's decoded pixels until the order photo can be painted.
// The shared picker remains the only owner of selection, pricing and checkout.
;(() => {
  const sheet = document.querySelector('#order')
  const stack = sheet.querySelector('.edition-pictures')
  const photos = [...stack.querySelectorAll('img')]
  const thumbs = photos.map((_, i) => document.querySelector('#versions [data-edition="' + i + '"] img'))
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let selected, cover

  function hold(image, position) {
    if (!image?.complete || !image.naturalWidth) return
    // A CSS background or a cloned <img> can still need its own decode in
    // WebKit. Keep only one temporary bitmap and cap it at the card size.
    const frame = document.createElement('canvas')
    // Match the 1200w card files. naturalWidth includes srcset density
    // correction and can describe only 273 CSS pixels on a Retina phone.
    frame.width = 1200
    frame.height = 1500
    const context = frame.getContext('2d', {alpha:false})
    if (!context) return
    context.drawImage(image, 0, 0, frame.width, frame.height)
    frame.setAttribute('aria-hidden', 'true')
    Object.assign(frame.style, {
      position:'absolute', inset:'0', width:'100%', height:'100%', zIndex:'1',
      pointerEvents:'none', objectFit:'cover', objectPosition:getComputedStyle(position).objectPosition
    })
    cover?.remove()
    cover = frame
    stack.append(frame)
  }

  async function sync() {
    const photo = sheet.open && photos.find(img => img.getAttribute('aria-hidden') === 'false')
    if (photo === selected) return
    const previous = selected
    selected = photo
    if (!photo) {
      cover?.remove()
      cover = null
      return
    }
    photo.loading = 'eager'
    hold(previous || thumbs[photos.indexOf(photo)], previous || photo)
    const frame = cover
    if (!frame) return
    // Both the responsive source and the chosen edition can change in flight.
    if (photo.decode) {
      try { await photo.decode() } catch { /* A new srcset candidate may still be loading. */ }
    }
    if (!photo.complete) {
      await new Promise(resolve => {
        const done = () => {
          photo.removeEventListener('load', done)
          photo.removeEventListener('error', done)
          resolve()
        }
        photo.addEventListener('load', done)
        photo.addEventListener('error', done)
      })
    }
    if (frame !== cover || photo !== selected || !photo.naturalWidth) return
    if (!reduce.matches) {
      const fade = frame.animate([{opacity:1}, {opacity:0}], {
        duration:previous ? 360 : 150, easing:'ease-out', fill:'forwards'
      })
      await fade.finished.catch(() => {})
    }
    if (frame === cover && photo === selected) {
      frame.remove()
      cover = null
    }
  }

  // Direct Pre-Order visits may precede the card rail. Start just the
  // active photo on intent so the header has a head start on the slide-up.
  const reserve = document.querySelector('.dock .reserve:is([href="#order"],[data-dialog="#order"])')
  const warm = () => {
    const active = photos.find(img => img.getAttribute('aria-hidden') === 'false')
    if (active) active.loading = 'eager'
  }
  for (const event of ['pointerenter', 'pointerdown', 'focus']) reserve?.addEventListener(event, warm)

  // Observe only the form's images and open state. This also covers direct
  // links, history navigation and an edition chosen with the keyboard.
  const changes = new MutationObserver(sync)
  changes.observe(sheet, {attributes:true, attributeFilter:['open']})
  for (const photo of photos) changes.observe(photo, {attributes:true, attributeFilter:['aria-hidden']})
  sync()
})()
