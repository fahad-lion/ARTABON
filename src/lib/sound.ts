const MUTE_KEY = 'artabon_sound_muted';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean) {
    this.muted = value;
    try {
      localStorage.setItem(MUTE_KEY, value ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted browsers
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(gainLevel, ctx.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.02);
  }

  public playTap() {
    this.playTone(520, 0.08, 'sine', 0.05);
  }

  public playQuestionOpen() {
    this.playTone(440, 0.14, 'triangle', 0.07, 0);
    this.playTone(587.33, 0.22, 'triangle', 0.08, 0.09);
  }

  public playCorrect() {
    this.playTone(523.25, 0.18, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.18, 'triangle', 0.09, 0.09);
    this.playTone(783.99, 0.34, 'triangle', 0.1, 0.18);
  }

  public playWrong() {
    this.playTone(260, 0.22, 'sine', 0.08, 0);
    this.playTone(215, 0.28, 'sine', 0.07, 0.12);
  }

  public playTick() {
    this.playTone(880, 0.045, 'sine', 0.03);
  }

  public playVictory() {
    this.playTone(523.25, 0.22, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.22, 'triangle', 0.08, 0.11);
    this.playTone(783.99, 0.25, 'triangle', 0.09, 0.22);
    this.playTone(1046.5, 0.55, 'triangle', 0.11, 0.34);
  }
}

export const sound = new SoundManager();
