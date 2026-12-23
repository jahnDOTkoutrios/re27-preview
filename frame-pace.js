// Ease out of the pinned bulb. The browser keeps control of scrolling,
// including swipes, scroll restoration and links to individual sections.
(() => {
  const tour=document.querySelector('#exploded[data-return]')
  if(!tour||typeof ResizeObserver==='undefined')return
  const bench=tour.querySelector('.bench')
  const sheet=document.querySelector('#specifications')
  const photos=document.querySelector('#preorder')
  const footer=document.querySelector('main footer')
  const film=document.querySelector('#finale')
  const blocks=[bench,sheet,photos,footer,film]
  let height=0,table=0,row=0,extra=0,last=-1,frame=0
  let filmShift=0,flowerY=0

  // Distance to give back to the page at each point in the scroll.
  // Start at rest, move at 2/3 speed through the drawings and figures,
  // then return to 1:1 over the last 60% of the product photographs.
  function offset(d){
    if(d<=0)return 0
    const start=.4*height
    if(d<start)return d-d*d/(3*start)
    const release=1.7*height+1.5*table+.6*row
    if(d<=release)return (d+start)/3
    const remaining=Math.max(0,1-(d-release)/(.72*row))
    return extra-.12*row*remaining*remaining
  }
  function draw(){
    frame=0
    if(!extra)return
    const shift=offset(height-tour.getBoundingClientRect().bottom)
    // Let the footer uncover the flower a little faster than the picture
    // rises. Account for this frame's pending translation of the whole reel.
    // Ease back to the original crop before either edge reaches its limit.
    const {top,bottom}=film.getBoundingClientRect()
    const span=Math.min(innerHeight,bottom-top)
    const remaining=Math.min(top,bottom-innerHeight)+shift-extra-filmShift
    const p=span>0 ? Math.min(1,Math.max(0,remaining/span)) : 0
    const y=-.12*span*p*p
    if(y!==flowerY){
      flowerY=y
      film.style.setProperty('--flower-y',y+'px')
    }
    if(shift===last)return
    last=shift
    filmShift=shift-extra
    const sheetStart=.7*height, photoStart=sheetStart+.5*table
    const values=[shift,shift-sheetStart,shift-photoStart,filmShift,filmShift]
    blocks.forEach((el,i)=>el.style.setProperty('--travel-y',values[i]+'px'))
  }
  function measure(){
    height=bench.offsetHeight
    table=sheet.offsetHeight
    row=photos.offsetHeight
    const active=tour.classList.contains('guided')&&height&&table&&row
    extra=active ? .7*height+.5*table+.32*row : 0
    last=-1
    // Each link has its own real landing point in the document. Distribute
    // the extra space there and compensate visually until it is reached.
    sheet.style.setProperty('--approach',(active ? .7*height : 0)+'px')
    photos.style.setProperty('--approach',(active ? .5*table : 0)+'px')
    photos.style.setProperty('--depart',(active ? .32*row : 0)+'px')
    if(!active){
      for(const el of blocks)el.style.removeProperty('--travel-y')
      film.style.removeProperty('--flower-y')
      filmShift=flowerY=0
    }
    draw()
  }
  function queue(){if(!frame&&extra)frame=requestAnimationFrame(draw)}
  const changes=new ResizeObserver(measure)
  for(const el of [tour,bench,sheet,photos,film])changes.observe(el)
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',measure)
  measure()
})()
