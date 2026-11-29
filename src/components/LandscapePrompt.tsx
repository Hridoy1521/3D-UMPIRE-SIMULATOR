import React, { useEffect, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';

async function attemptLandscapeLock(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen().catch(() => {});
      }
    }
  } catch {
    // Ignore if browser or iframe restricts fullscreen
  }

  try {
    const ori = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (ori && typeof ori.lock === 'function') {
      await ori.lock('landscape').catch(() => {});
    }
  } catch {
    // Ignore if browser restricts orientation lock
  }
}

export async function trySoftLockLandscape(): Promise<void> {
  try {
    const ori = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (ori && typeof ori.lock === 'function') {
      await ori.lock('landscape').catch(() => {});
    }
  } catch {
    // Safe no-op on browsers that require fullscreen before orientation lock
  }
}

function isMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  return h > w && (coarse || w < 768);
}

export const LandscapePrompt: React.FC = () => {
  const [portrait, setPortrait] = useState<boolean>(() => isMobilePortrait());
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const next = isMobilePortrait();
      setPortrait(next);
      if (!next) {
        setDismissed(false);
      }
    };
    const delayedCheck = () => {
      check();
      window.setTimeout(check, 120);
    };

    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', delayedCheck);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', delayedCheck);
    };
  }, []);

  if (!portrait || dismissed) return null;

  return (
    <div
      role="dialog"
      aria-label="Rotate to Landscape"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060d18]/92 p-6 text-white backdrop-blur-sm"
    >
      <div className="w-full max-w-xs rounded-2xl border border-[#2c446e] bg-[#0b1526] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-400/50 bg-orange-500/15 text-orange-400">
          <div className="relative flex items-center justify-center">
            <Smartphone className="h-9 w-9 rotate-90 transition-transform" />
            <RotateCw className="absolute -right-2 -top-2 h-4 w-4 text-emerald-400 animate-spin" style={{ animationDuration: '3.5s' }} />
          </div>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-400">
          Landscape Recommended
        </p>
        <h2 className="mt-1 text-lg font-black tracking-tight">
          Rotate Device to Landscape
        </h2>
        <p className="mt-2 text-xs font-medium leading-relaxed text-slate-300">
          MH Cricket Umpire Simulator is built for widescreen landscape play with full pitch framing and thumb controls.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              void attemptLandscapeLock();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-sm font-black text-slate-950 transition cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
            <span>Switch to Landscape</span>
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300 transition cursor-pointer"
          >
            Continue in Portrait
          </button>
        </div>
      </div>
    </div>
  );
};
