import React, { useState } from 'react';
import {
  Camera,
  Gauge,
  Play,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GraphicsQuality, UmpireCameraPerspective } from '../game/types';

interface TitleOverlayProps {
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  sfxVolume: number;
  crowdVolume: number;
  commentaryEnabled: boolean;
  commentaryVolume: number;
  defaultCamera: UmpireCameraPerspective;
  defaultMatchSpeed: number;
  onQuickPlay: () => void;
  onTournament: () => void;
  onPractice: () => void;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (vol: number) => void;
  onChangeCrowdVolume: (vol: number) => void;
  onToggleCommentary: () => void;
  onChangeCommentaryVolume: (vol: number) => void;
  onChangeDefaultCamera: (cam: UmpireCameraPerspective) => void;
  onChangeDefaultMatchSpeed: (speed: number) => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  graphicsQuality,
  muted,
  sfxVolume,
  crowdVolume,
  commentaryEnabled,
  commentaryVolume,
  defaultCamera,
  defaultMatchSpeed,
  onQuickPlay,
  onTournament,
  onPractice,
  onChangeGraphicsQuality,
  onToggleMute,
  onChangeSfxVolume,
  onChangeCrowdVolume,
  onToggleCommentary,
  onChangeCommentaryVolume,
  onChangeDefaultCamera,
  onChangeDefaultMatchSpeed,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const sfxPercent = muted ? 0 : Math.round(sfxVolume * 100);
  const crowdPercent = muted ? 0 : Math.round(crowdVolume * 100);
  const commPercent = muted || !commentaryEnabled ? 0 : Math.round(commentaryVolume * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#060d18]/80 via-[#060d18]/25 to-[#060d18]/75 pt-[max(10px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(14px,env(safe-area-inset-left))] pr-[max(14px,env(safe-area-inset-right))]">
      {/* Top Broadcast Header Bar */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#0b1526]/90 border border-[#253a5e] px-3.5 py-2.5 shadow-2xl">
          <svg viewBox="0 0 48 48" className="h-10 w-10 sm:h-11 sm:w-11 shrink-0" aria-hidden="true">
            <circle cx="24" cy="24" r="22" fill="#0f2744" stroke="#f97316" strokeWidth="2" />
            <rect x="16" y="21" width="2.4" height="17" rx="1" fill="#e6cb97" />
            <rect x="22.8" y="21" width="2.4" height="17" rx="1" fill="#e6cb97" />
            <rect x="29.6" y="21" width="2.4" height="17" rx="1" fill="#e6cb97" />
            <rect x="16.5" y="19" width="6.5" height="2" rx="1" fill="#22c55e" />
            <rect x="25" y="19" width="6.5" height="2" rx="1" fill="#22c55e" />
            <path
              d="M12 16 Q24 13 36 16"
              stroke="#ffffff"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M17 15 L19 9.5 Q24 8.5 29 9.5 L31 15 Z" fill="#ffffff" />
            <line x1="17.5" y1="13.8" x2="30.5" y2="13.8" stroke="#111317" strokeWidth="1.6" />
          </svg>

          <div>
            <p className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-orange-400">
              Three-Umpire Broadcast Edition
            </p>
            <h1 className="font-display text-xl sm:text-3xl font-extrabold uppercase tracking-tight text-white leading-none mt-0.5">
              MH Cricket Umpire Simulator
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute stadium audio' : 'Mute stadium audio'}
          className="pointer-events-auto flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0b1526]/90 hover:bg-[#13223b] border border-[#253a5e] px-3 text-xs font-bold text-slate-100 shadow-xl active:scale-95 transition cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-slate-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-emerald-400" />
          )}
          <span className="hidden sm:inline tabular-nums">{muted ? 'Muted' : `${sfxPercent}%`}</span>
        </button>
      </div>

      {/* Main Content Row: Open 3D Pitch on Left, Sleek 4-Button Menu on Right */}
      <div className="flex items-end justify-between gap-4 my-auto py-2">
        <div className="hidden md:flex flex-col gap-1.5 max-w-sm rounded-2xl bg-[#0b1526]/82 border border-[#253a5e]/90 px-4 py-3 text-white shadow-xl">
          <div className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-400">
            Live Match Officials
          </div>
          <p className="text-xs sm:text-sm text-slate-200 leading-snug">
            Command the middle in First-Person or Third-Person camera, monitor Square Leg alerts,
            and verify tight appeals with Ultra Edge, Hot Spot, and 3D Ball Tracking.
          </p>
          <div className="text-[11px] font-semibold text-slate-400 pt-0.5">
            8 International Teams · 4 Bangladesh Stadiums · Full AI Matchplay
          </div>
        </div>

        {/* 4-Option Primary Navigation Stack */}
        <div className="pointer-events-auto ml-auto flex w-full max-w-[330px] sm:max-w-[360px] flex-col gap-2">
          <button
            type="button"
            onClick={onQuickPlay}
            className="group flex min-h-[52px] w-full items-center justify-between rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] border border-emerald-300 px-4 py-2.5 text-slate-950 shadow-2xl transition cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950/15">
                <Play className="h-5 w-5 fill-slate-950" />
              </div>
              <div>
                <div className="font-display text-lg font-extrabold uppercase tracking-wide leading-none">
                  Quick Play
                </div>
                <div className="text-[11px] font-bold text-slate-900/80 mt-0.5">
                  International squads, Bangladesh grounds &amp; toss
                </div>
              </div>
            </div>
            <span className="text-xs font-black uppercase tracking-wider opacity-80">Play</span>
          </button>

          <button
            type="button"
            onClick={onTournament}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-[#0b1526]/92 hover:bg-[#142542] active:scale-[0.98] border border-[#2c456e] px-4 py-2 text-white shadow-xl transition cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-base font-extrabold uppercase tracking-wide leading-none">
                  Tournament
                </div>
                <div className="text-[11px] font-medium text-slate-300 mt-0.5">
                  4-Nation Bangladesh Cup knockout bracket
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-amber-300">Cup</span>
          </button>

          <button
            type="button"
            onClick={onPractice}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-[#0b1526]/92 hover:bg-[#142542] active:scale-[0.98] border border-[#2c456e] px-4 py-2 text-white shadow-xl transition cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-base font-extrabold uppercase tracking-wide leading-none">
                  Practice
                </div>
                <div className="text-[11px] font-medium text-slate-300 mt-0.5">
                  Unlimited overs · Decision & camera drills
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-sky-300">Nets</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-[#0b1526]/92 hover:bg-[#142542] active:scale-[0.98] border border-[#2c456e] px-4 py-2 text-white shadow-xl transition cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-400/15 text-orange-300">
                <Settings className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-base font-extrabold uppercase tracking-wide leading-none">
                  Settings
                </div>
                <div className="text-[11px] font-medium text-slate-300 mt-0.5">
                  Graphics {graphicsQuality.toUpperCase()} · Camera {defaultCamera.toUpperCase()} · Audio
                </div>
              </div>
            </div>
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Bottom Status Footer */}
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
        <span className="rounded-lg bg-[#0b1526]/85 border border-[#253a5e] px-2.5 py-1">
          On-Field Umpire · Leg Umpire · Third Umpire DRS
        </span>
        <span className="hidden sm:inline rounded-lg bg-[#0b1526]/85 border border-[#253a5e] px-2.5 py-1 tabular-nums">
          Landscape Ready · 8 Nations · 4 Bangladesh Venues
        </span>
      </div>

      {/* Settings Overlay Modal */}
      {settingsOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#050b14]/80 p-3">
          <div className="w-full max-w-lg max-h-[calc(100dvh-20px)] overflow-y-auto rounded-2xl bg-[#0b1526] border border-[#2c446e] p-4 sm:p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
                  Preferences
                </p>
                <h2 className="font-display text-xl font-extrabold uppercase tracking-tight">
                  Simulator Settings
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close Settings"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Graphics Quality */}
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <span>Graphics</span>
                  </span>
                  <span className="text-emerald-300">{graphicsQuality}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {QUALITY_OPTIONS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onChangeGraphicsQuality(q.id)}
                      className={`min-h-[44px] rounded-lg text-xs font-black transition cursor-pointer ${
                        graphicsQuality === q.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200 hover:bg-[#243f6b]'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Umpire Camera */}
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Camera className="h-4 w-4 text-sky-400" />
                    <span>Default Camera</span>
                  </span>
                  <span className="text-sky-300 uppercase">{defaultCamera}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeDefaultCamera('fpp')}
                    className={`min-h-[44px] rounded-lg px-2 text-xs font-black transition cursor-pointer ${
                      defaultCamera === 'fpp'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1a2f52] text-slate-200 hover:bg-[#243f6b]'
                    }`}
                  >
                    Umpire FPP
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDefaultCamera('tpp')}
                    className={`min-h-[44px] rounded-lg px-2 text-xs font-black transition cursor-pointer ${
                      defaultCamera === 'tpp'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1a2f52] text-slate-200 hover:bg-[#243f6b]'
                    }`}
                  >
                    Umpire TPP
                  </button>
                </div>
              </div>

              {/* Match Speed */}
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Gauge className="h-4 w-4 text-orange-400" />
                    <span>Match Speed</span>
                  </span>
                  <span className="text-orange-300 tabular-nums">{defaultMatchSpeed}x</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onChangeDefaultMatchSpeed(spd)}
                      className={`min-h-[44px] rounded-lg text-xs font-black tabular-nums transition cursor-pointer ${
                        defaultMatchSpeed === spd
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200 hover:bg-[#243f6b]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Sound & Commentary */}
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="flex min-h-[36px] items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200 cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-emerald-400" />
                    )}
                    <span>Audio: {muted ? 'Muted' : 'On'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCommentary}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-black transition cursor-pointer ${
                      commentaryEnabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#1a2f52] text-slate-300'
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
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 px-6 text-xs font-black uppercase tracking-wider text-slate-950 cursor-pointer"
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
