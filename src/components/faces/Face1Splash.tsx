import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { ASSETS } from '../../types/cockpit';

const CAPA1_WELCOME_VOLUME = 0.72; // Voz de boas-vindas nítida ao iniciar
const CAPA1_AMBIENT_VOLUME = 0.14; // Música ambiente bem baixinho em seguida

interface Face1SplashProps {
  isActive: boolean;
}

/**
 * Capa 1: Abertura cinematográfica DS Automobiles.
 * - Ao iniciar o aplicativo, reproduz `mo_a_aviao_b73ca803.wav` uma única vez.
 * - Assim que termina, continua automaticamente com a música ambiente (`musica1`) bem baixinho em loop.
 * - Ao trocar de capa, pausa o áudio; ao retornar à Capa 1 depois, continua na música ambiente.
 */
export const Face1Splash: React.FC<Face1SplashProps> = ({ isActive }) => {
  const welcomeAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  // Tracks whether the one-time startup welcome audio has already finished or been passed
  const welcomeCompletedRef = useRef(false);
  const welcomeStartedRef = useRef(false);
  const [needsSoundUnlock, setNeedsSoundUnlock] = useState(false);

  const startAmbientMusic = useCallback(() => {
    const music = musicAudioRef.current;
    if (!music || !isActiveRef.current) return;
    music.volume = CAPA1_AMBIENT_VOLUME;
    music.currentTime = 0;
    const playPromise = music.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setNeedsSoundUnlock(false);
        })
        .catch(() => {
          setNeedsSoundUnlock(true);
        });
    }
  }, []);

  const startWelcomeThenMusic = useCallback(() => {
    const welcome = welcomeAudioRef.current;
    const music = musicAudioRef.current;
    if (!isActiveRef.current) return;

    if (welcomeCompletedRef.current || !welcome) {
      startAmbientMusic();
      return;
    }

    if (music) {
      music.pause();
      music.currentTime = 0;
    }

    welcome.volume = CAPA1_WELCOME_VOLUME;
    if (!welcomeStartedRef.current) {
      welcome.currentTime = 0;
    }

    const playPromise = welcome.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          welcomeStartedRef.current = true;
          setNeedsSoundUnlock(false);
        })
        .catch(() => {
          // Browser blocked autoplay before user interaction
          setNeedsSoundUnlock(true);
        });
    }
  }, [startAmbientMusic]);

  useEffect(() => {
    const welcome = welcomeAudioRef.current;
    const music = musicAudioRef.current;

    if (isActive) {
      startWelcomeThenMusic();
    } else {
      if (welcome) {
        welcome.pause();
        welcome.currentTime = 0;
        // Leaving Capa 1 after welcome began counts as having passed initial startup
        if (welcomeStartedRef.current) {
          welcomeCompletedRef.current = true;
        }
      }
      if (music) {
        music.pause();
        music.currentTime = 0;
      }
      setNeedsSoundUnlock(false);
    }
  }, [isActive, startWelcomeThenMusic]);

  // If browser blocked initial autoplay on load, start cleanly on first tap/key while still on Capa 1
  useEffect(() => {
    if (!isActive || !needsSoundUnlock) return;

    const unlockAndPlay = () => {
      window.setTimeout(() => {
        if (!isActiveRef.current) return;
        startWelcomeThenMusic();
      }, 60);
    };

    window.addEventListener('pointerup', unlockAndPlay, { once: true });
    window.addEventListener('keydown', unlockAndPlay, { once: true });
    return () => {
      window.removeEventListener('pointerup', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };
  }, [isActive, needsSoundUnlock, startWelcomeThenMusic]);

  const handleWelcomeEnded = () => {
    welcomeCompletedRef.current = true;
    startAmbientMusic();
  };

  const handleManualPlay = () => {
    startWelcomeThenMusic();
  };

  const playState: React.CSSProperties = {
    animationPlayState: isActive ? 'running' : 'paused',
  };

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at center, rgba(28, 30, 38, 0.5) 0%, rgba(4, 6, 9, 0.96) 72%, #000000 100%)',
      }}
    >
      {/* One-time startup announcement audio */}
      <audio
        ref={welcomeAudioRef}
        src={ASSETS.capa1WelcomeVoice}
        preload="auto"
        onEnded={handleWelcomeEnded}
        onError={handleWelcomeEnded}
      />

      {/* Ambient background music that continues after welcome voice finishes */}
      <audio
        ref={musicAudioRef}
        src={ASSETS.capa1Music}
        loop
        preload="auto"
      />

      {/* Deep cinematic backdrop with slow camera pan & counter-depth drift */}
      <img
        src={ASSETS.dsLogoSplash}
        alt="Fundo Cinematográfico DS"
        referrerPolicy="no-referrer"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover opacity-40 blur-[2px] pointer-events-none animate-ds-cinema-bg"
        style={playState}
      />

      {/* Dramatic film vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 66% 70% at 50% 50%, transparent 25%, rgba(0, 0, 0, 0.84) 76%, #000000 100%)',
        }}
      />

      {/* Anamorphic horizontal studio lens flare behind DS emblem */}
      <div
        className="absolute w-[78%] h-[2px] pointer-events-none blur-[1px] animate-ds-cinema-flare"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(239,68,68,0.28) 22%, rgba(255,255,255,0.65) 50%, rgba(239,68,68,0.28) 78%, transparent 100%)',
          animationPlayState: isActive ? 'running' : 'paused',
        }}
      />

      {/* Secondary soft crimson-silver atmospheric halo */}
      <div
        className="absolute w-[46%] aspect-square rounded-full pointer-events-none blur-3xl animate-ds-cinema-flare"
        style={{
          background:
            'radial-gradient(circle, rgba(220, 38, 38, 0.25) 0%, rgba(226, 232, 240, 0.14) 42%, transparent 72%)',
          animationPlayState: isActive ? 'running' : 'paused',
        }}
      />

      {/* Subtle floating studio bokeh particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <span
          className="absolute left-[22%] top-[34%] w-1.5 h-1.5 rounded-full bg-white/45 blur-[0.5px] animate-ds-cinema-dust"
          style={playState}
        />
        <span
          className="absolute right-[24%] top-[28%] w-2 h-2 rounded-full bg-red-400/35 blur-[1px] animate-ds-cinema-dust"
          style={{ ...playState, animationDelay: '-3.5s' }}
        />
        <span
          className="absolute left-[31%] bottom-[26%] w-1 h-1 rounded-full bg-slate-200/40 animate-ds-cinema-dust"
          style={{ ...playState, animationDelay: '-6s' }}
        />
        <span
          className="absolute right-[29%] bottom-[32%] w-1.5 h-1.5 rounded-full bg-white/35 blur-[0.5px] animate-ds-cinema-dust"
          style={{ ...playState, animationDelay: '-1.8s' }}
        />
      </div>

      {/* Sculpted DS Logo centerpiece with slow cinematic 3D dolly push & pan */}
      <div
        className="relative h-[82%] [.is-portrait_&]:h-auto [.is-portrait_&]:w-[88%] aspect-[2/3] flex items-center justify-center animate-ds-cinema-emblem"
        style={playState}
      >
        <img
          src={ASSETS.dsLogoSplash}
          alt="Logo DS Automobiles"
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover scale-105 pointer-events-none mix-blend-lighten drop-shadow-[0_28px_46px_rgba(0,0,0,0.92)]"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 78% at 50% 50%, black 52%, transparent 96%)',
            maskImage:
              'radial-gradient(ellipse 75% 78% at 50% 50%, black 52%, transparent 96%)',
          }}
        />

        {/* Metallic specular light sweep across the emblem */}
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 70% 74% at 50% 50%, black 46%, transparent 90%)',
            maskImage:
              'radial-gradient(ellipse 70% 74% at 50% 50%, black 46%, transparent 90%)',
          }}
        >
          <div
            className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/20 to-transparent animate-ds-cinema-sweep"
            style={playState}
          />
        </div>
      </div>

      {/* Widescreen Cinema Letterbox Bars (top & bottom) + Subtle Film Subtitle */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-[5.5%] bg-gradient-to-b from-black via-black/95 to-black/75 border-b border-white/10" />
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[5.5%] bg-gradient-to-t from-black via-black/95 to-black/75 border-t border-white/10" />

      <div className="pointer-events-none absolute bottom-[7.5%] left-1/2 -translate-x-1/2 z-10 text-center">
        <span className="font-hud text-[clamp(8px,0.95vw,12px)] tracking-[0.42em] text-slate-200/75 uppercase drop-shadow">
          DS AUTOMOBILES · SPIRIT OF AVANT-GARDE
        </span>
      </div>

      {/* Shown only if browser autoplay policy requires a first tap */}
      {isActive && needsSoundUnlock && (
        <button
          type="button"
          onClick={handleManualPlay}
          className="absolute top-[8%] left-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/55 backdrop-blur-md border border-white/15 text-xs font-medium text-white/90 hover:bg-black/80 transition-colors cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5 text-red-400" />
          <span>Ativar áudio inicial</span>
        </button>
      )}
    </div>
  );
};
