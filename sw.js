// Only the app's static files belong here. Never cache location searches or Entur responses.
const prefix='kor-ska-vi-reis-shell-';
const version=prefix+'v10';
const files=[
 'index.html','styles.css','board.css','night.svg','manifest.webmanifest',
 'install.js','ui.js','departures.js','journeys.js','tickets.js','board.js','app.js',
 'icons/train.svg','icons/train-180.png','icons/train-192.png','icons/train-512.png'
];
const root=self.registration.scope;
const assets=new Set(files.map(file=>new URL(file,root).href));

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(version).then(cache=>cache.addAll(
  [...assets].map(url=>new Request(url,{cache:'reload'}))
 )))
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)));
  await self.clients.claim()
 })())
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||!request.url.startsWith(root))return;
 const url=new URL(request.url);
 url.search='';
 const key=url.href===root?new URL('index.html',root).href:url.href;
 if(!assets.has(key))return;
 event.respondWith(fetch(request).catch(async()=>{
  const cache=await caches.open(version);
  return await cache.match(key)||Response.error()
 }))
});
