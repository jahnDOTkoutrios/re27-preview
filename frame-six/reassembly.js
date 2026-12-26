// Both the scroll-driven Chapters page and the pinned scenes use the same
// camera and render samples. The interface stays in screen coordinates.
window.re27Reassembly=(()=>{
  function smooth(x){
    x=Math.min(1,Math.max(0,x))
    return x*x*(3-2*x)
  }
  function offset(height,mobile){
    return height?Math.round(height*(mobile?-.009:.0075))/height:0
  }
  function sample(phase,from,maxZoom,overview){
    const progress=smooth(phase/.86)
    const detail=1-smooth(phase/.11)
    const left=1-progress,z0=Math.min(maxZoom,from.z)
    const z=z0/(1+(z0-1)*progress)
    // Release the inspection layers before the first moving render frame.
    // The camera reaches its final framing exactly as the socket seats.
    const pose=left===0?overview:{
      z,y:from.y/from.z*z*left,
      frameShift:(from.frameShift||0)*left+overview.frameShift*progress,
      approach:smooth(z0-1)*left,
      spacing:(from.spacing||0)*detail,depthMix:detail
    }
    return {pose,spread:1-smooth((phase-.11)/.75),power:smooth((phase-.86)/.14)}
  }
  return {duration:1050,offset,sample}
})()
