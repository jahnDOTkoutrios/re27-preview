;(() => {
  const sheet=document.querySelector('#order')
  let closePicker
  function picker(field){
    const button=field.querySelector('button')
    const value=button.querySelector('.order-value')
    const list=field.querySelector('[role=listbox]')
    const items=[...list.children]
    let selected=-1,cursor=-1,search='',typedAt=0
    function highlight(i){
      cursor=i
      items.forEach((item,n)=>item.classList.toggle('pointed',n===i))
      button.setAttribute('aria-activedescendant',items[i].id)
    }
    function close(){
      if(closePicker!==close)return
      closePicker=null
      button.setAttribute('aria-expanded','false')
      button.removeAttribute('aria-activedescendant')
      list.inert=true
      search=''
    }
    function open(){
      closePicker?.()
      // Safari can leave focus on the dialog after a pointer click.
      button.focus({preventScroll:true})
      closePicker=close
      const bounds=sheet.getBoundingClientRect(),rect=button.getBoundingClientRect()
      const above=rect.top-bounds.top,below=bounds.bottom-rect.bottom
      field.classList.toggle('above',below<list.offsetHeight+14&&above>below)
      list.inert=false
      button.setAttribute('aria-expanded','true')
      highlight(Math.max(0,selected))
    }
    function sync(){
      if(selected>=0)value.textContent=items[selected].textContent
      items.forEach((item,n)=>item.setAttribute('aria-selected',String(n===selected)))
    }
    function choose(i){
      if(!items[i])return
      selected=i
      close()
      update()
    }
    // Capture intent before a focus change or a scroll can dismiss the list
    // between the press and the click. A second press must never reopen it.
    let dismissOnClick=false
    button.addEventListener('pointerdown',e=>{
      if(e.button===0)dismissOnClick=closePicker===close
    })
    button.addEventListener('pointercancel',()=>{dismissOnClick=false})
    button.addEventListener('click',e=>{
      const dismiss=closePicker===close||(dismissOnClick&&e.detail>0)
      dismissOnClick=false
      if(dismiss)close()
      else open()
    })
    button.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey)return
      const expanded=closePicker===close
      if(e.key==='Tab'){close();return}
      if(e.key==='Escape'){
        if(expanded){e.preventDefault();close()}
        return
      }
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault()
        if(!e.repeat)expanded?choose(cursor):open()
        return
      }
      const arrow=e.key==='ArrowDown'||e.key==='ArrowUp'
      if(!arrow&&e.key!=='Home'&&e.key!=='End'&&e.key.length!==1)return
      e.preventDefault()
      if(!expanded)open()
      if(arrow){
        if(expanded)highlight(Math.max(0,Math.min(items.length-1,cursor+(e.key==='ArrowDown'?1:-1))))
        else if(e.key==='ArrowUp'&&selected<0)highlight(items.length-1)
      }else if(e.key==='Home'||e.key==='End')highlight(e.key==='Home'?0:items.length-1)
      else{
        search=(e.timeStamp-typedAt<650?search:'')+e.key.toLowerCase()
        typedAt=e.timeStamp
        const i=items.findIndex(item=>item.textContent.toLowerCase().split(/[^a-z0-9]+/).some(word=>word.startsWith(search)))
        if(i>=0)highlight(i)
      }
    })
    for(const [i,item] of items.entries()){
      item.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&i!==cursor)highlight(i)})
      item.addEventListener('mousedown',e=>e.preventDefault())
      item.addEventListener('click',()=>{
        button.focus({preventScroll:true})
        choose(i)
      })
    }
    function outside(e){if(!field.contains(e.target))close()}
    sheet.addEventListener('pointerdown',outside)
    sheet.addEventListener('focusin',outside)
    sheet.addEventListener('close',close)
    sheet.addEventListener('scroll',close)
    return {items,sync,choose,get index(){return selected},get item(){return items[selected]}}
  }
  const region=picker(sheet.querySelector('#order-region'))
  const edition=picker(sheet.querySelector('#order-edition'))
  const action=sheet.querySelector('.reserve')
  const review=sheet.querySelector('#order-review')
  const photos=[...sheet.querySelectorAll('.edition-pictures img')]
  const options=edition.items
  const names=options.map(item=>item.textContent)
  const picture=photos[0].parentElement
  picture.classList.add('stacked')
  let selected=0
  function show(i){
    photos.forEach((img,n)=>img.setAttribute('aria-hidden',String(n!==i)))
  }
  show(0)
  for(const photo of photos)photo.hidden=false
  async function update(){
    const key=region.item?.dataset.code.toLowerCase()
    const i=edition.index
    const item=options[i]
    const price=item?.dataset[key]
    options.forEach((opt,n)=>{
      opt.textContent=names[n]+(key?' · '+opt.dataset[key]:'')
    })
    region.sync()
    edition.sync()
    if(review){
      action.disabled=!price
      action.setAttribute('aria-expanded','false')
      review.hidden=true
      review.querySelector('strong').textContent=price?[names[i],region.item.textContent.split(' · ')[0],price].join(' · '):''
    }else{
      const url=price&&item.dataset[key+'Url']
      if(url)action.href=url
      else action.removeAttribute('href')
      action.setAttribute('aria-disabled',String(!url))
    }
    const next=Math.max(i,0)
    if(selected===next)return
    selected=next
    const img=photos[next]
    img.loading='eager'
    if(sheet.open&&img.decode){
      try{await img.decode()}catch{if(!img.naturalWidth)return}
    }
    if(next===selected)show(next)
  }
  if(review)action.addEventListener('click',()=>{
    review.hidden=!review.hidden
    action.setAttribute('aria-expanded',String(!review.hidden))
    if(!review.hidden)review.scrollIntoView({block:'nearest'})
  })
  for(const card of document.querySelectorAll('a[data-edition]')){
    card.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented)return
      edition.choose(Number(card.dataset.edition))
    })
  }
  addEventListener('pageshow',update)
  update()
})()
