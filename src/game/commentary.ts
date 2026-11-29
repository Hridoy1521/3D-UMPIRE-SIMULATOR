import { stadiumAudio } from './audio';
import { ShotType } from './types';

export type CommentaryEventType =
  | 'dot'
  | 'runs_1'
  | 'runs_2'
  | 'runs_3'
  | 'four'
  | 'six'
  | 'wicket'
  | 'appeal'
  | 'wide'
  | 'no_ball'
  | 'bye'
  | 'leg_bye'
  | 'not_out';

export interface CommentaryContext {
  strikerName?: string;
  bowlerName?: string;
  shotType?: ShotType | null;
  speedKmh?: number;
  dismissalDetail?: string;
}

interface CommentaryManifest {
  clips?: Partial<Record<CommentaryEventType, string[]>>;
}

const EVENT_VARIANT_COUNTS: Record<CommentaryEventType, number> = {
  dot: 3,
  runs_1: 3,
  runs_2: 2,
  runs_3: 2,
  four: 3,
  six: 3,
  wicket: 3,
  appeal: 2,
  wide: 2,
  no_ball: 2,
  bye: 2,
  leg_bye: 2,
  not_out: 2,
};

const WARMUP_EVENT_ORDER: CommentaryEventType[] = [
  'four',
  'dot',
  'runs_1',
  'wicket',
  'six',
  'appeal',
  'not_out',
  'wide',
  'no_ball',
  'runs_2',
  'runs_3',
  'bye',
  'leg_bye',
];

const CLIENT_AI_PACE_MS = 22_500;

/**
 * Audio-Only English Cricket Commentary Manager.
 * Priority 1: Genuine human-recorded English commentator audio files from /audio/commentary/manifest.json.
 * Priority 2: Server-side Gemini broadcast voice audio (/api/commentary/audio) ONLY when real recordings are unavailable,
 * strictly paced under the 3 RPM free-tier limit with local Blob + server disk caching.
 * Zero on-screen commentary text, subtitles, or synthetic browser SpeechSynthesis.
 */
class EnglishCommentaryManager {
  private enabled = true;
  private volume = 0.9;
  private muted = false;
  private manifestLoaded = false;
  private manifestLoading = false;
  private aiUnavailable = false;
  private nextAiRequestAt = 0;
  private warmupTimer: number | null = null;
  private warmupCursor = 0;

  private clipMap = new Map<CommentaryEventType, string[]>([
    ['six', ['/assets/aistudio/ai_denoise_audio_1128_1811_8f7c9653.mp3']],
  ]);
  private shuffleBags = new Map<CommentaryEventType, string[]>();
  private lastClipByEvent = new Map<CommentaryEventType, string>();

  // Cached WAV Blob URLs keyed by `${event}:${variant}`
  private aiBlobCache = new Map<string, string>();
  private aiInFlight = new Map<string, Promise<string | null>>();
  private lastAiVariantByEvent = new Map<CommentaryEventType, number>();

  private activeAudio: HTMLAudioElement | null = null;
  private triggerSeq = 0;

  public loadManifest(): void {
    if (this.manifestLoaded || this.manifestLoading || typeof fetch === 'undefined') return;
    this.manifestLoading = true;
    fetch('/audio/commentary/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CommentaryManifest | null) => {
        if (data?.clips) {
          (Object.keys(data.clips) as CommentaryEventType[]).forEach((evt) => {
            const list = data.clips?.[evt];
            if (Array.isArray(list) && list.length > 0) {
              this.registerClips(evt, list);
            }
          });
        }
      })
      .catch(() => {
        // Manifest optional — fallback handles missing recordings cleanly
      })
      .finally(() => {
        this.manifestLoaded = true;
        this.manifestLoading = false;
        this.scheduleNextWarmup(2500);
      });
  }

  public registerClips(event: CommentaryEventType, urls: string[]): void {
    const clean = urls.filter((u) => typeof u === 'string' && u.trim().length > 0);
    if (clean.length === 0) return;
    this.clipMap.set(event, clean);
    this.shuffleBags.delete(event);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopActiveAudio();
      this.clearWarmupTimer();
    } else if (this.manifestLoaded && !this.aiUnavailable) {
      this.scheduleNextWarmup(2000);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.activeAudio) {
      this.activeAudio.volume = this.muted ? 0 : this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.activeAudio) {
      this.activeAudio.muted = muted;
      this.activeAudio.volume = muted ? 0 : this.volume;
    }
  }

  private clearWarmupTimer(): void {
    if (this.warmupTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.warmupTimer);
      this.warmupTimer = null;
    }
  }

  private pickNextHumanClip(event: CommentaryEventType): string | null {
    const all = this.clipMap.get(event);
    if (!all || all.length === 0) return null;
    if (all.length === 1) return all[0];

    let bag = this.shuffleBags.get(event);
    if (!bag || bag.length === 0) {
      bag = [...all];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      const prev = this.lastClipByEvent.get(event);
      if (prev && bag[0] === prev && bag.length > 1) {
        const swapIdx = bag.length - 1;
        bag[0] = bag[swapIdx];
        bag[swapIdx] = prev;
      }
      this.shuffleBags.set(event, bag);
    }

    const chosen = bag.shift() ?? all[0];
    this.lastClipByEvent.set(event, chosen);
    return chosen;
  }

  private getCachedAiUrl(event: CommentaryEventType): string | null {
    const total = EVENT_VARIANT_COUNTS[event] || 1;
    const prev = this.lastAiVariantByEvent.get(event) ?? -1;
    const ready: number[] = [];
    for (let i = 0; i < total; i++) {
      if (this.aiBlobCache.has(`${event}:${i}`)) {
        ready.push(i);
      }
    }
    if (ready.length === 0) return null;

    const nonRepeat = ready.filter((i) => i !== prev);
    const pool = nonRepeat.length > 0 ? nonRepeat : ready;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastAiVariantByEvent.set(event, chosen);
    return this.aiBlobCache.get(`${event}:${chosen}`) ?? null;
  }

  private pickNextUncachedAiVariant(event: CommentaryEventType): number {
    const total = EVENT_VARIANT_COUNTS[event] || 1;
    for (let i = 0; i < total; i++) {
      if (!this.aiBlobCache.has(`${event}:${i}`)) {
        this.lastAiVariantByEvent.set(event, i);
        return i;
      }
    }
    return 0;
  }

  private async fetchAiAudioClip(
    event: CommentaryEventType,
    variant: number,
    ctx: CommentaryContext = {},
  ): Promise<string | null> {
    if (this.aiUnavailable || typeof fetch === 'undefined') return null;
    const key = `${event}:${variant}`;
    const existing = this.aiBlobCache.get(key);
    if (existing) return existing;

    const now = Date.now();
    if (now < this.nextAiRequestAt) {
      return null;
    }

    const pending = this.aiInFlight.get(key);
    if (pending) return pending;

    this.nextAiRequestAt = now + CLIENT_AI_PACE_MS;

    const job = (async (): Promise<string | null> => {
      try {
        const res = await fetch('/api/commentary/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event,
            variant,
            strikerName: ctx.strikerName,
            bowlerName: ctx.bowlerName,
            shotType: ctx.shotType ?? undefined,
            speedKmh: ctx.speedKmh,
            dismissalDetail: ctx.dismissalDetail,
          }),
        });
        if (res.status === 503) {
          this.aiUnavailable = true;
          this.clearWarmupTimer();
          return null;
        }
        if (res.status === 429) {
          const retryHeader = Number(res.headers.get('Retry-After'));
          const backoffMs =
            Number.isFinite(retryHeader) && retryHeader > 0
              ? retryHeader * 1000 + 1000
              : 60_000;
          this.nextAiRequestAt = Math.max(this.nextAiRequestAt, Date.now() + backoffMs);
          return null;
        }
        if (!res.ok) {
          return null;
        }
        const blob = await res.blob();
        if (!blob || blob.size === 0) return null;
        const url = URL.createObjectURL(blob);
        this.aiBlobCache.set(key, url);
        return url;
      } catch {
        return null;
      } finally {
        this.aiInFlight.delete(key);
      }
    })();

    this.aiInFlight.set(key, job);
    return job;
  }

  private scheduleNextWarmup(delayMs: number): void {
    this.clearWarmupTimer();
    if (
      typeof window === 'undefined' ||
      !this.enabled ||
      this.aiUnavailable ||
      this.warmupCursor >= WARMUP_EVENT_ORDER.length * 2
    ) {
      return;
    }

    this.warmupTimer = window.setTimeout(() => {
      this.warmupTimer = null;
      void this.runSingleWarmupStep();
    }, delayMs);
  }

  private async runSingleWarmupStep(): Promise<void> {
    if (!this.enabled || this.aiUnavailable) return;

    while (this.warmupCursor < WARMUP_EVENT_ORDER.length * 2) {
      const pass = Math.floor(this.warmupCursor / WARMUP_EVENT_ORDER.length);
      const evt = WARMUP_EVENT_ORDER[this.warmupCursor % WARMUP_EVENT_ORDER.length];
      this.warmupCursor++;

      const humanClips = this.clipMap.get(evt);
      if (humanClips && humanClips.length > 0) continue;
      const total = EVENT_VARIANT_COUNTS[evt] || 1;
      if (pass >= total) continue;
      if (this.aiBlobCache.has(`${evt}:${pass}`)) continue;

      const waitMs = Math.max(0, this.nextAiRequestAt - Date.now());
      if (waitMs > 0) {
        this.warmupCursor--;
        this.scheduleNextWarmup(waitMs + 400);
        return;
      }

      await this.fetchAiAudioClip(evt, pass);
      const nextDelay = Math.max(CLIENT_AI_PACE_MS, this.nextAiRequestAt - Date.now() + 400);
      this.scheduleNextWarmup(nextDelay);
      return;
    }
  }

  public trigger(event: CommentaryEventType, ctx: CommentaryContext = {}): void {
    if (!this.enabled) return;

    if (!this.manifestLoaded && !this.manifestLoading) {
      this.loadManifest();
    }

    const seq = ++this.triggerSeq;
    const canHear = !this.muted && this.volume > 0.01 && typeof Audio !== 'undefined';
    if (!canHear) return;

    // Priority 1: Always try genuine human-recorded commentator audio files first
    const humanClipUrl = this.pickNextHumanClip(event);
    if (humanClipUrl) {
      this.playAudioUrl(humanClipUrl);
      return;
    }

    // Priority 2: Server-side Gemini broadcast audio ONLY when real recordings are unavailable
    if (this.aiUnavailable) return;

    // Play immediately from local Blob cache if ready
    const cachedUrl = this.getCachedAiUrl(event);
    if (cachedUrl) {
      this.playAudioUrl(cachedUrl);
      return;
    }

    // Otherwise fetch cleanly if rate-limit window permits
    if (Date.now() < this.nextAiRequestAt) {
      return;
    }

    const variant = this.pickNextUncachedAiVariant(event);
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    void this.fetchAiAudioClip(event, variant, ctx).then((url) => {
      if (!url || !this.enabled || this.muted || this.volume <= 0.01) return;
      if (this.triggerSeq !== seq) return;
      const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;
      if (elapsedMs > 2800) return;
      this.playAudioUrl(url);
    });
  }

  private playAudioUrl(url: string): void {
    this.stopActiveAudio();
    const audio = new Audio(url);
    audio.volume = this.muted ? 0 : this.volume;
    audio.muted = this.muted;
    this.activeAudio = audio;
    stadiumAudio.setCommentaryDucking(true);

    const releaseDuck = () => {
      if (this.activeAudio === audio) {
        this.activeAudio = null;
      }
      stadiumAudio.setCommentaryDucking(false);
    };
    audio.addEventListener('ended', releaseDuck, { once: true });
    audio.addEventListener('error', releaseDuck, { once: true });
    audio.play().catch(releaseDuck);
  }

  public stopActiveAudio(): void {
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.src = '';
      this.activeAudio = null;
    }
    stadiumAudio.setCommentaryDucking(false);
  }

  public dispose(): void {
    this.clearWarmupTimer();
    this.stopActiveAudio();
    this.aiBlobCache.forEach((url) => {
      URL.revokeObjectURL(url);
    });
    this.aiBlobCache.clear();
  }
}

export const englishCommentary = new EnglishCommentaryManager();
