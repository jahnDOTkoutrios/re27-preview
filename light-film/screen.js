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
  const portrait = matchMedia('(max-aspect-ratio:3/4)')
  const count = +slider.max
  const progress = () => Math.max(0,Math.min(1,scrollY/extent))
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
    const p = progress()
    const index = Math.round(p*count)
    if (previous === index) return
    previous = index
    film.draw(p)
    slider.value = index
    scrub.style.setProperty('--pos', .013+.987*p)
  }
  function present(index) {
    // Only feather the edge where components travel out of frame.
    const feather = Math.max(0,Math.min(1,(index-12)/8,(264-index)/8))
    stage.style.setProperty('--feather',feather)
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
    stage.style.removeProperty('--feather')
    if (reduced.matches) { finish(true); return }
    finish(false)
    const directory = portrait.matches ? '../campaign-film/portrait/' : '../campaign-film/wide/'
    extent = Math.max(1,track.offsetHeight)
    const player = film = createSequence(canvas,{
      last:count, initial:progress(), present,
      still:index => directory + String(index).padStart(3,'0') + '.webp?v=4',
      src:index => directory + String(index).padStart(2,'0') + '.bin?v=4'
    })
    previous = -1
    update()
    if (document.hidden) player.pause()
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) film?.pause()
    else film?.resume(progress())
  })
  reduced.addEventListener('change',mount)
  portrait.addEventListener('change',mount)
  mount()
})()
