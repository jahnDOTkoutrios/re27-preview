(() => {
  const motion=matchMedia('(prefers-reduced-motion: no-preference)')
  const all=q=>[...document.querySelectorAll(q)]
  if(motion.matches && 'IntersectionObserver' in window && Element.prototype.animate){
    const reveal=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting)continue
        reveal.unobserve(target)
        if(!motion.matches)continue
        const tool=target.matches('.film-tools,.figure-switch')
        const i=target.matches('.proof>*,.spec-figures button,.register>div')?[...target.parentElement.children].indexOf(target):0
        const from=tool?{clipPath:'inset(0 48% round 24px)',opacity:.1}:{opacity:0,translate:'0 18px'}
        target.animate([from,{opacity:1,translate:'0 0',clipPath:'inset(0 round 0)'}],
          {duration:tool?540:640,delay:i*54+(tool?85:0),fill:'backwards',easing:'cubic-bezier(.16,.85,.2,1)'})
      }
    },{rootMargin:'0px 0px -4% 0px'})
    for(const node of all('.scene:not(.exposure) .type, .scene:not(.exposure) .film-tools, .annotations .type,.figure-switch,.proof>*,.spec-figures button,.register>div,#preorder h2')){
      if(node.getBoundingClientRect().top>=innerHeight)reveal.observe(node)
    }
  }
  if(!document.body.matches('.dissolve'))return
  const works=matchMedia('(min-height: 465px) and (prefers-reduced-motion: no-preference)')
  const reels=all('.reel').map(el=>({el,layers:[...el.querySelectorAll('.scene')]}))
  const clamp=n=>Math.max(0,Math.min(1,n))
  function blend(){
    const active=works.matches
    document.body.classList.toggle('blend',active)
    for(const {el,layers} of reels){
      const {top,height}=el.getBoundingClientRect()
      const t=clamp(-1.5*top/height)*2
      layers.forEach((layer,i)=>{
        const alpha=i===0?1:clamp((t-i+.77)/.54)
        const caption=clamp((.5-Math.abs(t-i))/.24)
        const weight=active?alpha*alpha*(3-2*alpha):1
        const selected=!active||Math.round(t)===i
        layer.style.opacity=weight
        layer.inert=!selected
        layer.style.setProperty('--caption',active?caption:1)
        layer.style.setProperty('--travel',active?((i-t)*32)+'px':'0px')
      })
    }
  }
  document.addEventListener('re27tick',blend)
  works.addEventListener('change',blend)
  blend()
})()
