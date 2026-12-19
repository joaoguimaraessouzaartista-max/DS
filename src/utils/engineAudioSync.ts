import { ASSETS, EngineSoundId } from '../types/cockpit';

export interface EngineSoundProfileMeta {
  id: EngineSoundId;
  label: string;
  shortLabel: string;
  url: string;
  preferredLoopStartSec: number;
  scanRangeSec: [number, number];
  loopDurationSec: number;
  preferredBurstOffsetSec: number;
  minRate: number;
  maxRate: number;
  minCutoff: number;
  maxCutoff: number;
}

export const ENGINE_SOUND_PROFILES: EngineSoundProfileMeta[] = [
  {
    id: 'ferrari360',
    label: 'Ferrari 360 Modena',
    shortLabel: 'Ferrari 360',
    url: ASSETS.ferrariEngineSound,
    preferredLoopStartSec: 17.5,
    scanRangeSec: [16.5, 22.0],
    loopDurationSec: 2.5,
    preferredBurstOffsetSec: 20.8,
    minRate: 0.52,
    maxRate: 1.62,
    minCutoff: 320,
    maxCutoff: 6520,
  },
  {
    id: 'ferrari458',
    label: 'Ferrari 458',
    shortLabel: 'Ferrari 458',
    url: ASSETS.ferrari458EngineSound,
    preferredLoopStartSec: 6.2,
    scanRangeSec: [2.0, 14.5],
    loopDurationSec: 2.0,
    preferredBurstOffsetSec: 0.4,
    minRate: 0.58,
    maxRate: 1.68,
    minCutoff: 380,
    maxCutoff: 6800,
  },
  {
    id: 'carroAcelerando',
    label: 'Carro Acelerando',
    shortLabel: 'Aceleração',
    url: ASSETS.accelEffectEngineSound,
    preferredLoopStartSec: 7.0,
    scanRangeSec: [1.5, 28.0],
    loopDurationSec: 2.2,
    preferredBurstOffsetSec: 1.2,
    minRate: 0.54,
    maxRate: 1.66,
    minCutoff: 340,
    maxCutoff: 6600,
  },
  {
    id: 'dsSurvolt',
    label: 'DS Citroën Survolt',
    shortLabel: 'DS Survolt',
    url: ASSETS.dsSurvoltEngineSound,
    preferredLoopStartSec: 18.0,
    scanRangeSec: [5.0, 48.0],
    loopDurationSec: 2.4,
    preferredBurstOffsetSec: 11.5,
    minRate: 0.62,
    maxRate: 1.72,
    minCutoff: 420,
    maxCutoff: 7800,
  },
];

const ENGINE_SOUND_STORAGE_KEY = 'ds_cockpit_engine_sound_v1';

interface CachedProfileBuffers {
  fullBuffer: AudioBuffer;
  loopBuffer: AudioBuffer;
  burstOffsetSec: number;
}

function getStoredProfileId(): EngineSoundId {
  if (typeof window === 'undefined') return 'ferrari360';
  try {
    const saved = window.localStorage.getItem(ENGINE_SOUND_STORAGE_KEY);
    if (saved && ENGINE_SOUND_PROFILES.some((p) => p.id === saved)) {
      return saved as EngineSoundId;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'ferrari360';
}

function findSteadyLoopStartSample(
  channelData: Float32Array,
  sampleRate: number,
  totalLength: number,
  meta: EngineSoundProfileMeta
): number {
  const loopSamples = Math.max(sampleRate, Math.floor(meta.loopDurationSec * sampleRate));
  const maxStart = Math.max(0, totalLength - loopSamples - Math.floor(0.2 * sampleRate));
  if (maxStart <= 0) return 0;

  // Use preferred offset directly for Ferrari 360 to preserve its exact tunnel note
  if (meta.id === 'ferrari360') {
    return Math.min(maxStart, Math.floor(meta.preferredLoopStartSec * sampleRate));
  }

  const scanStart = Math.min(maxStart, Math.max(0, Math.floor(meta.scanRangeSec[0] * sampleRate)));
  const scanEnd = Math.min(maxStart, Math.max(scanStart, Math.floor(meta.scanRangeSec[1] * sampleRate)));
  const step = Math.floor(0.25 * sampleRate);
  const subStep = 128;

  let bestStart = Math.min(maxStart, Math.floor(meta.preferredLoopStartSec * sampleRate));
  let bestScore = -1;

  for (let start = scanStart; start <= scanEnd; start += step) {
    // Evaluate 4 quarters across the candidate loop to ensure steady sound without gaps
    const qLen = Math.floor(loopSamples / 4);
    let minQuarterRms = Infinity;
    let totalSq = 0;
    let totalCount = 0;

    for (let q = 0; q < 4; q++) {
      let qSq = 0;
      let qCount = 0;
      const qStart = start + q * qLen;
      const qEnd = qStart + qLen;
      for (let i = qStart; i < qEnd; i += subStep) {
        const s = channelData[i] ?? 0;
        qSq += s * s;
        qCount++;
      }
      const qRms = qCount > 0 ? Math.sqrt(qSq / qCount) : 0;
      if (qRms < minQuarterRms) minQuarterRms = qRms;
      totalSq += qSq;
      totalCount += qCount;
    }

    const avgRms = totalCount > 0 ? Math.sqrt(totalSq / totalCount) : 0;
    // Favor segments that are both energetic and steady across all 4 quarters
    const score = avgRms * 0.45 + minQuarterRms * 0.55;
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
  }

  return bestStart;
}

function findEnergeticBurstOffsetSec(
  channelData: Float32Array,
  sampleRate: number,
  durationSec: number,
  meta: EngineSoundProfileMeta
): number {
  const maxOffset = Math.max(0, durationSec - 3.2);
  if (maxOffset <= 0.2) return 0;

  if (meta.id === 'ferrari360') {
    return Math.min(maxOffset, meta.preferredBurstOffsetSec);
  }

  const preferred = Math.min(maxOffset, meta.preferredBurstOffsetSec);
  const scanLimit = Math.min(maxOffset, 30);
  const windowSamples = Math.floor(2.2 * sampleRate);
  const step = Math.floor(0.5 * sampleRate);
  const subStep = 192;

  let bestOffset = preferred;
  let bestRms = -1;

  for (let offsetSec = 0; offsetSec <= scanLimit; offsetSec += 0.5) {
    const start = Math.floor(offsetSec * sampleRate);
    const end = Math.min(channelData.length, start + windowSamples);
    let sq = 0;
    let count = 0;
    for (let i = start; i < end; i += subStep) {
      const s = channelData[i] ?? 0;
      sq += s * s;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sq / count) : 0;
    if (rms > bestRms) {
      bestRms = rms;
      bestOffset = offsetSec;
    }
    if (step <= 0) break;
  }

  return bestOffset;
}

/**
 * Real-time RPM-synchronized engine audio controller supporting multiple selectable
 * engine MP3 profiles (Ferrari 360 Modena, Ferrari 458, Carro Acelerando, DS Survolt).
 */
class EngineAudioSync {
  private ctx: AudioContext | null = null;
  private cache = new Map<EngineSoundId, CachedProfileBuffers>();
  private loadingPromises = new Map<EngineSoundId, Promise<CachedProfileBuffers | null>>();
  private profileId: EngineSoundId = getStoredProfileId();

  private source: AudioBufferSourceNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private burstSource: AudioBufferSourceNode | null = null;

  private isRunning = false;
  private enabled = true;
  private currentRpm = 920;

  public getProfileId(): EngineSoundId {
    return this.profileId;
  }

  public getProfileMeta(id: EngineSoundId = this.profileId): EngineSoundProfileMeta {
    return ENGINE_SOUND_PROFILES.find((p) => p.id === id) ?? ENGINE_SOUND_PROFILES[0];
  }

  private ensureContext(): AudioContext | null {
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
    return this.ctx;
  }

  private async loadAndPrepareBuffer(
    targetId: EngineSoundId = this.profileId
  ): Promise<CachedProfileBuffers | null> {
    const cached = this.cache.get(targetId);
    if (cached) return cached;

    const existingPromise = this.loadingPromises.get(targetId);
    if (existingPromise) return existingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const meta = this.getProfileMeta(targetId);

    const promise = (async () => {
      try {
        const resp = await fetch(meta.url);
        const arrayBuf = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);

        const sr = decoded.sampleRate;
        const primaryChannel = decoded.getChannelData(0);
        const startSample = findSteadyLoopStartSample(primaryChannel, sr, decoded.length, meta);

        const loopLength = Math.max(sr, Math.floor(meta.loopDurationSec * sr));
        const crossfadeSamples = Math.floor(0.14 * sr);
        const outLength = Math.max(Math.floor(0.6 * sr), Math.min(loopLength, decoded.length - startSample) - crossfadeSamples);

        const outBuffer = ctx.createBuffer(decoded.numberOfChannels, outLength, sr);

        // Compute loop RMS to balance perceived volume cleanly across different MP3s
        let loopSq = 0;
        let loopSamplesCount = 0;
        for (let i = 0; i < outLength; i += 64) {
          const s = primaryChannel[startSample + i] ?? 0;
          loopSq += s * s;
          loopSamplesCount++;
        }
        const loopRms = loopSamplesCount > 0 ? Math.sqrt(loopSq / loopSamplesCount) : 0.15;
        const normGain = loopRms > 0.01 ? Math.min(2.2, Math.max(0.65, 0.16 / loopRms)) : 1;

        for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
          const src = decoded.getChannelData(ch);
          const dst = outBuffer.getChannelData(ch);

          for (let i = 0; i < outLength; i++) {
            let sample = (src[startSample + i] ?? 0) * normGain;
            if (i < crossfadeSamples) {
              const fadeIn = i / crossfadeSamples;
              const fadeOut = 1 - fadeIn;
              const tailIdx = startSample + outLength + i;
              const tailSample = (tailIdx < src.length ? src[tailIdx] : src[startSample + i] ?? 0) * normGain;
              sample = sample * fadeIn + tailSample * fadeOut;
            }
            dst[i] = Math.max(-0.98, Math.min(0.98, sample));
          }
        }

        const burstOffsetSec = findEnergeticBurstOffsetSec(primaryChannel, sr, decoded.duration, meta);
        const prepared: CachedProfileBuffers = {
          fullBuffer: decoded,
          loopBuffer: outBuffer,
          burstOffsetSec,
        };
        this.cache.set(targetId, prepared);
        return prepared;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(targetId);
      }
    })();

    this.loadingPromises.set(targetId, promise);
    return promise;
  }

  private startSource(prepared: CachedProfileBuffers) {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;

    this.stopSource();

    const source = ctx.createBufferSource();
    source.buffer = prepared.loopBuffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.35;

    const gainNode = ctx.createGain();
    gainNode.gain.value = 0.001;

    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    this.source = source;
    this.filter = filter;
    this.gainNode = gainNode;

    this.applyRpm(this.currentRpm, true);
    source.start();
  }

  private stopSource() {
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.source = null;
    }
    this.filter?.disconnect();
    this.gainNode?.disconnect();
    this.filter = null;
    this.gainNode = null;
  }

  public async setProfile(profileId: EngineSoundId, playPreview = false) {
    this.profileId = profileId;
    try {
      window.localStorage.setItem(ENGINE_SOUND_STORAGE_KEY, profileId);
    } catch {
      // Ignore storage errors
    }

    this.stopSource();
    this.stopBurst();

    if (!this.isRunning && !playPreview) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const prepared = await this.loadAndPrepareBuffer(profileId);
    if (!prepared || this.profileId !== profileId) return;

    if (this.isRunning && this.enabled) {
      this.startSource(prepared);
    }
    if (playPreview && this.enabled) {
      await this.playStartStopBurst(1.65);
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopSource();
      this.stopBurst();
    } else if (this.isRunning) {
      this.ensureContext();
      const targetId = this.profileId;
      this.loadAndPrepareBuffer(targetId).then((prepared) => {
        if (prepared && this.isRunning && this.enabled && this.profileId === targetId) {
          this.startSource(prepared);
        }
      });
    }
  }

  public async start() {
    this.isRunning = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const targetId = this.profileId;
    const prepared = await this.loadAndPrepareBuffer(targetId);
    if (prepared && this.isRunning && this.enabled && this.profileId === targetId && !this.source) {
      this.startSource(prepared);
    }
  }

  public stop() {
    this.isRunning = false;
    this.stopSource();
    this.stopBurst();
  }

  public stopBurst() {
    if (this.burstSource) {
      try {
        this.burstSource.stop();
        this.burstSource.disconnect();
      } catch {
        // Ignore
      }
      this.burstSource = null;
    }
  }

  /**
   * Plays a crisp acceleration/ignition burst of the currently selected engine profile.
   */
  public async playStartStopBurst(durationSec = 3) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const targetId = this.profileId;
    const prepared = await this.loadAndPrepareBuffer(targetId);
    if (!prepared || this.profileId !== targetId) return;

    this.stopBurst();

    const now = ctx.currentTime;
    const burst = ctx.createBufferSource();
    burst.buffer = prepared.fullBuffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.88, now + 0.08);
    gain.gain.setValueAtTime(0.88, now + Math.max(0.2, durationSec - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    burst.connect(gain);
    gain.connect(ctx.destination);

    const safeDuration = Math.min(durationSec, Math.max(0.4, prepared.fullBuffer.duration - 0.1));
    const offset = Math.min(
      Math.max(0, prepared.fullBuffer.duration - safeDuration - 0.15),
      prepared.burstOffsetSec
    );
    burst.start(now, offset, safeDuration);
    burst.onended = () => {
      if (this.burstSource === burst) {
        this.burstSource = null;
      }
    };
    this.burstSource = burst;
  }

  /**
   * Synchronize engine pitch, harmonic brightness, and volume to tachometer RPM.
   * rpm range: 900 (idle) -> 8500 (redline)
   */
  public setRpm(rpm: number) {
    this.currentRpm = Math.max(850, Math.min(9000, rpm));
    if (!this.isRunning || !this.enabled) return;
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.applyRpm(this.currentRpm, false);
  }

  private applyRpm(rpm: number, immediate: boolean) {
    if (!this.ctx || !this.source || !this.filter || !this.gainNode) return;
    const now = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1, (rpm - 900) / (8500 - 900)));
    const meta = this.getProfileMeta();

    const targetRate = meta.minRate + norm * (meta.maxRate - meta.minRate);
    const targetCutoff = meta.minCutoff + Math.pow(norm, 1.35) * (meta.maxCutoff - meta.minCutoff);
    const targetGain = 0.09 + Math.pow(norm, 0.82) * 0.72;

    if (immediate) {
      this.source.playbackRate.setValueAtTime(targetRate, now);
      this.filter.frequency.setValueAtTime(targetCutoff, now);
      this.gainNode.gain.setValueAtTime(targetGain, now);
    } else {
      this.source.playbackRate.setTargetAtTime(targetRate, now, 0.045);
      this.filter.frequency.setTargetAtTime(targetCutoff, now, 0.05);
      this.gainNode.gain.setTargetAtTime(targetGain, now, 0.05);
    }
  }
}

export const engineAudioSync = new EngineAudioSync();
