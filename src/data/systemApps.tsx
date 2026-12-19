import React from 'react';
import {
  Bluetooth,
  Box,
  Calculator,
  Calendar,
  Camera,
  Car,
  Chrome,
  Clock,
  Compass,
  Disc3,
  Film,
  Gauge,
  GaugeCircle,
  Images,
  MapPin,
  Maximize,
  MessageSquare,
  Music,
  Phone,
  PlaySquare,
  Power,
  Radio,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Store,
  ThermometerSnowflake,
  Tv,
  Users,
  Wifi,
} from 'lucide-react';
import { ASSETS, ActiveModal, FaceId } from '../types/cockpit';

export type AppCategory = 'vehicle' | 'media' | 'system';

export type AppAction =
  | { type: 'modal'; modal: Exclude<ActiveModal, null> }
  | { type: 'face'; face: FaceId }
  | { type: 'link'; url: string }
  | { type: 'fullscreen' }
  | { type: 'exit' };

export interface SystemAppDefinition {
  id: string;
  label: string;
  category: AppCategory;
  description: string;
  isExit?: boolean;
  imageSrc?: string;
  renderIcon: () => React.ReactNode;
  action: AppAction;
}

export const SYSTEM_APPS_CATALOG: SystemAppDefinition[] = [
  // Vehicle & Cockpit Apps
  {
    id: 'ds-car',
    label: 'DS Car',
    category: 'vehicle',
    description: 'Diagnóstico e status do DS5',
    imageSrc: ASSETS.dsCarIcon,
    renderIcon: () => <Car className="w-[46%] h-[46%] text-red-400" />,
    action: { type: 'modal', modal: 'ds-car' },
  },
  {
    id: 'obd',
    label: 'OBD-II',
    category: 'vehicle',
    description: 'Telemetria turbo e bateria',
    renderIcon: () => <GaugeCircle className="w-[46%] h-[46%] text-amber-400" />,
    action: { type: 'modal', modal: 'obd' },
  },
  {
    id: 'climate',
    label: 'Clima A/C',
    category: 'vehicle',
    description: 'Climatização Dual-Zone',
    renderIcon: () => <ThermometerSnowflake className="w-[46%] h-[46%] text-cyan-300" />,
    action: { type: 'modal', modal: 'climate' },
  },
  {
    id: 'rear-camera',
    label: 'Câmera Ré',
    category: 'vehicle',
    description: 'Linhas de estacionamento',
    renderIcon: () => <Camera className="w-[46%] h-[46%] text-rose-400" />,
    action: { type: 'modal', modal: 'rear-camera' },
  },
  {
    id: 'speedometer',
    label: 'Velocímetro',
    category: 'vehicle',
    description: 'Capa 3 · Painel RPM & Turbo',
    renderIcon: () => <Gauge className="w-[46%] h-[46%] text-red-400" />,
    action: { type: 'face', face: 2 },
  },
  {
    id: 'clock-car',
    label: 'Hora & DS5',
    category: 'vehicle',
    description: 'Capa 2 · Relógio e Clima',
    renderIcon: () => <Clock className="w-[46%] h-[46%] text-rose-300" />,
    action: { type: 'face', face: 1 },
  },
  {
    id: 'ds5-3d',
    label: 'DS5 3D',
    category: 'vehicle',
    description: 'Capa 12 · Modelo 3D 360°',
    renderIcon: () => <Box className="w-[46%] h-[46%] text-cyan-300" />,
    action: { type: 'face', face: 11 },
  },
  {
    id: 'ds5-cockpit',
    label: 'Cockpit',
    category: 'vehicle',
    description: 'Capa 9 · Interior DS5',
    renderIcon: () => <Sparkles className="w-[46%] h-[46%] text-amber-300" />,
    action: { type: 'face', face: 8 },
  },

  // Navigation, Media & Communication Apps
  {
    id: 'phone',
    label: 'Telefone',
    category: 'media',
    description: 'Discador Bluetooth',
    renderIcon: () => <Phone className="w-[46%] h-[46%] text-emerald-400" />,
    action: { type: 'modal', modal: 'phone' },
  },
  {
    id: 'contacts',
    label: 'Contatos',
    category: 'media',
    description: 'Agenda rápida',
    renderIcon: () => <Users className="w-[46%] h-[46%] text-sky-400" />,
    action: { type: 'modal', modal: 'contacts' },
  },
  {
    id: 'messages',
    label: 'Mensagens',
    category: 'media',
    description: 'SMS e avisos',
    renderIcon: () => <MessageSquare className="w-[46%] h-[46%] text-amber-300" />,
    action: { type: 'modal', modal: 'messages' },
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    category: 'media',
    description: 'Abrir WhatsApp Web',
    renderIcon: () => <MessageSquare className="w-[46%] h-[46%] text-green-400" />,
    action: { type: 'link', url: 'https://web.whatsapp.com' },
  },
  {
    id: 'radio',
    label: 'Rádio FM',
    category: 'media',
    description: 'Sintonizador FM Estéreo',
    renderIcon: () => <Radio className="w-[46%] h-[46%] text-red-400" />,
    action: { type: 'modal', modal: 'radio' },
  },
  {
    id: 'spotify',
    label: 'Spotify',
    category: 'media',
    description: 'Streaming de música',
    renderIcon: () => <Disc3 className="w-[46%] h-[46%] text-emerald-400" />,
    action: { type: 'link', url: 'https://open.spotify.com' },
  },
  {
    id: 'youtube',
    label: 'YouTube',
    category: 'media',
    description: 'Vídeos online',
    renderIcon: () => <PlaySquare className="w-[46%] h-[46%] text-red-500" />,
    action: { type: 'link', url: 'https://www.youtube.com' },
  },
  {
    id: 'yt-music',
    label: 'YT Music',
    category: 'media',
    description: 'Músicas no YouTube Music',
    renderIcon: () => <Music className="w-[46%] h-[46%] text-rose-400" />,
    action: { type: 'link', url: 'https://music.youtube.com' },
  },
  {
    id: 'media-player',
    label: 'Player DS',
    category: 'media',
    description: 'Capa 4 · Áudio & Vídeo',
    renderIcon: () => <Music className="w-[46%] h-[46%] text-cyan-400" />,
    action: { type: 'face', face: 3 },
  },
  {
    id: 'waze',
    label: 'Waze',
    category: 'media',
    description: 'Navegação GPS no mapa',
    renderIcon: () => <Compass className="w-[46%] h-[46%] text-cyan-300" />,
    action: { type: 'face', face: 4 },
  },
  {
    id: 'maps',
    label: 'Maps',
    category: 'media',
    description: 'Capa 5 · Google Maps',
    renderIcon: () => <MapPin className="w-[46%] h-[46%] text-amber-400" />,
    action: { type: 'face', face: 4 },
  },
  {
    id: 'gallery',
    label: 'Galeria',
    category: 'media',
    description: 'Carrossel de GIFs & Imagens',
    renderIcon: () => <Images className="w-[46%] h-[46%] text-purple-300" />,
    action: { type: 'modal', modal: 'gallery' },
  },
  {
    id: 'carousel-face',
    label: 'Carrossel',
    category: 'media',
    description: 'Capa 13 · GIFs & Fotos',
    renderIcon: () => <Images className="w-[46%] h-[46%] text-fuchsia-300" />,
    action: { type: 'face', face: 12 },
  },
  {
    id: 'ds5-film',
    label: 'Filme DS5',
    category: 'media',
    description: 'Capa 11 · Vídeo Intro',
    renderIcon: () => <Film className="w-[46%] h-[46%] text-indigo-300" />,
    action: { type: 'face', face: 10 },
  },
  {
    id: 'netflix',
    label: 'Streaming',
    category: 'media',
    description: 'Abrir Netflix',
    renderIcon: () => <Tv className="w-[46%] h-[46%] text-red-500" />,
    action: { type: 'link', url: 'https://www.netflix.com' },
  },

  // System & Utilities
  {
    id: 'bluetooth',
    label: 'Bluetooth',
    category: 'system',
    description: 'Pareamento e dispositivos',
    renderIcon: () => <Bluetooth className="w-[46%] h-[46%] text-blue-400" />,
    action: { type: 'modal', modal: 'bluetooth' },
  },
  {
    id: 'equalizer',
    label: 'Equalizador',
    category: 'system',
    description: 'DSP 5 Bandas',
    renderIcon: () => <Sliders className="w-[46%] h-[46%] text-cyan-400" />,
    action: { type: 'modal', modal: 'equalizer' },
  },
  {
    id: 'settings',
    label: 'Ajustes',
    category: 'system',
    description: 'Configurações do sistema',
    renderIcon: () => <Settings className="w-[46%] h-[46%] text-slate-200" />,
    action: { type: 'modal', modal: 'settings' },
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    category: 'system',
    description: 'Redes Wi-Fi disponíveis',
    renderIcon: () => <Wifi className="w-[46%] h-[46%] text-sky-400" />,
    action: { type: 'modal', modal: 'wifi' },
  },
  {
    id: 'browser',
    label: 'Navegador',
    category: 'system',
    description: 'Google / Internet',
    renderIcon: () => <Chrome className="w-[46%] h-[46%] text-sky-300" />,
    action: { type: 'link', url: 'https://www.google.com' },
  },
  {
    id: 'play-store',
    label: 'Play Store',
    category: 'system',
    description: 'Loja de Apps Android',
    renderIcon: () => <Store className="w-[46%] h-[46%] text-emerald-300" />,
    action: { type: 'link', url: 'https://play.google.com/store' },
  },
  {
    id: 'calendar',
    label: 'Agenda',
    category: 'system',
    description: 'Google Agenda',
    renderIcon: () => <Calendar className="w-[46%] h-[46%] text-blue-300" />,
    action: { type: 'link', url: 'https://calendar.google.com' },
  },
  {
    id: 'calculator',
    label: 'Cálculo',
    category: 'system',
    description: 'Calculadora rápida online',
    renderIcon: () => <Calculator className="w-[46%] h-[46%] text-amber-200" />,
    action: { type: 'link', url: 'https://www.google.com/search?q=calculator' },
  },
  {
    id: 'fullscreen',
    label: 'Tela Cheia',
    category: 'system',
    description: 'Alternar modo imersivo',
    renderIcon: () => <Maximize className="w-[46%] h-[46%] text-slate-200" />,
    action: { type: 'fullscreen' },
  },
  {
    id: 'restart',
    label: 'Reiniciar',
    category: 'system',
    description: 'Voltar para Capa 1',
    renderIcon: () => <RotateCcw className="w-[46%] h-[46%] text-slate-300" />,
    action: { type: 'face', face: 0 },
  },
  {
    id: 'exit',
    label: 'Sair',
    category: 'system',
    description: 'Colocar em Standby',
    isExit: true,
    renderIcon: () => <Power className="w-[46%] h-[46%] text-red-400" />,
    action: { type: 'exit' },
  },
];

export const SYSTEM_APPS_MAP: Record<string, SystemAppDefinition> = Object.fromEntries(
  SYSTEM_APPS_CATALOG.map((app) => [app.id, app])
);

export type DrawerSlotsState = Record<1 | 2 | 3, string[]>;

export const DEFAULT_DRAWER_SLOTS: DrawerSlotsState = {
  1: ['ds-car', 'phone', 'contacts', 'messages', 'whatsapp', 'radio', 'bluetooth'],
  2: ['spotify', 'youtube', 'waze', 'maps', 'gallery', 'equalizer', 'rear-camera'],
  3: ['settings', 'wifi', 'obd', 'climate', 'fullscreen', 'restart', 'exit'],
};

const DRAWER_SLOTS_STORAGE_KEY = 'ds_cockpit_drawer_slots_v1';

export function loadDrawerSlots(): DrawerSlotsState {
  try {
    const raw = localStorage.getItem(DRAWER_SLOTS_STORAGE_KEY);
    if (!raw) return DEFAULT_DRAWER_SLOTS;
    const parsed = JSON.parse(raw) as Partial<Record<'1' | '2' | '3', unknown>>;
    const normalize = (page: 1 | 2 | 3): string[] => {
      const candidate = parsed[String(page) as '1' | '2' | '3'];
      const fallback = DEFAULT_DRAWER_SLOTS[page];
      if (!Array.isArray(candidate) || candidate.length !== 7) return fallback;
      return candidate.map((id, i) =>
        typeof id === 'string' && SYSTEM_APPS_MAP[id] ? id : fallback[i]
      );
    };
    return {
      1: normalize(1),
      2: normalize(2),
      3: normalize(3),
    };
  } catch {
    return DEFAULT_DRAWER_SLOTS;
  }
}

export function saveDrawerSlots(slots: DrawerSlotsState) {
  try {
    localStorage.setItem(DRAWER_SLOTS_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // Ignore storage quota errors
  }
}
