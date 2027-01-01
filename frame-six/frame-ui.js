(() => {
  const q=s=>document.querySelector(s)
  const all=s=>[...document.querySelectorAll(s)]
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const mobileSheet=matchMedia('(max-width:680px)')
  const cover=q('.cover'),title=q('.cover h1'),dock=q('.dock')
  // The studio study puts every chapter in one picker, with no menu dialog.
  const menu=q('#menu')||q('#sections')
  const split=menu.dataset?.rail!==undefined
  // Dialog.close() can restore :focus-visible after a mouse click or Escape.
  // Keep the focus itself, including when the browser restores it for us.
  function inputMode(pointer){
    dock.classList.toggle('tabbed',!pointer)
    if(split)document.body.classList.toggle('using-pointer',pointer)
  }
  document.addEventListener('pointerdown',()=>inputMode(true),true)
  document.addEventListener('keydown',e=>{
    if(['Tab','Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))inputMode(false)
  },true)
  const dialogs=all('.panel')
  const cardPage=document.documentElement.hasAttribute('data-open-cards')
  const cardPanel=el=>cardPage&&el?.matches('#order,.campaign-sheet,#studio')
  const studio=dialogs.find(el=>el.id==='studio')
  const studioLinks=all('#studio nav a')
  const panels=new Map(dialogs.filter(el=>el!==studio).map(el=>['#'+el.id,el]))
  for(const link of studioLinks)panels.set(link.hash,studio)
  // On a phone the studio sheet is the menu itself. Leave the desktop
  // wave animation intact and keep the separate chapter picker available.
  const compactMenu=studio&&matchMedia('(max-width:860px),(max-width:1024px) and (max-height:470px) and (orientation:landscape)')
  if(compactMenu&&menu.id!=='sections'){
    const key=dock.querySelector('.menu-key')
    const destination=()=>key.setAttribute('aria-controls',compactMenu.matches?'studio':'menu')
    compactMenu.addEventListener('change',destination)
    destination()
  }
  const targets=all(split?'#sections a[href^="#"]':'#menu nav:first-child a').map(a=>[a,q(a.hash)])
  const names=all('.dock .section-name span')
  // The snapped assembly replaces the hero pill with its own A–F keys.
  // Keep the menu's real destination and marker independent of that pill.
  const directParts=window.re27Study?.scene&&!window.re27Study.freeScroll
    ? names.findIndex(el=>el.hasAttribute('data-part-keys')) : -1
  if(directParts>=0)names[directParts].setAttribute('data-no-meter','')
  const chapter=split&&q('.dock .chapter-label')
  const sections=split&&q('#sections')
  if(!split&&names.length)targets.push([q('#menu a.reserve'),q('#preorder')])
  // Study links use the same navigation and destinations as the main page.
  const options=split&&new URLSearchParams(location.search)
  const layout=menu!==sections&&options&&options.get('menu')
  function keepStudy(key,value){
    for(const link of all('#rev-drawer [aria-label="Current versions"] a')){
      const url=new URL(link.href)
      url.searchParams.set(key,value)
      link.href=url.href
    }
  }
  const assembly=options&&options.get('assembly')
  if(['open','snap','snap-lit'].includes(assembly))keepStudy('assembly',assembly)
  let footerTop
  if(options&&options.get('footer')==='studio'&&q('#studio-footer')){
    const bar=q('#studio-footer').content.firstElementChild
    footerTop=bar.querySelector('.studio-home')
    q('#finale').append(bar)
    // Keep the comparison active when switching between current versions.
    keepStudy('footer','studio')
    const reveal=new IntersectionObserver(entries=>{
      bar.classList.toggle('visible',entries.at(-1).intersectionRatio>=.6)
    },{root:document,threshold:.6})
    reveal.observe(bar)
  }
  // Opt-in study only. Keep keyboard order and the close target aligned
  // with the mirrored icon, even when the section title changes width.
  const menuRight=layout==='right'&&dock.querySelector('.nav-pair')
  if(menuRight){
    menuRight.classList.add('menu-right')
    chapter.after(menuRight.querySelector('.menu-key'))
  }
  // Keep the visible cross and its hit target on the original menu key.
  let middleClose
  function anchorMenu(){
    const key=dock.querySelector('.menu-key').getBoundingClientRect()
    menu.style.setProperty('--anchor',(menuRight?key.right-key.height:key.left)+'px')
    if(middleClose&&menu.open)menu.style.setProperty('--leading',middleClose.offsetLeft+'px')
  }
  const frameSix=split&&document.body.classList.contains('frame-six')
  // Keep older assembly studies intact. The class is viewport-independent
  // so rotating the phone can switch layouts without a reload.
  if(frameSix){
    const bottom=options.get('caption')!=='top'&&!['classic','open','snap'].includes(assembly)
    document.body.classList.toggle('bottom-caption',bottom)
  }
  // Keep the phone picker alongside the dock. Moving it to the browser's
  // top layer can clip the film behind Safari's floating toolbar.
  const inlinePicker=frameSix&&(mobileSheet.matches||globalThis.CSS?.supports('-webkit-touch-callout','none'))
  const nativePicker=sections&&!inlinePicker&&typeof sections.hidePopover==='function'
  let pickerExit
  function dismissSections(){
    if(sections.inert)return
    sections.inert=true
    chapter.setAttribute('aria-expanded','false')
    sections.classList.remove('expanded')
    const finish=()=>{
      pickerExit=null
      if(nativePicker)sections.hidePopover()
      else sections.hidden=true
    }
    pickerExit=sections.getAnimations().find(a=>a.transitionProperty==='transform')
    if(pickerExit)pickerExit.onfinish=pickerExit.oncancel=finish
    else finish()
  }
  if(split){
    if(menu!==sections)menu.dataset.rail=['anchor','index'].includes(layout)?layout:'wave'
    if(menu.dataset.rail==='wave'&&document.body.classList.contains('frame-six')){
      middleClose=menu.querySelector('.dismiss')
      if(middleClose)menu.querySelector('a[href="#collaborations"]').after(middleClose)
    }
    if(middleClose){
      // Use native scrolling throughout the reverse animation. Wheel also
      // catches attempts to scroll past either end of the page.
      const fold=()=>{if(current===menu)hide()}
      addEventListener('scroll',fold,{passive:true})
      menu.addEventListener('wheel',e=>{
        if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX))fold()
      },{passive:true})
    }
    // Keep the top layer until the exit finishes, including in browsers
    // that can't transition overlay. A second tap reverses the transition.
    if(nativePicker)sections.popover='manual'
    else{
      sections.hidden=true
      sections.removeAttribute('popover')
      chapter.removeAttribute('popovertarget')
      chapter.setAttribute('aria-controls','sections')
    }
    sections.inert=true
    chapter.setAttribute('aria-expanded','false')
    // The title can finish changing width after either control was pressed.
    if(typeof ResizeObserver!=='undefined'){
      const watch=new ResizeObserver(()=>{
        if(menu.open&&menu.dataset.rail!=='index')anchorMenu()
      })
      watch.observe(dock)
      if(middleClose)watch.observe(middleClose.parentElement)
    }
    chapter.addEventListener('click',e=>{
      e.preventDefault()
      if(!sections.inert)return dismissSections()
      if(pickerExit)pickerExit.onfinish=pickerExit.oncancel=null
      if(nativePicker){
        if(!sections.matches(':popover-open'))sections.showPopover()
      }else sections.hidden=false
      sections.inert=false
      chapter.setAttribute('aria-expanded','true')
      void sections.offsetWidth
      sections.classList.add('expanded')
      const active=sections.querySelector('a[aria-current]:not([hidden])')||sections.querySelector('a[href]:not([hidden])')
      if(!document.body.classList.contains('using-pointer'))active.focus({preventScroll:true})
      // Limit the reveal to the picker, even above an expanded browser toolbar.
      if(sections.scrollHeight>sections.clientHeight){
        sections.scrollTop=active.offsetTop-(sections.clientHeight-active.offsetHeight)/2
      }
    })
    function outside(e){
      if(!sections.inert&&!sections.contains(e.target)&&!chapter.contains(e.target))dismissSections()
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    document.addEventListener('keydown',e=>{
      if(sections.inert||e.key!=='Escape')return
      e.preventDefault()
      dismissSections()
      chapter.focus({preventScroll:true})
    })
    addEventListener('resize',()=>{
      if(menu.open&&menu.dataset.rail!=='index')anchorMenu()
    })
    addEventListener('scroll',dismissSections,{passive:true})
    sections.addEventListener('keydown',e=>{
      // External links are keyboard destinations, but never scroll targets.
      const links=[...sections.querySelectorAll('a[href]:not([hidden])')]
      const i=links.indexOf(e.target)
      const to={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:links.length-1}[e.key]
      if(to===undefined)return
      e.preventDefault()
      links[(to+links.length)%links.length].focus()
    })
  }
  // Reuse the same button so a label change cannot lose focus or a touch.
  function label(index,previous){
    if(!names.length)return
    const current=names[index],old=names[previous]
    if(chapter)chapter.setAttribute('aria-label','Sections, '+current.textContent)
    const track=current.parentElement
    // Measure the text itself. The dock scales during arrival and when
    // a sheet opens, so a transformed rectangle would clip the last glyph.
    track.style.setProperty('--name-width',frameSix?getComputedStyle(current).width:current.offsetWidth+'px')
    if(index===previous)return
    for(const el of names){
      // VI shares the component label roll, including interrupted reversals.
      if(frameSix)el.classList.toggle('departing',el===old)
      else for(const motion of el.getAnimations())motion.cancel()
      el.classList.toggle('current',el===current)
    }
    if(frameSix||!old||reduce.matches)return
    const dir=index>previous?1:-1
    const ease='cubic-bezier(.2,.78,.17,1)'
    old.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-dir*85)+'%'}],
      {duration:245,easing:ease})
    current.animate([{opacity:0,translate:'0 '+dir*85+'%'},{opacity:1,translate:'0 0'}],
      {duration:380,delay:45,fill:'backwards',easing:ease})
  }
  const notify=open=>document.dispatchEvent(new CustomEvent('reviewchange',{detail:{open}}))
  const views=q('.wire-view')
  if(views){
    const [solid,line]=views.querySelectorAll('button')
    solid.textContent='Solid'
    line.textContent='Outline'
    const scrub=q('#exploded .scrub')
    if(scrub)scrub.before(views)
    else q('#exploded .model').append(views)
  }
  let pending=false, current=null, marked=-1, last=-1, source=null, origin='', closing=null
  history.scrollRestoration='auto'
  // Pin the mobile dialog to the current document position before focus
  // moves. Only page scroll/resize updates this, never a scroll in the card.
  function anchorSheet(){
    if(frameSix&&current&&current!==menu&&mobileSheet.matches){
      current.style.setProperty('--sheet-y',Math.max(0,sheetPosition?.pinnedTop??scrollY)+'px')
    }
  }
  function position(){
    pending=false
    anchorSheet()
    const height=cover.offsetHeight
    const y=Math.min(1,Math.max(0,-cover.getBoundingClientRect().top/height))
    if(frameSix){
      // Keep the last state between thresholds so a small reversal
      // doesn't interrupt a complete entrance or exit.
      if(window.re27Study?.film!==undefined)title.classList.toggle('departed',!window.re27Study.film)
      else if(y>=.16||y<=.10)title.classList.toggle('departed',y>=.16)
    }else title.style.setProperty('--leave',reduce.matches?0:Math.min(1,y*2.65))
    // Only group the directory with Specifications in compact menus that
    // omit its own label. The studio menu has a name for every destination.
    const active=window.re27Study?.film?0:Math.max(0,targets.findLastIndex(([,el])=>
      el.getBoundingClientRect().top<=innerHeight*.4||
      (el.dataset?.directory&&scrollY+innerHeight>=document.documentElement.scrollHeight-1)))
    if(active!==marked){
      targets.forEach(([a],i)=>i===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
      marked=active
    }
    const index=active===directParts?0:
      targets[active][1].dataset?.directory&&names.length<targets.length?active-1:active
    if(index!==last){
      label(index,last)
      last=index
    }
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(position)}}
  addEventListener('assemblyview',queue)
  addEventListener('scroll',queue,{passive:true})
  addEventListener('resize',queue)
  addEventListener('pageshow',queue)
  position()
  if(names.length){
    const fit=()=>label(last,last)
    document.fonts?.ready.then(fit)
    addEventListener('resize',fit)
  }
  // In IV the entrances can play again. Reset beyond the viewport so
  // the animation's own translation cannot immediately trigger an exit.
  const replay=q('#finale')
  // Let photos pass through both Safari toolbars before rearming their
  // entrances. Keep a buffer between the arrival and reset thresholds.
  const edgePhotos=document.currentScript?.hasAttribute('data-edge-photos')&&CSS.supports('-webkit-touch-callout','none')
  const reset=replay&&new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)continue
      target.classList.remove('entered')
      target.querySelector('.tracing')?.classList.remove('draw')
    }
  },{rootMargin:edgePhotos?'164px 0px':'40px 0px'})
  const arrive=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)continue
      e.target.classList.add('entered')
      if(!replay)arrive.unobserve(e.target)
    }
  },{rootMargin:edgePhotos?'78px 0px 84px':replay?'0px':'0px 0px -7% 0px'})
  // Let the film controls and campaign heading clear the floating dock.
  // Re-arm only when fully off screen so small scroll reversals stay still.
  const grip=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)e.target.classList.remove('entered')
      else if(e.intersectionRatio>=.4)e.target.classList.add('entered')
    }
  },{threshold:[0,.4],rootMargin:'0px 0px -60px 0px'})
  // In VI the heading, each key/value pair and each note take their own
  // turn. A quick swipe can bring the entire table on screen in one tick.
  const columns=all('.frame-six #specifications .register > div')
  if(columns.length&&!reduce.matches){
    // Let the complete row pass behind the top edge before resetting it.
    const tables=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting,boundingClientRect,rootBounds} of entries){
        // Retain the last exit edge on re-entry. Moving outward when
        // hidden keeps a tiny scroll reversal from firing the reveal again.
        if(!isIntersecting)target.classList.toggle('from-top',boundingClientRect.top<(rootBounds?.top??0))
        target.classList.toggle('in-view',isIntersecting)
      }
    },{rootMargin:'48px 0px -52px'})
    function observeRows(rows){
      rows.forEach((row,i)=>{
        row.style.setProperty('--row',i)
        row.style.setProperty('--reverse-row',rows.length-1-i)
        row.classList.add('sheet-row')
        tables.observe(row)
      })
    }
    for(const column of [...columns,...all('.frame-six #specifications .sheet-notes > div')]){
      observeRows(column.querySelectorAll('h3,dl>div,p,address'))
    }
  }
  for(const el of all('[data-enter],[data-grow],.splice,.figure-switch,.scrub,.wire-view,.part-list,.spec-figures,.register')){
    if(el===columns[0]?.parentElement)continue
    if(window.re27Study?.nativeParts&&el.matches('.campaign-claim h2'))continue
    // This switch stays close to the viewport edge for the whole tour.
    // It must be usable as soon as the stage enters the screen.
    if(el===views&&el.closest('[data-tour]'))continue
    el.classList.add('waiting')
    if(names.length&&el.matches('.splice,.campaign-claim h2'))grip.observe(el)
    else{
      arrive.observe(el)
      reset?.observe(el)
    }
  }
  // The plates keep their static image fallback for printing, reduced motion
  // and standalone use. Only trace a shape when someone can actually see it.
  const artwork=q('#linework').content.querySelectorAll('svg')
  const traceReady=new WeakMap()
  const trace=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const slot=entry.target
      if(!entry.isIntersecting)continue
      const drawing=slot.querySelector('.tracing')||artwork[+slot.dataset.inspect].cloneNode(true)
      if(!drawing.parentNode)slot.prepend(drawing)
      drawing.classList.add('draw')
      traceReady.get(slot)?.()
      if(!replay)trace.unobserve(slot)
    }
  },{threshold:.14})
  if(!reduce.matches){
    for(const el of all('.line-art,.spec-figures button')){
      trace.observe(el)
      reset?.observe(el)
    }
    // Draw over a faint copy without restarting the scroll entrance or
    // touching the gallery. Allocate the extra SVG only on first intent.
    for(const button of all('.frame-six #specifications .spec-figures [data-inspect]')){
      let ink,over=false,focused=false,active=false,retire=0
      const inspection=q('#inspection')
      function clear(){
        clearTimeout(retire)
        over=focused=active=false
        button.classList.remove('retracing')
        ink?.classList.remove('trace-active')
      }
      document.addEventListener('reviewchange',event=>{
        if(event.detail?.dialog!==inspection)return
        clear()
        if(!event.detail.open){
          // Native dialog focus restoration need not produce another
          // pointerenter. Re-read the actual state on the next paint.
          requestAnimationFrame(()=>{
            if(inspection.open)return
            over=matchMedia('(any-hover:hover)').matches&&button.matches(':hover')
            focused=button.matches(':focus-visible')
            update()
          })
        }
      })
      function update(restart=false){
        if(inspection?.open)return
        const next=(over||focused)&&!reduce.matches&&!!button.querySelector('.tracing.draw')
        if(next===active&&!(restart&&next))return
        active=next
        clearTimeout(retire)
        if(next){
          if(!ink){
            ink=artwork[+button.dataset.inspect].cloneNode(true)
            ink.classList.add('ink')
            button.append(ink)
          }else if(ink.classList.contains('trace-active')){
            // A quick return can occur before the previous fade completes.
            // Commit the inactive style so the CSS trace starts from zero.
            ink.classList.remove('trace-active')
            getComputedStyle(ink.querySelector('path')).animationName
          }
          ink.classList.add('trace-active')
          button.classList.add('retracing')
        }else{
          button.classList.remove('retracing')
          // The overlay fades after the original .86s hold and .18s fade.
          // A canceled transition need not dispatch transitionend.
          retire=setTimeout(()=>{if(!active)ink?.classList.remove('trace-active')},1040)
        }
      }
      traceReady.set(button,update)
      const enter=event=>{
        if(event.pointerType!=='mouse'||over||inspection?.open)return
        over=true
        update(true)
      }
      button.addEventListener('pointerenter',enter)
      // Recover if a modal or scrolling changed hit-testing without an enter.
      button.addEventListener('pointermove',enter)
      button.addEventListener('pointerleave',()=>{over=false;update()})
      button.addEventListener('focus',()=>{focused=button.matches(':focus-visible');update()})
      button.addEventListener('blur',()=>{focused=false;update()})
    }
  }
  // Keep the last frame live on exit. On an early reversal start from the
  // current painted pose, including items still waiting for their entrance.
  const surfaceEase='cubic-bezier(.19,.82,.18,1)'
  const returnEase='cubic-bezier(.42,0,.24,1)'
  const rest={opacity:1,transform:'none'}
  const keyMask=inset=>'inset(0px '+inset+'px round var(--key-radius,40px))'
  const round=keyMask(0)
  function sequence(steps,opening,openEase=surfaceEase){
    const starts=opening?[]:steps.map(({el,fold})=>{
      const style=getComputedStyle(el)
      const pose={opacity:style.opacity,transform:style.transform}
      if(fold.clipPath)pose.clipPath=style.clipPath==='none'?round:style.clipPath
      return pose
    })
    let last,latest=0
    for(const [i,{el,fold,delay,duration,autoOpacity}] of steps.entries()){
      for(const motion of el.getAnimations())if(motion.id==='reveal')motion.cancel()
      // An omitted final opacity interpolates to the live CSS value, including
      // a disabled Checkout or a selection made during the entrance.
      const open=autoOpacity?{transform:'none'}:fold.clipPath?{...rest,clipPath:round}:rest
      const motion=el.animate(opening?[fold,open]:[starts[i],fold],{
        id:'reveal',duration,delay,fill:opening?'backwards':'both',
        easing:opening?openEase:returnEase
      })
      if(duration+delay>latest){last=motion;latest=duration+delay}
    }
    return last
  }
  // Both rows share a clock. Reversing it preserves the exact stagger and
  // pose, even if the close key is pressed during the opening motion.
  const wave=[]
  function waveMenu(panel,opening){
    if(!opening){
      if(!wave.length)return
      const intoCard=menu.classList.contains('into-card')
      const time=Math.max(1,wave[0].currentTime)
      for(const motion of wave){
        if(motion.id==='dock'&&intoCard){
          // An early selection should fade the current pose, not jump to the end.
          motion.pause()
          continue
        }
        // Only the links retract on the way to a card.
        motion.currentTime=time
        motion.playbackRate=intoCard&&middleClose?-1.5:-1.15
        motion.play()
      }
      return wave[0]
    }
    // Pair the two original pills with the nearest links in the lower row.
    // Measure the resting layout once. No resizing or layout reads on exit.
    const controls=[chapter,dock.querySelector('.reserve')]
    const lens=dock.querySelector('[data-glass="pair"]')
    const links=[...panel.querySelectorAll('nav a')].sort((a,b)=>b.offsetTop-a.offsetTop||a.offsetLeft-b.offsetLeft)
    const centre=el=>el.offsetLeft+el.offsetWidth/2
    const bottom=panel.offsetHeight
    function move(el,dx,dy,time,enter){
      const inset=Math.max(0,(el.offsetWidth-el.offsetHeight)/2)
      const fold={opacity:0,transform:'translate('+dx+'px,'+dy+'px)',clipPath:keyMask(inset)}
      const open={...rest,clipPath:round}
      const start=enter ? .23+time : time
      const end=start+(enter ? .56 : .31)
      const from=enter?fold:open,to=enter?open:fold
      wave.push(el.animate([
        from,{...from,offset:start,easing:enter?'cubic-bezier(.24,.66,.25,1)':returnEase},
        {...to,offset:end},to
      ],{id:enter?'link':'dock',duration:530,fill:'both'}))
    }
    if(middleClose){
      // Stagger outwards in pairs. All six tracks reverse together.
      const pivot=centre(middleClose)
      links.forEach((link,i)=>{
        const inner=i===1||i===2
        const dx=pivot-centre(link)
        const travel=Math.max(0,Math.abs(dx)-middleClose.offsetWidth*(inner?1.12:2.24))
        move(link,Math.sign(dx)*travel,0,inner?0:.075,true)
      })
      controls.forEach((el,i)=>move(el,-el.offsetWidth*.28,0,i*.06,false))
    }else links.forEach((link,i)=>{
      const control=controls[i]
      const x=centre(link)
      const join=control?(x+centre(control))/2-8:x*.83
      move(link,join-x,(bottom-link.offsetTop-link.offsetHeight)*.55,i*.07,true)
      if(control)move(control,join-centre(control),0,i*.07,false)
    })
    if(lens)wave.push(lens.animate([
      {width:'100%',easing:returnEase},{width:'var(--key)',offset:.34},{width:'var(--key)'}
    ],{id:'dock',duration:530,fill:'both'}))
  }
  function unfold(opening){
    const panel=menu.querySelector('.menu-inner')
    const kind=menu.dataset.rail
    if(kind==='wave')return waveMenu(panel,opening)
    const box=panel.getBoundingClientRect()
    const sheet=kind==='index'
    const items=[...panel.querySelectorAll('a,.dismiss')]
    const steps=[]
    if(sheet){
      const x=Math.max(0,(box.width-dock.offsetWidth)/2)
      steps.push({el:panel,delay:0,duration:opening?540:332,fold:{
        opacity:0,transform:'translateY(4px)',
        clipPath:'inset('+Math.max(0,box.height-dock.offsetHeight)+'px '+x+'px 0px round 30px)'
      }})
    }
    for(const el of items){
      if(!sheet&&el.matches('.dismiss'))continue
      const x=el.offsetLeft+el.offsetWidth/2, y=el.offsetTop+el.offsetHeight/2
      const rank=Math.max(0,1-y/box.height)
      const enter=sheet?68+rank*190:rank*158
      const exit=(1-rank)*(sheet?65:85)
      const duration=opening?(sheet?355:432):(sheet?163:255)
      const dx=sheet?0:(el.offsetHeight/2-x)*.82
      const dy=sheet?12:(box.height-y-el.offsetHeight/2)*.64
      const fold={opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale('+(sheet?1:.89)+')'}
      if(!sheet)fold.clipPath=keyMask(Math.max(0,(el.offsetWidth-el.offsetHeight)/2))
      steps.push({el,fold,delay:opening?enter:exit,duration})
    }
    return sequence(steps,opening)
  }
  function staged(el){
    return split&&el.matches('.detail,.purchase,.studio')
  }
  // The desktop sheet starts with just its photograph showing in the
  // exact window of the card. A single uniform scale keeps the lens round.
  function cardFold(el,opening){
    if(!cardPage||
       !source?.matches('#versions :is(a,button[data-dialog]),.chapter-card')||(source.dataset.dialog||source.hash)!=='#'+el.id)return
    const photo=el.querySelector('.edition-pictures,.reel')
    if(!photo||el.scrollTop>1||el.querySelector('.panel-inner')?.scrollTop>1||el.style.translate)return
    // Only a changed edition belongs to a different card. All three
    // clips in a chapter return to the same directory photograph.
    if(!opening){
      const item=el.querySelector('#edition-list [aria-selected=true]')
      if(item&&item!==item.parentElement.children[Number(source.dataset.edition)])return
      // An interrupted entrance still has the original, unscaled window.
      const start=el.getAnimations().find(a=>a.id==='reveal')?.effect.getKeyframes()[0]
      if(start)return start.clipPath?{opacity:1,transform:start.transform,clipPath:start.clipPath}:undefined
    }
    const thumb=source.querySelector('picture,img')
    const from=thumb.getBoundingClientRect(),to=photo.getBoundingClientRect(),panel=el.getBoundingClientRect()
    if(from.bottom<0||from.top>innerHeight||from.right<0||from.left>innerWidth||
       !from.width||!from.height||!to.width||!to.height)return
    const zoom=Math.max(from.width/to.width,from.height/to.height)
    const x=to.left-panel.left+(to.width-from.width/zoom)/2
    const y=to.top-panel.top+(to.height-from.height/zoom)/2
    const trim=[y,panel.width-x-from.width/zoom,panel.height-y-from.height/zoom,x]
    const radius=parseFloat(getComputedStyle(thumb).borderTopLeftRadius)/zoom
    el.style.setProperty('--origin','0 0')
    el.style.setProperty('--key-radius',getComputedStyle(el).borderTopLeftRadius)
    // Transforms move the centred dialog from its own border box. The
    // thumbnail and film rectangles above are in viewport coordinates.
    const dx=from.left-panel.left-x*zoom,dy=from.top-panel.top-y*zoom
    return {opacity:1,transform:`translate(${dx}px,${dy}px) scale(${zoom})`,
      clipPath:`inset(${trim.join('px ')}px round ${radius}px)`}
  }
  // The wide film and card do not share an aspect ratio. Match the
  // thumbnail's crop at the edges of the motion without seeking, moving
  // or replacing the live video. The same applies to the portrait editions.
  function cardFrame(el,opening){
    const photo=el.querySelector('.edition-pictures,.reel')
    const image=source.querySelector('img')
    if(!image?.naturalWidth)return
    const timing={id:'reveal',duration:opening?520:290,delay:opening?0:40,
      easing:opening?surfaceEase:returnEase,fill:'both'}
    const existing=photo.querySelector('.card-return')
    if(existing){
      // An early dismissal has a different duration from the opening.
      // Retrace from the visible crop on the sheet's new clock.
      const reveal=existing.getAnimations()[0]
      if(reveal&&!opening){
        const {width,height,opacity}=getComputedStyle(existing)
        const first=reveal.effect.getKeyframes()[0]
        reveal.oncancel=reveal.onfinish=null
        reveal.cancel()
        existing.animate([{width,height,opacity},{width:first.width,height:first.height,opacity:1}],timing)
        return
      }
      existing.remove()
    }
    const from=source.querySelector('picture,img').getBoundingClientRect()
    const to=photo.getBoundingClientRect()
    const scale=Math.max(from.width/to.width,from.height/to.height)
    const still=document.createElement('span')
    still.className='card-return'
    still.setAttribute('aria-hidden','true')
    still.style.cssText='position:absolute;left:50%;top:50%;translate:-50% -50%;pointer-events:none;z-index:4;background:center/cover no-repeat'
    still.style.backgroundImage='url("'+image.currentSrc+'")'
    photo.append(still)
    const thumbnail={width:from.width/scale+'px',height:from.height/scale+'px',opacity:1}
    const full={width:to.width+'px',height:to.height+'px',opacity:0}
    const motion=still.animate(opening?[thumbnail,{opacity:0,offset:.64},full]:
      [full,{opacity:0,offset:.48},thumbnail],timing)
    if(opening)motion.onfinish=()=>still.remove()
    motion.oncancel=()=>still.remove()
  }
  function present(el,opening){
    // Give the two pills time to fold before the studio covers them.
    const lead=opening&&el===studio&&el.classList.contains('from-dock')?150:0
    // On a phone the whole sheet moves as one opaque surface, even on reversal.
    if(mobileSheet.matches){
      const card=cardPanel(el)
      return sequence([{
        el,fold:{opacity:1,transform:'translateY(100%)'},delay:lead,duration:opening?(card?550:480):330
      }],opening,card?'cubic-bezier(.22,.74,.2,1)':surfaceEase)
    }
    const fold=cardFold(el,opening)
    if(fold)cardFrame(el,opening)
    const steps=[{el,fold:fold||{opacity:0,transform:'translateY(24px) scale(.93)'},
      delay:opening?0:40,duration:opening?520:290}]
    const checkout=el.id==='order'&&el.querySelector('.order-options .reserve')
    const entries=el.querySelectorAll(checkout
      ? 'h2,.order-options > :not([hidden])'
      : 'h2,.notes-body li,.choice,.versions p,.versions .reserve,.panel-bar nav a,.page-body:not([hidden])>*')
    const film=el.querySelector('.reel .shot,.edition-pictures')
    if(film&&!fold&&!cardPanel(el))steps.push({el:film,fold:{opacity:.34,transform:film.matches('.shot')?'scale(1.045)':'none'},delay:0,duration:opening?625:316})
    steps.push({el:el.querySelector('.dismiss'),fold:{opacity:0,transform:'scale(.75) rotate(-35deg)'},
      delay:opening?154:0,duration:opening?365:158})
    entries.forEach((item,i)=>steps.push({
      el:item,autoOpacity:item===checkout,fold:{opacity:0,transform:'translateY('+(opening?18:9)+'px)'},
      delay:opening?92+i*(el===studio?30:49):(entries.length-1-i)*20,duration:opening?410:154
    }))
    // Compact landscape phones use the centred studio panel.
    if(lead)for(const step of steps)step.delay+=lead
    return sequence(steps,opening)
  }
  function closeCurrent(){
    if(split){
      if(current===studio)clearPrevious()
      current.querySelector('.card-return')?.remove()
      for(const motion of current.getAnimations({subtree:true}))if(motion.id==='reveal')motion.cancel()
    }
    // The wave also animates the real dock controls. Discard its fill
    // before unlocking the page so no invisible Pre-Order pose survives.
    for(const motion of wave.splice(0))motion.cancel()
    current.close()
    current.style.translate=''
    current.classList.remove('leaving','into-card','from-dock')
  }
  // Four addresses, one sheet. Only the body turns, so the title row and
  // close key stay under the pointer, even on rapid successive changes.
  let previousPage
  function clearPrevious(){
    if(!previousPage)return
    const {el,motion}=previousPage
    motion.onfinish=null
    motion.cancel()
    el.hidden=true
    el.inert=false
    el.classList.remove('departing')
    previousPage=null
  }
  // Keep one marker anchored to the selected title. Measure its painted
  // position before moving it so a second selection can redirect the glide.
  const studioDot=studio&&document.createElement('span')
  if(studioDot){
    studioDot.className='studio-dot'
    studioDot.setAttribute('aria-hidden','true')
  }
  function markPage(link){
    if(studioDot.parentElement===link)return
    const from=studio.open&&!reduce.matches&&studioDot.parentElement&&studioDot.getBoundingClientRect()
    for(const motion of studioDot.getAnimations())motion.cancel()
    link.append(studioDot)
    if(!from)return
    const to=studioDot.getBoundingClientRect()
    // If the navigation wraps, fade in at the new row instead of crossing labels.
    if(Math.abs(from.top-to.top)>1){
      studioDot.animate([{opacity:0},{opacity:1}],{duration:150})
      return
    }
    const dx=from.left-to.left
    studioDot.animate([{transform:'translateX('+dx+'px)'},{transform:'translateX(0)'}],{
      duration:Math.min(360,220+Math.abs(dx)*.42),easing:'cubic-bezier(.333,0,.667,1)'
    })
  }
  function switchPage(hash){
    clearPrevious()
    const next=q(hash),old=studio.querySelector('.page-body:not([hidden])')
    const link=studioLinks.find(a=>a.hash===hash)
    studio.setAttribute('aria-labelledby',link.id)
    for(const item of studioLinks){
      if(item===link)item.setAttribute('aria-current','page')
      else item.removeAttribute('aria-current')
    }
    markPage(link)
    if(old===next)return
    const shift=studio.open&&!reduce.matches&&old
    const dir=shift&&studioLinks.findIndex(a=>a.hash==='#'+old.id)<studioLinks.indexOf(link)?1:-1
    if(shift){
      old.style.setProperty('--past-y',old.offsetTop-studio.scrollTop+'px')
      old.classList.add('departing')
      old.inert=true
      const motion=old.animate([rest,{opacity:0,transform:'translateX('+(-dir*12)+'px)'}],
        {duration:135,easing:'ease-out',fill:'forwards'})
      previousPage={el:old,motion}
      motion.onfinish=clearPrevious
    }else if(old)old.hidden=true
    next.hidden=false
    studio.scrollTop=0
    if(!shift)return
    for(const el of studio.querySelectorAll('.page-body>*')){
      for(const anim of el.getAnimations())if(anim.id==='reveal')anim.cancel()
    }
    sequence([...next.children].map((el,i)=>({el,delay:74+i*36,duration:370,
      fold:{opacity:0,transform:'translateX('+dir*20+'px)'}})),true)
  }
  studio?.querySelector('nav').addEventListener('keydown',e=>{
    const i=studioLinks.indexOf(e.target)
    const to={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:studioLinks.length-1}[e.key]
    if(to===undefined)return
    e.preventDefault()
    const link=studioLinks[(to+studioLinks.length)%studioLinks.length]
    link.focus({preventScroll:true})
    link.click()
  })
  // Keep a card's scroll independent of the page through dialog focus
  // restoration and the return history traversal. A new gesture wins.
  let sheetPosition
  function holdPage(card=false,sheet=false){
    const top=scrollY
    const row=card&&source?.closest('#versions,#finale nav')
    const left=row?.scrollLeft
    const pinned=card&&sheet&&mobileSheet.matches
    // Safari's toolbar changes the height of the sections above a card.
    // Opening from the dock during a handoff can also add or remove 104px
    // of headroom. Keep the visible section at the same viewport position.
    let anchor=pinned?row||source?.closest('#contact'):null
    if(pinned&&!anchor){
      const stage=q('#exploded')
      if(stage&&Math.abs(stage.getBoundingClientRect().top)<2)anchor=stage
    }
    const anchorY=anchor?.getBoundingClientRect().top
    const study=card&&window.re27Study
    const restoration=history.scrollRestoration
    // Save the underlying entry as manual *before* pushState. A back
    // traversal otherwise restores the old section hash and a second offset
    // after the dialog has already returned focus to its card.
    if(card){
      if(study)study.cardReturn=true
      history.scrollRestoration='manual'
      if(pinned)document.documentElement.classList.add('card-held')
    }
    const owner=new AbortController()
    const options={signal:owner.signal,passive:true}
    let timer
    function restore(){
      if(row&&Math.abs(row.scrollLeft-left)>1)row.scrollLeft=left
      const y=anchor?Math.max(0,scrollY+anchor.getBoundingClientRect().top-anchorY):top
      // The sheet and its backdrop are absolute in document coordinates.
      // Move their anchor with the row, never with a transient scroll offset.
      if(pinned&&Math.abs(sheetPosition.pinnedTop-y)>=1){
        sheetPosition.pinnedTop=y
        anchorSheet()
      }
      if(Math.abs(scrollY-y)<1)return
      scrollTo({top:y,behavior:'instant'})
      // Touch inertia has no wheel events. Wait for a quiet interval
      // after the last correction, unless a new gesture has begun.
      if(timer!==undefined)linger()
    }
    function release(){
      clearTimeout(timer)
      timer=undefined
      owner.abort()
      if(pinned){
        document.documentElement.classList.remove('card-held')
        restore()
      }
      if(card){
        if(study)study.cardReturn=false
        history.scrollRestoration=restoration
      }
      sheetPosition=null
      if(study)study.syncScene?.()
    }
    function linger(){
      clearTimeout(timer)
      timer=setTimeout(release,400)
    }
    addEventListener('scroll',restore,options)
    if(card){
      addEventListener('popstate',restore,options)
      addEventListener('hashchange',restore,options)
    }
    addEventListener('pagehide',e=>{
      if(!e.persisted||!q('dialog[open]'))release()
    },options)
    if(pinned){
      addEventListener('resize',restore,options)
      window.visualViewport?.addEventListener('resize',restore,options)
    }
    sheetPosition={pinnedTop:pinned?top:null,release,restore,linger,settle(){
      restore()
      // Native momentum can be non-cancelable. It still belongs to the
      // card until the capture listener identifies a new gesture.
      for(const type of ['wheel','pointerdown','touchstart','keydown']){
        addEventListener(type,e=>{
          if(type==='wheel'&&releaseTail)return
          if(!e.defaultPrevented)release()
        },{...options,capture:true})
      }
      linger()
    }}
  }
  // Each secondary page has its own address. Switching sheets keeps a single
  // history entry so Back can return to the film at the exact same position.
  function show(el,trigger,hash=location.hash){
    cancelTrip?.()
    releaseTail?.()
    if(studio&&el===studio)switchPage(hash)
    if(!el||el===current)return
    if(closing){closing.cancel();closing=null;current.classList.remove('leaving')}
    lastDelta=0
    if(!current){
      source=trigger||dock.querySelector('button')
      origin=panels.has(location.hash)?'':location.hash
    }
    if(!current)sheetPosition?.release()
    const directoryCard=replay?.dataset?.directory&&el.classList.contains('campaign-sheet')&&trigger
    const lockSheet=frameSix&&el!==menu&&(mobileSheet.matches||el.id==='order')
    if(!sheetPosition&&(directoryCard||lockSheet||cardPanel(el)))holdPage(cardPanel(el),true)
    // Safari can leave a distant link focused after a pointer click.
    // Native dialog.close() must have a local, visible focus owner too.
    if(cardPanel(el)&&!current){
      if(trigger?.isConnected)trigger.focus({preventScroll:true})
      const poster=el.querySelector('.shot:not([hidden]) img,.edition-pictures img[aria-hidden=false]')
      if(poster){
        poster.loading='eager'
        // A small edition thumbnail can be ready while its 2400px
        // counterpart is still in flight. Reuse it behind the image.
        const thumb=trigger?.querySelector('img')
        if(!poster.complete&&thumb?.currentSrc&&el.id==='order'){
          poster.style.background='center/cover no-repeat url("'+thumb.currentSrc+'")'
          const clear=()=>poster.style.removeProperty('background')
          poster.addEventListener('load',clear,{once:true})
        }
      }
    }
    if(current)closeCurrent()
    current=el
    const rect=trigger?.getBoundingClientRect()
    el.style.setProperty('--origin',rect&&rect.width?
      (rect.left+rect.width/2>innerWidth*.5?'70%':'30%')+' '+(rect.top>innerHeight*.5?'90%':'10%'):'50% 90%')
    if(el===menu&&!split)menu.style.setProperty('--mouth',dock.offsetWidth/2+'px')
    if(el===studio&&compactMenu.matches&&!reduce.matches&&document.body.classList.contains('frame-six')&&
      trigger===dock.querySelector('.menu-key'))el.classList.add('from-dock')
    anchorSheet()
    // The sheet extends under the toolbar. Focus its visible handle during
    // showModal so Safari never needs to pan to reveal the bottom edge.
    const handle=frameSix&&el!==menu&&mobileSheet.matches&&el.querySelector('.dismiss')
    if(handle){
      el.autofocus=false
      handle.autofocus=true
    }
    el.showModal()
    if(handle){
      handle.autofocus=false
      el.autofocus=true
    }
    // Keep the fallback for browsers that still scroll during focus.
    sheetPosition?.restore()
    if(el===menu&&split&&menu.dataset.rail!=='index')anchorMenu()
    if(el.id==='order')fitEdition()
    el.scrollTop=0
    if(cardPanel(el))el.querySelector('.panel-inner').scrollTop=0
    if(!reduce.matches&&split){
      if(el===menu)unfold(true)
      else if(staged(el))present(el,true)
    }
    // Start on the sheet. Tab moves to its first link without flashing a ring on Close.
    // On iOS focusing the entire tall dialog can pan the document to
    // reveal its lower edge. Leave the visible handle in focus instead.
    if(handle&&cardPanel(el))handle.focus({preventScroll:true})
    else el.focus({preventScroll:true})
    sheetPosition?.restore()
    notify(true)
  }
  // Trackpads can retarget the last few ticks to the page as a dialog
  // disappears. Listen only for the remainder of that particular gesture.
  let lastWheelAt=-Infinity,lastDelta=0,releaseTail
  function trackWheel(e){
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.deltaMode)return
    lastWheelAt=performance.now()
    lastDelta=e.deltaY
  }
  // Drawings use a standalone dialog with no history entry. Give it the
  // same gesture boundary as the shop, including during its fade-out.
  const drawings=cardPage&&q('#inspection')
  if(drawings){
    drawings.addEventListener('wheel',trackWheel,{passive:true})
    document.addEventListener('reviewchange',({detail})=>{
      if(detail.dialog!==drawings)return
      if(detail.open){
        cancelTrip?.()
        releaseTail?.()
        sheetPosition?.release()
        lastDelta=0
        holdPage(true)
      }else if(q('#foam[open]')){
        // The macro viewer is still covering the page. Let its return
        // camera move to the assembly without restoring the drawing's Y.
        sheetPosition?.release()
      }else{
        containMomentum()
        sheetPosition?.settle()
      }
    })
  }
  function containMomentum(){
    const gap=110
    if(!lastDelta||performance.now()-lastWheelAt>=gap)return
    const stream=new AbortController()
    const options={signal:stream.signal,capture:true}
    let timer
    releaseTail=()=>{
      clearTimeout(timer)
      stream.abort()
      releaseTail=null
      lastDelta=0
    }
    addEventListener('wheel',e=>{
      const dy=e.deltaY
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.deltaMode||dy*lastDelta<=0||
        Math.abs(e.deltaX)>Math.abs(dy)||Math.abs(dy)>Math.abs(lastDelta)*1.5+2||
        performance.now()-lastWheelAt>=gap)return releaseTail()
      if(e.cancelable)e.preventDefault()
      // Don't let the assembly mistake the tail for its first swipe.
      e.stopPropagation()
      sheetPosition?.linger()
      lastDelta=dy
      lastWheelAt=performance.now()
      clearTimeout(timer)
      timer=setTimeout(releaseTail,gap)
    },{...options,passive:false})
    for(const event of ['pointerdown','touchstart','keydown','pagehide']){
      addEventListener(event,releaseTail,{...options,passive:true})
    }
    timer=setTimeout(releaseTail,gap)
  }
  function finish(restore=true){
    if(!current)return
    if(closing){
      closing.onfinish=null
      if(!wave.length)closing.cancel()
      closing=null
    }
    if(current!==menu)containMomentum()
    closeCurrent()
    current=null
    if(restore&&source?.isConnected)source.focus({preventScroll:true})
    if(restore)sheetPosition?.settle()
    else sheetPosition?.release()
    source=null
    notify(false)
    queue()
  }
  function hide(after,fromHistory=false){
    if(!current||closing)return
    const done=()=>{
      finish(!after)
      if(fromHistory)return
      if(after){after();return}
      if(history.state?.re27Panel)history.back()
      else if(panels.has(location.hash))history.replaceState(null,'',location.pathname+location.search+origin)
    }
    if(reduce.matches){done();return}
    const isMenu=current===menu
    const sheet=!isMenu&&mobileSheet.matches
    const duration=isMenu?(split?340:314):staged(current)?330:sheet?312:248
    current.style.setProperty('--exit',duration+'ms')
    current.classList.add('leaving')
    if(split&&(isMenu||staged(current))){
      closing=isMenu?unfold(false):present(current,false)
      if(!closing){done();return}
      closing.onfinish=done
      return
    }
    // Start from the actual pose, even if the incoming motion is interrupted.
    const to=isMenu?'translateY(12px) scale(.94)':sheet?'translateY(100%)':'translateY(13px) scale(.972)'
    const frames=isMenu&&names.length?[
      {offset:.54,opacity:.97,transform:'translateY(1px) scale(.99)',clipPath:'inset(40% 7% 0 round 36px)'},
      {offset:1,opacity:0,transform:'none',clipPath:'inset(calc(100% - 52px) max(0px, 50% - var(--mouth)) 0 round 28px)'}
    ]:[sheet?{offset:1,transform:to}:{offset:1,opacity:0,transform:to}]
    closing=current.animate(frames,{duration,easing:'cubic-bezier(.42,0,.29,1)',fill:'forwards'})
    closing.onfinish=done
  }
  function address(hash,trigger){
    if(!history.state?.re27Panel&&!panels.has(location.hash)){
      show(panels.get(hash),trigger,hash)
      history.pushState({re27Panel:true},'',hash)
    }else{
      show(panels.get(hash),trigger,hash)
      history.replaceState(history.state,'',hash)
    }
  }
  for(const panel of (menu===sections?dialogs:[menu,...dialogs])){
    panel.addEventListener('cancel',e=>{e.preventDefault();hide()})
    panel.addEventListener('click',e=>{if(e.target===panel||e.target.closest('[data-close]'))hide()})
    // Drag the sheet down by its bar to dismiss, without intercepting body scrolling.
    const bar=panel.querySelector('.panel-bar')
    if(!bar)continue
    const hasHandle=document.body.classList.contains('frame-six')
    const phone=()=>hasHandle&&mobileSheet.matches
    let pull=null,dragged=false
    function moveSheet(dy){
      panel.style.translate='0 '+Math.max(0,dy)*.6+'px'
    }
    function releaseSheet(dy){
      if(closing||panel!==current)return
      if(dy>(phone()?56:82))return hide()
      if(!panel.style.translate)return
      panel.animate([{translate:panel.style.translate},{translate:'0 0'}],{duration:reduce.matches?0:230,easing:'ease-out'})
      panel.style.translate=''
    }
    if(hasHandle){
      const orderBody=panel.id==='order'&&panel.querySelector('.panel-inner')
      // Safari can clip the hero when root scrolling is toggled. Keep
      // outside gestures off the document without resizing its viewport.
      panel.addEventListener('wheel',e=>{
        trackWheel(e)
        if(!e.cancelable||e.ctrlKey||e.metaKey)return
        if(closing||mobileSheet.matches&&(e.target===panel||panel.scrollHeight<=panel.clientHeight))return e.preventDefault()
        if(!orderBody||!e.deltaY||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
        // Pre-Order scrolls inside its grid on desktop and the dialog on
        // phones. The backdrop and either boundary must not scroll the page.
        const port=mobileSheet.matches?panel:orderBody
        if(e.target===panel||(e.deltaY<0?port.scrollTop<=0:
          port.scrollTop>=port.scrollHeight-port.clientHeight-1))e.preventDefault()
      },{passive:false})
      // A fresh pull from the top of the content can dismiss the sheet.
      // Leave native scrolling, horizontal film swipes and form controls alone.
      let touch,start,pulling=false
      function endTouch(e){
        if(pulling)releaseSheet(e.type==='touchend'?touch.clientY-start.clientY:0)
        touch=start=null
        pulling=false
      }
      panel.addEventListener('touchstart',e=>{
        if(!phone()||e.touches.length!==1)return endTouch(e)
        touch=e.touches[0]
        start=panel.scrollTop<=0&&e.target!==panel&&
          !e.target.closest('.panel-bar,a,button,[role=listbox]')?touch:null
      },{passive:true})
      panel.addEventListener('touchmove',e=>{
        if(!phone()||!e.cancelable||e.touches.length!==1||!touch)return
        const next=e.touches[0],dy=touch.clientY-next.clientY,dx=touch.clientX-next.clientX
        touch=next
        if(start&&!closing){
          const down=next.clientY-start.clientY,side=Math.abs(next.clientX-start.clientX)
          if(!pulling&&(down<0||side>Math.max(5,down)))start=null
          else if(pulling||down>5){
            pulling=true
            e.preventDefault()
            moveSheet(down)
            return
          }
        }
        if(Math.abs(dy)<=Math.abs(dx))return
        const bottom=panel.scrollHeight-panel.clientHeight
        if(e.target===panel||closing||bottom<=0||(dy<0&&panel.scrollTop<=0)||
           (dy>0&&panel.scrollTop>=bottom-1))e.preventDefault()
      },{passive:false})
      panel.addEventListener('touchend',endTouch)
      panel.addEventListener('touchcancel',endTouch)
      // A tab or the handle can start a pull. Only activate it for a tap.
      bar.addEventListener('click',e=>{
        if(!phone()||!e.detail||!dragged)return
        e.preventDefault()
        e.stopPropagation()
      },true)
    }
    bar.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||closing)return
      if(!phone()&&(e.target!==bar||panel.scrollTop>0))return
      dragged=false
      pull=e.clientY
      if(e.target===bar)bar.setPointerCapture(e.pointerId)
    }
    bar.onpointermove=e=>{
      if(pull===null||!e.isPrimary)return
      if(!dragged){
        if(Math.abs(e.clientY-pull)<6)return
        dragged=true
        bar.setPointerCapture(e.pointerId)
      }
      moveSheet(e.clientY-pull)
    }
    bar.onpointerup=bar.onpointercancel=e=>{
      if(pull===null||!e.isPrimary)return
      const dy=e.type==='pointerup'?e.clientY-pull:0
      pull=null
      releaseSheet(dy)
    }
  }
  // Only the chapter picker sets a pace. Hand control back immediately on
  // manual input, another selection or a browser history change.
  let cancelTrip
  function scrollSection(dest){
    cancelTrip?.()
    if(reduce.matches)return dest.scrollIntoView({behavior:'instant'})
    // Let pinned chapters shorten their run before we measure either end.
    // The abort signal restores the layout on arrival and on interruption.
    const input=new AbortController()
    const trip={dest,target:dest,signal:input.signal}
    document.dispatchEvent(new CustomEvent('re27sectiontrip',{detail:trip}))
    const start=scrollY
    const margin=parseFloat(getComputedStyle(trip.target).scrollMarginTop)||0
    const top=trip.top ?? start+trip.target.getBoundingClientRect().top-margin
    const distance=Math.max(0,Math.min(top,document.documentElement.scrollHeight-innerHeight))-start
    if(Math.abs(distance)<1){
      input.abort()
      return window.re27Study?.arrive?.(dest)
    }
    const duration=Math.min(1950,650+290*Math.sqrt(Math.abs(distance)/innerHeight))
    let frame,began
    document.body.classList.toggle('section-trip',true)
    cancelTrip=()=>{
      cancelAnimationFrame(frame)
      input.abort()
      document.body.classList.toggle('section-trip',false)
      cancelTrip=null
    }
    for(const type of ['wheel','touchstart','pointerdown','keydown','popstate','hashchange','pagehide']){
      addEventListener(type,cancelTrip,{capture:true,passive:true,signal:input.signal})
    }
    function step(now){
      began??=now
      const t=reduce.matches?1:Math.min(1,(now-began)/duration)
      const progress=(1-Math.cos(Math.PI*t))/2
      scrollTo({top:start+distance*progress,behavior:'instant'})
      if(t<1)frame=requestAnimationFrame(step)
      else {cancelTrip();window.re27Study?.arrive?.(dest)}
    }
    frame=requestAnimationFrame(step)
  }
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    const key=e.target.closest('.menu-key')
    if(key){
      if(compactMenu?.matches)address('#about',key)
      else show(menu,key)
      return
    }
    const a=e.target.closest('a[href^="#"],button[data-dialog]')
    if(!a)return
    const hash=a.dataset.dialog||a.hash
    const sectionLink=split&&(sections.contains(a)||a===footerTop)
    if(sectionLink)dismissSections()
    if(panels.has(hash)){
      e.preventDefault()
      if(a.hasAttribute('data-edition'))chooseEdition(Number(a.dataset.edition))
      if(current===menu&&studio&&panels.get(hash)===studio){
        menu.classList.add('into-card')
        const key=source
        hide(()=>address(hash,key))
      }else address(hash,a)
      return
    }
    if(!current&&!sectionLink)return
    e.preventDefault()
    const dest=q(hash)
    if(!dest)return
    const navigate=()=>{
      if(history.state?.re27Panel||panels.has(location.hash))history.replaceState(null,'',hash)
      else if(hash!==location.hash)history.pushState(null,'',hash)
      dest.tabIndex=-1
      dest.focus({preventScroll:true})
      if(sectionLink||a.hasAttribute('data-section-link'))scrollSection(dest)
      else dest.scrollIntoView({behavior:reduce.matches?'instant':'smooth'})
    }
    if(sectionLink)navigate()
    else hide(navigate)
  })
  function sync(){
    if(panels.has(location.hash))show(panels.get(location.hash))
    else if(current&&staged(current))hide(null,true)
    else if(current)finish(false)
  }
  addEventListener('popstate',sync)
  addEventListener('hashchange',sync)
  const pictures=all('.edition-pictures > *')
  const variants=all('.choice button')
  const rail=variants.length&&q('#versions')?variants[0].parentElement:null
  let edition=0
  function fitEdition(){
    if(!rail||!panels.get('#order').open)return
    // Ratios stay exact during the sheet's scale animation and preserve
    // the different widths of the three names, even at fractional pixels.
    const track=rail.getBoundingClientRect()
    const item=variants[edition].getBoundingClientRect()
    if(!track.width||!item.width)return
    rail.style.setProperty('--start',(item.left-track.left)/track.width*100+'%')
    rail.style.setProperty('--size',item.width/track.width*100+'%')
    rail.classList.add('tracked')
  }
  function showEdition(i){
    pictures.forEach((picture,n)=>{
      if(rail)picture.setAttribute('aria-hidden',String(n!==i))
      else picture.hidden=n!==i
    })
  }
  if(rail){
    pictures[0].parentElement.classList.add('stacked')
    showEdition(edition)
    for(const picture of pictures)picture.hidden=false
    if(typeof ResizeObserver!=='undefined'){
      const fit=new ResizeObserver(fitEdition)
      for(const button of variants)fit.observe(button)
    }else{
      addEventListener('resize',fitEdition)
      document.fonts?.ready.then(fitEdition)
    }
  }
  async function chooseEdition(i){
    if(!variants[i])return
    edition=i
    variants.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(i===n)))
    if(!rail||!panels.get('#order').open){showEdition(i);return}
    fitEdition()
    // Keep the current image in place while the next one decodes. A late
    // response from a skipped option must never replace a newer selection.
    const photo=pictures[i]
    photo.loading='eager'
    if(photo.decode){
      try{await photo.decode()}catch{if(!photo.naturalWidth)return}
    }
    if(edition===i)showEdition(i)
  }
  variants.forEach((b,i)=>{
    b.onclick=()=>chooseEdition(i)
    b.onkeydown=e=>{
      const dir={ArrowLeft:-1,ArrowRight:1}[e.key]
      if(!dir)return
      e.preventDefault()
      const next=variants[(i+dir+variants.length)%variants.length]
      next.focus({preventScroll:true});next.click()
    }
  })
  sync()
  // A shared demo link plays its entrance once. Reopening and selecting
  // links then behave exactly as on the normal page.
  if(layout&&location.hash==='#menu'){
    history.replaceState(null,'',location.pathname+location.search)
    const key=dock.querySelector('.menu-key')
    const preview=()=>{if(!current&&!location.hash&&scrollY<4)show(menu,key)}
    if(reduce.matches)preview()
    else Promise.allSettled(dock.getAnimations().map(a=>a.finished)).then(preview)
  }
})()
