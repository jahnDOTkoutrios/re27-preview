// createGlassOptics(stage, source) samples the centred, cover-fitted image or
// video beneath [data-glass]. The DOM keeps the type, hit areas and focus.
// data-glass="inset" adds a satin layer to its parent without refracting twice.
// setSource(element), setMaterial({ frost, refraction, rim, tint, dispersion, ribs, milk, grain })
// in [0,1], draw() to invalidate a still frame, destroy() to release the GPU.
;(() => {
  const vertex = `#version 300 es
    precision highp float;
    uniform sampler2D scene;
    uniform vec2 viewport, cover, offset;
    uniform float density, skylight;
    uniform vec4 box;
    out vec2 point;
    out vec3 sky;
    void main() {
      // Only shade the bounds of each control, including one antialias pixel.
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      point = (corner - .5) * (box.zw + 2.);
      gl_Position = vec4(((box.xy + point) / viewport - .5) * vec2(2., -2.), 0., 1.);
      // Sample broad patches of the current film above each shape. The
      // two ends share the centre sample and interpolate across the glass.
      sky = vec3(0.);
      if (skylight > 0.) {
        float span = clamp(box.w,44.,104.);
        float lod = max(0.,log2(span*density));
        vec2 uv = (box.xy-vec2(0.,box.w*.5)-viewport*.5+offset)/cover + .5;
        float side = point.x*.78;
        sky = .49*textureLod(scene,uv+vec2(side,-.62*span)/cover,lod).rgb
            + .29*textureLod(scene,uv+vec2(side*.7,-1.48*span)/cover,lod+.55).rgb
            + .22*textureLod(scene,uv-vec2(0.,.86*span)/cover,lod+.35).rgb;
      }
    }`
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D scene;
    uniform vec2 viewport, cover, offset;
    uniform vec4 box, hand;             // centres and extents in CSS pixels
    uniform vec4 glass;                 // frost, bend, reflected light, tint
    uniform vec4 finish;                // fluting, opal, sandblast, inset
    uniform vec4 profile;               // graphite, bevel, smoke lens, reeded
    uniform vec3 impulse;               // contact position and age in seconds
    uniform float spread, density, radius, opacity, skylight, reflectionOnly;
    in vec2 point;
    in vec3 sky;
    out vec4 result;

    float sat(float x) { return clamp(x, 0., 1.); }
    float bell(float x) { return exp2(-x*x); }
    // Surface-locked grit. A soft second scale breaks up the fine stippling
    // without the temporal sparkle of animated or moving screen-space noise.
    float grit(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z)-.5;
    }
    float powder(vec2 p) {
      vec2 i = floor(p);
      vec2 u = smoothstep(vec2(0.),vec2(1.),fract(p));
      return mix(mix(grit(i),grit(i+vec2(1.,0.)),u.x),
                 mix(grit(i+vec2(0.,1.)),grit(i+1.),u.x),u.y);
    }
    vec3 tap(vec2 uv, float level) {
      return textureLod(scene, uv, level).rgb;
    }
    // Four trilinear samples on a rotated grid, softened with a coarser
    // centre. Blur in screen space so it doesn't jump on film changes.
    vec3 ground(vec2 uv, float blur, float lod) {
      vec2 a = vec2(.59,.27) * blur / cover;
      vec2 b = vec2(-.27,.59) * blur / cover;
      return .17*(tap(uv+a,lod)+tap(uv-a,lod)+tap(uv+b,lod)+tap(uv-b,lod))
           + .32*tap(uv,lod+.62);
    }

    void main() {
      vec2 h = box.zw * .5;
      float r = min(radius, min(h.x,h.y));
      vec2 q = abs(point) - h + r;
      vec2 edge = max(q,0.);
      float arc = length(edge);
      float d = r - (arc + min(max(q.x,q.y),0.));
      float aa = max(.28,.6*fwidth(d));
      if (d < -aa) discard;
      vec2 n = sign(point) * (arc > .0001 ? edge/arc :
        (q.x>q.y ? vec2(1.,0.) : vec2(0.,1.)));
      vec2 pixel = box.xy + point;
      vec2 delta = hand.xy - pixel;
      float nearHand = hand.z * bell(length(delta)/104.);
      float press = hand.w * bell(length(delta)/74.);
      float frost = glass.x;
      float bend = glass.y;
      float shine = glass.z;
      float ink = glass.w;
      vec2 local = point/h;
      float top = .5-.5*local.y;
      float milk = finish.y;
      float a = opacity*smoothstep(-aa,aa,d);
      if (finish.w>.5) {
        // Preserve the parent's continuous optics. The finish changes value
        // over opal glass so the dark label keeps the same contrast.
        float pale = smoothstep(.47,.81,milk);
        vec3 soft = tap((pixel-viewport*.5+offset)/cover+.5,max(0.,log2(18.*density)));
        vec3 veil = mix(vec3(.865,.878,.91),vec3(.08,.10,.14),pale);
        veil += (soft-.5)*.16 + .1*top;
        a *= (.186+.05*top+.091*nearHand+.055*press)*(1.-.41*pale);
        result = vec4(clamp(veil,0.,1.)*a,a);
        return;
      }

      // Rounded cross section. At the border the surface faces sideways,
      // rolling into a nearly flat inner plateau with a shallow convex lens.
      float shoulder = min(min(h.x,h.y)*.78, min(32., r*.9+1.));
      shoulder *= 1. + dot(profile,vec4(-.13,-.62,.16,-.17));
      float roll = sat(1. - max(d,0.)/max(1.,shoulder));
      float tilt = roll*roll*(1.9-.9*roll);
      // A narrow chamfer has a constant slope between its two polished
      // joins. A curved lens bends smoothly all the way across the face.
      float chamfer = .62*smoothstep(.06,.26,roll) + .38*smoothstep(.8,1.,roll);
      tilt = mix(tilt,.61*tilt,profile.x);
      tilt = mix(tilt,chamfer,profile.y);
      tilt = mix(tilt,roll*(1.26-.26*roll),profile.z);
      float z = sqrt(max(.001,1.-tilt*tilt));
      vec3 ray = refract(vec3(0.,0.,-1.),vec3(n*tilt,z),.69);
      vec2 slip = ray.xy / max(.45,-ray.z) * shoulder * (1.68 + .32*press);
      slip -= point * min(.08, 11./max(h.x,h.y));
      slip -= profile.z * point * min(.19,24./max(h.x,h.y)) * (1.-roll);
      vec2 through = pixel + bend*slip + delta*press*.09;
      // The rounded ridges in the lens have a shallow centre and a steep
      // return at each valley. Ease them into the polished shoulder.
      float land = smoothstep(.55,clamp(.67*shoulder,2.,12.),d);
      float ribs = finish.x*land;
      // Fade the reeds under the type. Most of the detail lives on the
      // flanks, curving gently round the ends of the pills.
      float flank = smoothstep(.25,.88,length(local*vec2(1.,.8)));
      ribs *= mix(1.,.045+.955*flank,profile.w);
      float flute = 0., valley = 0.;
      if (ribs>.001) {
        float phase = point.x * (6.2831853/11.6) * (1.-profile.w*(.21+.05*local.y*local.y));
        float c = cos(phase);
        flute = .59*sin(phase)/(1.+.785*c);
        valley = bell((c+1.)*5.2);
        through.x -= ribs*flute*(4.8+6.5*bend);
      }
      float grain = finish.z*land;
      vec2 gritXY = vec2(0.);
      if (grain>.001) {
        gritXY = vec2(powder(point*.94),powder(point*1.73+18.7));
        through += 5.8*grain*gritXY;
      }
      float flash = 0.;
      if (impulse.z>=0.) {
        vec2 radial = pixel-impulse.xy;
        float wave = length(radial)-impulse.z*324.;
        float env = smoothstep(.62,.9,bend)*exp2(-4.8*impulse.z)
                  * bell(wave/21.)*(1.-smoothstep(.45,.62,impulse.z));
        through += radial/max(length(radial),1.) * env * 3.2*sin(wave*.14);
        flash = env*(.049+.073*cos(wave*.14));
      }
      vec2 uv = (through - viewport*.5 + offset)/cover + .5;

      // The cut edge stays polished even when the flat face is ground.
      float blur = 44.*frost*frost*(1.-.89*tilt) + 3.7*grain*grain;
      float lod = max(0.,log2(max(1.,density*blur*.84)));
      vec3 col = ground(uv,blur,lod);
      if (spread>.001 && tilt>.001) {
        vec2 fringe = n * (spread * tilt * (1.+4.*bend)) / cover;
        vec2 rb = vec2(tap(uv+fringe,lod).r, tap(uv-fringe,lod).b);
        col.rb = mix(col.rb,rb,sat(2.5*tilt)*sqrt(spread));
      }
      // Absorption rises below the bevel, then drops at grazing angles.
      float well = bell((d-.18*shoulder)/max(1.,shoulder*.21));
      float facet = smoothstep(.11,.31,roll)*(1.-smoothstep(.68,.97,roll));
      float clearEdge = .145*profile.y*facet + .18*profile.z*tilt + .075*profile.w*ribs;
      col *= (1.-ink*(.92-clearEdge))*(1.-well*.23*bend);
      col += vec3(.94,.97,1.) * ((.008+.069*frost)*(.62+.38*top));
      vec3 opal = mix(vec3(.789,.822,.868),vec3(.977,.957,.933),top);
      col = mix(col,opal,milk*(.98-.18*tilt));
      col *= 1.-ribs*(.083+.17*valley+.057*flute);
      float lift = bell(length(local+vec2(.68,.97))*1.06);
      float trail = bell(length(local-vec2(.82,1.18))*.96);

      // Leave polished edges and transparent tests intact. Compress very
      // bright areas under the labels when the glass has a dark tint.
      float value = dot(col,vec3(.2126,.7152,.0722));
      float absorption = smoothstep(.28,.9,value)*smoothstep(0.,.35,ink)
                       * (1.-tilt)*(1.-smoothstep(.05,.54,milk));
      col *= 1. - .41*absorption;
      // Two broad strip lights with an opposing, narrower bounced glint.
      float key = dot(n,vec2(-.56,-.82849));
      float fill = dot(n,vec2(.81,.58643));
      float facing = sat(dot(n,normalize(delta+vec2(.01))));
      float lip = bell((d-.45)/max(.68,aa*1.42));
      float pool = bell(d/max(1.1,shoulder*.43));
      float echoLight = bell((d-shoulder*.46)/max(1.,shoulder*.19));
      float glint = .08+.91*pow(sat(key),4.)+.76*pow(sat(fill),4.);
      // Replace a fraction of the fixed key with light from above. Only
      // the upper shoulder catches it. Leave the pointer reflection intact.
      float overhead = skylight*sat(-n.y)*sat(-n.y);
      glint *= 1.-.38*overhead;
      float handGlint = nearHand*(.2+.94*facing);
      float handGlow = nearHand*(.086+.18*bell(length(delta)/31.))+press*.14;
      glint += handGlint;
      float spec = lip*glint + pool*(.025+.19*glint)
                 + echoLight*bend*(.017+.081*pow(sat(-key),4.));
      spec += lift*.14 + trail*.062 + .022*top;
      spec += handGlow;
      spec += ribs*(.18*bell((flute+.55)*4.1)*(.75+.4*top+.64*nearHand)
                  + .082*bell((flute-.75)*3.4));
      // Diffuse the highlight in graphite. The cut edge catches a narrow
      // reflection along its inner join, while the lens has a broad return.
      float join = bell((d-.83*shoulder)/max(aa*1.7,.76));
      spec += profile.x*(.29*pool-.74*lip)*glint;
      spec += profile.y*(.19*join*(.13+fill*fill+.54*nearHand*facing)
                         + facet*(.035+.13*glint)-.28*lip*glint);
      spec += profile.z*(.26*pool*glint+.15*echoLight*(.16+sat(-key))+.05*lift);
      spec += flash;
      vec3 reflected = mix(vec3(.86,.937,1.),vec3(1.,.969,.921),top);
      col += (1.-col*.77)*reflected*(shine*spec);
      if (overhead > 0.) {
        float luma = dot(sky,vec3(.2126,.7152,.0722));
        vec3 light = mix(vec3(luma),sky,.63);
        float catchLight = (1.02-.71*profile.x)*lip + (.32+.15*profile.x)*pool
                         + .14*profile.y*join + .09*profile.z*echoLight;
        col += (1.-col*.77)*light*(shine*overhead*catchLight);
      }
      // Tiny stationary dither prevents banding in dark frosted areas.
      float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      col += (noise-.5)*(.002+.017*frost);
      col += grain*dot(gritXY,vec2(.15,.087));
      result = vec4(clamp(col,0.,1.)*a,a);
      // Off the film, let the native backdrop show through. Carry just the
      // moving rim and pool of light across the boundary in premultiplied RGBA.
      if (reflectionOnly > 0.) {
        float light = a*sat(shine*((lip+.19*pool)*handGlint+handGlow));
        result = mix(result,vec4(reflected*light,light),reflectionOnly);
      }
    }`

  // A single program for the studies and Full Frame IV. In the studies the
  // film and the viewport share a centre, so offset stays at its default zero.
  function prepare(canvas) {
    const gl = canvas.getContext('webgl2',{alpha:true, antialias:false, depth:false, premultipliedAlpha:true})
    if (!gl) return null

    const program = gl.createProgram()
    function compile(type, code) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
      return shader
    }
    const vs = compile(gl.VERTEX_SHADER,vertex)
    const fs = compile(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      console.warn('Glass shader unavailable', gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      return null
    }

    gl.useProgram(program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    const U = {}
    for (const key of 'viewport cover offset box hand glass finish profile impulse spread density radius opacity skylight reflectionOnly'.split(' ')) {
      U[key] = gl.getUniformLocation(program,key)
    }
    return {gl,program,texture,U}
  }

  window.createGlassOptics = function(stage, source) {
    const canvas = document.createElement('canvas')
    canvas.className = 'glass-optics'
    canvas.setAttribute('aria-hidden','true')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'
    const gpu = prepare(canvas)
    if (!gpu) return { setSource(){}, setMaterial(){}, draw(){}, destroy(){} }
    const {gl,program,texture,U} = gpu

    stage.append(canvas)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const opaque = matchMedia('(prefers-reduced-transparency: reduce)')
    const params = ['frost','refraction','rim','tint','dispersion','ribs','milk','grain']
    const hand = params.length
    const profile = hand+4
    const skylight = profile+4
    const target = [.4,.67,.6,.59,.2,0,0,0, 0,0,0,0, 0,0,0,0, 0]
    const state = target.slice()
    let ripple=null
    let lastTime=0, frame=0, seen=true, disposed=false, changed=true, upload=true
    let videoFrame=0, sampleTime=-1, imageURL='', blocked=false
    const abort = new AbortController()
    const on = (el,type,fn) => el.addEventListener(type,fn,{passive:true,signal:abort.signal})
    function show(enabled) {
      // Keep class mutations out of the frame loop after initial activation.
      if (canvas.hidden===enabled) canvas.hidden=!enabled
      if (stage.classList.contains('has-optics')!==enabled) {
        stage.classList.toggle('has-optics',enabled)
      }
    }
    function wake() {
      if (!disposed && !frame && seen && !document.hidden) frame=requestAnimationFrame(render)
    }
    function redraw() {changed=true; wake()}
    function nextVideoFrame() {
      if (!source?.requestVideoFrameCallback || disposed || blocked) return
      videoFrame=source.requestVideoFrameCallback(()=>{
        videoFrame=0
        upload=true
        wake()
        nextVideoFrame()
      })
    }
    function setSource(next) {
      if (videoFrame) source.cancelVideoFrameCallback(videoFrame)
      source=next
      videoFrame=0
      sampleTime=-1
      blocked=false
      upload=true
      nextVideoFrame()
      redraw()
    }
    function setMaterial(settings) {
      params.forEach((key,i)=>{
        if (Number.isFinite(settings[key])) target[i]=Math.max(0,Math.min(1,settings[key]))
      })
      redraw()
    }
    function pointer(e) {
      if (!e.isPrimary) return
      target[hand]=e.clientX
      target[hand+1]=e.clientY
      if (state[hand+2]<.002) {state[hand]=e.clientX;state[hand+1]=e.clientY}
      const exit = e.type==='pointerleave'||e.type==='pointercancel'||(e.type==='pointerup'&&e.pointerType==='touch')
      target[hand+2]=exit||reduced.matches ? 0 : 1
      target[hand+3]=target[hand+2] && (e.buttons&1) ? 1 : 0
      if (e.type==='pointerdown' && e.button===0 && target[1]>.62 &&
          !reduced.matches && e.target.closest('[data-glass]')) {
        ripple={x:e.clientX,y:e.clientY,start:performance.now()}
      }
      redraw()
    }
    for (const type of ['pointermove','pointerdown','pointerup','pointerleave','pointercancel']) on(stage,type,pointer)
    on(document,'visibilitychange',redraw)
    on(opaque,'change',redraw)
    on(window,'resize',redraw)
    on(canvas,'webglcontextlost',destroy)
    const observer = new IntersectionObserver(entries=>{
      seen=entries.at(-1).isIntersecting
      if (seen) redraw()
    })
    observer.observe(stage)

    // Compare live geometry before repainting. This also catches CSS
    // transitions and drag transforms without asking the UI to call draw.
    let previous=''
    function render(now) {
      frame=0
      if (disposed || document.hidden || !seen) return
      if (opaque.matches || !source || blocked) {
        show(false)
        return
      }
      const video = source.localName==='video'
      const sw = video ? source.videoWidth : source.naturalWidth
      const sh = video ? source.videoHeight : source.naturalHeight
      if (!sw || !sh || (video ? source.readyState<2 : !source.complete)) {
        show(false)
        wake()
        return
      }
      const rect = stage.getBoundingClientRect()
      const {width:w,height:h}=rect
      if (!w || !h) return wake()
      const scale=Math.min(devicePixelRatio, 2.5, Math.sqrt(5400000/(w*h)))
      const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale))
      const shapes=[]
      for (const el of stage.querySelectorAll('[data-glass]')) {
        const b=el.getBoundingClientRect()
        if (b.width<1||b.height<1||b.bottom<rect.top||b.top>rect.bottom||b.right<rect.left||b.left>rect.right) continue
        const style=getComputedStyle(el)
        if (style.visibility!=='visible') continue
        let alpha=Number(style.opacity)
        for (let node=el.parentElement;node && node!==stage;node=node.parentElement) alpha*=Number(getComputedStyle(node).opacity)
        if (alpha<.001) continue
        const radius=style.borderTopLeftRadius
        const r=radius.endsWith('%') ? Math.min(b.width,b.height)*parseFloat(radius)/100
          : (parseFloat(radius)||0)*b.width/(el.offsetWidth||b.width)
        shapes.push([b.left-rect.left+b.width/2,b.top-rect.top+b.height/2,b.width,b.height,r,alpha,el.dataset.glass==='inset'?1:0])
      }
      const key=[width,height,w,h,...shapes].join(',')
      const dt=Math.max(1,Math.min(64,now-lastTime))
      lastTime=now
      // Only the Split study supplies a finish number. Zero weights retain
      // the original profile. Ease the geometry along with the eight sliders.
      const finish=Number(stage.dataset?.finish)
      for(let i=0;i<4;i++)target[profile+i]=finish===i+1?1:0
      target[skylight]=stage.dataset?.skylight==='on'?1:0
      for(let i=0;i<target.length;i++){
        if (target[i]===state[i]) continue
        const gap=target[i]-state[i]
        const tau=i<hand||i>=profile?94:i===hand+2?135:i===hand+3?59:64
        state[i]=reduced.matches || Math.abs(gap)<.0006 ? target[i] : state[i]+gap*(1-Math.exp(-dt/tau))
        changed=true
      }
      if (ripple) {
        if (reduced.matches || now-ripple.start>=620) ripple=null
        changed=true
      }
      if (video && !source.requestVideoFrameCallback && sampleTime!==source.currentTime) upload=true
      if (imageURL!==source.currentSrc) upload=true
      wake()
      if (!changed && key===previous && (!upload||!shapes.length)) return
      previous=key
      changed=false
      if (width!==canvas.width || height!==canvas.height) {
        canvas.width=width
        canvas.height=height
        gl.viewport(0,0,width,height)
      }
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (!shapes.length) return
      if (upload) {
        try {
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
          gl.generateMipmap(gl.TEXTURE_2D)
        } catch {
          blocked=true
          show(false)
          return
        }
        upload=false
        imageURL=source.currentSrc
        sampleTime=source.currentTime
      }
      const cover=Math.max(w/sw,h/sh)
      gl.uniform2f(U.viewport,w,h)
      gl.uniform2f(U.cover,sw*cover,sh*cover)
      gl.uniform1f(U.density,1/cover)
      gl.uniform4f(U.hand,state[hand]-rect.left,state[hand+1]-rect.top,state[hand+2],state[hand+3])
      if (ripple) gl.uniform3f(U.impulse,ripple.x-rect.left,ripple.y-rect.top,Math.max(0,now-ripple.start)/1000)
      else gl.uniform3f(U.impulse,0,0,-1)
      gl.uniform4f(U.glass,state[0],state[1],state[2],state[3])
      gl.uniform4f(U.profile,state[profile],state[profile+1],state[profile+2],state[profile+3])
      gl.uniform1f(U.skylight,state[skylight])
      gl.uniform1f(U.spread,state[4])
      for(const [x,y,bw,bh,r,a,inset] of shapes) {
        gl.uniform4f(U.finish,state[5],state[6],state[7],inset)
        gl.uniform4f(U.box,x,y,bw,bh)
        gl.uniform1f(U.radius,r)
        gl.uniform1f(U.opacity,a)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      }
      show(true)
    }
    function destroy() {
      disposed=true
      abort.abort()
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      if (videoFrame) source.cancelVideoFrameCallback(videoFrame)
      stage.classList.remove('has-optics')
      canvas.remove()
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    }
    setSource(source)
    return {setSource,setMaterial,draw:redraw,destroy}
  }
  window.createGlassOptics.prepare = prepare
})()
