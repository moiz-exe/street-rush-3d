import type { EngineAcousticProfile } from './types';

/**
 * Procedural Web Audio synthesizer for Street Rush 3D.
 * Zero external audio assets — gracefully silent if Web Audio is unavailable or muted.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;

  private enabled = true;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private engineActive = false;
  private currentProfile: EngineAcousticProfile = 'inline4';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setSettings(enabled: boolean, musicVolume: number, sfxVolume: number): void {
    this.enabled = enabled;
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 1 : 0, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.28, now, 0.06);
  }

  public startEngine(profile: EngineAcousticProfile): void {
    this.currentProfile = profile;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.stopEngine();

    try {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      if (profile === 'ev_whine') {
        osc1.type = 'sine';
        osc2.type = 'triangle';
        filter.type = 'bandpass';
        filter.frequency.value = 650;
      } else if (profile === 'muscle_v8') {
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        filter.type = 'lowpass';
        filter.frequency.value = 280;
      } else if (profile === 'hyper_v12' || profile === 'super_v10') {
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        filter.type = 'lowpass';
        filter.frequency.value = 520;
      } else {
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        filter.type = 'lowpass';
        filter.frequency.value = 380;
      }

      osc1.frequency.value = 60;
      osc2.frequency.value = 120;
      gain.gain.value = 0.001;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      osc1.start();
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = filter;
      this.engineGain = gain;
      this.engineActive = true;
    } catch {
      // Ignore Web Audio failures
    }
  }

  public updateEngine(speedKmh: number, maxSpeedKmh: number, nitroActive: boolean, braking: boolean): void {
    if (!this.engineActive || !this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const ratio = Math.min(1.25, Math.max(0, speedKmh / Math.max(120, maxSpeedKmh)));

    // Simulate 6-speed gear shifts for realistic RPM sweep
    const gearFloat = ratio * 5.2;
    const gearSaw = (gearFloat % 1) * 0.55 + ratio * 0.45;

    let baseHz = 56;
    let spanHz = 135;
    let harmonic = 1.5;

    switch (this.currentProfile) {
      case 'muscle_v8':
        baseHz = 42;
        spanHz = 95;
        harmonic = 1.25;
        break;
      case 'super_v10':
        baseHz = 78;
        spanHz = 210;
        harmonic = 2.0;
        break;
      case 'hyper_v12':
        baseHz = 92;
        spanHz = 250;
        harmonic = 2.0;
        break;
      case 'ev_whine':
        baseHz = 160;
        spanHz = 540;
        harmonic = 2.0;
        break;
      case 'suv_v6':
        baseHz = 48;
        spanHz = 105;
        harmonic = 1.5;
        break;
      default:
        baseHz = 60;
        spanHz = 140;
        harmonic = 1.5;
    }

    const pitch = baseHz + (this.currentProfile === 'ev_whine' ? ratio : gearSaw) * spanHz + (nitroActive ? 45 : 0);
    this.engineOsc1.frequency.setTargetAtTime(pitch, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(pitch * harmonic, now, 0.05);

    const cutoff = this.currentProfile === 'ev_whine' ? pitch * 2.2 : 240 + ratio * 950 + (nitroActive ? 420 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);

    const targetGain = braking ? 0.06 : nitroActive ? 0.14 : 0.07 + ratio * 0.05;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.06);
  }

  public stopEngine(): void {
    this.engineActive = false;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineOsc1?.disconnect();
      this.engineOsc2?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
    } catch {
      // ignore
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || this.musicTimer !== null) return;
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42]; // A1 synthwave pulse
    const arpNotes = [220, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 329.63];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.enabled || this.musicVolume <= 0.01) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;

      // Bass pulse
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const bFilter = this.ctx.createBiquadFilter();
      bass.type = 'sawtooth';
      bass.frequency.value = bassNotes[step];
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(420, now);
      bFilter.frequency.exponentialRampToValueAtTime(110, now + 0.19);
      bGain.gain.setValueAtTime(0.32, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      bass.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + 0.22);

      // High synth arp every off-beat
      if (this.musicStep % 2 === 1) {
        const arp = this.ctx.createOscillator();
        const aGain = this.ctx.createGain();
        arp.type = 'triangle';
        arp.frequency.value = arpNotes[step];
        aGain.gain.setValueAtTime(0.14, now);
        aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        arp.connect(aGain);
        aGain.connect(this.musicGain);
        arp.start(now);
        arp.stop(now + 0.17);
      }
      this.musicStep += 1;
    }, 215);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const jitter = 0.96 + Math.random() * 0.08;
    osc.frequency.setValueAtTime(880 * jitter, now);
    osc.frequency.setValueAtTime(1318 * jitter, now + 0.055);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playNearMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playNitro(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.25);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playBrakeScreech(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.linearRampToValueAtTime(1180, now + 0.14);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playCollision(heavy = true): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    // White-noise impact burst + low sub thud
    const bufferSize = Math.floor(ctx.sampleRate * (heavy ? 0.28 : 0.14));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = heavy ? 680 : 480;
    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.42 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.28 : 0.14));
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    tGain.gain.setValueAtTime(heavy ? 0.45 : 0.2, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.25);
  }

  public playCheckpoint(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.enabled) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = now + idx * 0.055;
      g.gain.setValueAtTime(0.14, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  public dispose(): void {
    this.stopEngine();
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
