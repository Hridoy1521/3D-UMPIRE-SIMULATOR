import React from 'react';
import { Camera, Home, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { GraphicsQuality, UmpireCameraPerspective } from '../game/types';

interface PauseModalProps {
  muted: boolean;
  sfxVolume: number;
  crowdVolume: number;
  commentaryEnabled: boolean;
  commentaryVolume: number;
  graphicsQuality: GraphicsQuality;
  cameraPerspective: UmpireCameraPerspective;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
  onChangeCameraPerspective: (perspective: UmpireCameraPerspective) => void;
  onResume: () => void;
  onResetPosition: () => void;
  onResetScore: () => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (vol: number) => void;
  onChangeCrowdVolume: (vol: number) => void;
  onToggleCommentary: () => void;
  onChangeCommentaryVolume: (vol: number) => void;
  onExitToTitle: () => void;
}

const QUALITY_LEVELS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  sfxVolume,
  crowdVolume,
  commentaryEnabled,
  commentaryVolume,
  graphicsQuality,
  cameraPerspective,
  onChangeGraphicsQuality,
  onChangeCameraPerspective,
  onResume,
  onResetPosition,
  onResetScore,
  onToggleMute,
  onChangeSfxVolume,
  onChangeCrowdVolume,
  onToggleCommentary,
  onChangeCommentaryVolume,
  onExitToTitle,
}) => {
  const sfxPercent = muted ? 0 : Math.round(sfxVolume * 100);
  const crowdPercent = muted ? 0 : Math.round(crowdVolume * 100);
  const commPercent = muted || !commentaryEnabled ? 0 : Math.round(commentaryVolume * 100);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060d18]/75 p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-xs sm:max-w-sm max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl bg-[#0b1526] border border-[#253a5e] p-5 shadow-2xl text-white">
        <div className="mb-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-400">
            MH Cricket Umpire Simulator
          </p>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mt-0.5">
            Match Paused
          </h2>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-sm font-black text-slate-950 transition cursor-pointer"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            <span>Resume Match</span>
          </button>

          <div className="rounded-xl bg-[#162742] border border-[#2b426b] p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wider text-slate-300">
              <span className="flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-sky-400" />
                <span>Umpire Camera</span>
              </span>
              <span className="text-sky-300 uppercase">{cameraPerspective}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeCameraPerspective('fpp')}
                className={`min-h-[44px] rounded-lg text-xs font-black transition active:scale-95 cursor-pointer ${
                  cameraPerspective === 'fpp'
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-[#0f1c30] text-slate-200 hover:bg-[#1d3254]'
                }`}
              >
                First Person (FPP)
              </button>
              <button
                type="button"
                onClick={() => onChangeCameraPerspective('tpp')}
                className={`min-h-[44px] rounded-lg text-xs font-black transition active:scale-95 cursor-pointer ${
                  cameraPerspective === 'tpp'
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-[#0f1c30] text-slate-200 hover:bg-[#1d3254]'
                }`}
              >
                Third Person (TPP)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetPosition}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2b426b] active:scale-[0.98] text-sm font-bold text-white transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-orange-400" />
            <span>Reset Position & Camera</span>
          </button>

          <button
            type="button"
            onClick={onResetScore}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2b426b] active:scale-[0.98] text-sm font-bold text-white transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-emerald-400" />
            <span>Restart Match</span>
          </button>

          <div className="rounded-xl bg-[#162742] border border-[#2b426b] p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wider text-slate-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <span>Graphics Quality</span>
              </span>
              <span className="text-emerald-300">{graphicsQuality}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUALITY_LEVELS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeGraphicsQuality(q.id)}
                  className={`min-h-[44px] rounded-lg text-xs font-black transition active:scale-95 cursor-pointer ${
                    graphicsQuality === q.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#0f1c30] text-slate-200 hover:bg-[#1d3254]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#162742] border border-[#2b426b] p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex min-h-[38px] items-center gap-2 px-1 text-xs font-bold uppercase tracking-wider text-white transition cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-slate-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-orange-400" />
                )}
                <span>Sound: {muted ? 'Muted' : 'On'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleCommentary}
                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-black transition cursor-pointer ${
                  commentaryEnabled
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#0f1c30] text-slate-300 hover:bg-[#1d3254]'
                }`}
              >
                Commentary {commentaryEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>Match SFX</span>
                <span className="text-emerald-300 tabular-nums">{sfxPercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={sfxPercent}
                onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                aria-label="Match SFX Volume"
                className="h-2.5 w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>Stadium Crowd</span>
                <span className="text-sky-300 tabular-nums">{crowdPercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={crowdPercent}
                onChange={(e) => onChangeCrowdVolume(Number(e.target.value) / 100)}
                aria-label="Stadium Crowd Volume"
                className="h-2.5 w-full accent-sky-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>Commentary Volume</span>
                <span className="text-amber-300 tabular-nums">{commPercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={commPercent}
                disabled={!commentaryEnabled}
                onChange={(e) => onChangeCommentaryVolume(Number(e.target.value) / 100)}
                aria-label="Commentary Volume"
                className="h-2.5 w-full accent-amber-400 cursor-pointer disabled:opacity-40"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToTitle}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-[0.98] text-sm font-semibold text-slate-300 transition cursor-pointer"
          >
            <Home className="h-5 w-5" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
