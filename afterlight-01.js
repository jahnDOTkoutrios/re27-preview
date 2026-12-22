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

  // Sample in the original 16:9 frame. The illuminated contours of the next
  // image lead the transition, while dark areas linger in the previous one.
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D fromShot, toShot;
    uniform vec2 crop, focusA, focusB;
    uniform float progress, startUp;

    float luminance(vec3 rgb) {return dot(rgb,vec3(.2126,.7152,.0722));}
    vec3 readLight(sampler2D image, vec2 p) {
      vec3 c = texture2D(image,p).rgb;
      return c*c;
    }
    // Offset samples in sensor space, keeping the highlights from bleeding
    // into an even veil. Near, middle and far radii make a soft optical halo.
    vec3 scatterLight(sampler2D image, vec2 p, float radius) {
      vec3 light = vec3(0.);
      vec2 ray = vec2(.31,0.);
      for(int j=0;j<12;j++){
        ray = mat2(-.737,.675,-.675,-.737)*ray;
        vec2 offset = ray * vec2(.5625,1.) * radius * (1.+float(j)*.57);
        vec3 local = readLight(image,p+offset);
        light += local*smoothstep(.025,.74,luminance(local));
      }
      return light/12.;
    }
    void main(){
      vec2 p = (uv-.5)*crop+.5;
      float t = progress;
      float pulse = sin(3.14159265*t);
      // Reframe the subject on narrow screens before applying the light field.
      float follow = 1.-smoothstep(.27,1.,crop.x);
      vec2 offsetA = vec2((focusA.x-.5)*follow,0.);
      vec2 offsetB = vec2((focusB.x-.5)*follow,0.);
      vec2 source = mix(focusA-offsetA,focusB-offsetB,smoothstep(.04,.84,t));
      vec2 delta = p-source;
      float distanceToLight = length(delta*vec2(1.77778,1.));
      float falloff = exp(-3.6*distanceToLight);
      float spread = 1.-smoothstep(.15,.95,distanceToLight);

      // Focus breathes towards the filament, then settles on the new surface.
      vec2 a = p+offsetA-(p+offsetA-focusA)*(.19*t*t);
      vec2 b = p+offsetB+(p+offsetB-focusB)*(.19*(1.-t)*(1.-t));
      vec3 oldLight = readLight(fromShot,a);
      vec3 newLight = readLight(toShot,b);
      float incoming = sqrt(luminance(newLight));
      float outgoing = sqrt(luminance(oldLight));
      float threshold = .70-.40*incoming+.115*outgoing-.16*spread;
      float reveal = smoothstep(threshold-.22,threshold+.22,t);
      vec3 light = mix(oldLight,newLight,reveal);
      vec3 warm = vec3(1.,.57,.225);
      float glow = pulse*pulse;
      if(glow>.0005 || startUp<.999){
        float blur = .014+.070*glow;
        vec3 scatterA = scatterLight(fromShot,a,blur);
        vec3 scatterB = scatterLight(toShot,b,blur);
        vec3 spill = mix(scatterA,scatterB,t);
        // Warm light gathers around each real highlight before the whites settle.
        vec3 filament = warm*falloff*falloff;
        light *= (1.-glow*.36) * mix(vec3(1.),warm,glow*.32);
        light += glow*(spill*vec3(1.3,.89,.54)+filament*(.12+incoming*.66));
        light += glow*glow*newLight*warm*falloff*1.5;
        if(startUp<1.){
          float lit = smoothstep(.0,1.,startUp+.42*outgoing+.25*falloff);
          light *= mix(.014,1.,lit);
          light += sin(3.14159265*startUp)*(scatterA*warm*.85+filament*.18);
        }
      }
      // Compress hot highlights without ever flashing to a white frame.
      vec3 over = max(light-.78,0.);
      light = mix(light,min(light,vec3(.78))+.22*(1.-exp(-over/.22)),glow);
      gl_FragColor = vec4(sqrt(max(light,0.)),1.);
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
    return (left,right,t,intro) => {
      const resolution = Math.min(devicePixelRatio || 1, Math.sqrt(1600000/(stage.clientWidth*stage.clientHeight)))
      const w = Math.round(stage.clientWidth*resolution), h = Math.round(stage.clientHeight*resolution)
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w; canvas.height=h
        gl.viewport(0,0,w,h)
      }
      bind(0,left);bind(1,right)
      const ratio = w/h/(16/9)
      gl.uniform2f(crop,Math.min(1,ratio),Math.min(1,1/ratio))
      gl.uniform2fv(a,left.source);gl.uniform2fv(b,right.source)
      gl.uniform1f(progress,t);gl.uniform1f(start,intro)
      gl.drawArrays(gl.TRIANGLES,0,3)
      stage.classList.add('gpu')
    }
  }

  let render = null
  try { render=renderer() } catch (error) { console.warn('Light study fallback',error) }
  const held = location.hash === '#petals'
  let running = !held && !reduced.matches && !saveData, covered = false, position = held ? 1.50 : 0
  let intro = running ? .03 : 1, lastTime = 0, request = 0, jump = null
  const active = () => !document.hidden && !covered
  const clamp = t => Math.max(0,Math.min(1,t))
  const smooth = t => t*t*(3-2*t)
  function media(shot,play) {
    const video = shot.video
    if (!video) return
    if (!play) {
      if (!video.paused) video.pause()
      return
    }
    if (video.error || shot.blocked || !video.paused) return
    if (!video.src) video.src=video.dataset.src
    video.play().catch(error=>{if (error.name==='NotAllowedError') shot.blocked=true})
  }
  function redraw() {
    if (!request && active()) request=requestAnimationFrame(tick)
  }
  function draw() {
    const index = Math.floor(position) % shots.length
    const left=shots[index], right=shots[(index+1)%shots.length]
    const phase = position % 1
    const t = smooth(clamp((phase-.17)/.74))
    for (const shot of shots) media(shot,running && active() &&
      ((shot===left && t<1) || (shot===right && phase>.08)))
    const visible = t>.5 ? right : left
    const label = String(shots.indexOf(visible)+1).padStart(2,'0')+'　/　'+visible.name
    if (next.firstElementChild.textContent!==label) next.firstElementChild.textContent=label
    const progress = String(Math.round(position*1000))
    if (range.value!==progress) range.value=progress
    scale.style.setProperty('--light',position/shots.length*100+'%')
    range.setAttribute('aria-valuetext',visible.name+' · '+Math.round(t*100)+'%')
    toggle.setAttribute('aria-label',running?'Pause':'Play')
    if (render && left.image.naturalWidth && right.image.naturalWidth) {
      try { render(left,right,t,intro);return } catch {render=null}
    }
    // Local file previews and browsers without WebGL keep the same transport.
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
    if (jump) {
      jump.time += delta
      const fraction = clamp(jump.time/1.65)
      position = (jump.from+(jump.to-jump.from)*smooth(fraction)+shots.length)%shots.length
      if (fraction===1) jump=null
    } else if (running) {
      if (intro<1) intro=clamp(intro+delta/1.8)
      else position=(position+delta/5.2)%shots.length
    }
    draw()
    if (running || jump) redraw()
  }
  function step(direction) {
    intro=1
    const end = direction>0 ? Math.floor(position+.44)+1 : Math.ceil(position-.44)-1
    if (reduced.matches) {position=(end+shots.length)%shots.length; jump=null}
    else jump={from:position,to:end,time:0}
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
  function visibility() {
    lastTime=0
    if (active()) redraw()
    else {
      cancelAnimationFrame(request);request=0
      shots.forEach(shot=>media(shot,false))
    }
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
  next.onclick=stage.onclick=()=>step(1)
  addEventListener('keydown',event=>{
    if (covered || event.target.closest('input,button,a') || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key==='ArrowLeft') step(-1)
    if (event.key==='ArrowRight') step(1)
    if (event.key===' ') {event.preventDefault();playPause()}
  })
  addEventListener('resize',redraw)
  document.addEventListener('visibilitychange',visibility)
  document.addEventListener('reviewchange',event=>{covered=event.detail.open;visibility()})
  reduced.addEventListener('change',()=>{if (reduced.matches) seek(Math.round(position))})
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();render=null;redraw()})
  canvas.addEventListener('webglcontextrestored',()=>{try{render=renderer()}catch{}redraw()})
  redraw()
})()
