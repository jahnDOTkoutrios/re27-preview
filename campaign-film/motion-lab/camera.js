// Each 144-frame move tracks the next component. The last 120 pull out,
// seat the parts and light the lens. The native campaign rail owns time.
(() => {
  if (!document.documentElement.dataset.assemblyStudy) return
  const trial = window.re27Study
  if (!trial?.edgeScroll || !trial.scene || !(window.createMotionRail || window.createSequence)) return
  const root = document.querySelector('#exploded')
  const bench = root.querySelector('.bench')
  const stage = document.createElement('div')
  const canvas = document.createElement('canvas')
  const cover = new Image()
  const portrait = matchMedia('(max-aspect-ratio:2/3)')
  const mobile = matchMedia('(max-width:820px), (max-height:500px) and (pointer:coarse)')
  const step = 144
  const base = step * 5
  const last = base + 120
  const packSize = 12
  const settle = step / 2
  const layout = portrait.matches ? 'portrait/' : 'wide/'
  const dir = './' + layout
  const params = new URLSearchParams(location.search)

  let traverse = document.documentElement.dataset.assemblyStudy === 'traverse'
  const focus = 'subtle'
  const focusPack = key => key >= 3 && key <= 63
  // Reuse the lens preload and unchanged packs on repeat visits.
  const heatsinkPack = key => key >= 24 && key <= 47
  const stopPack = key => key >= 29 && key <= 47
  const packVersion = key => stopPack(key) ? '8zm' : heatsinkPack(key) ? '8zl'
    : key >= 68 ? '8zv' : key >= 48 && key <= 58 ? '8zb'
    : (key >= 8 && key <= 20) || key >= 65 ? '8za'
    : key >= 21 && key <= 23 ? '8z'
    : key >= 59 && key <= 63 ? '8w' : '8'
  const still = n => dir + String(n).padStart(3,'0') + '.webp?v=' + packVersion(Math.floor(n / packSize))
  function pack(key, sharp=false) {
    const file = String(key).padStart(2,'0') + '.bin?v='
    if (!sharp && focus !== 'sharp' && focusPack(key)) {
      // B appears during inspection and again as the camera pulls back.
      const board = key <= 23 || key === 61 || key === 62
      const version = focus === 'subtle' && layout === 'portrait/' ? '6'
        : stopPack(key) ? '5' : heatsinkPack(key) ? '4' : board ? '3' : '1'
      return './focus/' + focus + '/' + layout + file + version
    }
    return dir + file + packVersion(key)
  }
  stage.className = 'optic-pass'
  stage.setAttribute('aria-hidden','true')
  cover.alt = ''
  cover.src = still(0)
  stage.append(cover,canvas)
  // Mask the viewport, independent of the zoom and the lens offset.
  const aperture = document.createElement('div')
  aperture.className = 'optic-window'
  aperture.append(stage)
  bench.prepend(aperture)
  root.classList.add('motion-picture')


  let frame = 0, player, inRange = true, entering = false, drawn = -1
  // Balance A between the two-line claim and the keys. Return to the
  // normal camera axis as the claim leaves, tied to the frame on screen.
  const lensOffset = () => stage.offsetHeight * parseFloat(getComputedStyle(stage).getPropertyValue('--lens-offset'))
  const boardScale = [1,.92,1.074,1]
  const approach = base - step * .75
  function placeLens(i) {
    const previous = Number(stage.dataset.frame)
    if (i < settle || !(previous >= settle)) {
      const t = Math.min(1,i/settle)
      stage.style.setProperty('--lens-hold',1-t*t*(3-2*t))
    }
    // Reduce C's push-in and the overshoot as the camera pulls back.
    // Match the original framing and tangent at 216 and at D.

    if (traverse && i <= base) {
      stage.style.scale = ''
    } else if (i > step * 1.5 && i < step * 3) {
      const segment = (i - step * 1.5) / (step / 2)
      const k = Math.floor(segment)
      const t = segment - k
      stage.style.scale = String(boardScale[k]+(boardScale[k+1]-boardScale[k])*t*t*(3-2*t))
    // Give F some space, then meet the unscaled wide shot at frame 764.
    // Track the presented pose in both directions, even on a skipped frame.
    } else if (i > approach && i < 764) {
      const t = i <= base ? (i-approach)/(base-approach) : (764-i)/(764-base)
      stage.style.scale = String(1-.12*t*t*(3-2*t))
    } else if (stage.style.scale) {
      stage.style.scale = ''
    }
    // Reframe only after the widest shot, following the rendered pose
    // so the camera also retraces the move on the way back to F.
    if (i > 764 || !(previous <= 764)) {
      const t = Math.max(0,(i-764)/(last-764))
      aperture.style.setProperty('--assembly',t*t*(3-2*t))
    }
    // Follow the light actually on screen, including a delayed decode or
    // a reversal. Only the last twenty poses illuminate the background.
    if (i > last-20 || !(previous <= last-20)) {
      const t = Math.max(0,1-(last-i)/20)
      stage.style.setProperty('--lamp',t*t*(3-2*t))
    }
  }

  function present(i) {
    placeLens(i)
    drawn = i
    // The inspection controls track the same fractional pose as the canvas.
    stage.dataset.frame = i
    if (!cover.hidden) {
      canvas.style.visibility = 'visible'
      cover.hidden = true
    }
  }
  // If a critical sheet fails twice, recover with the campaign's
  // independent WebP packs and keep the same scroll and button clock.
  function recover() {
    traverse = false
    const fallback = window.createSequence(canvas,{
      last, packSize, scrollEnd:base, initial:frame/last, still,
      src:pack, fallback:key=>pack(key,true), present
    })
    player = {
      seek:n=>fallback.draw(n/last), pause:fallback.pause,
      resume:n=>fallback.resume(n/last), ready:()=>true
    }
    if (!inRange) player.pause()
  }
  function prepare() {
    if (player) return
    const layoutKey = layout==='portrait/' ? 'p' : 'w'
    const data = window.re27Motion
    if (!window.createMotionRail || !data?.[layoutKey] || (traverse && !data.t)) {
      recover()
      return
    }
    player=window.createMotionRail(canvas,{
      portrait:layout==='portrait/', traverse, still, cover, present, unavailable:recover
    })
  }
  function seek(n) {
    frame = Math.max(0,Math.min(last,n))
    // Browsers can round the last native scroll position to a pixel.
    // Keep the exact inspection render at the end of a button flight.
    const anchor = Math.round(frame/step)*step
    // D also carries the magnifier. Its flight already ends on the exact
    // pose. Snapping nearby scroll values would create a one-pixel stall.
    if (frame<=base && anchor!==3*step && Math.abs(frame-anchor)<.2) frame=anchor
    if (inRange && (entering || !trial.film)) {
      prepare()
      player.seek(frame)
    }
  }
  function visible(on) {
    if (inRange === on) return
    inRange = on
    if (!on) player?.pause()
    else if (player && !trial.film) player.resume(frame)
    else if (!trial.film) seek(frame)
  }
  let near = true
  const update = () => visible(near && !document.hidden)
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    update()
  }, {rootMargin:'50% 0px'}).observe(root)
  document.addEventListener('visibilitychange',update)


  // Only the compact rail is fetched under the hero, at low priority.
  // No canvas draws or bitmap allocations before entry.
  if ((!location.hash || location.hash==='#top' || location.hash==='#exploded') &&
      !document.hidden) prepare()

  // The entry uses the actual first frame for A. The other six bands
  // are the screws and B–F from frame 764, cropped to 256 × 864 at y=944.
  // Reuse the campaign's rise delays as the stage slides up below the film.
  const useIris = params.get('transition') === 'iris'
  const stack = document.createElement('div')
  if (!useIris) {
    stack.className = 'entry-stack'
    stack.setAttribute('aria-hidden','true')
    const cuts = [0,102,200,293,528,724,864]
    for (let i=1; i<cuts.length; i++) {
      const band = document.createElement('span')
      band.className = 'depth-band'
      band.style.setProperty('--order',i)
      band.style.height = cuts[i]-cuts[i-1]+'px'
      band.style.backgroundPositionY = -cuts[i-1]+'px'
      stack.append(band)
    }
    aperture.after(stack)
  }

  trial.sequence = {
    useIris,
    travelTo(destination) {
      if (!inRange || frame>base) return
      prepare()
      const start = drawn<0 ? frame : drawn, end = destination*step
      const distance = Math.abs(end-start)/step
      // Traverse covers a little more screen between D and F. Give those
      // two legs more time and use the same curve on the return trip.
      const lengths = [0,.743,1.389,2.150,3.086,4.048]
      const path = n => {
        const i = Math.min(4,Math.floor(n/step))
        return lengths[i]+(n/step-i)*(lengths[i+1]-lengths[i])
      }
      const span = traverse ? Math.abs(path(end)-path(start))/.81 : distance
      const duration = Math.min(1500,(mobile.matches ? 670 : 720)*Math.sqrt(span))
      let origin,requested
      // Anchor the clock once, when the overview is usable. From here on
      // the frame is a pure function of time, even on a cold long jump.
      return now => {
        if (duration===0) return destination
        if (origin == null) {
          requested ??= now
          if (!player.ready() && now-requested < 420) {
            player.seek(start)
            return start/step
          }
          origin=now
        }
        const t = (now-origin)/duration
        if (t>=1) return destination
        const u = t<.2 ? 2.5*t*t : t>.8 ? .8-2.5*(1-t)*(1-t) : t-.1
        return (start+(end-start)*u/.8)/step
      }
    },
    part(i) {
      stage.style.opacity = ''
      seek(i === -1 ? last : Math.max(0,i)*step)
    },
    join(reverse) {
      const start = reverse ? base : frame
      // X goes straight to the wide assembly. Never scan past all six
      // close-ups, or paint two semi-transparent products over each other.
      if (start < base - step/6) {
        const wide = base + 44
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
      const y = stage.offsetTop + stage.offsetHeight/2 + lensOffset()
      const radius = Math.ceil(Math.hypot(hero.clientWidth/2,Math.max(y,hero.offsetHeight-y)))+2
      const mask = r => ({clipPath:'circle('+r+'px at 50% '+y+'px)',transform:'translate3d(0,0,0)'})
      return hero.animate([
        {...mask(radius),easing:'cubic-bezier(.58,0,.24,1)'},
        {...mask(0),offset:edge+.09},mask(0)
      ],motion)
    },
    enter(motion,start) {
      entering = true
      seek(0)
      entering = false
      if (useIris) return [stage.animate([
        {transform:'scale(1.16)',easing:'cubic-bezier(.35,0,.18,1)'},
        {transform:'scale(1)'}
      ],motion)]

      // Frame zero's rim is at 232/1152 in both exports. Anchor the zoom
      // there and leave room below the wide view for the floating controls.
      const height = stage.offsetHeight
      const rimFraction = 232/1152
      const rim = stage.offsetTop + height*rimFraction + lensOffset()
      const room = bench.offsetHeight - rim - Math.min(72,bench.offsetHeight*.10)
      const wide = room/1025 // full assembly in frame 764, from y=43 to 1068
      const close = height*(712/1152)/177 // lens heights in frames 0 and 764
      const zoom = (node,from,to) => node.animate([
        {transform:from},
        {transform:from,offset:start,easing:'cubic-bezier(.33,0,.25,1)'},
        {transform:to}
      ],motion)
      const lower = (y,k) => 'translateY('+y+'px) scale('+k+')'
      stage.style.transformOrigin = '50% '+(100*rimFraction)+'%'
      return [
        zoom(stage,'scale('+wide/close+')','scale(1)'),
        zoom(stack,lower(rim+181*wide,wide),lower(bench.offsetHeight+4,close))
      ]
    }
  }
})()
