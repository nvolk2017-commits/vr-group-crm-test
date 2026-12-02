// Only display notifications. Authenticated CRM screens and API responses always use the network.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  const scope=self.registration.scope;
  event.waitUntil(self.registration.showNotification('VR GROUP · Задачи',{
    body:'У вас новое уведомление в CRM',
    icon:new URL('assets/app-192.png',scope).href,tag:'vrgroup-task-inbox',renotify:true,
    data:{url:new URL('./?inbox=1#tasks',scope).href}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL('./?inbox=1#tasks',self.registration.scope).href;
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=windows.find(c=>c.url.startsWith(self.registration.scope));
    if(client){const opened=await client.navigate(url);if(opened)return opened.focus();}
    return self.clients.openWindow(url);
  })());
});
