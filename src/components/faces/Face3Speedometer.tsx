import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Check, ChevronDown, Navigation2, Play, Square, Volume2, VolumeX } from 'lucide-react';
import { DriveMode, EngineSoundId, GearMode } from '../../types/cockpit';
import { ENGINE_SOUND_PROFILES, engineAudioSync } from '../../utils/engineAudioSync';
import { CockpitFrame } from '../CockpitFrame';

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

/**
 * Compute realistic multi-gear RPM (900..8500) from vehicle speed + drive mode.
 */
function computeRpmFromSpeed(
  speedKmh: number,
  gear: GearMode,
  driveMode: DriveMode,
  throttleHeld: boolean
): { rpm: number; autoGearLabel: string } {
  if (gear === 'P' || gear === 'N') {
    return {
      rpm: throttleHeld ? 6200 : 920,
      autoGearLabel: gear,
    };
  }
  if (gear === 'R') {
    const revRpm = Math.min(4800, 950 + speedKmh * 120);
    return { rpm: revRpm, autoGearLabel: 'R' };
  }

  // Forward multi-gear ratios (1st..6th)
  const shiftPoints =
    driveMode === 'SPORT'
      ? [0, 48, 88, 128, 168, 205]
      : driveMode === 'NORMAL'
      ? [0, 34, 66, 98, 134, 172]
      : [0, 26, 52, 78, 108, 142];

  let gearIdx = 1;
  for (let i = 1; i < shiftPoints.length; i++) {
    if (speedKmh >= shiftPoints[i]) {
      gearIdx = i + 1;
    }
  }

  const low = shiftPoints[gearIdx - 1];
  const high = shiftPoints[gearIdx] ?? low + 45;
  const gearProgress = Math.max(0, Math.min(1, (speedKmh - low) / Math.max(15, high - low)));

  const baseRpm = gearIdx === 1 && speedKmh < 2 ? 920 : 2100 + gearProgress * 5600;
  const sportBoost = driveMode === 'SPORT' ? 650 : 0;
  const throttleBoost = throttleHeld ? 550 : 0;

  return {
    rpm: Math.min(8500, Math.max(920, baseRpm + sportBoost + throttleBoost)),
    autoGearLabel: `D${gearIdx}`,
  };
}

export const Face3Speedometer: React.FC<Face3SpeedometerProps> = ({
  unit,
  use24Hour,
  isActive,
}) => {
  const [speedKmh, setSpeedKmh] = useState(0);
  const [rpm, setRpm] = useState(920);
  const [autoGearLabel, setAutoGearLabel] = useState('P');
  const [gear, setGear] = useState<GearMode>('P');
  const [driveMode, setDriveMode] = useState<DriveMode>('SPORT');
  const [cruiseActive, setCruiseActive] = useState(false);
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string>('GPS Tempo Real');
  const [engineSoundEnabled, setEngineSoundEnabled] = useState(true);
  const [engineSoundId, setEngineSoundId] = useState<EngineSoundId>(() =>
    engineAudioSync.getProfileId()
  );
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [startStopActive, setStartStopActive] = useState(false);
  const [tripKm, setTripKm] = useState(14.8);
  const [now, setNow] = useState(() => new Date());

  const throttleHeldRef = useRef(false);
  const brakeHeldRef = useRef(false);
  const lastGpsFixRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const gpsSpeedKmhRef = useRef(0);
  const manualOverrideRef = useRef(false);
  const burstUntilRef = useRef<number>(0);
  const burstDurationMsRef = useRef<number>(3000);
  const soundMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  // Manage RPM-synchronized engine audio lifecycle when entering/leaving Face 3
  useEffect(() => {
    engineAudioSync.setEnabled(engineSoundEnabled);
    if (isActive && engineSoundEnabled) {
      engineAudioSync.start();
    } else {
      engineAudioSync.stop();
    }
    if (!isActive) {
      setSoundMenuOpen(false);
    }
    return () => {
      engineAudioSync.stop();
    };
  }, [isActive, engineSoundEnabled]);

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

  // Sync audio pitch/volume continuously with RPM needle
  useEffect(() => {
    if (isActive && engineSoundEnabled) {
      engineAudioSync.setRpm(rpm);
    }
  }, [rpm, isActive, engineSoundEnabled]);

  // Real-time system GPS watcher
  useEffect(() => {
    if (!gpsEnabled || !isActive) return;
    if (!('geolocation' in navigator)) {
      setGpsStatus('GPS indisponível');
      return;
    }

    setGpsStatus('Sincronizando GPS...');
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
        setGpsStatus(
          computedKmh > 1
            ? `GPS Ativo · ${Math.round(computedKmh)} km/h`
            : 'GPS Sincronizado (0 km/h)'
        );

        // If user isn't holding manual test controls, sync speed directly to GPS
        if (!throttleHeldRef.current && !brakeHeldRef.current && !cruiseActive) {
          manualOverrideRef.current = false;
          if (computedKmh > 1.5 && (gear === 'P' || gear === 'N')) {
            setGear('D');
          }
          setSpeedKmh(computedKmh);
        }
      },
      () => {
        setGpsStatus('GPS aguardando sinal');
      },
      { enableHighAccuracy: true, maximumAge: 500, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsEnabled, isActive, cruiseActive, gear]);

  // Physics loop for smooth needle & throttle/cruise response
  useEffect(() => {
    const maxSpeed = driveMode === 'SPORT' ? 235 : driveMode === 'NORMAL' ? 185 : 145;
    const accelRate = driveMode === 'SPORT' ? 2.8 : driveMode === 'NORMAL' ? 1.8 : 1.2;

    const tick = window.setInterval(() => {
      setSpeedKmh((prev) => {
        let next = prev;

        if (brakeHeldRef.current) {
          manualOverrideRef.current = true;
          next = Math.max(0, prev - 4.2);
        } else if (throttleHeldRef.current) {
          manualOverrideRef.current = true;
          if (gear === 'P' || gear === 'N') {
            // Revving in Neutral/Park raises RPM needle directly without moving car
            next = 0;
          } else {
            next = Math.min(maxSpeed, prev + accelRate);
          }
        } else if (cruiseActive) {
          manualOverrideRef.current = true;
          if (gear === 'P' || gear === 'N') {
            setGear('D');
          }
          const target = driveMode === 'SPORT' ? 132 : driveMode === 'NORMAL' ? 92 : 68;
          const wave = Math.sin(Date.now() / 1300) * 14;
          next = prev + (target + wave - prev) * 0.06;
        } else if (gpsEnabled && !manualOverrideRef.current) {
          // Smoothly track real GPS speed
          next = prev + (gpsSpeedKmhRef.current - prev) * 0.25;
        } else {
          next = Math.max(0, prev - 0.85);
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

  // Smoothly interpolate RPM needle toward target RPM from speed/throttle or 3s Start/Stop rev
  useEffect(() => {
    const rpmTick = window.setInterval(() => {
      const nowMs = Date.now();
      const remainingBurst = burstUntilRef.current - nowMs;
      if (remainingBurst > 0) {
        // Ignition & rev sweep curve synchronized with burst duration
        const totalMs = Math.max(800, burstDurationMsRef.current);
        const progress = 1 - remainingBurst / totalMs;
        const burstRpm =
          progress < 0.35
            ? 920 + (progress / 0.35) * 6300
            : progress < 0.72
            ? 7220 - ((progress - 0.35) / 0.37) * 1400
            : 5820 - ((progress - 0.72) / 0.28) * 4900;
        setAutoGearLabel(gear === 'P' || gear === 'N' ? gear : 'D1');
        setRpm((prev) => prev + (burstRpm - prev) * 0.28);
        return;
      }

      if (startStopActive) {
        setStartStopActive(false);
      }

      const { rpm: targetRpm, autoGearLabel: nextGearLabel } = computeRpmFromSpeed(
        speedKmh,
        gear,
        driveMode,
        throttleHeldRef.current
      );
      setAutoGearLabel(nextGearLabel);
      setRpm((prev) => prev + (targetRpm - prev) * 0.22);
    }, 40);
    return () => window.clearInterval(rpmTick);
  }, [speedKmh, gear, driveMode, startStopActive]);

  const unlockEngineSound = () => {
    if (engineSoundEnabled) {
      engineAudioSync.start();
    }
  };

  const handleStartStopClick = () => {
    setStartStopActive(true);
    burstDurationMsRef.current = 3000;
    burstUntilRef.current = Date.now() + 3000;
    engineAudioSync.playStartStopBurst(3);
  };

  const handleSelectEngineSound = (id: EngineSoundId) => {
    setEngineSoundId(id);
    setEngineSoundEnabled(true);
    setSoundMenuOpen(false);
    engineAudioSync.setEnabled(true);
    void engineAudioSync.setProfile(id, true);
    burstDurationMsRef.current = 1650;
    burstUntilRef.current = Date.now() + 1650;
  };

  const activeProfile =
    ENGINE_SOUND_PROFILES.find((p) => p.id === engineSoundId) ?? ENGINE_SOUND_PROFILES[0];

  const displayedSpeed = Math.round(unit === 'mph' ? speedKmh * 0.621371 : speedKmh);
  const speedGaugeMax = unit === 'mph' ? 150 : 240;
  const speedRatio = Math.min(1, displayedSpeed / speedGaugeMax);

  const maxRpm = 9000;
  const rpmRatio = Math.min(1, Math.max(0, rpm / maxRpm));

  // Circular 270-degree dial math (-135deg to +135deg)
  const startAngle = -135;
  const totalSweep = 270;
  const rpmAngle = startAngle + rpmRatio * totalSweep;
  const speedAngle = startAngle + speedRatio * totalSweep;

  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (cx: number, cy: number, r: number, startA: number, endA: number) => {
    const start = polarToCartesian(cx, cy, r, endA);
    const end = polarToCartesian(cx, cy, r, startA);
    const largeArcFlag = endA - startA <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
  };

  const clockStr = `${String(
    use24Hour ? now.getHours() : now.getHours() % 12 || 12
  ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const speedTicks = unit === 'mph' ? [0, 30, 60, 90, 120, 150] : [0, 40, 80, 120, 160, 200, 240];

  return (
    <CockpitFrame hideInnerSlots={true} showDsLogo={false}>
      {/* Expanded upward into the removed DS logo zone for a much larger tachometer & speedometer */}
      <div
        onPointerDown={unlockEngineSound}
        className="absolute left-[23.5%] right-[23.5%] top-[21.5%] bottom-[14.5%] flex flex-col justify-between px-[2%] py-[1%]"
      >
        {/* Top-Left Engine Sound Profile Selector (synchronized with RPM & Speedometer) */}
        <div ref={soundMenuRef} className="absolute top-0.5 left-1 z-30">
          <button
            type="button"
            data-sound="app"
            onClick={() => setSoundMenuOpen((open) => !open)}
            title="Trocar som do motor sincronizado com o velocímetro"
            aria-label="Selecionar som do motor"
            aria-expanded={soundMenuOpen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-red-500/45 bg-black/75 hover:bg-red-950/55 text-red-100 backdrop-blur-md shadow-[0_0_12px_rgba(239,68,68,0.2)] transition-colors cursor-pointer"
          >
            <AudioLines className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="font-hud text-[clamp(8.5px,0.85vw,10.5px)] font-semibold tracking-wider uppercase truncate max-w-[115px]">
              {activeProfile.shortLabel}
            </span>
            <ChevronDown
              className={`w-3 h-3 text-red-300/80 transition-transform ${
                soundMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {soundMenuOpen && (
            <div className="mt-1.5 w-48 rounded-lg border border-red-500/45 bg-zinc-950/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] p-1 flex flex-col gap-0.5">
              <div className="px-2 py-1 text-[9px] font-hud uppercase tracking-widest text-red-400/80 border-b border-red-500/20">
                Som do Velocímetro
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
                        ? 'bg-red-600/30 text-white border border-red-500/50'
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

        {/* Corner Red ENGINE START / STOP Button (3s Roar Burst) */}
        <button
          type="button"
          data-sound="none"
          onClick={handleStartStopClick}
          title={`Engine Start / Stop (${activeProfile.label} 3s)`}
          aria-label="Botão Start Stop Motor"
          className={`absolute top-0.5 right-1 z-30 w-[clamp(44px,5.2vw,62px)] h-[clamp(44px,5.2vw,62px)] rounded-full p-[3px] transition-all cursor-pointer active:scale-95 ${
            startStopActive
              ? 'bg-gradient-to-b from-zinc-200 via-zinc-500 to-zinc-800 shadow-[0_0_22px_rgba(255,42,42,0.85)]'
              : 'bg-gradient-to-b from-zinc-300 via-zinc-600 to-zinc-900 shadow-[0_0_14px_rgba(239,68,68,0.45)] hover:shadow-[0_0_20px_rgba(239,68,68,0.75)]'
          }`}
        >
          <div
            className={`w-full h-full rounded-full flex flex-col items-center justify-center border border-red-300/40 ${
              startStopActive
                ? 'bg-gradient-to-b from-red-500 via-red-600 to-red-800'
                : 'bg-gradient-to-b from-red-600 via-red-700 to-red-950'
            }`}
          >
            <span className="font-hud text-[clamp(6.5px,0.68vw,8.5px)] font-bold leading-tight tracking-wider text-white/95">
              START
            </span>
            <div className="w-[55%] h-[1px] bg-white/40 my-[1px]" />
            <span className="font-hud text-[clamp(6px,0.62vw,8px)] font-semibold leading-tight tracking-wider text-red-100/90">
              STOP
            </span>
          </div>
        </button>

        {/* Twin Large Gauges Row: Enlarged Contagiros (RPM) with sweeping needle + Speedometer */}
        <div className="flex-1 grid grid-cols-[54%_46%] items-center gap-1 min-h-0">
          {/* LEFT / PRIMARY: Huge Enlarged Contagiros (RPM 0-9 x1000) with Needle */}
          <div className="relative flex items-center justify-center h-full w-full">
            <svg viewBox="0 0 240 220" className="w-full h-full max-h-full overflow-visible">
              <defs>
                <filter id="rpmGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer ring background */}
              <circle
                cx="120"
                cy="115"
                r="96"
                fill="rgba(0, 0, 0, 0.22)"
                stroke="rgba(239, 68, 68, 0.22)"
                strokeWidth="2"
              />

              {/* Background sweep track */}
              <path
                d={describeArc(120, 115, 86, startAngle, startAngle + totalSweep)}
                fill="none"
                stroke="rgba(239, 68, 68, 0.18)"
                strokeWidth="9"
                strokeLinecap="round"
              />

              {/* Redline warning zone (7.5k - 9k RPM) */}
              <path
                d={describeArc(
                  120,
                  115,
                  86,
                  startAngle + (7.5 / 9) * totalSweep,
                  startAngle + totalSweep
                )}
                fill="none"
                stroke="rgba(255, 35, 35, 0.55)"
                strokeWidth="9"
                strokeLinecap="round"
              />

              {/* Active crimson RPM arc */}
              {rpmRatio > 0.01 && (
                <path
                  d={describeArc(120, 115, 86, startAngle, rpmAngle)}
                  fill="none"
                  stroke="#ff2b2b"
                  strokeWidth="9"
                  strokeLinecap="round"
                  filter="url(#rpmGlow)"
                />
              )}

              {/* Minor & Major RPM ticks (0..9) */}
              {Array.from({ length: 37 }).map((_, i) => {
                const a = startAngle + (i / 36) * totalSweep;
                const isMajor = i % 4 === 0;
                const p1 = polarToCartesian(120, 115, 76, a);
                const p2 = polarToCartesian(120, 115, isMajor ? 64 : 70, a);
                const isRedline = i >= 30;
                return (
                  <line
                    key={i}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={
                      isRedline
                        ? '#ff3b3b'
                        : i / 36 <= rpmRatio
                        ? '#ff6b6b'
                        : 'rgba(248, 113, 113, 0.4)'
                    }
                    strokeWidth={isMajor ? 2.2 : 1}
                  />
                );
              })}

              {/* RPM Numbers 0..9 */}
              {Array.from({ length: 10 }).map((_, num) => {
                const a = startAngle + (num / 9) * totalSweep;
                const pos = polarToCartesian(120, 115, 52, a);
                return (
                  <text
                    key={num}
                    x={pos.x}
                    y={pos.y + 4}
                    textAnchor="middle"
                    className={`font-hud font-semibold text-[12px] ${
                      num >= 8 ? 'fill-red-500' : 'fill-slate-100/90'
                    }`}
                  >
                    {num}
                  </text>
                );
              })}

              {/* Digital RPM + Gear readout below center */}
              <text
                x="120"
                y="152"
                textAnchor="middle"
                className="fill-red-400/85 font-hud text-[9.5px] tracking-[0.18em]"
              >
                x1000 RPM
              </text>
              <text
                x="120"
                y="170"
                textAnchor="middle"
                className="fill-white font-mono-hud font-bold text-[15px] tabular-nums"
              >
                {Math.round(rpm)}
              </text>
              <text
                x="120"
                y="186"
                textAnchor="middle"
                className="fill-cyan-300 font-hud font-semibold text-[12px]"
              >
                {autoGearLabel}
              </text>

              {/* Sweeping Crimson Tachometer Needle (Ponteiro do Contagiros) */}
              <g transform={`rotate(${rpmAngle} 120 115)`}>
                <polygon
                  points="117.5,126 120,33 122.5,126"
                  fill="#ff2b2b"
                  filter="url(#rpmGlow)"
                />
                <circle cx="120" cy="115" r="10" fill="#18181b" stroke="#ff3b3b" strokeWidth="2.5" />
                <circle cx="120" cy="115" r="4" fill="#ff4d4d" />
              </g>
            </svg>
          </div>

          {/* RIGHT: Speedometer Dial + Fuel & Temp */}
          <div className="flex flex-col items-center justify-between h-full py-1">
            <div className="relative flex-1 w-full flex items-center justify-center min-h-0">
              <svg viewBox="0 0 210 175" className="w-full h-full max-h-full overflow-visible">
                {/* Speed track */}
                <path
                  d={describeArc(105, 98, 74, startAngle, startAngle + totalSweep)}
                  fill="none"
                  stroke="rgba(239, 68, 68, 0.18)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />

                {/* Active speed arc */}
                {speedRatio > 0.005 && (
                  <path
                    d={describeArc(105, 98, 74, startAngle, speedAngle)}
                    fill="none"
                    stroke="#ff2b2b"
                    strokeWidth="7"
                    strokeLinecap="round"
                    filter="url(#rpmGlow)"
                  />
                )}

                {speedTicks.map((val) => {
                  const a = startAngle + (val / speedGaugeMax) * totalSweep;
                  const pos = polarToCartesian(105, 98, 55, a);
                  return (
                    <text
                      key={val}
                      x={pos.x}
                      y={pos.y + 3}
                      textAnchor="middle"
                      className="fill-red-300/80 font-hud text-[8.5px]"
                    >
                      {val}
                    </text>
                  );
                })}

                <text
                  x="105"
                  y="108"
                  textAnchor="middle"
                  className="fill-[#ff2b2b] font-hud font-bold text-[42px] tabular-nums"
                  filter="url(#rpmGlow)"
                >
                  {displayedSpeed}
                </text>
                <text
                  x="105"
                  y="126"
                  textAnchor="middle"
                  className="fill-red-300/85 font-hud text-[11px] tracking-wider"
                >
                  {unit}
                </text>
                <text
                  x="105"
                  y="144"
                  textAnchor="middle"
                  className="fill-cyan-300/85 font-hud text-[8.5px] tracking-wider"
                >
                  {gpsEnabled ? gpsStatus : 'MODO MANUAL'}
                </text>
              </svg>
            </div>

            {/* Compact Fuel & Coolant Temp bars */}
            <div className="w-full grid grid-cols-2 gap-2.5 px-2">
              <div>
                <div className="flex items-center justify-between text-[clamp(8px,0.8vw,10px)] font-hud text-red-400/90 mb-0.5">
                  <span>FUEL</span>
                  <span className="tabular-nums">78%</span>
                </div>
                <div className="grid grid-cols-8 gap-[2px] h-1.5 p-[1px] border border-red-500/30 rounded-sm bg-black/20">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className={`rounded-[1px] ${i < 6 ? 'bg-red-500/90' : 'bg-red-950/40'}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[clamp(8px,0.8vw,10px)] font-hud text-red-400/90 mb-0.5">
                  <span>TEMP</span>
                  <span className="tabular-nums">88°C</span>
                </div>
                <div className="grid grid-cols-8 gap-[2px] h-1.5 p-[1px] border border-red-500/30 rounded-sm bg-black/20">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className={`rounded-[1px] ${i < 5 ? 'bg-red-500/90' : 'bg-red-950/40'}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Telemetry & Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-red-500/25 pt-1 text-[clamp(8.5px,0.9vw,11px)] font-hud">
          {/* Gear selector */}
          <div className="flex items-center gap-1">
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
                className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                  gear === g
                    ? 'border-red-500 bg-red-600/35 text-white'
                    : 'border-red-500/20 text-red-400/55 hover:text-red-300'
                }`}
              >
                {g}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                unlockEngineSound();
                setDriveMode((m) =>
                  m === 'ECO' ? 'NORMAL' : m === 'NORMAL' ? 'SPORT' : 'ECO'
                );
              }}
              className="ml-1 px-2 py-0.5 rounded border border-red-500/45 bg-red-950/35 text-red-200 tracking-wider hover:bg-red-900/45 transition-colors cursor-pointer"
            >
              {driveMode}
            </button>
          </div>

          {/* Interactive Throttle / Brake / Cruise / GPS / Engine Sound */}
          <div className="flex items-center gap-1.5 font-sans">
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
              className="px-2.5 py-0.5 rounded bg-red-600/85 hover:bg-red-500 active:scale-95 text-[10.5px] font-medium text-white transition-all cursor-pointer select-none"
            >
              Acelerar
            </button>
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
              className="px-2.5 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-700 active:scale-95 border border-white/10 text-[10.5px] font-medium text-zinc-200 transition-all cursor-pointer select-none"
            >
              Frear
            </button>
            <button
              type="button"
              onClick={() => {
                unlockEngineSound();
                setCruiseActive((c) => !c);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-medium transition-colors cursor-pointer ${
                cruiseActive
                  ? 'bg-red-500/25 border-red-400 text-red-100'
                  : 'bg-black/25 backdrop-blur-sm border-white/15 text-zinc-300 hover:text-white'
              }`}
            >
              {cruiseActive ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              <span>{cruiseActive ? 'Parar' : 'Piloto'}</span>
            </button>
            <button
              type="button"
              onClick={() => setGpsEnabled((g) => !g)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-medium transition-colors cursor-pointer ${
                gpsEnabled
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                  : 'bg-black/25 backdrop-blur-sm border-white/15 text-zinc-300 hover:text-white'
              }`}
            >
              <Navigation2 className="w-2.5 h-2.5" />
              <span>GPS</span>
            </button>
            <button
              type="button"
              onClick={() => setEngineSoundEnabled((s) => !s)}
              title={
                engineSoundEnabled
                  ? `Silenciar som (${activeProfile.label})`
                  : `Ativar som sincronizado (${activeProfile.label})`
              }
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-medium transition-colors cursor-pointer ${
                engineSoundEnabled
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-black/25 backdrop-blur-sm border-white/15 text-zinc-400 hover:text-white'
              }`}
            >
              {engineSoundEnabled ? (
                <Volume2 className="w-2.5 h-2.5" />
              ) : (
                <VolumeX className="w-2.5 h-2.5" />
              )}
              <span>Motor</span>
            </button>
          </div>

          {/* Trip & Clock */}
          <div className="hidden md:flex items-center gap-2 text-red-300/85 tabular-nums">
            <span>{tripKm.toFixed(1)} km</span>
            <span>{clockStr}</span>
          </div>
        </div>
      </div>
    </CockpitFrame>
  );
};
