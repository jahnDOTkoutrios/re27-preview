// Full Frame III onwards. Native scrolling drives the two image sequences.
// A stop is a camera centre on the final frame, in lens-to-base order.
(() => {
  const root=document.querySelector('[data-tour]')
  if(!root)return
  const find=s=>root.querySelector(s)
  const all=s=>[...root.querySelectorAll(s)]
  const bench=find('.bench'), model=find('.render'), viewport=find('.viewport')
  const slider=find('[data-pose]'), photo=find('.object')
  const index=find('.tour-index'), cards=all('.tour-card'), stops=all('[data-focus]')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const save=!!navigator.connection?.saveData
  const centers=[.13003,.33173,.41364,.552,.73775,.8967]
  const zooms=[2.25,3.05,3.2,2.2,2.65,2.8]
  const spacing=.11
  const stopsAt=centers.map((_,i)=>.325+i*spacing)
  const relight=!!root.dataset?.return
  const optional=!!root.dataset?.overview
  const startOpen=!!root.dataset?.startOpen
  const testParams=new URLSearchParams(location.search)
  const study=startOpen&&testParams.get('assembly')
  const trial=window.re27Study
  const sequence=trial?.sequence
  // A short viewport, reduced motion or data saving may skip scene setup.
  // Do not let the legacy tour install its own momentum handlers then.
  const freeFallback=(testParams.get('snap')==='off'||document.documentElement.dataset.snap==='edges')&&!trial?.scene
  // Keep the earlier free tour and six-stop ending available by URL.
  const snapParts=startOpen&&study!=='open'&&!freeFallback
  const snapLit=snapParts&&study!=='snap'
  const skip=snapLit&&find('.skip-parts')
  const header=snapLit&&find('.model-head')
  const phone=matchMedia('(max-width:860px)')
  // Keep the original descriptions for aria-controls, live announcements
  // and the tallest grid row. On phones, paint into one stable set of
  // text nodes instead of swapping layers during a reverse swipe.
  const bottomCaption=snapLit&&document.body.classList.contains('bottom-caption')
  const copy=snapLit&&find('.tour-copy')
  const readout=copy&&cards[0].cloneNode(true)
  if(readout){
    readout.removeAttribute('id')
    readout.setAttribute('aria-hidden','true')
    readout.classList.add('part-readout')
    copy.classList.add('single-caption')
    // Keep the fixed caption outside the sticky pin and the zoom clip.
    // WebKit can discard the pin's tiles on a large upward scrollTo.
    root.append(readout)
  }
  const followsClaim=snapLit&&root.previousElementSibling?.classList.contains('campaign-claim')
  const partTravel=18+cards.length*(snapParts?60:42)
  const captionLead=18/partTravel
  // Manual inspection owns the next dismissal gesture. The guided VI
  // tour follows the scroll instead, even after tapping a letter.
  let inspecting=-1, pressed=-1
  const message=optional&&find('.light-message')
  const messageStart=141
  const rejoin=relight&&find('#reassemble')
  const duration=relight?1.38:1
  const end=Number(slider.max)
  const clamp=x=>Math.max(0,Math.min(x,1))
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
  const mix=(from,to,p)=>from+(to-from)*p
  const overview={z:1,y:0,part:-1}
  const claimOverview={...overview,lift:84}
  const cameras=centers.map((center,i)=>({z:zooms[i],y:(.5-center)*zooms[i],part:i}))
  const returnAt=.9, seatedAt=1.223
  const inspectUntil=returnAt+(seatedAt-returnAt)*.135
  const progress=t=>clamp((t-returnAt)/(seatedAt-returnAt))
  function camera(t){
    // Truck back with the closing parts, keeping the socket in view.
    // No second wide shot of the separated lamp between F and reassembly.
    if(relight&&t>=returnAt){
      const u=progress(t), last=cameras.at(-1)
      const f=smooth(u)
      const z=last.z/(1+(last.z-1)*f)
      return {z,y:(.5-centers.at(-1))*z*(1-f),part:t<inspectUntil?last.part:-1}
    }
    // Hold each component still until the next one is nearer. Keep the
    // current stop for an extra 8% on either side to absorb trackpad recoil.
    if(relight&&t>=stopsAt[0]){
      const position=(t-stopsAt[0])/spacing
      if(active>=0&&Math.abs(position-active)<.58)return cameras[active]
      // Apply the same detent threshold across long swipes, not only
      // at the current stop. A full viewport can't leap over two stops
      // from just before a boundary.
      const stop=active<0?Math.round(position):position>active?Math.floor(position+.42):Math.ceil(position-.42)
      return cameras[Math.max(0,Math.min(cameras.length-1,stop))]
    }
    let from=overview
    for(let i=0;i<=cameras.length;i++){
      const to=cameras[i]||overview
      const start=i?stopsAt[i-1]+(relight ? .011 : .025):.26
      const finish=i===cameras.length ? (relight?1.01:.985) : stopsAt[i]-(relight ? .003 : .008)
      if(relight&&i===cameras.length)return from
      if(t<finish){
        const f=smooth((t-start)/(finish-start))
        return {z:mix(from.z,to.z,f),y:mix(from.y,to.y,f),part:f<.44?from.part:to.part}
      }
      from=to
    }
    return overview
  }

  let guided=false, manual=null, internal=false, active=-1, scheduled=0
  let target=overview, pose=overview, moving=0, stepping=false
  const trialEnabled=testParams.get('original')!=='1'
  const recovery=trialEnabled&&testParams.get('v1')!=='1'
  const softEntry=recovery&&testParams.get('v2')!=='1'
  const stableMobile=()=>!!trial?.scene||softEntry&&bottomCaption&&phone.matches&&guided&&!save
  const scrollLens=()=>stableMobile()&&testParams.get('v3')!=='1'
  const directLens=()=>scrollLens()&&testParams.get('v4')!=='1'
  // In the close-up variant the top of the stage is the first stop.
  const lensEnd=()=>directLens()?0:scrollLens()?44/partTravel:captionLead
  const trace=null
  let lead=0, targetLead=0
  let width=0, height=0, focusLift=0, landingHeight=0, maxZoom=1, visible=false

  // IV trades the three faces for the six stops on desktop. V also fits
  // the same six 46px targets and five gaps across a 320px phone.
  // Move the live controls once so clicks, keyboard input and the drawings
  // all refer to the same selection, including when a phone rotates.
  const dock=relight&&document.querySelector('.dock')
  const keysFit=matchMedia(optional||document.body.classList.contains('frame-five')
    ? '(min-width:320px) and (min-height:568px)'
    : '(min-width:861px) and (min-height:568px)')
  const actions=dock?[...dock.children]:[]
  if(dock){
    index.inert=true
    dock.append(index)
    if(optional&&typeof MutationObserver!=='undefined'&&typeof ResizeObserver!=='undefined')partLabel()
  }
  // Share one glass label between the six keys. Keep the names laid out
  // at their natural widths so switching parts never reflows the dock.
  function partLabel(){
    const label=document.createElement('div')
    label.className='tour-label'
    label.setAttribute('aria-hidden','true')
    // Fade the type at the edges of its own window, leaving the glass intact.
    const track=document.createElement('div')
    track.className='tour-names'
    const names=stops.map(key=>key.querySelector('span+span'))
    track.append(...names)
    label.append(track)
    index.append(label)
    // The campaign uses the caption beside or below the canvas at all
    // widths. Its hidden key label needs no observers or layout reads.
    if(sequence&&bottomCaption)return
    const mobile=snapParts&&matchMedia('(max-width:860px), (pointer:coarse)')
    let shown=-1,hovered=-1,leave
    function fit(){
      if(shown<0||!index.offsetWidth)return
      const key=stops[shown],width=names[shown].offsetWidth
      const edge=(index.offsetWidth-document.documentElement.clientWidth)/2+8
      const x=key.offsetLeft+(key.offsetWidth-width)/2
      label.style.width=width+'px'
      label.style.transform='translateX('+Math.max(edge,Math.min(index.offsetWidth-edge-width,x))+'px)'
    }
    function show(next){
      if(next===shown)return
      names.forEach((name,i)=>{
        name.classList.toggle('departing',i===shown)
        name.classList.toggle('current',i===next)
      })
      if(next>=0)label.classList.toggle('glide',shown>=0)
      label.classList.toggle('visible',next>=0)
      shown=next
      fit()
    }
    function update(){
      clearTimeout(leave)
      if(mobile&&mobile.matches)return show(active)
      const preview=hovered>=0?hovered:stops.findIndex(key=>key.classList.contains('previewing'))
      // Keep the pill moving across the narrow gaps between letters.
      if(preview<0&&shown>=0&&!reduce.matches)leave=setTimeout(()=>show(-1),75)
      else show(preview)
    }
    if(mobile)mobile.addEventListener('change',update)
    const changes=new MutationObserver(update)
    stops.forEach((key,i)=>{
      // Zooming clears the model highlight even if the mouse stays on the key.
      key.addEventListener('pointerenter',e=>{
        if(e.pointerType==='mouse'){hovered=i;update()}
      })
      key.addEventListener('pointerleave',()=>{if(hovered===i){hovered=-1;update()}})
      changes.observe(key,{attributeFilter:mobile?['class','aria-current']:['class']})
    })
    const sizes=new ResizeObserver(fit)
    for(const el of [index,...names])sizes.observe(el)
    addEventListener('resize',fit)
  }
  function partsMode(show){
    if(!dock||index.inert===!show)return
    const focused=dock.contains(document.activeElement)
    if((actions.length===3||actions.length===2)&&keysFit.matches&&!reduce.matches){
      // Layout offsets ignore transforms already in flight when scrolling
      // backwards. The chapter label also changes width between sections.
      const centre=el=>el.offsetLeft+el.offsetWidth/2
      const left=(dock.offsetWidth-index.offsetWidth)/2
      const starts=actions.map(centre), ends=stops.map(el=>left+centre(el))
      // The two pills become the outer keys. The four middle letters
      // open from the old pill centres, leaving A and F in place.
      const paired=optional&&actions.length===2
      const group=stops.length/actions.length
      const folds=paired?[ends[0],ends.at(-1)]:
        starts.map((x,i)=>mix(x,(ends[group*i]+ends[group*(i+1)-1])/2,.56))
      const resting=show&&!stops.some(el=>el.getAnimations().length)
      actions.forEach((el,i)=>el.style.setProperty('--to',(folds[i]-starts[i])+'px'))
      stops.forEach((el,i)=>{
        const j=Math.floor(i/group)
        const origin=paired&&i>0&&i<ends.length-1?starts[j]:folds[j]
        el.style.setProperty('--from',(origin-ends[i])+'px')
      })
      // Set the origin before changing the destination. If the previous
      // collapse is still in flight, let the transitions reverse in place.
      if(resting){
        index.classList.toggle('origin',true)
        void index.offsetWidth
        index.classList.toggle('origin',false)
      }
    }
    dock.classList.toggle('show-parts',show)
    index.inert=!show
    for(const el of actions)el.inert=show
    if(focused)(show?stops[Math.max(0,active)]:dock.querySelector?.('.menu-key,.chapter-label')||actions[0]).focus({preventScroll:true})
  }

  let captionFade
  function updateCaption(next){
    captionFade?.cancel()
    captionFade=null
    const write=()=>{
      for(let i=0;i<readout.children.length;i++){
        readout.children[i].firstChild.data=next.children[i].textContent
      }
    }
    if(!bottomCaption||!phone.matches||reduce.matches||!next||active<0){
      if(next)write()
      return
    }
    const out=readout.animate([{opacity:1},{opacity:0}],{duration:95,easing:'ease-in'})
    captionFade=out
    out.onfinish=()=>{
      if(captionFade!==out)return
      write()
      captionFade=readout.animate([{opacity:0},{opacity:1}],{duration:165,easing:'ease-out'})
    }
  }
  function select(part){
    if(optional){
      if(pressed!==inspecting){
        stops[pressed]?.setAttribute('aria-pressed','false')
        stops[inspecting]?.setAttribute('aria-pressed','true')
        pressed=inspecting
        index.classList.toggle('zoomed',pressed>=0)
        root.classList.toggle('inspecting',pressed>=0)
      }
      if(part===active)return
      // CSS reverses the in-flight caption fades from their current values.
      stops[active]?.setAttribute('aria-current','false')
      stops[part]?.setAttribute('aria-current','step')
    }
    if(part===active)return
    const reverse=part<active
    const old=cards[active], next=cards[part]
    old?.setAttribute('aria-hidden','true')
    next?.setAttribute('aria-hidden','false')
    if(readout)updateCaption(next)
    if(!optional&&!reduce.matches){
      const direction=reverse?-1:1
      for(const card of cards)for(const a of card.getAnimations({subtree:true}))a.cancel()
      old?.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-16*direction)+'px'}],
        {duration:relight?145:180,easing:'ease-out'})
      if(next)[...next.children].forEach((el,i)=>el.animate([
        {opacity:0,translate:'0 '+(22*direction)+'px'}, {opacity:1,translate:'0 0'}
      ],{duration:relight?290:390,delay:relight?50+24*i:82+32*i,easing:'cubic-bezier(.2,.78,.17,1)',fill:'backwards'}))
    }
    // Returning to the overview should lift the selection in place,
    // without carrying a fading white key all the way from F back to A.
    if(dock){
      const glide=part>=0&&active>=0
      index.classList.toggle('glide',glide)
      if(snapLit)root.classList.toggle('has-caption',part>=0)
      if(optional)index.classList.toggle('advancing',glide&&!reverse&&inspecting<0)
      stops.forEach((el,i)=>el.classList.toggle('departing',glide&&i===active))
    }
    active=part
    if(trial?.scene)root.classList.toggle('at-lens',part===0)
    if(trial?.deferFrames&&part>=2&&!trial.release){
      trace?.('warm')
      root.dispatchEvent(new Event('prepare-close'))
    }
    trace?.("part",part)
    if(!optional)root.classList.toggle('inspecting',active>=0)
    if(active>=0||!dock)index.style.setProperty('--stop',Math.max(0,active))
    index.classList.toggle('selected',active>=0)
    if(!optional)stops.forEach((el,i)=>el.setAttribute('aria-pressed',String(active===i)))
  }
  // The seven islands are separated by fully transparent rows in Cycles
  // pose 032. Use the decoded strip for all of them, including the screws.
  // A band clips only its own pixels, avoiding seven full-height textures.
  // First solid row of the fluted lens in the 8192px source strip.
  const lensRim=412/8192
  const seams=[0,1740,2370,3088,3690,5360,6818,8192]
  const axes=[centers[0],.25,...centers.slice(1)]
  const planes=[]
  let rasterScale=1
  let exposure='',entering=false,revealed=axes.length,nextReveal=0
  function buildPlanes(){
    if(planes.length)return
    for(const [i,center] of axes.entries()){
      const top=seams[i]/8192, size=(seams[i+1]-seams[i])/8192
      const layer=document.createElement('span')
      layer.className='depth-band'
      layer.setAttribute('aria-hidden','true')
      if(optional&&i!==1)layer.style.setProperty('--hover-gain',i===2?1.09:i===0?1.32:1.42)
      layer.style.top=top*100+'%'
      layer.style.height=size*100+'%'
      layer.style.backgroundPosition='50% '+top/(1-size)*100+'%'
      layer.style.transformOrigin='50% '+(center-top)/size*100+'%'
      model.append(layer)
      // Keep the C/D/E group intact. The cut lines and transform origins
      // still refer to the unshifted source strip.
      const spacingOffset=(i>=3&&i<=5) ? .011 : 0
      planes.push({layer,center,top,size,spacingOffset})
    }
  }
  // The lens stays at the A camera on both sides of the pin. Stagger
  // only the pieces that are in frame, in screen pixels. No timer can
  // finish late or restart on reversal. Lower parts are below the fold.
  const offsets=[0,0,0]
  let lastRise
  function riseIntoA(top){
    const p=clamp(top/bench.offsetHeight)
    if(p===lastRise)return
    lastRise=p
    buildPlanes()
    for(let i=0;i<offsets.length;i++){
      const d=(24+22*i)*smooth((p-(2-i)*.115)/.48)
      offsets[i]=d
      planes[i].layer.style.translate=d?'0 '+(d/Math.min(maxZoom,cameras[0].z))+'px':''
    }
  }
  function revealOverview(top,lift){
    if(trial?.scene)return
    if(directLens()){
      if(entering){
        entering=false
        model.classList.remove('arriving')
        for(const {layer} of planes)layer.classList.remove('rise-pending')
      }
      return riseIntoA(top)
    }
    if(lastRise!==undefined){
      riseIntoA(0)
      lastRise=undefined
    }
    // Arm below the screen once. Never restart the entrance when backing
    // out of A, or carry a delayed movement into the first zoom.
    if(guided&&top>=innerHeight){
      if(!entering||revealed){
        buildPlanes()
        entering=true
        revealed=nextReveal=0
        for(const {layer} of planes)layer.classList.toggle('rise-pending',true)
        model.classList.toggle('arriving',true)
        depth(Math.min(maxZoom,pose.z))
      }
      return
    }
    if(!entering)return
    const skipIntro=!guided||top<=0||photo.hidden
    // Flower can reach the entrance before its lazy image has loaded.
    // Don't spend the stagger on display:none bands. The load handler
    // queues the next read once the separated image is ready to paint.
    if(!skipIntro&&!model.classList.contains('depth'))return
    // Time each lower piece from its actual distance below the lens.
    // A fixed fraction of the screen finishes too early on tall renders.
    const entry=(phone.matches?.72:.88)*innerHeight
    const progress=(entry-top+lift)/height
    const now=performance.now()
    while(revealed<planes.length&&(skipIntro||progress>=seams[revealed]/8192)){
      const {layer}=planes[revealed++]
      nextReveal=Math.max(nextReveal,now)
      layer.style.setProperty('--rise-delay',(skipIntro&&stableMobile()?0:nextReveal-now)+'ms')
      layer.classList.toggle('rise-pending',false)
      nextReveal+=80
    }
    if(skipIntro){
      entering=false
      // Let the pieces already in flight finish rising through the pin.
      model.classList.toggle('arriving',stableMobile())
      depth(Math.min(maxZoom,pose.z))
    }
  }
  function depth(z){
    if(trial?.flow)return

    const src=photo.currentSrc
    const detail=src&&/detail-(4096|8192)\.webp/.test(src)
    const steady=stableMobile()&&(detail||src&&/\/032\.webp/.test(src))
    const enabled=!save&&!reduce.matches&&+slider.value===end&&!photo.hidden&&
      (steady||detail&&(entering||z>1.005)||entering&&src&&/\/032\.webp/.test(src))
    trace?.('layers',+!!enabled)
    if(!enabled){
      if(exposure)model.classList.remove('depth')
      return
    }
    if(src!==exposure){
      exposure=src
      buildPlanes()
      // The first download is square. Its middle quarter has exactly the
      // same framing as the detail strip, so a texture upgrade keeps the
      // same seven elements, motion and hover state.
      for(const {layer,size} of planes){
        layer.style.backgroundImage='url("'+src+'")'
        layer.style.backgroundSize=(detail?'100% ':'400% ')+100/size+'%'
      }
    }
    if(optional&&window.re27BandScale)rasterScale=window.re27BandScale(planes,height,rasterScale)
    const focus=.5-pose.y/pose.z
    const strength=smooth((z-1)/1.12)*(pose.depthMix??1)
    for(const {layer,center,spacingOffset} of planes){
      const gap=spacingOffset*(pose.spacing||0)
      const distance=(center+gap-focus)*z
      const falloff=smooth(Math.abs(distance)/.5)
      const lift=strength*(.046-.15*falloff)
      // The VI camera scales the entire stage, including this local offset.
      const drift=distance*strength*falloff*height*.078/(optional?z:1)
      // Cancel the lens layer's own scale about its centre at A. Both
      // endpoints now have the same local rim, even between keyframes.
      const offset=pose.anchorLens&&layer===planes[0].layer
        ? mix(drift,(center-lensRim)*lift*height,pose.anchorLens) : drift
      layer.style.transform='translateY('+(offset+gap*height)+'px) scale('+(1+lift)/rasterScale+')'
      // Reduce the reflected highlights of distant components behind the
      // phone caption. Use the same camera angle in both directions.
      const shade=trial?.scene&&phone.matches&&distance>.25?.32*smooth((distance-.25)/.21):0
      layer.style.opacity=1-(.32*falloff+shade)*strength
    }
    model.classList.add('depth')
  }
  if(relight)photo.addEventListener('load',()=>{
    depth(Math.min(maxZoom,pose.z))
    if(entering)queue()
  })
  function paint(){
    if(sequence){
      const close=pose!==overview&&pose.z>1
      root.classList.toggle('magnified',close)
      root.classList.toggle('inspecting',close)
      return
    }
    // Size the graphic itself to preserve the SVG's one-pixel non-scaling lines.
    const z=Math.min(maxZoom,pose.z)
    if(optional){
      // Keep the lens and Campaign claim in the same scroll flow. Only
      // the first camera move takes back the room for the mobile caption.
      if(followsClaim)viewport.parentElement.style.translate=pose.lift?'0 -'+pose.lift+'px':''
      // The raster tour can zoom without laying out and resizing seven
      // textured layers on every frame. Keep their native proportions.
      // Move the camera and caption clearance together. A separate ease
      // on the clearance made the lens dip and rise during the approach.
      const clearance=pose.approach===undefined?smooth(z-1):
        pose.approach*smooth(Math.min(maxZoom,cameras[0].z)-1)
      const y=height*pose.y*z/pose.z-focusLift*clearance+(pose.frameShift||0)*landingHeight
      // The caption releases immediately, but the camera takes another
      // 440 ms to clear the top edge. Follow the actual pose on reversal too.
      const transformed=z>1||!!y
      const magnified=pose!==overview&&transformed
      root.classList.toggle('magnified',magnified)
      if(startOpen)root.classList.toggle('inspecting',magnified||inspecting>=0)
      model.style.transform=transformed?'translateY('+y+'px) scale('+z+')':''
      return depth(z)
    }
    model.style.height=z*height+'px'
    model.style.top='calc(50% + '+(height*pose.y*z/pose.z)+'px)'
    if(relight)return depth(z)
    const fade=clamp((z-1)*1.45)
    viewport.style.setProperty('--margin',fade*11+'%')
    viewport.style.setProperty('--fade',(.5+fade*30)+'%')
  }
  // Let the assembly move a little under the finger before changing stops.
  // Keep the centre still, and never hint at a part beyond either end.
  function preview(t,view){
    const i=view.part
    if(!relight||view!==cameras[i])return 0
    const offset=(t-stopsAt[i])/spacing
    const next=centers[i+Math.sign(offset)]
    if(next===undefined)return 0
    const distance=(centers[i]-next)*Math.min(view.z,maxZoom)
    return Math.max(-.032,Math.min(.032,distance*.075))*height*smooth((Math.abs(offset)-.12)/.46)
  }
  // A scroll within the same stop only translates the render. It should
  // neither repaint the depth layers nor restart a handoff in flight.
  function shift(value){
    if(lead===value)return
    lead=value
    model.style.transform=value?'translateY('+value+'px)':''
  }
  function clearHeadline(){
    root.classList.add('claim-cleared')
    delete root.dataset.exit
  }
  function move(to,animate=false,offset=0,clearText=0,advance=0){
    const snap=!animate&&relight&&active>=0&&active!==to.part&&to===cameras[to.part]
    // Start each guided step at rest. Give the camera a little longer to
    // settle between letters without slowing the pullback or free tour.
    stepping=snapParts&&to.part>=0&&active>=0
    const pullback=snapLit&&active===cards.length-1&&to===overview
    target=to
    targetLead=offset
    select(to.part)
    if(moving)cancelAnimationFrame(moving)
    moving=0
    let fading=clearText>0
    if((!animate&&!snap)||reduce.matches||!visible){
      if(fading)clearHeadline()
      pose=target
      shift(targetLead)
      paint()
      return
    }
    const origin=pose, from=lead, start=performance.now()
    const spread=optional&&inspecting>=0&&!photo.hidden?Number(slider.value):end
    function step(now){
      trace?.("frame",now)
      const stepDuration=trial?.scene?(trial.mode==='travel'?500:445):trialEnabled&&bottomCaption&&phone.matches?360:500
      // The normal 445 ms step includes 75 ms for the original exit.
      const spring=stepping&&trial?.spring
      const duration=spring?1050:stepping?stepDuration+(clearText?clearText-75:0):optional?440:snap?300:530
      const elapsed=Math.max(0,now-start)
      const t=clamp((elapsed-clearText)/(duration-clearText))
      if(fading&&elapsed>=clearText){
        clearHeadline()
        fading=false
      }
      // Begin by translating the entire stack within the gap. Carry its
      // velocity into the zoom and let the camera ease absorb the offset.
      const u=advance ? elapsed/clearText : 0
      const rise=advance*(u<1 ? u*u : 2*u-1)
      // Separate first so the camera follows a recognisable part.
      if(spread<end&&+slider.value<end)scrub(mix(spread,end,1-(1-clamp(t*1.65))**2))
      const f=spring?spring(t):optional?1-(1-t)**3*(1+(pullback||stepping?3:1.55)*t):snap?smooth(t):1-Math.pow(1-t,4)
      pose=f===1?target:{z:mix(origin.z,target.z,f),y:mix(origin.y,target.y,f),
        lift:mix(origin.lift||0,target.lift||0,f),
        spacing:mix(origin.spacing||0,target.spacing||0,f),
        anchorLens:mix(origin.anchorLens||0,target.anchorLens||0,f),
        frameShift:mix((origin.frameShift||0)-rise,target.frameShift||0,f)}
      shift(f===1?targetLead:mix(from,targetLead,f))
      paint()
      moving=f<1?requestAnimationFrame(step):0
      if(!moving){trace?.("settled",active);trial?.settled?.(active)}
      if(trial?.scene&&trial.mode!=='travel')trace?.('view',root.getBoundingClientRect().top,bench.offsetHeight,pose.z,!!moving,true)
    }
    moving=requestAnimationFrame(step)
  }
  let lastPower, lastSeated
  function scrub(n,returning=false,power=0){
    if(trial?.deferFrames&&returning&&!trial.release){
      trace?.('warm')
      root.dispatchEvent(new Event('prepare-close'))
    }
    if(relight){
      const seated=returning&&n===0
      if(lastSeated!==seated)model.classList.toggle('seated',lastSeated=seated)
      if(lastPower!==power)model.style.setProperty('--power',lastPower=power)
      if(!!slider.dataset.returning!==returning){
        if(returning)slider.dataset.returning='true'
        else delete slider.dataset.returning
      }else if(+slider.value===n)return
    }else if(+slider.value===n)return
    const switchLayer=stableMobile()&&(+slider.value===end)!==(n===end)
    internal=true
    slider.value=n
    slider.dispatchEvent(new Event('input'))
    internal=false
    // Hand off explicitly even if skip was tapped before the first zoom.
    if(!trial?.flow&&switchLayer)depth(Math.min(maxZoom,pose.z))
  }
  function measure(){
    const {top,bottom,height}=root.getBoundingClientRect()
    const stageHeight=bench.offsetHeight,travel=height-stageHeight
    if(!guided||travel<=0)return {top,bottom,t:0}
    // The reassembly link marks the end of inspection. Stretch only the
    // distance between stops, using the same centres for clicks and scroll.
    // WebKit rounds offsetTop independently of the section's fractional
    // position. Keep both edges in viewport coordinates for the final step.
    const turn=rejoin&&(snapLit?rejoin.getBoundingClientRect().top-top:rejoin.offsetTop)
    const unit=turn?(travel-turn)/(duration-returnAt):travel/duration
    if(optional){
      // At a fractional section offset, a click may land half a pixel short.
      const distance=Math.abs(-top-turn)<1?turn:Math.max(0,-top)
      // Guided zoom reserves the last 24svh for pulling back from F.
      const tourEnd=startOpen?turn-.24*stageHeight:turn
      return {top,bottom,unit,turn,tourEnd,opening:clamp(distance/tourEnd),
        // The extra Campaign hold must not stretch the assembly or the light rise.
        closingSvh:100*(distance-turn)/stageHeight,closing:clamp((distance-turn)/(travel-turn))}
    }
    const start=stopsAt[0]*unit
    const step=turn?(turn-start)/stopsAt.length:spacing*unit
    const first=turn?start+step/2:start
    const distance=clamp(-top/travel)*travel
    let t=distance/unit
    if(turn&&distance>=start){
      t=distance>=turn ? returnAt+(distance-turn)/unit :
        Math.min(stopsAt.at(-1),stopsAt[0]+Math.max(0,distance-first)/step*spacing)
    }
    return {top,bottom,t,unit,first,step}
  }
  let dismissal=null
  function zoomOut(){
    inspecting=-1
    if(!photo.hidden)scrub(end)
    move(overview,true)
  }
  // A gesture returns a manual close-up to the wide pose. Ordinary
  // scrolling through captions never installs these input handlers.
  function watchDismissal(){
    dismissal?.abort()
    const owner=dismissal=new AbortController()
    const opts={signal:owner.signal,passive:false}
    let tail,touchY,fromKey
    const finish=()=>{clearTimeout(tail);owner.abort();if(dismissal===owner)dismissal=null}
    function close(e){
      if(e.cancelable)e.preventDefault()
      if(inspecting>=0)zoomOut()
    }
    addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
      close(e)
      clearTimeout(tail)
      tail=setTimeout(finish,90)
    },opts)
    // A tap on another letter can drift a few pixels before touchend.
    addEventListener('touchstart',e=>{
      fromKey=!!e.target?.closest?.('[data-focus]')
      touchY=e.touches.length===1?e.touches[0].clientY:undefined
    },{signal:owner.signal,passive:true})
    addEventListener('touchmove',e=>{
      if(e.touches.length!==1)return
      if(touchY!==undefined&&Math.abs(e.touches[0].clientY-touchY)<(fromKey?16:10))return
      if(inspecting<0){if(e.cancelable)e.preventDefault();return}
      close(e)
      addEventListener('touchend',finish,{signal:owner.signal,once:true})
      addEventListener('touchcancel',finish,{signal:owner.signal,once:true})
    },opts)
    addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return
      if(['PageUp','PageDown','ArrowDown','ArrowUp','Escape'].includes(e.key)||
          (e.key===' '&&!e.target.closest('button'))){close(e);finish()}
    },opts)
    addEventListener('pagehide',finish,{signal:owner.signal})
    owner.signal.addEventListener('abort',()=>clearTimeout(tail))
  }
  const partSlot=opening=>{
    const slot=(opening-captionLead)/(1-captionLead)*cards.length
    // Leave a small buffer for a decaying coast after A. The next
    // deliberate swipe still lands on exactly the same B centre.
    if(directLens()&&slot<1)return 0
    return scrollLens()&&slot>=1&&slot<1.10?0:slot
  }
  // A is just inside the pin. Coming back from B should immediately
  // let the page move again on an outward swipe, even at fractional Y.
  const partCenter=i=>directLens()&&i===0?2/partTravel:mix(captionLead,1,(i+.5)/cards.length)
  function followLens(opening,wide){
    const done=opening>=lensEnd(),a=cameras[0]
    const f=smooth(opening/lensEnd())
    if(!moving&&pose.approach===f)return
    if(moving)cancelAnimationFrame(moving)
    moving=0
    stepping=false
    if(done&&active!==0)model.dispatchEvent(new Event('assemblyinspect'))
    select(done?0:-1)
    target=pose=done?a:{
      z:mix(1,a.z,f),y:a.y*f,lift:(wide.lift||0)*(1-f),part:-1,approach:f
    }
    paint()
    if(done)trace?.('settled',0)
  }
  function readOverview(here,{unit,top,opening,closing,closingSvh},wide){
    if(message)root.classList.toggle('show-message',guided&&!photo.hidden&&closingSvh>=messageStart)
    const still=!unit||photo.hidden
    const spread=startOpen?1:opening
    const handoff=still||spread>=.995&&closing<.01
    const approaching=scrollLens()&&!still&&(directLens()?top>0:opening<lensEnd())
    const show=here&&!approaching&&(still||spread>=.06&&closing<.002||inspecting>=0&&handoff)
    partsMode(keysFit.matches&&show)
    if(inspecting>=0){
      if(here&&handoff)return
      dismissal?.abort()
      inspecting=-1
      move(overview)
    }
    if(directLens()&&!still&&top>0){
      // Pre-position while offscreen. Crossing the pin changes only UI.
      if(target!==cameras[0]||moving){
        if(moving)cancelAnimationFrame(moving)
        moving=0
        stepping=false
        target=pose=cameras[0]
        paint()
      }
      if(active!==-1)select(-1)
      scrub(end)
      return
    }
    if(!visible||still){
      if(startOpen&&(moving||target!==overview))move(overview)
      if(visible&&!photo.hidden)scrub(end)
      select(-1)
      return
    }
    // The caption timeline advances even when the parts start separated.
    const slot=partSlot(opening)
    const part=slot<0||opening===1?-1:Math.floor(slot)
    if(directLens()&&part===0&&active===-1&&!keyJump){
      model.dispatchEvent(new Event('assemblyinspect'))
      move(cameras[0])
      trace?.('settled',0)
    }else if(!directLens()&&(approaching||scrollLens()&&part===0&&active===-1&&!keyJump)){
      // The scroll position is the only clock on entry and on exit via A.
      // A normal B to A step still uses the existing camera animation.
      followLens(opening,wide)
    }else if(startOpen){
      const view=cameras[part]||wide
      // Retarget the existing camera only at letter boundaries. Ticks
      // inside a caption update the rim without restarting the easing.
      // A fast flick can skip the pullback. Show the whole bulb by
      // the time the contact seats, even if the camera is still moving.
      if(closingSvh>=105&&(moving||target!==overview))move(overview)
      else if(view!==target){
        if(part>=0)model.dispatchEvent(new Event('assemblyinspect'))
        move(view,part>=0||active>=0||!!moving)
      }
    }else select(part)
    // Use the same fractional position as the caption, even in reverse.
    // Only the active key repaints. Manual zoom has no scroll progress.
    if(!snapParts&&active>=0&&!index.inert){
      stops[active].style.setProperty('--part-fill',Math.round((slot-active)*1000)/10)
    }
    if(closing>0){
      // Accelerate to contact, keeping a little motion as the camera settles.
      // The light and copy keep their original timing in both directions.
      const t=clamp(closingSvh/105)
      const joined=snapLit?t*(.15+.6*t+.25*t*t):t
      scrub(end*(1-joined),true,smooth((closingSvh-107)/30))
    }else{
      scrub(end*spread*(1.55-.55*spread))
    }
  }
  // The seventh stop plays the existing return sequence on a clock. Keep
  // the page at its real snap position. The exit follows this same
  // clock, so reversing or arriving from below needs no separate timer.
  function timedEnding(){
    const pullback=280,msPerSvh=7
    const finish=pullback+messageStart*msPerSvh
    let elapsed=0,last
    return stage=>{
      const ending=stage.opening===1
      const now=performance.now()
      if(last!==undefined)elapsed+=(now-last)*(ending?1:-2)
      // Arriving from below should already show the illuminated bulb.
      if(stage.closing===1)elapsed=finish
      if(!stage.unit||photo.hidden||(!ending&&elapsed<=pullback)){
        elapsed=0
        last=undefined
        return stage
      }
      elapsed=Math.min(elapsed,finish)
      last=ending&&elapsed===finish?undefined:now
      if(last!==undefined)queue()
      // On reversal, open the lamp before zooming back to the selected part.
      return {...stage,opening:1,closing:1,closingSvh:Math.max(0,elapsed-pullback)/msPerSvh}
    }
  }
  const playEnding=snapLit&&timedEnding()
  let assembling=false
  // A distant key can move the document by three screens in one paint,
  // leaving the sticky surface behind. Keep its scroll increments at most
  // one normal swipe apart. The camera and label go straight to the key.
  let keyJump
  function alignKey(stage){
    if(!keyJump)return false
    if(!stage.unit||photo.hidden||Math.abs(scrollY-keyJump.y)>1){
      keyJump=null
      return false
    }
    const delta=stage.top+stage.tourEnd*partCenter(keyJump.part)
    const step=stage.tourEnd*(1-captionLead)/cards.length
    const done=Math.abs(delta)<=step+1
    scrollTo({top:scrollY+(done?delta:Math.sign(delta)*step),behavior:'instant'})
    if(done||scrollY===keyJump.y)keyJump=null
    else{
      keyJump.y=scrollY
      queue()
    }
    return true
  }
  // Use the same centres as a tap. The document itself never snaps.
  function componentStops(){
    index.classList.toggle('snap-keys',true)
    root.style.setProperty('--part-travel',partTravel+'svh')
    if(snapLit)root.style.setProperty('--assembly-travel','calc(var(--rejoin) + 46svh)')
    let burst,swipe,arrival,finger,tail,held,paintedY=scrollY
    // Keep an independent indication of mobile input. A native scroll
    // stream can re-enter the tour without another DOM touch sequence.
    let touchStream=false,lastMotion=-Infinity
    function reset(keepTouch){
      if(keepTouch!==true)touchStream=false
      tail?.abort()
      held=arrival=finger=null
      swipe=null
      burst=null
    }
    const available=()=>!trial?.crossing&&guided&&!photo.hidden&&inspecting<0&&
      !document.body.classList.contains('section-trip')&&!document.querySelector('dialog[open]')
    // A second gesture can arrive before the first paint, or while the
    // camera is still easing. Do not queue it for the next letter.
    function lockedPart(){
      if(!snapLit||!available())return
      if(keyJump)return keyJump.part
      if(held?.pending&&held.part!==active)return held.part
      if(moving&&active>=0&&(stepping||held?.part===active))return active
    }
    // WebKit can still deliver scroll offsets after a wheel or touch snap.
    // Retain the destination only for that gesture and its continuous tail.
    function hold(part,{down=false,wheel=false}={}){
      if(!snapLit)return
      finger=arrival=null
      if(part!==held?.part||part!==active)trace?.("hold",part,wheel?"wheel":down?"touch":"coast")
      const pending=part<cards.length&&part!==active
      const entry=part===0&&held?.entry
      held={part,down,wheel,pending,from:scrollY,at:performance.now(),entry}
    }
    function lift(e){
      // A cancellation alone is not a swipe. Wait for native movement
      // before considering the adjacent stop, and ignore multitouch.
      if(trialEnabled&&e?.type==='touchcancel'&&finger&&!e.touches.length&&mobileStudy()){
        arrival={...finger,time:performance.now(),cancelled:true}
      }
      swipe=finger=null
      if(held?.down){held.down=false;held.at=performance.now()}
    }
    const offset=(i,tourEnd,turn)=>i===cards.length?turn:tourEnd*partCenter(i)
    function position(y=scrollY){
      if(!available())return
      const {unit,top,bottom,tourEnd,turn}=measure()
      if(!unit)return
      const origin=scrollY+top
      const at=i=>origin+offset(i,tourEnd,turn)
      if(keyJump)return {part:keyJump.part,at}
      // The compositor may have already moved away from the last stop.
      if(held?.wheel&&performance.now()-held.at<=200)return {part:held.part,at}
      const distance=y-origin
      const finish=scrollY+bottom-bench.offsetHeight
      if(distance<tourEnd*lensEnd()||(snapLit?y>=finish:distance>turn))return
      const part=distance>=tourEnd?cards.length:Math.floor(partSlot(distance/tourEnd))
      return {part,at}
    }
    // The first flick can start in a film, before the lamp receives any
    // input. Observe it passively until it crosses into the tour.
    function watchEntry(){
      const passive={passive:true}
      if(recovery){
        addEventListener('pointerdown',e=>{
          lastMotion=performance.now()
          touchStream=e.pointerType==='touch'&&e.isPrimary&&mobileStudy()
        },{capture:true,passive:true})
        document.addEventListener('touchstart',e=>{
          lastMotion=performance.now()
          touchStream=e.touches.length===1&&mobileStudy()
        },{capture:true,passive:true})
      }
      document.addEventListener('wheel',e=>{
        touchStream=false
        // A handled wheel bubbles here too. Keep its destination intact.
        if(e.defaultPrevented){arrival=null;return}
        if(e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||
          Math.abs(e.deltaX)>Math.abs(e.deltaY)||!available()){held=arrival=null;return}
        if(!held?.wheel)held=null
        // Safari can deliver a second tick to the film before the first
        // scroll has painted. Catch the crossing before that tick bubbles.
        if(arrival?.wheel&&arrival.from!==scrollY&&land(measure()))return
        // Non-cancelable momentum ticks bypass the local wheel handler.
        // Process them once, relative to the stop before native movement.
        if(!e.cancelable&&root.classList.contains('assembly-pinned')&&wheel(e,true))return
        const dir=Math.sign(e.deltaY),now=performance.now()
        if(!arrival?.wheel||arrival.dir!==dir||now-arrival.time>=90){
          // A passive wheel can arrive after the compositor already moved
          // the page. Start at the last painted position in that case.
          arrival={from:e.cancelable?scrollY:paintedY,dir,wheel:true,peak:0}
        }
        arrival.time=now
        arrival.stamp=e.timeStamp??now
        arrival.peak=Math.max(arrival.peak,Math.abs(e.deltaY))
      },passive)
      document.addEventListener('touchstart',e=>{
        const locked=lockedPart()
        if(e.touches.length===1&&locked!==undefined&&!e.defaultPrevented){
          hold(locked,{down:true})
          return
        }
        held=arrival=null
        finger=null
        if(e.touches.length!==1||e.defaultPrevented||!available())return
        // The area around the fixed dock can lie outside the 100svh bench
        // when Safari retracts its toolbar. Use the same stop there too.
        const part=swipe?.part??(visible?position()?.part:undefined)
        finger={from:scrollY,point:e.touches[0],part,assembling}
      },passive)
      document.addEventListener('touchcancel',lift,passive)
      document.addEventListener('touchend',e=>{
        const start=finger,end=e.changedTouches?.[0]
        lift()
        if(!start||!end||e.defaultPrevented||e.touches.length||start.point.identifier!==end.identifier)return
        const dy=start.point.clientY-end.clientY
        if(Math.abs(dy)<Math.max(16,Math.abs(start.point.clientX-end.clientX)))return
        arrival={...start,dir:Math.sign(dy),distance:Math.abs(dy),time:performance.now()}
        queue()
      },passive)
    }
    if(snapLit)watchEntry()
    // A trackpad burst may keep targeting the film where it started even
    // after the lamp pins. Follow only that burst outside the lamp.
    function followWheel(){
      tail?.abort()
      const owner=tail=new AbortController()
      let timer
      function expire(){
        clearTimeout(timer)
        timer=setTimeout(()=>owner.abort(),100)
      }
      addEventListener('wheel',e=>{
        if(!e.defaultPrevented)wheel(e)
        expire()
      },{passive:false,signal:owner.signal})
      expire()
    }
    // Ignore forward movement during reassembly. A reverse
    // gesture can still return to F, even during the pullback.
    function destination(part,dir,building){
      return building&&part===cards.length&&dir>0?part:part+dir
    }
    // Native offsets can still arrive throughout the camera move.
    const mobileStudy=()=>bottomCaption&&phone.matches
    const holding=now=>held&&(held.down||now-held.at<=200||
      (moving&&held.part===active&&active>=0))
    // Already at A? Let native momentum decay inside its interval. Only
    // intervene if it would leave the interval without a new gesture.
    function lensLimit(first,centre){
      if(directLens())return centre+bench.offsetHeight*.04
      if(!scrollLens())return centre+(centre-first)*.94
      return centre+bench.offsetHeight*.36-2
    }
    function enterLens(stage,down=false){
      const {top,tourEnd}=stage
      const origin=scrollY+top,first=origin+tourEnd*lensEnd()
      const centre=origin+offset(0,tourEnd)
      trace?.('entry',Math.round(scrollY),Math.round(first),Math.round(centre))
      hold(0,{down})
      held.entry=true
      if(directLens()&&scrollY<origin+tourEnd){
        if(scrollY>lensLimit(first,centre)){
          stage.opening=partCenter(0)
          queue()
        }
        return false
      }
      if(scrollY<=lensLimit(first,centre))return false
      return containLens(first,centre)
    }
    function containLens(first,centre){
      // Stop one overshoot at the edge, then reuse the deferred native
      // correction if the compositor keeps reporting offsets.
      held.entry=false
      held.native=true
      const high=directLens()?centre:scrollLens()?lensLimit(first,centre)-1:centre+(centre-first)*.9
      const y=Math.round(Math.min(high,Math.max(first+2,scrollY)))
      held.edge=lensEnd()+(y-first)/(centre-first)*(partCenter(0)-lensEnd())
      trace?.('correction',Math.round(scrollY),y)
      scrollTo({top:y,behavior:'instant'})
      paintedY=scrollY
      return true
    }
    function land(stage){
      const previousY=paintedY
      // Only guard a continuing stream. Programmatic jumps after rest,
      // history restoration and section links must not count as swipes.
      const now=performance.now()
      const continuing=now-lastMotion<160
      if(previousY!==scrollY)lastMotion=now
      paintedY=scrollY
      const {top,bottom,tourEnd,turn,unit}=stage
      const origin=scrollY+top
      if(held&&(!unit||!holding(now)||!available())){
        held=null
        if(!touchStream)return false
      }
      if(held){
        held.pending=false
        if(held.entry&&stableMobile()){
          const first=origin+tourEnd*lensEnd(),centre=origin+offset(0,tourEnd)
          if(previousY!==scrollY)held.at=now
          if(directLens()&&scrollY<first){held=null;return false}
          if(scrollY>=first&&scrollY<=lensLimit(first,centre))return false
          // Keep A fixed while native inertia decays. Rebase within the
          // pinned region after motion stops, never chasing each sample.
          if(directLens()&&scrollY<origin+tourEnd&&now-held.at<85){
            stage.opening=partCenter(0)
            queue()
            return false
          }
          return containLens(first,centre)
        }
        const target=held.edge!==undefined?origin+held.edge*tourEnd:
          held.part===undefined?held.from:origin+offset(held.part,tourEnd,turn)
        if(Math.abs(target-scrollY)<1)return false
        if(held.native&&held.part<cards.length){
          // A native pan may outlive the first scrollTo. Keep the camera
          // at its stop and reconcile just once when movement goes quiet.
          if(previousY!==scrollY)held.at=now
          if(now-held.at<85&&-top>=tourEnd*lensEnd()&&-top<tourEnd){
            stage.opening=partCenter(held.part)
            queue()
            return false
          }
        }
        held.at=now
        trace?.("correction",Math.round(scrollY),Math.round(target))
        scrollTo({top:target,behavior:'instant'})
        paintedY=scrollY
        return true
      }
      // A long native swipe can cross a stop before touchend. Catch it
      // before the camera shows a later part, even with a finger still down.
      // A delayed compositor sample may point down the page even though
      // the finger is already pulling the lens back out of the tour.
      if(finger?.outward)return false
      const drift=finger?scrollY-finger.from:0
      const intent=arrival||(Math.abs(drift)>=28&&{...finger,dir:Math.sign(drift),time:now})
      if(!intent){
        if(!touchStream||!continuing||finger||keyJump||!unit||!mobileStudy()||!available()||
          previousY===scrollY||(typeof visualViewport!=='undefined'&&visualViewport.scale!==1))return false
        const first=origin+tourEnd*lensEnd()
        const finish=scrollY+bottom-bench.offsetHeight
        const dir=Math.sign(scrollY-previousY)
        let next
        // Only intercept inward crossings. Retain normal outward inertia
        // above the lens and below the fully assembled lamp.
        if(previousY<first&&scrollY>=first){
          if(stableMobile())return enterLens(stage)
          next=0
        }
        else if(scrollLens()&&previousY>=origin+tourEnd&&scrollY<origin+tourEnd)next=cards.length-1
        else if(previousY>=finish&&scrollY<=origin+turn)next=cards.length
        else if(active>=0){
          const displacement=scrollY-(origin+offset(active,tourEnd,turn))
          if(Math.abs(displacement)<28||Math.sign(displacement)!==dir)return false
          next=lockedPart()??(active+dir)
        }else if(previousY>=origin+turn-1&&previousY<finish){
          if(dir>0&&assembling)next=cards.length
          else if(dir<0&&scrollY<origin+tourEnd)next=cards.length-1
        }
        if(next===undefined||next<0||next>cards.length)return false
        const target=origin+offset(next,tourEnd,turn)
        trace?.('native',Math.round(previousY),Math.round(scrollY),next)
        hold(next)
        held.native=true
        if(Math.abs(target-scrollY)<1)return false
        scrollTo({top:target,behavior:'instant'})
        paintedY=scrollY
        return true
      }
      const {from,time,wheel,peak,stamp,part,distance}=intent
      const dir=intent.cancelled?Math.sign(scrollY-from):intent.dir
      if(!unit||now-time>(wheel?100:trialEnabled&&mobileStudy()?300:180)||!available()){arrival=null;return false}
      if(intent.cancelled&&Math.abs(scrollY-from)<28)return false
      const first=origin+tourEnd*lensEnd()
      const finish=scrollY+bottom-bench.offsetHeight
      // If WebKit already owns an in-tour pan, limit its coast to the
      // adjacent stop. A swipe out of A or away from the lit bulb is free.
      const next=part===undefined?(dir>0?0:cards.length):destination(part,dir,intent.assembling)
      if(next<0||next>cards.length||(part===undefined&&(dir>0?from>=first:from<finish))){
        arrival=null
        return false
      }
      const target=origin+offset(next,tourEnd,turn)
      const reached=part===undefined
        ? dir>0?scrollY>=first:scrollY<=target
        : distance>=28||(scrollY-from)*dir>=28
      if(!reached){
        // A continuous native coast may run longer than its last touch.
        if(arrival&&!wheel&&scrollY!==arrival.last){arrival.last=scrollY;arrival.time=now}
        return false
      }
      arrival=null
      if(wheel){
        burst={dir,step:dir,at:stamp,steppedAt:stamp,peak,low:Infinity,fading:0,amount:0}
        followWheel()
      }
      if((!wheel||scrollLens())&&part===undefined&&next===0&&stableMobile())return enterLens(stage,!!finger)
      hold(next,{down:!!finger,wheel})
      scrollTo({top:target,behavior:'instant'})
      paintedY=scrollY
      return true
    }
    // One flick can coast into the next push without a pause. Track the
    // decline from the peak, then look for acceleration out of that trough.
    // Equal ticks and a long fading tail stay part of the original gesture.
    function wheel(e,native=false){
      if((!native&&!e.cancelable)||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||
          !e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
      const now=e.timeStamp??performance.now(),dir=Math.sign(e.deltaY)
      const delta=Math.abs(e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
      const locked=lockedPart()
      if(locked!==undefined){
        if(!native)e.preventDefault()
        trace?.("blocked",locked,"wheel")
        // Treat a continued tail as spent, including after the last frame.
        burst={dir,step:dir,at:now,steppedAt:now,peak:delta,low:Infinity,fading:0,amount:0}
        hold(locked,{wheel:true})
        return true
      }
      if(!held?.wheel)held=null
      if(arrival?.wheel&&arrival.from!==scrollY)land(measure())
      const here=position(native?paintedY:scrollY)
      if(!here)return
      const renewed=burst?.step===dir&&now-burst.steppedAt>=64&&
        burst.fading>=2&&delta>=burst.low*2+2
      if(!burst||now-burst.at>=90||renewed){
        burst={step:0,dir,amount:0,peak:0,low:Infinity}
      }
      const next=destination(here.part,dir,assembling)
      if(burst.step!==dir&&(next<0||next>cards.length))return reset()
      if(!native)e.preventDefault()
      burst.at=now
      if(dir!==burst.dir){burst.dir=dir;burst.amount=0}
      if(dir===burst.step){
        if(delta>=burst.peak){
          burst.peak=delta
          burst.low=Infinity
          burst.fading=0
        }else if(delta<=burst.peak*.4){
          burst.low=Math.min(burst.low,delta)
          burst.fading++
        }
        hold(here.part,{wheel:true})
        return true
      }
      burst.amount+=delta
      // A push starting during the last frames belongs to the ending,
      // even if it reaches the step threshold only once the lamp is lit.
      if(next!==here.part&&burst.amount<36){
        if(native)hold(here.part,{wheel:true})
        return true
      }
      burst.step=dir
      burst.steppedAt=now
      burst.peak=delta
      burst.low=Infinity
      burst.fading=0
      hold(next,{wheel:true})
      if(next!==here.part)scrollTo({top:here.at(next),behavior:'instant'})
      return true
    }
    // A touch belongs to the tour only if it began on the pinned lamp or
    // its keys. Native pans are handled by land() above.
    function start(e){
      if(e.touches.length!==1||e.defaultPrevented)return reset()
      const key=snapLit&&e.currentTarget===index&&!index.inert&&e.target?.closest?.('[data-focus]')
      const locked=lockedPart()
      if(locked!==undefined){
        trace?.("blocked",locked,"touch")
        swipe={id:e.touches[0].identifier,blocked:true}
        if(key){
          if(e.cancelable)e.preventDefault()
          e.stopPropagation()
          hold(locked,{down:true})
        }
        return
      }
      const coasting=(key||mobileStudy())&&holding(performance.now())
      // Restore the previous destination before sampling the next swipe.
      // Otherwise a late native offset can count as a second step.
      const caughtA=coasting&&held.entry&&directLens()&&!keyJump
      if(caughtA){
        // The browser may still be coasting several stops beyond the
        // visible lens. Align it before assigning the new contact.
        const stage=measure(),first=scrollY+stage.top
        const centre=first+offset(0,stage.tourEnd)
        if(scrollY>lensLimit(first,centre))containLens(first,centre)
      }else if(coasting&&!keyJump&&(held.native||paintedY!==scrollY)){
        // A real new contact ends the deferred native correction. Read
        // the visible stop, even if the compositor has moved a page ahead.
        held.native=false
        land(measure())
      }
      reset(true)
      const here=position()
      if(!here)return
      const {clientX:x,clientY:y,identifier:id}=e.touches[0]
      swipe={...here,x,y,id,assembling,stepped:false}
      if(caughtA)swipe.part=0
      // Keep a late scroll offset from becoming a new swipe under a pressed
      // key. Still let drag() step and tap() select only on a short release.
      // At rest on A, leave the native pan back to the introduction open.
      if(key&&(coasting||here.part>0)){
        if(e.cancelable)e.preventDefault()
        e.stopPropagation()
        swipe.onKey=true
        hold(keyJump?.part,{down:true})
      }
    }
    function drag(e){
      if(!swipe)return
      const point=e.touches[0]
      if(e.touches.length!==1||point.identifier!==swipe.id||e.defaultPrevented)return reset()
      // A captured key press bypasses the document's native pan tracker.
      if(directLens()&&finger&&swipe.part===0&&point.clientY>swipe.y+6)finger.outward=true
      if(!e.cancelable&&!swipe.onKey){swipe=null;return}
      if(swipe.blocked||swipe.stepped)return e.cancelable&&e.preventDefault()
      const dy=swipe.y-point.clientY
      const dx=Math.abs(point.clientX-swipe.x)
      // Initial contact can report zero motion or a few sideways pixels.
      if(Math.max(dx,Math.abs(dy))<6)return
      if(dx>=Math.abs(dy))return reset()
      const next=destination(swipe.part,Math.sign(dy),swipe.assembling)
      // Let Safari pan out of the first and last stops with full inertia.
      if(next<0||next>(snapLit?cards.length:cards.length-1))return reset(true)
      if(e.cancelable)e.preventDefault()
      if(Math.abs(dy)<28)return
      hold(next,{down:true})
      swipe.stepped=true
      if(next!==swipe.part)scrollTo({top:swipe.at(next),behavior:'instant'})
    }
    for(const el of [root,snapLit&&dock?dock:index]){
      el.addEventListener('wheel',wheel,{passive:false})
    }
    for(const el of [root,index]){
      el.addEventListener('touchstart',start,{passive:el!==index||!snapLit})
      el.addEventListener('touchmove',drag,{passive:false})
      el.addEventListener('touchend',()=>{swipe=null},{passive:true})
      el.addEventListener('touchcancel',lift,{passive:true})
    }
    addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')reset()},{passive:true})
    for(const type of ['keydown','pagehide','hashchange','popstate'])
      addEventListener(type,reset,{passive:true})
    return {reset,land,hold,stepped:()=>swipe?.stepped}
  }
  if(trial?.scene){
    buildPlanes()
    const parked=trial.mode!=='travel'
    const intro=root.previousElementSibling
    const wide=trial.mode==='wide'||trial.flower
    // Compose the same two-line headline above the lens in both sequences.
    if(intro?.classList.contains('campaign-claim')){
      intro.querySelector('h2').removeAttribute('data-enter')
      if(trial.nativeParts&&!wide)root.prepend(intro)
      else bench.prepend(intro)
    }
    for(const [i,{layer}] of planes.entries())layer.style.setProperty('--order',i)
    const opening={z:.98,y:-.045,part:-1,spacing:1}
    const fullStack={...opening}
    if(trial.nativeParts){
      // Use the adjusted visual centres when aiming the camera. Only F
      // changes its resting height. Interpolate back to the original
      // spacing before handing off to the assembled image.
      for(const [i,view] of cameras.entries()){
        view.spacing=1
        view.y-=planes[i?i+1:0].spacingOffset*view.z
      }
      cameras[5].frameShift=.052
    }
    let exitTravel=0
    // Keep the lens clear of both lines when the first shot is composed.
    function compose(){
      width=viewport.clientWidth
      height=Math.min(viewport.clientHeight,width*1.84)
      maxZoom=Math.max(1,width/(height*.19))
      landingHeight=bench.offsetHeight
      overview.frameShift=window.re27Reassembly.offset(landingHeight,phone.matches)
      focusLift=phone.matches?height*.105+landingHeight*.08:0
      model.style.height=height+'px'
      const a=cameras[0]
      const easeIn=phone.matches?.047:.05
      const z=Math.min(a.z,maxZoom)
      a.y=(.5-centers[0])*a.z+landingHeight*easeIn*a.z/(height*z)
      if(!wide||!height||!landingHeight)return

      // Work in CSS pixels relative to the camera centre. Split the old
      // displacement between poses and reserve space for the heading.
      const mid=viewport.getBoundingClientRect().top-bench.getBoundingClientRect().top+viewport.clientHeight/2
      const startY=height*(opening.y+(lensRim-.5)*opening.z)
      const endY=height*(lensRim-centers[0])*z+landingHeight*easeIn-focusLift*smooth(z-1)
      const titleBottom=intro.offsetTop+intro.offsetHeight
      const rim=Math.max(titleBottom+Math.min(40,landingHeight*.05),mid+(startY+endY)/2)
      // Reserve space for the second line even if it is still entering.
      exitTravel=Math.min(32,(rim-titleBottom)*.58)/landingHeight
      const anchor=rim-mid
      // Keep the bottom of the base (row 7703) above the dock in the
      // wide shot. This mainly affects short, wide viewports.
      const room=landingHeight-rim-Math.min(72,landingHeight*.1)
      fullStack.z=Math.min(opening.z,Math.max(.5,room/(height*(7703/8192-lensRim))))
      fullStack.y=anchor/height+(.5-lensRim)*fullStack.z
      a.frameShift=(anchor-endY)/landingHeight
      a.anchorLens=1
    }
    const init=()=>{
      guided=visible=true
      index.classList.add('snap-keys')
      root.classList.add('guided','stable-entry')
      root.prepend(header)
      dock?.classList.toggle('keys-fit',keysFit.matches)
      compose()
      pose=target=wide?fullStack:cameras[0]
      paint()
      scrub(end)
    }
    if(parked)root.classList.add('parked')
    init()
    function between(from,to,t){
      // Slow slightly near each part, keeping some velocity at its centre.
      const f=mix(t,smooth(t),.7)
      const a=Math.min(maxZoom,from.z), b=Math.min(maxZoom,to.z)
      return {
        z:mix(a,b,f),y:mix(from.y*a/from.z,to.y*b/to.z,f),
        frameShift:mix(from.frameShift||0,to.frameShift||0,f),
        spacing:1,anchorLens:mix(from.anchorLens||0,to.anchorLens||0,f),
        approach:from===fullStack?f:undefined
      }
    }
    const lines=intro?.querySelectorAll('h2 span')
    function partsPose(position){
      const i=Math.min(cameras.length-2,Math.floor(position))
      return between(cameras[i],cameras[i+1],position-i)
    }
    let linesHidden=false
    function fadeLines(position){
      // Once the opening lines are gone, avoid rewriting their styles
      // until the user scrolls back towards the lens.
      const hidden=position>=.072+.024*(lines?.length||0)
      if(sequence&&hidden&&linesHidden)return
      linesHidden=hidden
      const property=trial.edgeScroll?'--line-opacity':'opacity'
      lines?.forEach((line,i)=>line.style.setProperty(property,1-smooth((position-i*.024)/.072)))
    }
    function follow(position){
      if(moving){cancelAnimationFrame(moving);moving=0}
      pose=partsPose(position)
      sequence?.part(position)
      select(Math.round(position))
      fadeLines(position)
      paint()
    }
    if(trial.freeScroll){
      // Everything, including the lens zoom and the return from F, is a
      // sample of the document position. No rail, wheel or touch handlers.
      const entry=.62, step=.76, closing=1.36
      const last=cameras.length-1
      const at=i=>entry+i*step
      const length=at(last)+closing
      const pin=find('.assembly-pin')
      let previous
      root.classList.add('claim-ready')
      model.onpointerdown=model.onpointermove=model.onpointerup=null

      function render(){
        const top=root.getBoundingClientRect().top
        const distance=Math.max(0,Math.min(length,-top/landingHeight))
        if(previous===distance)return
        previous=distance
        const position=(distance-entry)/step
        const phase=clamp((distance-at(last))/closing)
        const part=position<-.36||phase>.08?-1:Math.min(last,Math.max(0,Math.round(position)))
        const joined=phase>0&&window.re27Reassembly.sample(phase,cameras[last],maxZoom,overview)
        // Fade both lines inside the clearance above the lens. No timed
        // exits can be overtaken by a fast flick or a sudden reversal.
        fadeLines(position)
        if(distance<entry){
          pose=between(fullStack,cameras[0],distance/entry)
        }else if(!joined){
          pose=partsPose(position)
        }else{
          pose=joined.pose
        }
        select(part)
        partsMode(part>=0&&keysFit.matches)
        if(skip.disabled!==(part<0))skip.disabled=part<0
        // Reveal the closing line with the light, before it scrolls offscreen.
        // Keep show-message at full power so the dark frame stays underneath.
        message.style.opacity=joined ? joined.power : 0
        root.classList.toggle('show-message',phase>=.999)
        paint()
        if(joined)scrub(end*joined.spread,true,joined.power)
        else scrub(end)
      }
      function resizeFree(){
        compose()
        root.style.setProperty('--rejoin',at(last)*landingHeight+'px')
        root.style.setProperty('--free-travel',length*landingHeight+'px')
        dock.classList.toggle('keys-fit',keysFit.matches)
        previous=undefined
        render()
      }
      // Only an explicit choice moves the page. Native smooth scrolling
      // can be interrupted by the very next wheel or touch gesture.
      function visit(i){
        const top=scrollY+root.getBoundingClientRect().top+(i>last?length:at(i))*landingHeight
        scrollTo({top,behavior:reduce.matches?'instant':'smooth'})
      }
      stops.forEach((key,i)=>{
        key.addEventListener('click',()=>visit(i))
        key.addEventListener('locatepart',()=>visit(i))
        key.addEventListener('keydown',e=>{
          if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return
          e.preventDefault()
          const next=(i+(e.key==='ArrowRight'?1:-1)+stops.length)%stops.length
          stops[next].focus({preventScroll:true})
          visit(next)
        })
      })
      skip.addEventListener('click',()=>visit(last+1))
      addEventListener('scroll',render,{passive:true})
      addEventListener('pageshow',resizeFree)
      const observer=new ResizeObserver(resizeFree)
      for(const element of [bench,pin,intro])observer.observe(element)
      resizeFree()
      return
    }
    const exit=trial.claimExit||{mode:'lines',duration:185}
    root.style.setProperty('--exit-duration',exit.duration+'ms')
    const change=(i,animate=true)=>{
      if(sequence){
        pose=target=i===-2?fullStack:cameras[i]||overview
        select(i<0?-1:i)
        sequence.part(i)
        paint()
        return
      }
      if(i>=0)model.dispatchEvent(new Event('assemblyinspect'))
      if(root.dataset.exit)clearHeadline()
      const leaving=wide&&active===0&&i>0&&!moving&&!trial.spring
      if(leaving){
        root.classList.remove('claim-cleared')
        root.dataset.exit=exit.mode
      }
      move(i===-2?fullStack:cameras[i]||overview,animate,0,
        leaving?exit.duration:0,leaving&&exit.mode==='lines'?exitTravel:0)
    }
    // In the joined ending a single clock owns both the render and camera.
    // Start at the displayed pose even if F was still coming into view.
    function beginJoin(from=pose){
      cancelAnimationFrame(moving)
      moving=0
      target=overview
      select(-1)
      const join=sequence?.join(from===cameras.at(-1))
      return phase=>{
        join?.(phase)
        const frame=window.re27Reassembly.sample(phase,from,maxZoom,overview)
        pose=frame.pose
        paint()
        scrub(end*frame.spread,phase>0,frame.power)
      }
    }
    // Capture the existing poses without swapping the image or reading
    // computed layout. Animate the camera and its seven layers on the
    // film's timeline, including the pullback when returning to the hero.
    function revealLens(motion,start){
      if(sequence)return sequence.enter(motion,start)
      const nodes=[model,...planes.map(p=>p.layer)]
      function snapshot(view){
        pose=view
        paint()
        return nodes.map(({style},i)=>i
          ? {transform:style.transform||'none',opacity:style.opacity||'1'}
          : {transform:style.transform})
      }
      const from=snapshot(fullStack)
      const to=snapshot(cameras[0])
      return nodes.map((node,i)=>node.animate([
        from[i],{...from[i],offset:start,easing:'cubic-bezier(.33,0,.25,1)'},to[i]
      ],motion))
    }
    window.sceneRe27({trial,root,bench,model,skip,stops,index,dock,trace,partsMode,select,change,beginJoin,revealLens,
      follow,undoJoin:()=>beginJoin(cameras.at(-1)),
      current:()=>active,busy:()=>!!moving,end,scrub,queue,
      resize:()=>{compose();paint()},camera:()=>pose.z})
    if(parked)return
  }
  const snapping=snapParts?componentStops():null
  // Catch momentum only inside the fully lit hold. Campaign starts its
  // copy earlier, so allow a gentler approach while it is still entering.
  function lightLanding(){
    let flight,touchStart,tail,messageAt
    const passive={passive:true}
    function reset(){
      flight=touchStart=null
      tail?.abort()
      tail=null
    }
    function begin(start,delta){
      const now=performance.now()
      flight={start,y:scrollY,at:now,wheelAt:now,delta}
    }
    document.addEventListener('touchstart',e=>{
      reset()
      if(e.touches.length===1&&guided&&inspecting<0)touchStart={scroll:scrollY,finger:e.touches[0]}
    },passive)
    document.addEventListener('touchend',e=>{
      const end=e.changedTouches?.[0]
      if(touchStart&&!e.touches.length&&end&&!e.defaultPrevented){
        const {scroll,finger}=touchStart
        // iOS can dispatch the release before its first scroll event.
        if(finger.clientY-end.clientY>Math.max(12,Math.abs(end.clientX-finger.clientX)))begin(scroll,0)
      }
      touchStart=null
    },passive)
    document.addEventListener('wheel',e=>{
      if(tail)return
      if(!guided||inspecting>=0||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||
          e.deltaY<=0||Math.abs(e.deltaX)>e.deltaY)return reset()
      if(!flight?.delta||performance.now()-flight.wheelAt>100)begin(scrollY,e.deltaY)
      flight.wheelAt=performance.now()
      flight.delta=e.deltaY
    },passive)
    for(const type of ['pointerdown','keydown','touchcancel','reviewchange'])document.addEventListener(type,reset,passive)
    for(const type of ['pagehide','hashchange','popstate'])addEventListener(type,reset,passive)

    // Only absorb decreasing ticks from this trackpad flick. A reversal,
    // renewed push, or a new gesture releases the page immediately.
    function coast(delta,at){
      const stream=tail=new AbortController()
      // Continuous small wheel steps can look like a decaying trackpad
      // gesture. Never swallow a sustained scroll through the message.
      const until=message?at+360:Infinity
      let timer
      const release=()=>{clearTimeout(timer);stream.abort();if(tail===stream)tail=null}
      function expire(){clearTimeout(timer);timer=setTimeout(release,90)}
      addEventListener('wheel',e=>{
        const now=performance.now()
        if(!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||e.deltaMode||now-at>=90||now>=until||
           e.deltaY<=0||Math.abs(e.deltaX)>e.deltaY||e.deltaY>delta*1.35+2||e.deltaY===delta&&delta>=40)return release()
        e.preventDefault()
        delta=e.deltaY
        at=now
        expire()
      },{passive:false,signal:stream.signal})
      expire()
    }
    return ({top,bottom,turn,closingSvh})=>{
      if(message){
        if(closingSvh>=messageStart)messageAt??=performance.now()
        else messageAt=undefined
      }
      if(!flight)return false
      const h=bench.offsetHeight,now=performance.now(),dy=scrollY-flight.y
      const elapsed=now-flight.at
      if(!guided||photo.hidden||inspecting>=0||dy<0||elapsed>150||
         flight.delta&&now-flight.wheelAt>100)return reset()
      if(dy<=0)return false
      flight.y=scrollY;flight.at=now
      // Anchor the catch and landing to the text entrance so extending
      // the final hold leaves the original flick response intact.
      if(message ? closingSvh<messageStart+41 : bottom>h*1.1)return false
      const {start,delta,wheelAt}=flight
      flight=null
      const finish=scrollY+bottom-h
      // The second line finishes moving after 1s. A deliberate slow
      // read or a fresh gesture from within the message always goes through.
      const messageY=scrollY+top+turn+h*messageStart/100
      if(message&&(start>=messageY||messageAt===undefined||now-messageAt>=1000))return false
      const speed=message ? .00052 : .0015
      if(finish-start<h*.55||dy<h*speed*Math.max(8,elapsed)||
         document.body.classList.contains('section-trip')||document.querySelector('dialog[open]'))return false
      // Leave room for residual momentum within the pinned pose. Moving
      // within this interval stops native inertia without a visible rewind.
      const stop=message ? messageY+h*.55 : finish-h*.04
      scrollTo({top:Math.abs(stop-scrollY)<1?stop+2:stop,behavior:'instant'})
      if(delta)coast(delta,wheelAt)
      return true
    }
  }
  const land=optional&&!snapLit&&!freeFallback&&lightLanding()
  function read(){
    scheduled=0
    let stage=measure()
    if(alignKey(stage)||(!trial?.crossing&&snapping?.land(stage))||(land&&land(stage)))stage=measure()
    if(keyJump)stage.opening=partCenter(keyJump.part)
    const {top,bottom,t,unit,closing}=stage
    // During the eased handoff the bench travels beyond the end of the tour.
    visible=top<innerHeight&&(bottom>0||(!optional&&relight&&guided&&bench.getBoundingClientRect().bottom>0))
    document.body.classList.toggle('in-tour',top<innerHeight*.48&&bottom>innerHeight*.55)
    if(optional){
      // The absolute end pose matches the sticky constraint exactly.
      // Release it here so the lit bulb scrolls under Safari's top bar.
      root.classList.toggle('before-assembly',guided&&top>innerHeight*.15)
      root.classList.toggle('past-assembly',guided&&closing===1)
      root.classList.toggle('assembly-pinned',guided&&top<=0&&closing<1)
      const here=visible&&top<innerHeight*.18&&bottom>innerHeight*.64
      const view=playEnding?playEnding(stage):stage
      const wide=followsClaim&&phone.matches&&guided&&view.opening<lensEnd()?claimOverview:overview
      if(snapLit){
        revealOverview(top,wide.lift||0)
        const pinned=guided&&!photo.hidden&&top<=0&&stage.opening<1&&
          (!scrollLens()||stage.opening>=lensEnd())
        assembling=guided&&!photo.hidden&&stage.opening===1&&view.closingSvh<messageStart
        root.classList.toggle('part-steps',pinned||assembling)
        // Keep a native direction open at A and once the bulb is lit.
        root.classList.toggle('inner-step',assembling||pinned&&partSlot(stage.opening)>=1)
        const hide=!pinned||view.opening===1
        if(skip&&skip.disabled!==hide)skip.disabled=hide
      }
      readOverview(here,view,wide)
      trace?.("section",stage.top)
      if(trial)trace?.('view',stage.top,stage.tourEnd,pose.z,!!moving,guided)
      return
    }
    // Return the main navigation as the final component stops being inspected.
    // Hysteresis on entry prevents a small trackpad reversal from swapping
    // the actions away again during reassembly.
    const showing=dock&&!index.inert
    partsMode(keysFit.matches&&top<innerHeight*(showing ? .23 : .18)&&
      bottom>innerHeight*(showing ? .59 : .64)&&t<(showing ? inspectUntil : inspectUntil-.02))
    if(!visible){manual=null;return}
    if(!unit||photo.hidden)return
    if(manual!==null&&Math.abs(scrollY-manual)<48)return
    const resume=manual!==null
    manual=null
    if(relight&&t>returnAt){
      // Come back to the closed pose in darkness. Allow a pause for the
      // last contact before the light rises, even when scrolling backwards.
      const joined=smooth(progress(t))
      const power=smooth((t-1.25)/.078)
      scrub(Math.round(end*(1-joined)),true,power)
    }else scrub(Math.round(end*smooth(t/.24)))
    const view=camera(t), offset=preview(t,view)
    if(target.z!==view.z||target.y!==view.y||target.part!==view.part)move(view,resume,offset)
    else if(moving)targetLead=offset
    else shift(offset)
  }
  function queue(){if(!scheduled)scheduled=requestAnimationFrame(read)}
  function resize(){
    if(dock)dock.classList.toggle('keys-fit',keysFit.matches)
    // The stage is sized in stable viewport units. Safari's moving toolbar
    // must not switch the whole tour between guided and unguided layouts.
    guided=!!trial?.scene||!reduce.matches&&!save&&bench.offsetHeight>=590
    lastRise=lastRise===undefined?undefined:-1
    root.classList.toggle('guided',guided)
    root.classList.toggle('stable-entry',stableMobile())
    // Removing a classic scrollbar would resize the claim above the lens
    // and move the activation threshold back across the current scrollY.
    if(snapLit)root.classList.toggle('overlay-scrollbar',window.innerWidth===document.documentElement.clientWidth)
    // Keep the exit outside the sticky camera even as it unpins mid-fade.
    // Toolbar resizes must not reattach the header.
    if(header){
      const parent=guided?root:bench
      if(header.parentElement!==parent)parent.prepend(header)
    }
    if(!guided){
      if(moving){
        cancelAnimationFrame(moving)
        moving=0
        pose=target
      }
      targetLead=0
      shift(0)
    }
    width=viewport.clientWidth
    height=Math.min(viewport.clientHeight,width*1.84)
    // Lift only the zoomed part, independently of the artwork's aspect ratio.
    focusLift=bottomCaption&&phone.matches?height*.105+bench.offsetHeight*.08:0
    if(optional)model.style.height=height+'px'
    maxZoom=Math.max(1,width/(height*.19))
    paint()
    queue()
  }
  function takeOver(){
    if(internal)return
    if(exposure)model.classList.remove('depth')
    if(optional){
      dismissal?.abort()
      inspecting=-1
      move(overview)
      return
    }
    manual=scrollY
    if(relight)model.style.setProperty('--power',lastPower=0)
    if(target.z!==1||target.part!==-1)move(overview,true)
  }
  slider.addEventListener('input',takeOver)
  // The shared assembly handler distinguishes swipes from vertical scrolling.
  model.addEventListener('assemblydrag',takeOver)
  // A short release can arrive without a click when a finger stops a
  // coast. Guided buttons have a fixed destination even if a click follows.
  function tap(button){
    const exit=button===skip
    let start
    const near=p=>start&&p&&start.identifier===p.identifier&&
      Math.hypot(p.clientX-start.clientX,p.clientY-start.clientY)<16
    button.addEventListener('touchstart',e=>{
      start=e.touches.length===1?e.touches[0]:null
      // Keep a tap on the exit from merely stopping the previous coast.
      // Activation still waits for a short, uncancelled release.
      if(exit&&start){
        if(e.cancelable)e.preventDefault()
        e.stopPropagation()
        snapping.reset()
        snapping.hold(undefined,{down:true})
      }
    },{passive:!exit})
    button.addEventListener('touchmove',e=>{
      if(e.touches.length!==1||!near(e.touches[0]))start=null
    },{passive:true})
    button.addEventListener('touchcancel',()=>{start=null})
    button.addEventListener('touchend',e=>{
      const tapped=near(e.changedTouches[0])
      start=null
      if(!tapped||(exit?button.disabled:index.inert)||snapping?.stepped()||e.touches.length||e.defaultPrevented)return
      if(e.cancelable)e.preventDefault()
      else if(!snapParts||!guided||photo.hidden)return
      button.click()
      if(snapLit&&guided&&!photo.hidden)snapping.hold(exit?cards.length:stops.indexOf(button))
    },{passive:false})
  }
  if(skip){
    tap(skip)
    skip.addEventListener('click',()=>{
      if(skip.disabled)return
      skip.disabled=true
      snapping.reset()
      scrollTo({top:scrollY+rejoin.getBoundingClientRect().top,behavior:'instant'})
      queue()
    })
  }
  stops.forEach((button,i)=>{
    function visit(reset){
      const {top,unit,first,step,turn,tourEnd,t}=measure()
      if(optional){
        if(reset){
          dismissal?.abort()
          zoomOut()
          return
        }
        const still=!unit||photo.hidden
        // Jump within the same tour without installing a scroll-to-dismiss
        // listener. Once the camera settles, the next swipe can continue.
        if(startOpen&&!still){
          if(keyJump?.part===i)return
          snapping?.reset()
          const delta=top+tourEnd*partCenter(i)
          keyJump=null
          if(snapLit&&active>=0&&Math.abs(delta)>tourEnd*(1-captionLead)/cards.length+1){
            keyJump={part:i,y:scrollY}
          }else if(Math.abs(delta)>1)scrollTo({top:scrollY+delta,behavior:'instant'})
          queue()
          return
        }
        if(inspecting<0){
          if(unit)scrollTo({top:scrollY+top+turn,behavior:'instant'})
          else if(Math.abs(top)>100)bench.scrollIntoView({behavior:'instant',block:'start'})
        }
        inspecting=i
        partsMode(keysFit.matches)
        if(still){
          if(!photo.hidden)scrub(end)
          select(i)
        }else{
          if(!visible)scrub(end)
          move(cameras[i],true)
          model.dispatchEvent(new Event('assemblyinspect'))
        }
        if(!freeFallback)watchDismissal()
        return
      }
      // Go directly to the chosen stop instead of flashing through five captions.
      if(unit)scrollTo({top:scrollY+top+(reset ? .25*unit : first+i*step),behavior:'instant'})
      else if(top>100||top< -100)bench.scrollIntoView({behavior:'instant',block:'start'})
      manual=scrollY
      partsMode(keysFit.matches)
      if(photo.hidden)select(reset?-1:i)
      else{
        scrub(end)
        move(reset?overview:cameras[i],true)
      }
    }
    if(optional)tap(button)
    button.addEventListener('click',()=>visit((optional?inspecting:active)===i))
    button.addEventListener('locatepart',()=>visit(false))
    button.addEventListener('keydown',e=>{
      if(optional&&(e.key==='ArrowUp'||e.key==='ArrowDown'))return
      const dir={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key]
      if(!dir)return
      e.preventDefault()
      const next=stops[(i+dir+stops.length)%stops.length]
      next.focus({preventScroll:true})
      next.click()
    })
  })
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(viewport)
  // Restore a full view if the connection drops and the fallback drawing appears.
  if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
    if(photo.hidden)move(overview)
  }).observe(photo,{attributes:true,attributeFilter:['hidden']})
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',resize)
  addEventListener('pageshow',resize)
  // Dialog focus restoration and Safari's chrome can change the visible
  // bench without a scroll event. Reconcile the dock when returning.
  if(dock)document.addEventListener('reviewchange',e=>{
    snapping?.reset()
    if(!e.detail.open)queue()
    else if(optional&&inspecting>=0){dismissal?.abort();zoomOut()}
  })
  reduce.addEventListener('change',resize)
  resize()
})()
