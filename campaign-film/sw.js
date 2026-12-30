// Network-first launches. Leave videos, byte ranges, pose packs and
// checkout requests to the browser. Never cache a stale campaign.
self.addEventListener('activate', event => {
  if (self.registration.navigationPreload) event.waitUntil(self.registration.navigationPreload.enable())
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || request.mode !== 'navigate') return
  const url = new URL(request.url)
  const home = self.registration.scope
  if (url.origin + url.pathname !== home && url.origin + url.pathname !== home + 'index.html') return
  event.respondWith((async () => {
    try {
      return await event.preloadResponse || await fetch(request)
    } catch {
      return new Response(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>iiode · Re27</title>
<style>
  body{margin:0;background:black;color:white;font:500 18px/1.3 Helvetica,Arial,sans-serif;display:grid;place-items:center;min-height:100svh}
  main{padding:8vw} h1{font-size:clamp(36px,7vw,72px);margin:0}
  button{border:0;border-radius:40px;background:white;color:black;padding:.8em 1.5em;font:inherit;cursor:pointer}
</style>
<main><h1>Re27</h1><p>Connect to the internet to explore the bulb.</p>
<button onclick="location.reload()">Try again</button></main></html>`,
        {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
    }
  })())
})
