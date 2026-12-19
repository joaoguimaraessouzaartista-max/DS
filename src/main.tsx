import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { ASSETS } from './types/cockpit';

// Register Service Worker and warm-cache large media (MP4 video + key audio) for offline playback
registerSW({
  immediate: true,
  onRegisteredSW() {
    warmOfflineMediaCache();
  },
});

async function warmOfflineMediaCache() {
  if (typeof window === 'undefined' || !('caches' in window) || !navigator.onLine) {
    return;
  }

  try {
    const videoCache = await caches.open('ds-video-offline-v1');
    const cachedVideo = await videoCache.match(ASSETS.introFilm);
    if (!cachedVideo) {
      const res = await fetch(ASSETS.introFilm);
      if (res.ok && res.status === 200) {
        await videoCache.put(ASSETS.introFilm, res);
      }
    }
  } catch {
    // Ignore transient warm-cache errors; runtime caching will also capture on playback
  }

  try {
    const audioCache = await caches.open('ds-audio-offline-v1');
    const audioUrls = [
      ASSETS.capa1Music,
      ASSETS.capa1WelcomeVoice,
      ASSETS.uiToneSound,
      ASSETS.ferrariEngineSound,
      ASSETS.ferrari458EngineSound,
      ASSETS.accelEffectEngineSound,
      ASSETS.dsSurvoltEngineSound,
    ];
    for (const url of audioUrls) {
      const existing = await audioCache.match(url);
      if (!existing) {
        const res = await fetch(url);
        if (res.ok && res.status === 200) {
          await audioCache.put(url, res);
        }
      }
    }
  } catch {
    // Ignore transient audio warm-cache errors
  }
}

// Tier 1 Google Maps Platform quota & auth failure monitoring
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
