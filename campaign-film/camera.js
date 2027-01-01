// Each 144-frame move tracks the next component. The last 120 pull out,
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
  const mobile = matchMedia('(max-width:820px), (max-height:500px) and (pointer:coarse)')
  const step = 144
  const base = step * 5
  const last = base + 120
  const packSize = 12
  const settle = step / 2
  const layout = portrait.matches ? 'portrait/' : 'wide/'
  const dir = './' + layout
  const params = new URLSearchParams(location.search)
  const focusModes = ['sharp','subtle','film','shallow']
  const study = params.get('focus')
  let focus = focusModes.includes(study) ? study : 'subtle'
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

  let frame = 0, player, inRange = true, entering = false
  // Compare the same pose without moving the rail, recreating the canvas
  // or waking the sequence while the film or another chapter is visible.
  if (focusModes.includes(study)) {
    const picker = document.createElement('div')
    picker.className = 'focus-picker'
    picker.setAttribute('role','group')
    picker.setAttribute('aria-label','Depth of field')
    const buttons = focusModes.map(mode => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = mode[0].toUpperCase()+mode.slice(1)
      button.setAttribute('aria-pressed',String(mode===focus))
      button.addEventListener('click',() => select(mode))
      picker.append(button)
      return button
    })
    function select(mode) {
      if (mode===focus) return
      focus = mode
      player?.invalidate(focusPack)
      buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(focusModes[i]===mode)))
      const url = new URL(location.href)
      url.searchParams.set('focus',mode)
      history.replaceState(history.state,'',url)
    }
    root.append(picker)
    document.addEventListener('keydown',e=>{
      if (!['1','2','3','4'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented ||
          !picker.getClientRects().length || getComputedStyle(picker).visibility!=='visible' ||
          document.querySelector('dialog[open],#sections.expanded') || e.target.closest?.('input,textarea,select,[contenteditable]')) return
      select(focusModes[Number(e.key)-1])
    })
  }
  // Balance A between the two-line claim and the keys. Return to the
  // normal camera axis as the claim leaves, tied to the frame on screen.
  const lensOffset = () => stage.offsetHeight * parseFloat(getComputedStyle(stage).getPropertyValue('--lens-offset'))
  const boardScale = [1,.92,1.074,1]
  const approach = base - step * .75
  const steady = trial.steadyScale
  if (steady) stage.dataset.camera = 'steady'
  function placeLens(i) {
    const previous = Number(stage.dataset.frame)
    if (i < settle || !(previous >= settle)) {
      const t = Math.min(1,i/settle)
      stage.style.setProperty('--lens-hold',1-t*t*(3-2*t))
    }
    // Reduce C's push-in and the overshoot as the camera pulls back.
    // Match the original framing and tangent at 216 and at D.
    if (steady) {
      // Keep the correction on the canvas. The stage pivots at the rim
      // during the hero entrance, not at the optical centre of the shot.
      const k = Math.min(763,Math.floor(i))
      const t = Math.min(1,i-k)
      const scale = (steady[k]+(steady[k+1]-steady[k])*t)/1e5
      canvas.style.setProperty('--view-scale',scale)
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
  // Keep native scroll time between the rendered poses. Reproject only
  // the fractional part of a single step, using the camera that painted
  // this frame. No second texture, blur or delayed easing on reversal.
  const steps = trial.cameraSteps?.length === 3*base && trial.cameraSteps
  let shown = -1, drawn = -1
  function align(i) {
    const canMove = steps && i <= base && frame <= base
    const offset = canMove && Math.abs(frame-i)>1e-6 ? Math.max(-.5,Math.min(.5,frame-i)) : 0
    const position = i + offset
    if (shown === position && drawn === i) return
    shown = position
    // The optional steady scale is applied around the principal point
    // after the fractional registration, including its vertical shift.
    const framing = 'translateX(-50%) scale(var(--view-scale,1))'
    if (offset) {
      const j = 3 * (offset < 0 ? i-1 : i)
      const x = steps[j] / 1e6, y = steps[j+1] / 1e6
      // Invert the same step when the closer image is the next pose.
      const u = offset < 0 ? offset/(1+x) : offset
      const v = offset < 0 ? offset/(1+y) : offset
      const rise = v * steps[j+2] / 1e6 * 100 / 1.75
      const shift = steady ? framing+' translateY('+rise+'%)' : 'translate3d(-50%,'+rise+'%,0)'
      canvas.style.transform = shift+' scale('+(1+x*u)+','+(1+y*v)+')'
    } else if (steady) {
      canvas.style.transform = framing
    } else if (canvas.style.transform) {
      canvas.style.transform = ''
    }
    placeLens(position)
    if (i !== drawn) {
      drawn = i
      stage.dataset.frame = i
    }
  }
  function createPlayer(warm=false) {
    return window.createSequence(canvas, {
      last, packSize, scrollEnd:base, initial:frame/last, still, warm,
      src:pack, fallback:key => pack(key,true),
      present:i => {
        align(i)
        if (!cover.hidden) {
          cover.hidden = true
          canvas.style.visibility = 'visible'
        }
      }
    })
  }
  let forecast
  function seek(n) {
    frame = Math.max(0,Math.min(last,n))
    if (player) {
      player.draw(frame/last,forecast)
      forecast = undefined
      if (inRange && drawn >= 0) align(drawn)
    } else if (inRange && (entering || !trial.film)) {
      if (frame === last) {
        cover.src = still(last)
        placeLens(last)
      }
      player = createPlayer()
    }
  }
  function visible(on) {
    if (inRange === on) return
    inRange = on
    if (!on) player?.pause()
    else if (player) {
      player.resume(frame/last)
      if (drawn >= 0) align(drawn)
    }
    else seek(frame)
  }
  let near = true
  const update = () => visible(near && !document.hidden)
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    update()
  }, {rootMargin:'50% 0px'}).observe(root)
  document.addEventListener('visibilitychange',update)

  // Give the hero first access to the network. Keep one low-priority
  // pack compressed for the handoff. The real camera reuses it in place.
  if (trial.film && (!location.hash || location.hash==='#top')) {
    const movie = document.querySelector('#top video')
    const warm = () => {
      if (!player && inRange && !document.hidden && trial.film && !movie.paused &&
          !document.querySelector('dialog[open],#sections.expanded')) player = createPlayer(true)
    }
    const schedule = () => window.requestIdleCallback ? requestIdleCallback(warm,{timeout:1400}) : setTimeout(warm,450)
    if (movie && !movie.paused && movie.readyState>=3) schedule()
    else movie?.addEventListener('playing',schedule,{once:true})
  }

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
  // A very slow connection can make a long jump wait for dozens of packs.
  // Hold the current pose until the destination is decoded, then dissolve
  // the outgoing plate over it. No extra canvas during normal playback.
  let outgoing
  function dissolve() {
    outgoing?.remove()
    const old = stage.cloneNode(false)
    const snapshot = canvas.cloneNode(false)
    const ctx = snapshot.getContext('2d',{alpha:false})
    if (!ctx) return
    ctx.drawImage(canvas,0,0)
    old.append(snapshot)
    aperture.append(old)
    outgoing = old
    const fade = old.animate({opacity:[1,0]}, {duration:190,easing:'ease-out',fill:'forwards'})
    fade.onfinish = () => {
      old.remove()
      if (outgoing === old) outgoing = null
    }
  }

  trial.sequence = {
    useIris,
    // Pace taps in milliseconds, independent of display refresh rate.
    // Reversals start from the pose on screen. Keep the middle of a long
    // move at constant speed and ease only the first and last fifth.
    travelTo(destination) {
      if (!player || !inRange || shown < 0 || shown > base) return
      const start = shown, end = destination * step
      const distance = Math.sqrt(Math.abs(end-start)/step)
      const duration = mobile.matches ? Math.min(1430,670*distance) : Math.min(1540,720*distance)
      const sample = ms => {
        if (ms >= duration) return end
        const t = ms/duration
        const u = t < .2 ? 2.5*t*t : t > .8 ? .8-2.5*(1-t)*(1-t) : t-.1
        return start+(end-start)*u/.8
      }
      let cursor = start, elapsed = 0, waiting = 0, previous
      seek(start)
      return now => {
        const dt = previous == null ? 0 : Math.min(1000/30,now-previous)
        previous = now
        // Hold a missed sample instead of chasing later decodes. Never
        // replay elapsed network time as one large jump on recovery.
        if (waiting >= 240) {
          if (!player.canStep(end)) return cursor/step
          if (Math.abs(cursor-end)>step/8) dissolve()
          return destination
        }
        const next = sample(elapsed)
        const pose = Math.round(next)
        if (pose!==drawn && !player.canStep(pose)) {
          waiting += dt
          return cursor/step
        }
        waiting = Math.max(0,waiting-dt/2)
        // Schedule the next paint now. A long move can cover many poses
        // in a single refresh, well outside normal scroll prediction.
        elapsed += dt
        cursor = next
        if (cursor!==end && pose!==drawn) {
          forecast = [Math.round(sample(elapsed)),Math.round(sample(elapsed+dt))]
        }
        return cursor/step
      }
    },
    part(i) {
      stage.style.opacity = ''
      seek(i === -1 ? last : Math.max(0,i)*step)
    },
    join(reverse) {
      // The last pose is a separate small image. Give it a head start
      // without competing with the current pack or loading reverse frames.
      if (frame !== last) {
        const end = new Image()
        end.fetchPriority = 'low'
        end.src = still(last)
      }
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
