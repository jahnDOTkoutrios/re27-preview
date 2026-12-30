// The assembly uses the same rail in both page sequences. Older studies
// and reduced-motion visitors keep the ordinary document layout.
(() => {
  const params=new URLSearchParams(location.search)
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData||
    !matchMedia('(min-height:568px) and (min-width:320px)').matches||
    ['classic','open','snap'].includes(params.get('assembly'))||params.get('caption')==='top')return
  const flower=document.currentScript.dataset.layout==='chapters'
  const freeScroll=!flower&&params.get('snap')==='off'
  const state=window.re27Study={mode:flower?'flower':'wide',scene:true,series:true,locked:true,nativeParts:true,flower,freeScroll}
  const html=document.documentElement
  html.classList.add('re27-scene','re27-overview',freeScroll?'re27-free':flower?'re27-flower':'re27-overlay')
  if(!flower&&!freeScroll){
    state.film=!location.hash||location.hash==='#top'||location.hash==='#menu'
    html.classList.toggle('film-home',state.film)
  }
  const link=document.createElement('link')
  link.rel='preload'
  link.as='image'
  const rendered=document.currentScript.hasAttribute('data-sequence')&&!freeScroll&&
    !params.has('motion')&&!params.has('assembly')&&params.get('snap')!=='guided'
  link.href=rendered?(matchMedia('(max-aspect-ratio:2/3)').matches?'./portrait/':'./wide/')+'000.webp':'../assembly/detail-4096.webp?v=15hwgey'
  const revision=document.currentScript.dataset.sequence
  if(rendered&&revision)link.href+='?v='+encodeURIComponent(revision)
  document.head.append(link)
})()
