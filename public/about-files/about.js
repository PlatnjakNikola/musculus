// What the button does on this phone. Without this file it simply opens the app.
(() => {
  const ua = navigator.userAgent;
  // An iPad says it's a Mac; the touch screen gives it away.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const gumbi = document.querySelectorAll('[data-otvori]');
  const natpis = (t) => gumbi.forEach((g) => { g.textContent = t; });
  const naDodir = (radi) => gumbi.forEach((g) => { g.onclick = (e) => { e.preventDefault(); radi(); }; });

  // The button that stays on the screen steps aside while one of the two in the page is there: never two at once.
  const stalni = document.querySelector('.stalni'), uStranici = new Set();
  const gleda = new IntersectionObserver((z) => {
    for (const { target, isIntersecting } of z) uStranici[isIntersecting ? 'add' : 'delete'](target);
    stalni.classList.toggle('skriven', uStranici.size > 0);
  }, { threshold: .6 });
  gumbi.forEach((g) => { if (g !== stalni) gleda.observe(g); });

  // Opened from the app's own settings: there is nothing to install.
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { natpis('Back to the app'); return; }

  // Chrome can put it on the phone itself, and says when: then the button does that, until it's done or turned down.
  addEventListener('beforeinstallprompt', (ponuda) => {
    ponuda.preventDefault();
    if (ios) return;
    natpis('Install Musculus');
    document.querySelector('[data-uz]').innerHTML = 'Free. Or <a href="/">use it in the browser</a>.';
    naDodir(async () => {
      gumbi.forEach((g) => { g.onclick = null; });
      ponuda.prompt();
      await ponuda.userChoice;
      natpis('Open Musculus');
    });
  });

  if (!ios) return;
  const prozor = document.getElementById('iphone');
  if (!prozor.showModal) return;
  // Inside Instagram and the like there is no Share menu with "Add to Home Screen". They leave "Safari/" out of their name.
  const tudi = !/Safari\//.test(ua) || /Instagram|FBA[NV]|Line\/|TikTok|musical_ly|Snapchat/.test(ua);
  // Since iOS 26 Safari keeps Share behind the three dots. Other browsers have it in their bar.
  const novi = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) >= 26 && !/CriOS|FxiOS|EdgiOS/.test(ua);
  prozor.querySelectorAll('[data-kad]').forEach((e) => { e.hidden = e.dataset.kad !== (tudi ? 'tudi' : novi ? 'novi' : 'stari'); });
  if (tudi) prozor.querySelectorAll('[data-koraci], .uz').forEach((e) => { e.hidden = true; });
  natpis(/iPad|Macintosh/.test(ua) ? 'Put it on your iPad' : 'Put it on your iPhone');
  document.querySelector('[data-uz]').textContent = 'Free, no App Store needed.';
  naDodir(() => prozor.showModal());
  prozor.onclick = (e) => { if (e.target === prozor) prozor.close(); };
})();
