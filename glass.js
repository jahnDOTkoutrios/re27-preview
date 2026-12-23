;(() => {
  const $=(s,root=document)=>root.querySelector(s)
  const all=(s,root=document)=>Array.from(root.querySelectorAll(s))
  const stage=$('.stage'), sample=$('#sample'), mock=$('#mock')
  const {materials,menus,buttons,detail,chapters}=JSON.parse($('#study-data').textContent)
  const films=all('.film'), inputs=all('input[type=range]')
  const clamp=(x,a,b)=>Math.min(Math.max(x,a),b)
  const wrap=(index,count)=>((index%count)+count)%count
  const two=n=>String(n).padStart(2,'0')
  const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const start=new URLSearchParams(location.hash.slice(1))
  const query=new URLSearchParams()
  const focused=stage.hasAttribute('data-smoked')
  const titleModes=all('[data-title]')
  const setting=(key,i,count,base)=>read(Number(start.get(key)?.split('.')[i]),count,base)
  let buttonStudy=!focused&&start.get('view')==='buttons'
  const buttonIndices=(start.get('tests')||'').split('.').map(Number)
  const read=(value,count,base=0)=>Number.isInteger(value)&&value>=0&&value<count?value:base
  let power=read(Number(start.get('power')??85),101,85),expanded=false
  const preset=n=>materials[n].slice(1)
  function restore(key,initial){
    const [p,m,...values]=(start.get(key)||'').split('.').map(v=>v?Number(v):NaN)
    const material=read(p,materials.length,initial)
    const i=key==='b'?1:0
    return {material,button:read(buttonIndices[i],buttons.length),menu:read(m,menus.length,focused&&!i?2:0),
      title:setting('titles',i,titleModes.length,i?3:0),light:setting('light',i,2,1-i),
      values:values.length===inputs.length&&values.every(x=>read(x,101,-1)>=0)?values:preset(material)}
  }
  const banks=[restore('a',0),restore('b',focused?0:1)]
  let bank=start.get('show')==='b'?1:0
  let film=read(Number(start.get('scene')??(focused?2:0)),films.length), playing=!motion.matches&&!navigator.connection?.saveData
  let noticeId, mode='',kind='',edition=read(Number(start.get('edition')),3),slot=0,pop,focus=false,dx=0,dy=0
  const current=()=>banks[bank]
  const optics=window.createGlassOptics(stage,$('img',films[film]))
  const announce=text=>{
    clearTimeout(noticeId)
    const el=$('#notice')
    el.textContent=text
    el.classList.add('on')
    noticeId=setTimeout(()=>el.classList.remove('on'),1900)
  }
  function updateLink(){
    for(const [i,{material,menu,values}] of banks.entries()){
      const custom=values.some((v,k)=>v!==materials[material][k+1])
      query.set(i?'b':'a',[material,menu,...(custom?values:[])].join('.'))
    }
    query.set('show',bank?'b':'a')
    query.set('scene',film)
    if(focused){
      query.set('titles',banks.map(b=>b.title).join('.'))
      query.set('light',banks.map(b=>b.light).join('.'))
    }else query.set('tests',banks.map(b=>b.button).join('.'))
    if(buttonStudy)query.set('view','buttons')
    else query.delete('view')
    for(const [key,value] of Object.entries({open:mode,edition:edition||'',power:power===85?'':String(power),reveal:kind==='action'&&expanded?'1':''})){
      if(value)query.set(key,value)
      else query.delete(key)
    }
    const hash='#'+query
    if(location.hash!==hash)history.replaceState(null,'',hash)
  }

  // Use the very same decoded film for the screen and for the glass.
  function showPlay(){
    for(const b of all('[data-slice]',mock)){
      const active=Number(b.dataset.slice)===film
      b.setAttribute('aria-pressed',active)
      b.setAttribute('aria-label',active?(playing?'Pause gallery':'Play gallery'):'Show '+chapters[b.dataset.slice])
    }
    $('#play').classList.toggle('paused',!playing)
    $('#play').setAttribute('aria-label',playing?'Pause film':'Play film')
  }
  function playback(){
    const layer=films[film], video=$('video',layer)
    if(!video.hasAttribute('src')&&playing)video.src=video.dataset.src
    if(!playing||document.hidden)video.pause()
    else video.play().catch(err=>{
      if(layer===films[film]&&err.name!=='AbortError'){
        playing=false
        showPlay()
      }
    })
    showPlay()
  }
  for(const layer of films){
    const video=$('video',layer)
    video.addEventListener('playing',()=>{
      if(layer!==films[film])return video.pause()
      layer.classList.add('played')
      optics.setSource(video)
    })
    video.addEventListener('error',()=>{
      layer.classList.remove('played')
      if(layer===films[film]){
        playing=false
        showPlay()
        optics.setSource($('img',layer))
        announce('Film unavailable. Showing a still.')
      }
    })
  }
  function setFilm(index){
    film=index
    films.forEach((layer,i)=>{
      const active=i===film
      layer.classList.toggle('current',active)
      if(!active)$('video',layer).pause()
      $(`[data-film="${i}"]`).setAttribute('aria-pressed',active)
    })
    const view=films[film]
    optics.setSource($(view.classList.contains('played')?'video':'img',view))
    playback()
    updateLink()
    updateChapter()
  }
  $('#play').onclick=()=>{playing=!playing;playback()}
  document.addEventListener('visibilitychange',playback)
  motion.addEventListener('change',()=>{if(motion.matches){playing=false;playback()}})
  all('[data-film]').forEach((btn,i)=>btn.onclick=()=>setFilm(i))
  const btn=(action,label,cls,content,extra='')=>`<button data-action="${action}" aria-label="${label}" class="${cls}" ${extra}>${content}</button>`
  const close=(surface=false)=>btn('close','Close menu','x',icon('close'),surface?'data-glass':'')
  const top=label=>`<div class="menu-top"><strong>${label}</strong>${close()}</div>`
  const order=(args='',inside='Pre-Order')=>btn('order','Pre-Order','order',inside,args)
  const trigger=(inside,extra='',attr='')=>btn('open','Open menu','trigger '+extra,inside,attr+' aria-expanded="false"')
  const positions=[['0','-6em'],['6.55em','-2.06em'],['6.55em','2.06em'],['0','6em'],['-6.55em','2.06em'],['-6.55em','-2.06em']]
  const arrangement=[4,0,3,2,1,5]
  function chapterButton(index,i){
    const title=chapters[index]||'Pre-Order'
    const action=index===5?'order':'scene'
    const special=focused?kind!=='join'&&mode!=='picker':kind==='split'||kind==='orbit'
    const [x,y]=positions[i]
    const style=`--i:${i};--x:${x};--y:${y};--side:${i%2?-1:1};--row:${1-Math.floor(i/2)}`
    const label=kind==='index'?`<small>${two(i+1)}</small>${title}`:kind==='reel'?`<span>${title}</span>${icon('next')}`:title
    return btn(action,title,'item',label,`data-chapter="${index}" style="${style}" ${special?'data-glass':''}`)
  }
  function face(){
    const name='<span class="chapter-name"></span>'
    if(focused){
      const title=[
        `<span class="fixed-title" data-glass>${name}</span>`,
        btn('next','Next chapter','advance',name+'<small></small>','data-glass'),
        btn('picker','Choose chapter','pick-title',name+icon('spin'),'data-glass aria-expanded="false"'),
        trigger(name+icon('down'),'','data-glass')
      ][current().title]
      return trigger(icon('bars'),'solo-key','data-glass')+title+order('data-glass')
    }
    switch(kind){
      case 'split':return trigger(icon('bars'),'solo-key','data-glass')+trigger(name+icon('down'),'','data-glass')+order('data-glass')
      case 'orbit':return trigger(icon('plus'),'solo-key','data-glass')+order('data-glass','Pre-Order '+icon('external'))
      case 'index':return trigger(icon('grid')+name)+order('data-glass="inset"')
      case 'ribbon':return trigger(name+icon('down'))+order('data-glass="inset"')
      case 'reel':return trigger(icon('spin')+name)+order('data-glass="inset"')
      default:return trigger(icon('bars')+name)+order('data-glass="inset"')
    }
  }
  function inside(){
    if(focused&&mode==='picker')return ['chapter-list',`<div class="surface" data-glass></div>${top('Chapters')}<div class="menu-grid">${arrangement.slice(0,-1).map(chapterButton).join('')}</div>`]
    const items=arrangement.map(chapterButton).join('')
    if(focused&&kind==='join')return ['joined',`<div class="surface" data-glass></div>${top('iiode Re27')}<div class="menu-grid">${items}</div>`]
    if(focused&&kind!=='split')return ['spread '+kind,items+close(true)]
    switch(kind){
      case 'split':return ['spread',items+close(true)]
      case 'orbit':return ['orbit',items+close(true)]
      case 'index':return ['index',top('iiode')+items]
      case 'ribbon':return ['ribbon',items+close()]
      case 'reel':return ['reel',top('Re27')+`<div class="reel-wheel">${items}</div><span class="legend">Scroll or drag to select</span>`]
      default:return ['inset-panel',top('iiode Re27')+`<div class="menu-grid">${items}</div>`]
    }
  }
  function wheel(step=0){
    slot=wrap(slot+step,arrangement.length)
    all('.reel-wheel button',mock).forEach((el,i)=>{
      const line=wrap(i-slot+3,6)-3
      el.style.setProperty('--slot',line)
      el.style.setProperty('--size',line ? .86 : 1)
      el.style.setProperty('--alpha',Math.abs(line)>1?0:line ? .55 : 1)
      el.setAttribute('aria-current',!line)
      el.inert=Math.abs(line)>1
      el.tabIndex=el.inert?-1:0
      $('svg',el).style.visibility=line?'hidden':'visible'
    })
  }
  function updateChapter(){
    all('.chapter-name',mock).forEach(el=>{
      const animated=focused&&el.textContent&&el.textContent!==chapters[film]&&!motion.matches&&!mode
      const previous=animated?el.offsetWidth:0
      el.textContent=chapters[film]
      if(animated){
        el.getAnimations().forEach(a=>a.cancel())
        el.animate([{width:previous+'px',opacity:0,translate:'0 .24em'},{width:el.offsetWidth+'px',opacity:1,translate:'0 0'}],
          {duration:420,easing:'cubic-bezier(.22,.82,.18,1)'})
      }
    })
    all('[data-chapter]',mock).forEach(el=>el.setAttribute('aria-current',Number(el.dataset.chapter)===film))
    slot=arrangement.indexOf(film)
    const advance=$('.advance',mock)
    if(advance){
      $('small',advance).textContent=two(slot+1)
      advance.setAttribute('aria-label',chapters[film]+', next chapter '+chapters[arrangement[(slot+1)%chapters.length]])
    }
    if(kind==='reel')wheel()
    fit()
  }
  function updateEdition(step=0){
    const images=all('.edition img',mock)
    edition=wrap(edition+step,images.length)
    images.forEach((el,i)=>el.hidden=i!==edition)
    $('.edition-name',mock).textContent=images[edition].alt
    updateLink()
  }
  const resize=new ResizeObserver(()=>fit())
  function fit(){
    if(buttonStudy){
      if($('.selector',mock))selectEdition()
      return
    }
    const el=$(mode?'.interior':'.face',mock)
    if(!el)return
    const shell=$('.shell',mock)
    if(focused)anchors()
    shell.style.width=el.offsetWidth+'px'
    shell.style.height=el.offsetHeight+'px'
  }
  // Map each destination back to one of the three resting centres.
  // The same geometry drives the reverse trip, even after a chapter change.
  function anchors(){
    const panel=$('.interior',mock),face=$('.face',mock)
    if(!panel.matches('.lift,.rail,.fold,.joined,.chapter-list'))return
    const keys=[...face.children]
    const destinations=all('.item,.x',panel)
    const origins=destinations.map((el,i)=>{
      let col=1
      if(!el.matches('.x')&&panel.matches('.lift,.rail'))col=panel.matches('.lift')?i%3:Math.floor(i/2)
      const key=keys[col]
      return [el,key.offsetLeft+(key.offsetWidth-face.offsetWidth)/2-(el.offsetLeft+(el.offsetWidth-panel.offsetWidth)/2),
        (panel.offsetHeight-el.offsetHeight)/2-el.offsetTop]
    })
    for(const [el,x,y] of origins){
      el.style.setProperty('--start-x',x+'px')
      el.style.setProperty('--start-y',y+'px')
    }
    const title=keys[1]
    panel.style.setProperty('--sx',title.offsetWidth/panel.offsetWidth)
    panel.style.setProperty('--sy',title.offsetHeight/panel.offsetHeight)
    panel.style.setProperty('--shift',title.offsetLeft+(title.offsetWidth-face.offsetWidth)/2+'px')
  }
  // Four standalone controls test the same finish with different edge radii,
  // continuous tracking, small specular highlights and a moving inset.
  const editions=all('img',$('#products').content).map(img=>img.alt)
  function setPower(){
    const value=$('.dimmer input',mock)
    power=Number(value.value)
    value.setAttribute('aria-valuetext',power+'%')
    $('.dimmer output',mock).value=power+'%'
    stage.style.setProperty('--power',.18+.82*power/100)
    mock.style.setProperty('--lit',power+'%')
  }
  function selectEdition(){
    const holder=$('.selector',mock)
    const keys=all('button',holder)
    keys.forEach((key,i)=>key.setAttribute('aria-pressed',i===edition))
    holder.style.setProperty('--x',keys[edition].offsetLeft+'px')
    holder.style.setProperty('--w',keys[edition].offsetWidth+'px')
  }
  function mountButton(){
    kind=buttons[current().button][0]
    sample.dataset.kind=kind
    sample.classList.remove('open','ordering')
    switch(kind){
      case 'dimmer':
        mock.innerHTML=`<div class="dimmer" data-glass><div class="fill"></div>${icon('sun')}<output></output>
          <input type="range" min="0" max="100" aria-label="Brightness" value="${power}"></div>`
        $('.dimmer input',mock).onchange=updateLink
        $('.dimmer input',mock).oninput=setPower
        setPower()
        break
      case 'selector':
        mock.innerHTML=`<div class="selector" data-glass><i data-glass="inset"></i>${editions.map((label,i)=>btn('edition',label,'',label,'data-index="'+i+'"')).join('')}</div>`
        resize.observe($('.selector',mock))
        selectEdition()
        break
      case 'gallery':
        mock.innerHTML=`<div class="gallery" data-glass>${chapters.map((name,i)=>btn('slice',name,'','<i></i>','data-slice="'+i+'"')).join('')}</div>`
        showPlay()
        break
      case 'action':
        expanded=false
        mock.innerHTML=btn('reveal',detail[0],'reveal',`<span>${detail[0]}</span><i>${icon('plus')}</i>`,'data-glass aria-expanded="false"')
        break
    }
    optics.draw()
  }
  function buttonClick(el){
    switch(el.dataset.action){
      case 'edition':edition=Number(el.dataset.index);selectEdition();break
      case 'slice':{
        const index=Number(el.dataset.slice)
        if(index===film)$('#play').click()
        else setFilm(index)
        break
      }
      case 'reveal':{
        expanded=!expanded
        el.setAttribute('aria-expanded',expanded)
        const copy=expanded?detail[1]:detail[0]
        el.setAttribute('aria-label',copy)
        $('span',el).textContent=copy
        if(!motion.matches)$('span',el).animate([{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:320})
        break
      }
    }
  }
  for(const el of all('[data-study]'))el.onclick=()=>{
    hidePop()
    if(mode)setMode('',false)
    buttonStudy=el.dataset.study==='buttons'
    refresh()
  }
  function layout(){
    sample.setAttribute('aria-label',buttonStudy?'Interactive buttons':'Interactive menu')
    resize.disconnect()
    stage.style.removeProperty('--power')
    if(buttonStudy)return mountButton()
    if(focused)sample.dataset.title=current().title
    kind=menus[current().menu][0]
    sample.dataset.kind=kind
    const [cls,content]=inside()
    mock.innerHTML=`<div class="shell"><div class="face">${face()}</div><div class="interior ${cls}" inert>${content}</div></div>`
    resize.observe($('.face',mock))
    resize.observe($('.interior',mock))
    updateChapter()
    setMode(mode,false)
  }
  function setMode(next,returnFocus=true){
    if(buttonStudy)return
    const old=mode
    mode=next
    if(next&&!old){
      hidePop()
      center()
    }
    const shell=$('.shell',mock),front=$('.face',mock)
    sample.classList.toggle('open',!!next)
    sample.classList.toggle('ordering',next==='order')
    shell.toggleAttribute('data-glass',!focused&&(next==='order'||!['split','orbit'].includes(kind)))
    let panel=$('.interior',mock)
    if(next==='order'){
      panel.className='interior order-card'
      panel.innerHTML=(focused?'<div class="surface" data-glass></div>':'')+top('Pre-Order')+`<div class="edition">${btn('back','Previous edition','',icon('prev'))}${btn('forward','Next edition','',icon('next'))}</div><span class="edition-name"></span>`
      const fragment=$('#products').content.cloneNode(true)
      $('.edition',panel).insertBefore(fragment,$('[data-action=forward]',panel))
      panel.append($('a',panel))
      updateEdition()
    }else if(focused){
      // Keep departing content mounted through the closing transition.
      if(next&&(panel.classList.contains('order-card')||panel.classList.contains('chapter-list')!==(next==='picker'))){
        const [cls,html]=inside()
        panel.className='interior '+cls
        panel.innerHTML=html
        updateChapter()
        void panel.offsetHeight
      }
    }else if(old==='order'){
      const [cls,html]=inside()
      const refresh=()=>{
        if(mode==='order'||!panel.isConnected)return
        panel.className='interior '+cls
        panel.innerHTML=html
        updateChapter()
      }
      if(next)refresh()
      else setTimeout(refresh,motion.matches?0:175)
    }
    if(next==='menu'&&kind==='reel'){slot=arrangement.indexOf(film);wheel()}
    front.inert=!!next
    front.setAttribute('aria-hidden',!!next)
    panel.inert=!next
    all('.trigger',front).forEach(el=>el.setAttribute('aria-expanded',next==='menu'))
    $('.pick-title',front)?.setAttribute('aria-expanded',next==='picker')
    if(next==='menu'&&panel.classList.contains('order-card')){
      const [cls,html]=inside()
      panel.className='interior '+cls
      panel.innerHTML=html
      updateChapter()
    }
    if(returnFocus&&lastKey){
      $(next?'.x':old==='order'?'.face .order':old==='picker'?'.face .pick-title':'.face .trigger',mock)?.focus({preventScroll:true})
    }
    fit()
    optics.draw()
    updateLink()
  }
  let lastKey=false,gesture=null,blockedClick=false,wheelTime=0
  function place(x,y){
    const size=sample.getBoundingClientRect(), width=stage.clientWidth,height=stage.clientHeight
    const maxX=Math.max(0,(width-size.width)/2-14)
    const cy=height*(matchMedia('(max-width:700px)').matches ? .44 : .48)
    const top=72+size.height/2-cy, low=height-cy-size.height/2-(width<=700?153:112)
    dx=clamp(x,-maxX,maxX);dy=clamp(y,Math.min(0,top),Math.max(0,low))
    sample.style.setProperty('--dx',dx+'px')
    sample.style.setProperty('--dy',dy+'px')
  }
  function center(){place(0,0)}
  sample.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||e.target.matches('input'))return
    blockedClick=false
    const reel=e.target.closest('.reel-wheel')
    if(!reel&&(mode||focus||pop))return
    const target=e.target.closest('button')||sample
    target.setPointerCapture(e.pointerId)
    gesture={x:e.clientX,y:e.clientY,id:e.pointerId,dx,dy,reel,steps:0}
  })
  sample.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId)return
    const {x,y,reel}=gesture
    if(!blockedClick&&Math.hypot(e.clientX-x,e.clientY-y)<7)return
    if(!blockedClick){
      sample.classList.add('moving','moved')
      blockedClick=true
    }
    if(reel){
      const shift=Math.round((y-e.clientY)/44)
      if(shift!==gesture.steps){wheel(shift-gesture.steps);gesture.steps=shift}
    }else place(gesture.dx+e.clientX-x,gesture.dy+e.clientY-y)
  })
  function endDrag(e){
    if(!gesture||gesture.id!==e.pointerId)return
    gesture=null
    sample.classList.remove('moving')
    if(!blockedClick)return
    setTimeout(()=>blockedClick=false,0)
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])sample.addEventListener(event,endDrag)
  mock.addEventListener('wheel',e=>{
    if(!e.target.closest('.reel-wheel')||Math.abs(e.deltaY)<1)return
    e.preventDefault()
    if(e.timeStamp-wheelTime>125){wheel(Math.sign(e.deltaY));wheelTime=e.timeStamp}
  },{passive:false})
  mock.addEventListener('click',e=>{
    const el=e.target.closest('[data-action]')
    if(!el||blockedClick)return
    if(buttonStudy){buttonClick(el);updateLink();return}
    switch(el.dataset.action){
      case 'open':setMode('menu');break
      case 'next':setFilm(arrangement[(slot+1)%chapters.length]);break
      case 'picker':setMode('picker');break
      case 'order':setMode('order');break
      case 'back':updateEdition(-1);break
      case 'forward':updateEdition(1);break
      case 'close':setMode('');break
      case 'scene':setFilm(Number(el.dataset.chapter));setMode('');break
    }
  })
  function hidePop(){
    if(!pop)return
    pop.inert=true
    $('[aria-controls="'+pop.id+'"]').setAttribute('aria-expanded','false')
    stage.classList.remove('editing')
    pop=null
  }
  function togglePop(id){
    const before=pop
    hidePop()
    const el=$('#'+id)
    if(before===el)return
    if(mode)setMode('',false)
    center()
    pop=el
    pop.inert=false
    $('[aria-controls="'+id+'"]').setAttribute('aria-expanded','true')
    stage.classList.toggle('editing',id==='settings')
    if(lastKey)$('[aria-pressed=true],input',el)?.focus({preventScroll:true})
  }
  function renderGlass(){
    const {material,values}=current()
    if(focused){
      stage.dataset.finish=material
      stage.dataset.skylight=current().light?'on':'off'
      $('#skylight').setAttribute('aria-pressed',!!current().light)
    }
    const parameters={}
    inputs.forEach((el,i)=>{
      parameters[el.name]=values[i]/100
      el.value=values[i]
      el.style.setProperty('--v',values[i]+'%')
      el.nextElementSibling.value=values[i]
    })
    const {frost,tint,rim,milk}=parameters
    sample.classList.toggle('pale',milk>=.54)
    sample.style.setProperty('--matte',milk>=.54?`rgb(246 247 250 / ${milk})`:`rgb(0 0 0 / ${Math.max(.29,tint)})`)
    sample.style.setProperty('--blur',frost*frost*44+'px')
    sample.style.setProperty('--shine',rim)
    optics.setMaterial(parameters)
    $('#material .pick-name').classList.toggle('custom',values.some((v,i)=>v!==materials[material][i+1]))
  }
  function refresh(){
    $('#menu').hidden=buttonStudy
    $('#button').hidden=!buttonStudy
    all('[data-study]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.study===(buttonStudy?'buttons':'menus')))
    for(const [id,items,n] of [['material',materials,0],['menu',menus,1],['button',buttons,1]]){
      const idx=current()[id], root=$('#'+id)
      $('.pick-name span',root).textContent=items[idx][n]
      $('.count',root).textContent=two(idx+1)+' / '+two(items.length)
      all('[data-pick]',root).forEach((el,i)=>el.setAttribute('aria-pressed',i===idx))
    }
    all('[data-bank]').forEach((el,i)=>el.setAttribute('aria-pressed',i===bank))
    $('.banks').classList.toggle('second',bank===1)
    renderGlass()
    titleModes.forEach((el,i)=>el.setAttribute('aria-pressed',current().title===i))
    if(kind!==(buttonStudy?buttons[current().button]:menus[current().menu])[0]||
       (focused&&sample.dataset.title!==String(current().title))){
      if(mode==='picker'&&current().title!==2)mode=''
      center()
      layout()
      if(!motion.matches)mock.animate([{opacity:0,transform:'translateY(8px) scale(.965)'},{opacity:1,transform:'none'}],{duration:340,easing:'cubic-bezier(.2,.8,.2,1)'})
    }
    updateLink()
  }
  function choose(id,index){
    const state=current()
    state[id]=wrap(index,id==='material'?materials.length:id==='button'?buttons.length:menus.length)
    if(id==='material')state.values=preset(state.material)
    hidePop()
    refresh()
  }
  for(const root of all('.picker')){
    const id=root.id
    const key=$('.pick-name',root)
    key.onclick=()=>togglePop(id+'-list')
    for(const el of all('[data-step]',root))el.onclick=()=>choose(id,current()[id]+Number(el.dataset.step))
    all('[data-pick]',root).forEach((el,i)=>el.onclick=()=>{
      choose(id,i)
      if(lastKey)key.focus()
    })
  }
  all('[data-bank]').forEach((el,i)=>el.onclick=()=>{bank=i;refresh()})
  titleModes.forEach((el,i)=>el.onclick=()=>{
    hidePop()
    if(mode)setMode('',false)
    current().title=i
    refresh()
  })
  if(focused)$('#skylight').onclick=()=>{
    current().light=1-current().light
    renderGlass()
    updateLink()
    announce(current().light?'Film light on':'Film light off')
  }
  $('#adjust').onclick=()=>togglePop('settings')
  $('#done').onclick=()=>{hidePop();if(lastKey)$('#adjust').focus()}
  $('#reset').onclick=()=>{current().values=preset(current().material);renderGlass();updateLink()}
  inputs.forEach((el,i)=>{
    el.oninput=()=>{current().values[i]=Number(el.value);renderGlass()}
    el.onchange=updateLink
  })
  function context(){
    hidePop()
    center()
    if(mode)setMode('',false)
    focus=!focus
    stage.classList.toggle('context',focus)
    $('#focus').setAttribute('aria-pressed',focus)
    $('#focus').setAttribute('aria-label',focus?'Exit context':'In context')
    $('#focus').title=focus?'Back to studies (F)':'Preview at actual size (F)'
    for(const el of all('h1,.view-switch,#copy,#skylight,footer,.reels'))el.inert=focus
    fit()
    if(focus)announce(matchMedia('(pointer:coarse)').matches?'Swipe to change scenes':'Scroll to change scenes')
  }
  // Try section label changes in place without leaving the experiment.
  let startY=null,lastChange=-Infinity
  const onFilm=e=>focus&&!mode&&!e.target.closest('#sample,header')
  stage.addEventListener('wheel',e=>{
    if(!onFilm(e)||Math.abs(e.deltaY)<6||e.ctrlKey)return
    if(e.timeStamp-lastChange>540){
      setFilm(wrap(film+Math.sign(e.deltaY),films.length))
      lastChange=e.timeStamp
    }
  },{passive:true})
  stage.addEventListener('pointerdown',e=>{startY=onFilm(e)&&e.isPrimary?e.clientY:null})
  stage.addEventListener('pointerup',e=>{
    if(startY!==null&&onFilm(e)&&Math.abs(startY-e.clientY)>42)setFilm(wrap(film+Math.sign(startY-e.clientY),films.length))
    startY=null
  })
  $('#focus').onclick=context
  $('#copy').onclick=async()=>{
    updateLink()
    try{await navigator.clipboard.writeText(location.href);announce('Link copied')}
    catch{
      const field=$('#manual-link')
      field.hidden=false;field.value=location.href;field.select()
      field.onblur=()=>field.hidden=true
    }
  }
  document.addEventListener('pointerdown',e=>{
    lastKey=false
    if(pop&&!e.target.closest('footer'))hidePop()
    if(mode&&!e.target.closest('#sample,footer,.reels,header'))setMode('',false)
  },true)
  document.addEventListener('keydown',e=>{
    lastKey=true
    if(e.altKey||e.metaKey||e.ctrlKey)return
    const k=e.key.toLowerCase()
    if(k==='escape'){
      if(pop){const key=$('[aria-controls="'+pop.id+'"]');hidePop();key.focus()}
      else if(mode)setMode('')
      else if(focus)context()
      else if(!$('#manual-link').hidden)$('#manual-link').blur()
      else center()
      return
    }
    if(e.target.matches('input'))return
    if(k===' '&&!e.target.closest('button,a')){e.preventDefault();$('#play').click();return}
    if(k==='f')return context()
    if(k==='a'||k==='b'){bank=k==='a'?0:1;refresh();return}
    if(k==='m'&&!pop)return setMode(mode?'':'menu')
    if(k==='enter'&&kind==='reel'&&mode==='menu'&&!e.target.closest('button,a'))return $('.reel-wheel [aria-current=true]').click()
    const step=['arrowright','arrowdown'].includes(k)?1:['arrowleft','arrowup'].includes(k)?-1:0
    if(!step)return
    e.preventDefault()
    if(mode==='order')return updateEdition(step)
    if(kind==='reel'&&mode==='menu')return wheel(step)
    if(pop?.matches('.choices')){
      const buttons=all('button',pop)
      buttons[wrap(buttons.indexOf(document.activeElement)+step,buttons.length)].focus()
      return
    }
    const id=(k==='arrowleft'||k==='arrowright')?'material':buttonStudy?'button':'menu'
    choose(id,current()[id]+step)
  })
  window.addEventListener('resize',()=>{center();fit()})
  document.fonts.ready.then(fit)
  refresh()
  setFilm(film)
  if(!buttonStudy&&['order','menu'].includes(start.get('open')))setMode(start.get('open'),false)
  if(focused&&current().title===2&&start.get('open')==='picker')setMode('picker',false)
  if(kind==='action'&&start.get('reveal')==='1')$('.reveal',mock).click()
  const updateRenderer=()=>{
    const basic=!stage.classList.contains('has-optics')
    $('.fallback').hidden=!basic
    if(focused){
      $('#skylight').disabled=basic
      $('#skylight').title=basic?'Film light requires WebGL':'Let the film above each button light its rim'
    }
    inputs.forEach(el=>el.disabled=basic&&!['milk','frost','tint','rim'].includes(el.name))
  }
  new MutationObserver(updateRenderer).observe(stage,{attributeFilter:['class']})
  updateRenderer()
})()
