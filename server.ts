import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;

type CommentaryEvent =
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

interface CommentaryPromptContext {
  strikerName?: string;
  bowlerName?: string;
  shotType?: string;
  speedKmh?: number;
  dismissalDetail?: string;
}

const VALID_EVENTS = new Set<CommentaryEvent>([
  'dot',
  'runs_1',
  'runs_2',
  'runs_3',
  'four',
  'six',
  'wicket',
  'appeal',
  'wide',
  'no_ball',
  'bye',
  'leg_bye',
  'not_out',
]);

const SHOT_LABELS: Record<string, string> = {
  defensive: 'solid defensive block',
  straight_drive: 'crisp straight drive',
  cover_drive: 'flowing cover drive',
  pull: 'commanding pull shot',
  cut: 'sharp square cut',
  lofted_drive: 'lofted drive',
  sweep: 'sweeping stroke',
};

const SCRIPT_TEMPLATES: Record<CommentaryEvent, ((ctx: CommentaryPromptContext) => string)[]> = {
  dot: [
    (ctx) =>
      `No run! ${ctx.bowlerName ?? 'The bowler'} keeps ${ctx.strikerName ?? 'the batter'} honest with a tight dot ball.`,
    () => `Right on the money! Tight line and length, blocked cleanly for no run.`,
    (ctx) => `Well bowled at ${ctx.speedKmh ?? 135} kilometers an hour, zero taken.`,
  ],
  runs_1: [
    (ctx) => `Quick single! ${ctx.strikerName ?? 'The batter'} works it into the gap and rotates strike.`,
    () => `Sharp calling and brisk running between the wickets for a single.`,
    (ctx) => `Cleanly placed ${ctx.shotType && SHOT_LABELS[ctx.shotType] ? `off a ${SHOT_LABELS[ctx.shotType]}` : 'into space'} for one run.`,
  ],
  runs_2: [
    () => `Two good runs! Hard running puts pressure on the deep fielder.`,
    (ctx) => `${ctx.strikerName ?? 'The batter'} collects a comfortable brace into the outfield gap.`,
  ],
  runs_3: [
    () => `Three runs! Chased down right before the rope, athletic running between the wickets.`,
    () => `Timed deep into the outfield, brilliant fielding saves four as they come back for three.`,
  ],
  four: [
    (ctx) =>
      `Four! Cracking ${ctx.shotType && SHOT_LABELS[ctx.shotType] ? SHOT_LABELS[ctx.shotType] : 'stroke'} by ${ctx.strikerName ?? 'the batter'}, races away to the fence!`,
    () => `Pierces the infield like a bullet! Four runs, pure timing!`,
    () => `One bounce and over the rope for four! Glorious boundary!`,
  ],
  six: [
    (ctx) => `Six! Massive strike by ${ctx.strikerName ?? 'the batter'}, sails clean over the ropes!`,
    () => `Up and over! Out of the middle of the bat, maximum six into the stands!`,
    () => `That is huge! Clears the boundary on the full for six runs!`,
  ],
  wicket: [
    (ctx) => `Out! Huge breakthrough for ${ctx.bowlerName ?? 'the bowling side'} as the finger goes up!`,
    (ctx) =>
      `Wicket! ${ctx.strikerName ?? 'The batter'} has to walk back! Massive roar around the ground!`,
    () => `Gone! Clinical execution and the fielding side erupts in celebration!`,
  ],
  appeal: [
    (ctx) => `Big shout from ${ctx.bowlerName ?? 'the bowler'} and the keeper! Over to the umpire now.`,
    () => `Howzat! Intense appeal ringing around the stadium!`,
  ],
  wide: [
    () => `Wide ball signaled by the umpire, drifting outside the guideline.`,
    () => `Too wide! Both arms stretched, extra run awarded to the batting side.`,
  ],
  no_ball: [
    () => `No ball! Front foot over the popping crease, costly overstep!`,
    () => `No ball signaled by the umpire! Extra run awarded.`,
  ],
  bye: [
    () => `Past the wicketkeeper, the batters sneak through for byes!`,
    () => `Bye signaled by the umpire, extras added to the total.`,
  ],
  leg_bye: [
    () => `Off the pads and away into the gap, leg bye signaled!`,
    () => `Struck on the pad as they hurry across for leg byes.`,
  ],
  not_out: [
    (ctx) => `Not out! The umpire shakes his head and ${ctx.strikerName ?? 'the batter'} survives!`,
    () => `Decision stays not out! Tense moment, play continues.`,
  ],
};

function getBroadcastStyle(event: CommentaryEvent): string {
  switch (event) {
    case 'six':
    case 'wicket':
      return 'Electrifying, enthusiastic international English cricket stadium commentator calling a huge moment live on TV';
    case 'four':
    case 'appeal':
      return 'Excited, expressive international English cricket TV commentator calling live action';
    default:
      return 'Natural, crisp, authoritative international English cricket broadcast commentator calling ball-by-ball play';
  }
}

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

const DISK_CACHE_DIR = path.resolve(process.cwd(), '.cache', 'commentary');
const MIN_UPSTREAM_INTERVAL_MS = 21_000;

const audioCache = new Map<string, Buffer>();
const inFlightRequests = new Map<string, Promise<{ wav: Buffer | null; retryAfterSec?: number }>>();
let lastUpstreamCallAt = 0;
let rateLimitedUntil = 0;

function getDiskCachePath(event: CommentaryEvent, idx: number): string {
  return path.join(DISK_CACHE_DIR, `${event}_${idx}.wav`);
}

function readCachedWav(event: CommentaryEvent, idx: number): Buffer | null {
  const key = `${event}:${idx}`;
  const mem = audioCache.get(key);
  if (mem) return mem;

  const filePath = getDiskCachePath(event, idx);
  if (fs.existsSync(filePath)) {
    try {
      const buf = fs.readFileSync(filePath);
      if (buf.length > 44) {
        audioCache.set(key, buf);
        return buf;
      }
    } catch {
      // Ignore corrupt disk cache entry
    }
  }
  return null;
}

function writeDiskCache(event: CommentaryEvent, idx: number, wav: Buffer): void {
  try {
    fs.mkdirSync(DISK_CACHE_DIR, { recursive: true });
    fs.writeFileSync(getDiskCachePath(event, idx), wav);
  } catch {
    // Non-fatal if filesystem is read-only
  }
}

function findAnyCachedVariantForEvent(event: CommentaryEvent): Buffer | null {
  const count = SCRIPT_TEMPLATES[event].length;
  for (let i = 0; i < count; i++) {
    const cached = readCachedWav(event, i);
    if (cached) return cached;
  }
  return null;
}

function parseRetryDelayMs(errMsg: string): number {
  const secMatch = errMsg.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
  if (secMatch) {
    return Math.ceil(Number(secMatch[1]) * 1000) + 1500;
  }
  const pleaseMatch = errMsg.match(/retry in (\d+(?:\.\d+)?)s/i);
  if (pleaseMatch) {
    return Math.ceil(Number(pleaseMatch[1]) * 1000) + 1500;
  }
  return 60_000;
}

async function synthesizeCommentaryWav(
  event: CommentaryEvent,
  variant: number,
  ctx: CommentaryPromptContext,
): Promise<{ wav: Buffer | null; retryAfterSec?: number }> {
  const templates = SCRIPT_TEMPLATES[event];
  const idx = Math.abs(variant) % templates.length;
  const line = templates[idx](ctx);
  const cacheKey = `${event}:${idx}`;

  const existing = readCachedWav(event, idx);
  if (existing) {
    return { wav: existing };
  }

  const now = Date.now();
  if (now < rateLimitedUntil || now - lastUpstreamCallAt < MIN_UPSTREAM_INTERVAL_MS) {
    const alt = findAnyCachedVariantForEvent(event);
    if (alt) {
      return { wav: alt };
    }
    const waitMs = Math.max(
      rateLimitedUntil - now,
      MIN_UPSTREAM_INTERVAL_MS - (now - lastUpstreamCallAt),
      1000,
    );
    return { wav: null, retryAfterSec: Math.ceil(waitMs / 1000) };
  }

  const pending = inFlightRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const ai = getAiClient();
  if (!ai) {
    return { wav: null };
  }

  lastUpstreamCallAt = now;

  const job = (async (): Promise<{ wav: Buffer | null; retryAfterSec?: number }> => {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: line,
                speechMetadata: {
                  style: getBroadcastStyle(event),
                },
              } as { text: string; speechMetadata: { style: string } },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Charon' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return { wav: null };
      }
      const wavBuffer = Buffer.from(base64Audio, 'base64');
      audioCache.set(cacheKey, wavBuffer);
      writeDiskCache(event, idx, wavBuffer);
      return { wav: wavBuffer };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        const delayMs = parseRetryDelayMs(msg);
        rateLimitedUntil = Date.now() + delayMs;
        const alt = findAnyCachedVariantForEvent(event);
        if (alt) {
          return { wav: alt };
        }
        return { wav: null, retryAfterSec: Math.ceil(delayMs / 1000) };
      }
      console.warn('[commentary] TTS fallback error:', msg);
      return { wav: null };
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, job);
  return job;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/commentary/audio', async (req, res) => {
    const body = req.body as {
      event?: string;
      variant?: number;
      strikerName?: string;
      bowlerName?: string;
      shotType?: string;
      speedKmh?: number;
      dismissalDetail?: string;
    };

    const event = body?.event as CommentaryEvent | undefined;
    if (!event || !VALID_EVENTS.has(event)) {
      res.status(400).json({ error: 'Invalid commentary event' });
      return;
    }

    if (!getAiClient()) {
      res.status(503).json({ error: 'Gemini commentary audio unavailable: GEMINI_API_KEY not configured' });
      return;
    }

    const variant = typeof body.variant === 'number' && Number.isFinite(body.variant) ? body.variant : 0;
    const result = await synthesizeCommentaryWav(event, variant, {
      strikerName: typeof body.strikerName === 'string' ? body.strikerName : undefined,
      bowlerName: typeof body.bowlerName === 'string' ? body.bowlerName : undefined,
      shotType: typeof body.shotType === 'string' ? body.shotType : undefined,
      speedKmh: typeof body.speedKmh === 'number' ? body.speedKmh : undefined,
      dismissalDetail: typeof body.dismissalDetail === 'string' ? body.dismissalDetail : undefined,
    });

    if (!result.wav) {
      if (result.retryAfterSec) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(429).json({
          error: 'Commentary voice rate limit active',
          retryAfterSeconds: result.retryAfterSec,
        });
        return;
      }
      res.status(502).json({ error: 'Failed to generate commentary audio' });
      return;
    }

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.wav);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
