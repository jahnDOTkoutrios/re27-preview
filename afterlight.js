(() => {
  const stage = document.querySelector('.stage')
  const canvas = stage.querySelector('canvas')
  const toggle = document.querySelector('.toggle')
  const scale = document.querySelector('.scale')
  const next = document.querySelector('.next')
  const range = document.querySelector('.scale input')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const saveData = navigator.connection?.saveData
  const shots = [...stage.querySelectorAll('figure')].map(el => ({
    el, name: el.dataset.name, source: el.dataset.source.split(',').map(Number),
    image: el.querySelector('img'), video: el.querySelector('video')
  }))

  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D fromShot, toShot;
    uniform vec2 crop, focusA, focusB;
    uniform vec3 loupe;
    uniform float progress, startUp, scene, clock, pixel;
    const float PI = 3.14159265;
    const vec2 frame = vec2(1.77777778,1.);
    const vec3 gold = vec3(1.,.49,.16);

    // Coordinates in picture heights, with the optical axis as origin.
    vec3 readLight(sampler2D src,vec2 p) {
      vec2 tc = p/frame+.5;
      vec3 c = texture2D(src,tc).rgb;
      vec2 border = max(abs(tc-.5)-.498,0.);
      return c*c*(1.-smoothstep(.002,.065,length(border)));
    }
    vec3 spectrum(sampler2D src,vec2 p,vec2 separation) {
      return vec3(readLight(src,p+separation).r,readLight(src,p).g,readLight(src,p-separation).b);
    }
    float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
    vec2 turn(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    float soft(float x){return exp(-x*x);}
    float randomAt(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    float motes(vec2 p,float n) {
      vec2 grid=p*n+clock*vec2(.09,.17);
      vec2 cell=floor(grid);
      float seed=randomAt(cell);
      vec2 drift=vec2(sin(clock*.4+seed*63.),cos(clock*.26+cell.x));
      vec2 q=fract(grid)-.5-.31*drift;
      return soft(length(q)/(.009+.033*seed))*seed*seed;
    }
    // Keep a cool bounce on the far edge of each flute. The small bright
    // return travels around the lip as the virtual light crosses the lens.
    vec3 glint(vec2 v,float r,float sweep,float width) {
      float cam=dot(v,vec2(cos(sweep),sin(sweep)));
      float a=soft((1.-cam)*5.);
      float b=soft((1.+cam)*2.8);
      vec3 colour=vec3(1.,.85,.63)*(.025+1.3*a)+vec3(.36,.68,1.)*b*.49;
      return colour*(soft((r-.994)/width)+.23*soft((r-.963)/(.66*width))+.09*soft((r-.98)/.07));
    }
    // Light travels from the bare bulb down to the bloom. Resolve the
    // brightest petals first, then move from the wide shot into the macro.
    vec3 bloom(vec2 p,vec2 a,vec2 b,vec2 offA,vec2 offB,float t,float pulse) {
      vec2 flower=vec2(.009,.469-.5);
      vec2 centre=mix(flower-offA,b-offB,smoothstep(.09,.93,t));
      vec2 q=p-centre;
      float radius=length(q);
      float zoom=exp(-2.66*t*t);
      vec2 delta=q*zoom;
      vec2 beam=flower+delta-a;
      float breadth=.021+max(beam.y,0.)*.62;
      float shaft=soft(beam.x/breadth)*smoothstep(-.01,.06,beam.y);
      float travel=1.-smoothstep(-.13,.13,beam.y+.16-1.34*startUp);
      float spot=exp(-length(beam)*17.);
      float rays=1.+.08*cos(47.*atan(beam.x,abs(beam.y)+.02)+t*.3);
      float scatter=shaft*travel*exp(-max(0.,beam.y)*3.)*rays;
      vec3 wide=readLight(fromShot,flower+delta);
      float heat=pulse*pulse;
      float lift=sin(PI*startUp);
      wide*=mix(.0003,1.,smoothstep(0.,.42,startUp)*mix(travel,1.,startUp));
      wide+=gold*((.022*scatter+.22*spot)*(heat+lift)+.22*scatter*motes(delta,14.)*(heat+lift));
      vec2 macro=turn(q*(1.+1.42*(1.-t)*(1.-t)),.21*(1.-t));
      vec3 petals=spectrum(toShot,b+macro,.012*heat*q);
      float order=radius*.39-.17*sqrt(luma(petals));
      float wake=smoothstep(.31+order,min(.66+order,.96),t);
      float flame=soft((t-.50-order)*7.);
      petals*=1.+2.9*heat*exp(-radius*4.);
      return mix(wide,petals,wake)+gold*flame*(.042+min(.44,luma(petals)))*exp(-radius*5.);
    }

    // Thirty sectors follow the photographed optic. Across each groove
    // the ray changes direction, then folds back at the polished shoulder.
    vec3 prism(vec2 p,vec2 a,vec2 b,vec2 offA,vec2 offB,float t,float pulse) {
      float heat=pulse*pulse;
      vec2 centre=mix(a-offA,b-offB,smoothstep(.36,1.,t));
      vec2 q=p-centre;
      vec2 glass=q/(1.+.068*heat);
      vec2 ellipse=(glass+vec2(.004,.026))/vec2(.393,.382);
      float r=length(ellipse);
      vec2 n=ellipse/max(.001,r);
      vec2 tangent=vec2(-n.y,n.x);
      float theta=atan(ellipse.y,ellipse.x+.00001);
      float inside=1.-smoothstep(.977,1.006,r);
      float shift=(1.-t)*(.58-.43*smoothstep(.05,.98,r));
      float angle=30.*(theta+shift)+2.14;
      float flank=sin(angle);
      float groove=.5+.5*cos(angle);
      float bevel=pow(groove,6.);
      float clear=inside*smoothstep(.035,.25,r);
      float power=heat*clear;
      vec2 bend=tangent*(.084*flank+.013*sin(angle*2.))+n*(.091*groove-.055);
      vec2 ray=turn(q*(1.-.19*heat),shift*heat)+power*bend;
      vec3 petals=spectrum(fromShot,a+ray,power*(bend*.085+n*.0016));
      vec3 optic=readLight(toShot,b+glass);
      float facing=dot(n,vec2(cos(6.*t),sin(6.*t)));
      float flash=soft((r-.04-1.29*t)*6.);
      float fire=bevel*(.045+.48*flash+.3*pow(abs(facing),6.));
      vec3 facet=mix(vec3(.36,.63,1.),vec3(1.,.69,.32),.5+.5*facing);
      vec3 reflections=power*facet*fire+heat*glint(n,r,6.*t,max(.004,pixel*3.8));
      vec3 refracted=petals*(.51+1.36*groove)+optic*(.21+.38*flank*flank);
      refracted+=gold*(.34*soft(r*7.)+.035*flash);
      // Hold a complete third image between flower and clear lens.
      vec3 middle=mix(petals*.28,refracted,inside);
      float spread=.12*(r-.5)-.06*groove*clear;
      vec3 take=mix(petals,middle,smoothstep(.07,.42+spread,t));
      float develop=smoothstep(.53,.95,t);
      vec3 printLight=optic*mix(inside,1.,develop);
      return mix(take,printLight,smoothstep(.52,.97,t))+reflections;
    }
    // Tilt the lens into the ellipse below the shade. Vertical pleats
    // pick up light in succession as the bulb settles into its socket.
    vec3 shade(vec2 p,vec2 a,vec2 b,vec2 offA,vec2 offB,float t,float pulse) {
      float angle=smoothstep(.018,.535,t);
      vec2 axis=b+vec2(0.,.054);
      vec2 centre=mix(a-offA,axis-offB,angle);
      vec2 q=p-centre;
      vec2 shrink=mix(vec2(1.),vec2(.534,.245),angle);
      vec2 g=q/shrink;
      vec2 oval=(g+vec2(.004,.026))/vec2(.393,.382);
      float r=length(oval);
      vec2 n=oval/max(r,.001);
      float hold=1.-smoothstep(.981,1.012,r);
      vec3 optic=readLight(fromShot,a+g);
      vec2 printPos=(p+offB-axis)*(.76+.24*angle);
      float arc=atan(printPos.x,1.01+printPos.y);
      float fold=.5+.5*cos(20.*arc);
      vec3 fabric=readLight(toShot,axis+printPos+vec2(.004*sin(20.*arc)*pulse,0.));
      float wave=t+.21*printPos.y-.16*abs(printPos.x)+.04*fold;
      float pool=soft(length(q*vec2(1.,2.))*4.);
      float open=smoothstep(.24,.64,wave)*(1.-(1.-smoothstep(.57,.74,t))*soft(length(printPos*vec2(1.,2.))*3.));
      float light=smoothstep(.32,.79,wave);
      float clean=smoothstep(.06,.32,t);
      float mask=hold*(1.-smoothstep(.55,.74,t));
      vec3 room=mix(readLight(fromShot,p+offA),fabric*mix(vec3(.18,.1,.04),vec3(1.),light)*open,clean);
      vec3 hot=optic*(1.+pulse*vec3(1.7,.86,.24));
      vec3 spill=gold*(.14*pool+.038*fold*luma(fabric)*soft(length(printPos)*2.7));
      return mix(room,hot,mask)+pulse*(glint(n,r,4.*t,max(.004,pixel*5.))+spill);
    }
    vec3 night(vec2 p,vec2 a,vec2 b,vec2 offA,vec2 offB,float t,float pulse) {
      vec2 q=p+offA-a;
      vec2 lamp=p+offB-b;
      vec3 shadeLight=readLight(fromShot,a+q*(1.-.13*t));
      vec3 room=readLight(toShot,b+lamp);
      float dim=1.-smoothstep(.14,.49,t+.12*length(q)-.038*sqrt(luma(shadeLight)));
      float up=smoothstep(.22,.76,t);
      float arrive=smoothstep(.58,.85,t-.13*lamp.y+.085*sqrt(luma(room)));
      vec2 tail=p-mix(a-offA,b-offB,up);
      float trail=soft(length(tail*vec2(1.,.55))*23.);
      float ember=soft(length(tail)*96.);
      vec3 light=shadeLight*dim*mix(gold,vec3(1.),dim)+room*arrive;
      return light+gold*pulse*pulse*(.25*trail+ember*.89+.105*exp(-length(tail)*6.));
    }
    void main(){
      float t=progress;
      float pulse=sin(PI*t);
      vec2 p=(uv-.5)*crop*frame;
      float follow=1.-smoothstep(.27,1.,crop.x);
      vec2 a=(focusA-.5)*frame,b=(focusB-.5)*frame;
      vec2 offA=vec2(a.x*follow,0.),offB=vec2(b.x*follow,0.);
      // A movable virtual optic, with a clear centre and a ribbed perimeter.
      vec2 d=(uv-loupe.xy)*crop*frame;
      float radius=min(.216,crop.x*.296)*(.76+.24*loupe.z);
      float r=length(d)/radius;
      vec2 v=d/max(length(d),.00001);
      float cover=1.-smoothstep(.99,1.01,r);
      float lens=cover*loupe.z;
      float az=atan(v.y,v.x+.0001)*30.+.6*clock;
      float crest=smoothstep(.26,.94,r);
      p+=lens*(-d*(.46-.29*crest)+radius*.068*crest*vec2(-v.y,v.x)*sin(az));
      vec3 light;
      if(t==0. && startUp>=1.)light=readLight(fromShot,p+offA);
      else if(t==1.)light=readLight(toShot,p+offB);
      else if(scene<.5)light=bloom(p,a,b,offA,offB,t,pulse);
      else if(scene<1.5)light=prism(p,a,b,offA,offB,t,pulse);
      else if(scene<2.5)light=shade(p,a,b,offA,offB,t,pulse);
      else light=night(p,a,b,offA,offB,t,pulse);
      light*=1.+lens*(.34+.32*crest*cos(az));
      light+=loupe.z*(glint(v,r,clock*.49+loupe.x*3.,max(.008,pixel*2./radius))+.024*cover*crest*pow(.5+.5*cos(az),5.));
      vec3 excess=max(light-.64,0.);
      light=min(light,vec3(.64))+.36*(1.-exp(-excess/.36));
      float grain=(randomAt(gl_FragCoord.xy+floor(clock*24.))-.5)*.012*pulse;
      gl_FragColor=vec4(sqrt(max(light,0.))+grain,1.);
    }`

  function renderer() {
    const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false, powerPreference:'low-power' })
    if (!gl) return null
    const program = gl.createProgram()
    function compile(type, source) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    compile(gl.VERTEX_SHADER, `attribute vec2 position; varying vec2 uv;
      void main(){uv=vec2(.5+.5*position.x,.5-.5*position.y);gl_Position=vec4(position,0.,1.);}`)
    compile(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const attribute = gl.getAttribLocation(program,'position')
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0)
    const uniform = key => gl.getUniformLocation(program,key)
    const crop = uniform('crop'), a = uniform('focusA'), b = uniform('focusB')
    const scene=uniform('scene'), clock=uniform('clock'), pixel=uniform('pixel'), loupe=uniform('loupe')
    const progress = uniform('progress'), start = uniform('startUp')
    gl.uniform1i(uniform('fromShot'),0)
    gl.uniform1i(uniform('toShot'),1)
    const textures = new Map()
    function bind(slot,shot) {
      const source = shot.video?.readyState >= 2 ? shot.video : shot.image
      gl.activeTexture(gl.TEXTURE0+slot)
      if (!textures.has(shot)) {
        const texture = gl.createTexture()
        textures.set(shot,{texture})
        gl.bindTexture(gl.TEXTURE_2D,texture)
        for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
        for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
      }
      const record = textures.get(shot)
      gl.bindTexture(gl.TEXTURE_2D,record.texture)
      const clock = source.currentTime || 0
      if (record.source !== source || clock !== record.clock) {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,source)
        record.source = source
        record.clock = clock
      }
    }
    return (left,right,t,intro,index) => {
      const resolution = Math.min(devicePixelRatio || 1, Math.sqrt(2220000/(stage.clientWidth*stage.clientHeight)))
      const w = Math.round(stage.clientWidth*resolution), h = Math.round(stage.clientHeight*resolution)
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w; canvas.height=h
        gl.viewport(0,0,w,h)
      }
      bind(0,left);bind(1,right)
      const ratio = w/h/(16/9)
      gl.uniform2f(crop,Math.min(1,ratio),Math.min(1,1/ratio))
      gl.uniform2fv(a,left.source);gl.uniform2fv(b,right.source)
      gl.uniform1f(scene,index);gl.uniform1f(clock,time);gl.uniform1f(pixel,Math.min(1,1/ratio)/h)
      gl.uniform3f(loupe,glass.x,glass.y,glass.amount)
      gl.uniform1f(progress,t);gl.uniform1f(start,intro)
      gl.drawArrays(gl.TRIANGLES,0,3)
      stage.classList.add('gpu')
    }
  }

  let render = null
  try { render=renderer() } catch (error) { console.warn('Light study fallback',error) }
  const optic = document.querySelector('.optic')
  const stops = ['#beam','#petals','#shade','#dusk']
  const held = stops.indexOf(location.hash)
  const glass = {x:.5,y:.5,toX:.5,toY:.5,amount:0,locked:false}
  let running = held<0 && !reduced.matches && !saveData, covered = false
  let position = held>=0 ? held+.5 : 0, time = 0, press = null
  let intro = running ? .03 : 1, lastTime = 0, request = 0, jump = null
  const active = () => !document.hidden && !covered
  const clamp = t => Math.max(0,Math.min(1,t))
  const smooth = t => t*t*(3-2*t)
  const wrap = value => (value+shots.length)%shots.length

  function media(shot,play) {
    const video = shot.video
    if (!video) return
    if (!play) {
      if (!video.paused) video.pause()
      return
    }
    if (video.error || shot.blocked || !video.paused) return
    if (!video.src) video.src=video.dataset.src
    video.play().catch(error=>{if(error.name==='NotAllowedError') shot.blocked=true})
  }
  function redraw() {
    if (!request && active()) request=requestAnimationFrame(tick)
  }
  function draw() {
    const index = Math.floor(position) % shots.length
    const left=shots[index], right=shots[(index+1)%shots.length]
    const phase = position % 1
    // Give the refracted image a moment of its own in the middle of the cut.
    const k=smooth(clamp((phase-.10)/.8))
    const t=index===1 ? k+.112*Math.sin(2*Math.PI*k) : k
    for (const shot of shots) media(shot,running && active() &&
      ((shot===left && t<1) || (shot===right && phase>.045)))
    const visible = t>.5 ? right : left
    next.firstElementChild.textContent=String(shots.indexOf(visible)+1).padStart(2,'0')+'　/　04'
    const progress = String(Math.round(position*1000))
    if (range.value!==progress) range.value=progress
    scale.style.setProperty('--light',position/shots.length*100+'%')
    range.setAttribute('aria-valuetext',left.name+' to '+right.name+' · '+Math.round(t*100)+'%')
    toggle.setAttribute('aria-label',running?'Pause':'Play')
    optic.setAttribute('aria-pressed',String(glass.locked))
    if (render && left.image.naturalWidth && right.image.naturalWidth) {
      try {render(left,right,t,intro,index);return} catch(error) {
        console.warn('Optic unavailable',error)
        render=null
      }
    }
    // Browsers without WebGL retain the film, scale and scene advance.
    stage.classList.remove('gpu')
    stage.classList.add('fallback')
    for (const shot of shots) {
      shot.el.style.opacity = shot===left ? 1 : shot===right ? t : 0
      shot.el.style.zIndex = shot===right ? 1 : 0
      if (shot.video) shot.video.classList.toggle('ready',shot.video.readyState>=2)
    }
  }
  function tick(now) {
    request=0
    if (!active()) return
    const delta = lastTime ? Math.min((now-lastTime)/1000,.12) : 0
    lastTime=now
    const inspecting=!!(render && (glass.locked || press?.inspect))
    if (running || jump || (inspecting && !reduced.matches)) time+=delta
    const move = reduced.matches ? 1 : 1-Math.exp(-delta*26)
    glass.x+=(glass.toX-glass.x)*move
    glass.y+=(glass.toY-glass.y)*move
    const target = inspecting?1:0
    glass.amount+=(target-glass.amount)*(reduced.matches?1:1-Math.exp(-delta*13))
    if (Math.abs(glass.amount-target)<.003) glass.amount=target
    if (!press && jump) {
      jump.time += delta
      const fraction = clamp(jump.time/jump.duration)
      position = wrap(jump.from+(jump.to-jump.from)*smooth(fraction))
      if (fraction===1) jump=null
    } else if (running && !press) {
      if (intro<1) intro=clamp(intro+delta/1.75)
      else position=(position+delta/[5.9,7.2,5.9,4.6][Math.floor(position)%4])%shots.length
    }
    draw()
    if (running || jump || (inspecting && !reduced.matches) || glass.amount!==target) redraw()
  }
  function step(direction) {
    intro=1
    const end = direction>0 ? Math.floor(position+.35)+1 : Math.ceil(position-.35)-1
    if (reduced.matches) {position=wrap(end); jump=null}
    else jump={from:position,to:end,time:0,duration:1.97*Math.max(.55,Math.abs(position-end))}
    lastTime=0;redraw()
  }
  function seek(value) {
    jump=null;running=false;intro=1
    position=Math.min(shots.length,Math.max(0,value))
    redraw()
  }
  function playPause() {
    jump=null;running=!running;lastTime=0
    for (const shot of shots) shot.blocked=false
    draw();redraw()
  }
  function stopPress() {
    if (press) clearTimeout(press.timer)
    press=null
    stage.classList.remove('pressing')
    redraw()
  }
  function visibility() {
    lastTime=0
    if (active()) redraw()
    else {
      stopPress()
      cancelAnimationFrame(request);request=0
      shots.forEach(shot=>media(shot,false))
    }
  }

  function point(event) {
    const bounds=stage.getBoundingClientRect()
    glass.toX=clamp((event.clientX-bounds.left)/bounds.width)
    glass.toY=clamp((event.clientY-bounds.top)/bounds.height)
    if (!glass.amount) {glass.x=glass.toX;glass.y=glass.toY}
    redraw()
  }
  function inspect() {
    if (!press || !render) return
    press.inspect=true
    stage.classList.add('pressing')
    redraw()
  }
  stage.onpointerdown=event=>{
    if (event.button!==0 || press || covered) return
    stage.setPointerCapture(event.pointerId)
    point(event)
    press={id:event.pointerId,x:event.clientX,y:event.clientY,timer:setTimeout(inspect,170)}
    if (glass.locked) inspect()
  }
  stage.onpointermove=event=>{
    if (press && event.pointerId!==press.id) return
    if (press || glass.locked) point(event)
    if (press && Math.hypot(event.clientX-press.x,event.clientY-press.y)>5) inspect()
  }
  stage.onpointerup=event=>{
    if (press?.id!==event.pointerId) return
    const tap=!press.inspect
    stopPress()
    if (tap) step(1)
  }
  stage.onpointercancel=stage.onlostpointercapture=event=>{
    if (press?.id===event.pointerId) stopPress()
  }
  stage.oncontextmenu=event=>event.preventDefault()
  optic.onclick=()=>{
    if (!render) return
    glass.locked=!glass.locked
    if (glass.locked) glass.toX=glass.toY=.5
    redraw()
  }
  shots.forEach(({image,video})=>{
    image.addEventListener('load',redraw)
    video?.addEventListener('loadeddata',redraw)
  })
  range.oninput = () => seek(range.valueAsNumber/1000)
  range.onkeydown = event => {
    if (['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault()
      seek(position+(['ArrowRight','ArrowUp'].includes(event.key)?1:-1)*(event.shiftKey ? .1 : .02))
    }
  }
  toggle.onclick=playPause
  next.onclick=()=>step(1)
  addEventListener('keydown',event=>{
    if (covered || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key==='Escape') {glass.locked=false;stopPress()}
    if (event.target.closest('input,button,a')) return
    if (event.key==='ArrowLeft') step(-1)
    if (event.key==='ArrowRight') step(1)
    if (event.key===' ') {event.preventDefault();playPause()}
  })
  addEventListener('resize',redraw)
  addEventListener('hashchange',()=>{
    const index=stops.indexOf(location.hash)
    if (index>=0) seek(index+.5)
  })
  document.addEventListener('visibilitychange',visibility)
  document.addEventListener('reviewchange',event=>{covered=event.detail.open;visibility()})
  reduced.addEventListener('change',()=>{if (reduced.matches) seek(Math.round(position))})
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();render=null;redraw()})
  canvas.addEventListener('webglcontextrestored',()=>{try{render=renderer()}catch{}redraw()})
  redraw()
})()
