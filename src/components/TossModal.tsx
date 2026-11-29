import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Coins, Eye, Play } from 'lucide-react';
import {
  getPitchById,
  getStadiumById,
  getTeamById,
  getWeatherById,
} from '../game/matchData';
import { MatchConfig, TossHudState } from '../game/types';
import { TeamFlag } from './TeamFlag';

interface TossModalProps {
  config: MatchConfig;
  tossState: TossHudState;
  onBack: () => void;
  onStartMatch: (battingFirstTeamId: string) => void;
}

export const TossModal: React.FC<TossModalProps> = ({
  config,
  tossState,
  onBack,
  onStartMatch,
}) => {
  const homeTeam = getTeamById(config.homeTeamId);
  const awayTeam = getTeamById(config.awayTeamId);
  const stadium = getStadiumById(config.stadiumId);
  const pitch = getPitchById(config.pitchCondition);
  const weather = getWeatherById(config.weatherCondition);

  const {
    stage,
    callerTeamId,
    flipperTeamId,
    call,
    result,
    winnerTeamId,
    captainChoice,
  } = tossState;

  const callerTeam = getTeamById(callerTeamId);
  const flipperTeam = getTeamById(flipperTeamId);
  const winnerTeam = getTeamById(winnerTeamId);
  const loserTeamId =
    winnerTeamId === config.homeTeamId ? config.awayTeamId : config.homeTeamId;
  const battingFirstTeamId = captainChoice === 'bat' ? winnerTeamId : loserTeamId;
  const battingFirstTeam = getTeamById(battingFirstTeamId);

  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (stage !== 'choice') {
      autoStartedRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (!autoStartedRef.current) {
        autoStartedRef.current = true;
        onStartMatch(battingFirstTeamId);
      }
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [stage, battingFirstTeamId, onStartMatch]);

  const handleManualStart = () => {
    if (autoStartedRef.current) return;
    autoStartedRef.current = true;
    onStartMatch(battingFirstTeamId);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(10px,env(safe-area-inset-top))] pb-[max(10px,env(safe-area-inset-bottom))] pl-[max(14px,env(safe-area-inset-left))] pr-[max(14px,env(safe-area-inset-right))]">
      {/* Compact Broadcast Top Bar — keeps entire center 3D pitch, captains & umpire clear */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={stage === 'flipping'}
          className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-xl bg-[#0b1526]/92 hover:bg-[#162742] disabled:opacity-45 border border-[#2c446e] px-3.5 text-xs font-extrabold text-white shadow-lg cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <div className="pointer-events-auto rounded-xl bg-[#0b1526]/92 border border-[#2c446e] px-4 py-1.5 text-center text-white shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
            Pitch Toss · {stadium.name}
          </div>
          <div className="mt-0.5 flex items-center justify-center gap-2 font-display text-base sm:text-lg font-extrabold uppercase tracking-tight">
            <TeamFlag teamId={homeTeam.id} className="h-4 w-6 shrink-0" />
            <span>
              {homeTeam.shortName} vs {awayTeam.shortName}
            </span>
            <TeamFlag teamId={awayTeam.id} className="h-4 w-6 shrink-0" />
            <span className="text-slate-400">· {config.overs} Ov</span>
          </div>
        </div>

        <div className="pointer-events-auto hidden sm:flex items-center gap-1.5 rounded-xl bg-[#0b1526]/92 border border-[#2c446e] px-3 py-2 text-right text-[11px] font-bold text-slate-200 shadow-lg">
          <Eye className="h-3.5 w-3.5 text-emerald-400" />
          <span>{pitch.label} · {weather.label}</span>
        </div>
      </div>

      {/* Clear 3D Center Viewport: Two Captains + Observing Main Umpire + Spinning 3D Coin */}
      <div className="flex-1" />

      {/* Sleek Bottom Broadcast Status Dock (Zero user coin/choice prompts — captains run the toss) */}
      <div className="pointer-events-auto mx-auto w-full max-w-2xl rounded-2xl bg-[#0b1526]/94 border border-[#2c446e] px-4 py-3 text-white shadow-2xl">
        {stage === 'call' && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <TeamFlag teamId={callerTeam.id} className="h-7 w-10 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-black uppercase tracking-[0.14em] text-emerald-400">
                  Captains At The Middle · Main Umpire Observing
                </div>
                <div className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wide text-white truncate">
                  {callerTeam.name} Captain calls <span className="text-amber-300">{call}</span>
                </div>
              </div>
            </div>
            <div className="shrink-0 rounded-xl bg-[#162742] border border-[#2c446e] px-3 py-2 text-right">
              <div className="text-[10px] font-bold uppercase text-slate-400">Tossing Coin</div>
              <div className="text-xs font-black text-sky-300">{flipperTeam.shortName} Captain</div>
            </div>
          </div>
        )}

        {stage === 'flipping' && (
          <div className="flex items-center justify-center gap-3 py-1 text-center">
            <Coins className="h-5 w-5 text-amber-300 shrink-0" />
            <div>
              <div className="font-display text-lg font-extrabold uppercase tracking-wide text-amber-300">
                Coin Spinning In The Air
              </div>
              <div className="text-xs text-slate-300">
                {flipperTeam.name} Captain flips · {callerTeam.name} called{' '}
                <span className="font-bold text-white">{call}</span>
              </div>
            </div>
          </div>
        )}

        {stage === 'verdict' && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 shrink-0 items-center justify-center rounded-xl border-2 px-3.5 font-display text-lg font-black tracking-wider ${
                  result === 'HEADS'
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-slate-200 bg-slate-200 text-slate-950'
                }`}
              >
                {result}
              </div>
              <div className="flex items-center gap-2.5">
                <TeamFlag teamId={winnerTeam.id} className="h-6 w-9 shrink-0" />
                <div>
                  <div className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-white">
                    {winnerTeam.name} Won The Toss!
                  </div>
                  <p className="text-xs text-slate-300">
                    {winnerTeam.name} captain inspecting pitch before deciding...
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {stage === 'choice' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <div
                className={`flex h-12 shrink-0 items-center justify-center rounded-xl border-2 px-3.5 font-display text-lg font-black tracking-wider ${
                  result === 'HEADS'
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-slate-200 bg-slate-200 text-slate-950'
                }`}
              >
                {result}
              </div>
              <div className="flex items-center gap-2.5">
                <TeamFlag teamId={winnerTeam.id} className="h-6 w-9 shrink-0" />
                <div>
                  <div className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-white">
                    {winnerTeam.name} Elected To {captainChoice === 'bat' ? 'Bat' : 'Bowl'} First
                  </div>
                  <p className="text-xs text-emerald-300 font-semibold">
                    {battingFirstTeam.name} will open the batting · Umpire heading to position
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualStart}
              className="flex min-h-[48px] w-full sm:w-auto min-w-[164px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-5 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Start Match</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
