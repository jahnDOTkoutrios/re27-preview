// Compact menu study. Each glyph is made from one to four pieces of type colour.
const group = document.querySelector('#sections[data-nav="3b"][data-picker="bottom"] [aria-label="iiode"]')
const symbols = {
  '#collaborations': ['shade', 'canopy light'],
  '#about': ['about', 'dot stem'],
  '#contact': ['contact', 'first second'],
  'https://services.iiode.com/': ['services', 'nw ne sw se']
}
for (const link of group?.querySelectorAll('a') ?? []) {
  const symbol = symbols[link.getAttribute('href')]
  if (!symbol) continue
  const [name, pieces] = symbol
  const mark = document.createElement('i')
  mark.className = 'studio-symbol symbol-' + name
  mark.setAttribute('aria-hidden', 'true')
  for (const part of pieces.split(' ')) {
    const shape = document.createElement('i')
    shape.className = part
    mark.append(shape)
  }
  link.classList.add('with-symbol')
  link.prepend(mark)
}
