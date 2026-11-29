const GROUND_AMBIENCE_SRC =
  '/assets/aistudio/freesound_community-cricket-ground-ambience-52397_184a2a27.mp3';

// Procedural Web Audio synthesizer for match SFX + real stadium ground ambience audio
class StadiumAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private muted = false;
  private sfxVolume = 0.85;
  private crowdVolume = 0.8;
  private commentaryDucked = false;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayTimes = new Map<string, number>();
  private groundAudio: HTMLAudioElement | null = null;
  private groundActive = false;

  private canPlay(channel: string, cooldownMs: number): boolean {
    if (this.muted) return false;
    const isCrowd = channel === 'crowd' || channel === 'applause' || channel === 'reaction';
    const chVol = isCrowd ? this.crowdVolume : this.sfxVolume;
    if (chVol <= 0.01) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayTimes.get(channel) ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayTimes.set(channel, now);
    return true;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.sfxVolume;
      this.masterGain.connect(this.ctx.destination);

      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = this.getEffectiveCrowdGain();
      this.crowdGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private getEffectiveCrowdGain(): number {
    if (this.muted) return 0;
    return this.crowdVolume * (this.commentaryDucked ? 0.62 : 1.0);
  }

  private getDest(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.masterGain ?? ctx.destination;
  }

  private getCrowdDest(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.crowdGain ?? this.masterGain ?? ctx.destination;
  }

  private ensureGroundAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.groundAudio) {
      const audio = new Audio(GROUND_AMBIENCE_SRC);
      audio.loop = true;
      audio.preload = 'auto';
      audio.muted = this.muted;
      audio.volume = this.muted ? 0 : Math.min(1, Math.max(0, this.getEffectiveCrowdGain() * 0.48));
      this.groundAudio = audio;
    }
    return this.groundAudio;
  }

  private syncGroundAudio(): void {
    if (!this.groundActive && !this.groundAudio) return;
    const audio = this.ensureGroundAudio();
    if (!audio) return;
    const targetVol = this.muted ? 0 : Math.min(1, Math.max(0, this.getEffectiveCrowdGain() * 0.48));
    audio.muted = this.muted;
    audio.volume = targetVol;
    if (this.groundActive && !this.muted && this.crowdVolume > 0.01) {
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    } else if (!audio.paused) {
      audio.pause();
    }
  }

  private syncGainNodes(): void {
    if (this.ctx) {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.sfxVolume,
          this.ctx.currentTime,
          0.04,
        );
      }
      if (this.crowdGain) {
        this.crowdGain.gain.setTargetAtTime(
          this.getEffectiveCrowdGain(),
          this.ctx.currentTime,
          0.06,
        );
      }
    }
    this.syncGroundAudio();
  }

  public setGroundAmbienceActive(active: boolean): void {
    this.groundActive = active;
    this.syncGroundAudio();
  }

  public setCommentaryDucking(ducked: boolean): void {
    this.commentaryDucked = ducked;
    this.syncGainNodes();
  }

  public unlock(): void {
    this.ensureContext();
    this.syncGainNodes();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGainNodes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, vol));
    this.syncGainNodes();
  }

  public getVolume(): number {
    return this.sfxVolume;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, vol));
    this.syncGainNodes();
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setCrowdVolume(vol: number): void {
    this.crowdVolume = Math.min(1, Math.max(0, vol));
    this.syncGainNodes();
  }

  public getCrowdVolume(): number {
    return this.crowdVolume;
  }

  public playFootstep(onPitch: boolean): void {
    if (!this.canPlay('footstep', 105)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = onPitch ? 920 : 640;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(onPitch ? 0.045 : 0.03, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 1.2, 0.1);
  }

  public playBowlerStep(): void {
    if (!this.canPlay('bowler_step', 135)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.052, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 1.1, 0.095);
  }

  public playBowlingRelease(): void {
    if (!this.canPlay('release', 250)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.058, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * 0.8, 0.14);
  }

  public playFieldingPickup(): void {
    if (!this.canPlay('pickup', 180)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.065);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBallBounce(): void {
    if (!this.canPlay('bounce', 75)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.065);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.068, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.075);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBatHit(): void {
    if (!this.canPlay('bat', 90)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    // Willow wood knock
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(365, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.078);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.16, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.092);

    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2100;
      hp.Q.value = 1.4;

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.125, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

      snap.connect(hp);
      hp.connect(snapGain);
      snapGain.connect(dest);
      snap.start(now, 0.1, 0.052);
    }
  }

  public playGloveHit(): void {
    if (!this.canPlay('glove', 90)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.062);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.068);

    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 1.4;

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.075, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

      snap.connect(bp);
      bp.connect(sg);
      sg.connect(dest);
      snap.start(now, 0.15, 0.042);
    }
  }

  public playPadHit(): void {
    if (!this.canPlay('pad', 100)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playStumpHit(): void {
    if (!this.canPlay('stump', 120)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    [0, 0.042, 0.088].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 540 : idx === 1 ? 720 : 410, now + offset);
      osc.frequency.exponentialRampToValueAtTime(175, now + offset + 0.082);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.145 - idx * 0.02, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);

      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.095);
    });
  }

  /**
   * Collective player "HOWZAT!" appeal shout.
   */
  public playAppealShout(): void {
    if (!this.canPlay('appeal', 750)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const voices = [
      { base: 182, delay: 0.0 },
      { base: 218, delay: 0.025 },
      { base: 254, delay: 0.04 },
      { base: 292, delay: 0.058 },
    ];

    voices.forEach((v) => {
      const t0 = now + v.delay;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(v.base, t0);
      osc.frequency.linearRampToValueAtTime(v.base * 1.05, t0 + 0.12);
      osc.frequency.linearRampToValueAtTime(v.base * 1.42, t0 + 0.24);
      osc.frequency.exponentialRampToValueAtTime(v.base * 0.94, t0 + 0.52);

      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(720, t0);
      formant1.frequency.linearRampToValueAtTime(1250, t0 + 0.22);
      formant1.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.036, t0 + 0.04);
      gain.gain.linearRampToValueAtTime(0.02, t0 + 0.14);
      gain.gain.linearRampToValueAtTime(0.048, t0 + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.56);

      osc.connect(formant1);
      formant1.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });

    if (this.noiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.072, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      breath.connect(bp);
      bp.connect(g);
      g.connect(dest);
      breath.start(now, 0.3, 0.65);
    }
  }

  /**
   * Stadium crowd cheering, clapping & whistles for boundaries and wickets.
   * SIX produces the loudest multi-layered roar, applause and whistles, followed by WICKET and FOUR.
   */
  public playCrowdCheer(type: 'four' | 'six' | 'wicket'): void {
    if (!this.canPlay('crowd', 620)) return;
    const ctx = this.ensureContext();
    const dest = this.getCrowdDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const isSix = type === 'six';
    const isWicket = type === 'wicket';

    const dur = isSix ? 2.15 : isWicket ? 1.75 : 1.35;
    const mainPeak = isSix ? 0.28 : isWicket ? 0.23 : 0.175;

    // Layer 1: Deep stadium crowd roar swell
    const roar = ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isSix ? 780 : isWicket ? 720 : 880, now);
    bp.frequency.linearRampToValueAtTime(isSix ? 1160 : 960, now + dur * 0.35);
    bp.Q.value = 0.55;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(mainPeak, now + 0.14);
    if (isSix || isWicket) {
      g.gain.setValueAtTime(mainPeak * 0.92, now + 0.6);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    roar.connect(bp);
    bp.connect(g);
    g.connect(dest);
    roar.start(now, Math.random() * 0.2, Math.min(1.98, dur));

    // Layer 2: Upper crowd cheer shimmer (extra energy on SIX and WICKET)
    const upper = ctx.createBufferSource();
    upper.buffer = this.noiseBuffer;
    const ubp = ctx.createBiquadFilter();
    ubp.type = 'bandpass';
    ubp.frequency.value = isSix ? 1780 : isWicket ? 1640 : 1500;
    ubp.Q.value = 0.78;

    const ug = ctx.createGain();
    ug.gain.setValueAtTime(0.001, now + 0.04);
    ug.gain.linearRampToValueAtTime(isSix ? 0.145 : isWicket ? 0.11 : 0.08, now + 0.2);
    ug.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.92);

    upper.connect(ubp);
    ubp.connect(ug);
    ug.connect(dest);
    upper.start(now + 0.04, 0.25, Math.min(1.8, dur));

    // Layer 3: Rhythmic stadium applause bursts
    const clapCount = isSix ? 10 : isWicket ? 8 : 6;
    const clapStep = isSix ? 0.115 : 0.108;
    const clapVol = isSix ? 0.078 : isWicket ? 0.062 : 0.05;
    for (let i = 0; i < clapCount; i++) {
      const ct = now + 0.08 + i * clapStep;
      const clap = ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1520;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, ct);
      cg.gain.linearRampToValueAtTime(clapVol * (1 - i / (clapCount * 1.45)), ct + 0.008);
      cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.072);
      clap.connect(hp);
      hp.connect(cg);
      cg.connect(dest);
      clap.start(ct, (i * 0.17) % 1.2, 0.078);
    }

    // Layer 4: Authentic distant stadium crowd whistles on SIX, WICKET & FOUR
    const whistleCount = isSix ? 3 : isWicket ? 2 : 1;
    for (let w = 0; w < whistleCount; w++) {
      const wt = now + 0.14 + w * 0.26;
      const baseFreq = (isSix ? 2450 : isWicket ? 2280 : 2150) + w * 190;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, wt);
      osc.frequency.linearRampToValueAtTime(baseFreq * 1.18, wt + 0.09);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.94, wt + 0.22);

      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.0005, wt);
      wg.gain.linearRampToValueAtTime(isSix ? 0.022 : 0.015, wt + 0.03);
      wg.gain.exponentialRampToValueAtTime(0.0004, wt + 0.24);

      osc.connect(wg);
      wg.connect(dest);
      osc.start(wt);
      osc.stop(wt + 0.26);
    }
  }

  /**
   * Moderate crowd clapping & appreciation cheer on 1/2/3 runs, good fielding, or Not Out.
   */
  public playCrowdApplause(intensity: 'light' | 'medium' = 'light'): void {
    if (!this.canPlay('applause', 600)) return;
    const ctx = this.ensureContext();
    const dest = this.getCrowdDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const isMed = intensity === 'medium';
    const dur = isMed ? 0.95 : 0.65;

    const bed = ctx.createBufferSource();
    bed.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isMed ? 1180 : 1040;
    bp.Q.value = 0.72;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isMed ? 0.082 : 0.052, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    bed.connect(bp);
    bp.connect(g);
    g.connect(dest);
    bed.start(now, Math.random() * 0.25, dur + 0.04);

    const claps = isMed ? 6 : 4;
    for (let i = 0; i < claps; i++) {
      const ct = now + 0.05 + i * 0.1;
      const clap = ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1650;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, ct);
      cg.gain.linearRampToValueAtTime((isMed ? 0.044 : 0.03) * (1 - i / (claps * 1.5)), ct + 0.006);
      cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.058);
      clap.connect(hp);
      hp.connect(cg);
      cg.connect(dest);
      clap.start(ct, (i * 0.21) % 1.2, 0.065);
    }
  }

  /**
   * Subtle on-field player reactions: fielder chatter/clapping on dots, celebrations, appeals.
   */
  public playPlayerReaction(kind: 'appeal' | 'celebrate' | 'shot' | 'dot_pressure'): void {
    if (!this.canPlay('reaction', 520)) return;
    const ctx = this.ensureContext();
    const dest = this.getCrowdDest();
    if (!ctx || !dest || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    if (kind === 'celebrate') {
      [250, 315, 365].forEach((freq, idx) => {
        const t0 = now + idx * 0.055;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.linearRampToValueAtTime(freq * 1.22, t0 + 0.16);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 960;
        bp.Q.value = 2.0;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.032, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.34);
        osc.connect(bp);
        bp.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      });
    } else if (kind === 'dot_pressure') {
      // Keeper & close-in slip claps ("well bowled!")
      for (let i = 0; i < 3; i++) {
        const ct = now + i * 0.13;
        const clap = ctx.createBufferSource();
        clap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.2;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.001, ct);
        cg.gain.linearRampToValueAtTime(0.026, ct + 0.006);
        cg.gain.exponentialRampToValueAtTime(0.0008, ct + 0.05);
        clap.connect(bp);
        bp.connect(cg);
        cg.connect(dest);
        clap.start(ct, i * 0.15, 0.055);
      }
    } else if (kind === 'appeal') {
      // Crowd anticipation gasp & close-in fielder chatter during loud appeal
      const gasp = ctx.createBufferSource();
      gasp.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(840, now);
      bp.frequency.linearRampToValueAtTime(1280, now + 0.28);
      bp.Q.value = 0.85;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.068, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      gasp.connect(bp);
      bp.connect(g);
      g.connect(dest);
      gasp.start(now, 0.15, 0.58);
    } else if (kind === 'shot') {
      // Crisp crowd murmur anticipation on strong bat contact
      const murmur = ctx.createBufferSource();
      murmur.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.linearRampToValueAtTime(1020, now + 0.38);
      bp.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      murmur.connect(bp);
      bp.connect(g);
      g.connect(dest);
      murmur.start(now, 0.1, 0.5);
    }
  }

  public playDecisionOut(): void {
    if (!this.canPlay('decision', 260)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    [392, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.095, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.24);
    });

    this.playCrowdCheer('wicket');
  }

  public playDecisionBoundary(signal: 'FOUR' | 'SIX' = 'FOUR'): void {
    if (!this.canPlay('decision', 260)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const notes = signal === 'SIX' ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(signal === 'SIX' ? 0.095 : 0.08, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.24);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.25);
    });

    this.playCrowdCheer(signal === 'SIX' ? 'six' : 'four');
  }

  public playDecisionSignal(): void {
    if (!this.canPlay('decision', 240)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(698.46, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.072, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playUiClick(): void {
    if (!this.canPlay('ui', 45)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.052, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playCoinFlip(): void {
    if (!this.canPlay('ui', 120)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const freqs = [2420, 3860, 5140];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.35);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.068 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.48 - idx * 0.08);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  public playCoinLand(): void {
    if (!this.canPlay('bounce', 100)) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    // Soft pitch clay tap + double metallic coin clink bounce
    [0, 0.14].forEach((offset, idx) => {
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(170 - idx * 30, now + offset);
      thud.frequency.exponentialRampToValueAtTime(58, now + offset + 0.06);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(idx === 0 ? 0.11 : 0.05, now + offset);
      tg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      thud.connect(tg);
      tg.connect(dest);
      thud.start(now + offset);
      thud.stop(now + offset + 0.08);

      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2880 + idx * 140, now + offset);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(idx === 0 ? 0.045 : 0.022, now + offset);
      pg.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.14);
      ping.connect(pg);
      pg.connect(dest);
      ping.start(now + offset);
      ping.stop(now + offset + 0.15);
    });
  }

  public dispose(): void {
    this.groundActive = false;
    if (this.groundAudio) {
      this.groundAudio.pause();
      this.groundAudio.src = '';
      this.groundAudio = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.crowdGain = null;
  }
}

export const stadiumAudio = new StadiumAudio();
