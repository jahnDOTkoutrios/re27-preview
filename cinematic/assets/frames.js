// Adapted from MotionSites cinematic-scroll, MIT. See licenses.txt.
// Only the local render files enter this worker. Never seek a playing video.
importScripts('./mp4box.all.min.js')

function demux(buffer) {
  const file = MP4Box.createFile(), samples = []
  let config, failure
  file.onError = error => { failure = error }
  file.onReady = info => {
    const track = info.videoTracks[0]
    const avc = file.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0].avcC
    const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN)
    avc.write(ds)
    config = {
      codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height,
      description: new Uint8Array(ds.buffer, 8)
    }
    file.setExtractionOptions(track.id, null, { nbSamples: track.nb_samples })
    file.start()
  }
  file.onSamples = (_, __, batch) => samples.push(...batch)
  buffer.fileStart = 0
  file.appendBuffer(buffer)
  file.flush()
  if (failure || !config || !samples.length) throw Error(failure || 'Empty movie')
  return { config, samples }
}

onmessage = async ({ data: { id, url, maxWidth } }) => {
  let decoder, failure
  const jobs = new Set()
  try {
    const res = await fetch(url, { mode: 'same-origin' })
    if (!res.ok) throw Error('Movie request ' + res.status)
    const { config, samples } = demux(await res.arrayBuffer())
    const w = Math.min(maxWidth, config.codedWidth)
    const h = Math.round(config.codedHeight * w / config.codedWidth)
    const cv = new OffscreenCanvas(w, h)
    const ctx = cv.getContext('2d', { alpha: false })
    postMessage({ id, count: samples.length })

    // B-frames are encoded out of display order. Use display timestamps,
    // independent of any initial composition offset or asynchronous JPEG work.
    const stamp = s => Math.round(1e6 * s.cts / s.timescale)
    const order = new Map(samples.map(stamp).sort((a,b) => a-b).map((t,i) => [t,i]))
    decoder = new VideoDecoder({
      output(frame) {
        const index = order.get(frame.timestamp)
        try { ctx.drawImage(frame, 0, 0, w, h) }
        finally { frame.close() }
        const job = cv.convertToBlob({ type: 'image/jpeg', quality: .9 })
          .then(blob => postMessage({ id, index, blob }))
          .catch(error => { failure = error })
          .finally(() => jobs.delete(job))
        jobs.add(job)
      },
      error(error) { failure = error }
    })
    decoder.configure(config)
    for (const s of samples) {
      // Limit in-flight surfaces, especially on a high-DPI phone.
      while (!failure && (decoder.decodeQueueSize >= 8 || jobs.size >= 6)) {
        if (jobs.size) await Promise.race(jobs)
        else await new Promise(resolve => setTimeout(resolve, 2))
      }
      if (failure) throw failure
      decoder.decode(new EncodedVideoChunk({
        type: s.is_sync ? 'key' : 'delta', timestamp: stamp(s),
        duration: Math.round(1e6 * s.duration / s.timescale), data: s.data
      }))
    }
    await decoder.flush()
    await Promise.all(jobs)
    if (failure) throw failure
    postMessage({ id, done: true })
  } catch (e) {
    postMessage({ id, error: String(e) })
  } finally {
    if (decoder && decoder.state !== 'closed') decoder.close()
  }
}
