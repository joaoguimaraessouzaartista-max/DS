import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../types/cockpit';

interface Face11VideoIntroProps {
  isActive: boolean;
}

/**
 * Página 11: Somente o vídeo DS5 reproduzindo em looping contínuo enquanto o usuário está nela,
 * sem botões ou controles sobrepostos, com suporte completo ao modo offline via Cache API.
 */
export const Face11VideoIntro: React.FC<Face11VideoIntroProps> = ({ isActive }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  const [videoSrc, setVideoSrc] = useState<string>(ASSETS.introFilm);
  const objectUrlRef = useRef<string | null>(null);
  const triedOfflineBlobRef = useRef(false);

  const startLoopingPlayback = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isActiveRef.current) return;

    video.loop = true;

    // Try unmuted continuous autoplay first; if blocked by browser policy, immediately play muted
    // without showing any button, and unmute on next user interaction anywhere.
    video.muted = false;
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        if (!isActiveRef.current) return;
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('playsinline', 'true');

    if (isActive) {
      startLoopingPlayback();
    } else {
      video.pause();
    }
  }, [isActive, startLoopingPlayback]);

  // If browser blocked initial unmuted autoplay, silently unmute on first touch/key while active
  useEffect(() => {
    if (!isActive) return;

    const unlockAudioSilently = () => {
      const video = videoRef.current;
      if (!video || !isActiveRef.current) return;
      if (video.muted) {
        video.muted = false;
      }
      if (video.paused) {
        video.play().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlockAudioSilently, { passive: true });
    window.addEventListener('keydown', unlockAudioSilently);
    return () => {
      window.removeEventListener('pointerdown', unlockAudioSilently);
      window.removeEventListener('keydown', unlockAudioSilently);
    };
  }, [isActive]);

  // Cleanup any offline Blob URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const handleVideoError = async () => {
    if (triedOfflineBlobRef.current || typeof caches === 'undefined') return;
    triedOfflineBlobRef.current = true;

    try {
      const cached = await caches.match(ASSETS.introFilm);
      if (!cached) return;
      const blob = await cached.blob();
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setVideoSrc(url);
    } catch {
      // Ignore cache lookup failure
    }
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden select-none">
      <div className="relative w-full max-w-[1640px] aspect-video max-h-full overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          src={videoSrc}
          autoPlay={isActive}
          loop
          playsInline
          preload="auto"
          onLoadedData={() => {
            if (isActiveRef.current && videoRef.current?.paused) {
              startLoopingPlayback();
            }
          }}
          onCanPlay={() => {
            if (isActiveRef.current && videoRef.current?.paused) {
              startLoopingPlayback();
            }
          }}
          onEnded={() => {
            const video = videoRef.current;
            if (video && isActiveRef.current) {
              video.currentTime = 0;
              video.play().catch(() => {});
            }
          }}
          onError={handleVideoError}
          className="w-full h-full object-contain pointer-events-none"
        />
      </div>
    </div>
  );
};
