(() => {
  const root=document.querySelector('#exploded')
  if(!root)return
  const model=root.querySelector('.render'), bitmap=root.querySelector('.object')
  const drawing=root.querySelector('.drawing'), button=root.querySelector('[data-diagram]')
  const pin=root.querySelector('.pin'), slider=root.querySelector('input')
  const details=[...root.querySelectorAll('details')], note=root.querySelector('.model-note')
  const scrub=root.querySelector('.scrub'), cycle=root.querySelector('.cycle')
  const bench=root.querySelector('.bench'), ruler=root.querySelector('.travel i')
  const tour=root.dataset?.tour
  const ends=[...root.querySelectorAll('[data-frame]')]
  const [file,release]=bitmap.getAttribute('src').split('?')
  const end=Number(slider.max), base=file.slice(0,-8), suffix=release?'?'+release:''
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const memory=new Map()
  const relight=!!root.dataset?.return
  // Keep the live buttons before the tour moves them into the dock.
  const parts=root.dataset?.overview?[...root.querySelectorAll('[data-focus]')]:[]
  const continuous=!!root.dataset?.overview&&!navigator.connection?.saveData
  const poster=root.querySelector('.assembly-poster')
  if(poster){
    const ready=()=>{if(bitmap.naturalWidth)poster.hidden=true}
    if(bitmap.complete)ready()
    bitmap.addEventListener('load',ready)
  }
  const filename=i=>(Number.isInteger(i)?'':'half-')+String(Math.floor(i)).padStart(3,'0')+'.webp'+suffix
  // VI starts separated. The archive link restores the original opening
  // before the tour measures the stage, including on a cold visit.
  const startOpen=root.dataset?.overview&&new URLSearchParams(location.search).get('assembly')!=='classic'
  const experiment=window.re27Study
  let fixedSource=!!(experiment?.locked&&startOpen)
  if(startOpen){
    root.dataset.startOpen='true'
    if(poster)poster.hidden=true
    if(fixedSource){
      bitmap.loading='eager'
      bitmap.fetchPriority='high'
      bitmap.src=base+'detail-4096.webp'+suffix
    }else bitmap.src=base+filename(end)
  }
  const sample=n=>Math.round(n*2)/2
  const closing=i=>relight&&!!slider.dataset.returning&&i<5
  const source=(i,priority)=>closing(i)&&seated.has(i)?seated.get(i):load(i,priority)
  const seated=new Map()
  const darkPoster=root.querySelector('.seat-000-poster')
  const lightPoster=root.querySelector('.illuminated')
  if(lightPoster)model.classList.add('wired')
  function seat(i,image){
    seated.set(i,image)
    if(closing(i))arrived(i,image)
  }
  if(darkPoster){
    if(darkPoster.complete&&darkPoster.naturalWidth)seated.set(0,darkPoster)
    else darkPoster.addEventListener('load',()=>{
      if(!seated.has(0))seat(0,darkPoster)
    },{once:true})
  }
  function requestSeat(i,priority){
    const image=new Image()
    image.decoding=continuous?'sync':'async'
    image.fetchPriority=priority
    image.onload=()=>seat(i,image)
    image.src=base+'seat-'+filename(i)
  }
  // The opening frame is already bright. Never depend on it to show
  // the off-to-on change. Upgrade both posters ahead of the sequence.
  let endpoints=false,preparing=false
  function prepareEndpoints(){
    if(!relight||endpoints||navigator.connection?.saveData)return
    endpoints=true
    requestSeat(0,'high')
    const on=new Image()
    on.decoding='async'
    on.fetchPriority='high'
    on.onload=async()=>{
      if(lightPoster){
        try{await on.decode()}catch{return}
        // Keep the same element and its running opacity transition.
        lightPoster.src=on.src
      }else{
        on.alt=''
        on.draggable=false
        on.className='illuminated'
        model.append(on)
        model.classList.add('wired')
      }
    }
    on.src=base+'illuminated.webp'+suffix
  }
  function prepareReturn(){
    if(!relight||preparing||navigator.connection?.saveData)return
    preparing=true
    prepareEndpoints()
    const step=continuous&&!reduce.matches ? .5 : 1
    for(let i=step;i<5;i+=step)requestSeat(i,'auto')
  }
  let value=startOpen?end:0, position=value, moving=0, drag=null, warm=false, failed=false
  let playing=false, controlled=false, reviewing=false, direction=1, pending=0
  const clamp=n=>Math.round(Math.max(0,Math.min(end,n)))
  // Keep the same surface through the last closing frame. At speed, swapping
  // the canvas for a separate seat-000 image can leave a gap before light-up.
  const motionPose=()=>continuous&&!reduce.matches&&position<end&&(position>0||closing(0))
  function arrived(i,image){
    if(bitmap.hidden||i===end&&position===end&&detailImage)return
    if(motionPose()&&(i===sample(position)||i===value)){
      if(drawPose(position))return
    }
    if(i===value&&source(i)===image){
      if(continuous)still()
      else bitmap.src=image.src
    }
  }
  function load(i,priority='auto'){
    if(memory.has(i)){
      const image=memory.get(i)
      if(!image.complete&&priority==='high')image.fetchPriority='high'
      return image
    }
    const image=new Image()
    if(continuous)image.decoding='sync'
    image.fetchPriority=priority
    memory.set(i,image)
    image.onload=()=>arrived(i,image)
    image.onerror=()=>{if(memory.get(i)===image&&(i===end||i===0))fallback()}
    image.src=base+filename(i)
    return image
  }
  // Only the final pose is magnified. The narrow strip shares its vertical
  // projection with 032 and object-fit:contain centres it in the same square.
  const studyFlags=new URLSearchParams(location.search)
  const steadyDetail=()=>startOpen&&window.innerWidth<=860&&!reduce.matches&&
    !['v1','v2','original'].some(k=>studyFlags.get(k)==='1')&&!['open','snap'].includes(studyFlags.get('assembly'))&&studyFlags.get('caption')!=='top'
  let requested=0,detailImage
  function detail(inspect=false){
    if(fixedSource||!tour||failed||navigator.connection?.saveData)return
    const height=model.parentElement?.clientHeight||innerHeight
    // Budget for the largest inspection stop. A phone also needs space
    // for the caption when the overview gives way to a close-up.
    const mobile=window.innerWidth<=860
    const available=height-(mobile&&!root.classList.contains('inspecting')?108:0)
    const pixels=available*(window.devicePixelRatio||1)*3.2
    // The wide pose uses the small strip. Request more detail on the first close-up.
    // On a phone reuse the same 4K strip for the entrance and inspection.
    // Replacing seven textures with an 8K decode during a zoom can flash.
    const closeup=!steadyDetail()&&(!root.dataset?.overview||inspect)
    const size=closeup&&pixels>(mobile?5120:4096)&&!(navigator.deviceMemory<=4)?8192:4096
    if(size<=requested)return
    requested=size
    const hi=new Image()
    hi.decoding='async'
    hi.onload=async()=>{
      try{await hi.decode()}catch{return}
      if(requested!==size||failed)return
      detailImage=hi
      if(position===end&&!bitmap.hidden){
        if(continuous)still()
        else bitmap.src=hi.src
      }
    }
    // A slow or missing detail file leaves the original frame available.
    hi.src=base+'detail-'+size+'.webp'+suffix
  }
  if(root.dataset?.overview)model.addEventListener('assemblyinspect',()=>detail(true))
  // Reserve bandwidth for the visible pose and video. Get coverage across
  // the entire stroke first, then fill the gaps down to half frames.
  function warmSequence(){
    const queue=[]
    for(let step=8;step>=.5;step/=2){
      for(let i=step;i<end;i+=2*step)queue.push(i)
    }
    function next(){
      while(queue.length&&!failed){
        const i=queue.shift()
        if(memory.has(i))continue
        const image=load(i,'low')
        if(image.complete)continue
        image.addEventListener('load',next,{once:true})
        image.addEventListener('error',next,{once:true})
        return
      }
      if(!failed){
        detail()
        if(matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)requestLight()
      }
    }
    for(let slot=0;slot<4;slot++)next()
  }
  function preload(){
    if(warm||failed)return
    if(experiment?.deferFrames&&!experiment.release)return
    warm=true
    if(steadyDetail())detail()
    if(startOpen)prepareReturn()
    else prepareEndpoints()
    if(continuous&&!reduce.matches){
      if(matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)requestContours()
      bitmap.fetchPriority='high'
      bitmap.loading='eager'
      for(const i of [0,end,16])load(i)
      warmSequence()
      return
    }
    for(const i of [end,0,16])load(i)
    if(navigator.connection?.saveData)return
    detail()
    for(let n=1;n<end;n++)load(n)
    if(parts.length&&matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)requestLight()
  }
  function mark(){
    const i=details.findIndex(d=>d.open)
    const located=i>=0&&(bitmap.hidden||value===end)
    if(cycle||bench){
      if(located)pin.hidden=false
      pin.classList.toggle('is-located',located)
      pin.setAttribute('aria-hidden',String(!located))
    }else pin.hidden=!located
    if(!located)return
    pin.style.top=(bitmap.hidden?[10,31,44,60,78,91]:[13.003,33.173,41.364,55.2,73.775,89.67])[i]+'%'
    pin.textContent=String.fromCharCode(65+i)
  }
  function sync(){
    if(+slider.value!==position)slider.value=position
    slider.setAttribute('aria-valuetext',value===0?'Assembled':value===end?'Separated':Math.round(value/end*100)+'% separated')
    for(const el of ends)el.classList.toggle('reached',+el.dataset.frame===value)
    if(ruler)ruler.style.setProperty('--progress',100*value/end+'%')
  }
  // The first five poses share the seated lamp's outline. A pointer can
  // still drag to separate it, but there is no individual part to light.
  const separated=()=>sample(position)>=5
  // The projected bounds provide generous touch targets. For a mouse,
  // prefer the visible surface wherever two components overlap.
  let contours,loadingContours,paths,pathsAt
  function requestContours(){
    if(!continuous||loadingContours||typeof Path2D==='undefined')return
    loadingContours=true
    fetch(base+'visibility.json'+suffix,{priority:'low'})
      .then(response=>response.ok?response.json():null)
      .then(data=>{
        contours=data
        if(previewed&&position<end)paintLight()
      }).catch(()=>{}) // Keep selection available if the optional masks fail.
  }
  function visiblePaths(){
    if(!contours||!canvas||canvas.hidden||painted!==sample(position))return
    if(pathsAt!==painted){
      pathsAt=painted
      paths=contours[painted*2]?.map(path=>new Path2D(path))
    }
    return paths
  }
  const guides=[]
  function projection(i){
    const index=i*2
    if(guides[index])return guides[index]
    const t=i/end, spread=t/(2.75-1.75*t)
    const start=8*Math.PI/180, finish=Math.asin(1/Math.sqrt(3))
    const tilt=start+(finish-start)*t, c=Math.cos(tilt), s=Math.sin(tilt)
    const center=-21.2+24.2855*spread
    const full=380.979*Math.cos(finish)+36*Math.sin(finish)
    const field=((106.6+274.379*spread)*c+(42-6*spread)*s)*(1.105+(371/full-1.105)*spread)
    const y=(z,travel,radius)=>1280*(.5-((z+travel*spread-center)*c-radius*s)/field)
    return guides[index]={field,y}
  }
  function partBounds(py){
    const {field,y}=projection(sample(position))
    const rim=y(.3,155.636,30),ledge=y(.3,0,30)
    const board=y(1.8,78.216,23),collar=y(-50.5,0,14)
    const socket=y(-49,-115.343,-12)
    const radius=30-14*Math.max(0,Math.min(1,(py-y(-10,0,25))/(collar-y(-10,0,25))))
    return [
      [y(32,155.636,-30),rim,30],
      [Math.max(rim,y(1.8,78.216,-23)),board,23],
      [Math.max(board,y(1,49.062,-5)),Math.min(ledge,y(-15,49.062,4)),16],
      [Math.max(rim,y(.3,0,-30)),collar,radius],
      [Math.max(collar,y(1,-79.152,-6)),Math.min(socket,y(-56,-79.152,3)),11],
      [Math.max(collar,socket),y(-76,-115.343,5),13]
    ].map(([a,b,r])=>[a,b,1280*r/field])
  }
  function partAt(event){
    if(!parts.length||bitmap.hidden||!separated())return
    const box=model.getBoundingClientRect()
    const scale=1280/box.height
    const x=Math.abs(event.clientX-box.left-box.width/2)*scale
    const py=(event.clientY-box.top)*scale
    if(event.pointerType==='mouse'){
      const masks=visiblePaths()
      if(masks){
        const px=320+(event.clientX-box.left-box.width/2)*scale
        const exact=masks.findIndex(path=>ctx.isPointInPath(path,px,py,'evenodd'))
        if(exact>=0)return parts[exact]
      }
    }
    const pad=Math.min(24,scale*(event.pointerType==='touch'?10:4))
    const bounds=partBounds(py)
    const hit=([a,b,r])=>b>a&&py>=a-pad&&py<=b+pad&&x<=r+pad
    // Keep the current target where the two padded hit areas overlap.
    // Click the same part that is lit. Touch has no hover history.
    if(event.pointerType==='mouse'&&previewed&&hit(bounds[parts.indexOf(previewed)]))return previewed
    return parts[bounds.findIndex(hit)]
  }

  // A second silhouette makes antialiased edges more opaque. During
  // separation, shade the original pixels in place. Keep one unlit frame
  // off the page, so reversals never compound the previous highlight.
  let clean,shading=0,shades=[]
  function resetShading(restore=true){
    cancelAnimationFrame(shading)
    shading=0
    if(restore&&shades.length&&!canvas.hidden)restorePose()
    shades=[]
  }
  function restorePose(){
    ctx.globalCompositeOperation='copy'
    ctx.globalAlpha=1
    ctx.drawImage(clean,0,0)
  }
  function shade(now){
    shading=0
    restorePose()
    ctx.globalCompositeOperation='source-atop'
    let changing=false
    for(const band of shades){
      const t=reduce.matches?1:Math.max(0,Math.min(1,(now-band.start)/260))
      band.level=band.from+(band.to-band.from)*t*t*(3-2*t)
      if(t<1)changing=true
      if(!band.level)continue
      ctx.globalAlpha=band.level
      ctx.fillStyle=band.gradient
      ctx.fill(band.path,'evenodd')
    }
    shades=shades.filter(b=>b.level||b.to)
    if(changing)shading=requestAnimationFrame(shade)
  }
  function tint(i){
    const path=i>=0&&visiblePaths()?.[i]
    if(i>=0&&!path)return
    const now=performance.now()
    if(!shades.length){
      if(i<0)return
      if(!clean){
        clean=document.createElement('canvas')
        clean.width=canvas.width
        clean.height=canvas.height
      }
      const copy=clean.getContext('2d')
      if(!copy)return
      copy.globalCompositeOperation='copy'
      copy.drawImage(canvas,0,0)
    }
    if(i>=0&&!shades.some(b=>b.i===i)){
      const [y,end]=partBounds(0)[i]
      if(end>y){
        const gradient=ctx.createLinearGradient(0,y,0,end)
        for(const stop of [0,.11,.89,1])gradient.addColorStop(stop,stop===0||stop===1?'#fff0':'#fff')
        shades.push({i,path,gradient,level:0})
      }
    }
    for(const b of shades){
      const to=b.i===i?(i===0 ? .14 : .19):0
      if(b.to===to)continue
      b.from=b.level
      b.to=to
      b.start=now
    }
    if(!shading)shade(now)
  }
  // Only the fully separated still has a second Cycles exposure.
  const seams=[0,1740,2370,3088,3690,5360,6818,8192]
  const lights=new Map()
  let previewed,litPose,litPlane,exposure
  function requestLight(){
    if(exposure||!continuous)return
    exposure=new Image()
    exposure.decoding='async'
    exposure.fetchPriority='low'
    // Do not replace a live highlight with a different exposure mid-fade.
    exposure.onload=exposure.onerror=()=>{if(previewed&&position===end)paintLight()}
    exposure.src=base+'hover-4096.webp'+suffix
  }
  function paintLight(resume=false){
    const i=parts.indexOf(previewed)
    if(i<0||!separated()||handoff)return
    if(position!==end){
      if(canvas&&!canvas.hidden&&painted===sample(position)){
        litPose=position
        tint(i)
      }
      return
    }
    const band=i===0?0:i+1 // omit the loose screws
    // At inspection scale a second render shifts antialiased edges. Keep
    // the same texture, projection and alpha throughout the highlight.
    if(model.classList.contains('depth')){
      litPlane=model.querySelectorAll('.depth-band')[band]
      if(litPlane){
        litPlane.classList.toggle('lit',true)
        litPose=position
      }
      return
    }
    if(exposure&&!exposure.complete)return
    const lit=!!exposure?.naturalWidth
    const src=lit?exposure:bitmap
    if(!src.complete||!src.naturalWidth)return
    let light=lights.get(i)
    if(!light){
      light=document.createElement('span')
      light.className='assembly-light'
      light.setAttribute('aria-hidden','true')
      lights.set(i,light)
    }else if(resume&&!light.hidden&&light.parentElement===model){
      light.classList.toggle('on',true)
      return
    }
    const top=seams[band]/8192,bottom=seams[band+1]/8192
    light.style.backgroundImage='url("'+src.src+'")'
    light.style.backgroundSize='contain'
    light.style.backgroundPosition='center'
    light.style.clipPath='inset('+top*100+'% 0% '+(1-bottom)*100+'%)'
    light.classList.toggle('relit',lit)
    light.classList.toggle('optic',i===0)
    if(light.parentElement!==model)model.append(light)
    litPose=position
    light.hidden=false
    light.classList.toggle('on',true)
  }
  function preview(part,instant=false){
    if(part&&!separated())return
    if(instant&&litPose!==undefined){
      resetShading()
      for(const light of lights.values())light.hidden=true
      litPose=undefined
    }
    if(previewed===part)return
    if(litPlane){
      litPlane.classList.toggle('lit',false)
      litPlane=undefined
    }
    if(previewed){
      previewed.classList.toggle('previewing',false)
      lights.get(parts.indexOf(previewed))?.classList.toggle('on',false)
    }
    previewed=part
    if(!part){if(shades.length)tint(-1);return}
    part.classList.toggle('previewing',true)
    if(position!==end)requestContours()
    if(!model.classList.contains('depth'))requestLight()
    paintLight(true)
  }
  if(parts.length){
    model.onpointerleave=()=>{model.style.cursor='';preview()}
    const clear=()=>preview(undefined,true)
    for(const key of parts){
      key.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')preview(key)})
      key.addEventListener('pointerleave',()=>preview())
      key.addEventListener('focus',()=>{if(key.matches(':focus-visible'))preview(key)})
      key.addEventListener('blur',()=>preview())
      key.addEventListener('click',clear)
    }
    addEventListener('blur',clear)
  }
  // Ask for the next few WebP decodes before the scroll needs their pixels.
  // Do not hold a second collection of full-size bitmaps in memory.
  let canvas,ctx,lastPose=-1,handoff,painted,paintedImage,retryImage
  let ahead=new Set()
  function prepareAhead(pose){
    if(lastPose===pose)return
    const step=pose>lastPose ? .5 : -.5
    lastPose=pose
    const next=new Set()
    for(let k=1;k<=4;k++){
      const i=pose+k*step
      if(i<0||i>end)break
      const image=source(i)
      if(!ahead.has(image))image.decode?.().catch(()=>{})
      next.add(image)
    }
    ahead=next
  }
  // A complete WebP can draw nothing without throwing. Rasterise away from
  // the live surface and check a narrow strip crossing the lamp in every
  // pose (also checked by verify-assembly). Never read back the display.
  let draft,buffer
  // The 8 x 8 strip-light sheet is registered to the original half-steps.
  // Apply only to a valid pose, including the fallback after a fast jump.
  const joinLight=new Image()
  let litSheet=false
  if(continuous&&!reduce.matches){
    joinLight.fetchPriority='low'
    joinLight.src='./rig/join.webp?v=2'
    joinLight.decode().then(()=>{litSheet=true},()=>{})
  }
  function reflect(frame){
    const cell=Math.round(frame*2)
    if(!litSheet||cell<=0||cell>=64)return
    const u=Math.min(1,cell/10,(64-cell)/10)
    buffer.save()
    buffer.globalCompositeOperation='screen'
    buffer.globalAlpha=.68*u*u*(3-2*u)
    buffer.drawImage(joinLight,256*(cell%8),512*Math.floor(cell/8),256,512,0,0,draft.width,draft.height)
    buffer.restore()
  }
  function stagePose(img){
    buffer.clearRect(0,0,draft.width,draft.height)
    if(img===darkPoster)buffer.drawImage(img,(draft.width-draft.height)/2,0,draft.height,draft.height)
    else buffer.drawImage(img,(draft.width-img.naturalWidth)/2,0)
    const pixels=buffer.getImageData(320,595,1,170).data
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]>200&&Math.max(pixels[i],pixels[i+1],pixels[i+2])>12)return true
    }
    return false
  }
  function drawPose(n){
    handoff=null
    const pose=sample(n)
    // Keep the dark return dark even when a new midpoint is still loading.
    // The original integer frames also cover missing midpoint requests.
    let frame=pose
    if(closing(frame)&&!seated.has(frame)&&seated.has(value))frame=value
    // A fast jump may bypass the prefetch window entirely.
    let img=source(frame,'high')
    prepareAhead(pose)
    if(!img.complete||!img.naturalWidth){
      frame=value
      img=source(frame)
    }
    if(!img.complete||!img.naturalWidth)return !!ctx&&!canvas.hidden&&!ctx.isContextLost?.()
    if(!canvas){
      canvas=document.createElement('canvas')
      // Only the middle half of each square contains artwork.
      canvas.width=640
      canvas.height=1280
      canvas.hidden=true
      canvas.className='assembly-motion'
      canvas.setAttribute('aria-hidden','true')
      ctx=canvas.getContext('2d')
      draft=document.createElement('canvas')
      draft.width=canvas.width
      draft.height=canvas.height
      buffer=draft.getContext('2d',{willReadFrequently:true})
      if(!ctx||!buffer)return false
      draft.addEventListener('contextrestored',()=>{if(!bitmap.hidden)render(position)})
      canvas.addEventListener('contextlost',()=>{showStill();still()})
      canvas.addEventListener('contextrestored',()=>{if(!bitmap.hidden)render(position)})
      model.append(canvas)
    }
    if(!ctx||!buffer||ctx.isContextLost?.())return false
    if(img!==retryImage)retryImage=null
    if(!canvas.hidden&&paintedImage===img)return true
    let valid=false
    try{
      valid=stagePose(img)
    }catch(error){
      if(error.name!=='InvalidStateError')throw error
    }
    if(!valid){
      // Hold the visible pose (including the opening still) and retry
      // only while this is still the most recent request.
      if(img!==retryImage){
        retryImage=img
        img.decode?.().then(()=>{
          if(retryImage===img&&motionPose()&&sample(position)===pose&&!bitmap.hidden&&source(frame)===img)drawPose(position)
        },()=>{})
      }
      return true
    }
    reflect(frame)
    if(shades.length)resetShading(false)
    ctx.globalCompositeOperation='copy'
    ctx.globalAlpha=1
    ctx.drawImage(draft,0,0)
    retryImage=null
    paintedImage=img
    painted=frame
    if(canvas.hidden)canvas.hidden=false
    if(poster&&!poster.hidden)poster.hidden=true
    if(previewed)paintLight()
    if(bitmap.style.opacity!=='0')bitmap.style.opacity='0'
    return true
  }
  // Legacy tours without the overview still use the original crossfade.
  const blendable=relight&&!navigator.connection?.saveData&&CSS.supports('mix-blend-mode','plus-lighter')
  let between,shown=value,blendFrame=0
  function showStill(){
    if(shades.length)resetShading(false)
    handoff=null
    if(canvas)canvas.hidden=true
    bitmap.style.opacity=''
  }
  function still(){
    if(blendFrame)cancelAnimationFrame(blendFrame)
    blendFrame=0
    shown=value
    if(between)between.hidden=true
    const keep=canvas&&!canvas.hidden&&!ctx.isContextLost?.()
    if(!keep)showStill()
    // If a closing frame arrives late, keep the source strip intact.
    // The canvas takes over when the requested pose becomes drawable.
    if(fixedSource&&position!==end)return
    const next=position===end&&(fixedSource?bitmap:detailImage)||source(value)
    if(!next.complete||!next.naturalWidth){handoff=null;return}
    if(continuous&&bitmap.loading==='lazy')bitmap.loading='eager'
    if(bitmap.src!==next.src)bitmap.src=next.src
    else if(handoff)return
    if(!keep)return
    // The visible image can lag its preload. Keep the painted canvas until
    // this exact request decodes, unless scrolling has moved on by then.
    const reveal=()=>{
      if(handoff!==reveal)return
      showStill()
      if(previewed)paintLight()
    }
    handoff=reveal
    const whenLoaded=()=>{
      if(handoff!==reveal)return
      if(!bitmap.complete)bitmap.addEventListener('load',reveal,{once:true})
      else if(bitmap.naturalWidth)reveal()
    }
    if(bitmap.decode)bitmap.decode().then(reveal,whenLoaded)
    else whenLoaded()
  }
  function glide(){
    if(blendFrame)return
    let last=performance.now()
    function step(now){
      // Follow the latest input with one clock, independent of display Hz.
      shown=value+(shown-value)*Math.exp(-Math.max(0,now-last)/23)
      last=now
      if(Math.abs(shown-value)<.02||reduce.matches||bitmap.hidden)return still()
      const low=Math.floor(shown),f=shown-low
      const a=source(low),b=source(low+1)
      if(!a.complete||!a.naturalWidth||!b.complete||!b.naturalWidth)return still()
      if(!between){
        between=new Image()
        between.className='between'
        between.alt=''
        between.draggable=false
        model.append(between)
      }
      if(bitmap.src!==a.src)bitmap.src=a.src
      if(between.src!==b.src)between.src=b.src
      between.hidden=false
      between.style.opacity=f
      bitmap.style.opacity=1-f
      blendFrame=requestAnimationFrame(step)
    }
    blendFrame=requestAnimationFrame(step)
  }
  function render(n){
    if((previewed||litPose!==undefined)&&n!==position){
      preview(undefined,true)
      model.style.cursor=''
    }
    value=clamp(n)
    position=continuous&&!reduce.matches?Math.max(0,Math.min(end,n)):value
    sync()
    if(position===end)detail()
    if((!experiment?.flow&&!experiment?.deferFrames||position<end)&&(position===end||closing(value)||continuous&&(position>end-2||slider.dataset.returning)))prepareReturn()
    if(continuous){
      // The tour already draws once per animation frame. Sample it directly
      // rather than starting a second clock every time a pose is crossed.
      if(bitmap.hidden||!motionPose()||!drawPose(position))still()
      return
    }
    // Switch directly at the high-resolution detail and at the five
    // individually rendered seating poses, including on reversal.
    const regular=shown<end&&value<end&&value>0&&!closing(value)&&!closing(shown)
    if(blendable&&!reduce.matches&&!drag&&regular&&Math.abs(shown-value)<5)glide()
    else still()
    mark()
  }
  function setPlaying(state){
    playing=state
    if(!cycle)return
    cycle.setAttribute('aria-pressed',String(state))
    cycle.setAttribute('aria-label',state?'Pause assembly':'Play assembly')
  }
  function finish(){
    cancelAnimationFrame(moving)
    moving=0
    if(playing)setPlaying(false)
  }
  function control(){
    controlled=true
    finish()
  }
  function go(to,loop=false){
    if(bitmap.hidden)return
    preload()
    const from=value, start=performance.now()
    if(!loop&&(reduce.matches||from===to||navigator.connection?.saveData)){render(to);return}
    const duration=loop?1850:680
    // Starting at the inverse eased position avoids a jump after a mid-stroke pause.
    const offset=loop?Math.acos(1-2*(to===end?from:end-from)/end)/Math.PI:0
    function step(now){
      const progress=offset+Math.max(0,now-start)/duration
      const t=Math.min(1,progress)
      const eased=(1-Math.cos(Math.PI*t))*.5
      const frame=clamp(loop?(to===end?eased:1-eased)*end:from+(to-from)*eased)
      if(frame!==value)render(frame)
      if(t<1||(loop&&progress<1.22))moving=requestAnimationFrame(step)
      else if(loop&&playing){direction*=-1;go(to===end?0:end,true)}
      else moving=0
    }
    moving=requestAnimationFrame(step)
  }
  function mode(flat){
    preview(undefined,true)
    control()
    if(blendFrame)still()
    if(flat)showStill()
    bitmap.hidden=flat
    drawing.hidden=!flat
    if(scrub)scrub.hidden=flat
    if(button){
      button.setAttribute('aria-pressed',String(flat))
      button.textContent=flat?'Rendered view':'Line drawing'
    }
    note.textContent=flat?'Select a part to locate it in the drawing.':'Illustrative model · Drag sideways or select a part'
    model.style.cursor=flat?'default':'ew-resize'
    if(!flat)render(details.some(d=>d.open)?end:value)
    mark()
  }
  function fallback(){
    failed=true
    if(poster)poster.hidden=true
    mode(true)
    if(button)button.hidden=true
  }
  if(button)button.onclick=()=>mode(!bitmap.hidden)
  bitmap.onerror=()=>{
    // If the large strip fails on the visible image, stay interactive on
    // the standard frame. Only a failed base asset needs the SVG fallback.
    if(bitmap.src.includes('/detail-')){
      fixedSource=false
      detailImage=null
      bitmap.src=base+filename(end)
      if(continuous&&position===end)still()
      else bitmap.src=load(end).src
      return
    }
    fallback()
  }
  if(bitmap.complete&&!bitmap.naturalWidth&&bitmap.loading!=='lazy')fallback()
  for(const el of details)el.addEventListener('toggle',()=>{
    // A named details group emits both close and open on a part swap.
    if(el.open){
      control()
      for(const other of details)if(other!==el)other.open=false
      go(end)
    }else if(!details.some(d=>d.open))control()
    mark()
  })
  for(const el of ends)el.onclick=()=>{control();go(+el.dataset.frame)}
  slider.onpointerdown=control
  slider.oninput=()=>{control();render(+slider.value)}
  model.onpointerdown=event=>{
    if(bitmap.hidden||!event.isPrimary||event.button!==0)return
    const part=partAt(event)
    preview(undefined,true)
    control();preload()
    drag={start:event.clientX,y:event.clientY,initial:position,id:event.pointerId,
      active:!tour,threshold:event.pointerType==='touch'?9:4,part}
    model.setPointerCapture(event.pointerId)
  }
  model.onpointermove=event=>{
    if(!drag&&parts.length&&event.pointerType==='mouse'){
      const part=partAt(event)
      model.style.cursor=part?'pointer':''
      preview(part)
    }
    if(!drag||drag.id!==event.pointerId)return
    const dx=event.clientX-drag.start
    if(!drag.active){
      const dy=Math.abs(event.clientY-drag.y)
      if(dy>=drag.threshold&&dy>Math.abs(dx)){drag=null;return}
      if(Math.abs(dx)<drag.threshold||Math.abs(dx)<dy*1.25)return
      drag.active=true
      model.dispatchEvent(new Event('assemblydrag'))
    }
    render(drag.initial+end*dx/((tour?model.parentElement.clientWidth:model.offsetWidth)*.44))
  }
  model.onpointerup=(event={})=>{
    if(!drag||event.pointerId!==drag.id)return
    const tap=drag
    drag=null
    if(!tap.active&&tap.part&&Math.hypot(event.clientX-tap.start,event.clientY-tap.y)<tap.threshold){
      tap.part.click()
    }
  }
  model.onpointercancel=model.onlostpointercapture=()=>{drag=null}

  sync()
  if(cycle||bench){
    if(cycle)cycle.onclick=()=>{
      const wasPlaying=playing
      control()
      if(wasPlaying||bitmap.hidden||document.hidden||reviewing)return
      if(value===0)direction=1
      if(value===end)direction=-1
      setPlaying(true)
      go(direction>0?end:0,true)
    }
    const visible=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.target===scrub&&entry.isIntersecting){
          scrub.classList.add('arrived')
          visible.unobserve(scrub)
        }
        if(entry.target===model&&!entry.isIntersecting)finish()
      }
    })
    visible.observe(model)
    if(scrub)visible.observe(scrub)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();else schedule()})
    document.addEventListener('reviewchange',event=>{
      reviewing=event.detail.open
      if(reviewing)finish()
      else schedule()
    })
    addEventListener('pagehide',finish)
    reduce.addEventListener?.('change',()=>{finish();schedule()})
  }

  // Only a pinned desktop sequence follows native page movement.
  // Manual input takes ownership until the visitor leaves this page.
  function follow(){
    pending=0
    if(controlled||reviewing||document.hidden||reduce.matches||navigator.connection?.saveData)return
    const rect=root.getBoundingClientRect()
    if(rect.bottom<0||rect.top>innerHeight||getComputedStyle(bench).position!=='sticky')return
    const travel=rect.height-bench.getBoundingClientRect().height
    if(travel<=0)return
    const next=clamp(-rect.top/travel*end)
    if(next!==value)render(next)
  }
  function schedule(){
    if(bench&&!tour&&!controlled&&!pending)pending=requestAnimationFrame(follow)
  }
  if(bench&&!tour){
    addEventListener('scroll',schedule,{passive:true})
    addEventListener('resize',schedule)
    addEventListener('pageshow',schedule)
    schedule()
  }
  const near=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){if(!reduce.matches)preload();near.disconnect()}
  },{rootMargin:continuous?'180% 0px':relight?'100% 0px':'450px'})
  if(experiment?.deferFrames){
    near.disconnect()
    root.addEventListener('prepare-close',()=>{experiment.release=true;preload()},{once:true})
  }else if(experiment?.flow){
    near.disconnect()
    root.addEventListener('prepare-close',preload,{once:true})
    // A natural vertical pan must never enter the horizontal drag path.
    model.onpointerdown=model.onpointermove=model.onpointerup=null
  }else near.observe(root)
})()
