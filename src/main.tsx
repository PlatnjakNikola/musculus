// Only latin and latin-ext: Croatian letters live in latin-ext, the rest would just bloat the offline cache.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-ext-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-ext-600.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/space-grotesk/latin-ext-700.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { popraviSpojeneVjezbe } from './akcije';
import { App } from './App';

// Everything lives only on this device: ask the browser not to clear it when space runs low.
navigator.storage?.persist?.().catch(() => undefined);
// After a deploy the old page can ask for a file the new version no longer has; a reload picks up the new one.
window.addEventListener('vite:preloadError', () => window.location.reload());

// Old exercise ids are fixed before the first read, so no screen ever meets one. A failure must not block the app.
popraviSpojeneVjezbe().catch(() => undefined).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
