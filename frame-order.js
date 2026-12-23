;(() => {
  const sheet=document.querySelector('#order')
  const region=sheet.querySelector('#order-region')
  const edition=sheet.querySelector('#order-edition')
  const action=sheet.querySelector('.reserve')
  const review=sheet.querySelector('#order-review')
  const photos=[...sheet.querySelectorAll('.edition-pictures img')]
  const options=[...edition.options].slice(1)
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
    const key=region.value.toLowerCase()
    const i=edition.selectedIndex-1
    const item=options[i]
    const price=item?.dataset[key]
    options.forEach((opt,n)=>{
      opt.textContent=names[n]+(key?' · '+opt.dataset[key]:'')
    })
    if(review){
      action.disabled=!price
      action.setAttribute('aria-expanded','false')
      review.hidden=true
      review.querySelector('strong').textContent=price?[names[i],region.selectedOptions[0].textContent.split(' · ')[0],price].join(' · '):''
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
      edition.selectedIndex=Number(card.dataset.edition)+1
      update()
    })
  }
  region.addEventListener('change',update)
  edition.addEventListener('change',update)
  addEventListener('pageshow',update)
  update()
})()
