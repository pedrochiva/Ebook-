const CACHE_NAME = 'ebookhub-shell-v2';
const OFFLINE_URL = '/offline.html';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll([OFFLINE_URL, '/css/style.css', '/'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cached = await caches.match(event.request);
    return cached || (event.request.mode === 'navigate' ? caches.match(OFFLINE_URL) : Response.error());
  }));
});

self.addEventListener('push', event => {
  let data={title:'EbookHub',body:'Tem uma nova notificação.',url:'/'};
  try { if(event.data) data={...data,...event.data.json()}; } catch { if(event.data) data.body=event.data.text(); }
  event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',data:{url:data.url||'/'},tag:data.tag||'ebookhub-notification'}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close(); const target=new URL(event.notification.data?.url||'/',self.location.origin).href;
  event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{for(const client of list){if(client.url.startsWith(self.location.origin)&&'focus'in client)return client.navigate(target).then(c=>c?.focus()||client.focus());}return clients.openWindow(target);}));
});
