// Each 48-frame move tracks the next component. The last 60 pull out,
// seat the parts and light the lens. The native campaign rail owns time.
(() => {
  const trial = window.re27Study
  if (!trial?.edgeScroll || !trial.scene || !window.createSequence) return
  const root = document.querySelector('#exploded')
  const bench = root.querySelector('.bench')
  const stage = document.createElement('div')
  const canvas = document.createElement('canvas')
  const cover = new Image()
  const portrait = matchMedia('(max-aspect-ratio:2/3)')
  const last = 300
  const base = 240
  const dir = portrait.matches ? './portrait/' : './wide/'
  const still = n => dir + String(n).padStart(3,'0') + '.webp'
  stage.className = 'optic-pass'
  stage.setAttribute('aria-hidden','true')
  cover.alt = ''
  cover.src = still(0)
  stage.append(cover,canvas)
  bench.prepend(stage)
  root.classList.add('motion-picture')

  let frame = 0, player, inRange = true, entering = false
  function seek(n) {
    frame = Math.max(0,Math.min(last,Math.round(n)))
    if (player) {
      player.draw(frame/last)
    } else if (inRange && (entering || !trial.film)) {
      if (frame === last) cover.src = still(last)
      player = window.createSequence(canvas, {
        last, initial:frame/last, still,
        src:key => dir + String(key).padStart(2,'0') + '.bin',
        present:i => {
          stage.dataset.frame = i
          cover.hidden = true
          canvas.style.visibility = 'visible'
        }
      })
    }
  }
  function visible(on) {
    if (inRange === on) return
    inRange = on
    if (!on) player?.pause()
    else if (player) player.resume(frame/last)
    else seek(frame)
  }
  let near = true
  const update = () => visible(near && !document.hidden)
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    update()
  }, {rootMargin:'50% 0px'}).observe(root)
  document.addEventListener('visibilitychange',update)

  trial.sequence = {
    part(i) {
      stage.style.opacity = ''
      seek(i === -1 ? last : Math.max(0,i)*48)
    },
    join(reverse) {
      const start = reverse ? base : frame
      // X goes straight to the wide assembly. Never scan past all six
      // close-ups, or paint two semi-transparent products over each other.
      if (start < base - 8) {
        const wide = 262
        return t => {
          stage.style.opacity = t >= .37 ? '' : Math.min(1,Math.abs(t-.18)/.18)
          seek(t < .18 ? start : wide+(last-wide)*(t-.18)/.82)
        }
      }
      return t => {
        stage.style.opacity = ''
        seek(start+(last-start)*t)
      }
    },
    iris(hero,motion,edge) {
      // Match the centre of the rendered optic even under Safari's bars.
      const y = stage.offsetTop + stage.offsetHeight/2
      const radius = Math.ceil(Math.hypot(hero.clientWidth/2,Math.max(y,hero.offsetHeight-y)))+2
      const mask = r => ({clipPath:'circle('+r+'px at 50% '+y+'px)',transform:'translate3d(0,0,0)'})
      return hero.animate([
        {...mask(radius),easing:'cubic-bezier(.58,0,.24,1)'},
        {...mask(0),offset:edge+.09},mask(0)
      ],motion)
    },
    enter(motion) {
      entering = true
      seek(0)
      entering = false
      return stage.animate([
        {transform:'scale(1.16)',easing:'cubic-bezier(.35,0,.18,1)'},
        {transform:'scale(1)'}
      ],motion)
    }
  }
})()
