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
  // All four VI layouts follow native scroll from the lit bulb onwards.
  // The Campaign directory has no closing film to animate.
  const native=!!tour.dataset?.overview
  if(native&&film.dataset?.directory)return
  // In VI and VII the final film carries the closing lines itself.
  const ending=footer===film?[film]:[footer,film]
  const signOff=footer===film?film.querySelector('.sign-off'):null
  const blocks=[bench,sheet,photos,...ending]
  let height=0,table=0,row=0,extra=0,last=-1,frame=0
  let filmShift=0,flowerY=0,lit,closingProgress=-1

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
    // The finale is offscreen throughout VI's assembly. If a jump has
    // just left the finale, let it reset once before skipping its reads.
    if(native&&lit===false&&(!signOff||closingProgress===0)&&document.body.classList.contains('in-tour'))return
    const shift=extra ? offset(height-tour.getBoundingClientRect().bottom) : 0
    // Let the footer uncover the flower a little faster than the picture
    // rises. Account for this frame's pending translation of the whole reel.
    // Ease back to the original crop before either edge reaches its limit.
    const {top,bottom}=film.getBoundingClientRect()
    const span=Math.min(innerHeight,bottom-top)
    const correction=shift-extra-filmShift
    if(signOff){
      // Track the words themselves, since portrait and very wide films
      // place them at different points in the viewport. Finish just
      // before they reach the middle so they settle at the page end.
      const rect=signOff.getBoundingClientRect()
      const centre=(rect.top+rect.bottom)/2+correction
      const t=Math.max(0,Math.min(1,(.96*innerHeight-centre)/(.4*innerHeight)))
      const progress=t*t*(3-2*t)
      if(progress!==closingProgress){
        closingProgress=progress
        signOff.style.setProperty('--closing-progress',progress.toFixed(4))
      }
    }
    if(!film.dataset?.directory){
      const remaining=Math.min(top,bottom-innerHeight)+correction
      const p=extra&&span>0 ? Math.min(1,Math.max(0,remaining/span)) : 0
      const y=-.12*span*p*p
      if(y!==flowerY){
        flowerY=y
        film.style.setProperty('--flower-y',y+'px')
      }
      // The pendant is 17% down the source frame. Wait for it to clear the
      // lower edge, then let the exposure settle even if scrolling stops.
      // Only re-arm offscreen so a small reversal can't flick the light off.
      const lamp=top+correction+y+.17*(bottom-top)
      const on=lit ? top+correction<innerHeight : lamp<=innerHeight-.29*span
      if(on!==lit){
        lit=on
        film.classList.toggle('unlit',!lit)
      }
    }
    if(!extra||shift===last)return
    last=shift
    filmShift=shift-extra
    const firstStart=.7*height, secondStart=firstStart+.5*table
    const values=[shift,shift-firstStart,shift-secondStart,...ending.map(()=>filmShift)]
    blocks.forEach((el,i)=>el.style.setProperty('--travel-y',values[i]+'px'))
  }
  function measure(){
    if(native){draw();return}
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
  function queue(){if(!frame)frame=requestAnimationFrame(draw)}
  const changes=new ResizeObserver(measure)
  for(const el of native?[film]:[tour,bench,sheet,photos,film])changes.observe(el)
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',measure)
  measure()
})()
