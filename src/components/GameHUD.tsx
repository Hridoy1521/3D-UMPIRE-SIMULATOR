import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Rewind,
  Shield,
  SlidersHorizontal,
  Target,
  Tv,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatCurrentRunRate,
  formatEconomy,
  formatOvers,
  formatRequiredRunRate,
  formatStrikeRate,
} from '../game/matchData';
import {
  DECISION_OPTIONS,
  DELIVERY_VARIATION_LABELS,
  GraphicsQuality,
  ThirdUmpireCamAngle,
  ThirdUmpirePanel,
  UmpireCameraPerspective,
  UmpireDecision,
  UmpireHudInfo,
  UmpireViewMode,
} from '../game/types';

interface GameHUDProps {
  hudInfo: UmpireHudInfo;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  sfxVolume: number;
  crowdVolume: number;
  commentaryEnabled: boolean;
  commentaryVolume: number;
  isTournamentMatch: boolean;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (vol: number) => void;
  onChangeCrowdVolume: (vol: number) => void;
  onToggleCommentary: () => void;
  onChangeCommentaryVolume: (vol: number) => void;
  onPause: () => void;
  onZoomChange: (delta: number) => void;
  onResetCamera: () => void;
  onSelectMatchSpeed: (speed: number) => void;
  onBowl: () => void;
  onReplay: () => void;
  onToggleSlowMo: () => void;
  onSubmitDecision: (decision: UmpireDecision) => void;
  onSwitchViewMode: (mode: UmpireViewMode) => void;
  onChangeCameraPerspective: (perspective: UmpireCameraPerspective) => void;
  onSetSoftSignal: (sig: 'OUT' | 'NOT_OUT') => void;
  onSelectCameraPreset: (angle: ThirdUmpireCamAngle | null) => void;
  onOpenDrsPanel: (panel: ThirdUmpirePanel) => void;
  onPlayAgain: () => void;
  onStartSecondInnings: () => void;
  onContinueTournament: () => void;
  onExitToMenu: () => void;
}

const MATCH_SPEEDS = [0.5, 1, 1.5, 2];
const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];
const CAMERA_PRESETS: { id: ThirdUmpireCamAngle; label: string }[] = [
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
const DRS_TOOLS: { id: ThirdUmpirePanel; label: string }[] = [
  { id: 'view', label: '3D Replay' },
  { id: 'ultra_edge', label: 'Ultra Edge' },
  { id: 'hot_spot', label: 'Hot Spot' },
  { id: 'ball_tracking', label: 'Ball Tracking' },
];

function getDecisionButtonStyle(id: UmpireDecision, isSuggested: boolean): string {
  const ring = isSuggested ? 'ring-2 ring-white shadow-lg ' : '';
  switch (id) {
    case 'OUT':
      return `${ring}bg-orange-500 hover:bg-orange-400 text-slate-950 border-orange-300`;
    case 'NOT_OUT':
      return `${ring}bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300`;
    case 'FOUR':
      return `${ring}bg-sky-500 hover:bg-sky-400 text-slate-950 border-sky-300`;
    case 'SIX':
      return `${ring}bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200`;
    case 'WIDE':
    case 'NO_BALL':
      return `${ring}bg-[#1a2f52] hover:bg-[#243f6b] text-orange-300 border-[#365485]`;
    case 'DEAD_BALL':
      return `${ring}bg-[#1a2f52] hover:bg-[#243f6b] text-slate-200 border-[#365485]`;
    case 'BYE':
    case 'LEG_BYE':
      return `${ring}bg-[#153448] hover:bg-[#1c4560] text-emerald-300 border-[#285a79]`;
    case 'PENALTY':
      return `${ring}bg-sky-600 hover:bg-sky-500 text-white border-sky-300`;
    case 'SHORT_RUN':
      return `${ring}bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200`;
    case 'RETIRED_OUT':
      return `${ring}bg-rose-600 hover:bg-rose-500 text-white border-rose-300`;
  }
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hudInfo,
  graphicsQuality,
  muted,
  sfxVolume,
  crowdVolume,
  commentaryEnabled,
  commentaryVolume,
  isTournamentMatch,
  onChangeGraphicsQuality,
  onToggleMute,
  onChangeSfxVolume,
  onChangeCrowdVolume,
  onToggleCommentary,
  onChangeCommentaryVolume,
  onPause,
  onZoomChange,
  onResetCamera,
  onSelectMatchSpeed,
  onBowl,
  onReplay,
  onToggleSlowMo,
  onSubmitDecision,
  onSwitchViewMode,
  onChangeCameraPerspective,
  onSetSoftSignal,
  onSelectCameraPreset,
  onOpenDrsPanel,
  onPlayAgain,
  onStartSecondInnings,
  onContinueTournament,
  onExitToMenu,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<'controls' | 'stats'>('controls');
  const [callsOpen, setCallsOpen] = useState(false);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [drsMenuOpen, setDrsMenuOpen] = useState(false);

  const isPracticeMode = hudInfo.matchConfig.mode === 'practice';
  const hasTarget = hudInfo.score.targetRuns !== null;
  const targetRuns = hudInfo.score.targetRuns ?? 0;
  const inningsBreak = hudInfo.inningsBreak;
  const matchConcluded = hudInfo.matchConcluded;
  const bowlDisabled =
    hudInfo.isBowling ||
    hudInfo.isReplaying ||
    hudInfo.decisionPending ||
    inningsBreak ||
    matchConcluded;
  const oversStr = formatOvers(hudInfo.score.balls);
  const crrStr = formatCurrentRunRate(hudInfo.score.runs, hudInfo.score.balls);
  const rrrStr = formatRequiredRunRate(
    hudInfo.score.runs,
    hudInfo.score.balls,
    hudInfo.score.targetRuns,
    hudInfo.score.totalOvers,
  );
  const runsNeeded = hasTarget ? Math.max(0, targetRuns - hudInfo.score.runs) : 0;
  const ballsRemaining = Math.max(0, hudInfo.score.totalOvers * 6 - hudInfo.score.balls);
  const isLegView = hudInfo.viewMode === 'leg';
  const canCheckLegView =
    !hudInfo.isBowling &&
    (hudInfo.hasReplay || hudInfo.decisionPending || hudInfo.activeAppeal !== 'NONE');

  const { roster, score } = hudInfo;
  const striker = roster.batters[roster.strikerIdx];
  const nonStriker = roster.batters[roster.nonStrikerIdx];
  const activeBowler = roster.bowlers[roster.bowlerIdx];
  const firstInn = score.firstInnings;
  const battingWon = hasTarget && score.runs >= targetRuns;
  const isTie = hasTarget && firstInn ? score.runs === firstInn.runs && !battingWon : false;
  const wicketsLeft = Math.max(1, 10 - score.wickets);
  const runsMargin = firstInn ? Math.max(1, firstInn.runs - score.runs) : 0;
  const resultHeadline = isTie
    ? 'Match Tied!'
    : battingWon
      ? `${roster.battingTeam} Won by ${wicketsLeft} ${wicketsLeft === 1 ? 'Wicket' : 'Wickets'}`
      : firstInn
        ? `${roster.bowlingTeam} Won by ${runsMargin} ${runsMargin === 1 ? 'Run' : 'Runs'}`
        : `${roster.bowlingTeam} Won!`;

  const bannerColorClass =
    hudInfo.activeDecisionBanner === 'OUT'
      ? 'border-orange-400 bg-[#0b1526]/95 text-orange-300'
      : hudInfo.activeDecisionBanner?.startsWith('NOT OUT')
        ? 'border-emerald-400 bg-[#0b1526]/95 text-emerald-300'
        : 'border-sky-400 bg-[#0b1526]/95 text-white';

  const handleDecision = (id: UmpireDecision) => {
    setCallsOpen(false);
    onSubmitDecision(id);
  };

  const { powerplay, radar } = hudInfo;
  const rx30 = radar.circleNormX * 44.5;
  const rz30 = radar.circleNormZ * 44.5;
  const northY30 = 50 + radar.northStumpNormZ * 44.5;
  const southY30 = 50 + radar.southStumpNormZ * 44.5;
  const circle30Path = `M ${50 - rx30} ${northY30} A ${rx30} ${rz30} 0 0 1 ${50 + rx30} ${northY30} L ${50 + rx30} ${southY30} A ${rx30} ${rz30} 0 0 1 ${50 - rx30} ${southY30} Z`;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))]">
      {/* TOP BAR: Mini circular field radar at extreme top-left + Camera/DRS controls + Menu/Pause */}
      <div className="flex items-start justify-between gap-1.5">
        {/* Extreme Top-Left: Mini Circular Field Radar + Existing Controls */}
        <div className="flex items-start gap-1.5 shrink-0">
          {/* Mini Circular Field Radar (ground outline + colored player/ball dots only) */}
          <svg
            viewBox="0 0 100 100"
            aria-label="Field Radar"
            className="pointer-events-none h-11 w-11 sm:h-14 sm:w-14 shrink-0 rounded-full shadow-lg"
          >
            <circle
              cx="50"
              cy="50"
              r="49"
              fill="rgba(7, 30, 18, 0.8)"
              stroke="rgba(255, 255, 255, 0.3)"
              strokeWidth="1.5"
            />
            <circle
              cx="50"
              cy="50"
              r="44.5"
              fill="none"
              stroke="rgba(255, 255, 255, 0.48)"
              strokeWidth="1.1"
            />
            <path
              d={circle30Path}
              fill="none"
              stroke="rgba(255, 255, 255, 0.25)"
              strokeWidth="0.9"
              strokeDasharray="2.5 2"
            />
            <rect
              x="48.4"
              y="42.2"
              width="3.2"
              height="15.6"
              rx="0.6"
              fill="rgba(226, 200, 146, 0.6)"
            />
            {radar.fielders.map((dot, idx) => (
              <circle
                key={idx}
                cx={50 + dot.x * 44.5}
                cy={50 + dot.z * 44.5}
                r="2.1"
                fill="#38bdf8"
              />
            ))}
            <circle
              cx={50 + radar.keeper.x * 44.5}
              cy={50 + radar.keeper.z * 44.5}
              r="2.1"
              fill="#38bdf8"
            />
            <circle
              cx={50 + radar.bowler.x * 44.5}
              cy={50 + radar.bowler.z * 44.5}
              r="2.1"
              fill="#38bdf8"
            />
            <circle
              cx={50 + radar.striker.x * 44.5}
              cy={50 + radar.striker.z * 44.5}
              r="2.2"
              fill="#facc15"
            />
            <circle
              cx={50 + radar.nonStriker.x * 44.5}
              cy={50 + radar.nonStriker.z * 44.5}
              r="2.2"
              fill="#facc15"
            />
            <circle
              cx={50 + radar.ball.x * 44.5}
              cy={50 + radar.ball.z * 44.5}
              r="2.3"
              fill="#ef4444"
              stroke={radar.ball.active ? '#ffffff' : 'none'}
              strokeWidth="0.7"
            />
          </svg>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex flex-wrap items-center gap-1 shrink-0"
          >
          {isLegView && (
            <>
              <button
                type="button"
                onClick={() => onSwitchViewMode('first')}
                className="flex h-8 sm:h-9 items-center gap-1 rounded-lg bg-[#0b1526]/92 hover:bg-[#13223b] border border-[#2c446e] px-2 text-[10px] sm:text-[11px] font-extrabold text-white shadow-lg active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                <span className="hidden sm:inline">First</span>
              </button>
              <button
                type="button"
                onClick={onReplay}
                disabled={!hudInfo.hasReplay}
                className="flex h-8 sm:h-9 items-center gap-1 rounded-lg bg-[#0b1526]/92 hover:bg-[#13223b] border border-[#2c446e] px-2 text-[10px] sm:text-[11px] font-extrabold text-white shadow-lg active:scale-95 transition cursor-pointer"
              >
                <Rewind className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span className="hidden sm:inline">Replay</span>
              </button>
            </>
          )}

          {/* Quick One-Tap Umpire FPP / TPP Perspective Switch */}
          <div
            role="group"
            aria-label="Umpire Camera Perspective"
            className="flex h-8 sm:h-9 items-center rounded-lg bg-[#0b1526]/92 border border-[#253a5e] p-0.5 shadow-lg"
          >
            <button
              type="button"
              onClick={() => onChangeCameraPerspective('fpp')}
              className={`h-7 sm:h-8 min-w-[36px] rounded-md px-1.5 text-[10px] sm:text-[11px] font-black transition cursor-pointer ${
                hudInfo.cameraPerspective === 'fpp' && hudInfo.liveCameraPreset === null && hudInfo.viewMode === 'first'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              FPP
            </button>
            <button
              type="button"
              onClick={() => onChangeCameraPerspective('tpp')}
              className={`h-7 sm:h-8 min-w-[36px] rounded-md px-1.5 text-[10px] sm:text-[11px] font-black transition cursor-pointer ${
                hudInfo.cameraPerspective === 'tpp' && hudInfo.liveCameraPreset === null && hudInfo.viewMode === 'first'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              TPP
            </button>
          </div>

          {/* Separate Camera View Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCamMenuOpen((prev) => !prev)}
              aria-expanded={camMenuOpen}
              aria-label="Camera View"
              className={`flex h-8 sm:h-9 items-center gap-1 rounded-lg border px-2 text-[10px] sm:text-[11px] font-extrabold shadow-lg transition active:scale-95 cursor-pointer ${
                camMenuOpen
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : hudInfo.liveCameraPreset !== null
                    ? 'bg-[#0b1526]/95 border-emerald-400 text-emerald-300'
                    : 'bg-[#0b1526]/92 border-[#253a5e] text-white hover:bg-[#13223b]'
              }`}
            >
              <Camera
                className={`h-3.5 w-3.5 shrink-0 ${camMenuOpen ? 'text-slate-950' : 'text-emerald-400'}`}
              />
              <span className="hidden sm:inline">Camera View</span>
            </button>

            {camMenuOpen && (
              <div className="absolute left-0 top-10 z-30 w-[264px] max-h-[calc(100dvh-110px)] overflow-y-auto rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 text-white shadow-2xl">
                <div className="flex items-center justify-between mb-1.5 px-0.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                    Camera View
                  </span>
                  {hudInfo.liveCameraPreset !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCameraPreset(null);
                        setCamMenuOpen(false);
                      }}
                      className="text-[10px] font-black text-orange-300 hover:underline cursor-pointer"
                    >
                      Umpire Live
                    </button>
                  )}
                </div>

                {/* Umpire FPP / TPP Selector inside Camera View */}
                <div className="grid grid-cols-2 gap-1.5 mb-2 pb-2 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCameraPerspective('fpp');
                      setCamMenuOpen(false);
                    }}
                    className={`min-h-[42px] rounded-xl px-2 text-[11px] font-black transition cursor-pointer ${
                      hudInfo.cameraPerspective === 'fpp' && hudInfo.liveCameraPreset === null
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#162742] text-slate-100 hover:bg-[#1e3356]'
                    }`}
                  >
                    Umpire FPP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCameraPerspective('tpp');
                      setCamMenuOpen(false);
                    }}
                    className={`min-h-[42px] rounded-xl px-2 text-[11px] font-black transition cursor-pointer ${
                      hudInfo.cameraPerspective === 'tpp' && hudInfo.liveCameraPreset === null
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#162742] text-slate-100 hover:bg-[#1e3356]'
                    }`}
                  >
                    Umpire TPP
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {CAMERA_PRESETS.map((cam) => {
                    const active = hudInfo.liveCameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => {
                          onSelectCameraPreset(active ? null : cam.id);
                          setCamMenuOpen(false);
                        }}
                        className={`min-h-[42px] rounded-xl px-2 text-[11px] font-extrabold transition active:scale-95 cursor-pointer truncate ${
                          active
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#162742] text-slate-100 hover:bg-[#1e3356]'
                        }`}
                      >
                        {cam.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCameraPreset(null);
                      setCamMenuOpen(false);
                    }}
                    className={`min-h-[42px] rounded-xl px-2 text-[11px] font-extrabold transition active:scale-95 cursor-pointer truncate ${
                      hudInfo.liveCameraPreset === null
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                    }`}
                  >
                    Umpire Cam
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Separate DRS Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDrsMenuOpen((prev) => !prev)}
              aria-expanded={drsMenuOpen}
              aria-label="DRS Review Tools"
              className={`flex h-8 sm:h-9 items-center gap-1 rounded-lg border px-2 text-[10px] sm:text-[11px] font-extrabold shadow-lg transition active:scale-95 cursor-pointer ${
                drsMenuOpen
                  ? 'bg-sky-400 border-sky-200 text-slate-950'
                  : 'bg-[#0b1526]/92 border-[#253a5e] text-white hover:bg-[#13223b]'
              }`}
            >
              <Tv className={`h-3.5 w-3.5 shrink-0 ${drsMenuOpen ? 'text-slate-950' : 'text-sky-300'}`} />
              <span>DRS</span>
            </button>

            {drsMenuOpen && (
              <div className="absolute left-0 top-10 z-30 w-[224px] rounded-xl bg-[#0b1526]/96 border border-[#2c446e] p-1.5 text-white shadow-2xl">
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-300 mb-1 px-0.5">
                  DRS Tools
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {DRS_TOOLS.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setDrsMenuOpen(false);
                        onOpenDrsPanel(tool.id);
                      }}
                      className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-2 text-[11px] font-black text-white active:scale-95 transition cursor-pointer"
                    >
                      {tool.id === 'view' && <Eye className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                      {tool.id === 'ultra_edge' && <Activity className="h-3.5 w-3.5 text-sky-300 shrink-0" />}
                      {tool.id === 'hot_spot' && <Flame className="h-3.5 w-3.5 text-orange-400 shrink-0" />}
                      {tool.id === 'ball_tracking' && <Target className="h-3.5 w-3.5 text-emerald-300 shrink-0" />}
                      <span className="truncate">{tool.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Top-Center: Compact Non-Blocking Decision / Leg Umpire / Appeal Toast */}
        <div className="flex flex-1 items-start justify-center px-1 min-w-0">
          {hudInfo.activeDecisionBanner ? (
            <div
              role="status"
              className={`rounded-lg border px-2 py-1 text-center shadow-xl max-w-[min(64vw,320px)] ${bannerColorClass}`}
            >
              <div className="text-[10px] sm:text-xs font-black tracking-wider uppercase leading-tight truncate">
                {hudInfo.activeDecisionBanner}!
              </div>
              {hudInfo.activeDecisionDetail && (
                <div className="text-[9px] sm:text-[10px] font-semibold text-white/90 truncate">
                  {hudInfo.activeDecisionDetail}
                </div>
              )}
            </div>
          ) : hudInfo.legObservation.signal !== 'NONE' ? (
            <div
              role="status"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-amber-400/90 bg-[#0b1526]/95 px-2 py-1 text-white shadow-xl max-w-[min(70vw,390px)]"
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-amber-300 truncate">
                  {hudInfo.legObservation.headline}
                </div>
                <div className="text-[9px] sm:text-[10px] font-semibold text-slate-200 truncate">
                  {hudInfo.legObservation.detail}
                </div>
              </div>
              {hudInfo.legObservation.recommendsThirdUmpire && (
                <button
                  type="button"
                  onClick={() => onSwitchViewMode('third')}
                  className="flex min-h-[30px] shrink-0 items-center gap-1 rounded-md bg-orange-500 hover:bg-orange-400 px-2 text-[9px] font-black uppercase text-slate-950 active:scale-95 transition cursor-pointer"
                >
                  <Tv className="h-3 w-3 shrink-0" />
                  <span>3rd Ump</span>
                </button>
              )}
            </div>
          ) : hudInfo.activeAppeal !== 'NONE' && hudInfo.appealMessage ? (
            <div
              role="status"
              className="rounded-lg border border-orange-400 bg-[#0b1526]/94 px-2 py-1 text-center text-white shadow-xl max-w-[min(66vw,340px)]"
            >
              <div className="flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-orange-400">
                <Shield className="h-3 w-3 shrink-0" />
                <span>{hudInfo.activeAppeal.replace('_', ' ')} APPEAL</span>
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold text-slate-200 truncate">
                {hudInfo.appealMessage}
              </div>
            </div>
          ) : hudInfo.decisionPending && hudInfo.suggestedHint ? (
            <div
              role="status"
              className="rounded-lg border border-emerald-400/80 bg-[#0b1526]/92 px-2 py-0.5 text-center text-emerald-200 shadow-lg max-w-[min(66vw,330px)]"
            >
              <div className="text-[10px] font-extrabold truncate">{hudInfo.suggestedHint}</div>
            </div>
          ) : null}
        </div>

        {/* Top-Right: Compact Menu & Pause Buttons */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto relative flex items-center gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Match Controls and Stats Menu"
            aria-expanded={menuOpen}
            className={`flex h-8 sm:h-9 items-center justify-center gap-1 rounded-lg border px-2 text-[10px] sm:text-[11px] font-extrabold shadow-lg transition active:scale-95 cursor-pointer ${
              menuOpen
                ? 'bg-orange-500 border-orange-300 text-slate-950'
                : 'bg-[#0b1526]/92 border-[#253a5e] text-white hover:bg-[#13223b]'
            }`}
          >
            {menuOpen ? (
              <X className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            )}
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Game"
            className="flex h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1 rounded-lg bg-[#0b1526]/92 border border-[#253a5e] text-white hover:bg-[#13223b] shadow-lg active:scale-95 transition cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5 fill-white shrink-0" />
            <span className="hidden sm:inline text-[11px] font-extrabold">Pause</span>
          </button>

          {/* Collapsible Controls & Scorecard Drawer */}
          {menuOpen && (
            <div className="absolute right-0 top-10 z-30 w-[min(90vw,340px)] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl bg-[#0b1526]/96 border border-[#2c446e] p-3 text-white shadow-2xl">
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setMenuTab('controls')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    menuTab === 'controls'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Controls</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuTab('stats')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    menuTab === 'stats'
                      ? 'bg-orange-500 text-slate-950'
                      : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                  }`}
                >
                  <BarChart3 className="h-4 w-4" />
                  <span>Scorecard</span>
                </button>
              </div>

              {menuTab === 'controls' ? (
                <div className="flex flex-col gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Match Speed
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {MATCH_SPEEDS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => onSelectMatchSpeed(spd)}
                          className={`min-h-[44px] rounded-xl text-xs font-black tabular-nums transition active:scale-95 cursor-pointer ${
                            hudInfo.matchSpeed === spd
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#162742] text-white hover:bg-[#1e3356]'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      <span>Graphics Quality</span>
                      <span className="text-emerald-300">{graphicsQuality}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {QUALITY_OPTIONS.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => onChangeGraphicsQuality(q.id)}
                          className={`min-h-[44px] rounded-xl text-xs font-black transition active:scale-95 cursor-pointer ${
                            graphicsQuality === q.id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#162742] text-white hover:bg-[#1e3356]'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      <span>AI Bowling Feed ({roster.bowlingShort})</span>
                      <span className="text-orange-400 tabular-nums">{hudInfo.lastSpeedKmh} km/h</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-extrabold text-white">
                      <span>{activeBowler?.name ?? 'AI Bowler'}</span>
                      <span className="text-sky-300">
                        {DELIVERY_VARIATION_LABELS[hudInfo.lastDeliveryVariation]}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      AI controls batting, bowling &amp; fielding · You officiate as Main Umpire
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleSlowMo}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[11px] font-extrabold transition active:scale-95 cursor-pointer ${
                        hudInfo.slowMotion
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-[#162742] text-white hover:bg-[#1e3356]'
                      }`}
                    >
                      <Gauge className="h-4 w-4 mb-0.5" />
                      <span>{hudInfo.slowMotion ? '0.25x On' : 'Slow Mo'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onReplay();
                      }}
                      disabled={!hudInfo.hasReplay}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[11px] font-extrabold transition active:scale-95 ${
                        !hudInfo.hasReplay
                          ? 'bg-[#111e33] text-slate-500 cursor-not-allowed'
                          : hudInfo.isReplaying
                            ? 'bg-emerald-500 text-slate-950 cursor-pointer'
                            : 'bg-[#162742] text-white hover:bg-[#1e3356] cursor-pointer'
                      }`}
                    >
                      <Rewind className="h-4 w-4 mb-0.5" />
                      <span>{hudInfo.isReplaying ? 'Stop' : 'Replay'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="flex min-h-[44px] flex-col items-center justify-center rounded-xl bg-[#162742] text-white hover:bg-[#1e3356] text-[11px] font-extrabold transition active:scale-95 cursor-pointer"
                    >
                      {muted ? (
                        <VolumeX className="h-4 w-4 mb-0.5 text-slate-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 mb-0.5 text-emerald-400" />
                      )}
                      <span>{muted ? 'Muted' : 'Audio'}</span>
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        Audio &amp; Commentary
                      </span>
                      <button
                        type="button"
                        onClick={onToggleCommentary}
                        className={`min-h-[30px] rounded-lg px-2 text-[10px] font-black transition cursor-pointer ${
                          commentaryEnabled
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#1a2f52] text-slate-300'
                        }`}
                      >
                        Commentary {commentaryEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-0.5">
                        <span>Match SFX</span>
                        <span className="text-emerald-300 tabular-nums">
                          {muted ? 0 : Math.round(sfxVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={muted ? 0 : Math.round(sfxVolume * 100)}
                        onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                        aria-label="Match SFX Volume"
                        className="h-2.5 w-full accent-emerald-400 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-0.5">
                        <span>Stadium Crowd</span>
                        <span className="text-sky-300 tabular-nums">
                          {muted ? 0 : Math.round(crowdVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={muted ? 0 : Math.round(crowdVolume * 100)}
                        onChange={(e) => onChangeCrowdVolume(Number(e.target.value) / 100)}
                        aria-label="Stadium Crowd Volume"
                        className="h-2.5 w-full accent-sky-400 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-0.5">
                        <span>Commentary Volume</span>
                        <span className="text-amber-300 tabular-nums">
                          {muted || !commentaryEnabled ? 0 : Math.round(commentaryVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={muted || !commentaryEnabled ? 0 : Math.round(commentaryVolume * 100)}
                        disabled={!commentaryEnabled}
                        onChange={(e) => onChangeCommentaryVolume(Number(e.target.value) / 100)}
                        aria-label="Commentary Volume"
                        className="h-2.5 w-full accent-amber-400 cursor-pointer disabled:opacity-40"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      <span>Camera Zoom</span>
                      <span className="text-white tabular-nums">{hudInfo.zoomPercent}%</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onZoomChange(1.6)}
                        className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#162742] hover:bg-[#1e3356] text-xs font-bold text-white active:scale-95 cursor-pointer"
                      >
                        <ZoomOut className="h-4 w-4" />
                        <span>Out</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onZoomChange(-1.6)}
                        className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#162742] hover:bg-[#1e3356] text-xs font-bold text-white active:scale-95 cursor-pointer"
                      >
                        <ZoomIn className="h-4 w-4" />
                        <span>In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onResetCamera();
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-orange-500 hover:bg-orange-400 text-xs font-black text-slate-950 active:scale-95 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 text-xs">
                  <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-2.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 truncate">
                        {roster.battingTeam} {!isPracticeMode ? `· ${score.innings === 2 ? '2nd Inn' : '1st Inn'}` : ''}
                      </span>
                      <span className="text-sm font-black tabular-nums text-white shrink-0">
                        {score.runs}/{score.wickets} ({oversStr}/{score.totalOvers})
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1 border-t border-white/10">
                      <div className="text-slate-300 tabular-nums">
                        <span className="text-slate-400">CRR:</span>{' '}
                        <span className="font-bold text-white">{crrStr}</span>
                      </div>
                      {hasTarget ? (
                        <>
                          <div className="text-right text-slate-300 tabular-nums">
                            <span className="text-slate-400">RRR:</span>{' '}
                            <span className="font-bold text-sky-300">{rrrStr}</span>
                          </div>
                          <div className="text-slate-300 tabular-nums">
                            <span className="text-slate-400">Target:</span>{' '}
                            <span className="font-bold text-orange-300">{targetRuns}</span>
                          </div>
                          <div className="text-right text-slate-300 tabular-nums">
                            {runsNeeded === 0 ? (
                              <span className="font-bold text-emerald-400">Target Reached</span>
                            ) : (
                              <span>
                                Need <strong className="text-white">{runsNeeded}</strong> off{' '}
                                <strong className="text-white">{ballsRemaining}</strong>b
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-right text-slate-300 tabular-nums">
                            <span className="text-slate-400">Innings:</span>{' '}
                            <span className="font-bold text-sky-300">
                              {isPracticeMode ? 'Practice' : '1st (Setting)'}
                            </span>
                          </div>
                          {firstInn && (
                            <div className="col-span-2 text-slate-300 tabular-nums">
                              1st Inn: <strong className="text-white">{firstInn.runs}/{firstInn.wickets}</strong>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10 text-slate-300">
                      <span>
                        Partnership:{' '}
                        <strong className="text-white tabular-nums">
                          {score.partnership.runs} ({score.partnership.balls})
                        </strong>
                      </span>
                      <span className="font-mono text-emerald-300">
                        Ov: {score.currentOverLog.length > 0 ? score.currentOverLog.join(' · ') : '—'}
                      </span>
                    </div>

                    {!isPracticeMode && (
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10 text-slate-300">
                        <span className="font-bold text-amber-300">{powerplay.label}</span>
                        <span className="tabular-nums text-slate-300">
                          Max {powerplay.maxOutsideCircle} outside ring
                        </span>
                      </div>
                    )}

                    <div className="text-[10px] text-slate-300 pt-1 border-t border-white/10 tabular-nums">
                      <span className="font-bold text-slate-200">Extras {score.extras}</span> (wd{' '}
                      {score.extrasBreakdown.wides}, nb {score.extrasBreakdown.noBalls}, b{' '}
                      {score.extrasBreakdown.byes}, lb {score.extrasBreakdown.legByes}, p{' '}
                      {score.extrasBreakdown.penalties})
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-emerald-400 mb-1">
                      Batting Card
                    </div>
                    <div className="rounded-xl bg-[#122138] border border-[#253a5e] overflow-hidden">
                      <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-2.5 py-1.5 text-[10px] font-bold uppercase text-slate-400 border-b border-white/10">
                        <span>Batter</span>
                        <span className="w-6 text-right">R</span>
                        <span className="w-6 text-right">B</span>
                        <span className="w-7 text-right">4/6</span>
                        <span className="w-10 text-right">SR</span>
                      </div>
                      {roster.batters.map((b, i) => {
                        const isStriker = i === roster.strikerIdx;
                        const isNonStriker = i === roster.nonStrikerIdx;
                        if (i >= 7 && b.balls === 0 && !b.isOut && !isStriker && !isNonStriker) {
                          return null;
                        }
                        return (
                          <div
                            key={b.id}
                            className={`grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-2.5 py-1.5 border-b border-white/5 last:border-b-0 ${
                              isStriker ? 'bg-emerald-500/15 text-white font-bold' : 'text-slate-200'
                            }`}
                          >
                            <div className="min-w-0 truncate">
                              <span>
                                {b.name}
                                {isStriker ? '*' : isNonStriker ? '°' : ''}
                              </span>
                              <div className="text-[9px] text-slate-400 truncate">
                                {b.isOut ? b.dismissal : isStriker || isNonStriker ? 'batting' : b.role}
                              </div>
                            </div>
                            <span className="w-6 text-right tabular-nums font-bold">{b.runs}</span>
                            <span className="w-6 text-right tabular-nums text-slate-300">{b.balls}</span>
                            <span className="w-7 text-right tabular-nums text-slate-300">
                              {b.fours}/{b.sixes}
                            </span>
                            <span className="w-10 text-right tabular-nums text-slate-300">
                              {formatStrikeRate(b.runs, b.balls)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-orange-400 mb-1">
                      {roster.bowlingTeam} Bowling
                    </div>
                    <div className="rounded-xl bg-[#122138] border border-[#253a5e] overflow-hidden">
                      <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-2.5 py-1.5 text-[10px] font-bold uppercase text-slate-400 border-b border-white/10">
                        <span>Bowler</span>
                        <span className="w-7 text-right">O</span>
                        <span className="w-6 text-right">R</span>
                        <span className="w-5 text-right">W</span>
                        <span className="w-10 text-right">EC</span>
                      </div>
                      {roster.bowlers.map((w, i) => (
                        <div
                          key={w.id}
                          className={`grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-2.5 py-1.5 border-b border-white/5 last:border-b-0 ${
                            i === roster.bowlerIdx ? 'bg-orange-500/15 text-white font-bold' : 'text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <span>
                              {w.name}
                              {i === roster.bowlerIdx ? ' •' : ''}
                            </span>
                            {(w.wides > 0 || w.noBalls > 0) && (
                              <div className="text-[9px] text-slate-400 tabular-nums">
                                wd {w.wides} · nb {w.noBalls}
                              </div>
                            )}
                          </div>
                          <span className="w-7 text-right tabular-nums">{formatOvers(w.balls)}</span>
                          <span className="w-6 text-right tabular-nums">{w.runs}</span>
                          <span className="w-5 text-right tabular-nums font-bold text-orange-300">
                            {w.wickets}
                          </span>
                          <span className="w-10 text-right tabular-nums text-slate-300">
                            {formatEconomy(w.runs, w.balls)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT-EDGE COLLAPSIBLE UMPIRE DECISION PANEL (slim arrow toggle + compact panel) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed right-[max(6px,env(safe-area-inset-right))] top-1/2 -translate-y-1/2 z-20 flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => setCallsOpen((v) => !v)}
          aria-label={callsOpen ? 'Close Umpire Decision Panel' : 'Open Umpire Decision Panel'}
          aria-expanded={callsOpen}
          className={`flex h-11 w-9 items-center justify-center rounded-l-xl rounded-r-lg border shadow-xl transition active:scale-95 cursor-pointer ${
            callsOpen
              ? 'bg-orange-500 border-orange-300 text-slate-950'
              : hudInfo.decisionPending || hudInfo.activeAppeal !== 'NONE'
                ? 'bg-[#0b1526]/96 border-orange-400 text-orange-300 ring-2 ring-orange-400/70'
                : 'bg-[#0b1526]/90 border-[#253a5e] text-white hover:bg-[#13223b]'
          }`}
        >
          {callsOpen ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        {callsOpen && (
          <div className="w-[min(68vw,224px)] max-h-[calc(100dvh-86px)] overflow-y-auto rounded-xl bg-[#0b1526]/95 border border-[#2c446e] p-1.5 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-1 px-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-orange-400">
                Umpire Call
              </span>
              {hudInfo.suggestedHint && (
                <span className="text-[9px] font-bold text-emerald-300 truncate max-w-[110px]">
                  {hudInfo.lastOutcome}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {DECISION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleDecision(opt.id)}
                  className={`min-h-[36px] rounded-lg border px-1.5 text-[11px] font-black tracking-wide transition active:scale-95 cursor-pointer truncate ${getDecisionButtonStyle(
                    opt.id,
                    hudInfo.suggestedDecision === opt.id,
                  )}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM TV BROADCAST HUD: Compact Scoreboard Strip & Actions */}
      <div className="flex flex-col gap-1">
        {isLegView ? (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex flex-wrap items-end justify-between gap-1.5"
          >
            {/* Bottom-Left: Compact Broadcast Score Strip */}
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0b1526]/92 border border-[#253a5e] px-2 py-1 text-white shadow-xl">
              <span className="text-[10px] sm:text-xs font-black uppercase text-orange-400">
                {roster.battingShort}
              </span>
              <span className="text-xs sm:text-sm font-black tabular-nums">
                {score.runs}/{score.wickets}
              </span>
              <span className="text-[10px] sm:text-xs font-bold tabular-nums text-slate-300">
                ({oversStr})
              </span>
              {!isPracticeMode && (
                <span
                  title={`${powerplay.label} · Max ${powerplay.maxOutsideCircle} outside 30-yd`}
                  className={`rounded px-1 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                    powerplay.isPowerplay
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/45'
                      : 'bg-sky-400/15 text-sky-300 border border-sky-400/35'
                  }`}
                >
                  {powerplay.shortLabel}
                </span>
              )}
              <span className="hidden sm:inline text-white/25">|</span>
              <span className="hidden sm:inline text-[11px] font-bold text-orange-300">
                Leg Umpire View
              </span>
            </div>

            {/* Bottom-Right: Leg Umpire Escalation & Quick Calls */}
            <div className="flex flex-wrap items-center justify-end gap-1 ml-auto">
              <button
                type="button"
                onClick={() => handleDecision('NOT_OUT')}
                className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-2.5 text-[10px] sm:text-xs font-black text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
              >
                NOT OUT
              </button>
              <button
                type="button"
                onClick={() => handleDecision('OUT')}
                className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center rounded-lg bg-orange-500 hover:bg-orange-400 border border-orange-300 px-2.5 text-[10px] sm:text-xs font-black text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
              >
                OUT
              </button>
              <button
                type="button"
                onClick={() =>
                  onSetSoftSignal(
                    hudInfo.thirdUmpire.softSignal === 'NOT_OUT' ? 'OUT' : 'NOT_OUT',
                  )
                }
                className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center rounded-lg bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-2 text-[10px] sm:text-xs font-black text-sky-300 shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                Soft: {hudInfo.thirdUmpire.softSignal === 'NOT_OUT' ? 'NOT OUT' : 'OUT'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchViewMode('third')}
                className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#0b1526]/95 hover:bg-[#13223b] border border-orange-400 px-2.5 text-[10px] sm:text-xs font-black text-orange-300 shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <Tv className="h-3.5 w-3.5 shrink-0" />
                <span>REFER TO THIRD UMPIRE</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-1.5">
            {/* Bottom-Left: Sleek Broadcast Scoreboard Strip */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5 rounded-lg bg-[#0b1526]/92 border border-[#253a5e] px-2 py-1 sm:px-3 text-white shadow-xl overflow-hidden">
              <div className="flex items-baseline gap-1 shrink-0">
                <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-orange-400">
                  {roster.battingShort}
                </span>
                <span className="text-xs sm:text-sm font-black tabular-nums leading-none">
                  {score.runs}/{score.wickets}
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold tabular-nums text-slate-300">
                  ({oversStr})
                </span>
              </div>

              {!isPracticeMode && (
                <span
                  title={`${powerplay.label} · Max ${powerplay.maxOutsideCircle} outside 30-yd`}
                  className={`rounded px-1 py-0.5 text-[9px] font-black uppercase tracking-wider shrink-0 ${
                    powerplay.isPowerplay
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/45'
                      : 'bg-sky-400/15 text-sky-300 border border-sky-400/35'
                  }`}
                >
                  {powerplay.shortLabel}
                </span>
              )}

              {!isPracticeMode && (
                <span
                  title={`Bowling team DRS reviews remaining: ${score.reviewsRemaining.bowling}`}
                  className="rounded bg-[#162742] border border-sky-400/35 px-1 py-0.5 text-[9px] font-black uppercase tracking-wider text-sky-300 tabular-nums shrink-0"
                >
                  DRS {score.reviewsRemaining.bowling}
                </span>
              )}

              <div className="hidden sm:block h-3.5 w-px bg-white/15 shrink-0" />

              {striker && (
                <span className="hidden sm:inline text-[11px] font-bold text-white truncate max-w-[115px] tabular-nums">
                  <span className="text-emerald-400">*</span>
                  {striker.name} {striker.runs}({striker.balls})
                </span>
              )}
              {nonStriker && (
                <span className="hidden lg:inline text-[11px] text-slate-400 truncate max-w-[105px] tabular-nums">
                  {nonStriker.name} {nonStriker.runs}({nonStriker.balls})
                </span>
              )}

              <div className="hidden md:block h-3.5 w-px bg-white/15 shrink-0" />

              {activeBowler && (
                <span className="hidden md:inline text-[11px] font-semibold text-orange-300 truncate max-w-[115px] tabular-nums">
                  {activeBowler.name} {activeBowler.wickets}-{activeBowler.runs}
                </span>
              )}

              <span className="hidden sm:inline text-[10px] font-bold text-sky-300 tabular-nums shrink-0">
                {isPracticeMode
                  ? `Practice · CRR ${crrStr}`
                  : hasTarget
                    ? `2nd · CRR ${crrStr} · Tgt ${targetRuns}`
                    : `1st · CRR ${crrStr}`}
              </span>

              {score.currentOverLog.length > 0 && (
                <span className="hidden xl:inline font-mono text-[10px] text-emerald-300 shrink-0">
                  {score.currentOverLog.slice(-6).join(' ')}
                </span>
              )}
            </div>

            {/* Bottom-Right: 3RD UMPIRE + NEXT BALL */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex flex-col items-end gap-1 shrink-0"
            >
              {canCheckLegView && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSwitchViewMode('third')}
                    className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#0b1526]/95 hover:bg-[#13223b] border border-orange-400/85 px-2 text-[10px] sm:text-xs font-black tracking-wide text-orange-300 shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap"
                  >
                    <Tv className="h-3.5 w-3.5 shrink-0" />
                    <span>3rd Umpire</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setCallsOpen(false);
                    onBowl();
                  }}
                  disabled={bowlDisabled}
                  aria-label="Next Ball"
                  className={`flex min-h-[34px] sm:min-h-[38px] items-center justify-center gap-1 rounded-lg px-3 sm:px-4 text-[10px] sm:text-xs font-black tracking-wide shadow-lg transition active:scale-95 border ${
                    bowlDisabled
                      ? 'bg-[#101c31]/85 text-slate-500 border-[#1e2f4f] cursor-not-allowed'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300 cursor-pointer'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                  <span>
                    {hudInfo.decisionPending
                      ? 'DECIDE'
                      : hudInfo.autoNextBallActive
                        ? 'AUTO'
                        : 'NEXT BALL'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Innings Break Overlay between 1st and 2nd Innings */}
      {inningsBreak && firstInn && !matchConcluded && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060d18]/78 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0b1526] border border-[#2c446e] p-5 text-white shadow-2xl text-center">
            <div className="text-[11px] font-black uppercase tracking-[0.18em] text-amber-300">
              Innings Break · {score.totalOvers} Overs Match
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase mt-1">
              {firstInn.teamName} {firstInn.runs}/{firstInn.wickets}
            </h2>
            <p className="text-xs text-slate-300 mt-1 tabular-nums">
              ({formatOvers(firstInn.balls)}/{score.totalOvers} ov · Extras {firstInn.extras})
            </p>

            <div className="mt-3 rounded-xl bg-[#122138] border border-[#253a5e] p-3 text-left text-xs flex flex-col gap-1">
              <div className="flex items-center justify-between text-slate-200 tabular-nums">
                <span className="text-slate-400">Top Batter</span>
                <span className="font-bold">{firstInn.topBatterText}</span>
              </div>
              <div className="flex items-center justify-between text-slate-200 tabular-nums">
                <span className="text-slate-400">Best Bowler</span>
                <span className="font-bold">{firstInn.topBowlerText}</span>
              </div>
              <div className="mt-1 pt-1.5 border-t border-white/10 text-center font-black uppercase text-emerald-300 tabular-nums">
                {roster.bowlingTeam} need {firstInn.runs + 1} runs to win
              </div>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={onStartSecondInnings}
                className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 text-xs sm:text-sm font-black uppercase text-slate-950 cursor-pointer"
              >
                Start 2nd Innings
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-4 text-xs sm:text-sm font-bold uppercase text-white cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Overlay when 2nd innings concludes */}
      {matchConcluded && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060d18]/78 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0b1526] border border-[#2c446e] p-5 text-white shadow-2xl text-center">
            <div className="text-[11px] font-black uppercase tracking-[0.18em] text-amber-300">
              {isTournamentMatch ? 'Champions Cup Result' : 'Match Complete'}
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase mt-1">
              {resultHeadline}
            </h2>
            {firstInn ? (
              <div className="mt-2.5 rounded-xl bg-[#122138] border border-[#253a5e] px-3 py-2 text-xs text-slate-200 tabular-nums flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-300">1st Inn · {firstInn.shortName}</span>
                  <span className="font-black text-white">
                    {firstInn.runs}/{firstInn.wickets} ({formatOvers(firstInn.balls)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-emerald-300">2nd Inn · {roster.battingShort}</span>
                  <span className="font-black text-white">
                    {score.runs}/{score.wickets} ({oversStr})
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-slate-300 mt-1 tabular-nums">
                {roster.battingTeam} {score.runs}/{score.wickets} ({oversStr}/{score.totalOvers} ov)
              </p>
            )}

            <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">
              {isTournamentMatch ? (
                <button
                  type="button"
                  onClick={onContinueTournament}
                  className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-amber-400 hover:bg-amber-300 px-4 text-xs sm:text-sm font-black uppercase text-slate-950 cursor-pointer"
                >
                  Continue Bracket
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 text-xs sm:text-sm font-black uppercase text-slate-950 cursor-pointer"
                >
                  Play Again
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-4 text-xs sm:text-sm font-bold uppercase text-white cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
