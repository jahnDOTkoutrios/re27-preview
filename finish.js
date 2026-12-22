(() => {
  const main=document.querySelector('main'), controls=main.querySelector('.controls')
  const buttons=[...controls.querySelectorAll('button')]
  function select(index){
    main.dataset.view=String(index)
    controls.style.setProperty('--pos',index)
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  }
  buttons.forEach((button,i)=>{
    button.onclick=()=>select(i)
    button.onkeydown=event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
      event.preventDefault()
      const last=buttons.length-1
      const next=event.key==='Home'?0:event.key==='End'?last:(i+(event.key==='ArrowLeft'?last:1))%buttons.length
      buttons[next].focus()
      select(next)
    }
  })
})()
