export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  type: 'audio' | 'video';
  objectUrl?: string;
  accentColor: string;
  bpm: number;
  baseFreq: number;
}

export const DEFAULT_TRACKS: MediaTrack[] = [
  {
    id: 'night-drive',
    title: 'Night Drive',
    artist: 'LoFi Chill',
    durationSec: 195,
    type: 'audio',
    accentColor: '#38bdf8',
    bpm: 84,
    baseFreq: 110,
  },
  {
    id: 'paris-boulevard',
    title: 'Champs-Élysées Nocturne',
    artist: 'DS Lounge',
    durationSec: 224,
    type: 'audio',
    accentColor: '#a855f7',
    bpm: 92,
    baseFreq: 130.81,
  },
  {
    id: 'autobahn-pulse',
    title: 'Autobahn Horizon',
    artist: 'Ambient Synth',
    durationSec: 248,
    type: 'audio',
    accentColor: '#ef4444',
    bpm: 105,
    baseFreq: 98,
  },
];

/**
 * Lightweight Web Audio synthesizer for built-in demo tracks + 5-band EQ filter bank.
 */
export class CockpitAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private intervalId: number | null = null;
  private step = 0;
  private isPlaying = false;
  private volume = 0.65;
  private eqGains = [0, 0, 0, 0, 0];

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      const freqs = [60, 230, 910, 3600, 12000];
      this.filters = freqs.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === freqs.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.gain.value = this.eqGains[idx] ?? 0;
        return filter;
      });

      for (let i = 0; i < this.filters.length - 1; i++) {
        this.filters[i].connect(this.filters[i + 1]);
      }
      this.filters[this.filters.length - 1].connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setEqBands(bands: number[]) {
    this.eqGains = bands;
    if (this.ctx && this.filters.length === bands.length) {
      bands.forEach((db, idx) => {
        this.filters[idx].gain.setTargetAtTime(db, this.ctx!.currentTime, 0.05);
      });
    }
  }

  public startSynth(track: MediaTrack) {
    this.stopSynth();
    this.ensureContext();
    this.isPlaying = true;
    this.step = 0;

    const stepMs = (60 / track.bpm / 2) * 1000;
    const scale = [1, 1.189, 1.334, 1.498, 1.781, 2];

    const triggerNote = () => {
      if (!this.ctx || !this.filters.length || !this.isPlaying) return;
      const now = this.ctx.currentTime;

      // Warm bass / chord pulse
      if (this.step % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 480;

        osc.type = 'triangle';
        const ratio = scale[(this.step / 4) % 4];
        osc.frequency.setValueAtTime(track.baseFreq * ratio, now);

        noteGain.gain.setValueAtTime(0.001, now);
        noteGain.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

        osc.connect(lp);
        lp.connect(noteGain);
        noteGain.connect(this.filters[0]);

        osc.start(now);
        osc.stop(now + 0.9);
      }

      // Soft ambient chime
      if (this.step % 2 === 1) {
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        osc.type = 'sine';
        const noteRatio = scale[(this.step * 3) % scale.length];
        osc.frequency.setValueAtTime(track.baseFreq * 2 * noteRatio, now);

        noteGain.gain.setValueAtTime(0.001, now);
        noteGain.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

        osc.connect(noteGain);
        noteGain.connect(this.filters[0]);

        osc.start(now);
        osc.stop(now + 0.45);
      }

      this.step++;
    };

    triggerNote();
    this.intervalId = window.setInterval(triggerNote, stepMs);
  }

  public stopSynth() {
    this.isPlaying = false;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const sharedAudioEngine = new CockpitAudioEngine();
