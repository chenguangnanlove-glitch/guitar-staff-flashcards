const cacheName='pitch-check-balance-v1';
const files=['./','./listener.js','./page.js','./vendor/pitchy-4.1.0.js','./vendor/fft-4.0.4.js',
  '../js/staff.js','../js/levels.js','../js/music.js','../vendor/vexflow.js'];
const urls=new Set(files.map(path=>new URL(path,self.location.href).href));
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(files))
));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  url.search='';
  if(urls.has(url.href)) event.respondWith(caches.open(cacheName).then(async cache=>
    await cache.match(url.href) || fetch(event.request)));
});
