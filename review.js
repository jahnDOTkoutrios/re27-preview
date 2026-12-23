(() => {
  const drawer = document.querySelector('#rev-drawer')
  if (!drawer?.showModal) return
  const media = drawer.querySelector('[data-rev-local]')
  if (media && location.protocol === 'file:') {
    media.href = media.dataset.revLocal
    media.hidden = false
  }
  function notify(open) {
    document.dispatchEvent(new CustomEvent('reviewchange', {detail:{open}}))
  }
  function open() {
    drawer.showModal()
    drawer.scrollTop = 0
    notify(true)
  }
  // Native modal stacking restores the underlying sheet and its focus on close.
  drawer.addEventListener('close', () => {
    if (!drawer.open) notify(Boolean(document.querySelector('dialog[open]:not(#index)')))
  })
  addEventListener('pagehide', () => { if (drawer.open) drawer.close() })
  drawer.addEventListener('click', event => {
    // The inner wrapper covers the entire sheet. A direct hit is the backdrop.
    if (event.target === drawer || event.target.closest('#rev-close')) {
      drawer.close()
      return
    }
    const link=event.target.closest('a[href]')
    if (!link) return
    // Let the browser finish native link activation, including new-tab clicks.
    // Page-specific modal handlers must never reinterpret an archive link.
    event.stopPropagation()
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (link.origin===location.origin && link.pathname===location.pathname && link.search===location.search) {
      setTimeout(() => { if (drawer.open) drawer.close() }, 0)
    }
  })
  drawer.addEventListener('keydown', event => {
    if (!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
    const entries=[...drawer.querySelectorAll('a[href],summary')].filter(el=>el.getClientRects().length)
    if (!entries.length) return
    event.preventDefault()
    const current=entries.indexOf(event.target)
    const row={Home:0, End:entries.length-1, ArrowDown:current+1, ArrowUp:current<=0?entries.length-1:current-1}
    entries[row[event.key]%entries.length].focus()
  })
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'd') return
    if (event.target.isContentEditable || event.target.closest?.('input:not([type=range]), select, textarea, [role="textbox"]')) return
    event.preventDefault()
    if (drawer.open) drawer.close()
    else open()
  })
})()
