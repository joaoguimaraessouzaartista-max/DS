import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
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

interface PaintPreset {
  id: 'realista' | 'branco' | 'azul' | 'vermelho' | 'cromado' | 'preto' | 'contorno-vermelho';
  label: string;
  swatch: string;
  rgb: [number, number, number]; // linear RGB [0..1] for Sketchfab PBR
  metalness: number;
  roughness: number;
  exposure: number;
  lightIntensity: number;
  bgColor: [number, number, number];
  isRealisticPhoto?: boolean;
  isWireframeGhost?: boolean;
}

const DS5_PAINT_PRESETS: PaintPreset[] = [
  {
    id: 'realista',
    label: 'Realista',
    swatch: 'linear-gradient(135deg, #f3f5f8 0%, #c6ccd4 52%, #7c5840 100%)',
    rgb: [0.83, 0.85, 0.88],
    metalness: 0.28,
    roughness: 0.14,
    exposure: 1.26,
    lightIntensity: 3.9,
    bgColor: [0.072, 0.075, 0.08], // Neutral TurboSquid dark-grey studio backdrop
    isRealisticPhoto: true,
  },
  {
    id: 'branco',
    label: 'Branco',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #dde2ea 100%)',
    rgb: [0.92, 0.94, 0.96],
    metalness: 0.18,
    roughness: 0.09,
    exposure: 1.24,
    lightIntensity: 3.7,
    bgColor: [0.055, 0.058, 0.064],
  },
  {
    id: 'azul',
    label: 'Azul',
    swatch: 'linear-gradient(135deg, #2563eb 0%, #0b2663 100%)',
    rgb: [0.025, 0.135, 0.44],
    metalness: 0.62,
    roughness: 0.1,
    exposure: 1.26,
    lightIntensity: 3.85,
    bgColor: [0.045, 0.054, 0.072],
  },
  {
    id: 'vermelho',
    label: 'Vermelho',
    swatch: 'linear-gradient(135deg, #e11d2f 0%, #6d0914 100%)',
    rgb: [0.38, 0.014, 0.028],
    metalness: 0.56,
    roughness: 0.1,
    exposure: 1.25,
    lightIntensity: 3.85,
    bgColor: [0.055, 0.045, 0.048],
  },
  {
    id: 'cromado',
    label: 'Cromado',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #94a3b8 48%, #f8fafc 100%)',
    rgb: [0.91, 0.93, 0.96],
    metalness: 1.0,
    roughness: 0.032,
    exposure: 1.28,
    lightIntensity: 4.1,
    bgColor: [0.048, 0.052, 0.058],
  },
  {
    id: 'preto',
    label: 'Preto',
    swatch: 'linear-gradient(135deg, #343944 0%, #090b10 100%)',
    rgb: [0.018, 0.02, 0.026],
    metalness: 0.48,
    roughness: 0.095,
    exposure: 1.28,
    lightIntensity: 4.0,
    bgColor: [0.06, 0.063, 0.068],
  },
  {
    id: 'contorno-vermelho',
    label: 'Contorno',
    swatch: 'radial-gradient(circle, rgba(255,68,51,0.18) 38%, rgba(255,52,32,0.95) 88%)',
    rgb: [0.92, 0.11, 0.06],
    metalness: 0.12,
    roughness: 0.06,
    exposure: 1.18,
    lightIntensity: 2.8,
    bgColor: [0.024, 0.013, 0.015],
    isWireframeGhost: true,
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
  | 'tire'
  | 'rim'
  | 'taillight'
  | 'amber'
  | 'headlight'
  | 'interior'
  | 'dark-trim'
  | 'body';

function classifyMaterial(mat: SketchfabMaterial, linkedNodeNames: string): MaterialRole {
  const ch = mat.channels || {};
  const hasTex = Boolean(
    ch.AlbedoPBR?.texture || ch.DiffuseColor?.texture || ch.DiffusePBR?.texture
  );
  if (hasTex) return 'textured';

  const haystack = `${mat.name || ''} ${linkedNodeNames}`.toLowerCase();

  if (/(panoram|sunroof|roof_glass|techo|toit_vitre)/.test(haystack)) return 'roof-glass';
  if (/(glass|vitre|windshield|windscreen|window|steklo|pane|glaz)/.test(haystack)) return 'glass';
  if (/(tail|rear_?light|brake|stop|fona|reflector)/.test(haystack)) return 'taillight';
  if (/(amber|blink|indicator|turn|orange)/.test(haystack)) return 'amber';
  if (/(head|lamp|light|xenon|led|fog|fara)/.test(haystack)) return 'headlight';
  if (/(tire|tyre|pneu|rubber|rezina|pokrish)/.test(haystack)) return 'tire';
  if (/(rim|wheel|alloy|jante|disk|disc|spoke|caliper)/.test(haystack)) return 'rim';
  if (/(chrome|sabre|molding|trim|exhaust|muffler|badge|logo|chevron|emblem|silver|metal)/.test(haystack))
    return 'chrome';
  if (/(interior|seat|leather|salon|dash|cabin|steer|carpet|console)/.test(haystack))
    return 'interior';
  if (/(grille|diffuser|plastic|black|liner|wiper|pillar|vent)/.test(haystack)) return 'dark-trim';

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

  // Disable flat author Matcap so studio HDRI sky/tree reflections & PBR clearcoat shine cleanly
  if (ch.Matcap) ch.Matcap.enable = false;

  const setPbr = (
    rgb: [number, number, number],
    metalness: number,
    roughness: number,
    clearcoat = 0,
    clearcoatRoughness = 0.04
  ) => {
    ch.AlbedoPBR = { ...(ch.AlbedoPBR || {}), enable: true, factor: 1, color: rgb };
    ch.DiffuseColor = { ...(ch.DiffuseColor || {}), enable: true, factor: 1, color: rgb };
    ch.MetalnessPBR = { ...(ch.MetalnessPBR || {}), enable: true, factor: metalness };
    ch.RoughnessPBR = { ...(ch.RoughnessPBR || {}), enable: true, factor: roughness };
    if (clearcoat > 0) {
      ch.ClearCoat = {
        ...(ch.ClearCoat || {}),
        enable: true,
        factor: clearcoat,
        reflectivity: 1.0,
        tint: [1, 1, 1],
        thickness: 5,
      };
      ch.ClearCoatRoughness = {
        ...(ch.ClearCoatRoughness || {}),
        enable: true,
        factor: clearcoatRoughness,
      };
    }
  };

  // Transparent Crimson-Orange Wireframe / Blueprint Look
  if (paint.isWireframeGhost) {
    const isStructuralOutline = role === 'body' || role === 'chrome' || role === 'rim';
    const isInteriorOrSeat = role === 'interior' || role === 'textured';
    const outlineFactor =
      role === 'body' ? 0.16 : role === 'chrome' || role === 'rim' ? 0.34 : isInteriorOrSeat ? 0.24 : 0.2;
    const emitStrength =
      role === 'chrome' || role === 'rim'
        ? 1.55
        : role === 'body'
        ? 1.15
        : role === 'taillight' || role === 'headlight'
        ? 1.35
        : 0.7;

    setPbr(
      isStructuralOutline ? [0.95, 0.12, 0.06] : [0.72, 0.09, 0.05],
      isStructuralOutline ? 0.2 : 0.08,
      0.06,
      1.0,
      0.03
    );
    ch.Opacity = {
      ...(ch.Opacity || {}),
      enable: true,
      factor: outlineFactor,
      ior: 1.45,
      type: 'alphaBlend',
    };
    ch.EmitColor = {
      ...(ch.EmitColor || {}),
      enable: true,
      type: 'additive',
      color: role === 'taillight' ? [1.0, 0.05, 0.04] : [0.98, 0.18, 0.08],
      factor: emitStrength,
    };
    return next;
  }

  // Textured materials (badges, license plate, dashboard gauges)
  if (role === 'textured') {
    if (ch.MetalnessPBR) {
      ch.MetalnessPBR.enable = true;
      ch.MetalnessPBR.factor = paint.isRealisticPhoto ? 0.22 : 0.18;
    }
    if (ch.RoughnessPBR) {
      ch.RoughnessPBR.enable = true;
      ch.RoughnessPBR.factor = paint.isRealisticPhoto ? 0.22 : 0.26;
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
        paint.isRealisticPhoto ? 0.02 : 0.025
      );
      if (ch.Opacity) ch.Opacity.enable = false;
      if (ch.EmitColor) ch.EmitColor.enable = false;
      break;
    case 'chrome':
      setPbr([0.96, 0.97, 0.99], 1.0, 0.03, 0.9, 0.02);
      if (ch.Opacity) ch.Opacity.enable = false;
      break;
    case 'glass':
      // Ultra-clear glass matching TurboSquid photos showing warm caramel leather interior
      setPbr([0.09, 0.12, 0.15], 0.04, 0.015, 1.0, 0.01);
      ch.Opacity = {
        ...(ch.Opacity || {}),
        enable: true,
        factor: paint.isRealisticPhoto ? 0.18 : 0.22,
        ior: 1.52,
        type: 'alphaBlend',
      };
      break;
    case 'roof-glass':
      setPbr([0.015, 0.02, 0.026], 0.18, 0.015, 1.0, 0.01);
      ch.Opacity = {
        ...(ch.Opacity || {}),
        enable: true,
        factor: 0.76,
        ior: 1.52,
        type: 'alphaBlend',
      };
      break;
    case 'tire':
      setPbr([0.032, 0.035, 0.04], 0.02, 0.86, 0);
      break;
    case 'rim':
      setPbr(
        paint.isRealisticPhoto ? [0.56, 0.59, 0.64] : [0.62, 0.65, 0.7],
        0.96,
        0.1,
        0.8,
        0.035
      );
      break;
    case 'taillight':
      setPbr([0.72, 0.02, 0.03], 0.16, 0.06, 1.0, 0.025);
      ch.EmitColor = {
        ...(ch.EmitColor || {}),
        enable: true,
        type: 'additive',
        color: [0.92, 0.04, 0.05],
        factor: paint.isRealisticPhoto ? 0.55 : 0.72,
      };
      break;
    case 'amber':
      // Warm amber DRL/indicator strip visible in TurboSquid front 3/4 shots
      setPbr([0.88, 0.5, 0.06], 0.2, 0.1, 0.95, 0.035);
      ch.EmitColor = {
        ...(ch.EmitColor || {}),
        enable: true,
        type: 'additive',
        color: [0.96, 0.58, 0.09],
        factor: 0.62,
      };
      break;
    case 'headlight':
      setPbr([0.88, 0.94, 1.0], 0.3, 0.045, 1.0, 0.02);
      ch.EmitColor = {
        ...(ch.EmitColor || {}),
        enable: true,
        type: 'additive',
        color: [0.92, 0.96, 1.0],
        factor: paint.isRealisticPhoto ? 0.68 : 0.8,
      };
      break;
    case 'interior':
      // Cognac/caramel leather seats matching TurboSquid screenshots 1/8..6/8
      setPbr([0.6, 0.3, 0.14], 0.02, 0.44, 0);
      break;
    case 'dark-trim':
      setPbr([0.042, 0.046, 0.052], 0.26, 0.34, 0.32, 0.12);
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

  const [hasActivated, setHasActivated] = useState(isActive);
  const [isReady, setIsReady] = useState(false);
  const [fallbackEmbed, setFallbackEmbed] = useState(false);
  const [selectedPaint, setSelectedPaint] = useState<PaintPreset>(DS5_PAINT_PRESETS[0]);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const selectedPaintRef = useRef(selectedPaint);
  selectedPaintRef.current = selectedPaint;

  useEffect(() => {
    if (isActive && !hasActivated) {
      setHasActivated(true);
    }
  }, [isActive, hasActivated]);

  // Safety fallback if Sketchfab Viewer JS API stalls in a strict WebView / slow network
  useEffect(() => {
    if (!hasActivated || isReady || fallbackEmbed) return;
    const timer = window.setTimeout(() => {
      setFallbackEmbed(true);
      setIsReady(true);
    }, 8500);
    return () => window.clearTimeout(timer);
  }, [hasActivated, isReady, fallbackEmbed]);

  // Pause/resume Sketchfab WebGL rendering cleanly when sliding away/back
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !isReady) return;
    if (isActive) {
      api.start();
    } else {
      api.stop();
    }
  }, [isActive, isReady]);

  // Live paint, HDRI studio lighting, & Realistic mode update across all materials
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
      blur: selectedPaint.isRealisticPhoto ? 0.04 : 0.06,
      shadowEnable: true,
      shadowBias: 0.0025,
    });
    api.setPostProcessing({
      enable: true,
      sharpenEnable: true,
      vignette: { enable: true, amount: selectedPaint.isWireframeGhost ? 0.34 : 0.16 },
      bloom: {
        enable: true,
        factor: selectedPaint.isWireframeGhost ? 0.42 : 0.14,
        radius: selectedPaint.isWireframeGhost ? 0.62 : 0.4,
        threshold: selectedPaint.isWireframeGhost ? 0.68 : 0.88,
      },
      toneMapping: { enable: true, method: 'ACESFilmic' },
    });
  }, [selectedPaint, isReady]);

  useEffect(() => {
    if (!hasActivated) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;

    loadSketchfabScript()
      .then(() => {
        if (cancelled || !window.Sketchfab || !iframeRef.current) return;
        const client = new window.Sketchfab('1.12.1', iframeRef.current);
        client.init(SKETCHFAB_MODEL_UID, {
          autostart: 1,
          autospin: 0.24, // Smooth continuous showroom turntable spin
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

              // 1. Apply TurboSquid-style neutral charcoal studio backdrop & high-realism HDRI lighting
              api.setBackground({ color: activePreset.bgColor });
              api.setEnvironment({
                uid: INDUSTRIAL_STUDIO_ENV_UID,
                enable: true,
                exposure: activePreset.exposure,
                lightIntensity: activePreset.lightIntensity,
                blur: activePreset.isRealisticPhoto ? 0.04 : 0.06,
                shadowEnable: true,
                shadowBias: 0.0025,
              });
              api.setPostProcessing({
                enable: true,
                sharpenEnable: true,
                vignette: { enable: true, amount: 0.16 },
                bloom: { enable: true, factor: 0.14, radius: 0.4, threshold: 0.88 },
                toneMapping: { enable: true, method: 'ACESFilmic' },
              });
              api.setFov?.(35);

              // 2. Frame the Citroën DS5 close enough to fill the screen at an engaging 3/4 angle
              api.getCameraLookAt((err, cam) => {
                if (err || !cam) return;
                const dx = cam.position[0] - cam.target[0];
                const dy = cam.position[1] - cam.target[1];
                const dz = cam.position[2] - cam.target[2];
                const origDist = Math.hypot(dx, dy, dz) || 5;
                const heroDist = origDist * 0.52;
                const yaw = 0.58;
                const pitchHeight = Math.max(Math.abs(dy) * 0.56, heroDist * 0.22);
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

              // 3. Store pristine baseline materials and apply hyper-realistic PBR + clearcoat
              api.getSceneGraph((sgErr, rootNode) => {
                const matToNodes = new Map<string, string[]>();
                if (!sgErr && rootNode) {
                  const walk = (node: SketchfabSceneNode, trail: string) => {
                    const curName = node.name ? `${trail} ${node.name}` : trail;
                    const key =
                      node.materialID ||
                      (node.stateSetID !== undefined ? String(node.stateSetID) : '');
                    if (key) {
                      const arr = matToNodes.get(key) || [];
                      arr.push(curName);
                      matToNodes.set(key, arr);
                    }
                    if (node.children) {
                      for (const child of node.children) {
                        walk(child, curName);
                      }
                    }
                  };
                  walk(rootNode, '');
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
                      const linkedNames = [...(byId || []), ...(byState || [])].join(' ');
                      const role = classifyMaterial(mat, linkedNames);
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
              setFallbackEmbed(true);
              setIsReady(true);
            }
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackEmbed(true);
          setIsReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hasActivated]);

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

  const fallbackUrl = `https://sketchfab.com/models/${SKETCHFAB_MODEL_UID}/embed?autostart=1&autospin=0.24&preload=1&ui_infos=0&ui_controls=0&ui_stop=0&ui_hint=0&ui_help=0&ui_settings=0&ui_vr=0&ui_fullscreen=0&ui_annotations=0&ui_watermark=0&ui_theme=dark&dnt=1`;

  const realisticPreset = DS5_PAINT_PRESETS[0];
  const colorPresets = DS5_PAINT_PRESETS.slice(1);

  return (
    <div className="relative w-full h-full bg-[#3f4145] overflow-hidden select-none">
      {/* Fullscreen Sketchfab 3D Citroën DS5 Viewer with swipe isolation */}
      {hasActivated && (
        <div data-no-swipe="true" className="w-full h-full relative">
          <iframe
            ref={iframeRef}
            title="Citroën DS5 3D Sketchfab"
            src={fallbackEmbed ? fallbackUrl : undefined}
            allow="autoplay; fullscreen; xr-spatial-tracking"
            allowFullScreen
            className="w-full h-full border-0 block"
          />
        </div>
      )}

      {/* Loading overlay until Sketchfab 3D scene & PBR materials are ready */}
      {hasActivated && !isReady && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#3f4145]">
          <Loader2 className="w-8 h-8 text-cyan-300 animate-spin" />
          <span className="font-hud text-xs tracking-[0.2em] text-slate-200 uppercase">
            Renderizando Citroën DS5 3D...
          </span>
        </div>
      )}

      {/* Minimal Top-Left Showroom Spec Badge */}
      <div className="pointer-events-none absolute top-3 left-4 z-10 flex flex-col gap-0.5">
        <span className="font-hud text-[clamp(11px,1.2vw,14px)] font-semibold tracking-[0.22em] text-white/95 uppercase drop-shadow">
          CITROËN DS5 · MODELO 3D
        </span>
        <span className="text-[11px] text-slate-200/85 tracking-wide drop-shadow">
          Modo {selectedPaint.label} · Arraste para girar 360°
        </span>
      </div>

      {/* Collapsible Unified Bottom Zoom, Reset, Realista & Paint Dock */}
      {!fallbackEmbed && (
        <div
          data-no-swipe="true"
          className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[95vw]"
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#1c1e22]/95 border border-b-0 border-white/15 text-[10px] font-hud tracking-wider text-slate-200 hover:text-white cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-cyan-300" />
                <span>Controles 3D</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-cyan-300" />
                <span>Ocultar</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#1c1e22]/95 border border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.7)]">
              <div className="flex items-center gap-1 bg-black/45 border border-white/10 rounded-lg px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => handleZoomStep('out')}
                  disabled={!isReady}
                  title="Diminuir zoom (-)"
                  aria-label="Diminuir zoom"
                  className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/15 active:scale-95 disabled:opacity-40 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <span className="min-w-[42px] text-center font-hud text-[11px] text-cyan-300 tabular-nums">
                  {zoomPercent}%
                </span>

                <button
                  type="button"
                  onClick={() => handleZoomStep('in')}
                  disabled={!isReady}
                  title="Aumentar zoom (+)"
                  aria-label="Aumentar zoom"
                  className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/15 active:scale-95 disabled:opacity-40 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetView}
                disabled={!isReady}
                title="Resetar ângulo e zoom"
                aria-label="Resetar visualização 3D"
                className="h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-40 border border-white/10 text-[11px] text-slate-200 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>360°</span>
              </button>

              <div className="w-px h-6 bg-white/15 hidden sm:block" aria-hidden="true" />

              {/* Explicit "Realista" studio mode matching reference photos */}
              <button
                type="button"
                onClick={() => setSelectedPaint(realisticPreset)}
                title="Acabamento Realista igual às fotos de estúdio"
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  selectedPaint.id === realisticPreset.id
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Realista</span>
              </button>

              {/* Color Swatches: Branco, Azul, Vermelho, Cromado, Preto, Contorno */}
              <div className="flex items-center gap-1.5" role="group" aria-label="Cores do Citroën DS5">
                {colorPresets.map((preset) => {
                  const active = selectedPaint.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPaint(preset)}
                      title={preset.label}
                      aria-label={preset.label}
                      className={`relative w-7 h-7 rounded-md border transition-transform cursor-pointer ${
                        active
                          ? preset.isWireframeGhost
                            ? 'border-red-400 scale-110 shadow-[0_0_12px_rgba(248,113,113,0.75)]'
                            : 'border-cyan-400 scale-110 shadow-[0_0_10px_rgba(56,189,248,0.5)]'
                          : preset.isWireframeGhost
                          ? 'border-red-500/75 hover:scale-105'
                          : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ background: preset.swatch }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
