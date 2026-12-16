import type { BuildingType, MusicSyncState, PowerType } from './types';

const MUTE_STORAGE_KEY = 'fath_ghalamro_muted';
const MUSIC_MUTE_STORAGE_KEY = 'fath_ghalamro_music_muted';
const VOLUME_STORAGE_KEY = 'fath_ghalamro_volume';
const MUSIC_VOLUME_STORAGE_KEY = 'fath_ghalamro_music_volume';
const SFX_VOLUME_STORAGE_KEY = 'fath_ghalamro_sfx_volume';

const TRACK_BPM = 144;
const BEAT_DURATION_SEC = 60 / TRACK_BPM;
const BEAT_OFFSET_SEC = 0.31;

function resolveMusicTrackUrl(): string {
  const base =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
      : '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}assets/audio/arcade-escalation.mp3`;
}

// D natural minor scale (Hz) matching Arcade Escalation's harmonic center
const D_MINOR = {
  D2: 73.42,
  A2: 110.0,
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  A5: 880.0,
} as const;

const RATIO_SCALE = [
  D_MINOR.D4,
  D_MINOR.F4,
  D_MINOR.G4,
  D_MINOR.A4,
  D_MINOR.C5,
  D_MINOR.D5,
] as const;

const NEUTRAL_SYNC: MusicSyncState = {
  active: false,
  energy: 0,
  bassEnergy: 0,
  beatPhase: 0,
  beatPulse: 0,
  tempoScale: 1.0,
  troopSpeedScale: 1.0,
};

interface IntensityProfile {
  gain: number;
  cutoffHz: number;
  playbackRate: number;
}

const INTENSITY_PROFILES: Record<0 | 1 | 2, IntensityProfile> = {
  0: { gain: 0.44, cutoffHz: 4800, playbackRate: 0.995 },
  1: { gain: 0.48, cutoffHz: 11500, playbackRate: 1.0 },
  2: { gain: 0.52, cutoffHz: 20000, playbackRate: 1.01 },
};

export interface SyncFilterState {
  smoothedEnergy: number;
  smoothedBass: number;
  prevBassRaw: number;
  bassFluxImpulse: number;
  macroRms: number;
  rmsFloor: number;
  rmsCeil: number;
  smoothedTempoScale: number;
  smoothedTroopScale: number;
}

export function createInitialSyncFilterState(): SyncFilterState {
  return {
    smoothedEnergy: 0,
    smoothedBass: 0,
    prevBassRaw: 0,
    bassFluxImpulse: 0,
    macroRms: 0.115,
    rmsFloor: 0.068,
    rmsCeil: 0.172,
    smoothedTempoScale: 1.0,
    smoothedTroopScale: 1.0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function readStoredFloat(key: string, fallback: number): number {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp(parsed, 0, 1) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

/**
 * Pure hybrid music-sync solver: combines calibrated time-domain linear RMS
 * (for perceptible 0.88x–1.18x section tempo shifts) with 40–180 Hz bass flux
 * and a 144-BPM grid locked to the track's 0.31s downbeat offset (for 0.90x–1.36x
 * rhythmic troop march surges).
 */
export function computeSyncFromSamples(
  timeDomain: Float32Array,
  freqBins: Uint8Array,
  sampleRate: number,
  fftSize: number,
  trackTimeSec: number,
  dt: number,
  prev: SyncFilterState
): { state: SyncFilterState; sync: MusicSyncState } {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
  const safeRate = sampleRate > 0 ? sampleRate : 48000;
  const safeFft = fftSize > 0 ? fftSize : 256;

  // 1. Linear time-domain RMS (avoids dB compression flattening)
  let sumSq = 0;
  for (let i = 0; i < timeDomain.length; i++) {
    const s = timeDomain[i];
    sumSq += s * s;
  }
  const rms = timeDomain.length > 0 ? Math.sqrt(sumSq / timeDomain.length) : 0;

  // 2. Low-frequency bass energy & onset flux (40–180 Hz)
  const binHz = safeRate / safeFft;
  const minBassBin = safeFft >= 1024 ? 1 : 0;
  const startBin = Math.min(
    Math.max(0, freqBins.length - 1),
    Math.max(minBassBin, Math.floor(40 / binHz))
  );
  const endBin = Math.min(freqBins.length, Math.max(startBin + 1, Math.ceil(180 / binHz)));
  let bassSum = 0;
  for (let i = startBin; i < endBin; i++) {
    bassSum += freqBins[i];
  }
  const bassCount = Math.max(1, endBin - startBin);
  const bassRaw = clamp(bassSum / (bassCount * 255), 0, 1);
  const bassFlux = Math.max(0, bassRaw - prev.prevBassRaw);
  const bassDecay = Math.exp(-safeDt * 11);
  const bassFluxImpulse = Math.max(prev.bassFluxImpulse * bassDecay, clamp(bassFlux * 4.5, 0, 1));

  // 3. Calibrated RMS envelope with slow adaptive floor/ceiling
  const rmsFloor =
    rms > 0.015 && rms < prev.rmsFloor
      ? Math.max(0.035, prev.rmsFloor + (rms - prev.rmsFloor) * (1 - Math.exp(-safeDt * 0.6)))
      : Math.max(0.035, prev.rmsFloor + (0.068 - prev.rmsFloor) * (1 - Math.exp(-safeDt * 0.04)));
  const rmsCeil =
    rms > prev.rmsCeil
      ? Math.min(0.32, prev.rmsCeil + (rms - prev.rmsCeil) * (1 - Math.exp(-safeDt * 0.8)))
      : Math.max(rmsFloor + 0.05, prev.rmsCeil + (0.172 - prev.rmsCeil) * (1 - Math.exp(-safeDt * 0.04)));

  const span = Math.max(0.045, rmsCeil - rmsFloor);
  const macroRms = prev.macroRms + (rms - prev.macroRms) * (1 - Math.exp(-safeDt * 1.6));
  const normSection = clamp((macroRms - rmsFloor) / span, 0, 1);
  const rawEnergy = clamp((rms - rmsFloor) / span, 0, 1);

  const energyRate = rawEnergy > prev.smoothedEnergy ? 11 : 3.8;
  const bassRate = bassRaw > prev.smoothedBass ? 14 : 4.5;
  const smoothedEnergy =
    prev.smoothedEnergy + (rawEnergy - prev.smoothedEnergy) * (1 - Math.exp(-safeDt * energyRate));
  const smoothedBass =
    prev.smoothedBass + (bassRaw - prev.smoothedBass) * (1 - Math.exp(-safeDt * bassRate));

  // 4. Downbeat-locked 144 BPM phase (0.31s track downbeat alignment)
  const relTime = (Number.isFinite(trackTimeSec) ? trackTimeSec : 0) - BEAT_OFFSET_SEC;
  const wrappedBeat = ((relTime % BEAT_DURATION_SEC) + BEAT_DURATION_SEC) % BEAT_DURATION_SEC;
  const beatPhase = wrappedBeat / BEAT_DURATION_SEC;
  const beatPulse = Math.pow(clamp(1 - beatPhase * 2.1, 0, 1), 2);

  // 5. Perceptible adaptive simulation tempo (0.88x–1.18x)
  const sectionTempo = 0.88 + normSection * 0.28;
  const beatBreath = (beatPulse - 0.22) * (0.015 + smoothedBass * 0.025);
  const targetTempo = clamp(sectionTempo + beatBreath, 0.88, 1.18);
  const smoothedTempoScale =
    prev.smoothedTempoScale + (targetTempo - prev.smoothedTempoScale) * (1 - Math.exp(-safeDt * 4.2));

  // 6. Lively beat-synced troop & warship march surge (0.90x–1.36x)
  const grooveDrive = clamp(beatPulse * 0.65 + bassFluxImpulse * 0.6, 0, 1);
  const targetTroop = clamp(
    0.9 + normSection * 0.06 + grooveDrive * (0.24 + smoothedBass * 0.16),
    0.9,
    1.36
  );
  const troopRate = targetTroop > prev.smoothedTroopScale ? 18 : 6.5;
  const smoothedTroopScale =
    prev.smoothedTroopScale + (targetTroop - prev.smoothedTroopScale) * (1 - Math.exp(-safeDt * troopRate));

  const nextState: SyncFilterState = {
    smoothedEnergy,
    smoothedBass,
    prevBassRaw: bassRaw,
    bassFluxImpulse,
    macroRms,
    rmsFloor,
    rmsCeil,
    smoothedTempoScale,
    smoothedTroopScale,
  };

  return {
    state: nextState,
    sync: {
      active: true,
      energy: smoothedEnergy,
      bassEnergy: smoothedBass,
      beatPhase,
      beatPulse,
      tempoScale: smoothedTempoScale,
      troopSpeedScale: smoothedTroopScale,
    },
  };
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  volume: number;
  delay?: number;
  attack?: number;
  filterFreq?: number;
  filterType?: BiquadFilterType;
}

interface NoiseOptions {
  duration: number;
  volume: number;
  delay?: number;
  attack?: number;
  filterType?: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  q?: number;
}

/**
 * Web Audio API D-minor multi-layered SFX engine + resilient MP3 music engine.
 * Uses fetch + decodeAudioData (AudioBufferSourceNode) as primary music path
 * to avoid MediaElementAudioSourceNode silence/CORS issues in WebViews and
 * Windows/Android wrappers, with direct HTMLAudioElement fallback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicAnalyser: AnalyserNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Primary music path: decoded AudioBufferSourceNode
  private musicBuffer: AudioBuffer | null = null;
  private musicBufferLoading = false;
  private musicBufferFailed = false;
  private musicBufferSource: AudioBufferSourceNode | null = null;
  private musicStartCtxTime = 0;
  private musicStartOffset = 0;
  private currentPlaybackRate = 1.0;

  // Fallback music path: direct HTMLAudioElement (not hijacked by MediaElementAudioSourceNode)
  private fallbackAudioEl: HTMLAudioElement | null = null;

  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Float32Array<ArrayBuffer> | null = null;

  private unlockListenerAttached = false;
  private hasUserGesture = false;
  private resumePromise: Promise<void> | null = null;

  private muted = false;
  private musicMuted = false;
  private masterVolume = 1;
  private lastNonZeroVolume = 1;
  private musicVolume = 1;
  private lastNonZeroMusicVolume = 1;
  private sfxVolume = 1;
  private lastNonZeroSfxVolume = 1;

  private musicRunning = false;
  private musicPaused = false;
  private musicIntensity: 0 | 1 | 2 = 0;
  private musicGen = 0;
  private stopTimer: number | null = null;

  private lastSfxTime: Record<string, number> = {};
  private syncState: SyncFilterState = createInitialSyncFilterState();
  private readonly syncOutput: MusicSyncState = {
    active: false,
    energy: 0,
    bassEnergy: 0,
    beatPhase: 0,
    beatPulse: 0,
    tempoScale: 1.0,
    troopSpeedScale: 1.0,
  };

  constructor() {
    try {
      if (typeof window !== 'undefined') {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
        this.musicMuted = window.localStorage.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
        this.masterVolume = readStoredFloat(VOLUME_STORAGE_KEY, 1);
        if (this.masterVolume > 0.001) this.lastNonZeroVolume = this.masterVolume;

        this.musicVolume = readStoredFloat(MUSIC_VOLUME_STORAGE_KEY, 1);
        if (this.musicVolume > 0.001) this.lastNonZeroMusicVolume = this.musicVolume;

        this.sfxVolume = readStoredFloat(SFX_VOLUME_STORAGE_KEY, 1);
        if (this.sfxVolume > 0.001) this.lastNonZeroSfxVolume = this.sfxVolume;

        this.attachGestureUnlock();
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getMusicVolume(): number {
    return this.musicMuted ? 0 : this.musicVolume;
  }

  public getRawMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getDiagnostics() {
    return {
      ctxState: this.ctx?.state ?? 'uninitialized',
      hasUserGesture: this.hasUserGesture,
      muted: this.muted,
      musicMuted: this.musicMuted,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      musicRunning: this.musicRunning,
      musicPaused: this.musicPaused,
      musicMode: this.musicBufferSource
        ? 'buffer'
        : this.fallbackAudioEl && !this.fallbackAudioEl.paused
          ? 'element'
          : 'idle',
      bufferLoaded: this.musicBuffer !== null,
      bufferLoading: this.musicBufferLoading,
      bufferFailed: this.musicBufferFailed,
    };
  }

  public setMasterVolume(volume: number) {
    const clamped = clamp(volume, 0, 1);
    this.masterVolume = clamped;
    if (clamped > 0.001) {
      this.lastNonZeroVolume = clamped;
    }
    this.muted = clamped <= 0.001;
    this.syncGainNodes();
    writeStorage(VOLUME_STORAGE_KEY, String(clamped));
    writeStorage(MUTE_STORAGE_KEY, this.muted ? '1' : '0');

    if (this.muted) {
      this.pauseActiveMusicNodes(false);
    } else if (this.musicRunning && !this.musicMuted) {
      this.resumeOrStartMusic();
    }
  }

  public setMusicVolume(volume: number) {
    const clamped = clamp(volume, 0, 1);
    this.musicVolume = clamped;
    if (clamped > 0.001) {
      this.lastNonZeroMusicVolume = clamped;
      this.musicMuted = false;
      if (this.muted) {
        this.muted = false;
        if (this.masterVolume <= 0.001) {
          this.masterVolume = this.lastNonZeroVolume > 0.001 ? this.lastNonZeroVolume : 1;
          writeStorage(VOLUME_STORAGE_KEY, String(this.masterVolume));
        }
        writeStorage(MUTE_STORAGE_KEY, '0');
      }
      writeStorage(MUSIC_MUTE_STORAGE_KEY, '0');
    } else {
      this.musicMuted = true;
      writeStorage(MUSIC_MUTE_STORAGE_KEY, '1');
    }
    writeStorage(MUSIC_VOLUME_STORAGE_KEY, String(clamped));
    this.syncGainNodes();
    this.applyMusicMix(0.08);

    if (this.musicMuted || this.muted) {
      this.pauseActiveMusicNodes(false);
    } else if (this.musicRunning) {
      this.resumeOrStartMusic();
    }
  }

  public setSfxVolume(volume: number) {
    const clamped = clamp(volume, 0, 1);
    this.sfxVolume = clamped;
    if (clamped > 0.001) {
      this.lastNonZeroSfxVolume = clamped;
      if (this.muted) {
        this.muted = false;
        if (this.masterVolume <= 0.001) {
          this.masterVolume = this.lastNonZeroVolume > 0.001 ? this.lastNonZeroVolume : 1;
          writeStorage(VOLUME_STORAGE_KEY, String(this.masterVolume));
        }
        writeStorage(MUTE_STORAGE_KEY, '0');
      }
    }
    writeStorage(SFX_VOLUME_STORAGE_KEY, String(clamped));
    this.syncGainNodes();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted && this.masterVolume <= 0.001) {
      this.masterVolume = this.lastNonZeroVolume > 0.001 ? this.lastNonZeroVolume : 1;
      writeStorage(VOLUME_STORAGE_KEY, String(this.masterVolume));
    }
    if (!muted && this.sfxVolume <= 0.001) {
      this.sfxVolume = this.lastNonZeroSfxVolume > 0.001 ? this.lastNonZeroSfxVolume : 1;
      writeStorage(SFX_VOLUME_STORAGE_KEY, String(this.sfxVolume));
    }
    writeStorage(MUTE_STORAGE_KEY, muted ? '1' : '0');
    this.syncGainNodes();

    if (muted) {
      this.pauseActiveMusicNodes(false);
    } else if (this.musicRunning && !this.musicMuted) {
      this.resumeOrStartMusic();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (!muted && this.musicVolume <= 0.001) {
      this.musicVolume = this.lastNonZeroMusicVolume > 0.001 ? this.lastNonZeroMusicVolume : 1;
      writeStorage(MUSIC_VOLUME_STORAGE_KEY, String(this.musicVolume));
    }
    writeStorage(MUSIC_MUTE_STORAGE_KEY, muted ? '1' : '0');
    this.syncGainNodes();
    this.applyMusicMix(0.1);

    if (muted) {
      this.pauseActiveMusicNodes(false);
    } else if (this.musicRunning && !this.muted) {
      this.resumeOrStartMusic();
    }
  }

  public toggleMusic(): boolean {
    this.setMusicMuted(!this.musicMuted);
    return this.musicMuted;
  }

  public setMusicIntensity(level: 0 | 1 | 2) {
    if (this.musicIntensity === level) return;
    this.musicIntensity = level;
    this.applyMusicMix(0.28);
  }

  public setMusicPaused(paused: boolean) {
    if (this.musicPaused === paused) return;
    this.musicPaused = paused;
    this.applyMusicMix(0.18);
  }

  public startMusic() {
    this.musicGen += 1;
    if (this.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    this.musicRunning = true;
    this.musicPaused = false;
    if (this.muted || this.musicMuted) return;

    this.resumeOrStartMusic();
  }

  public stopMusic() {
    this.musicGen += 1;
    const gen = this.musicGen;
    this.musicRunning = false;
    this.musicPaused = false;

    if (this.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0, now, 0.1);
    }

    if (typeof window !== 'undefined') {
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = null;
        if (this.musicGen !== gen || this.musicRunning) return;
        this.pauseActiveMusicNodes(true);
      }, 360);
    } else {
      this.pauseActiveMusicNodes(true);
    }
  }

  public sampleMusicSync(dt: number): MusicSyncState {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
    const bufferPlaying =
      this.musicBufferSource !== null &&
      this.musicBuffer !== null &&
      this.ctx !== null &&
      this.ctx.state === 'running';
    const fallbackPlaying =
      this.fallbackAudioEl !== null && !this.fallbackAudioEl.paused;

    const active =
      this.musicRunning &&
      !this.musicPaused &&
      !this.muted &&
      !this.musicMuted &&
      (bufferPlaying || fallbackPlaying);

    if (!active) {
      const relax = 1 - Math.exp(-safeDt * 4.5);
      const s = this.syncState;
      s.smoothedEnergy += (0 - s.smoothedEnergy) * relax;
      s.smoothedBass += (0 - s.smoothedBass) * relax;
      s.bassFluxImpulse *= Math.exp(-safeDt * 11);
      s.macroRms += (0.115 - s.macroRms) * relax;
      s.smoothedTempoScale += (1.0 - s.smoothedTempoScale) * relax;
      s.smoothedTroopScale += (1.0 - s.smoothedTroopScale) * relax;

      if (
        Math.abs(s.smoothedTempoScale - 1.0) < 0.001 &&
        Math.abs(s.smoothedTroopScale - 1.0) < 0.001 &&
        s.smoothedEnergy < 0.005
      ) {
        return NEUTRAL_SYNC;
      }
      this.syncOutput.active = false;
      this.syncOutput.energy = s.smoothedEnergy;
      this.syncOutput.bassEnergy = s.smoothedBass;
      this.syncOutput.beatPhase = 0;
      this.syncOutput.beatPulse = 0;
      this.syncOutput.tempoScale = s.smoothedTempoScale;
      this.syncOutput.troopSpeedScale = s.smoothedTroopScale;
      return this.syncOutput;
    }

    if (
      bufferPlaying &&
      this.musicAnalyser &&
      this.freqData &&
      this.timeData &&
      this.ctx &&
      this.musicBuffer
    ) {
      this.musicAnalyser.getFloatTimeDomainData(this.timeData);
      this.musicAnalyser.getByteFrequencyData(this.freqData);

      const elapsedCtx = Math.max(0, this.ctx.currentTime - this.musicStartCtxTime);
      const trackTimeSec =
        (this.musicStartOffset + elapsedCtx * this.currentPlaybackRate) %
        Math.max(0.01, this.musicBuffer.duration);

      const { state, sync } = computeSyncFromSamples(
        this.timeData,
        this.freqData,
        this.ctx.sampleRate,
        this.musicAnalyser.fftSize,
        trackTimeSec,
        safeDt,
        this.syncState
      );
      this.syncState = state;
      return sync;
    }

    // Fallback rhythmic beat pulse when playing via direct HTMLAudioElement
    const trackTimeSec = this.fallbackAudioEl?.currentTime || 0;
    const relTime = trackTimeSec - BEAT_OFFSET_SEC;
    const wrappedBeat = ((relTime % BEAT_DURATION_SEC) + BEAT_DURATION_SEC) % BEAT_DURATION_SEC;
    const beatPhase = wrappedBeat / BEAT_DURATION_SEC;
    const beatPulse = Math.pow(clamp(1 - beatPhase * 2.1, 0, 1), 2);
    this.syncOutput.active = true;
    this.syncOutput.energy = 0.45;
    this.syncOutput.bassEnergy = beatPulse * 0.6;
    this.syncOutput.beatPhase = beatPhase;
    this.syncOutput.beatPulse = beatPulse;
    this.syncOutput.tempoScale = 1.0 + beatPulse * 0.04;
    this.syncOutput.troopSpeedScale = 1.0 + beatPulse * 0.16;
    return this.syncOutput;
  }

  private getTargetMusicGain(): number {
    if (this.muted || this.musicMuted || !this.musicRunning) return 0;
    const base = this.musicPaused ? 0.16 : INTENSITY_PROFILES[this.musicIntensity].gain;
    return base * this.musicVolume;
  }

  private syncGainNodes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        now,
        0.025
      );
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : this.sfxVolume,
        now,
        0.02
      );
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.getTargetMusicGain(), now, 0.04);
    }
    if (this.fallbackAudioEl) {
      this.fallbackAudioEl.volume = clamp(
        this.masterVolume * this.getTargetMusicGain(),
        0,
        1
      );
    }
  }

  private applyMusicMix(timeConstant: number) {
    const profile = INTENSITY_PROFILES[this.musicIntensity];
    const targetRate = this.musicPaused ? 0.97 : profile.playbackRate;
    this.currentPlaybackRate = targetRate;

    if (this.musicBufferSource && this.ctx) {
      this.musicBufferSource.playbackRate.setTargetAtTime(
        targetRate,
        this.ctx.currentTime,
        timeConstant
      );
    }
    if (this.fallbackAudioEl) {
      if (Math.abs(this.fallbackAudioEl.playbackRate - targetRate) > 0.002) {
        this.fallbackAudioEl.playbackRate = targetRate;
      }
      this.fallbackAudioEl.volume = clamp(
        this.masterVolume * this.getTargetMusicGain(),
        0,
        1
      );
    }
    if (!this.ctx || !this.musicGain || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = this.getTargetMusicGain();
    const targetFreq = this.musicPaused ? 520 : profile.cutoffHz;
    this.musicGain.gain.setTargetAtTime(targetGain, now, timeConstant);
    this.musicFilter.frequency.setTargetAtTime(targetFreq, now, timeConstant);
  }

  private attachGestureUnlock() {
    if (this.unlockListenerAttached || typeof window === 'undefined') return;
    this.unlockListenerAttached = true;

    const unlock = () => {
      this.hasUserGesture = true;
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        this.resumeContext().then(() => {
          if (this.musicRunning && !this.muted && !this.musicMuted) {
            this.resumeOrStartMusic();
          }
          if (this.ctx?.state === 'running') {
            detach();
          }
        });
      } else {
        if (this.musicRunning && !this.muted && !this.musicMuted) {
          this.resumeOrStartMusic();
        }
        if (ctx && ctx.state === 'running') {
          detach();
        }
      }
    };

    const detach = () => {
      if (!this.unlockListenerAttached) return;
      this.unlockListenerAttached = false;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('mousedown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('click', unlock, true);
    };

    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('mousedown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('click', unlock, { capture: true, passive: true });
  }

  private resumeContext(): Promise<void> {
    if (!this.ctx) return Promise.resolve();
    if (this.ctx.state === 'running') return Promise.resolve();
    if (this.resumePromise) return this.resumePromise;
    this.resumePromise = this.ctx
      .resume()
      .catch(() => {})
      .finally(() => {
        this.resumePromise = null;
      });
    return this.resumePromise;
  }

  private ensureMusicNodes(ctx: AudioContext) {
    if (!this.masterGain || !this.compressor) return;
    if (!this.musicFilter) {
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = INTENSITY_PROFILES[this.musicIntensity].cutoffHz;
      this.musicFilter.Q.value = 0.7;

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0;

      this.musicAnalyser = ctx.createAnalyser();
      this.musicAnalyser.fftSize = 1024;
      this.musicAnalyser.smoothingTimeConstant = 0.72;
      this.freqData = new Uint8Array(this.musicAnalyser.frequencyBinCount);
      this.timeData = new Float32Array(this.musicAnalyser.fftSize);

      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.compressor);
    }
  }

  private loadMusicBuffer() {
    if (this.musicBuffer || this.musicBufferLoading || this.musicBufferFailed) return;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicBufferLoading = true;
    const url = resolveMusicTrackUrl();
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.musicBuffer = decoded;
        this.musicBufferLoading = false;
        if (this.musicRunning && !this.muted && !this.musicMuted) {
          // Stop fallback element if it had started while buffer was downloading
          if (this.fallbackAudioEl && !this.fallbackAudioEl.paused) {
            this.musicStartOffset = this.fallbackAudioEl.currentTime % Math.max(0.01, decoded.duration);
            this.fallbackAudioEl.pause();
          }
          this.resumeOrStartMusic();
        }
      })
      .catch(() => {
        this.musicBufferLoading = false;
        this.musicBufferFailed = true;
        if (this.musicRunning && !this.muted && !this.musicMuted) {
          this.startFallbackElement();
        }
      });
  }

  private startBufferPlayback(ctx: AudioContext) {
    if (!this.musicBuffer || this.musicBufferSource) return;
    this.ensureMusicNodes(ctx);
    if (!this.musicFilter || !this.musicAnalyser || !this.musicGain) return;

    const src = ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.loop = true;
    const profile = INTENSITY_PROFILES[this.musicIntensity];
    const rate = this.musicPaused ? 0.97 : profile.playbackRate;
    this.currentPlaybackRate = rate;
    src.playbackRate.value = rate;

    src.connect(this.musicAnalyser);
    src.connect(this.musicFilter);

    const offset =
      this.musicBuffer.duration > 0
        ? ((this.musicStartOffset % this.musicBuffer.duration) + this.musicBuffer.duration) %
          this.musicBuffer.duration
        : 0;
    this.musicStartCtxTime = ctx.currentTime;
    this.musicStartOffset = offset;
    src.start(0, offset);
    this.musicBufferSource = src;

    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(Math.max(0.001, this.musicGain.gain.value), now);
    this.applyMusicMix(0.35);
  }

  private startFallbackElement() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (this.muted || this.musicMuted || !this.musicRunning) return;

    if (!this.fallbackAudioEl) {
      const el = new Audio(resolveMusicTrackUrl());
      el.loop = true;
      el.preload = 'auto';
      this.fallbackAudioEl = el;
    }

    this.fallbackAudioEl.volume = clamp(
      this.masterVolume * this.getTargetMusicGain(),
      0,
      1
    );
    this.fallbackAudioEl.playbackRate = this.musicPaused
      ? 0.97
      : INTENSITY_PROFILES[this.musicIntensity].playbackRate;

    const p = this.fallbackAudioEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        this.attachGestureUnlock();
      });
    }
  }

  private pauseActiveMusicNodes(resetPosition: boolean) {
    if (this.musicBufferSource && this.ctx) {
      if (!resetPosition && this.musicBuffer && this.musicBuffer.duration > 0) {
        const elapsed = Math.max(0, this.ctx.currentTime - this.musicStartCtxTime);
        this.musicStartOffset =
          (this.musicStartOffset + elapsed * this.currentPlaybackRate) %
          this.musicBuffer.duration;
      } else if (resetPosition) {
        this.musicStartOffset = 0;
      }
      try {
        this.musicBufferSource.stop();
        this.musicBufferSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.musicBufferSource = null;
    } else if (resetPosition) {
      this.musicStartOffset = 0;
    }

    if (this.fallbackAudioEl) {
      if (!this.fallbackAudioEl.paused) {
        this.fallbackAudioEl.pause();
      }
      if (resetPosition) {
        try {
          this.fallbackAudioEl.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
    }
  }

  private resumeOrStartMusic() {
    if (!this.musicRunning || this.muted || this.musicMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) {
      this.startFallbackElement();
      return;
    }
    this.ensureMusicNodes(ctx);

    if (ctx.state === 'suspended') {
      this.attachGestureUnlock();
      if (this.hasUserGesture) {
        this.resumeContext().then(() => {
          if (this.musicRunning && !this.muted && !this.musicMuted && this.ctx?.state === 'running') {
            this.resumeOrStartMusic();
          }
        });
      }
      // Still begin downloading/decoding buffer while waiting for resume
      this.loadMusicBuffer();
      return;
    }

    if (this.musicBuffer) {
      this.startBufferPlayback(ctx);
      return;
    }

    if (this.musicBufferFailed) {
      this.startFallbackElement();
      return;
    }

    this.loadMusicBuffer();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;

        this.sfxGain.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.ctx.addEventListener('statechange', () => {
          if (this.ctx && this.ctx.state !== 'running') {
            this.attachGestureUnlock();
          }
        });
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.attachGestureUnlock();
      const canActivate =
        this.hasUserGesture ||
        (typeof navigator !== 'undefined' &&
          'userActivation' in navigator &&
          navigator.userActivation.isActive);
      if (canActivate) {
        this.hasUserGesture = true;
        this.resumeContext();
      }
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Slightly warm noise profile for richer drums/wind/water
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.72 + last * 0.55;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private canScheduleSfx(): boolean {
    if (this.muted || this.sfxVolume <= 0.001) return false;
    if (typeof window === 'undefined') return false;
    if (typeof navigator !== 'undefined' && 'userActivation' in navigator && navigator.userActivation.isActive) {
      this.hasUserGesture = true;
    }
    return true;
  }

  private runWithRunningContext(fn: (ctx: AudioContext) => void) {
    if (!this.canScheduleSfx()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    if (ctx.state === 'running') {
      fn(ctx);
      return;
    }

    // Do not buffer SFX before any user gesture (e.g. ?autostart=1 simulations)
    if (!this.hasUserGesture) {
      return;
    }

    const requestedAt = performance.now();
    this.resumeContext().then(() => {
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.muted &&
        this.sfxVolume > 0.001 &&
        performance.now() - requestedAt < 220
      ) {
        fn(this.ctx);
      }
    });
  }

  private scheduleTone(ctx: AudioContext, opts: ToneOptions) {
    if (!this.sfxGain) return;
    const delay = opts.delay ?? 0;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const attack = opts.attack ?? 0.008;

    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), now);
    if (opts.endFreq !== undefined && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.volume), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + opts.duration + 0.03);
  }

  private scheduleNoise(ctx: AudioContext, opts: NoiseOptions) {
    if (!this.sfxGain) return;
    const delay = opts.delay ?? 0;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.value = opts.q ?? 1.2;
    filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), now);
    if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + opts.duration);
    }

    const gain = ctx.createGain();
    const attack = opts.attack ?? 0.006;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.volume), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + opts.duration + 0.03);
  }

  private scheduleDrumHit(ctx: AudioContext, freqStart: number, duration: number, volume: number, delay = 0) {
    this.scheduleTone(ctx, {
      freq: freqStart,
      endFreq: Math.max(32, freqStart * 0.42),
      duration,
      type: 'sine',
      volume,
      delay,
      attack: 0.004,
    });
    this.scheduleNoise(ctx, {
      duration: Math.min(0.09, duration * 0.65),
      volume: volume * 0.45,
      delay,
      attack: 0.003,
      filterType: 'bandpass',
      freqStart: freqStart * 4.5,
      freqEnd: freqStart * 1.4,
      q: 1.0,
    });
  }

  private throttle(key: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastSfxTime[key] ?? -Infinity;
    if (now - prev < minIntervalMs) return false;
    this.lastSfxTime[key] = now;
    return true;
  }

  // ========================
  // UI & Navigation Sounds
  // ========================

  public playSelect() {
    this.runWithRunningContext((ctx) => {
      this.scheduleTone(ctx, { freq: D_MINOR.D5, endFreq: D_MINOR.F5, duration: 0.065, type: 'triangle', volume: 0.08 });
      this.scheduleNoise(ctx, { duration: 0.022, volume: 0.035, filterType: 'highpass', freqStart: 2400 });
    });
  }

  public playDeselect() {
    this.runWithRunningContext((ctx) => {
      this.scheduleTone(ctx, { freq: D_MINOR.F5, endFreq: D_MINOR.D5, duration: 0.055, type: 'triangle', volume: 0.055 });
    });
  }

  public playRatioTick(stepIndex: number) {
    this.runWithRunningContext((ctx) => {
      const freq = RATIO_SCALE[Math.max(0, Math.min(RATIO_SCALE.length - 1, stepIndex))];
      this.scheduleTone(ctx, { freq, duration: 0.05, type: 'triangle', volume: 0.065 });
      this.scheduleNoise(ctx, { duration: 0.018, volume: 0.025, filterType: 'bandpass', freqStart: freq * 2.2, q: 2.5 });
    });
  }

  public playSpeedChange(speedIndex: number) {
    this.runWithRunningContext((ctx) => {
      const base = [D_MINOR.D4, D_MINOR.A4, D_MINOR.D5][clamp(speedIndex, 0, 2)];
      this.scheduleTone(ctx, { freq: base, endFreq: base * 1.25, duration: 0.075, type: 'triangle', volume: 0.075 });
      this.scheduleNoise(ctx, { duration: 0.03, volume: 0.03, filterType: 'highpass', freqStart: 3000 });
    });
  }

  public playZoom(direction: 'in' | 'out' | 'reset') {
    if (!this.throttle('zoom', 70)) return;
    this.runWithRunningContext((ctx) => {
      if (direction === 'in') {
        this.scheduleTone(ctx, { freq: D_MINOR.A4, endFreq: D_MINOR.D5, duration: 0.07, type: 'sine', volume: 0.045 });
        this.scheduleNoise(ctx, { duration: 0.06, volume: 0.025, filterType: 'bandpass', freqStart: 900, freqEnd: 2200, q: 1.8 });
      } else if (direction === 'out') {
        this.scheduleTone(ctx, { freq: D_MINOR.D5, endFreq: D_MINOR.A4, duration: 0.07, type: 'sine', volume: 0.045 });
        this.scheduleNoise(ctx, { duration: 0.06, volume: 0.025, filterType: 'bandpass', freqStart: 2000, freqEnd: 850, q: 1.8 });
      } else {
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.06, type: 'triangle', volume: 0.05 });
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.08, type: 'sine', volume: 0.04, delay: 0.04 });
      }
    });
  }

  public playModalToggle(open: boolean) {
    this.runWithRunningContext((ctx) => {
      this.scheduleNoise(ctx, {
        duration: 0.09,
        volume: 0.045,
        filterType: 'bandpass',
        freqStart: open ? 700 : 1400,
        freqEnd: open ? 1600 : 650,
        q: 1.4,
      });
      this.scheduleTone(ctx, {
        freq: open ? D_MINOR.D4 : D_MINOR.A4,
        endFreq: open ? D_MINOR.A4 : D_MINOR.D4,
        duration: 0.09,
        type: 'triangle',
        volume: 0.055,
      });
    });
  }

  public playError() {
    this.runWithRunningContext((ctx) => {
      this.scheduleTone(ctx, {
        freq: D_MINOR.F4,
        endFreq: D_MINOR.D4,
        duration: 0.14,
        type: 'sawtooth',
        volume: 0.06,
        filterFreq: 1100,
      });
      this.scheduleTone(ctx, { freq: D_MINOR.A2, endFreq: D_MINOR.D2, duration: 0.12, type: 'triangle', volume: 0.08 });
    });
  }

  // ========================
  // Troop & Supply Actions
  // ========================

  public playDispatch() {
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 145, 0.12, 0.12, 0);
      this.scheduleTone(ctx, { freq: D_MINOR.D4, endFreq: D_MINOR.F4, duration: 0.075, type: 'triangle', volume: 0.075, delay: 0.025 });
      this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.09, type: 'triangle', volume: 0.055, delay: 0.055 });
    });
  }

  public playNavalLaunch() {
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 120, 0.15, 0.1, 0);
      this.scheduleNoise(ctx, {
        duration: 0.24,
        volume: 0.075,
        delay: 0.03,
        filterType: 'bandpass',
        freqStart: 420,
        freqEnd: 1500,
        q: 0.9,
      });
      this.scheduleTone(ctx, { freq: D_MINOR.A3, endFreq: D_MINOR.D4, duration: 0.22, type: 'sine', volume: 0.085, delay: 0.05 });
    });
  }

  public playRally() {
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 130, 0.13, 0.1, 0);
      this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.08, type: 'triangle', volume: 0.09, delay: 0 });
      this.scheduleTone(ctx, { freq: D_MINOR.F4, duration: 0.09, type: 'triangle', volume: 0.095, delay: 0.065 });
      this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.1, type: 'triangle', volume: 0.1, delay: 0.13 });
      this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.2, type: 'sawtooth', volume: 0.06, delay: 0.19, filterFreq: 1900 });
    });
  }

  public playSupplySet(active: boolean) {
    this.runWithRunningContext((ctx) => {
      if (active) {
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.075, type: 'triangle', volume: 0.07, delay: 0 });
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.085, type: 'triangle', volume: 0.075, delay: 0.06 });
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.14, type: 'sine', volume: 0.08, delay: 0.12 });
      } else {
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.07, type: 'triangle', volume: 0.065, delay: 0 });
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.11, type: 'triangle', volume: 0.065, delay: 0.06 });
      }
    });
  }

  public playReinforce() {
    if (!this.throttle('reinforce', 240)) return;
    this.runWithRunningContext((ctx) => {
      this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.09, type: 'sine', volume: 0.055, delay: 0 });
      this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.13, type: 'triangle', volume: 0.055, delay: 0.04 });
    });
  }

  // ========================
  // Building-Specific Sounds
  // ========================

  public playBuild(typeOrLevel: BuildingType | number = 'barracks', level = 1) {
    const type: BuildingType = typeof typeOrLevel === 'string' ? typeOrLevel : 'barracks';
    const lvl = typeof typeOrLevel === 'number' ? typeOrLevel : level;
    const levelBoost = clamp(lvl - 1, 0, 2) * 0.06;

    this.runWithRunningContext((ctx) => {
      if (type === 'barracks') {
        // Snappy marching snare cadence + bugle triad
        this.scheduleDrumHit(ctx, 160, 0.08, 0.09, 0);
        this.scheduleDrumHit(ctx, 175, 0.09, 0.09, 0.085);
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.08, type: 'triangle', volume: 0.08, delay: 0 });
        this.scheduleTone(ctx, { freq: D_MINOR.F4, duration: 0.08, type: 'triangle', volume: 0.085, delay: 0.07 });
        this.scheduleTone(ctx, {
          freq: lvl >= 3 ? D_MINOR.D5 : D_MINOR.A4,
          duration: 0.18 + levelBoost,
          type: 'triangle',
          volume: 0.095,
          delay: 0.14,
        });
      } else if (type === 'tower') {
        // Heavy stone block thud + fortified brass fifth
        this.scheduleDrumHit(ctx, 110, 0.14, 0.13, 0);
        this.scheduleNoise(ctx, { duration: 0.12, volume: 0.07, delay: 0.02, filterType: 'lowpass', freqStart: 950, freqEnd: 280 });
        this.scheduleTone(ctx, { freq: D_MINOR.A3, duration: 0.1, type: 'triangle', volume: 0.085, delay: 0.06 });
        this.scheduleTone(ctx, {
          freq: lvl >= 3 ? D_MINOR.A4 : D_MINOR.D4,
          duration: 0.2 + levelBoost,
          type: 'triangle',
          volume: 0.09,
          delay: 0.13,
        });
      } else if (type === 'mine') {
        // Pickaxe metallic clink + golden coin shimmer
        this.scheduleTone(ctx, { freq: 1480, endFreq: 1320, duration: 0.065, type: 'sine', volume: 0.065, delay: 0, attack: 0.003 });
        this.scheduleNoise(ctx, { duration: 0.04, volume: 0.05, delay: 0, filterType: 'highpass', freqStart: 3200 });
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.09, type: 'triangle', volume: 0.07, delay: 0.07 });
        this.scheduleTone(ctx, { freq: D_MINOR.F5, duration: 0.1, type: 'sine', volume: 0.07, delay: 0.12 });
        this.scheduleTone(ctx, {
          freq: lvl >= 2 ? D_MINOR.A5 : D_MINOR.D5,
          duration: 0.18 + levelBoost,
          type: 'sine',
          volume: 0.075,
          delay: 0.17,
        });
      } else if (type === 'forge') {
        // Heavy hammer-on-anvil ring + steam quench hiss
        this.scheduleDrumHit(ctx, 140, 0.11, 0.11, 0);
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.22, type: 'triangle', volume: 0.085, delay: 0.01, attack: 0.002 });
        this.scheduleTone(ctx, { freq: D_MINOR.E5 * 1.41, duration: 0.18, type: 'sine', volume: 0.05, delay: 0.01, attack: 0.002 });
        this.scheduleNoise(ctx, {
          duration: 0.18,
          volume: 0.055,
          delay: 0.12,
          filterType: 'bandpass',
          freqStart: 3600,
          freqEnd: 1800,
          q: 1.5,
        });
        if (lvl >= 2) {
          this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.16, type: 'triangle', volume: 0.075, delay: 0.15 });
        }
      } else {
        // Port: wooden dock thump + ocean surf splash + harbor horn
        this.scheduleDrumHit(ctx, 125, 0.11, 0.095, 0);
        this.scheduleNoise(ctx, {
          duration: 0.22,
          volume: 0.07,
          delay: 0.03,
          filterType: 'bandpass',
          freqStart: 450,
          freqEnd: 1350,
          q: 0.85,
        });
        this.scheduleTone(ctx, { freq: D_MINOR.A3, endFreq: D_MINOR.D4, duration: 0.18, type: 'sine', volume: 0.08, delay: 0.06 });
        this.scheduleTone(ctx, {
          freq: lvl >= 3 ? D_MINOR.A4 : D_MINOR.F4,
          duration: 0.2 + levelBoost,
          type: 'triangle',
          volume: 0.08,
          delay: 0.15,
        });
      }
    });
  }

  // ========================
  // Commander Power Sounds
  // ========================

  public playPower(power: PowerType = 'mobilize') {
    this.runWithRunningContext((ctx) => {
      if (power === 'mobilize') {
        // War horn + marching bass drum
        this.scheduleDrumHit(ctx, 125, 0.16, 0.13, 0);
        this.scheduleTone(ctx, { freq: D_MINOR.D3, endFreq: D_MINOR.A3, duration: 0.18, type: 'sawtooth', volume: 0.06, delay: 0.02, filterFreq: 1200 });
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.12, type: 'triangle', volume: 0.09, delay: 0.08 });
        this.scheduleTone(ctx, { freq: D_MINOR.F4, duration: 0.12, type: 'triangle', volume: 0.09, delay: 0.15 });
        this.scheduleTone(ctx, { freq: D_MINOR.A4, endFreq: D_MINOR.D5, duration: 0.24, type: 'triangle', volume: 0.1, delay: 0.22 });
      } else if (power === 'blitz') {
        // Wind/lightning surge + rapid rising arpeggio
        this.scheduleNoise(ctx, {
          duration: 0.28,
          volume: 0.08,
          delay: 0,
          filterType: 'bandpass',
          freqStart: 600,
          freqEnd: 3400,
          q: 1.4,
        });
        const notes = [D_MINOR.D4, D_MINOR.F4, D_MINOR.A4, D_MINOR.D5, D_MINOR.F5];
        notes.forEach((n, idx) => {
          this.scheduleTone(ctx, {
            freq: n,
            endFreq: idx === notes.length - 1 ? D_MINOR.A5 : n,
            duration: idx === notes.length - 1 ? 0.22 : 0.07,
            type: 'sawtooth',
            volume: 0.065,
            delay: idx * 0.045,
            filterFreq: 2600,
          });
        });
      } else {
        // Royal Shield: resonant gong + shimmering protective crystal chord
        this.scheduleDrumHit(ctx, 105, 0.22, 0.12, 0);
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.34, type: 'sine', volume: 0.085, delay: 0.02 });
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.32, type: 'triangle', volume: 0.075, delay: 0.05 });
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.3, type: 'sine', volume: 0.07, delay: 0.08 });
        this.scheduleTone(ctx, { freq: D_MINOR.E5, duration: 0.26, type: 'sine', volume: 0.05, delay: 0.11 });
      }
    });
  }

  // ========================
  // Combat, Skirmish & Map Events
  // ========================

  public playClash(isNaval = false) {
    if (!this.throttle('clash', 110)) return;
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 140, 0.11, 0.095, 0);
      // Metallic steel blade impact
      this.scheduleTone(ctx, { freq: D_MINOR.A5, endFreq: D_MINOR.D5, duration: 0.075, type: 'triangle', volume: 0.06, delay: 0.01 });
      this.scheduleNoise(ctx, {
        duration: isNaval ? 0.14 : 0.07,
        volume: 0.065,
        delay: 0.005,
        filterType: isNaval ? 'bandpass' : 'highpass',
        freqStart: isNaval ? 1100 : 2200,
        freqEnd: isNaval ? 500 : 1200,
      });
    });
  }

  public playSkirmishStart(playerInvolved = true) {
    if (!this.throttle('skirmish_start', 150)) return;
    this.runWithRunningContext((ctx) => {
      const vol = playerInvolved ? 1 : 0.55;
      // Crossed swords metallic ring + quick drum snap
      this.scheduleTone(ctx, { freq: 1180, endFreq: 760, duration: 0.09, type: 'triangle', volume: 0.055 * vol, attack: 0.002 });
      this.scheduleTone(ctx, { freq: 1680, endFreq: 1240, duration: 0.08, type: 'sine', volume: 0.045 * vol, delay: 0.015, attack: 0.002 });
      this.scheduleNoise(ctx, { duration: 0.06, volume: 0.055 * vol, filterType: 'highpass', freqStart: 2800 });
      this.scheduleDrumHit(ctx, 155, 0.09, 0.08 * vol, 0.02);
    });
  }

  public playSkirmishEnd(wonByPlayer = true) {
    if (!this.throttle('skirmish_end', 180)) return;
    this.runWithRunningContext((ctx) => {
      if (wonByPlayer) {
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.07, type: 'triangle', volume: 0.06, delay: 0 });
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.12, type: 'triangle', volume: 0.065, delay: 0.05 });
      } else {
        this.scheduleTone(ctx, { freq: D_MINOR.F4, endFreq: D_MINOR.D4, duration: 0.1, type: 'triangle', volume: 0.045 });
      }
    });
  }

  public playTowerBlock() {
    if (!this.throttle('tower_block', 160)) return;
    this.runWithRunningContext((ctx) => {
      // Bowstring twang + arrow whistle + stone deflect
      this.scheduleTone(ctx, { freq: D_MINOR.A4, endFreq: D_MINOR.D5, duration: 0.085, type: 'triangle', volume: 0.075 });
      this.scheduleNoise(ctx, {
        duration: 0.05,
        volume: 0.045,
        delay: 0.01,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 1400,
        q: 2.2,
      });
    });
  }

  public playCapture(byPlayer: boolean, lostPlayerCastle = false, isSacredCitadel = false) {
    this.runWithRunningContext((ctx) => {
      if (byPlayer) {
        this.scheduleDrumHit(ctx, 130, 0.18, 0.14, 0);
        this.scheduleTone(ctx, { freq: D_MINOR.D4, duration: 0.09, type: 'triangle', volume: 0.1, delay: 0 });
        this.scheduleTone(ctx, { freq: D_MINOR.F4, duration: 0.09, type: 'triangle', volume: 0.1, delay: 0.075 });
        this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.1, type: 'triangle', volume: 0.105, delay: 0.15 });
        this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.28, type: 'triangle', volume: 0.12, delay: 0.225 });
        if (isSacredCitadel) {
          this.scheduleTone(ctx, { freq: D_MINOR.A5, duration: 0.36, type: 'sine', volume: 0.08, delay: 0.24 });
          this.scheduleTone(ctx, { freq: D_MINOR.F5, duration: 0.32, type: 'sine', volume: 0.065, delay: 0.28 });
        }
      } else if (lostPlayerCastle) {
        // Urgent warning drum + descending alarm when player loses a castle
        this.scheduleDrumHit(ctx, 110, 0.16, 0.12, 0);
        this.scheduleTone(ctx, { freq: D_MINOR.F4, endFreq: D_MINOR.D4, duration: 0.16, type: 'sawtooth', volume: 0.075, delay: 0.02, filterFreq: 1400 });
        this.scheduleTone(ctx, { freq: D_MINOR.D4, endFreq: D_MINOR.A3, duration: 0.22, type: 'sawtooth', volume: 0.07, delay: 0.15, filterFreq: 1100 });
      } else {
        if (!this.throttle('enemy_capture', 280)) return;
        this.scheduleTone(ctx, { freq: D_MINOR.F4, endFreq: D_MINOR.D4, duration: 0.18, type: 'triangle', volume: 0.05 });
      }
    });
  }

  public playVictory() {
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 120, 0.2, 0.14, 0);
      this.scheduleDrumHit(ctx, 130, 0.24, 0.14, 0.44);
      const notes = [D_MINOR.D4, D_MINOR.F4, D_MINOR.A4, D_MINOR.D5, D_MINOR.Fs5];
      notes.forEach((n, idx) => {
        const isLast = idx === notes.length - 1;
        this.scheduleTone(ctx, {
          freq: n,
          duration: isLast ? 0.55 : 0.15,
          type: 'triangle',
          volume: isLast ? 0.125 : 0.105,
          delay: idx * 0.11,
        });
      });
      // Heroic D-major triumph chord shimmer on final beat
      this.scheduleTone(ctx, { freq: D_MINOR.A4, duration: 0.55, type: 'sine', volume: 0.075, delay: 0.44 });
      this.scheduleTone(ctx, { freq: D_MINOR.D5, duration: 0.58, type: 'sine', volume: 0.075, delay: 0.44 });
    });
  }

  public playDefeat() {
    this.runWithRunningContext((ctx) => {
      this.scheduleDrumHit(ctx, 95, 0.24, 0.12, 0);
      const notes = [D_MINOR.F4, D_MINOR.E4, D_MINOR.D4, D_MINOR.A3, D_MINOR.D3];
      notes.forEach((n, idx) => {
        const isLast = idx === notes.length - 1;
        this.scheduleTone(ctx, {
          freq: n,
          endFreq: n * 0.96,
          duration: isLast ? 0.45 : 0.22,
          type: 'sawtooth',
          volume: isLast ? 0.075 : 0.065,
          delay: idx * 0.16,
          filterFreq: 1200,
        });
      });
    });
  }
}

export const soundEngine = new SoundEngine();
