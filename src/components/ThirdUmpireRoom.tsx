import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  ChevronDown,
  Eye,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Target,
  Tv,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ThirdUmpireCamAngle,
  ThirdUmpirePanel,
  ThirdUmpireVerdict,
  UmpireHudInfo,
} from '../game/types';

interface ThirdUmpireRoomProps {
  hudInfo: UmpireHudInfo;
  onSelectCamAngle: (angle: ThirdUmpireCamAngle) => void;
  onSelectPanel: (panel: ThirdUmpirePanel) => void;
  onSetHotSpotZoom: (zoom: number) => void;
  onAdjustUltraEdgeZoom: (side: 'left' | 'right', delta: number) => void;
  onAdjustBallTrackZoom: (delta: number) => void;
  onSetSoftSignal: (sig: 'OUT' | 'NOT_OUT') => void;
  onTogglePlayPause: () => void;
  onStepFrame: (delta: number) => void;
  onSeekFrame: (frame: number) => void;
  onSelectSpeed: (speed: number) => void;
  onReplayBallTracking: () => void;
  onBackToLeg: () => void;
  onBackToFirst: () => void;
  onPauseMatch: () => void;
  onSubmitVerdict: (verdict: ThirdUmpireVerdict) => void;
}

const CAM_ANGLES: { id: ThirdUmpireCamAngle; label: string }[] = [
  { id: 'front_on', label: 'Front' },
  { id: 'side_on', label: 'Side' },
  { id: 'behind_stumps', label: 'Behind Stumps' },
  { id: 'square_leg', label: 'Square Leg' },
  { id: 'leg_umpire', label: 'Leg Umpire View' },
  { id: 'gallery', label: 'Gallery View' },
  { id: 'commentary_box', label: 'Commentary Box View' },
  { id: 'top_down', label: 'Top' },
  { id: 'boundary_catch', label: 'Catch / Rope' },
  { id: 'giant_screen', label: 'Giant Screen' },
];

const PANELS: {
  id: ThirdUmpirePanel;
  label: string;
  icon: 'view' | 'ultra' | 'track' | 'hot';
}[] = [
  { id: 'view', label: '3D Replay', icon: 'view' },
  { id: 'ultra_edge', label: 'Ultra Edge', icon: 'ultra' },
  { id: 'ball_tracking', label: 'Ball Tracking', icon: 'track' },
  { id: 'hot_spot', label: 'Hot Spot', icon: 'hot' },
];

const REPLAY_SPEEDS = [0.1, 0.25, 0.5, 1];
const HOTSPOT_ZOOMS = [1, 2, 3];

export const ThirdUmpireRoom: React.FC<ThirdUmpireRoomProps> = ({
  hudInfo,
  onSelectCamAngle,
  onSelectPanel,
  onSetHotSpotZoom,
  onAdjustUltraEdgeZoom,
  onAdjustBallTrackZoom,
  onSetSoftSignal,
  onTogglePlayPause,
  onStepFrame,
  onSeekFrame,
  onSelectSpeed,
  onReplayBallTracking,
  onBackToLeg,
  onBackToFirst,
  onPauseMatch,
  onSubmitVerdict,
}) => {
  const [fullScreenReview, setFullScreenReview] = useState(false);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [drsMenuOpen, setDrsMenuOpen] = useState(false);

  const { thirdUmpire, reviewSummary } = hudInfo;
  const maxFrame = Math.max(1, thirdUmpire.totalFrames - 1);
  const activePanel = thirdUmpire.activePanel;
  const center = thirdUmpire.currentFrame;

  // Physics-strict 57-sample waveform centered on currentFrame.
  // Flat baseline unless an actual collision marker exists at that frame.
  const halfWin = 28;
  const bars: {
    x: number;
    h: number;
    kind: 'bat' | 'glove' | 'pad' | 'stump' | 'bounce' | 'flat';
  }[] = [];

  for (let offset = -halfWin; offset <= halfWin; offset++) {
    const f = center + offset;
    let amp = 2;
    let kind: 'bat' | 'glove' | 'pad' | 'stump' | 'bounce' | 'flat' = 'flat';

    for (const m of thirdUmpire.markers) {
      const dist = Math.abs(f - m.frame);
      if (m.type === 'bat' && dist <= 2) {
        const val = dist === 0 ? 64 : dist === 1 ? 42 : 18;
        if (val > amp) {
          amp = val;
          kind = 'bat';
        }
      } else if (m.type === 'glove' && dist <= 2) {
        const val = dist === 0 ? 54 : dist === 1 ? 34 : 14;
        if (val > amp) {
          amp = val;
          kind = 'glove';
        }
      } else if (m.type === 'catch' && dist <= 2) {
        const val = dist === 0 ? 48 : dist === 1 ? 28 : 12;
        if (val > amp) {
          amp = val;
          kind = 'bat';
        }
      } else if ((m.type === 'stump' || m.type === 'stumping') && dist <= 3) {
        const val = dist === 0 ? 60 : dist === 1 ? 40 : dist === 2 ? 22 : 10;
        if (val > amp) {
          amp = val;
          kind = 'stump';
        }
      } else if (m.type === 'pad' && dist <= 4) {
        const val = dist === 0 ? 34 : dist === 1 ? 26 : dist === 2 ? 18 : 10;
        if (val > amp) {
          amp = val;
          kind = 'pad';
        }
      } else if (m.type === 'bounce' && dist <= 2) {
        const val = dist === 0 ? 22 : dist === 1 ? 13 : 6;
        if (val > amp) {
          amp = val;
          kind = 'bounce';
        }
      } else if ((m.type === 'boundary' || m.type === 'short_run') && dist <= 2) {
        const val = dist === 0 ? 28 : dist === 1 ? 16 : 8;
        if (val > amp) {
          amp = val;
          kind = 'pad';
        }
      }
    }

    bars.push({ x: offset + halfWin, h: Math.min(66, amp), kind });
  }

  const activeFrameMarker = thirdUmpire.markers.find((m) => Math.abs(m.frame - center) <= 2);

  const isBoundaryReview =
    reviewSummary.boundaryCrossed || hudInfo.activeAppeal === 'BOUNDARY';

  const buildIncidentEvidenceText = (): string => {
    if (reviewSummary.shortRunDetected) {
      const endName = reviewSummary.shortRunEnd === 'south' ? 'South' : 'North';
      return `Short Run: ${reviewSummary.shortRunCount} turned 22cm short of ${endName} crease`;
    }
    if (reviewSummary.runOutAttempted || reviewSummary.stumpedByKeeper) {
      const cm = Math.round(Math.abs(reviewSummary.creaseMarginMeters) * 100);
      return reviewSummary.batsmanOutOfCrease
        ? `Crease Evidence: ${cm}cm short / outside popping crease when bails broke`
        : `Crease Evidence: ${cm}cm grounded behind popping crease`;
    }
    if (reviewSummary.keeperDroppedCatch) {
      return 'Keeper Drop Evidence: Ball spilled off keeper gloves onto turf (NOT OUT)';
    }
    if (reviewSummary.keeperCleanCatch) {
      return 'Catch Behind Evidence: Cleanly gathered in keeper gloves before ground contact';
    }
    if (reviewSummary.caughtInField) {
      const cm = Math.round(reviewSummary.catchHeightMeters * 100);
      return `Catch Evidence: ${cm}cm above turf · ${reviewSummary.bouncedBeforeCatch ? 'Bounced before catch' : 'No bounce detected'}`;
    }
    if (isBoundaryReview) {
      const hCm = Math.round(reviewSummary.boundaryHeightAtRope * 100);
      return `Boundary Evidence: ${reviewSummary.boundaryBouncedBeforeRope ? 'Bounced before rope' : `Cleared rope @ ${hCm}cm`}`;
    }
    if (reviewSummary.batBeforePad) {
      return 'Inside Edge onto Pad — Bat first (NOT OUT LBW)';
    }
    if (reviewSummary.hitPad && (reviewSummary.hitBat || reviewSummary.hitGlove)) {
      const edgeTag =
        reviewSummary.edgeSide === 'inside'
          ? 'Inside Edge'
          : reviewSummary.edgeSide === 'outside'
            ? 'Outside Edge'
            : reviewSummary.hitBat
              ? 'Bat'
              : 'Glove';
      return `${edgeTag} & Pad: Bat=${reviewSummary.hitBat ? 'Y' : 'N'} · Glove=${reviewSummary.hitGlove ? 'Y' : 'N'} · Pad=${reviewSummary.hitPad ? 'Y' : 'N'}`;
    }
    if (reviewSummary.hitBat && reviewSummary.edgeSide !== 'none') {
      const edgeTag = reviewSummary.edgeSide === 'inside' ? 'Inside Edge' : 'Outside Edge';
      return `${edgeTag} detected · Glove=${reviewSummary.hitGlove ? 'Y' : 'N'} · Stump=${reviewSummary.hitStump ? 'Y' : 'N'}`;
    }
    if (reviewSummary.hitPad) {
      return `LBW Evidence: ${reviewSummary.pitchingLabel} · Impact ${reviewSummary.impactLabel} · ${reviewSummary.wicketsLabel}`;
    }
    if (reviewSummary.hitWicket) {
      return 'Hit Wicket Evidence: Batter disturbed stumps in crease';
    }
    return `Telemetry: Bat=${reviewSummary.hitBat ? 'Y' : 'N'} · Glove=${reviewSummary.hitGlove ? 'Y' : 'N'} · Pad=${reviewSummary.hitPad ? 'Y' : 'N'} · Stump=${reviewSummary.hitStump ? 'Y' : 'N'}`;
  };

  const statusBadgeClass = (
    kind:
      | 'inline'
      | 'outside_off'
      | 'outside_leg'
      | 'full_toss'
      | 'hitting'
      | 'missing'
      | 'umpires_call'
      | 'none',
  ) => {
    if (kind === 'hitting') return 'bg-orange-500 text-slate-950';
    if (kind === 'inline' || kind === 'missing' || kind === 'outside_off') {
      return 'bg-emerald-500 text-slate-950';
    }
    if (kind === 'umpires_call' || kind === 'outside_leg' || kind === 'full_toss') {
      return 'bg-amber-400 text-slate-950';
    }
    return 'bg-[#1a2f52] text-slate-200';
  };

  const batMarker = thirdUmpire.markers.find((m) => m.type === 'bat');
  const gloveMarker = thirdUmpire.markers.find((m) => m.type === 'glove');
  const padMarker = thirdUmpire.markers.find((m) => m.type === 'pad');

  const hotSpotHasMark =
    (reviewSummary.hitBat && (!batMarker || center >= batMarker.frame)) ||
    (reviewSummary.hitGlove && (!gloveMarker || center >= gloveMarker.frame)) ||
    (reviewSummary.hitPad && (!padMarker || center >= padMarker.frame));

  const wavePath = bars
    .map((b, idx) => {
      const px = idx * 5 + 2.5;
      const py = 64 - Math.min(60, b.h);
      return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  // DEDICATED FULL-SCREEN HOT SPOT THERMAL IR VIEW (Monochrome B&W IR across entire screen)
  if (activePanel === 'hot_spot') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))]">
        {/* Minimal Corner Top Bar */}
        <div className="flex items-start justify-between gap-1.5">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-black/82 border border-white/25 px-1.5 py-1 text-white shadow-xl"
          >
            <Flame className="h-3.5 w-3.5 text-white shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase pr-0.5">
              Hot Spot IR
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black ${
                hotSpotHasMark ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {hotSpotHasMark ? 'MARK DETECTED' : 'NO MARK'}
            </span>
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1"
          >
            <div className="flex items-center gap-1 rounded-xl bg-black/82 border border-white/25 p-1 text-white">
              <button
                type="button"
                onClick={() => onSetHotSpotZoom(Math.max(1, thirdUmpire.hotSpotZoom - 0.5))}
                aria-label="Hot Spot Zoom Out"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              {HOTSPOT_ZOOMS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => onSetHotSpotZoom(z)}
                  className={`h-8 rounded-lg px-2 text-[10px] sm:text-[11px] font-black cursor-pointer ${
                    Math.abs(thirdUmpire.hotSpotZoom - z) < 0.1
                      ? 'bg-white text-black'
                      : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                  }`}
                >
                  {z}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => onSetHotSpotZoom(Math.min(3, thirdUmpire.hotSpotZoom + 0.5))}
                aria-label="Hot Spot Zoom In"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onSelectPanel('view')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-xl bg-white text-black hover:bg-zinc-200 px-2.5 text-[10px] sm:text-[11px] font-black shadow-xl cursor-pointer"
            >
              <span>Exit Hot Spot</span>
            </button>
          </div>
        </div>

        {/* Minimal Corner Bottom Controls: Frame Step + Slow Mo + Pause/Play */}
        <div className="flex items-end justify-between gap-1.5">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-black/82 border border-white/25 p-1 text-white shadow-xl"
          >
            <button
              type="button"
              onClick={() => onStepFrame(-1)}
              aria-label="Previous Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={thirdUmpire.paused ? 'Play Replay' : 'Pause Replay'}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-white text-black hover:bg-zinc-200 cursor-pointer"
            >
              {thirdUmpire.paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(1)}
              aria-label="Next Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[10px] sm:text-[11px] font-mono font-bold tabular-nums text-zinc-200">
              {thirdUmpire.currentFrame}/{maxFrame}
            </span>
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-black/82 border border-white/25 p-1 text-white shadow-xl"
          >
            {REPLAY_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onSelectSpeed(spd)}
                className={`h-8 sm:h-9 rounded-lg px-2 text-[10px] sm:text-[11px] font-black tabular-nums cursor-pointer ${
                  thirdUmpire.speed === spd
                    ? 'bg-white text-black'
                    : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // DEDICATED HAWK-EYE BROADCAST BALL TRACKING VIEW:
  // Left side: separate PITCHING, IMPACT and WICKETS results
  // Right side: animated 3D ball trajectory + predicted path toward stumps with independent Zoom In/Out
  if (activePanel === 'ball_tracking') {
    const trackMax = Math.max(1, thirdUmpire.ballTrackTotalFrames - 1);
    const trackFrame = thirdUmpire.ballTrackFrame;
    const bounceAt = thirdUmpire.ballTrackBounceFrame;
    const impactAt = thirdUmpire.ballTrackImpactFrame;
    const wicketAt = thirdUmpire.ballTrackWicketFrame;

    const reachedBounce = bounceAt >= 0 && trackFrame >= bounceAt;
    const reachedImpact = impactAt >= 0 && trackFrame >= impactAt;
    const reachedWicket = wicketAt >= 0 && trackFrame >= Math.max(0, wicketAt - 1);

    const activeStage = reachedWicket
      ? 'WICKETS'
      : reachedImpact
        ? 'IMPACT'
        : reachedBounce
          ? 'PITCHING'
          : 'FLIGHT';

    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))]">
        {/* Very Compact Top Header + Independent Ball Tracking Zoom Controls */}
        <div className="flex items-center justify-between gap-1.5">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0b1526]/92 border border-[#2c446e] px-2 py-1 text-white shadow-xl"
          >
            <Target className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-emerald-300">
              Ball Tracking
            </span>
            <span className="rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-emerald-200">
              {activeStage}
            </span>
            {hudInfo.drsChallengeActive && (
              <span className="rounded bg-amber-400/20 border border-amber-400/60 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-amber-300">
                DRS REVIEW
              </span>
            )}
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1"
          >
            <div className="flex items-center gap-1 rounded-xl bg-[#0b1526]/92 border border-[#2c446e] p-1 text-white shadow-xl">
              <button
                type="button"
                onClick={() => onAdjustBallTrackZoom(-0.35)}
                aria-label="Ball Tracking Zoom Out"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 text-[10px] font-mono font-black tabular-nums text-sky-300">
                {thirdUmpire.ballTrackZoom.toFixed(1)}x
              </span>
              <button
                type="button"
                onClick={() => onAdjustBallTrackZoom(0.35)}
                aria-label="Ball Tracking Zoom In"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={onReplayBallTracking}
              className="flex h-8 items-center gap-1 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-2.5 text-[10px] sm:text-[11px] font-black text-emerald-300 shadow-xl cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPanel('view')}
              className="flex h-8 items-center gap-1 rounded-xl bg-orange-500 hover:bg-orange-400 border border-orange-300 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 shadow-xl cursor-pointer"
            >
              <span>Exit</span>
            </button>
          </div>
        </div>

        {/* Middle Left Side: Separate PITCHING, IMPACT & WICKETS Broadcast Cards (Right side open for 3D Ball Trajectory) */}
        <div className="flex flex-1 items-center justify-start my-1">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex flex-col gap-1.5 w-[134px] sm:w-[158px]"
          >
            <div
              className={`rounded-xl border px-2 py-1.5 text-left shadow-xl transition ${
                reachedBounce
                  ? 'bg-[#0b1526]/94 border-emerald-400/65'
                  : 'bg-[#0b1526]/84 border-[#253a5e] opacity-80'
              }`}
            >
              <div className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                Pitching
              </div>
              <div
                className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-center ${
                  reachedBounce || bounceAt < 0
                    ? statusBadgeClass(reviewSummary.pitchingStatus)
                    : 'bg-[#1a2f52] text-slate-400'
                }`}
              >
                {reachedBounce || bounceAt < 0 ? reviewSummary.pitchingLabel : 'TRACKING...'}
              </div>
            </div>

            <div
              className={`rounded-xl border px-2 py-1.5 text-left shadow-xl transition ${
                reachedImpact
                  ? 'bg-[#0b1526]/94 border-amber-400/65'
                  : 'bg-[#0b1526]/84 border-[#253a5e] opacity-80'
              }`}
            >
              <div className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                Impact
              </div>
              <div
                className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-center ${
                  reachedImpact || impactAt < 0
                    ? statusBadgeClass(reviewSummary.impactStatus)
                    : 'bg-[#1a2f52] text-slate-400'
                }`}
              >
                {reachedImpact || impactAt < 0 ? reviewSummary.impactLabel : 'TRACKING...'}
              </div>
            </div>

            <div
              className={`rounded-xl border px-2 py-1.5 text-left shadow-xl transition ${
                reachedWicket
                  ? 'bg-[#0b1526]/94 border-orange-400/75'
                  : 'bg-[#0b1526]/84 border-[#253a5e] opacity-80'
              }`}
            >
              <div className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                Wickets
              </div>
              <div
                className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-center ${
                  reachedWicket
                    ? statusBadgeClass(reviewSummary.wicketsStatus)
                    : 'bg-[#1a2f52] text-slate-400'
                }`}
              >
                {reachedWicket ? reviewSummary.wicketsLabel : 'PROJECTING...'}
              </div>
            </div>
          </div>
        </div>

        {/* Compact Bottom Ball-Tracking Playback + Verdict */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl bg-[#0b1526]/94 border border-[#2c446e] p-1 sm:p-1.5 text-white shadow-2xl"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStepFrame(-1)}
              aria-label="Previous Ball Tracking Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={thirdUmpire.paused ? 'Play Ball Tracking' : 'Pause Ball Tracking'}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
            >
              {thirdUmpire.paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(1)}
              aria-label="Next Ball Tracking Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-1 min-w-[90px] items-center gap-1.5">
            <input
              type="range"
              min={0}
              max={trackMax}
              step={1}
              value={trackFrame}
              onChange={(e) => onSeekFrame(Number(e.target.value))}
              aria-label="Ball Tracking Frame Scrubber"
              className="h-2.5 w-full accent-emerald-400 cursor-pointer"
            />
            <span className="text-[10px] sm:text-[11px] font-mono font-bold tabular-nums text-slate-300 shrink-0">
              {trackFrame}/{trackMax}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {REPLAY_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onSelectSpeed(spd)}
                className={`h-8 sm:h-9 rounded-lg px-2 text-[10px] sm:text-[11px] font-black tabular-nums cursor-pointer ${
                  thirdUmpire.speed === spd
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              onClick={() => onSubmitVerdict('NOT_OUT')}
              className="h-8 sm:h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
            >
              NOT OUT
            </button>
            <button
              type="button"
              onClick={() => onSubmitVerdict('STANDS')}
              className="h-8 sm:h-9 rounded-lg bg-sky-500 hover:bg-sky-400 px-2 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
            >
              STANDS
            </button>
            <button
              type="button"
              onClick={() => onSubmitVerdict('OUT')}
              className="h-8 sm:h-9 rounded-lg bg-orange-500 hover:bg-orange-400 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
            >
              OUT
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ultraEdgeSpikeTag = activeFrameMarker
    ? activeFrameMarker.type === 'bat'
      ? 'BAT EDGE'
      : activeFrameMarker.type === 'glove'
        ? 'GLOVE'
        : activeFrameMarker.type === 'stump' || activeFrameMarker.type === 'stumping'
          ? 'STUMP'
          : activeFrameMarker.type === 'pad'
            ? 'PAD'
            : activeFrameMarker.type === 'catch'
              ? 'CATCH'
              : 'BOUNCE'
    : 'FLAT';

  const primaryEdgeMarker = thirdUmpire.markers.find(
    (m) => m.type === 'bat' || m.type === 'glove' || m.type === 'pad' || m.type === 'stump',
  );

  const ultraEdgeSplitOverlay =
    activePanel === 'ultra_edge' ? (
      <div className="pointer-events-none relative flex-1 my-1">
        <div className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-px bg-white/30" />

        {/* Left Camera View Badge + Independent Zoom Controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute left-1.5 top-1 flex items-center gap-1 rounded-lg bg-[#07101e]/88 border border-white/15 px-1.5 py-0.5 text-white shadow-lg"
        >
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-200 pr-0.5">
            Front
          </span>
          <button
            type="button"
            onClick={() => onAdjustUltraEdgeZoom('left', -0.35)}
            aria-label="Left Front Camera Zoom Out"
            className="flex h-6 w-6 items-center justify-center rounded bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="text-[9px] font-mono font-bold tabular-nums text-sky-300 min-w-[24px] text-center">
            {thirdUmpire.ultraEdgeLeftZoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => onAdjustUltraEdgeZoom('left', 0.35)}
            aria-label="Left Front Camera Zoom In"
            className="flex h-6 w-6 items-center justify-center rounded bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
        </div>

        {/* Right Camera View Badge + Independent Zoom Controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute right-1.5 top-1 flex items-center gap-1 rounded-lg bg-[#07101e]/88 border border-white/15 px-1.5 py-0.5 text-white shadow-lg"
        >
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-200 pr-0.5">
            Off-Side Close-Up
          </span>
          <button
            type="button"
            onClick={() => onAdjustUltraEdgeZoom('right', -0.35)}
            aria-label="Right Close-Up Camera Zoom Out"
            className="flex h-6 w-6 items-center justify-center rounded bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="text-[9px] font-mono font-bold tabular-nums text-emerald-300 min-w-[24px] text-center">
            {thirdUmpire.ultraEdgeRightZoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => onAdjustUltraEdgeZoom('right', 0.35)}
            aria-label="Right Close-Up Camera Zoom In"
            className="flex h-6 w-6 items-center justify-center rounded bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
        </div>

        {/* SMALL COMPACT SNICKO WAVEFORM CENTERED EXACTLY BETWEEN LEFT & RIGHT CAMERA VIEWS */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[112px] sm:w-[132px] rounded-lg bg-[#07101e]/92 border border-sky-400/55 px-1 py-0.5 text-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-1 mb-0.5">
            <span className="text-[8px] font-black uppercase tracking-widest text-sky-300">
              UltraEdge
            </span>
            <div className="flex items-center gap-1">
              <span
                className={`rounded px-1 text-[8px] font-black uppercase leading-tight ${
                  activeFrameMarker?.type === 'bat' || activeFrameMarker?.type === 'glove'
                    ? 'bg-emerald-500 text-slate-950'
                    : activeFrameMarker?.type === 'pad'
                      ? 'bg-amber-400 text-slate-950'
                      : activeFrameMarker?.type === 'stump' || activeFrameMarker?.type === 'stumping'
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                }`}
              >
                {ultraEdgeSpikeTag}
              </span>
              <button
                type="button"
                onClick={() => onSelectPanel('view')}
                aria-label="Hide UltraEdge"
                className="rounded bg-[#162742] hover:bg-[#1e3356] px-1 text-[8px] font-black text-slate-300 leading-tight cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>

          <svg
            viewBox="0 0 285 72"
            className="w-full h-9 sm:h-10 rounded bg-[#030914] border border-white/10"
            aria-label="UltraEdge Snicko Waveform"
          >
            <line x1="0" y1="64" x2="285" y2="64" stroke="#1e293b" strokeWidth="1" />
            <line
              x1="142.5"
              y1="2"
              x2="142.5"
              y2="70"
              stroke="#f97316"
              strokeWidth="1.4"
              strokeDasharray="3 2"
            />
            {bars.map((b) => {
              const fill =
                b.kind === 'bat'
                  ? '#22c55e'
                  : b.kind === 'glove'
                    ? '#38bdf8'
                    : b.kind === 'stump'
                      ? '#f97316'
                      : b.kind === 'pad'
                        ? '#facc15'
                        : b.kind === 'bounce'
                          ? '#94a3b8'
                          : '#334155';
              const h = Math.min(60, b.h);
              return (
                <rect
                  key={b.x}
                  x={b.x * 5 + 0.8}
                  y={64 - h}
                  width="3"
                  height={h}
                  fill={fill}
                  rx="0.8"
                  opacity="0.9"
                />
              );
            })}
            <path
              d={wavePath}
              fill="none"
              stroke={
                activeFrameMarker?.type === 'bat' || activeFrameMarker?.type === 'glove'
                  ? '#4ade80'
                  : activeFrameMarker?.type === 'pad'
                    ? '#facc15'
                    : '#38bdf8'
              }
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="mt-0.5 flex items-center justify-between gap-1 text-[8px] font-bold text-slate-300">
            <span className="font-mono tabular-nums">F{center}</span>
            {primaryEdgeMarker ? (
              <button
                type="button"
                onClick={() => onSeekFrame(primaryEdgeMarker.frame)}
                className={`rounded px-1 py-0.5 text-[8px] font-black uppercase cursor-pointer ${
                  center === primaryEdgeMarker.frame
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#162742] text-sky-300 hover:bg-[#1e3356]'
                }`}
              >
                Spike F{primaryEdgeMarker.frame}
              </button>
            ) : (
              <span className="text-[8px] font-bold text-slate-400">NO EDGE</span>
            )}
          </div>
        </div>
      </div>
    ) : null;

  // Full-Screen Review minimal overlay for unobstructed 3D inspection
  if (fullScreenReview) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))]">
        <div className="flex items-start justify-between gap-1.5">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1"
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setCamMenuOpen((prev) => !prev)}
                aria-expanded={camMenuOpen}
                className={`flex h-8 sm:h-9 items-center gap-1 rounded-xl border px-2 text-[10px] sm:text-[11px] font-extrabold shadow-xl cursor-pointer ${
                  camMenuOpen
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                    : 'bg-[#0b1526]/92 border-[#253a5e] text-white hover:bg-[#13223b]'
                }`}
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>Camera View</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${camMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {camMenuOpen && (
                <div className="absolute left-0 top-10 z-30 w-[236px] rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 shadow-2xl">
                  <div className="grid grid-cols-2 gap-1">
                    {CAM_ANGLES.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => {
                          onSelectCamAngle(cam.id);
                          setCamMenuOpen(false);
                        }}
                        className={`min-h-[34px] rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap cursor-pointer ${
                          thirdUmpire.camAngle === cam.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDrsMenuOpen((prev) => !prev)}
                aria-expanded={drsMenuOpen}
                className={`flex h-8 sm:h-9 items-center gap-1 rounded-xl border px-2 text-[10px] sm:text-[11px] font-extrabold shadow-xl cursor-pointer ${
                  drsMenuOpen
                    ? 'bg-sky-400 border-sky-200 text-slate-950'
                    : 'bg-[#0b1526]/92 border-[#253a5e] text-white hover:bg-[#13223b]'
                }`}
              >
                <Tv className="h-3.5 w-3.5 shrink-0" />
                <span>DRS</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${drsMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {drsMenuOpen && (
                <div className="absolute left-0 top-10 z-30 w-[224px] rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 shadow-2xl">
                  <div className="grid grid-cols-2 gap-1">
                    {PANELS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPanel(p.id);
                          setDrsMenuOpen(false);
                        }}
                        className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-black cursor-pointer ${
                          activePanel === p.id
                            ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                            : 'border-[#253a5e] bg-[#162742] text-slate-100 hover:bg-[#1e3356]'
                        }`}
                      >
                        {p.icon === 'view' && <Eye className="h-3.5 w-3.5 shrink-0" />}
                        {p.icon === 'ultra' && <Activity className="h-3.5 w-3.5 shrink-0" />}
                        {p.icon === 'track' && <Target className="h-3.5 w-3.5 shrink-0" />}
                        {p.icon === 'hot' && <Flame className="h-3.5 w-3.5 shrink-0" />}
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setFullScreenReview(false)}
            className="pointer-events-auto flex h-8 sm:h-9 items-center gap-1 rounded-xl bg-orange-500 hover:bg-orange-400 border border-orange-300 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 shadow-xl cursor-pointer"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Exit Full Review</span>
          </button>
        </div>

        {ultraEdgeSplitOverlay}

        <div className="flex items-end justify-between gap-1.5">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0b1526]/88 border border-[#253a5e] p-1 text-white shadow-xl"
          >
            <button
              type="button"
              onClick={() => onStepFrame(-1)}
              aria-label="Previous Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={thirdUmpire.paused ? 'Play Replay' : 'Pause Replay'}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
            >
              {thirdUmpire.paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(1)}
              aria-label="Next Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[10px] sm:text-[11px] font-mono font-bold tabular-nums text-slate-200">
              {thirdUmpire.currentFrame}/{maxFrame}
            </span>
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0b1526]/88 border border-[#253a5e] p-1 shadow-xl"
          >
            {isBoundaryReview && (
              <>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('FOUR')}
                  className="h-8 sm:h-9 rounded-lg bg-sky-500 hover:bg-sky-400 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
                >
                  FOUR
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('SIX')}
                  className="h-8 sm:h-9 rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
                >
                  SIX
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onSubmitVerdict('NOT_OUT')}
              className="h-8 sm:h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
            >
              NOT OUT
            </button>
            <button
              type="button"
              onClick={() => onSubmitVerdict('OUT')}
              className="h-8 sm:h-9 rounded-lg bg-orange-500 hover:bg-orange-400 px-2.5 text-[10px] sm:text-[11px] font-black text-slate-950 cursor-pointer"
            >
              OUT
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))]">
      {/* TOP BAR: Compact Navigation + Collapsible Camera View & DRS Buttons + Evidence & Soft Signal + Pause */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto flex flex-col gap-1 rounded-xl bg-[#0b1526]/92 border border-[#253a5e] p-1 sm:p-1.5 text-white shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onBackToLeg}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg bg-[#162742] hover:bg-[#1e3356] px-2 text-[10px] sm:text-[11px] font-extrabold text-white transition active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-orange-400" />
              <span>Leg</span>
            </button>
            <button
              type="button"
              onClick={onBackToFirst}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg bg-[#162742] hover:bg-[#1e3356] px-2 text-[10px] sm:text-[11px] font-extrabold text-slate-200 transition active:scale-95 cursor-pointer"
            >
              <span>Field</span>
            </button>

            {/* Separate Camera View Toggle Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setCamMenuOpen((prev) => !prev)}
                aria-expanded={camMenuOpen}
                className={`flex h-8 sm:h-9 items-center gap-1 rounded-lg border px-2 text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition active:scale-95 cursor-pointer ${
                  camMenuOpen
                    ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                    : 'border-[#253a5e] bg-[#162742] text-white hover:bg-[#1e3356]'
                }`}
              >
                <Camera className={`h-3.5 w-3.5 shrink-0 ${camMenuOpen ? 'text-slate-950' : 'text-emerald-400'}`} />
                <span>
                  Camera
                  <span className="hidden sm:inline opacity-80">
                    {' · '}
                    {CAM_ANGLES.find((c) => c.id === thirdUmpire.camAngle)?.label ?? 'Front'}
                  </span>
                </span>
                <ChevronDown className={`h-3 w-3 transition-transform ${camMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {camMenuOpen && (
                <div className="absolute left-0 top-10 z-30 w-[236px] rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 text-white shadow-2xl">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300 mb-1 px-0.5">
                    Camera Angles
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {CAM_ANGLES.map((cam) => {
                      const active = thirdUmpire.camAngle === cam.id;
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          onClick={() => {
                            onSelectCamAngle(cam.id);
                            setCamMenuOpen(false);
                          }}
                          className={`min-h-[34px] rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition active:scale-95 cursor-pointer ${
                            active
                              ? 'bg-emerald-500 text-slate-950 shadow'
                              : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                          }`}
                        >
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Separate DRS Toggle Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDrsMenuOpen((prev) => !prev)}
                aria-expanded={drsMenuOpen}
                className={`flex h-8 sm:h-9 items-center gap-1 rounded-lg border px-2 text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition active:scale-95 cursor-pointer ${
                  drsMenuOpen
                    ? 'border-sky-200 bg-sky-400 text-slate-950'
                    : 'border-[#253a5e] bg-[#162742] text-white hover:bg-[#1e3356]'
                }`}
              >
                <Tv className={`h-3.5 w-3.5 shrink-0 ${drsMenuOpen ? 'text-slate-950' : 'text-sky-300'}`} />
                <span>
                  DRS
                  <span className="hidden sm:inline opacity-80">
                    {' · '}
                    {PANELS.find((p) => p.id === activePanel)?.label ?? '3D Replay'}
                  </span>
                </span>
                <ChevronDown className={`h-3 w-3 transition-transform ${drsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {drsMenuOpen && (
                <div className="absolute left-0 top-10 z-30 w-[228px] rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 text-white shadow-2xl">
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-300 mb-1 px-0.5">
                    DRS Review Tools
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {PANELS.map((p) => {
                      const active = activePanel === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onSelectPanel(p.id);
                            setDrsMenuOpen(false);
                          }}
                          className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-black whitespace-nowrap transition active:scale-95 cursor-pointer ${
                            active
                              ? p.id === 'ultra_edge'
                                ? 'border-sky-300 bg-sky-400 text-slate-950'
                                : p.id === 'hot_spot'
                                  ? 'border-orange-300 bg-orange-500 text-slate-950'
                                  : 'border-emerald-300 bg-emerald-500 text-slate-950'
                              : 'border-[#253a5e] bg-[#13223a] text-slate-200 hover:bg-[#1b3050]'
                          }`}
                        >
                          {p.icon === 'view' && <Eye className="h-3.5 w-3.5 shrink-0" />}
                          {p.icon === 'ultra' && <Activity className="h-3.5 w-3.5 shrink-0" />}
                          {p.icon === 'track' && <Target className="h-3.5 w-3.5 shrink-0" />}
                          {p.icon === 'hot' && <Flame className="h-3.5 w-3.5 shrink-0" />}
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {hudInfo.drsChallengeActive && (
              <span className="rounded-md bg-amber-400/20 border border-amber-400/60 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
                DRS REVIEW
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 ml-auto">
            <span className="hidden lg:inline-flex items-center rounded-lg bg-[#122138] border border-amber-400/35 px-2 py-1 text-[10px] font-bold text-amber-200 max-w-[270px] truncate">
              <strong className="text-orange-300 mr-1">{hudInfo.reviewTitle}:</strong>
              {buildIncidentEvidenceText()}
            </span>
            <button
              type="button"
              onClick={() => onSetSoftSignal('NOT_OUT')}
              className={`h-8 sm:h-9 rounded-lg px-2 text-[10px] font-black transition cursor-pointer whitespace-nowrap ${
                thirdUmpire.softSignal === 'NOT_OUT'
                  ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                  : 'bg-[#162742] text-slate-400'
              }`}
            >
              Soft: NOT OUT
            </button>
            <button
              type="button"
              onClick={() => onSetSoftSignal('OUT')}
              className={`h-8 sm:h-9 rounded-lg px-2 text-[10px] font-black transition cursor-pointer whitespace-nowrap ${
                thirdUmpire.softSignal === 'OUT'
                  ? 'bg-orange-500/25 border border-orange-400 text-orange-300'
                  : 'bg-[#162742] text-slate-400'
              }`}
            >
              Soft: OUT
            </button>
            <button
              type="button"
              onClick={() => setFullScreenReview(true)}
              aria-label="Full Screen Review"
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg bg-[#162742] hover:bg-[#1e3356] px-2 text-[10px] sm:text-[11px] font-extrabold text-sky-300 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Full Screen</span>
            </button>
            <button
              type="button"
              onClick={onPauseMatch}
              aria-label="Pause Game"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] text-white hover:bg-[#1e3356] cursor-pointer shrink-0"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="lg:hidden text-[9px] sm:text-[10px] font-bold text-amber-200 truncate px-1">
          <strong className="text-orange-300 mr-1">{hudInfo.reviewTitle}:</strong>
          {buildIncidentEvidenceText()}
        </div>
      </div>

      {/* COMPACT ULTRA EDGE WAVEFORM CENTERED BETWEEN LEFT (FRONT) & RIGHT (OFF-SIDE CLOSE-UP) VIEWS */}
      {ultraEdgeSplitOverlay}

      {/* BOTTOM CONSOLE: Frame Scrubber, Speed, Manual Verdict (NOT OUT / STANDS / OUT) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto flex flex-col gap-1 rounded-xl bg-[#0b1526]/92 border border-[#253a5e] p-1 sm:p-1.5 text-white shadow-2xl"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStepFrame(-1)}
              aria-label="Previous Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white active:scale-95 cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={thirdUmpire.paused ? 'Play Replay' : 'Pause Replay'}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold active:scale-95 cursor-pointer"
            >
              {thirdUmpire.paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(1)}
              aria-label="Next Frame"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] text-white active:scale-95 cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-1 min-w-[96px] items-center gap-1.5">
            <input
              type="range"
              min={0}
              max={maxFrame}
              step={1}
              value={thirdUmpire.currentFrame}
              onChange={(e) => onSeekFrame(Number(e.target.value))}
              aria-label="Frame Scrubber"
              className="h-2.5 w-full accent-orange-500 cursor-pointer"
            />
            <span className="text-[10px] sm:text-[11px] font-mono font-bold tabular-nums text-slate-300 shrink-0">
              {thirdUmpire.currentFrame}/{maxFrame}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {REPLAY_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onSelectSpeed(spd)}
                className={`h-8 sm:h-9 rounded-lg px-2 text-[10px] sm:text-[11px] font-black tabular-nums active:scale-95 cursor-pointer ${
                  thirdUmpire.speed === spd
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 ml-auto">
            {isBoundaryReview && (
              <>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('FOUR')}
                  className="h-8 sm:h-9 rounded-lg bg-sky-500 hover:bg-sky-400 border border-sky-300 px-2.5 text-[10px] sm:text-[11px] font-black tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
                >
                  FOUR
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('SIX')}
                  className="h-8 sm:h-9 rounded-lg bg-amber-400 hover:bg-amber-300 border border-amber-200 px-2.5 text-[10px] sm:text-[11px] font-black tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
                >
                  SIX
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onSubmitVerdict('NOT_OUT')}
              className="h-8 sm:h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-2.5 text-[10px] sm:text-[11px] font-black tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
            >
              NOT OUT
            </button>
            <button
              type="button"
              onClick={() => onSubmitVerdict('STANDS')}
              className="h-8 sm:h-9 rounded-lg bg-sky-500 hover:bg-sky-400 border border-sky-300 px-2 text-[10px] sm:text-[11px] font-black tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
            >
              STANDS
            </button>
            <button
              type="button"
              onClick={() => onSubmitVerdict('OUT')}
              className="h-8 sm:h-9 rounded-lg bg-orange-500 hover:bg-orange-400 border border-orange-300 px-2.5 text-[10px] sm:text-[11px] font-black tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
            >
              OUT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
