// Full Frame IV onwards. Share one small WebGL drawing buffer across the separated
// surfaces. Only the pixels behind them and the light above them enter the GPU.
;(() => {
  const controls=[...document.querySelectorAll('[data-glass]')]
  const joined=controls.some(el=>el.dataset?.glass==='pair')
  const graphite=document.body.classList.contains('frame-seven')
  const dock=document.querySelector('.frame-six .dock')
  const entrance=dock?.getAnimations?.().find(a=>a.animationName==='dock-unfold')
  const loupe=controls.find(el=>el.dataset?.glass==='loupe')
  const hoverLens=controls.find(el=>el.hasAttribute('data-hover-glass'))
  let trackingLens=false
  const reels=[...document.querySelectorAll('main .reel')]
  if(!controls.length||!reels.length||!window.createGlassOptics?.prepare)return

  const opaque=matchMedia('(prefers-reduced-transparency: reduce)')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const output=document.createElement('canvas')
  const scene=document.createElement('canvas')
  const ctx=scene.getContext('2d',{alpha:false})
  if(!ctx)return
  const faces=new Map()
  const watching=new Map()
  const target=[0,0,0,0],hand=target.slice()
  const response=joined?[48,48,98,80]:[64,64,135,59]
  const sizes=typeof ResizeObserver==='function'&&new ResizeObserver(wake)
  // The film controller can switch two already loaded posters on a swipe
  // without firing any playback events, for instance with reduced motion.
  const cuts=new MutationObserver(invalidate)
  let gpu,frame=0,last=0,dirty=true,layout='',lost=false
  const abort=new AbortController()
  const on=(el,event,fn,capture=false)=>el.addEventListener(event,fn,{passive:true,capture,signal:abort.signal})
  function wake(){
    if(!frame&&!lost&&!document.hidden)frame=requestAnimationFrame(render)
  }
  function invalidate(){dirty=true;wake()}
  function watch(sources){
    for(const [video,id] of watching){
      if(sources.has(video))continue
      video.cancelVideoFrameCallback(id)
      watching.delete(video)
    }
    for(const video of sources){
      if(!video.requestVideoFrameCallback){wake();continue}
      if(!watching.has(video))watching.set(video,video.requestVideoFrameCallback(()=>{
        watching.delete(video)
        invalidate()
      }))
    }
  }
  function hide(el,face){
    face.canvas.hidden=true
    el.classList.remove('has-film-glass')
  }
  function idle(){
    for(const [el,face] of faces)if(!face.canvas.hidden)hide(el,face)
    if(watching.size)watch(new Set())
    hand.fill(0)
    target.fill(0)
    trackingLens=false
    dirty=true
  }
  function stop(){
    lost=true
    abort.abort()
    if(sizes)sizes.disconnect()
    cuts.disconnect()
    if(frame)cancelAnimationFrame(frame)
    idle()
    for(const {canvas} of faces.values())canvas.remove()
    if(gpu){
      gpu.gl.deleteTexture(gpu.texture)
      gpu.gl.deleteProgram(gpu.program)
    }
  }
  function surface(el){
    if(faces.has(el))return faces.get(el)
    const canvas=document.createElement('canvas')
    canvas.className='film-optics'
    canvas.setAttribute('aria-hidden','true')
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:inherit;z-index:-1'
    const paint=canvas.getContext('2d')
    if(!paint)return null
    const face={canvas,paint}
    faces.set(el,face)
    el.append(canvas)
    return face
  }

  function visible(r){
    return r.width>1&&r.height>1&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight
  }
  function overlap(a,b){
    return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*
      Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
  }
  function films(){
    const sources=[]
    for(const reel of reels){
      const clip=reel.getBoundingClientRect()
      if(!visible(clip))continue
      // Don't reflect the bright video through the dock before switch-on.
      if(!reduced.matches&&reel.parentElement?.classList.contains('unlit'))continue
      const shot=reel.querySelector('.shot:not([hidden])')
      if(!shot)continue
      const video=shot.querySelector('video.loaded:not(.unavailable)')
      const media=video?.readyState>=2?video:shot.querySelector('img')
      const w=media.videoWidth||media.naturalWidth,h=media.videoHeight||media.naturalHeight
      if(!w||!h)continue
      // Use the actual media rectangle for the moving finale and the
      // object-position of the selected landscape or portrait source.
      const r=media.getBoundingClientRect()
      if(!r.width||!r.height)continue
      const style=getComputedStyle(media)
      const [x,y]=style.objectPosition.split(' ').map(v=>parseFloat(v)*.01)
      const pad=side=>parseFloat(style['padding'+side])||0
      const width=r.width-pad('Left')-pad('Right'),height=r.height-pad('Top')-pad('Bottom')
      const scale=(style.objectFit==='contain'?Math.min:Math.max)(width/w,height/h)
      const left=r.left+pad('Left')+(width-w*scale)*x,top=r.top+pad('Top')+(height-h*scale)*y
      // Matte and letterbox space is not part of a video texture.
      const aperture={left:Math.max(clip.left,r.left,left),right:Math.min(clip.right,r.right,left+w*scale),
        top:Math.max(clip.top,r.top,top),bottom:Math.min(clip.bottom,r.bottom,top+h*scale)}
      aperture.width=aperture.right-aperture.left
      aperture.height=aperture.bottom-aperture.top
      if(!visible(aperture))continue
      sources.push({clip:aperture,media,scale,left,top})
    }
    return sources
  }

  function sample(films,area,detail){
    const {left,top,width,height}=area
    // Retain the extra detail of the magnified original when available.
    // The smoked buttons alone only need one sample per CSS pixel.
    const density=Math.min(detail,1024/height,1024/width)
    // A transparent highlight over a still needs only a neutral texel.
    const w=films.length?Math.round(width*density):1
    const h=films.length?Math.round(height*density):1
    if(scene.width!==w)scene.width=w
    if(scene.height!==h)scene.height=h
    ctx.setTransform(w/width,0,0,h/height,0,0)
    ctx.clearRect(0,0,width,height)
    for(const film of films){
      const {media,clip,scale}=film
      const x=Math.max(left,clip.left),y=Math.max(top,clip.top)
      const dx=Math.min(left+width,clip.right)-x,dy=Math.min(top+height,clip.bottom)-y
      if(dx<=0||dy<=0)continue
      ctx.drawImage(media,(x-film.left)/scale,(y-film.top)/scale,dx/scale,dy/scale,x-left,y-top,dx,dy)
    }
    const {gl,U}=gpu
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scene)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform2f(U.cover,width,height)
    gl.uniform1f(U.density,density)
  }

  // Lighter frost and tint than the Smoked study, with the same rim and
  // refraction. The shader samples three patches above each rim.
  function smoked(){
    const {gl,U}=gpu
    // VII softens the rim with the existing graphite profile. A trace of
    // white keeps the dark surface visible even over a nearly black frame.
    gl.uniform4f(U.glass,graphite ? .59 : .51,.48,.29,graphite ? .77 : .73)
    gl.uniform4f(U.finish,0,graphite ? .055 : 0,.10,0)
    gl.uniform4f(U.profile,graphite ? .45 : 0,0,0,0)
    gl.uniform1f(U.spread,0)
    gl.uniform1f(U.opacity,1)
  }
  // Mix more refracted film into the white backing without dimming the type.
  function opal(){
    const {gl,U}=gpu
    gl.uniform4f(U.glass,.74,.65,.82,.08)
    gl.uniform4f(U.finish,0,.81,.08,0)
    gl.uniform1f(U.spread,.07)
    gl.uniform1f(U.opacity,.47)
  }
  function prepare(){
    gpu=window.createGlassOptics.prepare(output)
    if(!gpu)return false
    const {gl,U}=gpu
    smoked()
    gl.uniform3f(U.impulse,0,0,-1)
    gl.uniform1f(U.skylight,1)
    return true
  }

  function draw(items,area){
    const {gl,U}=gpu
    const density=Math.min(devicePixelRatio,2)
    let width=0,height=0
    for(const item of items){
      item.w=Math.ceil(item.width*density)
      item.h=Math.ceil(item.height*density)
      item.y=height
      width=Math.max(width,item.w)
      height+=item.h
    }
    // Pack only the visible controls, even when they sit a screen apart.
    if(output.width!==width)output.width=width
    if(output.height!==height)output.height=height
    gl.clear(gl.COLOR_BUFFER_BIT)
    for(const {el,r,radius,w,h,y,span,coverage} of items){
      const x=r.width/2,mid=r.height/2
      gl.viewport(0,height-y-h,w,h)
      // The box is the visible pill. Map the padded canvas to the film
      // from its left edge, including any scale applied to the dock.
      gl.uniform2f(U.viewport,span,r.height)
      const cx=r.left+span/2-area.left-area.width/2,cy=r.top+mid-area.top-area.height/2
      // V uses the same frame for a clear, hand-held lens and the smoked
      // keys. Scale the sample around the optical centre, never the film.
      const zoom=el===loupe ? 1.24 : 1
      const white=el.dataset?.glass==='opal'
      if(el===loupe){
        gl.uniform4f(U.glass,0,.78,.42,0)
        gl.uniform4f(U.profile,0,0,.55,0)
        gl.uniform4f(U.finish,0,0,0,0)
        gl.uniform1f(U.spread,.19)
        gl.uniform2f(U.cover,area.width*zoom,area.height*zoom)
      }else if(white)opal()
      gl.uniform2f(U.offset,cx*zoom,cy*zoom)
      gl.uniform4f(U.box,x,mid,r.width,r.height)
      // Keep the white key independent of its neighbour. Its highlight
      // recedes on hover to reveal the refracted film underneath.
      if(joined&&white)gl.uniform4f(U.hand,0,0,0,0)
      else gl.uniform4f(U.hand,hand[0]-r.left,hand[1]-r.top,hand[2],hand[3])
      gl.uniform1f(U.radius,radius)
      if(hoverLens)gl.uniform1f(U.reflectionOnly,el===hoverLens?1-coverage:0)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      if(white||el===loupe)smoked()
      if(el===loupe)gl.uniform2f(U.cover,area.width,area.height)
    }
    // Keep each canvas inside its own DOM control so scroll clipping, tap
    // transforms, entrance animations and focus rings all stay native.
    for(const {el,amount,coverage,w,h,y,capacity} of items){
      const face=surface(el)
      if(!face)continue
      const {canvas,paint}=face
      if(capacity&&canvas.style.width!==capacity+'px')canvas.style.width=capacity+'px'
      if(canvas.width!==w)canvas.width=w
      if(canvas.height!==h)canvas.height=h
      paint.globalCompositeOperation='copy'
      paint.drawImage(output,0,y,w,h,0,0,w,h)
      // The menu mixes its film and transparent reflection in the shader.
      const opacity=el===hoverLens?'1':String(Math.round(1e4*coverage)/1e4)
      if(canvas.style.opacity!==opacity)canvas.style.opacity=opacity
      if(canvas.hidden)canvas.hidden=false
      el.classList.toggle('has-film-glass',amount>=.999)
    }
  }

  function transitioning(property){
    return dock?.getAnimations().some(
      motion=>motion.transitionProperty===property&&motion.playState==='running')
  }

  function render(now){
    frame=0
    // The six part keys sit over a black stage. No film is sampled here,
    // so avoid measuring every reel while the captions change.
    if(dock&&dock.classList.contains('show-parts'))return idle()
    const panel=document.querySelector('dialog[open]')
    if(opaque.matches||document.hidden)return idle()
    // showModal() runs before the last visible frame of the dock.
    const exiting=panel&&panel.dataset?.rail!=='wave'
    if(exiting&&!transitioning('opacity'))return idle()
    const sources=films()
    // Keep the menu light alive through pointer exit, even without a reel.
    // Once it has faded, static chapters need no canvas or animation loop.
    const reflecting=trackingLens&&!reduced.matches&&(target[2]||hand[2]>.001)
    if(!sources.length&&!reflecting)return idle()
    const opening=entrance?.playState==='running'
    // A card closes with the dock still transparent. Prepare the glass
    // before the fade and follow the expansion even on a paused frame.
    const returning=!panel&&transitioning('scale')
    const items=[]
    for(const el of controls){
      if(!sources.length&&el!==hoverLens)continue
      const r=el.getBoundingClientRect()
      if(!visible(r))continue
      const amount=Math.min(1,Math.max(0,...sources.map(({clip})=>overlap(r,clip)))/(r.width*r.height))
      if(amount<.001&&!(reflecting&&el===hoverLens))continue
      const coverage=amount*amount*(3-2*amount)
      // Paint the two lenses during the invisible delay. Waiting for the
      // first visible video frame can leave CSS glass up until animationend.
      const inDock=dock?.contains(el)
      const unfolding=inDock&&(opening||returning)
      if(el.checkVisibility?.({opacityProperty:!unfolding})===false)continue
      const style=getComputedStyle(el)
      if(style.visibility!=='visible'||Number(style.opacity)===0||el.closest('[inert]'))continue
      const corner=style.borderTopLeftRadius
      const radius=corner.endsWith('%')?Math.min(r.width,r.height)*parseFloat(corner)/100:
        parseFloat(corner)*r.width/(el.offsetWidth||r.width)
      // The parent clips the spare transparent pixels. Reserve space for
      // the longest title once instead of reallocating both drawing buffers
      // on every frame of a label change. Allow extra room for enlarged type.
      const height=inDock?parseFloat(style.height):r.height
      const width=inDock?parseFloat(style.width):r.width
      const capacity=inDock?Math.max(el.dataset.glass==='opal'?160:256,Math.ceil(width)):0
      // The return only scales horizontally. Map the padded surface to
      // its actual on-screen width so the film stays aligned to the rim.
      const span=capacity?capacity*(r.width/width):r.width
      items.push({el,r,radius,amount,coverage,width:capacity||r.width,height,capacity,span})
    }
    if(!items.length)return idle()
    // A paused film or poster won't deliver video frames during the lift.
    if(exiting||returning||(opening&&entrance.currentTime>=entrance.effect.getTiming().delay))wake()
    for(const [el,face] of faces)if(!face.canvas.hidden&&!items.some(item=>item.el===el))hide(el,face)
    const area={
      left:Math.floor(Math.min(...items.map(({r})=>r.left)))-32,
      top:Math.floor(Math.min(...items.map(({r})=>r.top)))-176
    }
    area.width=Math.ceil(Math.max(...items.map(({r})=>r.right)))-area.left+32
    area.height=Math.ceil(Math.max(...items.map(({r})=>r.bottom)))-area.top+32
    // Keep the film crop still while the two buttons move within it.
    if(items.every(item=>item.capacity)&&area.left>=innerWidth/2-256&&area.left+area.width<=innerWidth/2+256){
      area.left=Math.floor(innerWidth/2)-256
      area.width=512
    }
    const relevant=sources.filter(({clip})=>items.some(({r})=>overlap(r,clip)))
    const videos=new Set(relevant.map(f=>f.media).filter(v=>v.localName==='video'&&!v.paused))
    watch(videos)
    const detail=loupe&&items.some(item=>item.el===loupe)
      ? Math.min(1.5,Math.max(1,...relevant.map(f=>1/f.scale))) : 1
    const key=[detail,...Object.values(area),...relevant.flatMap(f=>[f.media.currentSrc,f.left,f.top,f.scale,
      f.clip.left,f.clip.top,f.clip.right,f.clip.bottom,f.media.requestVideoFrameCallback?'':f.media.currentTime])].join(',')
    const dt=Math.max(1,Math.min(64,now-last))
    last=now
    for(let i=0;i<hand.length;i++){
      const delta=target[i]-hand[i]
      if(Math.abs(delta)<.001||reduced.matches)hand[i]=target[i]
      else{
        hand[i]+=delta*(1-Math.exp(-dt/response[i]))
        wake()
      }
    }
    try{
      if(!gpu&&!prepare())return stop()
      if(dirty||layout!==key){
        sample(relevant,area,detail)
        dirty=false
        layout=key
      }
      draw(items,area)
    }catch{
      // A failed texture upload must never leave an old frame over a new shot.
      stop()
    }
  }

  function pointer(e){
    if(e.isPrimary===false||reduced.matches)return
    const exit=e.type==='pointercancel'||e.type==='pointerleave'||(e.type==='pointerup'&&e.pointerType==='touch')
    trackingLens=e.currentTarget===hoverLens?.parentElement&&e.pointerType!=='touch'
    if(!hand[2]){hand[0]=e.clientX;hand[1]=e.clientY}
    target[0]=e.clientX;target[1]=e.clientY
    target[2]=exit?0:1
    target[3]=exit?0:(e.buttons&1)*(joined ? .18 : 1)
    wake()
  }
  for(const el of controls){
    if(sizes)sizes.observe(el)
    // The joined lens sits behind two separate buttons. Follow the pointer
    // across the pair without a second edge reflection between them.
    if(joined&&el.dataset?.glass==='opal')continue
    const target=el.dataset?.glass==='pair'?el.parentElement:el
    if(joined)on(target,'pointerenter',pointer)
    for(const event of ['pointermove','pointerdown','pointerup','pointerleave','pointercancel'])on(target,event,pointer)
  }
  for(const shot of document.querySelectorAll('main .reel .shot'))cuts.observe(shot,{attributeFilter:['hidden']})
  if(dock)cuts.observe(dock,{attributeFilter:['class']})
  if(loupe)cuts.observe(loupe,{attributeFilter:['style']})
  for(const event of ['resize','scroll','pageshow'])on(window,event,wake,true)
  for(const event of ['load','playing','pause','seeked','reviewchange','ended','error'])on(document,event,invalidate,true)
  for(const event of ['animationstart','animationend','transitionend'])on(document,event,e=>{
    if(e.target.matches?.('.dock,[data-glass]'))wake()
  })
  on(document,'visibilitychange',()=>document.hidden?idle():invalidate())
  on(opaque,'change',invalidate)
  on(reduced,'change',()=>{target.fill(0);wake()})
  on(output,'webglcontextlost',stop)
  wake()
})()
