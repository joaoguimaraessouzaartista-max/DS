import React, { useEffect, useRef, useState } from 'react';
import { Power } from 'lucide-react';
import { ActiveModal, FaceId } from '../../types/cockpit';
import { DEFAULT_DRAWER_SLOTS, SYSTEM_APPS_MAP, SystemAppDefinition } from '../../data/systemApps';
import { CockpitFrame } from '../CockpitFrame';
import { uiSoundEngine } from '../../utils/uiSoundEngine';

const LONG_PRESS_MS = 3000;
const PROGRESS_SHOW_DELAY_MS = 180;

interface FaceAppDrawerProps {
  drawerPage: 1 | 2 | 3;
  slotAppIds: string[];
  onOpenModal: (modal: ActiveModal) => void;
  onNavigateFace: (face: FaceId) => void;
  onToggleFullscreen: () => void;
  onRequestExit: () => void;
  onRequestEditSlot: (drawerPage: 1 | 2 | 3, slotIndex: number, currentAppId: string) => void;
}

export const FaceAppDrawer: React.FC<FaceAppDrawerProps> = ({
  drawerPage,
  slotAppIds,
  onOpenModal,
  onNavigateFace,
  onToggleFullscreen,
  onRequestExit,
  onRequestEditSlot,
}) => {
  const [holdingSlot, setHoldingSlot] = useState<{ index: number; progress: number } | null>(null);

  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<{
    index: number;
    appId: string;
    startTime: number;
    startX: number;
    startY: number;
  } | null>(null);
  const longPressTriggeredRef = useRef(false);

  const cancelHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = null;
    setHoldingSlot(null);
  };

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
      }
    };
  }, []);

  const openLink = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const executeAppAction = (app: SystemAppDefinition) => {
    switch (app.action.type) {
      case 'modal':
        onOpenModal(app.action.modal);
        break;
      case 'face':
        onNavigateFace(app.action.face);
        break;
      case 'link':
        openLink(app.action.url);
        break;
      case 'fullscreen':
        onToggleFullscreen();
        break;
      case 'exit':
        onRequestExit();
        break;
    }
  };

  const resolvedIds =
    slotAppIds.length === 7 ? slotAppIds : DEFAULT_DRAWER_SLOTS[drawerPage];

  const items: SystemAppDefinition[] = resolvedIds.map(
    (id, i) => SYSTEM_APPS_MAP[id] || SYSTEM_APPS_MAP[DEFAULT_DRAWER_SLOTS[drawerPage][i]]
  );

  const handleSlotPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number,
    appId: string
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelHold();
    longPressTriggeredRef.current = false;

    const startTime = performance.now();
    holdStartRef.current = {
      index,
      appId,
      startTime,
      startX: e.clientX,
      startY: e.clientY,
    };

    const tick = () => {
      const current = holdStartRef.current;
      if (!current) return;
      const elapsed = performance.now() - current.startTime;

      if (elapsed >= LONG_PRESS_MS) {
        longPressTriggeredRef.current = true;
        uiSoundEngine.playEditUnlock();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(35);
          } catch {
            // Ignore vibration restrictions
          }
        }
        const editIdx = current.index;
        const editAppId = current.appId;
        cancelHold();
        onRequestEditSlot(drawerPage, editIdx, editAppId);
        return;
      }

      if (elapsed >= PROGRESS_SHOW_DELAY_MS) {
        const pct = Math.min(1, (elapsed - PROGRESS_SHOW_DELAY_MS) / (LONG_PRESS_MS - PROGRESS_SHOW_DELAY_MS));
        setHoldingSlot({ index: current.index, progress: pct });
      }

      holdRafRef.current = requestAnimationFrame(tick);
    };

    holdRafRef.current = requestAnimationFrame(tick);
  };

  const handleSlotPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const current = holdStartRef.current;
    if (!current) return;
    const dist = Math.hypot(e.clientX - current.startX, e.clientY - current.startY);
    // Cancel 3s hold immediately if user starts swiping horizontally between faces
    if (dist > 10) {
      cancelHold();
    }
  };

  const caption =
    drawerPage === 1
      ? 'APPS · 1 / 3'
      : drawerPage === 2
      ? 'APPS · 2 / 3'
      : 'SISTEMA · 3 / 3';

  const ringCircumference = 2 * Math.PI * 18;

  return (
    <CockpitFrame hideInnerSlots={true} showDsLogo={true} bottomCaption={caption}>
      <div className="absolute left-[23.5%] right-[23.5%] top-[44.5%] flex flex-col items-center">
        {/* 7 editable crimson-outlined rounded square slots */}
        <div className="w-full grid grid-cols-7 gap-[1.8%]">
          {items.map((item, slotIndex) => {
            const isHolding = holdingSlot?.index === slotIndex;
            const progress = isHolding ? holdingSlot.progress : 0;
            const remainingSec = Math.max(1, Math.ceil((1 - progress) * 3));

            return (
              <button
                key={`${drawerPage}-${slotIndex}-${item.id}`}
                type="button"
                data-sound={item.isExit ? 'danger' : 'app'}
                onPointerDown={(e) => handleSlotPointerDown(e, slotIndex, item.id)}
                onPointerMove={handleSlotPointerMove}
                onPointerUp={cancelHold}
                onPointerCancel={cancelHold}
                onPointerLeave={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  if (longPressTriggeredRef.current) {
                    e.preventDefault();
                    e.stopPropagation();
                    longPressTriggeredRef.current = false;
                    return;
                  }
                  executeAppAction(item);
                }}
                className="group relative flex flex-col items-center focus-visible:outline-none cursor-pointer touch-pan-x"
              >
                <div
                  className={`relative w-full aspect-square rounded-xl flex items-center justify-center overflow-hidden transition-all duration-150 group-active:scale-95 ${
                    isHolding
                      ? 'bg-cyan-950/60 border-2 border-cyan-400 shadow-[0_0_22px_rgba(56,189,248,0.65)] scale-95'
                      : item.isExit
                      ? 'bg-red-950/35 backdrop-blur-[1.5px] border-2 border-red-500 shadow-[0_0_18px_rgba(239,68,68,0.45)] group-hover:bg-red-900/55'
                      : 'bg-black/15 backdrop-blur-[1.5px] slot-crimson group-hover:bg-red-950/25'
                  }`}
                >
                  {item.imageSrc ? (
                    <img
                      src={item.imageSrc}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover mix-blend-lighten"
                    />
                  ) : (
                    item.renderIcon()
                  )}

                  {/* 3-second hold circular progress overlay */}
                  {isHolding && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                      <svg viewBox="0 0 44 44" className="w-[74%] h-[74%] -rotate-90">
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke="rgba(255,255,255,0.2)"
                          strokeWidth="3.5"
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringCircumference * (1 - progress)}
                        />
                      </svg>
                      <span className="absolute font-hud text-[clamp(9px,1vw,12px)] font-bold text-cyan-200 tabular-nums">
                        {remainingSec}s
                      </span>
                    </div>
                  )}
                </div>

                <span
                  className={`mt-1.5 text-[clamp(8px,0.9vw,12px)] font-medium truncate max-w-full tracking-tight ${
                    isHolding
                      ? 'text-cyan-300 font-semibold'
                      : item.isExit
                      ? 'text-red-300 font-semibold'
                      : 'text-slate-200/90 group-hover:text-white'
                  }`}
                >
                  {isHolding ? 'Editando...' : item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subtle 3s edit hint & Exit button on Face 8 */}
        <div className="mt-[2%] flex items-center justify-center gap-3">
          <span className="text-[clamp(8px,0.78vw,10px)] text-slate-400/80 tracking-wide">
            Segure qualquer ícone por 3s para trocar o app
          </span>
          {drawerPage === 3 && (
            <button
              type="button"
              data-sound="danger"
              onClick={onRequestExit}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-600/80 hover:bg-red-500 active:scale-95 border border-red-400/50 text-[clamp(9px,0.85vw,11px)] font-medium text-white shadow-[0_0_12px_rgba(239,68,68,0.3)] transition-all cursor-pointer"
            >
              <Power className="w-3 h-3" />
              <span>Sair</span>
            </button>
          )}
        </div>
      </div>
    </CockpitFrame>
  );
};
