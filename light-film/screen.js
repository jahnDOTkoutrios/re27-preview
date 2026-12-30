(() => {
  const stage = document.querySelector('.stage')
  const track = document.querySelector('.run')
  const slider = document.querySelector('input')
  const scrub = slider.parentElement
  const nav = document.querySelector('nav')
  const replay = document.querySelector('button')
  const poster = document.querySelector('picture')
  const canvas = document.querySelector('canvas')
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  const portrait = matchMedia('(max-aspect-ratio:2/3)')
  const count = +slider.max
  let film, extent, request, ended, previous

  function finish(done) {
    if (ended === done) return
    ended = done
    const moveFocus = (done ? scrub : nav).contains(document.activeElement) &&
      document.activeElement.matches(':focus-visible')
    stage.classList.toggle('finished',done)
    nav.inert = !done
    scrub.inert = done
    if (moveFocus) (done ? replay : slider).focus({preventScroll:true})
  }

  function update() {
    request = 0
    if (!film) return
    const p = Math.max(0,Math.min(1,scrollY/extent))
    const index = Math.round(p*count)
    if (previous === index) return
    previous = index
    film.draw(p)
    slider.value = index
    scrub.style.setProperty('--pos', .013+.987*p)
  }
  function present(index) {
    // Keep the macro edge to edge. When the silhouette emerges, pull
    // back just enough to clear both toolbar sizes and the end controls.
    const t = Math.max(0,Math.min(1,(index-91)/115))
    stage.style.setProperty('--settle', t*t*(3-2*t))
    finish(index === count)
  }
  function resize() {
    extent = Math.max(1,track.offsetHeight)
    previous = -1
    update()
  }
  function mount() {
    film?.destroy()
    film = null
    canvas.hidden = true
    poster.hidden = false
    if (reduced.matches) { finish(true); return }
    stage.style.removeProperty("--settle")
    finish(false)
    const directory = portrait.matches ? 'portrait/' : 'wide/'
    const player = film = createSequence(canvas,{
      last:count, present,
      src:index => directory + String(index).padStart(2,'0') + '.bin'
    })
    resize()
    player.ready.then(ok => {
      if (film !== player) return
      if (ok) {
        poster.hidden = true
        canvas.hidden = false
      } else finish(true)
    })
  }
  slider.addEventListener('input', () => scrollTo(0,extent*slider.value/count))
  replay.onclick = () => scrollTo(0,0)
  addEventListener('scroll', () => { if (!request) request=requestAnimationFrame(update) }, {passive:true})
  addEventListener('resize',resize)
  addEventListener('pageshow',resize)
  reduced.addEventListener('change',mount)
  portrait.addEventListener('change',mount)
  mount()
})()
