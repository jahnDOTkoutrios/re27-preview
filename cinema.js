(() => {
  const $ = s => document.querySelector(s)
  const all = s => [...document.querySelectorAll(s)]
  const steps = all('main section')
  const shots = all('.shot')
  const marks = all('nav button')
  const bars = all('.segments i')
  const rail = $('.rail input')
  const preview = $('.preview')
  const play = $('#play')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const end = steps.length - 1
  let index = -1, video, animation, clock, elapsed = 0
  let paused = motion.matches, reviewing = false, reading = false
  const running = () => !paused && !document.hidden && !reviewing && index < end
  const scene = n => n + Math.floor(n / 3)
  const position = () => Number(steps[index].dataset.index)
  const label = step => step.querySelector('.sentence, h2').innerText

  function progress() {
    const fraction = index === end ? 1 : Math.min(1, elapsed / Number(steps[index].dataset.length))
    const at = position() + (video ? fraction : 1)
    bars.forEach((bar,i) => bar.style.setProperty('--fraction', Math.min(1, Math.max(0, at - i))))
    if (!reading) rail.value = Math.min(9, at)
  }

  function tick(now) {
    if (!running()) return
    if (video && !video.error) elapsed = video.currentTime
    else {
      elapsed += Math.max(0, now - clock) / 1000
      if (elapsed >= Number(steps[index].dataset.length)) return show(index + 1)
    }
    clock = now
    progress()
    animation = requestAnimationFrame(tick)
  }

  function sync() {
    cancelAnimationFrame(animation)
    play.textContent = index === end ? 'Replay' : paused ? 'Play' : 'Pause'
    if (!running()) {
      video?.pause()
      return
    }
    if (video && !video.error) {
      const current = video
      if (!current.hasAttribute('src')) current.src = current.dataset.src
      current.muted = true
      current.play().catch(error => {
        if (current !== video || error.name !== 'NotAllowedError') return
        paused = true
        sync()
      })
    }
    clock = performance.now()
    animation = requestAnimationFrame(tick)
  }

  function show(n, announce = false) {
    const next = Math.max(0, Math.min(n, end))
    const restore = steps[index]?.contains(document.activeElement)
    video?.pause()
    index = next
    elapsed = 0
    const step = steps[index]
    const shot = position()
    video = step.querySelector('video')
    if (video) {
      video.classList.remove('ready')
      if (video.readyState) video.currentTime = 0
      const following = shots[shot+1]?.querySelector('img')
      if (following) following.loading = 'eager'
    }
    steps.forEach((item,i) => {
      item.classList.toggle('active', i === index)
      item.classList.toggle('under', !video && i === index - 1 && index !== end)
      item.inert = i !== index
    })
    marks.forEach((mark,i) => {
      if (Math.floor(shot/3) === i) mark.setAttribute('aria-current', 'step')
      else mark.removeAttribute('aria-current')
    })
    step.scrollTop = 0
    if (restore) step.querySelector('button,a')?.focus({preventScroll:true})
    if (announce || paused || index === end) $('.sr').textContent = label(step)
    rail.setAttribute('aria-valuetext', label(step))
    progress()
    sync()
  }

  function toggle() {
    if (index === end) {
      paused = false
      show(0, true)
    } else {
      paused = !paused
      sync()
    }
  }

  for (const item of shots) {
    const clip = item.querySelector('video')
    clip.addEventListener('playing', () => {
      if (clip === video) clip.classList.add('ready')
      else clip.pause()
    })
    clip.addEventListener('ended', () => {
      if (clip === video && running()) show(index + 1)
    })
    item.querySelector('.sentence').onclick = () => {
      paused = true
      show(Math.floor(position()/3) * 4 + 3, true)
    }
  }
  marks.forEach((mark,i) => mark.onclick = () => show(i * 4, true))
  all('.continue').forEach(button => button.onclick = () => show(index + 1, true))
  $('#back').onclick = () => show(index - 1, true)
  $('#forward').onclick = () => show(index + 1, true)
  play.onclick = toggle

  function peek(value) {
    const n = Math.min(shots.length - 1, Math.floor(value))
    const still = shots[n].querySelector('img').src
    if ($('.preview img').src !== still) $('.preview img').src = still
    $('.preview span').textContent = String(n + 1).padStart(2,'0')
    const width = rail.clientWidth
    preview.hidden = false
    preview.style.left = Math.max(0, Math.min(width - preview.offsetWidth, width * value / 9 - preview.offsetWidth / 2)) + 'px'
  }
  rail.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') peek(Math.max(0, Math.min(9, event.offsetX / rail.clientWidth * 9)))
  })
  rail.onpointerdown = () => { reading = true }
  rail.oninput = () => {
    const value = Number(rail.value)
    const n = scene(Math.floor(value))
    if (n !== index) show(n, true)
    if (reading) peek(value)
  }
  function release() {
    reading = false
    preview.hidden = true
    progress()
  }
  rail.onpointercancel = rail.onpointerup = rail.onblur = release
  rail.onpointerleave = () => { if (!reading) preview.hidden = true }
  document.addEventListener('keydown', event => {
    if (reviewing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key
    if (key === 'ArrowLeft' || key === 'ArrowRight') show(index + (key === 'ArrowLeft' ? -1 : 1), true)
    else if (/^[1-3]$/.test(key)) show((Number(key)-1) * 4, true)
    else if (key === 'Home') show(0, true)
    else if (key === 'End') show(end, true)
    else if (key === 'Escape' && !video) show(index === end ? 0 : index - 1, true)
    else if (key === ' ' && !event.target.closest('button,a')) { if (!event.repeat) toggle() }
    else return
    event.preventDefault()
  })
  document.addEventListener('reviewchange', e => { reviewing = e.detail.open; sync() })
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', e => { if (e.matches) { paused = true; sync() } })
  document.body.classList.add('watch')
  show(0)
})()
