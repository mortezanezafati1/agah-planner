const CACHE_NAME = 'agah-planner-v2.90.4-r2';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
if (event.request.mode === 'navigate') {
    event.respondWith(
  fetch(event.request)
  .then((response) => {
  if (response && response.ok) {
  const copy = response.clone();
caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
}
return response;
})
.catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
);
return;
}
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

// دریافت اعلان Web Push واقعی از سرور (حتی وقتی برنامه بسته است)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'پلنر آگاه',
    body: 'یادآور برنامه روزانه شما',
    tag: 'agah-push',
    taskId: null
  };
  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }
  const options = {
    body: payload.body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    vibrate: [200, 100, 200],
    dir: 'rtl',
    lang: 'fa',
    tag: payload.tag || 'agah-reminder',
    renotify: true,
    requireInteraction: true,
    data: { taskId: payload.taskId, url: './index.html' },
    actions: payload.taskId
      ? [
          { action: 'complete', title: '✅ انجام شد' },
          { action: 'snooze', title: '⏰ ۱۰ دقیقه بعد' }
        ]
      : [{ action: 'open', title: 'باز کردن پلنر' }]
  };
  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action;
  const taskId = event.notification.data && event.notification.data.taskId;

  if (action === 'snooze' && taskId) {
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration.showNotification(event.notification.title, {
            body: 'یادآور مجدد: ' + event.notification.body,
            icon: './icon-192.png',
            badge: './icon-192.png',
            vibrate: [200, 100, 200],
            dir: 'rtl',
            lang: 'fa',
            tag: 'snooze-' + taskId,
            data: { taskId, url: './index.html' },
            actions: [{ action: 'complete', title: '✅ انجام شد' }]
          }).then(resolve);
        }, 10 * 60 * 1000);
      })
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if (action === 'complete' && taskId) {
            client.postMessage({ type: 'COMPLETE_TASK', taskId });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./index.html');
      }
    })
  );
});
