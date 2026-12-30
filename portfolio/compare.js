// The page is the only scroll surface. Holding a shade changes the pairings,
// never the scroll distance. The current spread stays in place on release.
window.re27Compare = function (show) {
  const strip = show.querySelector('.artworks')
  const frame = strip.querySelector('.pictures')
  const photos = [...frame.querySelectorAll('.work')].map(work => ({
    image: work.querySelector('img'),
    name: work.querySelector('figcaption span:last-child').textContent,
    number: work.querySelector('figcaption span:first-child').textContent
  }))
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const create = (tag, className) => {
    const node = document.createElement(tag)
    node.className = className
    if (tag === 'button') node.type = 'button'
    return node
  }
  const hint = create('span', 'compare-hint')
  hint.textContent = 'Hold one shade to compare it with the others.'
  show.querySelector('.intro').append(hint)

  const controls = create('div','compare-selector')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','Choose a pairing')
  const panes = [0,1].map(side => {
    const plate = create('figure','compare-plate')
    const caption = create('figcaption','compare-caption')
    const info = create('span','compare-name')
    const hold = create('button','compare-hold')
    hold.addEventListener('click', () => toggle(side))
    caption.append(info,hold)
    plate.append(caption)
    return {plate,info,hold}
  })
  frame.replaceChildren(...panes.map(p => p.plate),controls)

  // These images are shared between the two windows. Warm them only as the
  // reader approaches this section and keep the old picture until load.
  const warm = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    photos.forEach(({image}) => { image.loading = 'eager' })
    warm.disconnect()
  }, {rootMargin:'110% 0px'})
  warm.observe(strip)

  const order = photos.map((_,i) => i)
  const standard = () => order.filter(i => i%2 === 0).map(i => [i,i+1])
  let pairs = standard(), held = -1, active = -1, offset = 0
  const wrap = i => (i % pairs.length + pairs.length) % pairs.length
  const page = () => {
    const distance = strip.offsetHeight - frame.offsetHeight
    if (distance <= 0) return 0
    const y = -strip.getBoundingClientRect().top
    return Math.round(Math.min(1,Math.max(0,y/distance)) * (pairs.length-1))
  }

  function paint(side, i, direction) {
    const pane = panes[side]
    const {image,name,number} = photos[i]
    if (pane.selected === i) return
    pane.pending?.abort()
    pane.selected = i
    const reveal = () => {
      if (pane.selected !== i) return
      const old = pane.plate.querySelector('img')
      const delay = held < 0 && side === (direction > 0 ? 1 : 0) ? 72 : 0
      pane.image = image
      pane.plate.insertBefore(image,pane.plate.lastElementChild)
      image.removeAttribute('aria-hidden')
      if (old && old !== image && !reduce.matches) {
        // The caption stays on the glass while the new print slides behind it.
        const start = direction > 0 ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)'
        const motion = image.animate([
          {clipPath:start, transform:'translateY(' + (direction * 6) + '%)'},
          {clipPath:'inset(0 0 0 0)',transform:'translateY(0)'}
        ], {duration:570,delay,easing:'cubic-bezier(.22,.76,.2,1)',fill:'backwards'})
        old.setAttribute('aria-hidden','true')
        motion.onfinish = () => { if (old.parentNode === pane.plate && pane.image === image) old.remove() }
        pane.info.animate([{opacity:0},{opacity:1}],{duration:300,delay:delay+90,fill:'backwards'})
      } else if (old && old !== image) old.remove()
      pane.info.textContent = name
      pane.info.dataset.number = number
      pane.hold.setAttribute('aria-label',(held === side ? 'Release ' : 'Hold ') + name)
    }
    // Finish an interrupted wipe before beginning the next. A fast fling
    // should never leave old frames accumulating behind the current pair.
    for (const img of pane.plate.querySelectorAll('img')) {
      img.getAnimations().forEach(a => a.cancel())
      if (img !== pane.image) img.remove()
    }
    if (image.complete || !pane.image) reveal()
    else {
      pane.pending = new AbortController()
      const once = {once:true, signal:pane.pending.signal}
      image.addEventListener('load',reveal,once)
      image.addEventListener('error',reveal,once)
      image.loading = 'eager'
    }
  }

  function display(i, direction = 1) {
    if (active === i) return
    active = i
    pairs[i].forEach((n,side) => paint(side,n,direction))
    Array.from(controls.children).forEach((button,n) => {
      button.setAttribute('aria-pressed', n === active)
      button.tabIndex = n === active ? 0 : -1
    })
  }
  function pick(index) {
    const i = wrap(index)
    offset = i - page()
    display(i,index < active ? -1 : 1)
  }
  function rebuild(i) {
    controls.replaceChildren(...pairs.map((pair,n) => {
      const button = create('button','compare-stop')
      button.setAttribute('aria-label',pair.map(j => photos[j].name).join(' and '))
      button.addEventListener('click', () => pick(n))
      return button
    }))
    panes.forEach(({hold},side) => {
      const pinned = side === held
      hold.setAttribute('aria-pressed',pinned)
      hold.textContent = pinned ? 'Release' : 'Hold'
      hold.setAttribute('aria-label',hold.textContent + ' ' + photos[pairs[i][side]].name)
    })
    active = -1
    pick(i)
  }
  function toggle(side) {
    const current = pairs[active]
    held = side === held ? -1 : side
    if (held >= 0) {
      const fixed = current[held]
      pairs = order.filter(n => n !== fixed).map(n => held === 0 ? [fixed,n] : [n,fixed])
      rebuild(pairs.findIndex(pair => pair[1-held] === current[1-held]))
    } else {
      // Keep the chosen pair intact, pairing their two former partners if needed.
      pairs = standard()
      const a = Math.floor(current[0]/2), b = Math.floor(current[1]/2)
      if (a !== b) {
        const partner = (group,photo) => pairs[group].find(n => n !== photo)
        pairs[b] = [partner(a,current[0]),partner(b,current[1])]
      }
      pairs[a] = current
      rebuild(a)
    }
  }
  controls.addEventListener('keydown', e => {
    const n = {ArrowLeft:active-1,ArrowRight:active+1,Home:0,End:pairs.length-1}[e.key]
    if (n == null || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    pick(n)
    controls.children[active].focus({preventScroll:true})
  })
  rebuild(0)
  offset = 0
  let last = 0, frameId = 0
  function render() {
    frameId = 0
    if (show.classList.contains('held')) return
    const next = page()
    display(wrap(next + offset),next < last ? -1 : 1)
    last = next
  }
  function schedule() {
    if (!frameId) frameId = requestAnimationFrame(render)
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      addEventListener('scroll',schedule,{passive:true})
      schedule()
    } else removeEventListener('scroll',schedule)
  },{rootMargin:'140px'}).observe(strip)
  new ResizeObserver(schedule).observe(strip)
  addEventListener('pageshow',schedule)
}
