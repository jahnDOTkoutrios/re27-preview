// Safari can magnify a layer drawn at overview size when the parent zooms.
// Draw each band larger, then scale it back about the same optical centre.
// Cap the seven surfaces together at the resolution of the 4096px strip.
window.re27BandScale=(planes,height,previous)=>{
  if(!height)return previous
  const factor=Math.max(1,Math.min(3,4096/(height*devicePixelRatio)))
  if(factor!==previous){
    for(const {layer,center,top,size} of planes){
      layer.style.width=25*factor+'%'
      layer.style.left=50-12.5*factor+'%'
      layer.style.height=size*factor*100+'%'
      layer.style.top=(center+(top-center)*factor)*100+'%'
    }
  }
  return factor
}
