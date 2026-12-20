import React, { useState } from 'react';
import {
  Bluetooth,
  Camera,
  Check,
  Copy,
  Delete,
  Download,
  Loader2,
  MessageSquare,
  Phone,
  Power,
  Radio,
  ThermometerSnowflake,
  Wifi,
  X,
} from 'lucide-react';
import { ASSETS, ActiveModal, SystemSettings } from '../types/cockpit';
import { ImageCarouselViewer } from './ImageCarouselViewer';
import { GalleryMediaItem } from '../utils/imageGalleryStorage';
import { PWAInstallButton } from './PWAStatusControls';

interface SystemAppModalProps {
  modal: ActiveModal;
  settings: SystemSettings;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onClose: () => void;
  onConfirmExit: () => void;
  onOpenGalleryFullscreen?: (items: GalleryMediaItem[], index: number) => void;
}

export const SystemAppModal: React.FC<SystemAppModalProps> = ({
  modal,
  settings,
  onUpdateSettings,
  onClose,
  onConfirmExit,
  onOpenGalleryFullscreen,
}) => {
  const [dialNumber, setDialNumber] = useState('');
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const [fmFreq, setFmFreq] = useState(98.5);
  const [pairedDevice, setPairedDevice] = useState('Galaxy S24 Ultra');
  const [selectedWifi, setSelectedWifi] = useState('DS-Hotspot-5G');
  const [zipStatus, setZipStatus] = useState<'idle' | 'downloading' | 'done' | 'error'>('idle');
  const [zipProgress, setZipProgress] = useState<number>(0);
  const [copiedZipLink, setCopiedZipLink] = useState(false);

  const zipUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/DS-Cockpit-Android-Kotlin.zip`
      : '/DS-Cockpit-Android-Kotlin.zip';

  const handleDownloadZip = async () => {
    if (zipStatus === 'downloading') return;
    setZipStatus('downloading');
    setZipProgress(0);
    try {
      const response = await fetch('/DS-Cockpit-Android-Kotlin.zip', {
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const total = Number(response.headers.get('content-length') || 0);
      const reader = response.body?.getReader();
      let blob: Blob;
      if (reader) {
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            const copy = new Uint8Array(value.byteLength);
            copy.set(value);
            chunks.push(copy);
            received += value.byteLength;
            if (total > 0) {
              setZipProgress(Math.min(99, Math.round((received / total) * 100)));
            }
          }
        }
        blob = new Blob(chunks, { type: 'application/zip' });
      } else {
        blob = await response.blob();
      }

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'DS-Cockpit-Android-Kotlin.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      setZipProgress(100);
      setZipStatus('done');
    } catch {
      setZipStatus('error');
    }
  };

  const handleCopyZipLink = async () => {
    try {
      await navigator.clipboard.writeText(zipUrl);
      setCopiedZipLink(true);
      window.setTimeout(() => setCopiedZipLink(false), 2500);
    } catch {
      setCopiedZipLink(false);
    }
  };

  if (!modal) return null;

  const titleMap: Record<Exclude<ActiveModal, null>, string> = {
    'ds-car': 'DS5 Diagnóstico do Veículo',
    phone: 'Telefone Bluetooth',
    contacts: 'Contatos Rápidos',
    messages: 'Mensagens Recentes',
    radio: 'Sintonizador Rádio FM',
    bluetooth: 'Conexões Bluetooth',
    equalizer: 'Equalizador DSP 5 Bandas',
    'rear-camera': 'Câmera de Ré',
    settings: 'Configurações do Sistema',
    wifi: 'Redes Wi-Fi',
    obd: 'Telemetria OBD-II',
    climate: 'Climatização Dual-Zone',
    gallery: 'Galeria do Sistema',
    'exit-confirm': 'Encerrar Multimídia',
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        data-no-swipe="true"
        className={`w-full rounded-2xl bg-[#111318] border border-red-500/35 shadow-[0_24px_60px_rgba(0,0,0,0.9)] overflow-hidden ${
          modal === 'gallery' ? 'max-w-3xl' : 'max-w-xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-hud text-base font-semibold tracking-wide text-white">
            {titleMap[modal]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {modal === 'ds-car' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src={ASSETS.dsCarIcon}
                  alt="DS5"
                  referrerPolicy="no-referrer"
                  className="w-28 h-28 rounded-xl object-cover border border-white/10"
                />
                <div className="space-y-1 text-sm">
                  <p className="font-hud text-lg font-semibold text-white">DS5 THP 1.6 Turbo</p>
                  <p className="text-slate-400">Autonomia estimada: 485 km</p>
                  <p className="text-emerald-400">Todos os sistemas nominais</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-xs text-slate-400">Bateria 12V</div>
                  <div className="font-hud text-lg text-white mt-0.5 tabular-nums">12.6 V</div>
                </div>
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-xs text-slate-400">Pressão Pneus</div>
                  <div className="font-hud text-lg text-white mt-0.5 tabular-nums">33 PSI</div>
                </div>
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-xs text-slate-400">Óleo Motor</div>
                  <div className="font-hud text-lg text-emerald-400 mt-0.5">OK · 90°C</div>
                </div>
              </div>
            </div>
          )}

          {modal === 'phone' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-black/60 border border-white/10">
                <span className="font-mono-hud text-xl text-white tracking-wider">
                  {dialNumber || 'Digite o número'}
                </span>
                <button
                  type="button"
                  onClick={() => setDialNumber((n) => n.slice(0, -1))}
                  className="p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
              {callStatus && (
                <p className="text-center text-sm text-emerald-400 font-medium">{callStatus}</p>
              )}
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDialNumber((n) => (n.length < 15 ? n + d : n))}
                    className="py-2.5 rounded-xl bg-white/5 hover:bg-white/15 font-hud text-lg text-white cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCallStatus(
                    dialNumber ? `Chamando ${dialNumber} via Bluetooth...` : 'Informe um número'
                  )
                }
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                <span>Ligar</span>
              </button>
            </div>
          )}

          {modal === 'contacts' && (
            <div className="space-y-2">
              {[
                { name: 'Casa', phone: '+55 11 99812-4410' },
                { name: 'Escritório', phone: '+55 11 3042-8800' },
                { name: 'Assistência DS', phone: '0800 011 8088' },
              ].map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{c.name}</div>
                    <div className="text-xs text-slate-400 tabular-nums">{c.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDialNumber(c.phone);
                      setCallStatus(`Ligando para ${c.name}...`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-xs font-medium text-white cursor-pointer"
                  >
                    Chamar
                  </button>
                </div>
              ))}
              {callStatus && <p className="text-xs text-emerald-400 pt-1">{callStatus}</p>}
            </div>
          )}

          {modal === 'messages' && (
            <div className="space-y-2.5">
              {[
                { sender: 'Marina', text: 'Estou chegando no estacionamento G1.', time: '21:38' },
                { sender: 'Oficina DS', text: 'Revisão dos 40.000 km confirmada para sexta.', time: '16:12' },
              ].map((msg, i) => (
                <div key={i} className="p-3 rounded-xl bg-black/45 border border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-white font-medium">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                      {msg.sender}
                    </span>
                    <span className="tabular-nums">{msg.time}</span>
                  </div>
                  <p className="text-sm text-slate-200">{msg.text}</p>
                </div>
              ))}
            </div>
          )}

          {modal === 'radio' && (
            <div className="space-y-4 text-center">
              <div className="p-4 rounded-xl bg-black/60 border border-red-500/35">
                <div className="inline-flex items-center gap-2 text-xs text-red-400 uppercase tracking-widest">
                  <Radio className="w-4 h-4" />
                  <span>FM Estéreo</span>
                </div>
                <div className="font-hud text-4xl font-bold text-white mt-1 tabular-nums">
                  {fmFreq.toFixed(1)} <span className="text-lg text-red-400">MHz</span>
                </div>
              </div>
              <input
                type="range"
                min={87.5}
                max={107.9}
                step={0.1}
                value={fmFreq}
                onChange={(e) => setFmFreq(Number(e.target.value))}
                className="w-full accent-red-500 cursor-pointer"
              />
              <div className="grid grid-cols-4 gap-2">
                {[89.1, 93.7, 98.5, 102.1].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFmFreq(preset)}
                    className={`py-2 rounded-lg border text-sm font-hud tabular-nums cursor-pointer ${
                      Math.abs(fmFreq - preset) < 0.05
                        ? 'bg-red-600/30 border-red-500 text-white'
                        : 'bg-black/50 border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {preset.toFixed(1)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal === 'bluetooth' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
                <span className="inline-flex items-center gap-2 text-sm text-white">
                  <Bluetooth className="w-4 h-4 text-blue-400" />
                  Bluetooth do Painel
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ bluetoothEnabled: !settings.bluetoothEnabled })
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    settings.bluetoothEnabled
                      ? 'bg-blue-600 text-white'
                      : 'bg-zinc-800 text-slate-300'
                  }`}
                >
                  {settings.bluetoothEnabled ? 'Ativado' : 'Desativado'}
                </button>
              </div>
              {['Galaxy S24 Ultra', 'iPhone 15 Pro', 'OBDLink LX'].map((dev) => (
                <button
                  key={dev}
                  type="button"
                  onClick={() => setPairedDevice(dev)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 hover:border-blue-400/50 text-left cursor-pointer"
                >
                  <span className="text-sm text-slate-100">{dev}</span>
                  {pairedDevice === dev && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                      <Check className="w-3.5 h-3.5" /> Conectado
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {modal === 'equalizer' && (
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-3 text-center">
                {['60Hz', '230Hz', '910Hz', '3.6kHz', '12kHz'].map((band, idx) => (
                  <div key={band} className="flex flex-col items-center gap-2">
                    <span className="font-mono-hud text-xs text-cyan-300 tabular-nums">
                      {settings.eqBands[idx] > 0 ? `+${settings.eqBands[idx]}` : settings.eqBands[idx]} dB
                    </span>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={1}
                      value={settings.eqBands[idx]}
                      onChange={(e) => {
                        const next = [...settings.eqBands];
                        next[idx] = Number(e.target.value);
                        onUpdateSettings({ eqBands: next });
                      }}
                      className="h-28 accent-cyan-400 cursor-pointer"
                      style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                    />
                    <span className="text-[11px] text-slate-400">{band}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-center gap-2">
                {[
                  { label: 'Flat', bands: [0, 0, 0, 0, 0] },
                  { label: 'Bass Boost', bands: [5, 3, 0, 1, 2] },
                  { label: 'Vocal', bands: [-2, 1, 4, 3, 1] },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdateSettings({ eqBands: preset.bands })}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal === 'rear-camera' && (
            <div className="relative h-60 rounded-xl bg-gradient-to-b from-zinc-900 to-black border border-red-500/40 overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 400 220" className="w-full h-full">
                {/* Simulated asphalt */}
                <rect width="400" height="220" fill="#14161b" />
                <line x1="0" y1="70" x2="400" y2="70" stroke="#2d3340" strokeWidth="2" />
                {/* Parking guidelines */}
                <path d="M 85 215 L 145 90" stroke="#22c55e" strokeWidth="3" />
                <path d="M 315 215 L 255 90" stroke="#22c55e" strokeWidth="3" />
                <line x1="125" y1="130" x2="275" y2="130" stroke="#eab308" strokeWidth="2.5" strokeDasharray="8 6" />
                <line x1="100" y1="178" x2="300" y2="178" stroke="#ef4444" strokeWidth="3" />
              </svg>
              <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-2.5 py-1 rounded bg-black/75 border border-red-500/40 text-xs text-red-300">
                <Camera className="w-3.5 h-3.5" />
                <span>Câmera de Ré Ativa · Verifique os arredores</span>
              </div>
            </div>
          )}

          {modal === 'settings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
                <span className="text-sm text-slate-200">Formato do Relógio</span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ use24Hour: !settings.use24Hour })}
                  className="px-3 py-1.5 rounded-lg bg-red-600/80 text-xs font-medium text-white cursor-pointer"
                >
                  {settings.use24Hour ? '24 Horas' : '12 Horas'}
                </button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
                <span className="text-sm text-slate-200">Unidade do Velocímetro</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ unit: settings.unit === 'km/h' ? 'mph' : 'km/h' })
                  }
                  className="px-3 py-1.5 rounded-lg bg-red-600/80 text-xs font-medium text-white cursor-pointer"
                >
                  {settings.unit}
                </button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
                <span className="text-sm text-slate-200">Sons da Interface (Clic Moderno)</span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ uiSoundsEnabled: !settings.uiSoundsEnabled })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer ${
                    settings.uiSoundsEnabled ? 'bg-cyan-600/85' : 'bg-zinc-700'
                  }`}
                >
                  {settings.uiSoundsEnabled ? 'Ativados' : 'Silenciados'}
                </button>
              </div>
              <div className="p-3 rounded-xl bg-black/45 border border-white/10 space-y-2">
                <div className="flex justify-between text-sm text-slate-200">
                  <span>Brilho da Tela</span>
                  <span className="tabular-nums">{settings.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={settings.brightness}
                  onChange={(e) => onUpdateSettings({ brightness: Number(e.target.value) })}
                  className="w-full accent-red-500 cursor-pointer"
                />
              </div>
              <PWAInstallButton variant="settings" />
              <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/35 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-white">Baixar Pacote APK (Kotlin)</p>
                    <p className="text-[11px] text-emerald-200/80">
                      ZIP offline (26 MB) com vídeo, áudios, fotos, velocímetro e GitHub Actions
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadZip()}
                    disabled={zipStatus === 'downloading'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer transition-colors shrink-0"
                  >
                    {zipStatus === 'downloading' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{zipProgress > 0 ? `Baixando ${zipProgress}%` : 'Baixando...'}</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar ZIP</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyZipLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white cursor-pointer transition-colors shrink-0"
                  >
                    {copiedZipLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Link copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>
                </div>

                {zipStatus === 'done' && (
                  <p className="text-[11px] text-emerald-300">
                    Arquivo pronto! Se o preview bloquear o download, use <strong>Copiar link</strong> e cole no Chrome do celular.
                  </p>
                )}
                {zipStatus === 'error' && (
                  <p className="text-[11px] text-amber-300">
                    Não foi possível baixar dentro desta janela. Use <strong>Copiar link</strong> abaixo e abra direto no Chrome.
                  </p>
                )}

                <div className="p-2 rounded-lg bg-black/50 border border-white/10 text-[10px] text-slate-300 break-all select-all font-mono-hud">
                  {zipUrl}
                </div>
              </div>
            </div>
          )}

          {modal === 'wifi' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
                <span className="inline-flex items-center gap-2 text-sm text-white">
                  <Wifi className="w-4 h-4 text-sky-400" />
                  Wi-Fi Automotivo
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ wifiEnabled: !settings.wifiEnabled })}
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    settings.wifiEnabled ? 'bg-sky-600 text-white' : 'bg-zinc-800 text-slate-300'
                  }`}
                >
                  {settings.wifiEnabled ? 'Ligado' : 'Desligado'}
                </button>
              </div>
              {['DS-Hotspot-5G', 'Garagem_Fibra', 'AndroidAP_4G'].map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setSelectedWifi(net)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 text-sm text-slate-200 cursor-pointer"
                >
                  <span>{net}</span>
                  {selectedWifi === net && settings.wifiEnabled && (
                    <span className="text-xs text-emerald-400">Conectado</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {modal === 'obd' && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: 'Tensão Bateria', value: '12.6 V' },
                { label: 'Temp. Líquido Arref.', value: '88 °C' },
                { label: 'Pressão Turbo', value: '0.85 bar' },
                { label: 'Consumo Instantâneo', value: '11.4 km/l' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-xl bg-black/50 border border-white/10"
                >
                  <div className="text-xs text-slate-400">{stat.label}</div>
                  <div className="font-hud text-xl text-white mt-1 tabular-nums">{stat.value}</div>
                </div>
              ))}
            </div>
          )}

          {modal === 'climate' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-black/50 border border-white/10 text-center">
                  <div className="text-xs text-slate-400">Zona Motorista</div>
                  <div className="font-hud text-3xl text-cyan-300 my-2 tabular-nums">
                    {settings.cabinTempLeft}°C
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          cabinTempLeft: Math.max(16, settings.cabinTempLeft - 1),
                        })
                      }
                      className="px-3 py-1 rounded bg-white/10 text-white cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          cabinTempLeft: Math.min(28, settings.cabinTempLeft + 1),
                        })
                      }
                      className="px-3 py-1 rounded bg-white/10 text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-black/50 border border-white/10 text-center">
                  <div className="text-xs text-slate-400">Zona Passageiro</div>
                  <div className="font-hud text-3xl text-cyan-300 my-2 tabular-nums">
                    {settings.cabinTempRight}°C
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          cabinTempRight: Math.max(16, settings.cabinTempRight - 1),
                        })
                      }
                      className="px-3 py-1 rounded bg-white/10 text-white cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          cabinTempRight: Math.min(28, settings.cabinTempRight + 1),
                        })
                      }
                      className="px-3 py-1 rounded bg-white/10 text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-black/50 border border-white/10">
                <span className="inline-flex items-center gap-2 text-sm text-slate-200">
                  <ThermometerSnowflake className="w-4 h-4 text-cyan-300" />
                  Ventilação ({settings.fanSpeed}/5)
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={settings.fanSpeed}
                  onChange={(e) => onUpdateSettings({ fanSpeed: Number(e.target.value) })}
                  className="w-36 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          )}

          {modal === 'gallery' && (
            <ImageCarouselViewer
              variant="modal"
              onOpenFullscreen={onOpenGalleryFullscreen}
            />
          )}

          {modal === 'exit-confirm' && (
            <div className="space-y-4 text-center py-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-red-600/20 border border-red-500/60 flex items-center justify-center text-red-400">
                <Power className="w-7 h-7" />
              </div>
              <div>
                <p className="text-base font-medium text-white">
                  Deseja sair do aplicativo multimídia DS?
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  O painel entrará em modo de espera (Standby).
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={onConfirmExit}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
                >
                  Confirmar e Sair
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
