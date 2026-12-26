// Film Campaign comparisons only. Leave the production rail in place by default.
(() => {
  const trial=window.re27Study
  if(!trial?.scene||trial.flower)return
  const params=new URLSearchParams(location.search)
  const mode=params.get('motion')
  const exits={fade:160,lines:205,letters:240,lift:195,soft:190}
  if(Object.hasOwn(exits,mode)){
    trial.fade=exits[mode]
    const root=document.querySelector('#exploded')
    if(mode==='letters'){
      const heading=document.querySelector('.campaign-claim h2')
      const lines=[...heading.children]
      heading.setAttribute('aria-label',lines.map(line=>line.textContent).join(' '))
      lines.forEach((line,row)=>{
        const chars=Array.from(line.textContent)
        line.replaceChildren(...chars.map((character,i)=>{
          if(character===' ')return character
          const glyph=document.createElement('i')
          glyph.textContent=character
          glyph.style.setProperty('--delay',Math.round(row*24+i*106/(chars.length-1))+'ms')
          return glyph
        }))
      })
    }
    trial.exitHeadline=()=>{
      root.classList.remove('claim-cleared')
      root.dataset.exit=mode
    }
    // End the effect before the first moving frame, including on a retarget.
    trial.clearHeadline=()=>{
      root.classList.add('claim-cleared')
      delete root.dataset.exit
    }
  }
  if(mode!=='spring')return

  // Unit step of a spring with mass 1, stiffness 280 and damping 60.
  // Sample the same response for the artwork and the drag offset. Normalize
  // the small tail so the settled image lands on the exact camera pose.
  const a=30-Math.sqrt(620),b=30+Math.sqrt(620)
  const response=t=>1-(b*Math.exp(-a*t)-a*Math.exp(-b*t))/(b-a)
  const duration=1050,limit=response(duration/1000)
  const spring=trial.spring=t=>response(t*duration/1000)/limit
  trial.bindGestures=({hero,root,model,action,execute,dialog,trace})=>{
    const artwork=model.parentElement
    const threshold=.15
    let drag,rebound
    const pose=(dy,h)=>({translate:'0 '+dy+'px',scale:String(1-.8*Math.abs(dy)/h)})
    function release(command,dir){
      const {node,h,dy}=drag
      drag=null
      if(!dy)return
      const leaving=command==='film'||command==='back'||command==='advance'
      // For a page move, hand off velocity to the outgoing slide. A fast
      // spring in the opposite direction would pull it back into view.
      const frames=Array.from({length:61},(_,i)=>{
        const t=i/60
        return pose(dy*(1-(leaving?t*t*(3-2*t):spring(t))),h)
      })
      node.style.translate=node.style.scale=''
      rebound=node.animate(frames,{duration:leaving?540:duration})
      trace?.('dragEnd',Math.round(dy),command||'return')
      if(command)execute(command,dir,'drag')
    }
    function start(e){
      if(drag)release()
      if(!e.isPrimary||e.button!==0||dialog()||e.target.closest('a,button,input,textarea,select,#study-tools'))return
      const forward=action(1)
      if(!forward||forward==='wait')return
      drag={id:e.pointerId,node:trial.film?hero:artwork,x:e.clientX,y:e.clientY,dy:0,
        h:window.visualViewport?.height||innerHeight}
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id)return
      if(dialog())return release()
      const dy=e.clientY-drag.y,dir=-Math.sign(dy)
      if(!drag.dy){
        if(Math.abs(dy)<4)return
        if(Math.abs(dy)<Math.abs(e.clientX-drag.x))return release()
        if(e.isTrusted&&!e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.setPointerCapture(e.pointerId)
        rebound?.cancel()
      }
      const command=dir&&action(dir)
      if(!command||command==='wait')return release()
      const distance=drag.h*threshold
      drag.dy=-dir*Math.min(distance,Math.abs(dy))
      Object.assign(drag.node.style,pose(drag.dy,drag.h))
      // Commit while the finger is down, then ignore the rest of that swipe.
      if(Math.abs(dy)>=distance)release(command,dir)
    }
    function end(e){
      if(e.type==='lostpointercapture'&&e.target!==e.currentTarget)return
      if(drag&&drag.id===e.pointerId)release()
    }

    let last=-Infinity,sign=0,peak=0,prev=0,rising=0,fired=-Infinity,armed=false
    // Returning from the shop can leave an upward wheel tail over the bulb.
    trial.coastIn=()=>{
      last=fired=performance.now()
      sign=-1
      peak=prev=rising=0
      armed=false
    }
    function wheel(e){
      if(!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||dialog()||
        !e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
      const dir=Math.sign(e.deltaY),command=action(dir)
      if(!command)return
      e.preventDefault()
      e.stopPropagation()
      const now=performance.now(),delta=Math.abs(e.deltaY)*(e.deltaMode?16:1)
      const fresh=now-last>145||dir!==sign&&delta>=3
      last=now
      if(dir!==sign&&!fresh)return
      if(fresh){peak=prev=rising=0;sign=dir;armed=true}
      // Accept a new push before the previous momentum fully tails off
      // only after a substantial fall and two increasing samples.
      if(prev<peak*.45&&delta>prev+1)rising++
      else if(delta<=prev)rising=0
      const push=rising>=2&&now-fired>340
      prev=delta
      peak=Math.max(peak,delta)
      if(delta<2||(!push&&!armed))return
      armed=false
      fired=now
      peak=delta
      rising=0
      execute(command,dir,'wheel')
    }
    for(const node of [hero,root]){
      node.addEventListener('wheel',wheel,{capture:true,passive:false})
      node.addEventListener('pointerdown',start,true)
      node.addEventListener('pointermove',move,true)
      for(const name of ['pointerup','pointercancel','lostpointercapture'])
        node.addEventListener(name,end,true)
      node.addEventListener('dragstart',e=>{if(drag)e.preventDefault()})
    }
  }
})()
