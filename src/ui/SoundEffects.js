/**
 * @fileoverview Zero-dependency Web Audio API sound synthesizer for tactile game feedback.
 * Produces subtle wooden dice clicks, token steps, capture chimes, and victory fanfare.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

export class SoundEffects {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureContext() {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _tone(freq, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll() {
    [220, 290, 250, 340].forEach((f, i) => {
      this._tone(f, 0.055, 'triangle', 0.06, i * 0.045);
    });
  }

  playMove() {
    this._tone(440, 0.09, 'sine', 0.07, 0);
    this._tone(554, 0.08, 'sine', 0.05, 0.05);
  }

  playCapture() {
    this._tone(523.25, 0.12, 'sawtooth', 0.06, 0);
    this._tone(392.0, 0.14, 'sawtooth', 0.06, 0.08);
    this._tone(659.25, 0.22, 'triangle', 0.08, 0.16);
  }

  playCrown() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.22, 'triangle', 0.08, i * 0.075);
    });
  }
}
