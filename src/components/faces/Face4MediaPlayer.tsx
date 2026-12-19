import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  FolderOpen,
  Maximize2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { DEFAULT_TRACKS, MediaTrack, sharedAudioEngine } from '../../utils/audioEngine';
import { CockpitFrame } from '../CockpitFrame';

interface Face4MediaPlayerProps {
  eqBands: number[];
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const Face4MediaPlayer: React.FC<Face4MediaPlayerProps> = ({ eqBands }) => {
  const [tracks, setTracks] = useState<MediaTrack[]>(DEFAULT_TRACKS);
  const [trackIndex, setTrackIndex] = useState(0);
  const [mediaMode, setMediaMode] = useState<'audio' | 'video'>('audio');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [showVolume, setShowVolume] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const visualizerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const currentTrack = tracks[trackIndex] ?? DEFAULT_TRACKS[0];
  const isLocalFile = Boolean(currentTrack.objectUrl);

  useEffect(() => {
    sharedAudioEngine.setEqBands(eqBands);
  }, [eqBands]);

  useEffect(() => {
    sharedAudioEngine.setVolume(volume);
    if (audioRef.current) audioRef.current.volume = volume;
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      sharedAudioEngine.stopSynth();
    };
  }, []);

  // Playback progress & synth orchestration
  useEffect(() => {
    if (!isPlaying) {
      sharedAudioEngine.stopSynth();
      if (audioRef.current) audioRef.current.pause();
      if (videoRef.current) videoRef.current.pause();
      return;
    }

    if (isLocalFile) {
      sharedAudioEngine.stopSynth();
      if (currentTrack.type === 'video' && videoRef.current) {
        videoRef.current.play().catch(() => {});
      } else if (audioRef.current) {
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    // Built-in synthesized track
    sharedAudioEngine.startSynth(currentTrack);
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          setTrackIndex((idx) => (idx + 1) % tracks.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPlaying, isLocalFile, currentTrack, tracks.length]);

  // Animated cosmic waveform visualizer for built-in tracks / video demo mode
  useEffect(() => {
    const canvas = visualizerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Translucent cosmic nebula gradient so quilted leather subtly shows through
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.5, w * 0.75);
      bg.addColorStop(0, mediaMode === 'video' ? 'rgba(15, 41, 66, 0.65)' : 'rgba(42, 28, 78, 0.65)');
      bg.addColorStop(0.55, 'rgba(11, 16, 33, 0.45)');
      bg.addColorStop(1, 'rgba(4, 6, 13, 0.32)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Spectrum bars
      const bars = 36;
      const barW = w / bars;
      for (let i = 0; i < bars; i++) {
        const amp = isPlaying
          ? (Math.sin(phase * 1.4 + i * 0.42) * 0.5 + 0.5) * (mediaMode === 'video' ? 42 : 34) + 6
          : 4 + Math.sin(i * 0.5) * 3;
        ctx.fillStyle = `hsla(${195 + i * 2.5}, 88%, 62%, 0.52)`;
        ctx.fillRect(i * barW + 2, h * 0.52 - amp / 2, Math.max(2, barW - 3), amp);
      }

      // Dual sine waves
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        ctx.beginPath();
        ctx.strokeStyle = wIdx === 0 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(168, 85, 247, 0.65)';
        ctx.lineWidth = 2;
        for (let x = 0; x <= w; x += 6) {
          const y =
            h * 0.74 +
            Math.sin(x * 0.025 + phase * (wIdx === 0 ? 1 : -1.2) + wIdx) *
              (isPlaying ? 14 : 4);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      if (isPlaying) phase += 0.055;
      rafId = window.requestAnimationFrame(render);
    };

    render();
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, mediaMode]);

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const newTrack: MediaTrack = {
      id: `local-${Date.now()}`,
      title: cleanName,
      artist: isVideo ? 'Vídeo Local' : 'Áudio Local',
      durationSec: 180,
      type: isVideo ? 'video' : 'audio',
      objectUrl: url,
      accentColor: '#38bdf8',
      bpm: 90,
      baseFreq: 110,
    };

    setTracks((prev) => [newTrack, ...prev]);
    setTrackIndex(0);
    setCurrentTime(0);
    setMediaMode(isVideo ? 'video' : 'audio');
    setIsPlaying(true);
    e.target.value = '';
  };

  const handleNext = () => {
    setCurrentTime(0);
    setTrackIndex((idx) => (idx + 1) % tracks.length);
  };

  const handlePrev = () => {
    if (currentTime > 4) {
      setCurrentTime(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
      if (videoRef.current) videoRef.current.currentTime = 0;
      return;
    }
    setCurrentTime(0);
    setTrackIndex((idx) => (idx - 1 + tracks.length) % tracks.length);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * (currentTrack.durationSec || 180);
    setCurrentTime(targetSec);
    if (audioRef.current && isLocalFile) audioRef.current.currentTime = targetSec;
    if (videoRef.current && isLocalFile) videoRef.current.currentTime = targetSec;
  };

  const progressPct = Math.min(
    100,
    ((currentTime || 0) / Math.max(1, currentTrack.durationSec)) * 100
  );

  return (
    <CockpitFrame hideInnerSlots={true} showDsLogo={false}>
      <div className="relative w-full h-full">
        {/* Top Mode Switcher + File Picker neatly positioned in upper cockpit */}
        <div className="absolute top-[18.5%] left-[27%] right-[27%] flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/30 backdrop-blur-md border border-white/15">
            <button
              type="button"
              onClick={() => setMediaMode('audio')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[clamp(9px,0.95vw,12px)] font-medium transition-colors cursor-pointer ${
                mediaMode === 'audio'
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Música</span>
            </button>
            <button
              type="button"
              onClick={() => setMediaMode('video')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[clamp(9px,0.95vw,12px)] font-medium transition-colors cursor-pointer ${
                mediaMode === 'video'
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Vídeo</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/30 backdrop-blur-md border border-white/15 text-[clamp(9px,0.95vw,12px)] font-medium text-slate-200 hover:border-cyan-400/50 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-cyan-300" />
              <span>Abrir Mídia</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              onChange={handleSelectFiles}
              className="hidden"
            />
          </div>
        </div>

        {/* Central Glowing Album Cover / Video Viewport */}
        <div className="absolute top-[25%] bottom-[32%] left-[36%] right-[36%] rounded-2xl overflow-hidden border border-amber-200/45 shadow-[0_0_24px_rgba(56,189,248,0.2)] bg-[#060913]/40 backdrop-blur-[2px] flex items-center justify-center">
          {mediaMode === 'video' && isLocalFile && currentTrack.type === 'video' ? (
            <div className="relative w-full h-full">
              <video
                ref={videoRef}
                src={currentTrack.objectUrl}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setTracks((prev) =>
                      prev.map((t, i) => (i === trackIndex ? { ...t, durationSec: dur } : t))
                    );
                  }
                }}
                onEnded={handleNext}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => videoRef.current?.requestFullscreen?.()}
                aria-label="Tela cheia do vídeo"
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white/85 hover:text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="relative w-full h-full">
              <canvas
                ref={visualizerCanvasRef}
                width={320}
                height={260}
                className="w-full h-full block"
              />
              {mediaMode === 'video' && (
                <div className="absolute top-2 left-2 right-2 flex justify-between items-center pointer-events-none">
                  <span className="text-[10px] font-hud tracking-wider text-cyan-200/80 bg-black/50 px-2 py-0.5 rounded">
                    VÍDEO VISUALIZER
                  </span>
                </div>
              )}
            </div>
          )}

          {isLocalFile && currentTrack.type === 'audio' && (
            <audio
              ref={audioRef}
              src={currentTrack.objectUrl}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) {
                  setTracks((prev) =>
                    prev.map((t, i) => (i === trackIndex ? { ...t, durationSec: dur } : t))
                  );
                }
              }}
              onEnded={handleNext}
            />
          )}
        </div>

        {/* Frosted Glass Bottom Player Bar matching Photo 4 */}
        <div className="absolute bottom-[13%] left-[18%] right-[18%] h-[16%] rounded-full bg-slate-300/15 backdrop-blur-md border border-white/25 px-[5%] flex flex-col justify-center shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
          {/* Controls Row */}
          <div className="flex items-center justify-between px-[8%]">
            <button
              type="button"
              data-sound="media"
              onClick={handlePrev}
              aria-label="Faixa anterior"
              className="p-2 text-cyan-300 hover:text-white active:scale-90 transition-all cursor-pointer"
            >
              <SkipBack className="w-[clamp(18px,2.2vw,28px)] h-[clamp(18px,2.2vw,28px)] fill-current" />
            </button>

            <button
              type="button"
              data-sound="media"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
              className="w-[clamp(40px,4.8vw,62px)] h-[clamp(40px,4.8vw,62px)] rounded-full border-2 border-cyan-300/90 bg-cyan-400/20 glow-cyan flex items-center justify-center text-cyan-100 hover:bg-cyan-400/35 active:scale-95 transition-all cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-[48%] h-[48%] fill-current" />
              ) : (
                <Play className="w-[48%] h-[48%] fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              data-sound="media"
              onClick={handleNext}
              aria-label="Próxima faixa"
              className="p-2 text-cyan-300 hover:text-white active:scale-90 transition-all cursor-pointer"
            >
              <SkipForward className="w-[clamp(18px,2.2vw,28px)] h-[clamp(18px,2.2vw,28px)] fill-current" />
            </button>
          </div>

          {/* Scrubbable Progress Bar + Metadata */}
          <div className="mt-1">
            <div
              role="slider"
              aria-label="Progresso da mídia"
              aria-valuenow={Math.round(currentTime)}
              aria-valuemin={0}
              aria-valuemax={Math.round(currentTrack.durationSec)}
              tabIndex={0}
              onClick={handleSeek}
              className="relative h-1.5 rounded-full bg-white/20 cursor-pointer group"
            >
              <div
                className="h-full rounded-full bg-cyan-400 shadow-[0_0_10px_#38bdf8] transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]"
                style={{ left: `${progressPct}%` }}
              />
            </div>

            <div className="mt-1 flex items-center justify-between text-[clamp(9px,1vw,13px)] text-slate-100/90">
              <div className="truncate max-w-[65%]">
                <span className="font-medium">{currentTrack.title}</span>
                <span className="mx-1.5 text-slate-400">•</span>
                <span className="text-slate-300">{currentTrack.artist}</span>
              </div>

              <div className="flex items-center gap-2.5 tabular-nums font-mono-hud text-slate-200">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowVolume((v) => !v)}
                    aria-label="Volume"
                    className="p-1 text-cyan-300 hover:text-white cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  {showVolume && (
                    <div className="absolute bottom-7 right-0 bg-zinc-900/95 border border-white/15 rounded-lg p-2 shadow-xl z-30">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-24 accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
                <span>
                  {formatTime(currentTime)} / {formatTime(currentTrack.durationSec)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CockpitFrame>
  );
};
