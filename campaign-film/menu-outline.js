// Matching path commands keep the stroke constant as each silhouette changes.
const group = document.querySelector('#sections[data-nav="3b"][data-picker="bottom"] [aria-label="iiode"]')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const shapes = {
  '#collaborations': [
    ['M2 15 C2 8 5 5 10 5 L10 5 C15 5 18 8 18 15 Z',
     'M2 12 C3.5 9 5 6 6.5 3 L13.5 3 C15 6 16.5 9 18 12 Z'],
    ['M7 14 Q10 14 13 14','M7 15 Q10 20 13 15', .52]
  ],
  '#about': [
    ['M10 2.5 a7.5 7.5 0 1 1 0 15 a7.5 7.5 0 1 1 0 -15Z',
     'M10 2.55 a.9 .9 0 1 1 0 1.8 a.9 .9 0 1 1 0 -1.8Z'],
    ['M10 18 V18','M10 18 V8', .42]
  ],
  '#contact': [
    ['M5 6.8 H5 a3.2 3.2 0 0 1 0 6.4 H5 a3.2 3.2 0 0 1 0 -6.4Z',
     'M4.5 2.5 H12 a2.75 2.75 0 0 1 0 5.5 H4.5 a2.75 2.75 0 0 1 0 -5.5Z'],
    ['M15 6.8 H15 a3.2 3.2 0 0 1 0 6.4 H15 a3.2 3.2 0 0 1 0 -6.4Z',
     'M8 12 H15.5 a2.75 2.75 0 0 1 0 5.5 H8 a2.75 2.75 0 0 1 0 -5.5Z']
  ],
  'https://services.iiode.com/': [
    ['M10 3 H14 C15.66 3 17 4.34 17 6 V14 C17 15.66 15.66 17 14 17 H6 C4.34 17 3 15.66 3 14 V6 C3 4.34 4.34 3 6 3 Z',
     'M10 2.5 H10 C14.14 2.5 17.5 5.86 17.5 10 V10 C17.5 14.14 14.14 17.5 10 17.5 H10 C5.86 17.5 2.5 14.14 2.5 10 V10 C2.5 5.86 5.86 2.5 10 2.5 Z'],
    ['M10 9.95 a.05 .05 0 1 1 0 .1 a.05 .05 0 1 1 0 -.1Z','M10 9.1 a.9 .9 0 1 1 0 1.8 a.9 .9 0 1 1 0 -1.8Z', .35]
  ]
}
const number = /-?\d*\.?\d+/g
for (const link of group?.querySelectorAll('a') ?? []) {
  const parts = shapes[link.getAttribute('href')]
  if (!parts) continue
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','studio-symbol')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('viewBox','0 0 20 20')
  svg.setAttribute('fill','none')
  svg.setAttribute('stroke','currentColor')
  svg.setAttribute('stroke-width','1.85')
  svg.setAttribute('stroke-linejoin','round')
  svg.style.width = svg.style.height = '1.04em'
  const draw = parts.map(([from,to,delay=0]) => {
    const path = document.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('pathLength','1')
    svg.append(path)
    const a = from.match(number).map(Number), b = to.match(number).map(Number)
    return progress => {
      const t = Math.max(0,(progress-delay)/(1-delay))
      const u = t*t*(3-2*t)
      let i = -1
      path.setAttribute('d',from.replace(number,()=>a[++i]+(b[i]-a[i])*u))
      if (delay) path.setAttribute('opacity',u)
    }
  })
  let progress = 0, frame
  function update() {
    cancelAnimationFrame(frame)
    const start = performance.now(), origin = progress
    const end = link.matches(':hover,:focus-visible') ? 1 : 0
    function step(now) {
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0,now-start)/340)
      progress = origin+(end-origin)*t
      draw.forEach(paint=>paint(progress))
      if (t<1 && origin!==end) frame = requestAnimationFrame(step)
    }
    step(start)
  }
  link.classList.add('with-symbol')
  link.prepend(svg)
  for (const event of ['pointerenter','pointerleave','focus','blur']) link.addEventListener(event,update)
  update()
}
