// One job at a time. Transfer, never clone, the decoded surface.
self.onmessage = async event => {
  let bitmap
  try {
    bitmap=await createImageBitmap(event.data)
    self.postMessage(bitmap,[bitmap])
  } catch {
    bitmap?.close?.()
    self.postMessage(null)
  }
}
