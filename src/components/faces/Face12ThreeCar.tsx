import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface Face12ThreeCarProps {
  isActive: boolean;
}

const SKETCHFAB_MODEL_UID = '7300ceaac4584406978a79e328cc43c3';
const SKETCHFAB_SCRIPT_URL = 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';
const INDUSTRIAL_STUDIO_ENV_UID = '9190e8da70694ef3b9d1d0c01541917e';

const DS5_FOTO_ANGLES: Array<{
  id: string;
  label: string;
  src: string;
  scale: number;
  offsetY: string;
}> = [
  { id: 'frente', label: 'Frente', src: '/assets/ds5-foto/01-frente.jpg', scale: 0.96, offsetY: '-2%' },
  {
    id: '34-frente',
    label: '3/4 Frente',
    src: '/assets/ds5-foto/02-34-dianteira.jpg',
    scale: 0.92,
    offsetY: '-2%',
  },
  { id: 'lateral', label: 'Lateral', src: '/assets/ds5-foto/03-lateral.jpg', scale: 0.94, offsetY: '-1%' },
  {
    id: '34-traseira',
    label: '3/4 Traseira',
    src: '/assets/ds5-foto/04-34-traseira.jpg',
    scale: 0.92,
    offsetY: '-2%',
  },
  {
    id: 'topo-traseira',
    label: 'Topo Traseira',
    src: '/assets/ds5-foto/05-topo-traseira.jpg',
    scale: 0.9,
    offsetY: '-2%',
  },
  {
    id: 'topo-frente',
    label: 'Topo Frente',
    src: '/assets/ds5-foto/06-topo-dianteira.jpg',
    scale: 0.9,
    offsetY: '-2%',
  },
];

interface PaintPreset {
  id: 'foto-3d' | 'preto' | 'branco' | 'cinza';
  label: string;
  swatch: string;
  rgb: [number, number, number]; // linear RGB [0..1] for Sketchfab PBR
  metalness: number;
  roughness: number;
  clearcoatRoughness: number;
  specularF0: number;
  exposure: number;
  lightIntensity: number;
  bgColor: [number, number, number];
  bgHex: string;
  rimRgb: [number, number, number];
  isPhotoFinish?: boolean;
}

const DS5_PAINT_PRESETS: PaintPreset[] = [
  {
    id: 'foto-3d',
    label: '3D Foto',
    swatch: 'linear-gradient(135deg, #eceff3 0%, #c1c7cf 48%, #21242a 72%, #a6693d 100%)',
    rgb: [0.72, 0.74, 0.77], // Pearlescent silver-white matching TurboSquid reference photo
    metalness: 0.44,
    roughness: 0.14,
    clearcoatRoughness: 0.015,
    specularF0: 0.88,
    exposure: 1.32,
    lightIntensity: 4.1,
    bgColor: [0.062, 0.062, 0.064],
    bgHex: '#454546',
    rimRgb: [0.36, 0.38, 0.42],
    isPhotoFinish: true,
  },
  {
    id: 'preto',
    label: 'Preto',
    swatch: 'linear-gradient(135deg, #3c424d 0%, #090b0f 100%)',
    rgb: [0.012, 0.013, 0.017], // Obsidian metallic black with high-gloss clearcoat
    metalness: 0.56,
    roughness: 0.08,
    clearcoatRoughness: 0.012,
    specularF0: 0.94,
    exposure: 1.36,
    lightIntensity: 4.25,
    bgColor: [0.105, 0.11, 0.12], // Lighter neutral backdrop so black curves gleam
    bgHex: '#5a5d62',
    rimRgb: [0.58, 0.61, 0.66],
  },
  {
    id: 'branco',
    label: 'Branco',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #e1e6ed 100%)',
    rgb: [0.95, 0.96, 0.98], // Pure crisp pearl white
    metalness: 0.14,
    roughness: 0.08,
    clearcoatRoughness: 0.015,
    specularF0: 0.75,
    exposure: 1.24,
    lightIntensity: 3.7,
    bgColor: [0.036, 0.038, 0.044], // Deeper studio backdrop so white pops vividly
    bgHex: '#35373c',
    rimRgb: [0.34, 0.36, 0.4],
  },
  {
    id: 'cinza',
    label: 'Cinza',
    swatch: 'linear-gradient(135deg, #9aa3af 0%, #3f4652 100%)',
    rgb: [0.18, 0.195, 0.215], // Titanium metallic graphite grey
    metalness: 0.65,
    roughness: 0.12,
    clearcoatRoughness: 0.016,
    specularF0: 0.88,
    exposure: 1.32,
    lightIntensity: 4.1,
    bgColor: [0.068, 0.072, 0.078],
    bgHex: '#4a4d52',
    rimRgb: [0.68, 0.71, 0.76],
  },
];

interface SketchfabCameraLookAt {
  position: [number, number, number];
  target: [number, number, number];
}

interface SketchfabMaterialChannel {
  enable?: boolean;
  factor?: number;
  color?: [number, number, number];
  tint?: [number, number, number];
  reflectivity?: number;
  thickness?: number;
  ior?: number;
  type?: string;
  texture?: unknown;
}

interface SketchfabMaterial {
  id?: string;
  stateSetID?: number;
  name?: string;
  shadeless?: boolean;
  channels: Record<string, SketchfabMaterialChannel>;
}

interface SketchfabSceneNode {
  name?: string;
  type?: string;
  instanceID?: number;
  materialID?: string;
  stateSetID?: number;
  children?: SketchfabSceneNode[];
}

interface SketchfabApi {
  start: (cb?: () => void) => void;
  stop: (cb?: () => void) => void;
  addEventListener: (event: string, cb: () => void) => void;
  getCameraLookAt: (cb: (err: unknown, camera: SketchfabCameraLookAt) => void) => void;
  setCameraLookAt: (
    position: [number, number, number],
    target: [number, number, number],
    duration?: number,
    cb?: () => void
  ) => void;
  recenterCamera: (cb?: () => void) => void;
  getMaterialList: (cb: (err: unknown, materials: SketchfabMaterial[]) => void) => void;
  setMaterial: (material: SketchfabMaterial, cb?: () => void) => void;
  getSceneGraph: (cb: (err: unknown, root: SketchfabSceneNode) => void) => void;
  setBackground: (options: Record<string, unknown>, cb?: () => void) => void;
  setEnvironment: (options: Record<string, unknown>, cb?: () => void) => void;
  setPostProcessing: (options: Record<string, unknown>, cb?: () => void) => void;
  setFov?: (fov: number, cb?: () => void) => void;
}

declare global {
  interface Window {
    Sketchfab?: new (
      version: string,
      iframe: HTMLIFrameElement
    ) => {
      init: (
        uid: string,
        options: Record<string, unknown> & {
          success: (api: SketchfabApi) => void;
          error?: () => void;
        }
      ) => void;
    };
  }
}

function loadSketchfabScript(): Promise<void> {
  if (window.Sketchfab) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SKETCHFAB_SCRIPT_URL}"]`
    );
    if (existing) {
      if (window.Sketchfab) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Sketchfab API failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = SKETCHFAB_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Sketchfab API failed'));
    document.head.appendChild(script);
  });
}

type MaterialRole =
  | 'textured'
  | 'glass'
  | 'roof-glass'
  | 'chrome'
  | 'gold-badge'
  | 'license-plate'
  | 'tire'
  | 'rim'
  | 'taillight'
  | 'amber'
  | 'headlight'
  | 'interior'
  | 'dark-trim'
  | 'body';

function matchRoleByName(raw: string): MaterialRole | null {
  const s = raw.toLowerCase();
  if (!s.trim()) return null;

  // Explicit automotive components first (avoid ancestor contamination or "metal"/"silver" grabbing paint!)
  if (/(gold|ds_?logo|ds_?badge|citroen_?badge|ornament|zoloto|emblem_?gold)/.test(s))
    return 'gold-badge';
  if (/(plate|placa|nomer|number_?plate|licen)/.test(s)) return 'license-plate';
  if (/(panoram|sunroof|roof_?glass|techo|toit_?vitre|sky_?roof)/.test(s)) return 'roof-glass';
  if (/(glass|vitre|windshield|windscreen|window|steklo|pane|glaz|cristal)/.test(s))
    return 'glass';
  if (/(tail|rear_?light|brake|stop|fona|reflector|lanterna|rear_?lamp|red_?light)/.test(s))
    return 'taillight';
  if (/(amber|blink|indicator|turn|orange|seta|drl_?yellow|eyebrow)/.test(s)) return 'amber';
  if (/(head|lamp|xenon|led|fog|fara|farol|proj)/.test(s)) return 'headlight';
  if (/(tire|tyre|pneu|rubber|rezina|pokrish|tread)/.test(s)) return 'tire';
  if (/(rim|wheel|alloy|jante|disk|disc|spoke|caliper|roda|hub)/.test(s)) return 'rim';
  if (
    /(interior|seat|leather|salon|dash|cabin|steer|carpet|console|banco|couro|headrest|armrest|door_?panel|in_)/.test(
      s
    )
  )
    return 'interior';
  if (
    /(grille|diffuser|plastic|liner|wiper|pillar|vent|honeycomb|mesh|intake|undercar|bottom|floor|shadow|arch)/.test(
      s
    )
  )
    return 'dark-trim';

  // Explicit body paint check BEFORE generic chrome/silver/metal!
  if (
    /(car_?paint|paint|body|carros|kuzov|shell|hood|bonnet|door|fender|bumper|skirt|trunk|hatch|panel|exterior|lak|lacq|primary)/.test(
      s
    )
  ) {
    return 'body';
  }

  // Genuine chrome / trim accents
  if (
    /(chrome|sabre|molding|exhaust|muffler|chevron|hrom|mirror_?arm|strip|grille_?frame|window_?frame)/.test(
      s
    )
  ) {
    return 'chrome';
  }

  if (/(silver|metal)/.test(s) && !/(paint|body|car|ext)/.test(s)) {
    return 'chrome';
  }

  if (/(black)/.test(s)) return 'dark-trim';

  return null;
}

function classifyMaterial(mat: SketchfabMaterial, directNodeNames: string): MaterialRole {
  // 1. Trust the material's own name first
  const byMatName = matchRoleByName(mat.name || '');
  if (byMatName) return byMatName;

  // 2. Fall back to the immediate node's own name (never full ancestor path)
  const byNodeName = matchRoleByName(directNodeNames);
  if (byNodeName) return byNodeName;

  // 3. Preserve genuinely untagged textured decals (gauges, logos)
  const ch = mat.channels || {};
  const hasTex = Boolean(
    ch.AlbedoPBR?.texture ||
      ch.DiffuseColor?.texture ||
      ch.DiffusePBR?.texture
  );
  if (hasTex) return 'textured';

  return 'body';
}

function buildRestyledMaterial(
  originalMat: SketchfabMaterial,
  role: MaterialRole,
  paint: PaintPreset
): SketchfabMaterial {
  const next: SketchfabMaterial = JSON.parse(JSON.stringify(originalMat));
  const ch = next.channels;
  next.shadeless = false;

  // Always remove flat author Matcap / Cavity overrides so PBR clearcoat reflects the studio HDRI
  if (ch.Matcap) ch.Matcap.enable = false;
  if (ch.CavityPBR) ch.CavityPBR.enable = false;

  const setPbr = (
    rgb: [number, number, number],
    metalness: number,
    roughness: number,
    clearcoat = 0,
    clearcoatRoughness = 0.04,
    specularF0 = 0.5
  ) => {
    // Clean objects WITHOUT `texture: undefined` (which Sketchfab 1.12.1 can reject!)
    ch.AlbedoPBR = { enable: true, factor: 1, color: rgb };
    ch.DiffuseColor = { enable: true, factor: 1, color: rgb };
    ch.DiffusePBR = { enable: true, factor: 1, color: rgb };
    ch.MetalnessPBR = { enable: true, factor: metalness };
    ch.RoughnessPBR = { enable: true, factor: roughness };
    ch.SpecularF0 = { enable: true, factor: specularF0 };

    if (ch.GlossinessPBR) {
      ch.GlossinessPBR = { enable: true, factor: Math.max(0.05, 1 - roughness) };
    }
    if (ch.SpecularPBR) {
      ch.SpecularPBR = { enable: false, factor: specularF0 };
    }
    if (ch.SpecularColor) {
      ch.SpecularColor = { enable: false, factor: 1, color: rgb };
    }

    if (clearcoat > 0) {
      ch.ClearCoat = {
        enable: true,
        factor: clearcoat,
        reflectivity: 1.0,
        tint: [1, 1, 1],
        thickness: 8,
      };
      ch.ClearCoatRoughness = {
        enable: true,
        factor: clearcoatRoughness,
      };
    } else if (ch.ClearCoat) {
      ch.ClearCoat = { enable: false, factor: 0 };
    }
  };

  if (role === 'textured') {
    if (ch.MetalnessPBR) {
      ch.MetalnessPBR = { ...ch.MetalnessPBR, enable: true, factor: 0.2 };
    }
    if (ch.RoughnessPBR) {
      ch.RoughnessPBR = { ...ch.RoughnessPBR, enable: true, factor: 0.24 };
    }
    if (ch.Opacity) ch.Opacity.enable = false;
    if (ch.EmitColor) ch.EmitColor.enable = false;
    return next;
  }

  switch (role) {
    case 'body':
      setPbr(
        paint.rgb,
        paint.metalness,
        paint.roughness,
        1.0,
        paint.clearcoatRoughness,
        paint.specularF0
      );
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'chrome':
      setPbr([0.95, 0.96, 0.98], 1.0, 0.024, 1.0, 0.01, 1.0);
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'gold-badge':
      setPbr([0.86, 0.66, 0.24], 0.98, 0.11, 1.0, 0.02, 0.96);
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'license-plate':
      setPbr([0.46, 0.41, 0.32], 0.35, 0.38, 0.28, 0.22, 0.42);
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'glass':
      setPbr([0.06, 0.09, 0.12], 0.08, 0.012, 1.0, 0.008, 0.92);
      ch.Opacity = {
        enable: true,
        factor: paint.isPhotoFinish ? 0.16 : 0.2,
        ior: 1.52,
        type: 'alphaBlend',
      };
      break;
    case 'roof-glass':
      setPbr([0.008, 0.01, 0.014], 0.28, 0.01, 1.0, 0.006, 0.96);
      ch.Opacity = {
        enable: true,
        factor: 0.86,
        ior: 1.54,
        type: 'alphaBlend',
      };
      break;
    case 'tire':
      setPbr([0.024, 0.026, 0.03], 0.02, 0.88, 0, 0.4, 0.18);
      if (ch.Opacity) ch.Opacity.enable = false;
      break;
    case 'rim':
      setPbr(paint.rimRgb, 0.96, 0.115, 0.88, 0.028, 0.96);
      if (ch.Opacity) ch.Opacity.enable = false;
      break;
    case 'taillight':
      setPbr([0.68, 0.018, 0.012], 0.14, 0.045, 1.0, 0.015, 0.9);
      ch.EmitColor = {
        enable: true,
        type: 'additive',
        color: [0.95, 0.05, 0.03],
        factor: paint.isPhotoFinish ? 0.42 : 0.56,
      };
      if (ch.Opacity) ch.Opacity.enable = false;
      break;
    case 'amber':
      setPbr([0.85, 0.46, 0.07], 0.24, 0.08, 1.0, 0.02, 0.85);
      ch.EmitColor = {
        enable: true,
        type: 'additive',
        color: [0.98, 0.58, 0.1],
        factor: 0.48,
      };
      break;
    case 'headlight':
      setPbr([0.9, 0.94, 0.99], 0.65, 0.04, 1.0, 0.015, 0.96);
      ch.EmitColor = {
        enable: true,
        type: 'additive',
        color: [0.94, 0.97, 1.0],
        factor: 0.48,
      };
      break;
    case 'interior':
      // Cognac/caramel matte leather seats matching TurboSquid photo
      setPbr([0.44, 0.165, 0.06], 0.0, 0.56, 0, 0.4, 0.32);
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'dark-trim':
      setPbr([0.05, 0.054, 0.06], 0.34, 0.36, 0.28, 0.16, 0.45);
      if (ch.Opacity) ch.Opacity.enable = false;
      break;
  }

  return next;
}

export const Face12ThreeCar: React.FC<Face12ThreeCarProps> = ({ isActive }) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const apiRef = useRef<SketchfabApi | null>(null);
  const initialCameraRef = useRef<SketchfabCameraLookAt | null>(null);
  const defaultDistRef = useRef<number>(4.0);
  const materialRolesRef = useRef<Array<{ origMat: SketchfabMaterial; role: MaterialRole }>>([]);

  const [sketchfabActivated, setSketchfabActivated] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedPaint, setSelectedPaint] = useState<PaintPreset>(DS5_PAINT_PRESETS[0]);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Interactive 360° studio photo turntable state (for "3D Foto" & offline color fallback)
  const [fotoAngleIdx, setFotoAngleIdx] = useState(1); // Start on crisp 3/4 front studio angle
  const [fotoAutoSpin, setFotoAutoSpin] = useState(false);
  const [fotoZoom, setFotoZoom] = useState(100);
  const dragStartXRef = useRef<number | null>(null);
  const dragAccumRef = useRef<number>(0);

  const selectedPaintRef = useRef(selectedPaint);
  selectedPaintRef.current = selectedPaint;
  const isFotoMode = selectedPaint.id === 'foto-3d';

  // Only boot Sketchfab when user picks Preto / Branco / Cinza
  useEffect(() => {
    if (isActive && !isFotoMode && !sketchfabActivated) {
      setSketchfabActivated(true);
    }
  }, [isActive, isFotoMode, sketchfabActivated]);

  // Preload all 6 clean studio photos once mounted so dragging/rotating is instant
  useEffect(() => {
    for (const item of DS5_FOTO_ANGLES) {
      const img = new Image();
      img.src = item.src;
    }
  }, []);

  // Optional gentle studio turntable auto-spin
  useEffect(() => {
    if (!isActive || !fotoAutoSpin) return;
    if (!isFotoMode && !loadFailed) return;
    const id = window.setInterval(() => {
      setFotoAngleIdx((prev) => (prev + 1) % DS5_FOTO_ANGLES.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [isActive, fotoAutoSpin, isFotoMode, loadFailed]);

  // Only show offline photo fallback if the Sketchfab script or viewer truly fails or is offline
  useEffect(() => {
    if (!sketchfabActivated || isReady || loadFailed) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoadFailed(true);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!apiRef.current) {
        setLoadFailed(true);
      }
    }, 35000);
    return () => window.clearTimeout(timer);
  }, [sketchfabActivated, isReady, loadFailed]);

  // Pause/resume Sketchfab WebGL rendering cleanly when sliding away/back or switching to 3D Foto
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !isReady) return;
    if (isActive && !isFotoMode) {
      api.start();
    } else {
      api.stop();
    }
  }, [isActive, isReady, isFotoMode]);

  // Live paint, backdrop & studio lighting updates when user taps 3D Foto / Preto / Branco / Cinza
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !isReady || materialRolesRef.current.length === 0) return;

    for (const entry of materialRolesRef.current) {
      const updated = buildRestyledMaterial(entry.origMat, entry.role, selectedPaint);
      api.setMaterial(updated);
    }

    api.setBackground({ color: selectedPaint.bgColor });
    api.setEnvironment({
      uid: INDUSTRIAL_STUDIO_ENV_UID,
      enable: true,
      exposure: selectedPaint.exposure,
      lightIntensity: selectedPaint.lightIntensity,
      blur: selectedPaint.isPhotoFinish ? 0.025 : 0.045,
      shadowEnable: true,
      shadowBias: 0.002,
    });
    api.setPostProcessing({
      enable: true,
      sharpenEnable: true,
      vignette: { enable: true, amount: 0.12 },
      bloom: {
        enable: true,
        factor: 0.09,
        radius: 0.35,
        threshold: 0.92,
      },
      toneMapping: { enable: true, method: 'ACESFilmic' },
    });
  }, [selectedPaint, isReady]);

  useEffect(() => {
    if (!sketchfabActivated || loadFailed) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;

    loadSketchfabScript()
      .then(() => {
        if (cancelled || !window.Sketchfab || !iframeRef.current) return;
        const client = new window.Sketchfab('1.12.1', iframeRef.current);
        client.init(SKETCHFAB_MODEL_UID, {
          autostart: 1,
          autospin: 0.22,
          camera: 0,
          preload: 1,
          ui_infos: 0,
          ui_controls: 0,
          ui_stop: 0,
          ui_hint: 0,
          ui_help: 0,
          ui_settings: 0,
          ui_vr: 0,
          ui_fullscreen: 0,
          ui_annotations: 0,
          ui_watermark: 0,
          ui_theme: 'dark',
          dnt: 1,
          success: (api) => {
            if (cancelled) return;
            apiRef.current = api;
            api.start();
            api.addEventListener('viewerready', () => {
              if (cancelled) return;

              const activePreset = selectedPaintRef.current;

              api.setBackground({ color: activePreset.bgColor });
              api.setEnvironment({
                uid: INDUSTRIAL_STUDIO_ENV_UID,
                enable: true,
                exposure: activePreset.exposure,
                lightIntensity: activePreset.lightIntensity,
                blur: activePreset.isPhotoFinish ? 0.025 : 0.045,
                shadowEnable: true,
                shadowBias: 0.002,
              });
              api.setPostProcessing({
                enable: true,
                sharpenEnable: true,
                vignette: { enable: true, amount: 0.12 },
                bloom: { enable: true, factor: 0.09, radius: 0.35, threshold: 0.92 },
                toneMapping: { enable: true, method: 'ACESFilmic' },
              });
              api.setFov?.(34);

              api.getCameraLookAt((err, cam) => {
                if (err || !cam) return;
                const dx = cam.position[0] - cam.target[0];
                const dy = cam.position[1] - cam.target[1];
                const dz = cam.position[2] - cam.target[2];
                const origDist = Math.hypot(dx, dy, dz) || 5;
                const heroDist = origDist * 0.54;
                const yaw = 0.52;
                const pitchHeight = Math.max(Math.abs(dy) * 0.52, heroDist * 0.22);
                const horizDist = Math.sqrt(
                  Math.max(0.1, heroDist * heroDist - pitchHeight * pitchHeight)
                );
                const nextPos: [number, number, number] = [
                  cam.target[0] + Math.sin(yaw) * horizDist,
                  cam.target[1] + pitchHeight,
                  cam.target[2] + Math.cos(yaw) * horizDist,
                ];
                initialCameraRef.current = { position: nextPos, target: cam.target };
                defaultDistRef.current = heroDist;
                api.setCameraLookAt(nextPos, cam.target, 0.0);
              });

              api.getSceneGraph((sgErr, rootNode) => {
                // Record ONLY the immediate node name (not ancestor trails) to prevent misclassifying body paint
                const matToNodes = new Map<string, string[]>();
                if (!sgErr && rootNode) {
                  const walk = (node: SketchfabSceneNode) => {
                    const key =
                      node.materialID ||
                      (node.stateSetID !== undefined ? String(node.stateSetID) : '');
                    if (key && node.name) {
                      const arr = matToNodes.get(key) || [];
                      arr.push(node.name);
                      matToNodes.set(key, arr);
                    }
                    if (node.children) {
                      for (const child of node.children) {
                        walk(child);
                      }
                    }
                  };
                  walk(rootNode);
                }

                api.getMaterialList((matErr, materials) => {
                  if (!matErr && Array.isArray(materials)) {
                    const mapped: Array<{ origMat: SketchfabMaterial; role: MaterialRole }> = [];
                    for (const mat of materials) {
                      const byId = mat.id ? matToNodes.get(mat.id) : undefined;
                      const byState =
                        mat.stateSetID !== undefined
                          ? matToNodes.get(String(mat.stateSetID))
                          : undefined;
                      const directNames = [...(byId || []), ...(byState || [])].join(' ');
                      const role = classifyMaterial(mat, directNames);
                      const origSnapshot: SketchfabMaterial = JSON.parse(JSON.stringify(mat));
                      mapped.push({ origMat: origSnapshot, role });
                      const updated = buildRestyledMaterial(
                        origSnapshot,
                        role,
                        selectedPaintRef.current
                      );
                      api.setMaterial(updated);
                    }
                    materialRolesRef.current = mapped;
                  }
                  if (!cancelled) {
                    setIsReady(true);
                  }
                });
              });
            });
          },
          error: () => {
            if (!cancelled) {
              setLoadFailed(true);
            }
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sketchfabActivated, loadFailed]);

  const handleZoomStep = (direction: 'in' | 'out') => {
    const api = apiRef.current;
    if (!api) return;

    api.getCameraLookAt((err, cam) => {
      if (err || !cam) return;
      const dx = cam.position[0] - cam.target[0];
      const dy = cam.position[1] - cam.target[1];
      const dz = cam.position[2] - cam.target[2];
      const curDist = Math.hypot(dx, dy, dz);
      if (curDist < 0.01) return;

      const base = defaultDistRef.current || curDist;
      const minDist = base * 0.42;
      const maxDist = base * 2.5;
      const factor = direction === 'in' ? 0.78 : 1.28;
      const nextDist = Math.max(minDist, Math.min(maxDist, curDist * factor));
      const scale = nextDist / curDist;

      const nextPos: [number, number, number] = [
        cam.target[0] + dx * scale,
        cam.target[1] + dy * scale,
        cam.target[2] + dz * scale,
      ];

      api.setCameraLookAt(nextPos, cam.target, 0.35);
      setZoomPercent(Math.round((base / nextDist) * 100));
    });
  };

  const handleResetView = () => {
    const api = apiRef.current;
    if (!api) return;
    if (initialCameraRef.current) {
      api.setCameraLookAt(
        initialCameraRef.current.position,
        initialCameraRef.current.target,
        0.55
      );
    } else {
      api.recenterCamera();
    }
    setZoomPercent(100);
  };

  const handleFotoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartXRef.current = e.clientX;
    dragAccumRef.current = 0;
    setFotoAutoSpin(false);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const delta = e.clientX - dragStartXRef.current;
    dragAccumRef.current += delta;
    dragStartXRef.current = e.clientX;
    const stepPx = 58;
    if (Math.abs(dragAccumRef.current) >= stepPx) {
      const dir = dragAccumRef.current > 0 ? -1 : 1;
      dragAccumRef.current = 0;
      setFotoAngleIdx(
        (prev) => (prev + dir + DS5_FOTO_ANGLES.length) % DS5_FOTO_ANGLES.length
      );
    }
  };

  const handleFotoPointerUp = () => {
    dragStartXRef.current = null;
    dragAccumRef.current = 0;
  };

  const offlineFilter =
    selectedPaint.id === 'preto'
      ? 'brightness(0.46) contrast(1.42) saturate(0.7)'
      : selectedPaint.id === 'branco'
      ? 'brightness(1.16) contrast(1.06) saturate(0.85)'
      : selectedPaint.id === 'cinza'
      ? 'brightness(0.74) contrast(1.22) saturate(0.42)'
      : 'brightness(1.02) contrast(1.04)';

  const showingFotoStage = isFotoMode || loadFailed;
  const activeFoto = DS5_FOTO_ANGLES[fotoAngleIdx] ?? DS5_FOTO_ANGLES[0];

  const handleUnifiedZoom = (direction: 'in' | 'out') => {
    if (showingFotoStage) {
      setFotoZoom((z) =>
        direction === 'in' ? Math.min(200, z + 25) : Math.max(100, z - 25)
      );
    } else {
      handleZoomStep(direction);
    }
  };

  const handleUnifiedReset = () => {
    if (showingFotoStage) {
      setFotoZoom(100);
      setFotoAngleIdx(1);
      setFotoAutoSpin((s) => !s);
    } else {
      handleResetView();
    }
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none transition-colors duration-300"
      style={{ backgroundColor: isFotoMode ? '#434343' : selectedPaint.bgHex }}
    >
      {/* Interactive 360° Sketchfab Citroën DS5 Viewer (kept mounted once activated for Preto/Branco/Cinza) */}
      {sketchfabActivated && !loadFailed && (
        <div
          data-no-swipe="true"
          className={`w-full h-full relative ${isFotoMode ? 'hidden' : 'block'}`}
        >
          <iframe
            ref={iframeRef}
            title="Citroën DS5 3D Interativo"
            allow="autoplay; fullscreen; xr-spatial-tracking"
            allowFullScreen
            className="w-full h-full border-0 block"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 74% 60% at 50% 56%, rgba(69,69,70,0) 48%, rgba(20,21,24,0.3) 100%)',
            }}
          />
        </div>
      )}

      {/* EXACT STUDIO 3D FOTO TURNTABLE (Instant, 100% Offline, Cleanly Cropped Reference Photos) */}
      {showingFotoStage && (
        <div
          data-no-swipe="true"
          onPointerDown={handleFotoPointerDown}
          onPointerMove={handleFotoPointerMove}
          onPointerUp={handleFotoPointerUp}
          onPointerCancel={handleFotoPointerUp}
          className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 50% 52%, #464646 0%, #3d3d3e 68%, #313133 100%)',
          }}
        >
          {/* Seamless studio image stage with balanced 3/4 framing above the dock */}
          <div
            className="relative w-full h-full max-w-[980px] flex items-center justify-center pb-[15%] pt-[3%] px-10 transition-transform duration-300 ease-out"
            style={{
              transform: `scale(${fotoZoom / 100})`,
            }}
          >
            <img
              key={activeFoto.id}
              src={activeFoto.src}
              alt={`Citroën DS5 ${activeFoto.label}`}
              draggable={false}
              className="max-h-full max-w-full object-contain rounded-xl pointer-events-none select-none transition-all duration-300 shadow-[0_20px_60px_rgba(0,0,0,0.38)]"
              style={{
                filter: isFotoMode ? 'none' : offlineFilter,
                transform: `translateY(${activeFoto.offsetY}) scale(${activeFoto.scale})`,
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 7%, black 93%, transparent 100%)',
                maskImage:
                  'linear-gradient(to bottom, transparent 0%, black 7%, black 93%, transparent 100%)',
              }}
            />
          </div>

          {/* Subtle studio left/right rotation buttons */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setFotoAutoSpin(false);
              setFotoAngleIdx(
                (prev) => (prev - 1 + DS5_FOTO_ANGLES.length) % DS5_FOTO_ANGLES.length
              );
            }}
            aria-label="Ângulo anterior"
            className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/35 hover:bg-black/60 border border-white/15 flex items-center justify-center text-white/90 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setFotoAutoSpin(false);
              setFotoAngleIdx((prev) => (prev + 1) % DS5_FOTO_ANGLES.length);
            }}
            aria-label="Próximo ângulo"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/35 hover:bg-black/60 border border-white/15 flex items-center justify-center text-white/90 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Loading overlay while Sketchfab 339K-face model loads & applies studio finish */}
      {!isFotoMode && sketchfabActivated && !isReady && !loadFailed && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3"
          style={{ backgroundColor: selectedPaint.bgHex }}
        >
          <Loader2 className="w-8 h-8 text-cyan-300 animate-spin" />
          <span className="font-hud text-xs tracking-[0.2em] text-slate-100 uppercase">
            Carregando Citroën DS5 3D...
          </span>
        </div>
      )}

      {/* Minimal Top-Left Badge */}
      <div className="pointer-events-none absolute top-3 left-4 z-10 flex flex-col gap-0.5">
        <span className="font-hud text-[clamp(11px,1.2vw,14px)] font-semibold tracking-[0.22em] text-white/95 uppercase drop-shadow">
          CITROËN DS5 · {isFotoMode ? '3D FOTO' : '3D 360°'}
        </span>
        <span className="text-[11px] text-slate-200/85 tracking-wide drop-shadow">
          {showingFotoStage
            ? `Ângulo: ${activeFoto.label} · Arraste para girar`
            : `Cor: ${selectedPaint.label} · Arraste para girar`}
        </span>
      </div>

      {/* Collapsible Unified Bottom Control Dock with Clear Labeled Color Options */}
      <div
        data-no-swipe="true"
        className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]"
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#181a1e]/95 border border-b-0 border-white/15 text-[10px] font-hud tracking-wider text-slate-200 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-cyan-300" />
              <span>Cores e Zoom</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-cyan-300" />
              <span>Ocultar</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-col items-center gap-1.5">
            {/* Compact studio angle selector row when in 3D Foto mode */}
            {showingFotoStage && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#181a1e]/90 border border-white/10 max-w-[94vw] overflow-x-auto">
                {DS5_FOTO_ANGLES.map((angle, idx) => {
                  const active = idx === fotoAngleIdx;
                  return (
                    <button
                      key={angle.id}
                      type="button"
                      onClick={() => {
                        setFotoAutoSpin(false);
                        setFotoAngleIdx(idx);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/25 border border-amber-400/70 text-amber-100'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                      }`}
                    >
                      {angle.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#181a1e]/95 border border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.7)]">
              {/* Explicit labeled color buttons: 3D Foto, Preto, Branco, Cinza */}
              <div className="flex items-center gap-1.5" role="group" aria-label="Cores do Citroën DS5">
                {DS5_PAINT_PRESETS.map((preset) => {
                  const active = selectedPaint.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPaint(preset)}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? preset.isPhotoFinish
                            ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                            : 'border-cyan-400 bg-cyan-500/20 text-white shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      {preset.isPhotoFinish ? (
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/35 shrink-0"
                          style={{ background: preset.swatch }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-6 bg-white/15 hidden sm:block" aria-hidden="true" />

              <div className="flex items-center gap-1 bg-black/45 border border-white/10 rounded-lg px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => handleUnifiedZoom('out')}
                  disabled={!showingFotoStage && !isReady}
                  title="Diminuir zoom (-)"
                  aria-label="Diminuir zoom"
                  className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/15 active:scale-95 disabled:opacity-40 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <span className="min-w-[40px] text-center font-hud text-[11px] text-cyan-300 tabular-nums">
                  {showingFotoStage ? fotoZoom : zoomPercent}%
                </span>

                <button
                  type="button"
                  onClick={() => handleUnifiedZoom('in')}
                  disabled={!showingFotoStage && !isReady}
                  title="Aumentar zoom (+)"
                  aria-label="Aumentar zoom"
                  className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/15 active:scale-95 disabled:opacity-40 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleUnifiedReset}
                disabled={!showingFotoStage && !isReady}
                title={showingFotoStage ? 'Girar automaticamente / resetar' : 'Resetar ângulo e zoom'}
                aria-label="Girar ou resetar visualização"
                className={`h-8 px-2.5 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 ${
                  showingFotoStage && fotoAutoSpin
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200 hover:text-white'
                }`}
              >
                {showingFotoStage ? (
                  fotoAutoSpin ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>{showingFotoStage ? (fotoAutoSpin ? 'Parar' : 'Girar') : '360°'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
