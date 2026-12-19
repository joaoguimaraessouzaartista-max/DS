import { ASSETS } from '../types/cockpit';

export type UiSoundVariant = 'default' | 'app' | 'media' | 'danger' | 'tick';

/**
 * Audio engine for the DS Cockpit:
 * - Page swipe transitions use the user's confirmation WAV cue (mixkit-retro-confirmation-tone-2860).
 * - Button, icon, carousel, and editor interactions use a crisp, synthesized modern tactile click.
 */
class UiSoundEngine {
  private ctx: AudioContext | null = null;
  private clickNoiseBuffer: AudioBuffer | null = null;
  private rawBytesPromise: Promise<ArrayBuffer | null> | null = null;
  private toneBuffer: AudioBuffer | null = null;
  private decodePromise: Promise<void> | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private fallbackAudio: HTMLAudioElement | null = null;
  private enabled = true;
  private lastSwipeTime = 0;
  private lastClickTime = 0;
  private lastTickTime = 0;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopActiveSwipe();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public preload() {
    if (typeof window === 'undefined') return;
    if (!this.rawBytesPromise) {
      this.rawBytesPromise = fetch(ASSETS.uiToneSound)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
    }
    if (!this.fallbackAudio) {
      const audio = new Audio(ASSETS.uiToneSound);
      audio.preload = 'auto';
      this.fallbackAudio = audio;
    }
  }

  public unlock() {
    this.preload();
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.clickNoiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.04);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        // Exponentially decaying micro-transient white noise for tactile click crispness
        const env = Math.exp(-i / (sampleRate * 0.0045));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      this.clickNoiseBuffer = buffer;
    }

    if (!this.toneBuffer && !this.decodePromise && this.ctx) {
      this.preload();
      const ctx = this.ctx;
      this.decodePromise = (this.rawBytesPromise || Promise.resolve(null))
        .then((buf) => {
          if (!buf) return null;
          return ctx.decodeAudioData(buf.slice(0));
        })
        .then((decoded) => {
          if (decoded) {
            this.toneBuffer = decoded;
          }
        })
        .catch(() => {})
        .finally(() => {
          this.decodePromise = null;
        });
    }

    return this.ctx;
  }

  private stopActiveSwipe() {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.activeSource = null;
    }
    if (this.fallbackAudio && !this.fallbackAudio.paused) {
      try {
        this.fallbackAudio.pause();
        this.fallbackAudio.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  /**
   * Plays the user's confirmation WAV cue cleanly (shared by app icon taps & swipes).
   */
  private playToneAsset(volume: number) {
    const ctx = this.ensureContext();
    if (ctx && this.toneBuffer) {
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = this.toneBuffer;
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        source.connect(gain);
        gain.connect(ctx.destination);
        source.onended = () => {
          if (this.activeSource === source) {
            this.activeSource = null;
          }
        };
        this.activeSource = source;
        source.start(0);
        return;
      } catch {
        // Fall through to HTMLAudioElement fallback
      }
    }

    try {
      const audio = new Audio(ASSETS.uiToneSound);
      audio.volume = volume;
      audio.play().catch(() => {});
    } catch {
      // Ignore autoplay rejection
    }
  }

  /**
   * Plays the uploaded confirmation tone when sliding between pages.
   */
  public playSwipeTransition(_direction: 1 | -1 = 1) {
    if (!this.enabled) return;

    const nowMs = performance.now();
    if (nowMs - this.lastSwipeTime < 65) return;
    this.lastSwipeTime = nowMs;

    this.stopActiveSwipe();
    this.playToneAsset(0.58);
  }

  /**
   * Plays the user's custom confirmation WAV for app icon clicks,
   * and crisp modern tactile clicks for auxiliary controls.
   */
  public playButtonClick(variant: UiSoundVariant = 'default') {
    if (!this.enabled) return;

    const nowMs = performance.now();
    if (variant === 'app') {
      if (nowMs - this.lastClickTime < 45) return;
      this.lastClickTime = nowMs;
      this.stopActiveSwipe();
      this.playToneAsset(0.68);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (variant === 'tick') {
      if (nowMs - this.lastTickTime < 45) return;
      this.lastTickTime = nowMs;

      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.016);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.024);
      return;
    }

    // Deduplicate overlapping clicks within 30ms
    if (nowMs - this.lastClickTime < 30) return;
    this.lastClickTime = nowMs;

    const t = ctx.currentTime;

    // 1. Crisp tactile micro-impulse (filtered transient snap)
    if (this.clickNoiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.clickNoiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        variant === 'danger' ? 1400 : variant === 'media' ? 2800 : 2400,
        t
      );
      filter.Q.setValueAtTime(1.6, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.026);
    }

    // 2. Modern solid tactile thock (tight pitch-drop body)
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';

    if (variant === 'danger') {
      body.frequency.setValueAtTime(420, t);
      body.frequency.exponentialRampToValueAtTime(115, t + 0.042);
      bodyGain.gain.setValueAtTime(0.16, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
    } else if (variant === 'media') {
      body.frequency.setValueAtTime(1180, t);
      body.frequency.exponentialRampToValueAtTime(340, t + 0.034);
      bodyGain.gain.setValueAtTime(0.12, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    } else {
      body.frequency.setValueAtTime(860, t);
      body.frequency.exponentialRampToValueAtTime(210, t + 0.028);
      bodyGain.gain.setValueAtTime(0.135, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.034);
    }

    body.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    body.start(t);
    body.stop(t + 0.052);

    // 3. Subtle clean glass sheen overtone on media taps
    if (variant === 'media') {
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(2120, t);
      shimmer.frequency.exponentialRampToValueAtTime(1280, t + 0.028);
      sGain.gain.setValueAtTime(0.045, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.034);
      shimmer.connect(sGain);
      sGain.connect(ctx.destination);
      shimmer.start(t);
      shimmer.stop(t + 0.038);
    }
  }

  /**
   * Plays a crisp modern double-pulse click when the 3-second icon editor unlocks.
   */
  public playEditUnlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    [880, 1318.5].forEach((freq, idx) => {
      const start = t + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, start + 0.055);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    });
  }

  /**
   * Plays a crisp, fast European dual-tone car horn ("bi-bi!") when tapping the DS5 door on Capa 9.
   */
  public playCarHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Two quick crisp pulses ("bi-bi!") typical of a modern DS/Citroën horn
    const bursts = [
      { start: now, duration: 0.095 },
      { start: now + 0.145, duration: 0.125 },
    ];

    bursts.forEach(({ start, duration }) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, start);
      filter.Q.setValueAtTime(1.1, start);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, start);
      masterGain.gain.linearRampToValueAtTime(0.18, start + 0.012);
      masterGain.gain.setValueAtTime(0.17, start + duration - 0.02);
      masterGain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Dual-tone Fiamm-style chord: 392 Hz (G4) + 494 Hz (B4)
      [392, 493.88].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        osc.connect(filter);
        osc.start(start);
        osc.stop(start + duration + 0.015);
      });
    });
  }
}

export const uiSoundEngine = new UiSoundEngine();
