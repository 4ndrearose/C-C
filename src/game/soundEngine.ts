import { Rarity } from './types';

class CartoonSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    const jitter = 0.96 + Math.random() * 0.09;
    this.playTone(360 * jitter, 0.085, 'sine', 0.115, 0, 640 * jitter);
    this.playTone(640 * jitter, 0.06, 'triangle', 0.055, 0.032, 860 * jitter);
  }

  playClick() {
    const jitter = 0.95 + Math.random() * 0.1;
    this.playTone(500 * jitter, 0.048, 'triangle', 0.075, 0, 340 * jitter);
    this.playTone(760 * jitter, 0.03, 'sine', 0.03, 0.008, 620 * jitter);
  }

  playCoin() {
    const jitter = 0.98 + Math.random() * 0.05;
    this.playTone(987.77 * jitter, 0.09, 'sine', 0.12, 0);
    this.playTone(1318.51 * jitter, 0.18, 'sine', 0.13, 0.075);
  }

  playShake() {
    this.playTone(130, 0.08, 'triangle', 0.11, 0, 85);
    this.playTone(180, 0.07, 'square', 0.04, 0.06, 110);
  }

  playReveal(rarity: Rarity) {
    if (rarity === 'common') {
      this.playTone(523.25, 0.14, 'sine', 0.12, 0);
      this.playTone(659.25, 0.2, 'sine', 0.12, 0.08);
      return;
    }
    if (rarity === 'uncommon') {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        this.playTone(f, 0.18, 'triangle', 0.12, i * 0.075);
      });
      return;
    }
    if (rarity === 'rare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.22, 'triangle', 0.13, i * 0.07);
      });
      return;
    }
    if (rarity === 'epic') {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        this.playTone(f, 0.26, 'sawtooth', 0.07, i * 0.065);
        this.playTone(f * 2, 0.2, 'sine', 0.06, i * 0.065 + 0.02);
      });
      return;
    }
    // Mythic fanfare!
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this.playTone(f, 0.34, 'triangle', 0.14, i * 0.075);
      this.playTone(f / 2, 0.34, 'sine', 0.1, i * 0.075);
    });
  }

  playRollUp() {
    for (let i = 0; i < 6; i++) {
      this.playTone(140 + i * 28, 0.07, 'sawtooth', 0.045, i * 0.065, 110 + i * 22);
    }
  }

  playBid(isPlayer: boolean, rivalIndex = 0) {
    if (isPlayer) {
      this.playTone(540, 0.09, 'triangle', 0.13, 0, 740);
      this.playTone(810, 0.1, 'sine', 0.09, 0.06);
    } else {
      const base = 300 + rivalIndex * 65;
      this.playTone(base, 0.1, 'triangle', 0.1, 0, base + 90);
    }
  }

  playGavel() {
    this.playTone(190, 0.14, 'square', 0.14, 0, 68);
    this.playTone(145, 0.16, 'triangle', 0.16, 0.16, 55);
  }

  playHaggleHit(bullseye: boolean) {
    if (bullseye) {
      this.playTone(659.25, 0.1, 'triangle', 0.13, 0);
      this.playTone(987.77, 0.14, 'triangle', 0.14, 0.06);
      this.playTone(1318.51, 0.24, 'sine', 0.13, 0.12);
    } else {
      this.playTone(587.33, 0.12, 'triangle', 0.12, 0, 783.99);
    }
  }

  playHaggleMiss() {
    this.playTone(260, 0.16, 'sawtooth', 0.09, 0, 155);
    this.playTone(185, 0.22, 'triangle', 0.1, 0.11, 120);
  }

  playAppraisalMagic() {
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      this.playTone(f, 0.24, 'sine', 0.1, i * 0.06);
    });
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pink-weighted white noise for organic foil & paper texture
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.72 * b0 + white * 0.28;
      b1 = 0.35 * b1 + white * 0.65;
      data[i] = Math.max(-1, Math.min(1, (white * 0.55 + b1 * 0.3 + b0 * 0.15) * 1.15));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    volume: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(60, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    // Random offset into noise buffer so every rip micro-burst sounds organic & non-repetitive
    const maxOffset = Math.max(0, src.buffer.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(now, offset, duration + 0.015);
  }

  playFoilCrinkle(intensity = 0.7) {
    const vol = Math.min(0.14, 0.045 + intensity * 0.075);
    this.playFilteredNoise(0.055, 'highpass', 3600, 5200, 1.4, vol, 0);
    this.playFilteredNoise(0.04, 'bandpass', 2400, 3800, 3.2, vol * 0.7, 0.028);
  }

  playTearStep(progress01: number, velocity = 1) {
    const p = Math.max(0, Math.min(1, progress01));
    const speedBoost = Math.min(1.8, Math.max(0.6, velocity));
    const baseFreq = 1350 + p * 1900;
    const dur = 0.042 + (1 / speedBoost) * 0.026;
    // Crisp Mylar perforation rip burst
    this.playFilteredNoise(dur, 'bandpass', baseFreq, baseFreq * 1.45, 2.1, 0.11 * Math.min(1.25, speedBoost), 0);
    // Fine metallic foil crackle overtone
    this.playFilteredNoise(dur * 0.85, 'highpass', 4200 + p * 1800, 6200, 0.9, 0.055, 0.008);
    // Subtle serrated paper tooth tick
    this.playTone(260 + p * 380, 0.024, 'triangle', 0.042, 0, 180 + p * 260);
  }

  playAnticipationPulse(rarity: Rarity, progress01: number) {
    const p = Math.max(0, Math.min(1, progress01));
    if (rarity === 'mythic') {
      const f = 523.25 + p * 360;
      this.playTone(f, 0.16, 'sine', 0.07, 0, f * 1.12);
      this.playTone(f * 1.5, 0.14, 'triangle', 0.045, 0.02, f * 1.68);
    } else if (rarity === 'epic') {
      const f = 440 + p * 260;
      this.playTone(f, 0.14, 'sine', 0.06, 0, f * 1.08);
    } else if (rarity === 'rare') {
      const f = 392 + p * 180;
      this.playTone(f, 0.11, 'sine', 0.045, 0);
    }
  }

  playPackRattle(rarity: Rarity) {
    // Foil outer rustle
    this.playFilteredNoise(0.09, 'bandpass', 2600, 4200, 1.8, 0.07, 0);
    this.playFilteredNoise(0.08, 'bandpass', 3000, 2100, 2.0, 0.055, 0.085);
    // Weight & interior acoustic clue by rarity
    if (rarity === 'mythic') {
      // Heavy velvety thump + shimmering crystalline chime inside
      this.playTone(95, 0.13, 'triangle', 0.16, 0.01, 58);
      this.playTone(118, 0.12, 'triangle', 0.14, 0.11, 72);
      this.playTone(1318.5, 0.24, 'sine', 0.045, 0.07, 1568);
    } else if (rarity === 'epic') {
      // Dense collector thud + subtle metallic ping
      this.playTone(115, 0.11, 'triangle', 0.14, 0.01, 72);
      this.playTone(140, 0.1, 'triangle', 0.12, 0.1, 86);
      this.playTone(987.77, 0.18, 'sine', 0.035, 0.06);
    } else if (rarity === 'rare') {
      // Crisp medium clack
      this.playTone(170, 0.085, 'triangle', 0.11, 0.01, 115);
      this.playTone(230, 0.075, 'triangle', 0.09, 0.09, 150);
    } else {
      // Light hollow cardboard bounce
      this.playTone(220, 0.065, 'triangle', 0.09, 0.01, 165);
      this.playTone(290, 0.06, 'sine', 0.07, 0.085, 210);
    }
  }

  playCapPop(rarity: Rarity) {
    // 1. Final zip-tear sweep across last foil fibers
    this.playFilteredNoise(0.16, 'bandpass', 1800, 5800, 1.5, 0.16, 0);
    // 2. Pneumatic foil POP as top cap snaps free
    this.playTone(190, 0.13, 'sine', 0.19, 0.055, 590);
    this.playFilteredNoise(0.18, 'highpass', 3200, 7400, 0.8, 0.115, 0.065);
    // 3. Rising luminous swell tailored to rarity
    if (rarity === 'mythic') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone(f, 0.34, 'sine', 0.085, 0.085 + idx * 0.045, f * 1.06);
      });
    } else if (rarity === 'epic') {
      [440, 554.37, 659.25].forEach((f, idx) => {
        this.playTone(f, 0.28, 'triangle', 0.075, 0.085 + idx * 0.05);
      });
    } else if (rarity === 'rare') {
      this.playTone(587.33, 0.22, 'sine', 0.075, 0.085, 880);
    }
  }

  playFoilSnapBack() {
    this.playFilteredNoise(0.075, 'bandpass', 3200, 1800, 2.2, 0.08, 0);
    this.playTone(320, 0.065, 'triangle', 0.06, 0.01, 210);
  }

  playCardSlide(progress01: number, velocity = 1) {
    const p = Math.max(0, Math.min(1, progress01));
    const speed = Math.min(1.6, Math.max(0.6, velocity));
    // Smooth glossy cardstock sliding against inner metallic foil sleeve
    const freq = 900 + p * 2200;
    this.playFilteredNoise(0.055, 'bandpass', freq, freq * 1.25, 2.6, 0.07 * speed, 0);
    this.playFilteredNoise(0.04, 'highpass', 3800 + p * 1600, 5600, 1.0, 0.032, 0.006);
    if (p > 0.45) {
      this.playTone(420 + p * 460, 0.045, 'sine', 0.035, 0, 480 + p * 520);
    }
  }

  playCardPopOut(topRarity: Rarity) {
    // Soft vacuum sleeve release whoosh + crisp cardstock clear
    this.playFilteredNoise(0.14, 'bandpass', 1400, 4400, 1.4, 0.11, 0);
    this.playTone(310, 0.11, 'sine', 0.13, 0.02, 680);
    if (topRarity === 'mythic' || topRarity === 'epic') {
      const root = topRarity === 'mythic' ? 523.25 : 440;
      this.playTone(root, 0.28, 'sine', 0.08, 0.06, root * 1.25);
      this.playTone(root * 1.5, 0.28, 'triangle', 0.065, 0.09, root * 1.5);
    } else {
      this.playTone(659.25, 0.16, 'triangle', 0.07, 0.05, 783.99);
    }
  }

  playSuspenseRiser(rarity: Rarity) {
    if (rarity === 'mythic') {
      // Deep velvet heartbeat + luminous rising prism chord
      this.playTone(82, 0.18, 'sine', 0.17, 0, 54);
      this.playTone(96, 0.16, 'sine', 0.15, 0.22, 62);
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone(f, 0.32, 'sine', 0.065, 0.05 + idx * 0.075, f * 1.15);
      });
      this.playFilteredNoise(0.42, 'bandpass', 1200, 5600, 1.8, 0.065, 0.04);
      return;
    }
    if (rarity === 'epic') {
      this.playTone(92, 0.15, 'sine', 0.14, 0, 62);
      this.playTone(108, 0.13, 'sine', 0.12, 0.18, 70);
      [329.63, 440, 554.37, 659.25].forEach((f, idx) => {
        this.playTone(f, 0.24, 'triangle', 0.055, 0.04 + idx * 0.065, f * 1.1);
      });
      this.playFilteredNoise(0.32, 'bandpass', 1400, 4600, 1.9, 0.055, 0.03);
      return;
    }
    if (rarity === 'rare') {
      this.playTone(392, 0.18, 'sine', 0.065, 0, 587.33);
      this.playTone(587.33, 0.16, 'triangle', 0.055, 0.08, 783.99);
      this.playFilteredNoise(0.16, 'bandpass', 1800, 3800, 2.0, 0.045, 0);
      return;
    }
    // Crisp tactile cardstock lift
    this.playFilteredNoise(0.085, 'bandpass', 1600, 3100, 2.2, 0.05, 0);
  }

  playCardFlip(rarity: Rarity) {
    // Crisp card-flick air snap
    this.playFilteredNoise(0.09, 'highpass', 2400, 5800, 1.3, 0.095, 0);
    this.playTone(460, 0.065, 'triangle', 0.085, 0, 740);
    // Slight beat into rarity fanfare
    window.setTimeout(() => {
      this.playReveal(rarity);
    }, rarity === 'mythic' ? 110 : rarity === 'epic' ? 85 : 45);
  }

  playPackRip() {
    // Crisp foil pack tear zipper sound
    this.playFilteredNoise(0.18, 'bandpass', 1600, 4800, 1.6, 0.13, 0);
    for (let i = 0; i < 4; i++) {
      this.playTone(420 + i * 115, 0.045, 'triangle', 0.045, i * 0.036, 680 + i * 120);
    }
  }

  playSlabSnap(isGemMint: boolean) {
    // Crisp acrylic click + shimmering chord
    this.playTone(260, 0.06, 'triangle', 0.14, 0, 140);
    this.playTone(980, 0.09, 'sine', 0.1, 0.04, 1280);
    if (isGemMint) {
      [783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
        this.playTone(f, 0.28, 'triangle', 0.12, 0.09 + i * 0.06);
      });
    }
  }

  playForge() {
    // Cozy smithing anvil clink + ascending synth burst
    this.playTone(220, 0.12, 'square', 0.1, 0, 140);
    this.playTone(880, 0.14, 'triangle', 0.13, 0.04, 1320);
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.playTone(f, 0.26, 'sine', 0.11, 0.12 + i * 0.055);
    });
  }

  playUpgrade() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.playTone(f, 0.18, 'triangle', 0.12, i * 0.055);
    });
  }

  playFabricRustle() {
    this.playFilteredNoise(0.11, 'bandpass', 950, 2200, 1.5, 0.08, 0);
    this.playFilteredNoise(0.075, 'highpass', 2600, 1600, 1.8, 0.045, 0.04);
  }

  playRestoreSparkle() {
    this.playFilteredNoise(0.12, 'highpass', 3400, 6200, 1.1, 0.06, 0);
    [659.25, 880, 1174.66, 1567.98].forEach((f, i) => {
      this.playTone(f, 0.2, 'sine', 0.095, 0.03 + i * 0.055);
    });
  }

  playBrassCrank() {
    for (let i = 0; i < 4; i++) {
      this.playTone(210 + i * 42, 0.045, 'triangle', 0.1, i * 0.065, 160 + i * 30);
      this.playTone(680 + i * 70, 0.025, 'square', 0.03, i * 0.065 + 0.012);
    }
    this.playTone(150, 0.12, 'sine', 0.13, 0.3, 95);
  }

  playCapsulePop() {
    this.playTone(230, 0.1, 'sine', 0.17, 0, 640);
    this.playFilteredNoise(0.07, 'bandpass', 2100, 4600, 1.6, 0.095, 0.02);
    this.playTone(880, 0.14, 'triangle', 0.09, 0.055, 1174.66);
  }

  playClawWhir() {
    this.playTone(175, 0.14, 'sawtooth', 0.04, 0, 210);
    this.playTone(260, 0.14, 'triangle', 0.045, 0.03, 290);
  }

  playClawGrab(success: boolean) {
    this.playTone(340, 0.07, 'square', 0.06, 0, 220);
    if (success) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.22, 'triangle', 0.12, 0.08 + i * 0.06);
      });
    } else {
      this.playTone(310, 0.14, 'triangle', 0.09, 0.06, 175);
    }
  }

  playInkStamp() {
    this.playTone(155, 0.09, 'triangle', 0.16, 0, 72);
    this.playFilteredNoise(0.05, 'bandpass', 1200, 700, 2.2, 0.08, 0.01);
    this.playTone(620, 0.12, 'sine', 0.08, 0.055, 840);
  }

  playWoodPlace() {
    this.playTone(215, 0.075, 'triangle', 0.13, 0, 118);
    this.playTone(430, 0.05, 'sine', 0.06, 0.01, 310);
  }

  playRaffleSpin() {
    for (let i = 0; i < 8; i++) {
      this.playTone(360 + (i % 3) * 110, 0.035, 'triangle', 0.075, i * 0.055);
    }
    this.playTone(783.99, 0.24, 'sine', 0.12, 0.48, 1046.5);
  }
}

export const soundEngine = new CartoonSoundEngine();
