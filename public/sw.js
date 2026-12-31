self.addEventListener('push', function (event) {
  let data = { title: 'Alert', body: 'New notification' };
  try {
    data = event.data.json();
  } catch (e) { }
  const title = data.title || 'Alert';
  const options = { body: data.body || '', icon: '/favicon.ico' };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
