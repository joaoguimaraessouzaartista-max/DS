import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Power, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { ActiveModal, ASSETS, FACES, FaceId, SystemSettings } from './types/cockpit';
import { Face1Splash } from './components/faces/Face1Splash';
import { Face2CarClock } from './components/faces/Face2CarClock';
import { Face3Speedometer } from './components/faces/Face3Speedometer';
import { Face4MediaPlayer } from './components/faces/Face4MediaPlayer';
import { Face5MapAccess } from './components/faces/Face5MapAccess';
import { FaceAppDrawer } from './components/faces/FaceAppDrawer';
import { FaceShowcasePhoto } from './components/faces/FaceShowcasePhoto';
import { Face11VideoIntro } from './components/faces/Face11VideoIntro';
import { Face12ThreeCar } from './components/faces/Face12ThreeCar';
import { Face13ImageCarousel } from './components/faces/Face13ImageCarousel';
import { FullscreenGalleryOverlay } from './components/ImageCarouselViewer';
import { AppSlotPickerModal } from './components/AppSlotPickerModal';
import { SystemAppModal } from './components/SystemAppModal';
import {
  DEFAULT_DRAWER_SLOTS,
  DrawerSlotsState,
  loadDrawerSlots,
  saveDrawerSlots,
} from './data/systemApps';
import { GalleryMediaItem } from './utils/imageGalleryStorage';
import { uiSoundEngine, UiSoundVariant } from './utils/uiSoundEngine';
import { OfflineIndicator, PWAInstallButton } from './components/PWAStatusControls';

const STORAGE_KEY = 'ds_cockpit_settings_v1';
const TOTAL_FACES = FACES.length; // 12 pages (indices 0..11)

const DEFAULT_SETTINGS: SystemSettings = {
  use24Hour: true,
  unit: 'km/h',
  brightness: 100,
  uiSoundsEnabled: true,
  wifiEnabled: true,
  bluetoothEnabled: true,
  cabinTempLeft: 21,
  cabinTempRight: 22,
  fanSpeed: 2,
  eqBands: [0, 0, 0, 0, 0],
};

function loadSettings(): SystemSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [activeFace, setActiveFace] = useState<FaceId>(0);
  const [settings, setSettings] = useState<SystemSettings>(loadSettings);
  const [drawerSlots, setDrawerSlots] = useState<DrawerSlotsState>(loadDrawerSlots);
  const [editingSlot, setEditingSlot] = useState<{
    drawerPage: 1 | 2 | 3;
    slotIndex: number;
    currentAppId: string;
  } | null>(null);
  const [fullscreenGallery, setFullscreenGallery] = useState<{
    items: GalleryMediaItem[];
    index: number;
  } | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isStandby, setIsStandby] = useState(false);
  const [isDevicePortrait, setIsDevicePortrait] = useState(false);
  const [orientationMode, setOrientationMode] = useState<'auto' | 'landscape' | 'portrait'>('auto');
  const [showOrientationBtn, setShowOrientationBtn] = useState(true);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Horizontal gesture tracking state (drag + velocity + wheel)
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const pointerStartX = useRef<number | null>(null);
  const pointerStartY = useRef<number | null>(null);
  const lastMovePos = useRef<number>(0);
  const lastMoveTime = useRef<number>(0);
  const velocityPxPerMs = useRef<number>(0);
  const didSwipeRef = useRef(false);
  const wheelCooldownRef = useRef<number>(0);
  const orientationHideTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isEffectivePortrait =
    orientationMode === 'portrait' || (orientationMode === 'auto' && isDevicePortrait);
  const isRotatedLandscape = isDevicePortrait && orientationMode === 'landscape';
  const isRotatedPortrait =
    !isDevicePortrait && orientationMode === 'portrait' && typeof window !== 'undefined' && window.innerWidth <= 960;
  const isDesktopVerticalFrame =
    !isDevicePortrait && orientationMode === 'portrait' && typeof window !== 'undefined' && window.innerWidth > 960;

  useEffect(() => {
    uiSoundEngine.setEnabled(settings.uiSoundsEnabled);
    if (settings.uiSoundsEnabled) {
      uiSoundEngine.preload();
    }
  }, [settings.uiSoundsEnabled]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    saveDrawerSlots(drawerSlots);
  }, [drawerSlots]);

  const revealOrientationBtn = useCallback(() => {
    setShowOrientationBtn(true);
    if (orientationHideTimerRef.current !== null) {
      window.clearTimeout(orientationHideTimerRef.current);
    }
    orientationHideTimerRef.current = window.setTimeout(() => {
      setShowOrientationBtn(false);
    }, 3000);
  }, []);

  useEffect(() => {
    revealOrientationBtn();
    const onInteract = () => revealOrientationBtn();
    window.addEventListener('pointerdown', onInteract, { passive: true });
    window.addEventListener('keydown', onInteract);
    return () => {
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('keydown', onInteract);
      if (orientationHideTimerRef.current !== null) {
        window.clearTimeout(orientationHideTimerRef.current);
      }
    };
  }, [revealOrientationBtn]);

  useEffect(() => {
    const handleResize = () => {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      setIsDevicePortrait(portrait);
      if (portrait && orientationMode === 'landscape') {
        setViewportWidth(window.innerHeight);
      } else if (!portrait && orientationMode === 'portrait') {
        setViewportWidth(window.innerWidth <= 960 ? window.innerHeight : Math.min(window.innerWidth, 440));
      } else {
        setViewportWidth(window.innerWidth);
      }
      revealOrientationBtn();
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [orientationMode, revealOrientationBtn]);

  // Global futuristic audio feedback for ALL button clicks & range ticks across every screen/modal
  useEffect(() => {
    const unlockAndPlayButton = (e: MouseEvent) => {
      if (didSwipeRef.current) return;
      uiSoundEngine.unlock();

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const btn = target.closest('button, [role="button"]') as HTMLElement | null;
      if (!btn) return;

      const explicitSound = btn.getAttribute('data-sound');
      if (explicitSound === 'none') return;
      if (explicitSound) {
        uiSoundEngine.playButtonClick(explicitSound as UiSoundVariant);
        return;
      }

      const label = (btn.getAttribute('aria-label') || btn.textContent || '').toLowerCase();
      if (label.includes('sair') || label.includes('fechar') || label.includes('cancelar')) {
        uiSoundEngine.playButtonClick('danger');
      } else {
        uiSoundEngine.playButtonClick('default');
      }
    };

    const handleSliderInput = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') {
        uiSoundEngine.playButtonClick('tick');
      }
    };

    document.addEventListener('click', unlockAndPlayButton, true);
    document.addEventListener('input', handleSliderInput, true);
    return () => {
      document.removeEventListener('click', unlockAndPlayButton, true);
      document.removeEventListener('input', handleSliderInput, true);
    };
  }, []);

  const goToFace = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_FACES - 1, target)) as FaceId;
      if (clamped !== activeFace) {
        uiSoundEngine.playSwipeTransition(clamped > activeFace ? 1 : -1);
      }
      setActiveFace(clamped);
    },
    [activeFace]
  );

  // Keyboard Left / Right navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeModal || editingSlot || fullscreenGallery || isStandby) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToFace(activeFace + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToFace(activeFace - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeFace, activeModal, editingSlot, fullscreenGallery, goToFace, isStandby]);

  const handleUpdateSettings = (patch: Partial<SystemSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleFullscreen = () => {
    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => {
          orientationApi?.lock?.('landscape').catch(() => {});
        })
        .catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleConfirmExit = () => {
    setActiveModal(null);
    setIsStandby(true);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Pointer drag + velocity gesture handlers (accounts for 90deg forced landscape rotation on portrait phones)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    uiSoundEngine.unlock();
    if (activeModal || editingSlot || fullscreenGallery || isStandby) return;
    const el = e.target as HTMLElement | null;
    if (
      el &&
      (el.tagName === 'INPUT' ||
        el.closest('[role="slider"]') ||
        el.closest('[data-no-swipe="true"]'))
    ) {
      return;
    }
    pointerStartX.current = e.clientX;
    pointerStartY.current = e.clientY;
    lastMovePos.current = isRotatedLandscape || isRotatedPortrait ? e.clientY : e.clientX;
    lastMoveTime.current = performance.now();
    velocityPxPerMs.current = 0;
    didSwipeRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null || pointerStartY.current === null) return;
    const rawDx = e.clientX - pointerStartX.current;
    const rawDy = e.clientY - pointerStartY.current;

    // Account for forced 90deg clockwise (landscape) or -90deg counter-clockwise (portrait) rotation
    const dx = isRotatedLandscape ? rawDy : isRotatedPortrait ? -rawDy : rawDx;
    const dy = isRotatedLandscape ? -rawDx : isRotatedPortrait ? rawDx : rawDy;
    const currentPos = isRotatedLandscape || isRotatedPortrait ? e.clientY : e.clientX;

    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTime.current);

    if (!isDragging) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        setIsDragging(true);
        didSwipeRef.current = true;
      } else if (Math.abs(dy) > 18) {
        pointerStartX.current = null;
        pointerStartY.current = null;
        return;
      }
    }

    if (isDragging || Math.abs(dx) > 10) {
      velocityPxPerMs.current = (currentPos - lastMovePos.current) / dt;
      lastMovePos.current = currentPos;
      lastMoveTime.current = now;

      // Elastic resistance at Face 1 and Face 10
      const atLeftEdge = activeFace === 0 && dx > 0;
      const atRightEdge = activeFace === TOTAL_FACES - 1 && dx < 0;
      setDragOffsetPx(atLeftEdge || atRightEdge ? dx * 0.22 : dx);
    }
  };

  const finishDrag = () => {
    if (pointerStartX.current === null) return;
    const width = viewportWidth || 1280;
    const distanceThreshold = Math.min(120, width * 0.14);
    const velocity = velocityPxPerMs.current;
    const flickForward = velocity < -0.35 && dragOffsetPx < -24;
    const flickBackward = velocity > 0.35 && dragOffsetPx > 24;

    if ((dragOffsetPx < -distanceThreshold || flickForward) && activeFace < TOTAL_FACES - 1) {
      goToFace(activeFace + 1);
    } else if ((dragOffsetPx > distanceThreshold || flickBackward) && activeFace > 0) {
      goToFace(activeFace - 1);
    }

    pointerStartX.current = null;
    pointerStartY.current = null;
    velocityPxPerMs.current = 0;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  // Horizontal trackpad / mouse-wheel gesture support
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (activeModal || editingSlot || fullscreenGallery || isStandby) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest('[data-no-swipe="true"]')) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 340) return;

    const absX = Math.abs(e.deltaX);
    const absY = Math.abs(e.deltaY);
    const horizontalDelta = absX > absY ? e.deltaX : e.shiftKey ? e.deltaY : 0;

    if (Math.abs(horizontalDelta) > 26) {
      wheelCooldownRef.current = now;
      if (horizontalDelta > 0 && activeFace < TOTAL_FACES - 1) {
        goToFace(activeFace + 1);
      } else if (horizontalDelta < 0 && activeFace > 0) {
        goToFace(activeFace - 1);
      }
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didSwipeRef.current) {
      e.stopPropagation();
      e.preventDefault();
      didSwipeRef.current = false;
    }
  };

  const shellStyle: React.CSSProperties = isRotatedLandscape
    ? {
        width: '100vh',
        height: '100vw',
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(90deg)',
      }
    : isRotatedPortrait
    ? {
        width: '100vh',
        height: '100vw',
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(-90deg)',
      }
    : isDesktopVerticalFrame
    ? {
        width: 'min(100vw, 440px)',
        height: '100%',
        margin: '0 auto',
      }
    : {
        width: '100%',
        height: '100%',
      };

  const handleCycleOrientation = () => {
    revealOrientationBtn();
    setOrientationMode(isEffectivePortrait ? 'landscape' : 'portrait');
  };

  const orientationButtonLabel = isEffectivePortrait ? 'Modo Horizontal' : 'Modo Vertical';

  if (isStandby) {
    return (
      <div
        style={shellStyle}
        className="bg-black flex flex-col items-center justify-center gap-6 p-6 select-none"
      >
        <img
          src={ASSETS.dsLogoSplash}
          alt="DS Standby"
          referrerPolicy="no-referrer"
          className="w-28 h-28 object-cover rounded-2xl opacity-35"
          style={{
            WebkitMaskImage:
              'radial-gradient(circle at center, black 45%, transparent 90%)',
            maskImage: 'radial-gradient(circle at center, black 45%, transparent 90%)',
          }}
        />
        <p className="font-hud text-sm tracking-[0.2em] text-slate-400 uppercase">
          Sistema Multimídia em Espera
        </p>
        <button
          type="button"
          onClick={() => {
            uiSoundEngine.playSwipeTransition(1);
            setIsStandby(false);
            setActiveFace(0);
          }}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-red-600/85 hover:bg-red-500 text-white font-medium text-sm shadow-[0_0_24px_rgba(239,68,68,0.4)] transition-all cursor-pointer"
        >
          <Power className="w-4 h-4" />
          <span>Ligar Multimídia DS</span>
        </button>
      </div>
    );
  }

  // Continuous virtual face index for smooth depth/scale/opacity parallax during drags & slides
  const virtualFace = activeFace - dragOffsetPx / Math.max(320, viewportWidth);

  const getFaceMotionStyle = (index: number): React.CSSProperties => {
    const distance = Math.min(1.2, Math.abs(virtualFace - index));
    const scale = 1 - distance * 0.065;
    const opacity = 1 - distance * 0.45;
    return {
      transform: `scale(${scale.toFixed(4)})`,
      opacity: Math.max(0.35, Number(opacity.toFixed(3))),
      transition: isDragging
        ? 'none'
        : 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1), opacity 380ms ease-out',
    };
  };

  return (
    <div
      ref={containerRef}
      style={shellStyle}
      data-orientation={isEffectivePortrait ? 'portrait' : 'landscape'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onWheel={handleWheel}
      onClickCapture={handleClickCapture}
      className={`relative bg-black overflow-hidden touch-none select-none ${
        isEffectivePortrait ? 'is-portrait' : 'is-landscape'
      } ${isDesktopVerticalFrame ? 'border-x border-white/10 shadow-[0_0_60px_rgba(0,0,0,0.9)]' : ''}`}
    >
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <OfflineIndicator />

      {(activeFace === 5 || activeFace === 6 || activeFace === 7) && (
        <div className="absolute top-2.5 left-3 z-40">
          <PWAInstallButton variant="compact" />
        </div>
      )}

      {/* Orientation Toggle:
          - On Capa 1 (activeFace === 0): small transparent manual screen-rotation icon button
          - On Capa 2..13: auto-hiding pill button (fades out after 3s of inactivity, reappears on touch) */}
      {activeFace === 0 ? (
        <button
          type="button"
          onClick={handleCycleOrientation}
          title={isEffectivePortrait ? 'Mudar para horizontal' : 'Mudar para vertical'}
          aria-label={
            isEffectivePortrait
              ? 'Girar tela para posição horizontal'
              : 'Girar tela para posição vertical'
          }
          className="absolute top-[7%] right-3 z-40 w-8 h-8 rounded-full bg-transparent hover:bg-white/10 active:scale-90 border border-white/15 flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* Tilted screen / device */}
            <rect
              x="7.5"
              y="5.5"
              width="9"
              height="13"
              rx="1.6"
              transform={isEffectivePortrait ? 'rotate(-18 12 12)' : 'rotate(18 12 12)'}
            />
            {/* Top-right rotation arrow */}
            <path d="M16.5 3.8A9 9 0 0 1 20.8 11" />
            <path d="M21 7.8v3.3h-3.3" />
            {/* Bottom-left rotation arrow */}
            <path d="M7.5 20.2A9 9 0 0 1 3.2 13" />
            <path d="M3 16.2v-3.3h3.3" />
          </svg>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleCycleOrientation}
          title="Alternar modo Vertical / Horizontal"
          className={`absolute top-2.5 right-3 z-40 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-medium text-slate-200 hover:text-white hover:border-cyan-400/50 transition-opacity duration-300 cursor-pointer ${
            showOrientationBtn ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <RotateCw className="w-3 h-3 text-cyan-300" />
          <span>{orientationButtonLabel}</span>
        </button>
      )}

      {/* 10-Face Horizontal Carousel Track */}
      <div
        className="flex h-full w-full will-change-transform"
        style={{
          transform: `translate3d(calc(${-activeFace * 100}% + ${dragOffsetPx}px), 0, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 480ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Face 1: Logo DS somente imagem */}
        <section
          aria-label="Face 1 - Logo DS"
          style={getFaceMotionStyle(0)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face1Splash isActive={activeFace === 0 && !isStandby} />
        </section>

        {/* Face 2: Carro com data e horas */}
        <section
          aria-label="Face 2 - Carro com data e horas"
          style={getFaceMotionStyle(1)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face2CarClock
            use24Hour={settings.use24Hour}
            onOpenCarInfo={() => setActiveModal('ds-car')}
          />
        </section>

        {/* Face 3: Velocímetro */}
        <section
          aria-label="Face 3 - Velocímetro"
          style={getFaceMotionStyle(2)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face3Speedometer
            unit={settings.unit}
            use24Hour={settings.use24Hour}
            isActive={activeFace === 2 && !isStandby}
          />
        </section>

        {/* Face 4: Player de música e vídeo */}
        <section
          aria-label="Face 4 - Player de música e vídeo"
          style={getFaceMotionStyle(3)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face4MediaPlayer eqBands={settings.eqBands} />
        </section>

        {/* Face 5: Acesso ao mapa */}
        <section
          aria-label="Face 5 - Acesso ao mapa"
          style={getFaceMotionStyle(4)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face5MapAccess isActive={activeFace === 4 && !isStandby} />
        </section>

        {/* Face 6: Gaveta de Apps 1 */}
        <section
          aria-label="Face 6 - Gaveta de Apps 1"
          style={getFaceMotionStyle(5)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <FaceAppDrawer
            drawerPage={1}
            slotAppIds={drawerSlots[1]}
            onOpenModal={setActiveModal}
            onNavigateFace={goToFace}
            onToggleFullscreen={handleToggleFullscreen}
            onRequestExit={() => setActiveModal('exit-confirm')}
            onRequestEditSlot={(drawerPage, slotIndex, currentAppId) =>
              setEditingSlot({ drawerPage, slotIndex, currentAppId })
            }
          />
        </section>

        {/* Face 7: Gaveta de Apps 2 */}
        <section
          aria-label="Face 7 - Gaveta de Apps 2"
          style={getFaceMotionStyle(6)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <FaceAppDrawer
            drawerPage={2}
            slotAppIds={drawerSlots[2]}
            onOpenModal={setActiveModal}
            onNavigateFace={goToFace}
            onToggleFullscreen={handleToggleFullscreen}
            onRequestExit={() => setActiveModal('exit-confirm')}
            onRequestEditSlot={(drawerPage, slotIndex, currentAppId) =>
              setEditingSlot({ drawerPage, slotIndex, currentAppId })
            }
          />
        </section>

        {/* Face 8: Gaveta de Apps 3 do sistema e botão sair */}
        <section
          aria-label="Face 8 - Sistema e Botão Sair"
          style={getFaceMotionStyle(7)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <FaceAppDrawer
            drawerPage={3}
            slotAppIds={drawerSlots[3]}
            onOpenModal={setActiveModal}
            onNavigateFace={goToFace}
            onToggleFullscreen={handleToggleFullscreen}
            onRequestExit={() => setActiveModal('exit-confirm')}
            onRequestEditSlot={(drawerPage, slotIndex, currentAppId) =>
              setEditingSlot({ drawerPage, slotIndex, currentAppId })
            }
          />
        </section>

        {/* Face 9: Nona página - DS5 Cockpit */}
        <section
          aria-label="Face 9 - DS5 Cockpit"
          style={getFaceMotionStyle(8)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <FaceShowcasePhoto variant="page9" />
        </section>

        {/* Face 10: Décima página - DS5 Perfil Cinematográfico */}
        <section
          aria-label="Face 10 - DS5 Perfil"
          style={getFaceMotionStyle(9)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <FaceShowcasePhoto variant="page10" isActive={activeFace === 9 && !isStandby} />
        </section>

        {/* Face 11: Filme DS5 em loop com som */}
        <section
          aria-label="Face 11 - Filme DS5"
          style={getFaceMotionStyle(10)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face11VideoIntro isActive={activeFace === 10 && !isStandby} />
        </section>

        {/* Face 12: Modelo 3D Interativo Citroën DS5 Hatchback */}
        <section
          aria-label="Face 12 - DS5 3D Showroom"
          style={getFaceMotionStyle(11)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face12ThreeCar isActive={activeFace === 11 && !isStandby} />
        </section>

        {/* Face 13: Carrossel de GIFs & Imagens com Tela Cheia */}
        <section
          aria-label="Face 13 - Carrossel de GIFs e Imagens"
          style={getFaceMotionStyle(12)}
          className="w-full h-full shrink-0 will-change-transform"
        >
          <Face13ImageCarousel
            onOpenFullscreen={(items, index) => setFullscreenGallery({ items, index })}
          />
        </section>
      </div>

      {/* Subtle directional edge glow when dragging */}
      {isDragging && dragOffsetPx < -30 && activeFace < TOTAL_FACES - 1 && (
        <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-cyan-500/20 to-transparent pointer-events-none z-20" />
      )}
      {isDragging && dragOffsetPx > 30 && activeFace > 0 && (
        <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-cyan-500/20 to-transparent pointer-events-none z-20" />
      )}

      {/* Left / Right Edge Slide Arrows */}
      {activeFace > 0 && (
        <button
          type="button"
          onClick={() => goToFace(activeFace - 1)}
          aria-label="Página anterior"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-14 rounded-xl bg-black/45 hover:bg-black/75 border border-white/10 hover:border-red-500/45 flex items-center justify-center text-slate-300 hover:text-white active:scale-95 transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {activeFace < TOTAL_FACES - 1 && (
        <button
          type="button"
          onClick={() => goToFace(activeFace + 1)}
          aria-label="Próxima página"
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-14 rounded-xl flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
            activeFace === 0
              ? 'bg-black/25 hover:bg-black/65 border border-white/5 hover:border-white/20 text-slate-400/60 hover:text-white'
              : 'bg-black/45 hover:bg-black/75 border border-white/10 hover:border-red-500/45 text-slate-300 hover:text-white'
          }`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      {/* Bottom Ultra-Compact 13-Page Counter + Sound Toggle */}
      <nav
        aria-label="Navegação das 13 páginas"
        className={`absolute bottom-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg transition-opacity duration-200 max-w-[92%] overflow-x-auto no-scrollbar ${
          activeFace === 0
            ? 'bg-black/25 opacity-35 hover:opacity-90'
            : 'bg-black/40 backdrop-blur-sm border border-white/10'
        }`}
      >
        {FACES.map((face) => {
          const isActive = activeFace === face.id;
          return (
            <button
              key={face.id}
              type="button"
              onClick={() => goToFace(face.id)}
              title={`${face.id + 1}. ${face.label}`}
              aria-label={`Ir para página ${face.id + 1}: ${face.label}`}
              aria-current={isActive ? 'page' : undefined}
              className={`h-4 min-w-[16px] px-1 rounded text-[9px] leading-none font-hud transition-all cursor-pointer flex items-center justify-center whitespace-nowrap active:scale-95 shrink-0 ${
                isActive
                  ? 'bg-red-600/90 text-white shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                  : 'text-slate-400/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <span className="tabular-nums">{face.id + 1}</span>
            </button>
          );
        })}

        <div className="w-px h-3 bg-white/15 mx-0.5 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() =>
            handleUpdateSettings({ uiSoundsEnabled: !settings.uiSoundsEnabled })
          }
          title={settings.uiSoundsEnabled ? 'Silenciar bipes da interface' : 'Ativar bipes da interface'}
          aria-label={settings.uiSoundsEnabled ? 'Silenciar sons' : 'Ativar sons'}
          className={`w-4 h-4 rounded flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            settings.uiSoundsEnabled
              ? 'text-cyan-300 hover:bg-white/10'
              : 'text-slate-500 hover:text-slate-300 hover:bg-white/10'
          }`}
        >
          {settings.uiSoundsEnabled ? (
            <Volume2 className="w-2.5 h-2.5" />
          ) : (
            <VolumeX className="w-2.5 h-2.5" />
          )}
        </button>
      </nav>

      {/* Hardware Brightness Dimmer Overlay */}
      {settings.brightness < 100 && (
        <div
          className="absolute inset-0 z-40 bg-black pointer-events-none"
          style={{ opacity: ((100 - settings.brightness) / 100) * 0.7 }}
        />
      )}

      {/* Interactive System App Modals */}
      <SystemAppModal
        modal={activeModal}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onClose={() => setActiveModal(null)}
        onConfirmExit={handleConfirmExit}
        onOpenGalleryFullscreen={(items, index) => setFullscreenGallery({ items, index })}
      />

      {/* 3-Second Long-Press Icon Editor Modal for Screens 6, 7, 8 */}
      {editingSlot && (
        <AppSlotPickerModal
          drawerPage={editingSlot.drawerPage}
          slotIndex={editingSlot.slotIndex}
          currentAppId={editingSlot.currentAppId}
          onSelectApp={(newAppId) => {
            setDrawerSlots((prev) => {
              const nextPage = [...prev[editingSlot.drawerPage]];
              nextPage[editingSlot.slotIndex] = newAppId;
              return {
                ...prev,
                [editingSlot.drawerPage]: nextPage,
              };
            });
            setEditingSlot(null);
          }}
          onResetDefaults={() => {
            setDrawerSlots(DEFAULT_DRAWER_SLOTS);
            setEditingSlot(null);
          }}
          onClose={() => setEditingSlot(null)}
        />
      )}

      {/* True Fullscreen Lightbox for GIFs & Images */}
      {fullscreenGallery && (
        <FullscreenGalleryOverlay
          items={fullscreenGallery.items}
          index={fullscreenGallery.index}
          onChangeIndex={(nextIndex) =>
            setFullscreenGallery((prev) => (prev ? { ...prev, index: nextIndex } : null))
          }
          onClose={() => setFullscreenGallery(null)}
        />
      )}
    </div>
  );
}
