import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../types/cockpit';
import { uiSoundEngine } from '../../utils/uiSoundEngine';

interface FaceShowcasePhotoProps {
  variant: 'page9' | 'page10';
  isActive?: boolean;
}

const Ds5AlloyWheelSvg: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full">
    <defs>
      <radialGradient id="ds5RimDark" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#0f172a" />
        <stop offset="68%" stopColor="#1e293b" />
        <stop offset="88%" stopColor="#090d14" />
        <stop offset="100%" stopColor="rgba(0,0,0,0)" />
      </radialGradient>
      <linearGradient id="ds5SpokeMetal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="50%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
    </defs>

    {/* Outer tire sidewall + dark brake backdrop */}
    <circle cx="60" cy="60" r="57" fill="url(#ds5RimDark)" />
    <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(226,232,240,0.45)" strokeWidth="2.2" />

    {/* 5 DS5 twin-turbine machined alloy spokes */}
    {[0, 72, 144, 216, 288].map((deg) => (
      <g key={deg} transform={`rotate(${deg} 60 60)`}>
        <path
          d="M 55 54 L 46 18 L 54 15 L 61 52 Z"
          fill="url(#ds5SpokeMetal)"
          opacity="0.94"
        />
        <path
          d="M 62 52 L 69 16 L 76 20 L 65 55 Z"
          fill="url(#ds5SpokeMetal)"
          opacity="0.78"
        />
      </g>
    ))}

    {/* Center hub + DS chrome ring */}
    <circle cx="60" cy="60" r="11" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2" />
    <circle cx="60" cy="60" r="4.5" fill="#94a3b8" />
  </svg>
);

export const FaceShowcasePhoto: React.FC<FaceShowcasePhotoProps> = ({
  variant,
  isActive = true,
}) => {
  const [frontWheelSpin, setFrontWheelSpin] = useState(false);
  const [rearWheelSpin, setRearWheelSpin] = useState(false);
  const [headlightsOn, setHeadlightsOn] = useState(false);
  const [hornPulse, setHornPulse] = useState(false);

  const hornTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hornTimerRef.current !== null) {
        window.clearTimeout(hornTimerRef.current);
      }
    };
  }, []);

  if (variant === 'page9') {
    const anyWheelSpinning = frontWheelSpin || rearWheelSpin;

    const handleDoorHorn = () => {
      uiSoundEngine.unlock();
      uiSoundEngine.playCarHorn();
      setHornPulse(true);
      if (hornTimerRef.current !== null) {
        window.clearTimeout(hornTimerRef.current);
      }
      hornTimerRef.current = window.setTimeout(() => {
        setHornPulse(false);
      }, 340);
    };

    const beamsVisible = headlightsOn || hornPulse;

    return (
      <div
        className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(16, 26, 38, 0.58) 0%, rgba(4, 7, 12, 0.96) 72%, #000000 100%)',
        }}
      >
        {/* Ambient Studio Spotlight Pulse */}
        <div
          className="absolute inset-0 pointer-events-none opacity-65 animate-ds-cinema-flare"
          style={{
            background:
              'radial-gradient(ellipse 52% 38% at 50% 70%, rgba(56, 189, 248, 0.14) 0%, transparent 72%)',
          }}
        />

        {/* Exact 2160x1104 DS5 Stage for pixel-accurate interactive overlays in vertical & horizontal */}
        <div
          className={`page9-stage relative aspect-[2160/1104] max-h-full overflow-visible flex items-center justify-center shrink-0 ${
            anyWheelSpinning ? 'animate-ds5-idle' : ''
          }`}
        >
          <img
            src={ASSETS.page9CarCockpit}
            alt="Citroën DS5 Interativo"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-fill pointer-events-none mix-blend-lighten"
          />

          {/* Volumetric Xenon Headlight Beams + Ground Reflection (active when farol is ON or horn flashes) */}
          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
              beamsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {/* Volumetric beam cone projecting left-forward */}
            <div
              className="absolute left-[2%] top-[61%] w-[39%] h-[32%] blur-xl"
              style={{
                background:
                  'radial-gradient(ellipse 92% 48% at 92% 38%, rgba(224, 244, 255, 0.72) 0%, rgba(125, 211, 252, 0.36) 42%, transparent 82%)',
                transform: 'rotate(-8deg)',
              }}
            />

            {/* Main driver-side Xenon projector flare + LED eyebrow */}
            <div
              className="absolute left-[38.8%] top-[71.2%] -translate-x-1/2 -translate-y-1/2 w-[5.2%] h-[5.8%] rounded-full blur-[5px]"
              style={{
                background:
                  'radial-gradient(circle, #ffffff 0%, rgba(186, 230, 253, 0.95) 42%, rgba(56, 189, 248, 0) 78%)',
              }}
            />
            <div
              className="absolute left-[39.3%] top-[71.2%] -translate-x-1/2 -translate-y-1/2 w-[2.1%] h-[3.2%] rounded-full"
              style={{
                background:
                  'radial-gradient(circle, #ffffff 15%, rgba(224, 242, 254, 0.85) 55%, transparent 100%)',
                boxShadow: '0 0 22px 8px rgba(186, 230, 253, 0.85)',
              }}
            />

            {/* Lower bumper LED fog glow */}
            <div
              className="absolute left-[36.8%] top-[78.2%] -translate-x-1/2 -translate-y-1/2 w-[3.2%] h-[3.8%] rounded-full blur-[3px]"
              style={{
                background:
                  'radial-gradient(circle, #ffffff 10%, rgba(186, 230, 253, 0.85) 52%, transparent 82%)',
              }}
            />

            {/* Far nose-corner passenger headlight glow */}
            <div
              className="absolute left-[31.6%] top-[71.2%] -translate-x-1/2 -translate-y-1/2 w-[2.8%] h-[4.0%] rounded-full blur-[4px]"
              style={{
                background:
                  'radial-gradient(circle, #ffffff 10%, rgba(186, 230, 253, 0.85) 52%, transparent 85%)',
              }}
            />

            {/* Wet studio floor reflection under front beams */}
            <div
              className="absolute left-[8%] top-[79%] w-[30%] h-[14%] rounded-full blur-md"
              style={{
                background:
                  'radial-gradient(ellipse at 75% 30%, rgba(186, 230, 253, 0.32) 0%, transparent 75%)',
              }}
            />
          </div>

          {/* Ground speed shimmer when wheels roll */}
          {anyWheelSpinning && (
            <div
              className="pointer-events-none absolute left-[34%] right-[30%] bottom-[11.5%] h-[2.5%] blur-[2px] opacity-60"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.75) 30%, rgba(255,255,255,0.22) 55%, rgba(0,0,0,0.75) 80%, transparent 100%)',
              }}
            />
          )}

          {/* Front Wheel Interactive Button + Spinning Overlay */}
          <button
            type="button"
            data-sound="app"
            onClick={() => setFrontWheelSpin((s) => !s)}
            aria-label={frontWheelSpin ? 'Parar roda dianteira' : 'Girar roda dianteira'}
            title={frontWheelSpin ? 'Toque para parar a roda' : 'Toque para girar a roda'}
            className="group absolute left-[45.6%] top-[80.4%] -translate-x-1/2 -translate-y-1/2 w-[6.6%] h-[13.4%] rounded-full z-20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            {/* Spinning DS5 alloy wheel inside wheel well */}
            <div
              className={`w-full h-full rounded-full overflow-hidden transition-opacity duration-200 ${
                frontWheelSpin ? 'opacity-100' : 'opacity-0 group-hover:opacity-25'
              }`}
              style={{
                WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 95%)',
                maskImage: 'radial-gradient(circle, black 64%, transparent 95%)',
              }}
            >
              <div className={`w-full h-full ${frontWheelSpin ? 'animate-ds5-wheel' : ''}`}>
                <Ds5AlloyWheelSvg />
              </div>
            </div>
            {/* Subtle interactive touch ring hint (black when spinning) */}
            <span
              className={`pointer-events-none absolute inset-1 rounded-full border-2 transition-opacity ${
                frontWheelSpin
                  ? 'border-black/95 shadow-[0_0_10px_rgba(0,0,0,0.9)] opacity-100'
                  : 'border-white/25 opacity-0 group-hover:opacity-100'
              }`}
            />
          </button>

          {/* Rear Wheel Interactive Button + Spinning Overlay */}
          <button
            type="button"
            data-sound="app"
            onClick={() => setRearWheelSpin((s) => !s)}
            aria-label={rearWheelSpin ? 'Parar roda traseira' : 'Girar roda traseira'}
            title={rearWheelSpin ? 'Toque para parar a roda traseira' : 'Toque para girar a roda traseira'}
            className="group absolute left-[64.85%] top-[77.4%] -translate-x-1/2 -translate-y-1/2 w-[4.6%] h-[10.8%] rounded-full z-20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <div
              className={`w-full h-full rounded-full overflow-hidden transition-opacity duration-200 ${
                rearWheelSpin ? 'opacity-100' : 'opacity-0 group-hover:opacity-25'
              }`}
              style={{
                WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 95%)',
                maskImage: 'radial-gradient(circle, black 64%, transparent 95%)',
              }}
            >
              <div className={`w-full h-full ${rearWheelSpin ? 'animate-ds5-wheel' : ''}`}>
                <Ds5AlloyWheelSvg />
              </div>
            </div>
            <span
              className={`pointer-events-none absolute inset-0.5 rounded-full border-2 transition-opacity ${
                rearWheelSpin
                  ? 'border-black/95 shadow-[0_0_10px_rgba(0,0,0,0.9)] opacity-100'
                  : 'border-white/25 opacity-0 group-hover:opacity-100'
              }`}
            />
          </button>

          {/* Headlight Interactive Hit Zone */}
          <button
            type="button"
            data-sound="media"
            onClick={() => setHeadlightsOn((on) => !on)}
            aria-label={headlightsOn ? 'Apagar farol' : 'Acender farol'}
            title={headlightsOn ? 'Toque para apagar o farol' : 'Toque para acender o farol'}
            className="group absolute left-[31.2%] top-[66.8%] w-[13.2%] h-[13.5%] rounded-2xl z-20 cursor-pointer focus-visible:outline-none"
          >
            <span
              className={`pointer-events-none absolute inset-1 rounded-xl border transition-opacity ${
                headlightsOn
                  ? 'border-transparent opacity-0'
                  : 'border-white/20 opacity-0 group-hover:opacity-100'
              }`}
            />
          </button>

          {/* Door Interactive Hit Zone -> Fast Car Horn */}
          <button
            type="button"
            data-sound="none"
            onClick={handleDoorHorn}
            aria-label="Tocar buzina rápida na porta"
            title="Toque na porta para buzinar"
            className="group absolute left-[49.6%] top-[62.2%] w-[12.5%] h-[17.5%] rounded-2xl z-20 cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {hornPulse && (
              <span className="pointer-events-none w-12 h-12 rounded-full border-2 border-amber-300/90 animate-ping" />
            )}
            <span className="pointer-events-none absolute inset-1 rounded-xl border border-amber-300/30 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        </div>
      </div>
    );
  }

  const playState: React.CSSProperties = {
    animationPlayState: isActive ? 'running' : 'paused',
  };

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(30, 26, 20, 0.52) 0%, rgba(6, 7, 10, 0.96) 72%, #000000 100%)',
      }}
    >
      {/* Warm Gold & Platinum Studio Atmospheric Spotlight */}
      <div
        className="absolute inset-0 pointer-events-none animate-ds-cinema-flare"
        style={{
          ...playState,
          background:
            'radial-gradient(ellipse 64% 40% at 50% 56%, rgba(212, 175, 55, 0.16) 0%, rgba(148, 163, 184, 0.09) 48%, transparent 78%)',
        }}
      />

      {/* Horizontal High-Speed Ambient Tunnel Light Streaks (Left -> Right) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-[28%] left-0 w-[42%] h-[1.5px] bg-gradient-to-r from-transparent via-amber-200/45 to-transparent blur-[0.5px] animate-ds10-streak"
          style={playState}
        />
        <div
          className="absolute top-[41%] left-0 w-[55%] h-[2px] bg-gradient-to-r from-transparent via-white/30 to-transparent blur-[1px] animate-ds10-streak"
          style={{ ...playState, animationDelay: '-0.85s', animationDuration: '1.75s' }}
        />
        <div
          className="absolute top-[63%] left-0 w-[48%] h-[1.5px] bg-gradient-to-r from-transparent via-amber-300/40 to-transparent blur-[0.5px] animate-ds10-streak"
          style={{ ...playState, animationDelay: '-1.4s', animationDuration: '2.4s' }}
        />
      </div>

      {/* Responsive Widescreen Stage */}
      <div className="relative w-full max-w-[1640px] aspect-video [.is-portrait_&]:aspect-square [.is-portrait_&]:w-[96%] max-h-full overflow-hidden flex items-center justify-center">
        {/* Cinematic Dolly & Camera Cruise Container */}
        <div
          className="relative h-[96%] [.is-portrait_&]:h-auto [.is-portrait_&]:w-[98%] aspect-square flex items-center justify-center animate-ds10-car"
          style={playState}
        >
          <div className="relative w-full h-full scale-110">
            <img
              src={ASSETS.page10CarProfile}
              alt="DS5 Perfil Cinematográfico"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none mix-blend-lighten drop-shadow-[0_24px_38px_rgba(0,0,0,0.92)]"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 84% 84% at 50% 50%, black 62%, transparent 98%)',
                maskImage:
                  'radial-gradient(ellipse 84% 84% at 50% 50%, black 62%, transparent 98%)',
              }}
            />

            {/* Metallic Specular Glint Sweep across the DS5 Body */}
            <div
              className="absolute inset-0 pointer-events-none overflow-hidden"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 75% 42% at 50% 48%, black 42%, transparent 86%)',
                maskImage:
                  'radial-gradient(ellipse 75% 42% at 50% 48%, black 42%, transparent 86%)',
              }}
            >
              <div
                className="w-1/2 h-full bg-gradient-to-r from-transparent via-amber-100/18 to-transparent animate-ds-cinema-sweep"
                style={playState}
              />
            </div>

            {/* Forward Volumetric Xenon Headlight Beam + LED Glow (Car faces Left) */}
            <div
              className="pointer-events-none absolute inset-0 animate-ds10-beam"
              style={playState}
            >
              {/* Long forward xenon cone */}
              <div
                className="absolute -left-[22%] top-[41%] w-[36%] h-[20%] blur-xl"
                style={{
                  background:
                    'radial-gradient(ellipse 92% 46% at 94% 48%, rgba(224, 244, 255, 0.72) 0%, rgba(186, 230, 253, 0.28) 45%, transparent 82%)',
                  transform: 'rotate(-4deg)',
                }}
              />
              {/* Xenon projector lens flare */}
              <div
                className="absolute left-[10.4%] top-[47.4%] -translate-x-1/2 -translate-y-1/2 w-[5.2%] h-[5.2%] rounded-full blur-[3px]"
                style={{
                  background:
                    'radial-gradient(circle, #ffffff 10%, rgba(224, 244, 255, 0.92) 48%, transparent 82%)',
                }}
              />
              {/* Lower fog LED */}
              <div
                className="absolute left-[8.8%] top-[53.8%] -translate-x-1/2 -translate-y-1/2 w-[3%] h-[3%] rounded-full blur-[2px]"
                style={{
                  background:
                    'radial-gradient(circle, #ffffff 15%, rgba(186, 230, 253, 0.85) 55%, transparent 90%)',
                }}
              />
              {/* Ruby LED Taillight Trail */}
              <div
                className="absolute left-[90.4%] top-[43.4%] -translate-x-1/2 -translate-y-1/2 w-[5.5%] h-[4.5%] rounded-full blur-[4px]"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255, 55, 55, 0.95) 0%, rgba(220, 38, 38, 0.5) 55%, transparent 90%)',
                }}
              />
            </div>

            {/* Spinning Front Alloy Wheel Overlay */}
            <div
              className="pointer-events-none absolute left-[23.2%] top-[55.6%] -translate-x-1/2 -translate-y-1/2 w-[12.2%] h-[12.2%] rounded-full overflow-hidden opacity-90"
              style={{
                WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 94%)',
                maskImage: 'radial-gradient(circle, black 64%, transparent 94%)',
              }}
            >
              <div className="w-full h-full animate-ds10-wheel" style={playState}>
                <Ds5AlloyWheelSvg />
              </div>
            </div>

            {/* Spinning Rear Alloy Wheel Overlay */}
            <div
              className="pointer-events-none absolute left-[79.8%] top-[55.6%] -translate-x-1/2 -translate-y-1/2 w-[12.2%] h-[12.2%] rounded-full overflow-hidden opacity-90"
              style={{
                WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 94%)',
                maskImage: 'radial-gradient(circle, black 64%, transparent 94%)',
              }}
            >
              <div className="w-full h-full animate-ds10-wheel" style={playState}>
                <Ds5AlloyWheelSvg />
              </div>
            </div>

            {/* Flowing Gold/Silver Road Floor Light Reflection */}
            <div className="pointer-events-none absolute inset-x-[6%] top-[66.5%] h-[3%] overflow-hidden opacity-75">
              <div
                className="w-[45%] h-full bg-gradient-to-r from-transparent via-amber-200/75 to-transparent blur-[1.5px] animate-ds10-road"
                style={playState}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Widescreen Cinema Letterbox Frame & Title */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-[5.5%] bg-gradient-to-b from-black via-black/95 to-black/75 border-b border-amber-200/15" />
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[5.5%] bg-gradient-to-t from-black via-black/95 to-black/75 border-t border-amber-200/15" />

      <div className="pointer-events-none absolute bottom-[7.2%] left-1/2 -translate-x-1/2 z-10 text-center whitespace-nowrap">
        <span className="font-hud text-[clamp(8px,0.9vw,11.5px)] tracking-[0.42em] text-amber-100/70 uppercase drop-shadow">
          CITROËN DS5 · CINEMATIC EDITION
        </span>
      </div>
    </div>
  );
};
