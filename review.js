(() => {
  const tab = document.querySelector('#rev-switch')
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
    if (document.querySelector('dialog[open]')) return
    drawer.showModal()
    drawer.scrollTop = 0
    notify(true)
  }
  tab.hidden = false
  tab.addEventListener('click', open)
  drawer.addEventListener('close', () => notify(false))
  drawer.addEventListener('click', event => {
    // The inner wrapper covers the entire sheet. A direct hit is the backdrop.
    if (event.target === drawer || event.target.closest('#rev-close, a')) drawer.close()
  })
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'd') return
    if (event.target.isContentEditable || event.target.closest?.('input:not([type=range]), select, textarea, [role="textbox"]')) return
    if (!drawer.open && document.querySelector('dialog[open]')) return
    event.preventDefault()
    if (drawer.open) drawer.close()
    else open()
  })
})()
