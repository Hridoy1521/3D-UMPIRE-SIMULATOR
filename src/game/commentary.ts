import { stadiumAudio } from './audio';
import { ShotType } from './types';

export type CommentaryEventType =
  | 'dot'
  | 'runs_1'
  | 'runs_2'
  | 'runs_3'
  | 'four'
  | 'six'
  | 'appeal'
  | 'lbw_appeal'
  | 'inside_edge'
  | 'wicket'
  | 'out'
  | 'not_out'
  | 'lbw'
  | 'catch'
  | 'caught_behind'
  | 'run_out'
  | 'stumping'
  | 'over_complete'
  | 'wide'
  | 'no_ball'
  | 'bye'
  | 'leg_bye';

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

const IMPORTANT_EVENTS = new Set<CommentaryEventType>([
  'four',
  'six',
  'wicket',
  'out',
  'appeal',
  'lbw_appeal',
  'not_out',
  'lbw',
  'catch',
  'caught_behind',
  'run_out',
  'stumping',
  'over_complete',
]);

const DEFAULT_ORIGINAL_CLIPS: Partial<Record<CommentaryEventType, string[]>> = {
  runs_1: ['/assets/aistudio/1_run_audio_2ab20a8b.mp3'],
  runs_2: ['/assets/aistudio/2_runs_audio_9be51e10.mp3'],
  runs_3: ['/assets/aistudio/3_runs_audio_0a03bf4e.mp3'],
  four: ['/assets/aistudio/Four_audio_5d802c4d.mp3'],
  six: [
    '/assets/aistudio/Six_audio_9dde2aa6.mp3',
    '/assets/aistudio/ai_denoise_audio_1128_1811_8f7c9653.mp3',
  ],
  lbw_appeal: ['/assets/aistudio/LBW_appeal_audio_642a1240.mp3'],
  inside_edge: ['/assets/aistudio/Inside_edge_audio_4802bd8b.mp3'],
  wicket: ['/assets/aistudio/Wicket_audio_843eb6b8.mp3'],
  out: ['/assets/aistudio/Wicket_audio_843eb6b8.mp3'],
  lbw: ['/assets/aistudio/Wicket_audio_843eb6b8.mp3'],
  catch: ['/assets/aistudio/Wicket_audio_843eb6b8.mp3'],
  caught_behind: ['/assets/aistudio/Caught_behind_audio_628aca18.mp3'],
  run_out: ['/assets/aistudio/Wicket_audio_843eb6b8.mp3'],
  stumping: ['/assets/aistudio/Stumping_audio_f421bc7b.mp3'],
  no_ball: ['/assets/aistudio/No_ball_audio_3c51abbe.mp3'],
};

const IMPORTANT_PAUSE_AFTER_END_MS = 650;
const SHORT_PAUSE_AFTER_END_MS = 380;
const IMPORTANT_FALLBACK_TIMEOUT_MS = 13_500;
const SHORT_DELIVERY_SYNC_CAP_MS = 5_200;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Audio-Only English Cricket Commentary Manager.
 * Uses original human-recorded audio files only (no AI-generated voices or TTS).
 * Tracks actual HTMLAudioElement `ended` / `error` events with safe fallback timers
 * so deliveries wait cleanly for important commentary without ever freezing gameplay.
 */
class EnglishCommentaryManager {
  private enabled = true;
  private volume = 0.9;
  private muted = false;
  private manifestLoaded = false;
  private manifestLoading = false;

  private clipMap = new Map<CommentaryEventType, string[]>();
  private shuffleBags = new Map<CommentaryEventType, string[]>();
  private lastClipByEvent = new Map<CommentaryEventType, string>();

  private activeAudio: HTMLAudioElement | null = null;
  private activeCleanup: ((reason: 'ended' | 'error' | 'timeout' | 'stopped') => void) | null = null;
  private activeEvent: CommentaryEventType | null = null;
  private activeIsImportant = false;
  private activeStartedAt = 0;
  private activeSafetyTimer: number | null = null;
  private postCommentaryHoldUntil = 0;
  private postCommentaryWasImportant = false;
  private queuedEvent: CommentaryEventType | null = null;

  constructor() {
    (Object.keys(DEFAULT_ORIGINAL_CLIPS) as CommentaryEventType[]).forEach((evt) => {
      const urls = DEFAULT_ORIGINAL_CLIPS[evt];
      if (urls && urls.length > 0) {
        this.clipMap.set(evt, [...urls]);
      }
    });
  }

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
        // Manifest optional — default original audio mappings remain active
      })
      .finally(() => {
        this.manifestLoaded = true;
        this.manifestLoading = false;
      });
  }

  public registerClips(event: CommentaryEventType, urls: string[]): void {
    const clean = urls.filter((u) => typeof u === 'string' && u.trim().length > 0);
    if (clean.length === 0) return;
    const deduped = Array.from(new Set(clean));
    this.clipMap.set(event, deduped);
    this.shuffleBags.delete(event);
  }

  public hasClipsFor(event: CommentaryEventType): boolean {
    const list = this.clipMap.get(event);
    return Boolean(list && list.length > 0);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopActiveAudio();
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
    if (this.volume <= 0.01) {
      this.postCommentaryHoldUntil = 0;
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
    if (muted) {
      this.postCommentaryHoldUntil = 0;
    }
  }

  public getActiveEvent(): CommentaryEventType | null {
    return this.activeAudio ? this.activeEvent : null;
  }

  public isPlaying(): boolean {
    return this.activeAudio !== null;
  }

  /**
   * True while an important commentary clip (Four, Six, Wicket, Appeal, Out, Not Out, etc.)
   * is still playing or within its short post-commentary pause.
   */
  public isImportantCommentaryBlocking(): boolean {
    if (!this.enabled || this.muted || this.volume <= 0.01) return false;
    if (this.activeAudio !== null && this.activeIsImportant) {
      return true;
    }
    if (this.postCommentaryWasImportant && nowMs() < this.postCommentaryHoldUntil) {
      return true;
    }
    return false;
  }

  /**
   * True while automatic next-delivery should wait for active commentary + realistic post-clip pause.
   * Important events always wait for full `ended` completion; short events use a sensible timing cap
   * so gameplay remains smooth and responsive.
   */
  public isDeliverySyncBlocked(): boolean {
    if (!this.enabled || this.muted || this.volume <= 0.01) return false;
    const t = nowMs();
    if (this.activeAudio !== null) {
      if (this.activeIsImportant) return true;
      return t - this.activeStartedAt < SHORT_DELIVERY_SYNC_CAP_MS;
    }
    return t < this.postCommentaryHoldUntil;
  }

  private clearSafetyTimer(): void {
    if (this.activeSafetyTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeSafetyTimer);
      this.activeSafetyTimer = null;
    }
  }

  private pickNextClip(event: CommentaryEventType): string | null {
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

  public trigger(
    event: CommentaryEventType,
    _ctx: CommentaryContext = {},
    options: { queueAfterImportant?: boolean } = {},
  ): boolean {
    if (!this.enabled) return false;

    if (!this.manifestLoaded && !this.manifestLoading) {
      this.loadManifest();
    }

    const canHear = !this.muted && this.volume > 0.01 && typeof Audio !== 'undefined';
    if (!canHear) return false;

    const clipUrl = this.pickNextClip(event);
    if (!clipUrl) {
      return false;
    }

    if (options.queueAfterImportant && this.activeAudio && this.activeIsImportant) {
      this.queuedEvent = event;
      return true;
    }

    this.queuedEvent = null;
    this.playAudioUrl(clipUrl, event);
    return true;
  }

  private scheduleSafetyTimeout(ms: number, onTimeout: () => void): void {
    this.clearSafetyTimer();
    if (typeof window === 'undefined') return;
    this.activeSafetyTimer = window.setTimeout(() => {
      this.activeSafetyTimer = null;
      onTimeout();
    }, ms);
  }

  private playAudioUrl(url: string, event: CommentaryEventType): void {
    this.stopActiveAudio({ preserveQueue: true });

    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = this.muted ? 0 : this.volume;
    audio.muted = this.muted;

    const isImportant = IMPORTANT_EVENTS.has(event);
    this.activeAudio = audio;
    this.activeEvent = event;
    this.activeIsImportant = isImportant;
    this.activeStartedAt = nowMs();
    this.postCommentaryHoldUntil = 0;
    this.postCommentaryWasImportant = false;
    stadiumAudio.setCommentaryDucking(true);

    let finalized = false;

    const onEnded = () => finalize('ended');
    const onError = () => finalize('error');
    const onLoadedMetadata = () => {
      if (finalized || this.activeAudio !== audio) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        const capMs = isImportant
          ? Math.min(16_000, Math.ceil(audio.duration * 1000) + 1800)
          : Math.min(7_000, Math.ceil(audio.duration * 1000) + 1200);
        this.scheduleSafetyTimeout(capMs, () => finalize('timeout'));
      }
    };

    const finalize = (reason: 'ended' | 'error' | 'timeout' | 'stopped') => {
      if (finalized) return;
      finalized = true;

      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      this.clearSafetyTimer();

      if (this.activeAudio === audio) {
        this.activeAudio = null;
        this.activeCleanup = null;
        this.activeEvent = null;
        this.activeIsImportant = false;
        stadiumAudio.setCommentaryDucking(false);

        if (reason === 'stopped') {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          this.postCommentaryHoldUntil = 0;
          this.postCommentaryWasImportant = false;
          return;
        }

        if (reason === 'ended') {
          const nextQueued = this.queuedEvent;
          this.queuedEvent = null;
          if (nextQueued && this.enabled && !this.muted && this.volume > 0.01) {
            const nextClip = this.pickNextClip(nextQueued);
            if (nextClip) {
              this.playAudioUrl(nextClip, nextQueued);
              return;
            }
          }
          this.postCommentaryWasImportant = isImportant;
          this.postCommentaryHoldUntil =
            nowMs() + (isImportant ? IMPORTANT_PAUSE_AFTER_END_MS : SHORT_PAUSE_AFTER_END_MS);
        } else {
          // On load/play error or timeout, never freeze or block gameplay
          this.queuedEvent = null;
          this.postCommentaryHoldUntil = 0;
          this.postCommentaryWasImportant = false;
        }
      }
    };

    this.activeCleanup = finalize;
    audio.addEventListener('ended', onEnded, { once: true });
    audio.addEventListener('error', onError, { once: true });
    audio.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });

    const initialCapMs = isImportant ? IMPORTANT_FALLBACK_TIMEOUT_MS : 6_200;
    this.scheduleSafetyTimeout(initialCapMs, () => finalize('timeout'));

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => finalize('error'));
    }
  }

  public stopActiveAudio(options: { preserveQueue?: boolean } = {}): void {
    if (!options.preserveQueue) {
      this.queuedEvent = null;
    }
    this.postCommentaryHoldUntil = 0;
    this.postCommentaryWasImportant = false;
    if (this.activeCleanup) {
      this.activeCleanup('stopped');
    } else if (this.activeAudio) {
      this.clearSafetyTimer();
      this.activeAudio.pause();
      this.activeAudio.removeAttribute('src');
      this.activeAudio = null;
      this.activeEvent = null;
      this.activeIsImportant = false;
      stadiumAudio.setCommentaryDucking(false);
    } else {
      stadiumAudio.setCommentaryDucking(false);
    }
  }

  public dispose(): void {
    this.stopActiveAudio();
  }
}

export const englishCommentary = new EnglishCommentaryManager();
