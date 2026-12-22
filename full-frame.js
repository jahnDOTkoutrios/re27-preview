(() => {
  const sheet=document.querySelector('#specifications details')
  const reveal=()=>{if(location.hash==='#specifications')sheet.open=true}
  addEventListener('hashchange',reveal)
  reveal()

  // The browser's Print command should work from any point in the story.
  let restore=false
  addEventListener('beforeprint',()=>{
    restore=!sheet.open
    sheet.open=true
  })
  addEventListener('afterprint',()=>{
    if(restore)sheet.open=false
    restore=false
  })
})()
