import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Briefcase,
  Compass,
  ExternalLink,
  Fuel,
  Home,
  LocateFixed,
  Minus,
  Navigation,
  ParkingSquare,
  Pause,
  Play,
  Plus,
  Search,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CockpitFrame } from '../CockpitFrame';
import { useOnlineStatus } from '../../hooks/usePWAInstall';

interface Face5MapAccessProps {
  isActive?: boolean;
}

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface VectorPoint {
  x: number;
  y: number;
}

interface ActiveDestination {
  id: string;
  label: string;
  address: string;
  location?: LatLngPoint;
}

interface RouteStepSummary {
  instruction: string;
  distanceMeters: number;
  startLocation?: LatLngPoint;
}

interface RouteSummaryState {
  distanceMeters: number;
  durationMillis: number;
  path: LatLngPoint[];
  steps: RouteStepSummary[];
}

interface OfflinePresetRoute {
  id: string;
  label: string;
  address: string;
  distanceMeters: number;
  durationMillis: number;
  points: VectorPoint[];
  steps: { instruction: string; distanceMeters: number }[];
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const FALLBACK_ORIGIN: LatLngPoint = { lat: -23.55052, lng: -46.633308 };

const QUICK_CATEGORIES = [
  { id: 'home', label: 'Casa', query: 'Avenida Paulista, São Paulo' },
  { id: 'work', label: 'Trabalho', query: 'Avenida Brigadeiro Faria Lima, São Paulo' },
  { id: 'fuel', label: 'Posto', query: 'Posto de combustível' },
  { id: 'parking', label: 'Estac.', query: 'Estacionamento' },
] as const;

// Vector map coordinate space (1000 x 640) mapped cleanly around São Paulo center for live telemetry
const OFFLINE_PRESETS: Record<string, OfflinePresetRoute> = {
  home: {
    id: 'home',
    label: 'Casa · Av. Paulista',
    address: 'Avenida Paulista, 1578 - Bela Vista',
    distanceMeters: 4200,
    durationMillis: 9 * 60000,
    points: [
      { x: 185, y: 495 },
      { x: 265, y: 495 },
      { x: 340, y: 430 },
      { x: 455, y: 430 },
      { x: 520, y: 315 },
      { x: 665, y: 315 },
      { x: 785, y: 215 },
    ],
    steps: [
      { instruction: 'Siga em frente pela Av. 23 de Maio sentido Centro-Sul', distanceMeters: 1100 },
      { instruction: 'Mantenha-se à direita na alça para Av. Bernardino de Campos', distanceMeters: 950 },
      { instruction: 'Vire à esquerda na Av. Paulista e siga pela faixa central', distanceMeters: 1450 },
      { instruction: 'Chegada ao destino à direita — Av. Paulista, 1578', distanceMeters: 700 },
    ],
  },
  work: {
    id: 'work',
    label: 'Trabalho · Faria Lima',
    address: 'Av. Brig. Faria Lima, 3477 - Itaim Bibi',
    distanceMeters: 6800,
    durationMillis: 14 * 60000,
    points: [
      { x: 215, y: 175 },
      { x: 350, y: 175 },
      { x: 410, y: 265 },
      { x: 545, y: 265 },
      { x: 615, y: 375 },
      { x: 760, y: 375 },
      { x: 830, y: 465 },
    ],
    steps: [
      { instruction: 'Siga pela Rua da Consolação em direção à Av. Rebouças', distanceMeters: 1600 },
      { instruction: 'Continue reto pela Av. Rebouças até o cruzamento principal', distanceMeters: 2100 },
      { instruction: 'Vire à direita na Av. Brig. Faria Lima', distanceMeters: 2200 },
      { instruction: 'Destino à esquerda — Av. Brig. Faria Lima, 3477', distanceMeters: 900 },
    ],
  },
  fuel: {
    id: 'fuel',
    label: 'Posto Shell 24h',
    address: 'Av. Brasil, 920 - Jardim Paulista',
    distanceMeters: 2400,
    durationMillis: 6 * 60000,
    points: [
      { x: 250, y: 420 },
      { x: 365, y: 420 },
      { x: 420, y: 315 },
      { x: 575, y: 315 },
      { x: 645, y: 215 },
    ],
    steps: [
      { instruction: 'Siga pela Av. Brasil por 800 m', distanceMeters: 800 },
      { instruction: 'Vire à esquerda na Al. Gabriel Monteiro da Silva', distanceMeters: 900 },
      { instruction: 'Entrada do Posto Shell 24h logo à frente', distanceMeters: 700 },
    ],
  },
  parking: {
    id: 'parking',
    label: 'Estac. DS Park',
    address: 'Rua Augusta, 1840 - Cerqueira César',
    distanceMeters: 1900,
    durationMillis: 5 * 60000,
    points: [
      { x: 745, y: 455 },
      { x: 615, y: 455 },
      { x: 550, y: 345 },
      { x: 405, y: 345 },
      { x: 335, y: 225 },
    ],
    steps: [
      { instruction: 'Siga pela Rua Estados Unidos sentido Jardins', distanceMeters: 650 },
      { instruction: 'Vire à direita na Rua Augusta', distanceMeters: 800 },
      { instruction: 'Chegada ao Estacionamento Coberto DS Park', distanceMeters: 450 },
    ],
  },
};

function vectorToLatLng(pt: VectorPoint): LatLngPoint {
  return {
    lat: FALLBACK_ORIGIN.lat + (320 - pt.y) * 0.00011,
    lng: FALLBACK_ORIGIN.lng + (pt.x - 500) * 0.00013,
  };
}

function buildCustomOfflineRoute(query: string): OfflinePresetRoute {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = (hash * 31 + query.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  const startX = 180 + (abs % 120);
  const startY = 470 - ((abs >> 3) % 120);
  const endX = 680 + ((abs >> 5) % 160);
  const endY = 170 + ((abs >> 7) % 180);
  const midX1 = Math.round(startX + (endX - startX) * 0.36);
  const midY1 = startY;
  const midX2 = Math.round(startX + (endX - startX) * 0.56);
  const midY2 = Math.round((startY + endY) * 0.5);
  const midX3 = Math.round(startX + (endX - startX) * 0.82);

  const dist = 2800 + (abs % 4500);
  const dur = Math.max(5, Math.round(dist / 420)) * 60000;

  return {
    id: 'custom',
    label: query,
    address: `${query} · Navegação Offline`,
    distanceMeters: dist,
    durationMillis: dur,
    points: [
      { x: startX, y: startY },
      { x: midX1, y: midY1 },
      { x: midX2, y: midY2 },
      { x: midX3, y: midY2 },
      { x: endX, y: endY },
    ],
    steps: [
      { instruction: `Siga pela via principal rumo a ${query}`, distanceMeters: Math.round(dist * 0.35) },
      { instruction: 'Mantenha-se na faixa esquerda na avenida arterial', distanceMeters: Math.round(dist * 0.4) },
      { instruction: `Chegada prevista em ${query} à direita`, distanceMeters: Math.round(dist * 0.25) },
    ],
  };
}

function toPoint(pt: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitude): LatLngPoint {
  const lat = typeof pt.lat === 'function' ? pt.lat() : pt.lat;
  const lng = typeof pt.lng === 'function' ? pt.lng() : pt.lng;
  return { lat, lng };
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function computeBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

function computeVectorBearingDeg(from: VectorPoint, to: VectorPoint): number {
  // SVG space: +X east, -Y north -> 0deg = North (up)
  const rad = Math.atan2(to.x - from.x, from.y - to.y);
  return ((rad * 180) / Math.PI + 360) % 360;
}

function headingToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(deg / 45) % 8];
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err).toUpperCase();
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QUOTA')
  );
}

interface OfflineVectorRouteMapProps {
  isActive: boolean;
  searchTrigger: { query: string; id: string; nonce: number } | null;
  isSimulatingMotion: boolean;
  followVehicle: boolean;
  zoomLevel: number;
  resetCameraNonce: number;
  onUserPan: () => void;
  onDestinationResolved: (dest: ActiveDestination) => void;
  onRouteComputed: (summary: RouteSummaryState) => void;
  onVehicleUpdate: (pos: LatLngPoint, heading: number, progress: number, stepIndex: number) => void;
  onStatusChange: (status: string) => void;
}

const OfflineVectorRouteMap: React.FC<OfflineVectorRouteMapProps> = ({
  isActive,
  searchTrigger,
  isSimulatingMotion,
  followVehicle,
  zoomLevel,
  resetCameraNonce,
  onUserPan,
  onDestinationResolved,
  onRouteComputed,
  onVehicleUpdate,
  onStatusChange,
}) => {
  const activeRoute = useMemo<OfflinePresetRoute>(() => {
    const id = searchTrigger?.id ?? 'home';
    const query = searchTrigger?.query ?? QUICK_CATEGORIES[0].query;
    if (id !== 'custom' && OFFLINE_PRESETS[id]) {
      return OFFLINE_PRESETS[id];
    }
    return buildCustomOfflineRoute(query);
  }, [searchTrigger]);

  const routeGeometry = useMemo(() => {
    const pts = activeRoute.points;
    const cum: number[] = [0];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      totalLen += Math.hypot(dx, dy);
      cum.push(totalLen);
    }

    const totalDistM = activeRoute.distanceMeters;
    const boundaries: number[] = [];
    let acc = 0;
    for (const s of activeRoute.steps) {
      boundaries.push(acc / Math.max(1, totalDistM));
      acc += s.distanceMeters;
    }

    return {
      pts,
      cum,
      totalLen: Math.max(1, totalLen),
      boundaries,
    };
  }, [activeRoute]);

  const [progress, setProgress] = useState(0);
  const [dashOffset, setDashOffset] = useState(0);
  const [panOffset, setPanOffset] = useState<VectorPoint>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const progressRef = useRef(0);

  const callbacksRef = useRef({
    onDestinationResolved,
    onRouteComputed,
    onVehicleUpdate,
    onStatusChange,
  });
  useEffect(() => {
    callbacksRef.current = {
      onDestinationResolved,
      onRouteComputed,
      onVehicleUpdate,
      onStatusChange,
    };
  });

  // Reset route progress when destination changes
  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setPanOffset({ x: 0, y: 0 });

    const latLngPath = activeRoute.points.map(vectorToLatLng);
    const endPt = latLngPath[latLngPath.length - 1];

    callbacksRef.current.onDestinationResolved({
      id: activeRoute.id,
      label: activeRoute.label,
      address: activeRoute.address,
      location: endPt,
    });

    callbacksRef.current.onRouteComputed({
      distanceMeters: activeRoute.distanceMeters,
      durationMillis: activeRoute.durationMillis,
      path: latLngPath,
      steps: activeRoute.steps.map((s) => ({
        instruction: s.instruction,
        distanceMeters: s.distanceMeters,
      })),
    });

    callbacksRef.current.onStatusChange('Rota Offline · Vetorial 3D');
  }, [activeRoute]);

  useEffect(() => {
    setPanOffset({ x: 0, y: 0 });
  }, [resetCameraNonce]);

  // Smooth continuous route & vehicle animation loop
  useEffect(() => {
    if (!isActive) return;

    let lastTick = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, (now - lastTick) / 1000);
      lastTick = now;

      setDashOffset((prev) => (prev - dt * 44) % 320);

      if (isSimulatingMotion) {
        const loopSec = 16;
        progressRef.current = (progressRef.current + dt / loopSec) % 1;
        setProgress(progressRef.current);
      }
    }, 45);

    return () => window.clearInterval(timer);
  }, [isActive, isSimulatingMotion]);

  // Compute interpolated vehicle position, heading & passed path along offline polyline
  const vehicleState = useMemo(() => {
    const { pts, cum, totalLen, boundaries } = routeGeometry;
    const target = progress * totalLen;
    let segIdx = 0;
    for (let i = 1; i < cum.length; i++) {
      if (cum[i] >= target) {
        segIdx = i - 1;
        break;
      }
    }
    const segStart = cum[segIdx] ?? 0;
    const segEnd = cum[segIdx + 1] ?? totalLen;
    const frac =
      segEnd > segStart ? Math.max(0, Math.min(1, (target - segStart) / (segEnd - segStart))) : 0;

    const pA = pts[segIdx];
    const pB = pts[Math.min(pts.length - 1, segIdx + 1)];
    const pos: VectorPoint = {
      x: pA.x + (pB.x - pA.x) * frac,
      y: pA.y + (pB.y - pA.y) * frac,
    };
    const heading = computeVectorBearingDeg(pA, pB);

    let stepIdx = 0;
    for (let i = 0; i < boundaries.length; i++) {
      if (progress >= boundaries[i]) stepIdx = i;
    }

    const passedPts = [...pts.slice(0, segIdx + 1), pos];

    return { pos, heading, stepIdx, passedPts };
  }, [progress, routeGeometry]);

  // Propagate live telemetry to left/top HUD cards
  useEffect(() => {
    const geo = vectorToLatLng(vehicleState.pos);
    callbacksRef.current.onVehicleUpdate(
      geo,
      vehicleState.heading,
      progress,
      vehicleState.stepIdx
    );
  }, [vehicleState, progress]);

  const fullPathAttr = useMemo(
    () =>
      activeRoute.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
    [activeRoute.points]
  );

  const passedPathAttr = useMemo(
    () =>
      vehicleState.passedPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
    [vehicleState.passedPts]
  );

  const originPt = activeRoute.points[0];
  const destPt = activeRoute.points[activeRoute.points.length - 1];

  // Camera scale & focus transform centered on 500x320 stage
  const zoomScale = Math.max(0.75, Math.min(2.2, 1 + (zoomLevel - 15) * 0.2));
  const focusX = followVehicle ? vehicleState.pos.x : 500 - panOffset.x;
  const focusY = followVehicle ? vehicleState.pos.y : 320 - panOffset.y;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: followVehicle ? 500 - vehicleState.pos.x : panOffset.x,
      panY: followVehicle ? 320 - vehicleState.pos.y : panOffset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.x) / zoomScale;
    const dy = (e.clientY - dragStartRef.current.y) / zoomScale;
    if (Math.hypot(dx, dy) > 4) {
      onUserPan();
      setPanOffset({
        x: Math.max(-280, Math.min(280, dragStartRef.current.panX + dx)),
        y: Math.max(-220, Math.min(220, dragStartRef.current.panY + dy)),
      });
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-full bg-[#050c18] overflow-hidden cursor-grab active:cursor-grabbing select-none"
    >
      <svg
        viewBox="0 0 1000 640"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
      >
        <defs>
          <radialGradient id="offlineRadarBg" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#0b1a30" />
            <stop offset="65%" stopColor="#061020" />
            <stop offset="100%" stopColor="#03070f" />
          </radialGradient>
          <filter id="routeGlowFilter" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="1000" height="640" fill="url(#offlineRadarBg)" />

        {/* Dynamic camera transform */}
        <g
          transform={`translate(500 320) scale(${zoomScale.toFixed(3)}) translate(${(-focusX).toFixed(1)} ${(-focusY).toFixed(1)})`}
          style={{
            transition: dragStartRef.current ? 'none' : 'transform 120ms linear',
          }}
        >
          {/* Stylized urban river */}
          <path
            d="M -120 560 Q 160 510 300 360 T 760 110 T 1150 20"
            fill="none"
            stroke="#08233d"
            strokeWidth="36"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Urban parks & green zones */}
          <polygon points="105,110 235,95 250,185 115,200" fill="#091f21" opacity="0.85" />
          <polygon points="695,435 840,420 865,530 715,545" fill="#091f21" opacity="0.85" />
          <polygon points="430,110 560,110 570,175 425,180" fill="#0a2224" opacity="0.75" />

          {/* Urban city blocks grid */}
          <g fill="#0c172b" stroke="#13233d" strokeWidth="1.2">
            <rect x="260" y="105" width="135" height="65" rx="6" />
            <rect x="605" y="110" width="145" height="75" rx="6" />
            <rect x="130" y="220" width="140" height="80" rx="6" />
            <rect x="305" y="210" width="110" height="70" rx="6" />
            <rect x="445" y="215" width="115" height="65" rx="6" />
            <rect x="595" y="220" width="135" height="75" rx="6" />
            <rect x="765" y="220" width="120" height="85" rx="6" />
            <rect x="150" y="335" width="125" height="85" rx="6" />
            <rect x="305" y="335" width="125" height="70" rx="6" />
            <rect x="460" y="335" width="125" height="75" rx="6" />
            <rect x="615" y="335" width="125" height="70" rx="6" />
            <rect x="260" y="455" width="150" height="80" rx="6" />
            <rect x="445" y="455" width="175" height="80" rx="6" />
          </g>

          {/* Secondary street network */}
          <g stroke="#172a47" strokeWidth="4" strokeLinecap="round">
            <line x1="60" y1="175" x2="940" y2="175" />
            <line x1="60" y1="265" x2="940" y2="265" />
            <line x1="60" y1="345" x2="940" y2="345" />
            <line x1="60" y1="430" x2="940" y2="430" />
            <line x1="215" y1="60" x2="215" y2="590" />
            <line x1="350" y1="60" x2="350" y2="590" />
            <line x1="520" y1="60" x2="520" y2="590" />
            <line x1="665" y1="60" x2="665" y2="590" />
            <line x1="805" y1="60" x2="805" y2="590" />
          </g>

          {/* Major arterial avenues */}
          <g stroke="#1e3a5f" strokeWidth="7" strokeLinecap="round">
            <line x1="50" y1="315" x2="950" y2="315" />
            <line x1="50" y1="495" x2="950" y2="495" />
            <line x1="410" y1="45" x2="410" y2="600" />
            <line x1="590" y1="45" x2="795" y2="560" />
          </g>

          {/* Subtle street name labels */}
          <g fill="#5b7ea8" fontSize="11" fontFamily="monospace" fontWeight="600">
            <text x="530" y="307">AV. PAULISTA</text>
            <text x="645" y="368">AV. FARIA LIMA</text>
            <text x="272" y="487">AV. 23 DE MAIO</text>
            <text x="358" y="258">AV. REBOUÇAS</text>
            <text x="342" y="205">R. AUGUSTA</text>
          </g>

          {/* Route dark casing */}
          <path
            d={fullPathAttr}
            fill="none"
            stroke="#04192d"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Outer glowing route halo */}
          <path
            d={fullPathAttr}
            fill="none"
            stroke="#0284c7"
            strokeWidth="12"
            strokeOpacity="0.48"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#routeGlowFilter)"
          />

          {/* Core route line */}
          <path
            d={fullPathAttr}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="5"
            strokeOpacity="0.92"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Completed trail behind the vehicle */}
          <path
            d={passedPathAttr}
            fill="none"
            stroke="#34d399"
            strokeWidth="5.5"
            strokeOpacity="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Flowing energy dashes moving forward toward destination */}
          <path
            d={fullPathAttr}
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="12 20"
            strokeDashoffset={dashOffset}
            opacity="0.9"
          />

          {/* Origin marker */}
          <g transform={`translate(${originPt.x} ${originPt.y})`}>
            <circle r="11" fill="#10b981" fillOpacity="0.24" />
            <circle r="5.5" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
          </g>

          {/* Pulsing destination beacon */}
          <g transform={`translate(${destPt.x} ${destPt.y})`}>
            <circle r="20" fill="#ef4444" fillOpacity="0.22">
              <animate
                attributeName="r"
                values="12;24;12"
                dur="1.8s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.6;0.1;0.6"
                dur="1.8s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="7.5" fill="#ef4444" stroke="#ffffff" strokeWidth="2.2" />
            <rect
              x="12"
              y="-12"
              width={Math.min(160, Math.max(76, activeRoute.label.length * 6.5 + 16))}
              height="20"
              rx="5"
              fill="#071120"
              fillOpacity="0.88"
              stroke="#ef4444"
              strokeOpacity="0.65"
            />
            <text
              x="20"
              y="1"
              fill="#f8fafc"
              fontSize="10"
              fontWeight="600"
              fontFamily="sans-serif"
            >
              {activeRoute.label.slice(0, 22)}
            </text>
          </g>

          {/* Moving DS5 Directional Vehicle HUD Cursor */}
          <g
            transform={`translate(${vehicleState.pos.x.toFixed(1)} ${vehicleState.pos.y.toFixed(1)})`}
          >
            <circle r="24" fill="#38bdf8" fillOpacity="0.16" stroke="#38bdf8" strokeOpacity="0.4">
              <animate
                attributeName="r"
                values="18;26;18"
                dur="1.5s"
                repeatCount="indefinite"
              />
            </circle>
            <g transform={`rotate(${vehicleState.heading.toFixed(1)})`}>
              <polygon
                points="0,-16 12,13 0,6 -12,13"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinejoin="round"
                filter="url(#routeGlowFilter)"
              />
            </g>
          </g>
        </g>
      </svg>

      {/* Subtle radar edge HUD vignette & reticles */}
      <div
        className="pointer-events-none absolute inset-0 rounded-xl"
        style={{
          boxShadow:
            'inset 0 0 28px rgba(4, 10, 22, 0.85), inset 0 0 14px rgba(56, 189, 248, 0.16)',
        }}
      />
      <div className="pointer-events-none absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-cyan-400/60 rounded-tl" />
      <div className="pointer-events-none absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-cyan-400/60 rounded-tr" />
      <div className="pointer-events-none absolute bottom-1 left-1 w-3 h-3 border-b-2 border-l-2 border-cyan-400/45 rounded-bl" />
      <div className="pointer-events-none absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-cyan-400/45 rounded-br" />
    </div>
  );
};

interface InnerNavControllerProps {
  isActive: boolean;
  origin: LatLngPoint;
  destination: ActiveDestination | null;
  searchTrigger: { query: string; id: string; nonce: number } | null;
  isSimulatingMotion: boolean;
  followVehicle: boolean;
  onDestinationResolved: (dest: ActiveDestination) => void;
  onRouteComputed: (summary: RouteSummaryState) => void;
  onVehicleUpdate: (pos: LatLngPoint, heading: number, progress: number, stepIndex: number) => void;
  onStatusChange: (status: string) => void;
  onSearchPending: (pending: boolean) => void;
  onMapsUnavailable: () => void;
}

const InnerNavController: React.FC<InnerNavControllerProps> = ({
  isActive,
  origin,
  destination,
  searchTrigger,
  isSimulatingMotion,
  followVehicle,
  onDestinationResolved,
  onRouteComputed,
  onVehicleUpdate,
  onStatusChange,
  onSearchPending,
  onMapsUnavailable,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');
  const apiStatus = useApiLoadingStatus();

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const animatedLineRef = useRef<google.maps.Polyline | null>(null);
  const lastRouteKeyRef = useRef<string | null>(null);
  const inFlightRouteRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);
  const lastSearchKeyRef = useRef<string | null>(null);

  const routePathRef = useRef<LatLngPoint[]>([]);
  const cumulativeMetersRef = useRef<number[]>([]);
  const totalRouteMetersRef = useRef<number>(0);
  const stepBoundariesRef = useRef<number[]>([]);
  const motionProgressRef = useRef<number>(0);

  const originRef = useRef(origin);
  const destRef = useRef(destination);
  const callbacksRef = useRef({
    onDestinationResolved,
    onRouteComputed,
    onVehicleUpdate,
    onStatusChange,
    onSearchPending,
    onMapsUnavailable,
  });

  useEffect(() => {
    originRef.current = origin;
    destRef.current = destination;
    callbacksRef.current = {
      onDestinationResolved,
      onRouteComputed,
      onVehicleUpdate,
      onStatusChange,
      onSearchPending,
      onMapsUnavailable,
    };
  });

  useEffect(() => {
    if (
      apiStatus === APILoadingStatus.FAILED ||
      apiStatus === APILoadingStatus.AUTH_FAILURE
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      callbacksRef.current.onStatusChange('Modo Offline ativado');
      callbacksRef.current.onMapsUnavailable();
    }
  }, [apiStatus]);

  // Fallback to Offline Vector Route if Google Maps stalls for > 4.5s
  useEffect(() => {
    if (map && routesLib) return;
    const timeoutId = window.setTimeout(() => {
      if (!map || !routesLib) {
        callbacksRef.current.onMapsUnavailable();
      }
    }, 4500);
    return () => window.clearTimeout(timeoutId);
  }, [map, routesLib]);

  const searchQuery = searchTrigger?.query ?? '';
  const searchId = searchTrigger?.id ?? '';
  const searchNonce = searchTrigger?.nonce ?? 0;

  useEffect(() => {
    if (!placesLib || !searchQuery || searchNonce === 0) return;

    const searchKey = `${searchId}:${searchQuery}:${searchNonce}`;
    if (lastSearchKeyRef.current === searchKey) return;
    lastSearchKeyRef.current = searchKey;

    let cancelled = false;
    callbacksRef.current.onSearchPending(true);
    callbacksRef.current.onStatusChange(`Buscando "${searchQuery}"...`);

    const currentOrigin = originRef.current;
    placesLib.Place.searchByText({
      textQuery: searchQuery,
      fields: ['displayName', 'formattedAddress', 'location'],
      maxResultCount: 1,
      locationBias: {
        center: currentOrigin,
        radius: 15000,
      },
    })
      .then(({ places }) => {
        if (cancelled) return;
        callbacksRef.current.onSearchPending(false);
        const place = places?.[0];
        if (!place || !place.location) {
          callbacksRef.current.onStatusChange('Destino não encontrado');
          return;
        }
        const loc = toPoint(place.location);
        callbacksRef.current.onDestinationResolved({
          id: searchId || 'custom',
          label: place.displayName || searchQuery,
          address: place.formattedAddress || searchQuery,
          location: loc,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        callbacksRef.current.onSearchPending(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          callbacksRef.current.onMapsUnavailable();
          return;
        }
        callbacksRef.current.onDestinationResolved({
          id: searchId || 'custom',
          label: searchQuery,
          address: searchQuery,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, searchId, searchQuery, searchNonce]);

  const originKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`;
  const destKey = destination
    ? destination.location
      ? `${destination.location.lat.toFixed(4)},${destination.location.lng.toFixed(4)}`
      : destination.address
    : '';

  useEffect(() => {
    if (!destKey) return;
    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastRouteKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      if (animatedLineRef.current && animatedLineRef.current.getMap() !== map) {
        animatedLineRef.current.setMap(map);
      }
      return;
    }

    let cancelled = false;
    const reuse = inFlightRouteRef.current?.key === requestKey;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (reuse && inFlightRouteRef.current) {
      activePromise = inFlightRouteRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      if (animatedLineRef.current) {
        animatedLineRef.current.setMap(null);
        animatedLineRef.current = null;
      }

      const activeDest = destRef.current;
      if (!activeDest) return;

      callbacksRef.current.onStatusChange('Traçando rota Google Maps...');

      activePromise = routesLib.Route.computeRoutes({
        origin: originRef.current,
        destination: activeDest.location ?? activeDest.address,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      });
      inFlightRouteRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRouteRef.current?.key === requestKey) {
          inFlightRouteRef.current = null;
        }
        lastRouteKeyRef.current = requestKey;

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          callbacksRef.current.onMapsUnavailable();
          return;
        }

        const decodedPath: LatLngPoint[] = (primaryRoute.path ?? []).map(toPoint);

        if (destRef.current && !destRef.current.location) {
          const endLoc = primaryRoute.legs?.[0]?.endLocation;
          const resolvedEnd = endLoc
            ? toPoint(endLoc)
            : decodedPath.length > 0
            ? decodedPath[decodedPath.length - 1]
            : undefined;
          if (resolvedEnd) {
            callbacksRef.current.onDestinationResolved({
              ...destRef.current,
              location: resolvedEnd,
            });
          }
        }

        const basePolylines = primaryRoute.createPolylines({
          polylineOptions: {
            strokeColor: '#0284c7',
            strokeWeight: 9,
            strokeOpacity: 0.42,
            icons: [],
            zIndex: 10,
          },
        });
        basePolylines.forEach((poly) => {
          poly.setMap(map);
        });
        polylinesRef.current = basePolylines;

        const cum: number[] = [0];
        let totalMeters = 0;
        for (let i = 1; i < decodedPath.length; i++) {
          totalMeters += haversineMeters(decodedPath[i - 1], decodedPath[i]);
          cum.push(totalMeters);
        }
        routePathRef.current = decodedPath;
        cumulativeMetersRef.current = cum;
        totalRouteMetersRef.current = Math.max(1, totalMeters);
        motionProgressRef.current = 0;

        if (decodedPath.length > 1) {
          const coreLine = new google.maps.Polyline({
            path: decodedPath,
            strokeColor: '#38bdf8',
            strokeWeight: 4,
            strokeOpacity: 0.96,
            icons: [],
            zIndex: 15,
            map,
          });
          animatedLineRef.current = coreLine;
        }

        const steps: RouteStepSummary[] = (primaryRoute.legs?.[0]?.steps ?? []).map(
          (st) => ({
            instruction:
              st.instructions?.replace(/\s+/g, ' ').trim() ||
              st.maneuver ||
              'Siga pela rota',
            distanceMeters: st.distanceMeters ?? 0,
            startLocation: st.startLocation
              ? toPoint(st.startLocation)
              : undefined,
          })
        );

        const boundaries: number[] = [];
        let acc = 0;
        for (const st of steps) {
          boundaries.push(acc);
          acc += st.distanceMeters;
        }
        stepBoundariesRef.current = boundaries;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 36);
        }

        const distM = primaryRoute.distanceMeters ?? totalMeters;
        const durMs = primaryRoute.durationMillis ?? 0;

        callbacksRef.current.onRouteComputed({
          distanceMeters: distM,
          durationMillis: durMs,
          path: decodedPath,
          steps,
        });

        if (decodedPath.length >= 2) {
          const initialHeading = computeBearingDeg(decodedPath[0], decodedPath[1]);
          callbacksRef.current.onVehicleUpdate(decodedPath[0], initialHeading, 0, 0);
        }
        callbacksRef.current.onStatusChange('Sincronizado · Google Maps');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRouteRef.current?.key === requestKey) {
          inFlightRouteRef.current = null;
        }
        lastRouteKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        callbacksRef.current.onMapsUnavailable();
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      if (animatedLineRef.current) {
        animatedLineRef.current.setMap(null);
        animatedLineRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isActive) return;

    let lastTick = performance.now();

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.25, (now - lastTick) / 1000);
      lastTick = now;

      if (!isSimulatingMotion) return;
      const path = routePathRef.current;
      const cum = cumulativeMetersRef.current;
      const totalM = totalRouteMetersRef.current;
      if (path.length < 2 || totalM <= 1) return;

      const loopSec = Math.max(18, Math.min(45, totalM / 180));
      motionProgressRef.current = (motionProgressRef.current + dtSec / loopSec) % 1;
      const targetMeters = motionProgressRef.current * totalM;

      let segIdx = 0;
      for (let i = 1; i < cum.length; i++) {
        if (cum[i] >= targetMeters) {
          segIdx = i - 1;
          break;
        }
      }

      const startM = cum[segIdx] ?? 0;
      const endM = cum[segIdx + 1] ?? totalM;
      const segFrac =
        endM > startM ? Math.max(0, Math.min(1, (targetMeters - startM) / (endM - startM))) : 0;

      const pA = path[segIdx];
      const pB = path[Math.min(path.length - 1, segIdx + 1)];
      const interpPos: LatLngPoint = {
        lat: pA.lat + (pB.lat - pA.lat) * segFrac,
        lng: pA.lng + (pB.lng - pA.lng) * segFrac,
      };

      const bearing = computeBearingDeg(pA, pB);

      const boundaries = stepBoundariesRef.current;
      let activeStepIdx = 0;
      for (let i = 0; i < boundaries.length; i++) {
        if (targetMeters >= boundaries[i]) {
          activeStepIdx = i;
        }
      }

      callbacksRef.current.onVehicleUpdate(
        interpPos,
        bearing,
        motionProgressRef.current,
        activeStepIdx
      );

      if (followVehicle && map) {
        map.panTo(interpPos);
      }
    }, 75);

    return () => window.clearInterval(timer);
  }, [isActive, isSimulatingMotion, followVehicle, map]);

  return null;
};

export const Face5MapAccess: React.FC<Face5MapAccessProps> = ({ isActive = true }) => {
  const isOnline = useOnlineStatus();
  const [preferOfflineMap, setPreferOfflineMap] = useState(false);
  const [mapsUnavailable, setMapsUnavailable] = useState(false);

  const [origin, setOrigin] = useState<LatLngPoint>(FALLBACK_ORIGIN);
  const [destination, setDestination] = useState<ActiveDestination | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummaryState | null>(null);
  const [vehiclePos, setVehiclePos] = useState<LatLngPoint>(FALLBACK_ORIGIN);
  const [vehicleHeading, setVehicleHeading] = useState<number>(45);
  const [routeProgress, setRouteProgress] = useState<number>(0);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchTrigger, setSearchTrigger] = useState<{
    query: string;
    id: string;
    nonce: number;
  } | null>(() => ({
    id: 'home',
    query: QUICK_CATEGORIES[0].query,
    nonce: 1,
  }));
  const [isSearching, setIsSearching] = useState(false);

  const [isSimulatingMotion, setIsSimulatingMotion] = useState(true);
  const [followVehicle, setFollowVehicle] = useState(true);
  const [coords, setCoords] = useState<LatLngPoint | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Rota Offline · Pronta');
  const [zoomLevel, setZoomLevel] = useState<number>(15);
  const [resetCameraNonce, setResetCameraNonce] = useState(0);

  const mapInstanceRef = useRef<google.maps.Map | null>(null);

  const isOfflineRouteMode =
    !isOnline || !MAPS_API_KEY || preferOfflineMap || mapsUnavailable;

  useEffect(() => {
    const onQuota = () => setMapsUnavailable(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Real-time system GPS watcher when Face 5 is active
  useEffect(() => {
    if (!isActive || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextOrigin = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCoords(nextOrigin);
        setOrigin((prev) =>
          haversineMeters(prev, nextOrigin) > 40 ? nextOrigin : prev
        );
        if (!isSimulatingMotion && !isOfflineRouteMode) {
          setVehiclePos(nextOrigin);
          if (typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)) {
            setVehicleHeading(pos.coords.heading);
          }
          if (followVehicle && mapInstanceRef.current) {
            mapInstanceRef.current.panTo(nextOrigin);
          }
        }
      },
      () => {
        // Keep current origin silently when GPS permission isn't granted
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isActive, isSimulatingMotion, followVehicle, isOfflineRouteMode]);

  const handleLocateMe = () => {
    setFollowVehicle(true);
    setResetCameraNonce((n) => n + 1);
    if (isOfflineRouteMode) {
      setZoomLevel(15);
      setGpsStatus('Centralizado · Rota Offline');
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsStatus('GPS não suportado');
      return;
    }
    setGpsStatus('Obtendo GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(current);
        setOrigin(current);
        if (!isSimulatingMotion) {
          setVehiclePos(current);
        }
        mapInstanceRef.current?.panTo(current);
        mapInstanceRef.current?.setZoom(16);
        setGpsStatus(`${current.lat.toFixed(4)}, ${current.lng.toFixed(4)}`);
      },
      () => {
        setGpsStatus('Sem permissão GPS');
      }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchTrigger((prev) => ({
      id: 'custom',
      query: trimmed,
      nonce: (prev?.nonce ?? 1) + 1,
    }));
  };

  const handleSelectQuickCategory = (id: string, query: string) => {
    setSearchTrigger((prev) => ({
      id,
      query,
      nonce: (prev?.nonce ?? 1) + 1,
    }));
  };

  const handleZoomChange = (delta: number) => {
    const map = mapInstanceRef.current;
    const baseZoom = isOfflineRouteMode ? zoomLevel : (map?.getZoom() ?? zoomLevel);
    const next = Math.max(12, Math.min(19, baseZoom + delta));
    setZoomLevel(next);
    if (!isOfflineRouteMode) {
      map?.setZoom(next);
    }
  };

  const handleVehicleUpdate = useCallback(
    (pos: LatLngPoint, heading: number, progress: number, stepIdx: number) => {
      setVehiclePos(pos);
      setVehicleHeading(heading);
      setRouteProgress(progress);
      setActiveStepIdx(stepIdx);
    },
    []
  );

  const remainingSummary = useMemo(() => {
    if (!routeSummary) return null;
    const remainingRatio = Math.max(0.02, 1 - routeProgress);
    const remainingKm = ((routeSummary.distanceMeters * remainingRatio) / 1000).toFixed(1);
    const remainingMin = Math.max(
      1,
      Math.round((routeSummary.durationMillis * remainingRatio) / 60000)
    );
    const activeStep =
      routeSummary.steps[activeStepIdx] ?? routeSummary.steps[0] ?? null;
    return {
      remainingKm,
      remainingMin,
      nextInstruction:
        activeStep?.instruction ||
        `Siga pela rota até ${destination?.label || 'destino'}`,
    };
  }, [routeSummary, routeProgress, activeStepIdx, destination?.label]);

  const openExternalMap = (provider: 'gmaps' | 'waze') => {
    const query = encodeURIComponent(
      destination?.address || destination?.label || 'São Paulo'
    );
    const url =
      provider === 'gmaps'
        ? `https://www.google.com/maps/dir/?api=1&destination=${query}`
        : `https://waze.com/ul?q=${query}&navigate=yes`;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  return (
    <CockpitFrame hideInnerSlots={true} showDsLogo={true}>
      {/* Central Futuristic Navigation Stage — works online with Google Maps & 100% offline with animated Vector Route */}
      <div
        data-no-swipe="true"
        className="absolute left-[23.5%] right-[23.5%] top-[38%] bottom-[15.5%] rounded-xl overflow-hidden border border-cyan-400/35 bg-[#060d18] shadow-[inset_0_0_24px_rgba(6,182,212,0.2)]"
      >
        {isOfflineRouteMode ? (
          <OfflineVectorRouteMap
            isActive={isActive}
            searchTrigger={searchTrigger}
            isSimulatingMotion={isSimulatingMotion}
            followVehicle={followVehicle}
            zoomLevel={zoomLevel}
            resetCameraNonce={resetCameraNonce}
            onUserPan={() => setFollowVehicle(false)}
            onDestinationResolved={setDestination}
            onRouteComputed={setRouteSummary}
            onVehicleUpdate={handleVehicleUpdate}
            onStatusChange={setGpsStatus}
          />
        ) : (
          <APIProvider apiKey={MAPS_API_KEY} language="pt-BR" region="BR">
            <div className="relative w-full h-full">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                colorScheme={ColorScheme.DARK}
                defaultCenter={FALLBACK_ORIGIN}
                defaultZoom={15}
                defaultTilt={42}
                gestureHandling="greedy"
                disableDefaultUI={true}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onIdle={(ev) => {
                  mapInstanceRef.current = ev.map;
                  const z = ev.map.getZoom();
                  if (typeof z === 'number') setZoomLevel(z);
                }}
                onDragstart={() => {
                  setFollowVehicle(false);
                }}
                style={{ width: '100%', height: '100%' }}
              >
                <InnerNavController
                  isActive={isActive}
                  origin={origin}
                  destination={destination}
                  searchTrigger={searchTrigger}
                  isSimulatingMotion={isSimulatingMotion}
                  followVehicle={followVehicle}
                  onDestinationResolved={setDestination}
                  onRouteComputed={setRouteSummary}
                  onVehicleUpdate={handleVehicleUpdate}
                  onStatusChange={setGpsStatus}
                  onSearchPending={setIsSearching}
                  onMapsUnavailable={() => setMapsUnavailable(true)}
                />

                {destination?.location && (
                  <AdvancedMarker position={destination.location} zIndex={40}>
                    <div className="relative flex items-center justify-center -translate-y-1">
                      <span className="absolute w-7 h-7 rounded-full bg-red-500/30 animate-ping" />
                      <span className="relative w-4 h-4 rounded-full bg-red-500 border-2 border-white shadow-[0_0_12px_rgba(239,68,68,0.9)]" />
                    </div>
                  </AdvancedMarker>
                )}

                <AdvancedMarker position={vehiclePos} zIndex={60}>
                  <div className="relative flex items-center justify-center">
                    <span className="absolute w-10 h-10 rounded-full bg-cyan-400/20 border border-cyan-300/40 animate-pulse" />
                    <svg
                      viewBox="0 0 36 36"
                      className="w-8 h-8 drop-shadow-[0_0_10px_rgba(56,189,248,0.95)] transition-transform duration-100"
                      style={{ transform: `rotate(${vehicleHeading.toFixed(1)}deg)` }}
                    >
                      <polygon
                        points="18,3 29,30 18,24 7,30"
                        fill="#38bdf8"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </AdvancedMarker>
              </GoogleMap>

              <div
                className="pointer-events-none absolute inset-0 rounded-xl"
                style={{
                  boxShadow:
                    'inset 0 0 26px rgba(8, 15, 30, 0.78), inset 0 0 12px rgba(56, 189, 248, 0.16)',
                }}
              />
              <div className="pointer-events-none absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-cyan-400/60 rounded-tl" />
              <div className="pointer-events-none absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-cyan-400/60 rounded-tr" />
            </div>
          </APIProvider>
        )}

        {/* Top-Center Compact Motion & Route Progress Strip */}
        <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md border border-cyan-400/35">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isOfflineRouteMode
                ? 'bg-amber-400 animate-pulse'
                : isSimulatingMotion
                ? 'bg-cyan-400 animate-pulse'
                : 'bg-emerald-400'
            }`}
          />
          <span className="font-hud text-[clamp(7.5px,0.75vw,9.5px)] tracking-wider text-cyan-200 uppercase whitespace-nowrap">
            {isOfflineRouteMode
              ? 'Rota Offline'
              : isSimulatingMotion
              ? 'Rota em Movimento'
              : 'GPS Ao Vivo'}{' '}
            · {headingToCardinal(vehicleHeading)}
          </span>
          {routeSummary && (
            <div className="w-10 h-1 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-300 transition-all duration-150"
                style={{ width: `${Math.round(routeProgress * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* LEFT LATERAL PANEL: Search, Turn-by-Turn & Quick Destinations */}
        <div className="absolute left-1.5 top-1.5 bottom-6 w-[27%] z-20 flex flex-col justify-between gap-1 pointer-events-auto">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center bg-black/65 backdrop-blur-md border border-white/15 focus-within:border-cyan-400/60 rounded-lg px-2 py-1"
          >
            <Search className="w-3 h-3 text-cyan-300 shrink-0 mr-1" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isSearching
                  ? 'Buscando...'
                  : isOfflineRouteMode
                  ? 'Rota offline...'
                  : 'Buscar no Maps...'
              }
              className="w-full bg-transparent text-[clamp(9px,0.85vw,11px)] text-white placeholder:text-slate-400 focus:outline-none"
            />
          </form>

          {/* Turn-by-Turn Telemetry Card */}
          <div className="bg-black/65 backdrop-blur-md border border-cyan-500/35 rounded-lg px-2 py-1.5 space-y-0.5">
            <div className="flex items-center gap-1 text-cyan-300">
              <Navigation className="w-3 h-3 shrink-0" />
              <span className="text-[clamp(9px,0.85vw,11px)] font-semibold text-white truncate">
                {destination?.label || 'DS5 Nav'}
              </span>
            </div>
            <p className="text-[clamp(8px,0.75vw,10px)] text-slate-200 leading-tight line-clamp-2">
              {remainingSummary?.nextInstruction || gpsStatus}
            </p>
            <p className="text-[clamp(8px,0.72vw,9.5px)] text-cyan-200/85 tabular-nums truncate">
              {remainingSummary
                ? `${remainingSummary.remainingKm} km · ${remainingSummary.remainingMin} min`
                : 'Sincronizando rota...'}
            </p>
          </div>

          {/* Quick Destinations */}
          <div className="grid grid-cols-2 gap-1">
            {QUICK_CATEGORIES.map((cat) => {
              const active = destination?.id === cat.id;
              const Icon =
                cat.id === 'home'
                  ? Home
                  : cat.id === 'work'
                  ? Briefcase
                  : cat.id === 'fuel'
                  ? Fuel
                  : cat.id === 'parking'
                  ? ParkingSquare
                  : Compass;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectQuickCategory(cat.id, cat.query)}
                  className={`flex items-center justify-center gap-1 py-1 px-1.5 rounded-md border text-[clamp(8px,0.78vw,10px)] font-medium transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-cyan-500/30 border-cyan-400/80 text-cyan-100'
                      : 'bg-black/60 backdrop-blur-sm border-white/15 text-slate-300 hover:border-white/35'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT LATERAL PANEL: Zoom, Motion Toggle, Offline Route Toggle, Follow GPS & External Launchers */}
        <div className="absolute right-1.5 top-1.5 bottom-6 w-[21%] z-20 flex flex-col justify-between items-end gap-1 pointer-events-auto">
          <div className="flex flex-col gap-1 items-end w-full">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => handleZoomChange(1)}
                aria-label="Aproximar mapa"
                className="w-6 h-6 rounded bg-black/65 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:border-cyan-400 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleZoomChange(-1)}
                aria-label="Afastar mapa"
                className="w-6 h-6 rounded bg-black/65 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:border-cyan-400 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleLocateMe}
                aria-label="Centralizar GPS"
                className="w-6 h-6 rounded bg-black/65 backdrop-blur-md border border-white/15 flex items-center justify-center text-cyan-300 hover:border-cyan-400 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3" />
              </button>
            </div>

            <div className="flex gap-1 w-full">
              <button
                type="button"
                onClick={() => setIsSimulatingMotion((m) => !m)}
                title={isSimulatingMotion ? 'Pausar movimento na rota' : 'Animar rota em movimento'}
                className={`flex-1 inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded border text-[clamp(7.5px,0.72vw,9.5px)] font-medium transition-colors cursor-pointer ${
                  isSimulatingMotion
                    ? 'bg-cyan-500/30 border-cyan-400/75 text-cyan-100'
                    : 'bg-black/60 border-white/15 text-slate-300 hover:border-white/30'
                }`}
              >
                {isSimulatingMotion ? (
                  <Pause className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <Play className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>{isSimulatingMotion ? 'Mover' : 'Pausar'}</span>
              </button>

              <button
                type="button"
                onClick={() => setFollowVehicle((f) => !f)}
                title="Seguir veículo no mapa"
                className={`px-1.5 py-1 rounded border text-[clamp(7.5px,0.72vw,9.5px)] font-medium transition-colors cursor-pointer ${
                  followVehicle
                    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100'
                    : 'bg-black/60 border-white/15 text-slate-300 hover:border-white/30'
                }`}
              >
                <Compass className="w-2.5 h-2.5" />
              </button>
            </div>

            {/* Offline vs Online Route Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                if (mapsUnavailable) setMapsUnavailable(false);
                setPreferOfflineMap((p) => !p);
              }}
              title="Alternar entre Mapa Offline Animado e Google Maps"
              className={`w-full inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded border text-[clamp(7.5px,0.72vw,9.5px)] font-medium transition-colors cursor-pointer ${
                isOfflineRouteMode
                  ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                  : 'bg-black/60 border-white/15 text-cyan-200 hover:border-cyan-400/50'
              }`}
            >
              {isOfflineRouteMode ? (
                <WifiOff className="w-2.5 h-2.5 shrink-0" />
              ) : (
                <Wifi className="w-2.5 h-2.5 shrink-0" />
              )}
              <span className="truncate">
                {isOfflineRouteMode ? 'Modo Offline' : 'Online Maps'}
              </span>
            </button>

            <div className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm border border-white/10 text-[clamp(7.5px,0.7vw,9px)] text-slate-300 text-right tabular-nums max-w-full truncate">
              {coords
                ? `${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`
                : gpsStatus}
            </div>
          </div>

          <div className="w-full flex flex-col gap-1">
            <button
              type="button"
              onClick={() => openExternalMap('gmaps')}
              className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-emerald-600/85 hover:bg-emerald-500 text-[clamp(8.5px,0.82vw,11px)] font-medium text-white whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>Maps</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>

            <button
              type="button"
              onClick={() => openExternalMap('waze')}
              className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-cyan-600/85 hover:bg-cyan-500 text-[clamp(8.5px,0.82vw,11px)] font-medium text-white whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>Waze</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      </div>
    </CockpitFrame>
  );
};
