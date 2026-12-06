import {AudioPlaybackState} from '../types/domain';
import {eventBus} from './EventBus';
import {offlineStore} from './OfflineStore';

const KEY_FREQUENCIES: Record<string, number[]> = {
  C: [130.81, 196.0, 261.63, 329.63],
  D: [146.83, 220.0, 293.66, 369.99],
  E: [164.81, 246.94, 329.63, 415.3],
  F: [174.61, 261.63, 349.23, 440.0],
  G: [196.0, 293.66, 392.0, 493.88],
  A: [220.0, 329.63, 440.0, 554.37],
  Bb: [116.54, 174.61, 233.08, 293.66],
};

/**
 * Low-latency Web Audio engine supporting concurrent streams:
 * - Deck A & Deck B: Dual-deck crossfading hymn playback
 * - Stream C: Synthesized multi-oscillator sanctuary ambient pad
 * - Stream D: Gentle liturgical chime cue
 */
class ConcurrentAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;

  private deckAEl: HTMLAudioElement | null = null;
  private deckBEl: HTMLAudioElement | null = null;
  private deckAGain: GainNode | null = null;
  private deckBGain: GainNode | null = null;
  private deckAUrl: string | null = null;
  private deckBUrl: string | null = null;

  // Ambient Pad Stream C
  private padGain: GainNode | null = null;
  private padOscillators: OscillatorNode[] = [];
  private padDuckFactor = 1.0;

  private tickRaf: number | null = null;
  private state: AudioPlaybackState = {
    activeHymnNumber: null,
    activeTrackId: null,
    activeDeck: 'A',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.85,
    padEnabled: false,
    padKey: 'C',
    padVolume: 0.25,
    eqBassDb: 0,
    eqTrebleDb: 0,
    crossfadeSec: 2.0,
    concurrentStreamsCount: 0,
  };

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      this.ctx = new AudioCtx({latencyHint: 'interactive'});

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 180;
      this.bassFilter.gain.value = this.state.eqBassDb;

      this.trebleFilter = this.ctx.createBiquadFilter();
      this.trebleFilter.type = 'highshelf';
      this.trebleFilter.frequency.value = 4200;
      this.trebleFilter.gain.value = this.state.eqTrebleDb;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.state.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.82;

      this.bassFilter.connect(this.trebleFilter);
      this.trebleFilter.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Setup Dual Decks A & B
      this.deckAEl = new Audio();
      this.deckAEl.crossOrigin = 'anonymous';
      this.deckAEl.preload = 'auto';

      this.deckBEl = new Audio();
      this.deckBEl.crossOrigin = 'anonymous';
      this.deckBEl.preload = 'auto';

      const srcA = this.ctx.createMediaElementSource(this.deckAEl);
      const srcB = this.ctx.createMediaElementSource(this.deckBEl);
      this.deckAGain = this.ctx.createGain();
      this.deckBGain = this.ctx.createGain();
      this.deckAGain.gain.value = 1;
      this.deckBGain.gain.value = 0;

      srcA.connect(this.deckAGain);
      srcB.connect(this.deckBGain);
      this.deckAGain.connect(this.bassFilter);
      this.deckBGain.connect(this.bassFilter);

      // Setup Pad Gain (Stream C)
      this.padGain = this.ctx.createGain();
      this.padGain.gain.value = 0;
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 720;
      this.padGain.connect(padFilter);
      padFilter.connect(this.masterGain);

      this.deckAEl.addEventListener('ended', () => {
        if (this.state.activeDeck === 'A') {
          this.updateState({isPlaying: false, currentTime: 0});
        }
      });
      this.deckBEl.addEventListener('ended', () => {
        if (this.state.activeDeck === 'B') {
          this.updateState({isPlaying: false, currentTime: 0});
        }
      });
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getActiveElement(): HTMLAudioElement | null {
    return this.state.activeDeck === 'A' ? this.deckAEl : this.deckBEl;
  }

  private updateConcurrentCount(): number {
    let count = 0;
    if (this.deckAEl && !this.deckAEl.paused) count++;
    if (this.deckBEl && !this.deckBEl.paused) count++;
    if (this.state.padEnabled) count++;
    return count;
  }

  private updateState(partial: Partial<AudioPlaybackState>): void {
    this.state = {
      ...this.state,
      ...partial,
      concurrentStreamsCount: this.updateConcurrentCount(),
    };
    eventBus.emit('audio:state', this.state);
  }

  getState(): AudioPlaybackState {
    return this.state;
  }

  getSpectrumData(target: Uint8Array): void {
    if (!this.analyser) {
      target.fill(0);
      return;
    }
    this.analyser.getByteFrequencyData(target as Uint8Array<ArrayBuffer>);
  }

  async playLocalTrack(trackId: string, hymnNumber: number | null): Promise<boolean> {
    const blob = await offlineStore.getAudioBlob(trackId);
    if (!blob) return false;
    const ctx = this.ensureContext();

    // Crossfade to opposite deck for glitch-free concurrent switching
    const nextDeck: 'A' | 'B' = this.state.activeDeck === 'A' ? 'B' : 'A';
    const nextEl = nextDeck === 'A' ? this.deckAEl! : this.deckBEl!;
    const prevEl = nextDeck === 'A' ? this.deckBEl! : this.deckAEl!;
    const nextGain = nextDeck === 'A' ? this.deckAGain! : this.deckBGain!;
    const prevGain = nextDeck === 'A' ? this.deckBGain! : this.deckAGain!;

    const objectUrl = URL.createObjectURL(blob);
    if (nextDeck === 'A' && this.deckAUrl) URL.revokeObjectURL(this.deckAUrl);
    if (nextDeck === 'B' && this.deckBUrl) URL.revokeObjectURL(this.deckBUrl);
    if (nextDeck === 'A') this.deckAUrl = objectUrl;
    else this.deckBUrl = objectUrl;

    nextEl.src = objectUrl;
    nextEl.currentTime = 0;

    const now = ctx.currentTime;
    const fade = prevEl.paused ? 0.05 : Math.max(0.1, this.state.crossfadeSec);

    nextGain.gain.cancelScheduledValues(now);
    nextGain.gain.setValueAtTime(0.001, now);
    nextGain.gain.exponentialRampToValueAtTime(1.0, now + fade);

    prevGain.gain.cancelScheduledValues(now);
    prevGain.gain.setValueAtTime(Math.max(0.001, prevGain.gain.value), now);
    prevGain.gain.exponentialRampToValueAtTime(0.0001, now + fade);

    await nextEl.play();
    window.setTimeout(() => {
      if (this.state.activeDeck === nextDeck && !prevEl.paused) {
        prevEl.pause();
      }
    }, fade * 1000 + 60);

    this.updateState({
      activeDeck: nextDeck,
      activeTrackId: trackId,
      activeHymnNumber: hymnNumber,
      isPlaying: true,
      currentTime: 0,
      duration: Number.isFinite(nextEl.duration) ? nextEl.duration : 0,
    });
    this.startProgressLoop();
    return true;
  }

  /**
   * Generates a gentle offline organ/piano chime cue (Stream D) when no local file is bound
   * or when transitioning verses.
   */
  playTransitionChime(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.14); // E5
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  togglePlayPause(): void {
    const el = this.getActiveElement();
    if (!el || !el.src) return;
    this.ensureContext();
    if (el.paused) {
      void el.play();
      this.updateState({isPlaying: true});
      this.startProgressLoop();
    } else {
      el.pause();
      this.updateState({isPlaying: false});
    }
  }

  pause(): void {
    this.deckAEl?.pause();
    this.deckBEl?.pause();
    this.updateState({isPlaying: false});
  }

  stop(): void {
    if (this.deckAEl) {
      this.deckAEl.pause();
      this.deckAEl.currentTime = 0;
    }
    if (this.deckBEl) {
      this.deckBEl.pause();
      this.deckBEl.currentTime = 0;
    }
    this.updateState({isPlaying: false, currentTime: 0});
  }

  seek(timeSec: number): void {
    const el = this.getActiveElement();
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(timeSec, el.duration || timeSec));
    this.updateState({currentTime: el.currentTime});
  }

  setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
    this.updateState({volume: clamped});
  }

  setEq(bassDb: number, trebleDb: number): void {
    if (this.bassFilter && this.ctx) {
      this.bassFilter.gain.setTargetAtTime(bassDb, this.ctx.currentTime, 0.05);
    }
    if (this.trebleFilter && this.ctx) {
      this.trebleFilter.gain.setTargetAtTime(trebleDb, this.ctx.currentTime, 0.05);
    }
    this.updateState({eqBassDb: bassDb, eqTrebleDb: trebleDb});
  }

  setCrossfade(sec: number): void {
    this.updateState({crossfadeSec: Math.max(0, Math.min(8, sec))});
  }

  // Concurrent Ambient Pad Stream (Layer C)
  togglePad(enabled: boolean, key?: string): void {
    const ctx = this.ensureContext();
    const targetKey = key ?? this.state.padKey;

    if (!enabled) {
      if (this.padGain) {
        this.padGain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      }
      window.setTimeout(() => {
        if (!this.state.padEnabled) {
          this.stopPadOscillators();
        }
      }, 650);
      this.updateState({padEnabled: false, padKey: targetKey});
      return;
    }

    this.stopPadOscillators();
    const freqs = KEY_FREQUENCIES[targetKey] ?? KEY_FREQUENCIES.C;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 4.5; // Warm chorus shimmer
      osc.connect(this.padGain!);
      osc.start();
      this.padOscillators.push(osc);
    });

    if (this.padGain) {
      this.padGain.gain.setTargetAtTime(
        this.state.padVolume * this.padDuckFactor,
        ctx.currentTime,
        0.4
      );
    }
    this.updateState({padEnabled: true, padKey: targetKey});
  }

  setPadVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(0.6, vol));
    if (this.padGain && this.ctx && this.state.padEnabled) {
      this.padGain.gain.setTargetAtTime(clamped * this.padDuckFactor, this.ctx.currentTime, 0.08);
    }
    this.updateState({padVolume: clamped});
  }

  setPadDucking(factor: number): void {
    this.padDuckFactor = Math.max(0.15, Math.min(1, factor));
    if (this.padGain && this.ctx && this.state.padEnabled) {
      this.padGain.gain.setTargetAtTime(
        this.state.padVolume * this.padDuckFactor,
        this.ctx.currentTime,
        0.15
      );
    }
  }

  private stopPadOscillators(): void {
    this.padOscillators.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // already stopped
      }
    });
    this.padOscillators = [];
  }

  private startProgressLoop(): void {
    if (this.tickRaf !== null) return;
    const step = () => {
      const el = this.getActiveElement();
      if (el && !el.paused) {
        this.updateState({
          currentTime: el.currentTime,
          duration: Number.isFinite(el.duration) ? el.duration : this.state.duration,
        });
        this.tickRaf = window.requestAnimationFrame(step);
      } else {
        this.tickRaf = null;
      }
    };
    this.tickRaf = window.requestAnimationFrame(step);
  }
}

export const audioEngine = new ConcurrentAudioEngine();
