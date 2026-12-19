import React, { useEffect, useState } from 'react';
import { BatteryCharging, CloudSun } from 'lucide-react';
import { ASSETS } from '../../types/cockpit';
import { CockpitFrame } from '../CockpitFrame';

interface Face2CarClockProps {
  use24Hour: boolean;
  onOpenCarInfo: () => void;
}

export const Face2CarClock: React.FC<Face2CarClockProps> = ({
  use24Hour,
  onOpenCarInfo,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [showSeconds, setShowSeconds] = useState(false);
  const [showShowroomCar, setShowShowroomCar] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState<number>(92);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const navWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; addEventListener: (e: string, cb: () => void) => void }>;
    };
    if (navWithBattery.getBattery) {
      navWithBattery
        .getBattery()
        .then((battery) => {
          setBatteryLevel(Math.round(battery.level * 100));
          battery.addEventListener('levelchange', () => {
            setBatteryLevel(Math.round(battery.level * 100));
          });
        })
        .catch(() => {});
    }
  }, []);

  const hours = use24Hour ? now.getHours() : now.getHours() % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ampm = use24Hour ? '' : now.getHours() >= 12 ? ' PM' : ' AM';

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  if (showShowroomCar) {
    return (
      <CockpitFrame backgroundSrc={ASSETS.cockpitCarFrame} hideInnerSlots={false} showDsLogo={true}>
        <div className="relative w-full h-full flex flex-col items-center justify-between py-[4%] px-[8%]">
          <button
            type="button"
            onClick={() => setShowShowroomCar(false)}
            className="mt-[2.5%] px-4 py-1.5 rounded-lg bg-black/35 backdrop-blur-md border border-white/20 text-xs font-medium text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
          >
            Voltar ao relógio e carro
          </button>

          <button
            type="button"
            onClick={onOpenCarInfo}
            className="mb-[5%] px-4 py-2 rounded-lg bg-black/35 backdrop-blur-md border border-red-500/45 text-xs font-medium text-red-300 hover:bg-red-950/45 transition-colors cursor-pointer"
          >
            Ver diagnóstico DS5
          </button>
        </div>
      </CockpitFrame>
    );
  }

  return (
    <CockpitFrame hideInnerSlots={true} showDsLogo={true}>
      <div className="relative w-full h-full flex flex-col items-center justify-center">
        {/* Luxury Clock, Date & Telemetry Cluster */}
        <div className="absolute top-[35.5%] left-[25%] right-[25%] flex flex-col items-center text-center z-20">
          <button
            type="button"
            onClick={() => setShowSeconds((prev) => !prev)}
            title="Toque para alternar segundos"
            className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-xl px-4 py-0.5 transition-transform active:scale-[0.98]"
          >
            <div className="font-hud font-semibold text-[clamp(26px,4.5vw,58px)] leading-[0.95] tracking-[0.08em] text-[#ff2b2b] text-glow-crimson tabular-nums">
              {hh}
              <span className="animate-pulse opacity-90">:</span>
              {mm}
              {showSeconds && (
                <span className="text-[0.42em] text-red-400/90 ml-1">:{ss}</span>
              )}
              {ampm && <span className="text-[0.3em] text-red-300/80 ml-1.5">{ampm}</span>}
            </div>
          </button>

          <div className="mt-1 w-32 h-px bg-gradient-to-r from-transparent via-red-500/55 to-transparent" />

          <p className="mt-1 text-[clamp(9.5px,1.08vw,14px)] font-medium text-slate-100/95 tracking-[0.04em] capitalize drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            {formattedDate}
          </p>

          <div className="mt-1 flex items-center gap-4 text-[clamp(9.5px,0.95vw,12.5px)] text-slate-200/90 tabular-nums drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            <span className="inline-flex items-center gap-1.5">
              <CloudSun className="w-[1.15em] h-[1.15em] text-amber-200/90" />
              <span>24°C</span>
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <BatteryCharging className="w-[1.15em] h-[1.15em] text-emerald-400" />
              <span>{batteryLevel}%</span>
            </span>
          </div>
        </div>

        {/* Central Perspective Road (Estrada em perspectiva central) preserving quilted background */}
        <div
          className="absolute bottom-[8%] left-[21%] right-[21%] h-[39%] pointer-events-none z-0 overflow-hidden"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 88%, transparent 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 88%, transparent 100%)',
          }}
        >
          <svg
            viewBox="0 0 600 220"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="roadAsphaltGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(14, 23, 38, 0.25)" />
                <stop offset="35%" stopColor="rgba(12, 18, 30, 0.72)" />
                <stop offset="100%" stopColor="rgba(4, 7, 13, 0.94)" />
              </linearGradient>

              <linearGradient id="roadRailCyan" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(56, 189, 248, 0.1)" />
                <stop offset="45%" stopColor="rgba(56, 189, 248, 0.72)" />
                <stop offset="100%" stopColor="rgba(224, 242, 254, 0.92)" />
              </linearGradient>

              <linearGradient id="roadInnerGuide" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(226, 232, 240, 0.06)" />
                <stop offset="55%" stopColor="rgba(148, 163, 184, 0.35)" />
                <stop offset="100%" stopColor="rgba(226, 232, 240, 0.55)" />
              </linearGradient>

              <radialGradient id="horizonGlow" cx="50%" cy="14%" r="48%">
                <stop offset="0%" stopColor="rgba(56, 189, 248, 0.35)" />
                <stop offset="55%" stopColor="rgba(56, 189, 248, 0.08)" />
                <stop offset="100%" stopColor="transparent" />
              </radialGradient>

              <filter id="roadGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Vanishing point horizon atmosphere */}
            <rect x="0" y="0" width="600" height="220" fill="url(#horizonGlow)" />

            {/* Subtle horizon line */}
            <line
              x1="120"
              y1="28"
              x2="480"
              y2="28"
              stroke="rgba(56, 189, 248, 0.25)"
              strokeWidth="1"
            />

            {/* Main perspective asphalt road trapezoid */}
            <polygon
              points="262,28 338,28 564,220 36,220"
              fill="url(#roadAsphaltGrad)"
            />

            {/* Subtle outer shoulder glow */}
            <line
              x1="262"
              y1="28"
              x2="42"
              y2="220"
              stroke="rgba(56, 189, 248, 0.22)"
              strokeWidth="8"
              filter="url(#roadGlowFilter)"
            />
            <line
              x1="338"
              y1="28"
              x2="558"
              y2="220"
              stroke="rgba(56, 189, 248, 0.22)"
              strokeWidth="8"
              filter="url(#roadGlowFilter)"
            />

            {/* Crisp outer perspective highway rails */}
            <line
              x1="262"
              y1="28"
              x2="42"
              y2="220"
              stroke="url(#roadRailCyan)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <line
              x1="338"
              y1="28"
              x2="558"
              y2="220"
              stroke="url(#roadRailCyan)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* Inner lane guide rails */}
            <line
              x1="282"
              y1="28"
              x2="162"
              y2="220"
              stroke="url(#roadInnerGuide)"
              strokeWidth="1.4"
              strokeDasharray="10 10"
            />
            <line
              x1="318"
              y1="28"
              x2="438"
              y2="220"
              stroke="url(#roadInnerGuide)"
              strokeWidth="1.4"
              strokeDasharray="10 10"
            />

            {/* Animated center highway dashes */}
            <line
              x1="300"
              y1="30"
              x2="300"
              y2="220"
              stroke="rgba(224, 242, 254, 0.65)"
              strokeWidth="2.8"
              strokeDasharray="10 14"
              className="animate-road-flow"
            />
          </svg>
        </div>

        {/* Contact shadow & subtle crimson taillight ground glow under the DS5 */}
        <div
          className="absolute bottom-[9.5%] left-1/2 -translate-x-1/2 w-[clamp(160px,22vw,260px)] h-[7%] pointer-events-none z-[5]"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 55%, rgba(0, 0, 0, 0.85) 20%, rgba(239, 68, 68, 0.22) 60%, transparent 90%)',
          }}
        />

        {/* Rear-view White DS5 transparent cutout centered on the perspective road */}
        <button
          type="button"
          onClick={() => setShowShowroomCar(true)}
          title="Toque para visualizar o DS5 completo"
          className="absolute bottom-[10.5%] left-1/2 -translate-x-1/2 w-[clamp(142px,18.5vw,224px)] aspect-[350/285] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-2xl z-10 transition-transform duration-300 hover:scale-[1.04]"
        >
          <img
            src={ASSETS.dsCarRear}
            alt="Citroën DS5 traseira na estrada"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.9)]"
          />
        </button>
      </div>
    </CockpitFrame>
  );
};
