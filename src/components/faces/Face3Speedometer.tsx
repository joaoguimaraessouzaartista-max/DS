import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  Navigation2,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import ferrariShieldImg from '../../assets/images/ferrari_scuderia_shield_1797716190351.jpg';
import { DriveMode, EngineSoundId, GearMode } from '../../types/cockpit';
import { ENGINE_SOUND_PROFILES, engineAudioSync } from '../../utils/engineAudioSync';

interface Face3SpeedometerProps {
  unit: 'km/h' | 'mph';
  use24Hour: boolean;
  isActive: boolean;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeRpmFromSpeed(
  speedKmh: number,
  gear: GearMode,
  driveMode: DriveMode,
  throttleHeld: boolean,
  engineOn: boolean
): { rpm: number; autoGearLabel: string; gearNumber: number } {
  if (!engineOn && !throttleHeld && speedKmh < 0.5) {
    return {
      rpm: 0,
      autoGearLabel: gear,
      gearNumber: 0,
    };
  }

  if (gear === 'P' || gear === 'N') {
    return {
      rpm: throttleHeld ? 9150 : 940,
      autoGearLabel: gear,
      gearNumber: 0,
    };
  }

  if (gear === 'R') {
    return {
      rpm: Math.min(5200, 980 + speedKmh * 130),
      autoGearLabel: 'R',
      gearNumber: -1,
    };
  }

  const shiftPoints =
    driveMode === 'SPORT'
      ? [0, 56, 104, 150, 194, 236]
      : driveMode === 'NORMAL'
      ? [0, 38, 72, 110, 148, 188]
      : [0, 28, 56, 84, 116, 154];

  let gearIdx = 1;
  for (let i = 1; i < shiftPoints.length; i++) {
    if (speedKmh >= shiftPoints[i]) {
      gearIdx = i + 1;
    }
  }

  const low = shiftPoints[gearIdx - 1];
  const high = shiftPoints[gearIdx] ?? low + 48;
  const gearProgress = Math.max(0, Math.min(1, (speedKmh - low) / Math.max(15, high - low)));

  const baseRpm = gearIdx === 1 && speedKmh < 2 ? 940 : 2500 + gearProgress * 6100;
  const sportBoost = driveMode === 'SPORT' ? 680 : 0;
  const throttleBoost = throttleHeld ? 620 : 0;

  return {
    rpm: Math.min(9450, Math.max(940, baseRpm + sportBoost + throttleBoost)),
    autoGearLabel: `D${gearIdx}`,
    gearNumber: gearIdx,
  };
}

// Polar coordinate helper where 0 deg = 12 o'clock (top), rotating clockwise
function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const sweep = ((endDeg - startDeg) % 360 + 360) % 360;
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

function annularSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
) {
  const sOuter = polar(cx, cy, rOuter, startDeg);
  const eOuter = polar(cx, cy, rOuter, endDeg);
  const eInner = polar(cx, cy, rInner, endDeg);
  const sInner = polar(cx, cy, rInner, startDeg);
  const sweep = ((endDeg - startDeg) % 360 + 360) % 360;
  const largeArc = sweep > 180 ? 1 : 0;
  return [
    `M ${sOuter.x.toFixed(2)} ${sOuter.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${eOuter.x.toFixed(2)} ${eOuter.y.toFixed(2)}`,
    `L ${eInner.x.toFixed(2)} ${eInner.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${sInner.x.toFixed(2)} ${sInner.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}


export const Face3Speedometer: React.FC<Face3SpeedometerProps> = ({
  unit,
  use24Hour,
  isActive,
}) => {
  const [speedKmh, setSpeedKmh] = useState(0);
  const [rpm, setRpm] = useState(0);
  const [autoGearLabel, setAutoGearLabel] = useState('P');
  const [gear, setGear] = useState<GearMode>('P');
  const [driveMode, setDriveMode] = useState<DriveMode>('SPORT');
  const [cruiseActive, setCruiseActive] = useState(false);
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string>('READY');
  const [engineSoundEnabled, setEngineSoundEnabled] = useState(true);
  const [engineSoundId, setEngineSoundId] = useState<EngineSoundId>(() =>
    engineAudioSync.getProfileId()
  );
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [startStopActive, setStartStopActive] = useState(false);
  const [engineStarted, setEngineStarted] = useState(false);
  const [tripKm, setTripKm] = useState(0);
  const [now, setNow] = useState(() => new Date());

  const throttleHeldRef = useRef(false);
  const brakeHeldRef = useRef(false);
  const lastGpsFixRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const gpsSpeedKmhRef = useRef(0);
  const manualOverrideRef = useRef(false);
  const burstUntilRef = useRef<number>(0);
  const burstDurationMsRef = useRef<number>(3000);
  const lastGearNumRef = useRef<number>(0);
  const soundMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    engineAudioSync.setEnabled(engineSoundEnabled);
    if (isActive && engineSoundEnabled && engineStarted) {
      engineAudioSync.start();
    } else if (!isActive || !engineSoundEnabled) {
      engineAudioSync.stop();
    }
    if (!isActive) {
      setSoundMenuOpen(false);
    }
    return () => {
      engineAudioSync.stop();
    };
  }, [isActive, engineSoundEnabled, engineStarted]);

  useEffect(() => {
    if (!soundMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (soundMenuRef.current && !soundMenuRef.current.contains(e.target as Node)) {
        setSoundMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [soundMenuOpen]);

  useEffect(() => {
    if (isActive && engineSoundEnabled && (engineStarted || rpm > 120)) {
      engineAudioSync.setRpm(rpm);
    }
  }, [rpm, isActive, engineSoundEnabled, engineStarted]);

  // Real-time GPS watcher
  useEffect(() => {
    if (!gpsEnabled || !isActive) return;
    if (!('geolocation' in navigator)) {
      setGpsStatus('READY');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nowMs = pos.timestamp || Date.now();
        let computedKmh = 0;

        if (typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed)) {
          computedKmh = Math.max(0, pos.coords.speed * 3.6);
        } else if (lastGpsFixRef.current) {
          const dtSec = (nowMs - lastGpsFixRef.current.time) / 1000;
          if (dtSec > 0.4 && dtSec < 15) {
            const distM = haversineMeters(
              lastGpsFixRef.current.lat,
              lastGpsFixRef.current.lng,
              pos.coords.latitude,
              pos.coords.longitude
            );
            const mps = distM / dtSec;
            computedKmh = mps > 0.6 ? mps * 3.6 : 0;
          }
        }

        lastGpsFixRef.current = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          time: nowMs,
        };
        gpsSpeedKmhRef.current = computedKmh;
        setGpsStatus(computedKmh > 1 ? 'GPS LIVE' : 'READY');

        if (!throttleHeldRef.current && !brakeHeldRef.current && !cruiseActive) {
          manualOverrideRef.current = false;
          if (computedKmh > 1.5 && (gear === 'P' || gear === 'N')) {
            setGear('D');
            setEngineStarted(true);
          }
          setSpeedKmh(computedKmh);
        }
      },
      () => {
        setGpsStatus('READY');
      },
      { enableHighAccuracy: true, maximumAge: 500, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsEnabled, isActive, cruiseActive, gear]);

  // Physics loop for smooth speed & acceleration response
  useEffect(() => {
    const maxSpeed = driveMode === 'SPORT' ? 280 : driveMode === 'NORMAL' ? 210 : 160;
    const accelRate = driveMode === 'SPORT' ? 3.8 : driveMode === 'NORMAL' ? 2.4 : 1.5;

    const tick = window.setInterval(() => {
      setSpeedKmh((prev) => {
        let next = prev;

        if (brakeHeldRef.current) {
          manualOverrideRef.current = true;
          next = Math.max(0, prev - 5.2);
        } else if (throttleHeldRef.current) {
          manualOverrideRef.current = true;
          if (gear === 'P' || gear === 'N') {
            next = 0;
          } else {
            next = Math.min(maxSpeed, prev + accelRate);
          }
        } else if (cruiseActive) {
          manualOverrideRef.current = true;
          if (gear === 'P' || gear === 'N') {
            setGear('D');
          }
          const target = driveMode === 'SPORT' ? 148 : driveMode === 'NORMAL' ? 102 : 70;
          const wave = Math.sin(Date.now() / 1300) * 16;
          next = prev + (target + wave - prev) * 0.06;
        } else if (gpsEnabled && !manualOverrideRef.current) {
          next = prev + (gpsSpeedKmhRef.current - prev) * 0.25;
        } else {
          next = Math.max(0, prev - 1.1);
          if (next <= 0.3 && gpsEnabled) {
            manualOverrideRef.current = false;
          }
        }

        if (next > 0.5) {
          setTripKm((t) => Number((t + next / 72000).toFixed(2)));
        }
        return next;
      });
    }, 45);

    return () => window.clearInterval(tick);
  }, [cruiseActive, driveMode, gear, gpsEnabled]);

  // Smooth RPM loop with authentic Ferrari flat-plane V8 upshift bark
  useEffect(() => {
    const rpmTick = window.setInterval(() => {
      const nowMs = Date.now();
      const remainingBurst = burstUntilRef.current - nowMs;
      if (remainingBurst > 0) {
        const totalMs = Math.max(800, burstDurationMsRef.current);
        const progress = 1 - remainingBurst / totalMs;
        const burstRpm =
          progress < 0.28
            ? 850 + (progress / 0.28) * 8550
            : progress < 0.66
            ? 9400 - ((progress - 0.28) / 0.38) * 2100
            : 7300 - ((progress - 0.66) / 0.34) * 6360;
        setAutoGearLabel(gear === 'P' || gear === 'N' ? gear : 'D1');
        setRpm((prev) => prev + (burstRpm - prev) * 0.36);
        return;
      }

      if (startStopActive) {
        setStartStopActive(false);
      }

      const {
        rpm: targetRpm,
        autoGearLabel: nextGearLabel,
        gearNumber,
      } = computeRpmFromSpeed(speedKmh, gear, driveMode, throttleHeldRef.current, engineStarted);

      if (gearNumber > lastGearNumRef.current && lastGearNumRef.current >= 1) {
        engineAudioSync.triggerShiftBark();
      }
      lastGearNumRef.current = gearNumber;

      setAutoGearLabel(nextGearLabel);
      setRpm((prev) => prev + (targetRpm - prev) * 0.26);
    }, 34);
    return () => window.clearInterval(rpmTick);
  }, [speedKmh, gear, driveMode, startStopActive, engineStarted]);

  const unlockEngineSound = () => {
    setEngineStarted(true);
    if (engineSoundEnabled) {
      engineAudioSync.start();
    }
  };

  const handleStartStopClick = () => {
    setEngineStarted(true);
    setStartStopActive(true);
    burstDurationMsRef.current = 3000;
    burstUntilRef.current = Date.now() + 3000;
    engineAudioSync.playStartStopBurst(3);
  };

  const handleSelectEngineSound = (id: EngineSoundId) => {
    setEngineSoundId(id);
    setEngineSoundEnabled(true);
    setEngineStarted(true);
    setSoundMenuOpen(false);
    engineAudioSync.setEnabled(true);
    void engineAudioSync.setProfile(id, true);
    burstDurationMsRef.current = 1750;
    burstUntilRef.current = Date.now() + 1750;
  };

  const activeProfile =
    ENGINE_SOUND_PROFILES.find((p) => p.id === engineSoundId) ?? ENGINE_SOUND_PROFILES[0];

  const displayedSpeed = Math.round(unit === 'mph' ? speedKmh * 0.621371 : speedKmh);
  const displayedTrip = (unit === 'mph' ? tripKm * 0.621371 : tripKm).toFixed(1);
  const tripWhole = Math.floor(unit === 'mph' ? tripKm * 0.621371 : tripKm);
  const tripUnitLabel = unit === 'mph' ? 'miles' : 'km';

  const clockStr = `${String(
    use24Hour ? now.getHours() : now.getHours() % 12 || 12
  ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // Central dial geometry (0 at bottom 180 deg, clockwise 30 deg per 1000 RPM up to 10 at 480/120 deg)
  const cx = 410;
  const cy = 266;
  const rpmClamped = Math.max(0, Math.min(10000, rpm));
  const needleAngle = 180 + (rpmClamped / 1000) * 30;
  const isRedline = rpmClamped >= 8800;

  // Dynamic oil pressure bar reacts subtly to RPM (0..8 x100kPa)
  const oilPressureRatio = Math.min(0.95, 0.24 + (rpmClamped / 10000) * 0.62);
  // Subtle coolant / oil temp warmth
  const coolantRatio = engineStarted ? 0.56 : 0.48;
  const oilTempRatio = engineStarted ? 0.52 + (rpmClamped / 10000) * 0.14 : 0.42;
  const fuelRatio = 0.72;

  return (
    <div
      onPointerDown={unlockEngineSound}
      className="relative w-full h-full bg-[#000000] overflow-hidden select-none flex items-center justify-center"
    >
      {/* Subtle pure-black binnacle vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(28,32,42,0.22) 0%, rgba(0,0,0,0.92) 65%, #000000 100%)',
        }}
      />

      {/* TOP-LEFT: Engine Sound Selector */}
      <div ref={soundMenuRef} className="absolute top-[3.5%] left-[2.8%] z-30">
        <button
          type="button"
          data-sound="app"
          onClick={(e) => {
            e.stopPropagation();
            setSoundMenuOpen((open) => !open);
          }}
          title="Trocar ronco sincronizado com o velocímetro"
          aria-label="Selecionar som do motor"
          aria-expanded={soundMenuOpen}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-500/45 bg-zinc-950/85 hover:bg-red-950/65 text-red-100 shadow-[0_0_16px_rgba(239,68,68,0.22)] transition-colors cursor-pointer"
        >
          <AudioLines className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span className="font-hud text-[clamp(8.5px,0.88vw,11px)] font-semibold tracking-wider uppercase truncate max-w-[130px]">
            {activeProfile.shortLabel}
          </span>
          <ChevronDown
            className={`w-3 h-3 text-red-300/80 transition-transform ${
              soundMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {soundMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-1.5 w-52 rounded-lg border border-red-500/45 bg-zinc-950/95 shadow-[0_12px_32px_rgba(0,0,0,0.95)] p-1 flex flex-col gap-0.5"
          >
            <div className="px-2 py-1 text-[9px] font-hud uppercase tracking-widest text-red-400/85 border-b border-red-500/20">
              Ronco do Motor
            </div>
            {ENGINE_SOUND_PROFILES.map((profile) => {
              const selected = profile.id === engineSoundId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  data-sound="none"
                  onClick={() => handleSelectEngineSound(profile.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-[11px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-red-600/35 text-white border border-red-500/55'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="truncate">{profile.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Red ENGINE START / STOP Roar Burst Button */}
      <button
        type="button"
        data-sound="none"
        onClick={(e) => {
          e.stopPropagation();
          handleStartStopClick();
        }}
        title={`Engine Start / Stop (${activeProfile.label} 3s)`}
        aria-label="Botão Start Stop Motor"
        className={`absolute top-[3.2%] right-[2.8%] z-30 w-[clamp(48px,5.4vw,64px)] h-[clamp(48px,5.4vw,64px)] rounded-full p-[3px] transition-all cursor-pointer active:scale-95 ${
          startStopActive
            ? 'bg-gradient-to-b from-zinc-100 via-zinc-400 to-zinc-800 shadow-[0_0_26px_rgba(255,42,42,0.95)]'
            : 'bg-gradient-to-b from-zinc-300 via-zinc-600 to-zinc-900 shadow-[0_0_16px_rgba(239,68,68,0.45)] hover:shadow-[0_0_22px_rgba(239,68,68,0.85)]'
        }`}
      >
        <div
          className={`w-full h-full rounded-full flex flex-col items-center justify-center border border-red-300/40 ${
            startStopActive
              ? 'bg-gradient-to-b from-red-500 via-red-600 to-red-800'
              : 'bg-gradient-to-b from-red-600 via-red-700 to-red-950'
          }`}
        >
          <span className="font-hud text-[clamp(7px,0.7vw,9px)] font-bold leading-tight tracking-wider text-white/95">
            START
          </span>
          <div className="w-[55%] h-[1px] bg-white/40 my-[1px]" />
          <span className="font-hud text-[clamp(6.5px,0.65vw,8px)] font-semibold leading-tight tracking-wider text-red-100/90">
            STOP
          </span>
        </div>
      </button>

      {/* MAIN FERRARI CLUSTER SVG */}
      <div className="relative w-full h-full flex items-center justify-center pb-[5.5%] pt-[1%]">
        <svg
          viewBox="0 0 820 532"
          className="w-full h-full max-w-[1200px] max-h-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {/* Outer brushed metallic bezel ring */}
            <linearGradient id="ferrariBezelOuter" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3c3f45" />
              <stop offset="28%" stopColor="#141518" />
              <stop offset="52%" stopColor="#52555d" />
              <stop offset="78%" stopColor="#121316" />
              <stop offset="100%" stopColor="#2e3136" />
            </linearGradient>

            <radialGradient id="ferrariDialFace" cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="#111215" />
              <stop offset="68%" stopColor="#050507" />
              <stop offset="92%" stopColor="#020203" />
              <stop offset="100%" stopColor="#18191e" />
            </radialGradient>

            {/* Curved upper glass sheen */}
            <radialGradient id="ferrariGlassSheen" cx="50%" cy="18%" r="48%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.09)" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.02)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>

            {/* Glossy redline wedge 9 -> 10 */}
            <linearGradient id="ferrariRedline" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8f0d12" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#d9161b" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#ff2424" stopOpacity="0.98" />
            </linearGradient>

            {/* Needle bright blue-white glow */}
            <linearGradient id="ferrariNeedleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3b78ff" />
              <stop offset="42%" stopColor="#9cc4ff" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <linearGradient id="ferrariNeedleRedGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ff2424" />
              <stop offset="50%" stopColor="#ff9b9b" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>

            <filter id="whiteLedGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="blueNeedleGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="5.5" result="blur1" />
              <feGaussianBlur stdDeviation="2" result="blur2" />
              <feMerge>
                <feMergeNode in="blur1" />
                <feMergeNode in="blur2" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="redZoneGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

          </defs>

          {/* ================= LEFT OUTER GAUGES ================= */}
          <g className="pointer-events-none">
            {/* Top-left Coolant Temp curved track: 278° (100) clockwise to 304° (265°F) */}
            <path
              d={arcPath(cx, cy, 340, 278, 304)}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
            />
            {/* Red overheat upper tip */}
            <path
              d={arcPath(cx, cy, 340, 297, 304)}
              fill="none"
              stroke="#cc1f26"
              strokeWidth="3"
            />
            {/* Active white coolant bar (grows upward from 278° toward 304°) */}
            <path
              d={arcPath(cx, cy, 329, 278, 278 + coolantRatio * 22)}
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="12"
            />
            {/* Coolant labels */}
            <text x="142" y="80" className="fill-zinc-300 font-hud text-[13px] tracking-wide">
              {unit === 'mph' ? '265°F' : '130°C'}
            </text>
            <line x1="126" y1="76" x2="137" y2="76" stroke="#9ca3af" strokeWidth="1.2" />

            <text x="106" y="138" className="fill-white font-hud text-[13px] font-medium">
              {unit === 'mph' ? '210' : '110'}
            </text>
            <text x="90" y="192" className="fill-zinc-300 font-hud text-[13px]">
              {unit === 'mph' ? '160' : '90'}
            </text>
            <text x="84" y="216" className="fill-zinc-300 font-hud text-[13px]">
              {unit === 'mph' ? '100' : '60'}
            </text>

            {/* Coolant thermometer wave icon */}
            <g transform="translate(116, 162)" stroke="#e4e4e7" strokeWidth="1.5" fill="none">
              <line x1="12" y1="-10" x2="12" y2="6" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="12" cy="8" r="2.8" fill="#e4e4e7" />
              <line x1="12" y1="-6" x2="16" y2="-6" />
              <line x1="12" y1="-2" x2="16" y2="-2" />
              <line x1="12" y1="2" x2="16" y2="2" />
              <path d="M0 10 Q4 7 8 10 T16 10 T24 10" strokeWidth="1.3" />
              <path d="M2 15 Q6 12 10 15 T18 15 T22 15" strokeWidth="1.2" opacity="0.8" />
            </g>

            {/* Middle-left ambient temp (matching 70 °F placement) */}
            <text
              x="28"
              y="273"
              className="fill-white font-hud text-[22px] font-semibold tracking-wider tabular-nums"
            >
              {unit === 'mph' ? '70 °F' : '21 °C'}
            </text>

            {/* Bottom-left Fuel curved track: 236° (E) clockwise to 262° (1/1) */}
            <path
              d={arcPath(cx, cy, 340, 236, 262)}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
            />
            {/* Active Fuel Level bar (grows upward from E toward 1/1) */}
            <path
              d={arcPath(cx, cy, 329, 236, 236 + fuelRatio * 26)}
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="12"
            />
            <text x="82" y="314" className="fill-white font-hud text-[14px] font-medium">
              1/1
            </text>
            <text x="140" y="458" className="fill-zinc-300 font-hud text-[14px]">
              E
            </text>
            <line x1="126" y1="454" x2="136" y2="454" stroke="#d4d4d8" strokeWidth="1.4" />

            {/* Fuel pump icon */}
            <g transform="translate(114, 348)" stroke="#e4e4e7" strokeWidth="1.5" fill="none">
              <path d="M-7 8 L-2 8 L-2 5 L-2 11 Z" fill="#e4e4e7" stroke="none" />
              <rect x="2" y="0" width="12" height="17" rx="1.5" />
              <rect x="4.5" y="2.5" width="7" height="5" fill="#e4e4e7" stroke="none" />
              <path d="M14 5 L18 5 L19 14 C19 16 16 16 16 14 L16 10" />
            </g>
          </g>

          {/* ================= RIGHT OUTER GAUGES ================= */}
          <g className="pointer-events-none">
            {/* Top-right Oil Temp curved track: 56° (320°F) clockwise to 82° (100) */}
            <path
              d={arcPath(cx, cy, 340, 56, 82)}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
            />
            {/* Red oil overheat upper tip */}
            <path
              d={arcPath(cx, cy, 340, 56, 63)}
              fill="none"
              stroke="#cc1f26"
              strokeWidth="3"
            />
            {/* Active Oil Temp bar (grows upward from 82° toward 56°) */}
            <path
              d={arcPath(cx, cy, 329, 82 - oilTempRatio * 22, 82)}
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="12"
            />
            <text
              x="678"
              y="80"
              textAnchor="end"
              className="fill-zinc-300 font-hud text-[13px] tracking-wide"
            >
              {unit === 'mph' ? '320°F' : '160°C'}
            </text>
            <line x1="683" y1="76" x2="694" y2="76" stroke="#9ca3af" strokeWidth="1.2" />

            <text x="692" y="138" className="fill-white font-hud text-[13px] font-medium">
              {unit === 'mph' ? '210' : '110'}
            </text>
            <text x="708" y="216" className="fill-zinc-300 font-hud text-[13px]">
              {unit === 'mph' ? '100' : '60'}
            </text>

            {/* Oil thermometer can icon */}
            <g transform="translate(674, 156)" stroke="#e4e4e7" strokeWidth="1.5" fill="none">
              <path d="M0 10 L18 10 L24 4 L27 5 L22 14 L4 14 L2 7 Z" />
              <line x1="12" y1="-2" x2="12" y2="10" strokeWidth="1.8" />
              <line x1="12" y1="2" x2="15" y2="2" />
            </g>

            {/* Middle-right LIVE DIGITAL CLOCK (matching 10:16 placement) */}
            <text
              x="718"
              y="273"
              className="fill-white font-hud text-[24px] font-semibold tracking-wider tabular-nums"
            >
              {clockStr}
            </text>

            {/* Bottom-right Oil Pressure curved track: 98° (8) clockwise to 124° (0) */}
            <path
              d={arcPath(cx, cy, 340, 98, 124)}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
            />
            {/* Active dynamic Oil Pressure bar (grows upward from 0 toward 8) */}
            <path
              d={arcPath(cx, cy, 329, 124 - oilPressureRatio * 24, 124)}
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="12"
            />
            <text x="716" y="314" className="fill-zinc-300 font-hud text-[13px]">
              8
            </text>
            <text x="698" y="408" className="fill-zinc-300 font-hud text-[13px]">
              4
            </text>
            <text
              x="678"
              y="458"
              textAnchor="end"
              className="fill-zinc-300 font-hud text-[13px]"
            >
              ×100kPa 0
            </text>

            {/* Oil can icon */}
            <g transform="translate(674, 348)" stroke="#e4e4e7" strokeWidth="1.5" fill="none">
              <path d="M0 10 L18 10 L25 4 L27 6 L22 14 L4 14 L2 8 Z" />
              <line x1="8" y1="7" x2="12" y2="7" />
              <path d="M27 10 C27 12 25 14 27 16" strokeWidth="1.2" />
            </g>
          </g>

          {/* ================= MAIN CENTRAL BEZEL & DIAL ================= */}
          {/* Outer shadow halo */}
          <circle
            cx={cx}
            cy={cy}
            r="248"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="2"
          />

          {/* Outer brushed metallic ring */}
          <circle
            cx={cx}
            cy={cy}
            r="236"
            fill="#020203"
            stroke="url(#ferrariBezelOuter)"
            strokeWidth="20"
          />
          <circle
            cx={cx}
            cy={cy}
            r="225"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />

          {/* Inner obsidian dial face */}
          <circle cx={cx} cy={cy} r="224" fill="url(#ferrariDialFace)" />
          <circle cx={cx} cy={cy} r="218" fill="url(#ferrariGlassSheen)" />

          {/* 12 bright white LED bezel markers (exact match to photo) */}
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = i * 30;
            const isRed10 = i === 4; // 120 deg = 10,000 RPM redline marker
            const p1 = polar(cx, cy, 229, angle);
            const p2 = polar(cx, cy, 241, angle);
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isRed10 ? '#ff2424' : '#ffffff'}
                strokeWidth={isRed10 ? 3.5 : 4.2}
                strokeLinecap="round"
                filter={isRed10 ? 'url(#redZoneGlow)' : 'url(#whiteLedGlow)'}
              />
            );
          })}

          {/* Inner thin white scale circle (0 -> 10) */}
          <path
            d={arcPath(cx, cy, 200, 180, 90)}
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.6"
          />

          {/* Redline glowing block wedge 9 (90 deg) -> 10 (120 deg) */}
          <path
            d={annularSectorPath(cx, cy, 165, 200, 90, 120)}
            fill="url(#ferrariRedline)"
            filter="url(#redZoneGlow)"
          />
          <path
            d={arcPath(cx, cy, 200, 90, 120)}
            fill="none"
            stroke="#ff3b3b"
            strokeWidth="2.8"
          />
          <path
            d={arcPath(cx, cy, 165, 90, 120)}
            fill="none"
            stroke="rgba(255,80,80,0.65)"
            strokeWidth="1.4"
          />

          {/* Fine & major radial ticks from 0 to 10 (5 subdivisions each = 51 ticks) */}
          {Array.from({ length: 51 }).map((_, idx) => {
            const angle = 180 + idx * 6;
            const isMajor = idx % 5 === 0;
            const isRed = idx >= 45;
            const p1 = polar(cx, cy, 199, angle);
            const p2 = polar(cx, cy, isMajor ? 182 : 191, angle);
            return (
              <line
                key={idx}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={
                  isRed
                    ? isMajor
                      ? '#ffffff'
                      : 'rgba(255,180,180,0.8)'
                    : isMajor
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.48)'
                }
                strokeWidth={isMajor ? 3 : 1.2}
                strokeLinecap="round"
              />
            );
          })}

          {/* Crisp Ferrari racing numerals 0 .. 10 */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
            const angle = 180 + num * 30;
            const pos = polar(cx, cy, 152, angle);
            const isNineOrTen = num >= 9;
            return (
              <text
                key={num}
                x={pos.x}
                y={pos.y + 8}
                textAnchor="middle"
                className={`font-hud font-bold italic ${
                  num === 10 ? 'text-[28px]' : 'text-[30px]'
                } ${isNineOrTen ? 'fill-white' : 'fill-white'}`}
                style={{
                  letterSpacing: '-0.02em',
                  filter: isNineOrTen
                    ? 'drop-shadow(0 0 8px rgba(255,50,50,0.65))'
                    : 'drop-shadow(0 0 4px rgba(255,255,255,0.28))',
                }}
              >
                {num}
              </text>
            );
          })}

          {/* "×1000 RPM" stacked beside 0 */}
          <text
            x={cx + 42}
            y={cy + 148}
            className="fill-zinc-200 font-hud text-[11.5px] font-semibold tracking-wider"
          >
            ×1000
          </text>
          <text
            x={cx + 42}
            y={cy + 162}
            className="fill-zinc-200 font-hud text-[12px] font-semibold tracking-wider"
          >
            RPM
          </text>

          {/* Horizontal hairline divider behind emblem (exact subtle HUD touch from photo) */}
          <line
            x1={cx - 88}
            y1={cy + 14}
            x2={cx + 88}
            y2={cy + 14}
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1"
          />

          {/* ================= TRIP A & LIVE DIGITAL SPEED READOUT ================= */}
          <text
            x={cx - 98}
            y={cy + 80}
            className="fill-zinc-200 font-hud text-[16px] font-medium tracking-wider"
          >
            TRIP A
          </text>
          <text
            x={cx + 22}
            y={cy + 80}
            className="fill-white font-hud text-[16px] font-medium tabular-nums"
          >
            {displayedTrip} {tripUnitLabel}
          </text>
          <text
            x={cx + 22}
            y={cy + 102}
            className="fill-zinc-300 font-hud text-[15px] tabular-nums"
          >
            {tripWhole} {tripUnitLabel}
          </text>

          {/* Live digital speed integrated cleanly on the left lower side under TRIP A */}
          <text
            x={cx - 98}
            y={cy + 108}
            className="fill-white font-hud text-[26px] font-bold tabular-nums"
            style={{
              filter: 'drop-shadow(0 0 8px rgba(80,150,255,0.45))',
            }}
          >
            {displayedSpeed}
            <tspan className="text-[12px] font-medium fill-zinc-300 ml-1"> {unit}</tspan>
          </text>
          <text
            x={cx - 98}
            y={cy + 123}
            className="fill-sky-300/85 font-hud text-[10px] tracking-[0.18em] uppercase"
          >
            {throttleHeldRef.current
              ? autoGearLabel
              : gpsEnabled
              ? gpsStatus
              : 'READY'}
          </text>

          {/* ================= GLOWING ELECTRIC-BLUE NEEDLE ================= */}
          <g
            transform={`rotate(${needleAngle - 180} ${cx} ${cy})`}
            filter="url(#blueNeedleGlow)"
            style={{ transition: 'transform 40ms linear' }}
          >
            {/* Outer glowing halo beam */}
            <polygon
              points={`${cx - 5.5},${cy + 20} ${cx + 5.5},${cy + 20} ${cx + 2.2},${cy + 202} ${cx - 2.2},${cy + 202}`}
              fill={isRedline ? 'url(#ferrariNeedleRedGrad)' : 'url(#ferrariNeedleGrad)'}
              opacity="0.9"
            />
            {/* Razor-sharp pure white core */}
            <line
              x1={cx}
              y1={cy + 22}
              x2={cx}
              y2={cy + 206}
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>

          {/* ================= SCUDERIA FERRARI SHIELD (Crisp Generated Asset) ================= */}
          <image
            href={ferrariShieldImg}
            x={cx - 88}
            y={cy - 144}
            width="176"
            height="176"
            preserveAspectRatio="xMidYMid meet"
            style={{ mixBlendMode: 'lighten' }}
            className="pointer-events-none"
          />
        </svg>
      </div>

      {/* BOTTOM SLIM CONTROL BAR (Gear P/R/N/D, Mode, Pedals, GPS, Motor) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute left-1/2 -translate-x-1/2 bottom-[2.2%] z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-950/90 border border-white/15 shadow-[0_6px_28px_rgba(0,0,0,0.92)] max-w-[96vw] overflow-x-auto"
      >
        {/* P R N D gear selector */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/15">
          {(['P', 'R', 'N', 'D'] as GearMode[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                unlockEngineSound();
                setGear(g);
                if (g === 'P' || g === 'N') {
                  setCruiseActive(false);
                  setSpeedKmh(0);
                }
              }}
              className={`px-2 py-1 rounded text-[11px] font-hud font-bold leading-none transition-colors cursor-pointer ${
                gear === g
                  ? 'bg-yellow-400 text-black shadow-[0_0_10px_rgba(250,204,21,0.55)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {/* Drive mode toggle */}
        <button
          type="button"
          onClick={() => {
            unlockEngineSound();
            setDriveMode((m) =>
              m === 'ECO' ? 'NORMAL' : m === 'NORMAL' ? 'SPORT' : 'ECO'
            );
          }}
          className={`px-2.5 py-1 rounded border text-[10.5px] font-hud font-semibold tracking-wider leading-none transition-colors cursor-pointer whitespace-nowrap ${
            driveMode === 'SPORT'
              ? 'border-red-500/70 bg-red-600/30 text-red-100'
              : 'border-white/20 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
        >
          {driveMode}
        </button>

        {/* Acelerar */}
        <button
          type="button"
          onPointerDown={() => {
            unlockEngineSound();
            throttleHeldRef.current = true;
          }}
          onPointerUp={() => {
            throttleHeldRef.current = false;
          }}
          onPointerLeave={() => {
            throttleHeldRef.current = false;
          }}
          className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 active:scale-95 text-[11px] font-semibold text-white transition-all cursor-pointer select-none whitespace-nowrap"
        >
          Acelerar
        </button>

        {/* Frear */}
        <button
          type="button"
          onPointerDown={() => {
            unlockEngineSound();
            brakeHeldRef.current = true;
          }}
          onPointerUp={() => {
            brakeHeldRef.current = false;
          }}
          onPointerLeave={() => {
            brakeHeldRef.current = false;
          }}
          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:scale-95 border border-white/10 text-[11px] font-medium text-zinc-200 transition-all cursor-pointer select-none whitespace-nowrap"
        >
          Frear
        </button>

        {/* Piloto */}
        <button
          type="button"
          onClick={() => {
            unlockEngineSound();
            setCruiseActive((c) => !c);
          }}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            cruiseActive
              ? 'bg-red-500/30 border-red-400 text-red-100'
              : 'bg-white/5 border-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          {cruiseActive ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{cruiseActive ? 'Parar' : 'Piloto'}</span>
        </button>

        {/* GPS */}
        <button
          type="button"
          onClick={() => setGpsEnabled((g) => !g)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            gpsEnabled
              ? 'bg-sky-500/25 border-sky-400 text-sky-100'
              : 'bg-white/5 border-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          <Navigation2 className="w-3 h-3" />
          <span>GPS</span>
        </button>

        {/* Motor Audio */}
        <button
          type="button"
          onClick={() => setEngineSoundEnabled((s) => !s)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            engineSoundEnabled
              ? 'bg-amber-500/20 border-amber-400/65 text-amber-200'
              : 'bg-white/5 border-white/15 text-zinc-400 hover:text-white'
          }`}
        >
          {engineSoundEnabled ? (
            <Volume2 className="w-3 h-3" />
          ) : (
            <VolumeX className="w-3 h-3" />
          )}
          <span>Motor</span>
        </button>
      </div>
    </div>
  );
};
