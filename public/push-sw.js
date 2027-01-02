/* Push messages, added to the service worker (vite.config.ts). A message is {v: 'odmor' | 'trening' | 'prijatelji' | 'proba', ...}. */
const ODMOR = '/__odmor';

/** When the rest running in the app ends (src/lib/obavijesti.ts keeps it), 0 without one. */
async function krajOdmora() {
  const r = await caches.match(ODMOR, { cacheName: 'musculus-odmor' });
  return r ? Number(await r.text()) || 0 : null;
}

/** What to say in the app's language (src/lib/jezik.ts keeps it); nothing when that is English. */
async function prijevod() {
  const r = await caches.match('/__obavijesti', { cacheName: 'musculus-jezici' }).catch(() => undefined);
  return r ? r.json().catch(() => ({})) : {};
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* an empty message still has to show something */ }
  e.waitUntil((async () => {
    const prozori = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const gleda = prozori.some((w) => w.visibilityState === 'visible');
    // A rest that was skipped, or already followed by another, has nothing to say any more.
    const spremljeno = d.v === 'odmor' && d.kraj ? await krajOdmora() : null;
    const suvisno = d.v === 'odmor' && (gleda || (spremljeno !== null && spremljeno !== d.kraj));
    const p = await prijevod(), [odmor, sljedeca] = p.odmor || ['Rest is over', 'Time for your next set.'], [radi, izgled] = p.proba || ['Notifications work', 'This is how the end of a rest will look.'];
    const n = d.v === 'trening' ? { naslov: d.naslov || 'Time to train', tekst: d.tekst || '', oznaka: 'trening', put: '/' }
      : d.v === 'prijatelji' ? { naslov: d.naslov || 'Your friends are training', tekst: d.tekst || '', oznaka: 'prijatelji', put: '/liga#prijatelji' }
      : d.v === 'proba' ? { naslov: radi, tekst: izgled, oznaka: 'proba', put: '/' }
        : { naslov: odmor, tekst: sljedeca, oznaka: 'odmor', put: '/trening' };
    // An iPhone stops delivering to an app that shows nothing for a message, so a needless one shows and goes at once.
    await self.registration.showNotification(n.naslov, {
      body: n.tekst, tag: n.oznaka, icon: '/icon-192.png', badge: '/badge-96.png', data: { put: n.put },
      ...(suvisno ? { silent: true } : { renotify: true, vibrate: [200, 100, 200] })
    });
    if (suvisno) for (const x of await self.registration.getNotifications({ tag: n.oznaka })) x.close();
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const put = (e.notification.data && e.notification.data.put) || '/';
  e.waitUntil((async () => {
    const prozori = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // The app is open somewhere: bring it back just as it was left.
    for (const w of prozori) if ('focus' in w) return w.focus();
    return self.clients.openWindow(put);
  })());
});
