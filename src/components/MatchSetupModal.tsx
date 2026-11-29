import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CloudSun,
  MapPin,
  Play,
  SunMoon,
} from 'lucide-react';
import {
  CRICKET_TEAMS,
  OVERS_OPTIONS,
  PITCH_SPECS,
  STADIUM_SPECS,
  TIME_OF_DAY_SPECS,
  WEATHER_SPECS,
  computeMatchTarget,
  describePowerplaySummary,
  getTeamById,
} from '../game/matchData';
import {
  BOWLING_SPECS,
  BowlingType,
  MatchConfig,
  UmpireCameraPerspective,
} from '../game/types';
import { TeamFlag } from './TeamFlag';

interface MatchSetupModalProps {
  config: MatchConfig;
  practiceBowlingType: BowlingType;
  practiceSpeedKmh: number;
  onChangeConfig: (next: MatchConfig) => void;
  onChangePracticeBowling: (type: BowlingType, speedKmh: number) => void;
  onBack: () => void;
  onProceed: () => void;
}

const BOWLING_TYPES: BowlingType[] = ['fast', 'medium', 'off_spin', 'leg_spin'];

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  config,
  practiceBowlingType,
  practiceSpeedKmh,
  onChangeConfig,
  onChangePracticeBowling,
  onBack,
  onProceed,
}) => {
  const isPractice = config.mode === 'practice';
  const homeTeam = getTeamById(config.homeTeamId);
  const awayTeam = getTeamById(config.awayTeamId);
  const estimatedTarget = computeMatchTarget(
    config.overs,
    config.pitchCondition,
    config.stadiumId,
  );

  const selectHomeTeam = (teamId: string) => {
    const nextAway = teamId === config.awayTeamId ? config.homeTeamId : config.awayTeamId;
    onChangeConfig({
      ...config,
      homeTeamId: teamId,
      awayTeamId: nextAway,
      battingFirstTeamId: teamId,
    });
  };

  const selectAwayTeam = (teamId: string) => {
    const nextHome = teamId === config.homeTeamId ? config.awayTeamId : config.homeTeamId;
    onChangeConfig({
      ...config,
      homeTeamId: nextHome,
      awayTeamId: teamId,
      battingFirstTeamId: nextHome,
    });
  };

  const setCamera = (cameraPerspective: UmpireCameraPerspective) => {
    onChangeConfig({ ...config, cameraPerspective });
  };

  const bowlSpec = BOWLING_SPECS[practiceBowlingType];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060d18]/78 pt-[max(8px,env(safe-area-inset-top))] pb-[max(8px,env(safe-area-inset-bottom))] pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))]">
      <div className="flex h-full max-h-[calc(100dvh-16px)] w-full max-w-5xl flex-col rounded-2xl bg-[#0b1526]/96 border border-[#2c446e] text-white shadow-2xl overflow-hidden">
        {/* Top Setup Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Main Menu"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-3 text-xs font-extrabold text-white active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Menu</span>
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
                {isPractice ? 'Practice Nets Setup' : 'Quick Match Setup'}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight leading-none">
                {isPractice ? 'Conditions & Bowling Drill' : `${homeTeam.shortName} vs ${awayTeam.shortName} · ${config.overs} Overs`}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!isPractice && (
              <div className="hidden sm:block text-right text-xs tabular-nums">
                <div className="text-[10px] font-bold uppercase text-slate-400">Proj. Target</div>
                <div className="font-black text-emerald-300">{estimatedTarget} runs</div>
              </div>
            )}
            <button
              type="button"
              onClick={onProceed}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-4 sm:px-5 text-xs sm:text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg active:scale-95 transition cursor-pointer"
            >
              {isPractice ? <Play className="h-4 w-4 fill-slate-950" /> : null}
              <span>{isPractice ? 'Start Practice' : 'Proceed to Toss'}</span>
              {!isPractice ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </div>
        </div>

        {/* Two-Column Landscape Setup Body */}
        <div className="grid flex-1 grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto p-3.5 sm:p-4">
          {/* LEFT COLUMN: Teams + Overs / Practice Bowler */}
          <div className="flex flex-col gap-3">
            {/* Overs or Practice Mode Selector */}
            {!isPractice ? (
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
                    Match Format (Overs)
                  </span>
                  <span className="text-xs font-black tabular-nums text-white">
                    {config.overs} Overs
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {OVERS_OPTIONS.map((ov) => (
                    <button
                      key={ov}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, overs: ov })}
                      className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-black tabular-nums transition active:scale-95 cursor-pointer ${
                        config.overs === ov
                          ? 'bg-emerald-500 text-slate-950 border border-emerald-300'
                          : 'bg-[#1a2f52] text-slate-200 hover:bg-[#233e6b]'
                      }`}
                    >
                      {ov} Ov
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-[10px] font-semibold text-sky-300 truncate">
                  {describePowerplaySummary(config.overs)}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                    Practice Bowling Drill
                  </span>
                  <span className="text-xs font-black tabular-nums text-orange-300">
                    {practiceSpeedKmh} km/h
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                  {BOWLING_TYPES.map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() =>
                        onChangePracticeBowling(bt, BOWLING_SPECS[bt].defaultKmh)
                      }
                      className={`min-h-[44px] rounded-xl px-1.5 text-[11px] font-black transition cursor-pointer ${
                        practiceBowlingType === bt
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200 hover:bg-[#233e6b]'
                      }`}
                    >
                      {BOWLING_SPECS[bt].shortLabel}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={bowlSpec.minKmh}
                  max={bowlSpec.maxKmh}
                  step={1}
                  value={practiceSpeedKmh}
                  onChange={(e) =>
                    onChangePracticeBowling(practiceBowlingType, Number(e.target.value))
                  }
                  aria-label="Practice Bowling Speed"
                  className="h-3 w-full accent-orange-400 cursor-pointer"
                />
              </div>
            )}

            {/* Team Selection: Home AI vs Away AI */}
            <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3 flex-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  International Squads (AI vs AI)
                </span>
                <span className="text-[11px] font-bold text-slate-300">
                  {homeTeam.shortName} vs {awayTeam.shortName} · Umpire Mode
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {/* Team 1 (Home AI) */}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Team 1 (Home AI)
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {CRICKET_TEAMS.map((team) => {
                      const active = config.homeTeamId === team.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => selectHomeTeam(team.id)}
                          className={`flex min-h-[44px] items-center justify-between rounded-xl px-2.5 text-left text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-400 text-white'
                              : 'bg-[#162742] border-transparent text-slate-300 hover:bg-[#1e3356]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamFlag teamId={team.id} className="h-3.5 w-5 shrink-0" />
                            <span className="truncate">{team.name}</span>
                          </div>
                          <span className="text-[10px] font-black text-slate-400 ml-1">
                            {team.shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Team 2 (Away AI) */}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Team 2 (Away AI)
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {CRICKET_TEAMS.map((team) => {
                      const active = config.awayTeamId === team.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => selectAwayTeam(team.id)}
                          className={`flex min-h-[44px] items-center justify-between rounded-xl px-2.5 text-left text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-orange-500/20 border-orange-400 text-white'
                              : 'bg-[#162742] border-transparent text-slate-300 hover:bg-[#1e3356]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamFlag teamId={team.id} className="h-3.5 w-5 shrink-0" />
                            <span className="truncate">{team.name}</span>
                          </div>
                          <span className="text-[10px] font-black text-slate-400 ml-1">
                            {team.shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Stadium, Pitch, Weather, Day/Night & Camera */}
          <div className="flex flex-col gap-3">
            {/* Stadium Venue */}
            <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300 mb-2">
                <MapPin className="h-3.5 w-3.5" />
                <span>Stadium Venue</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {STADIUM_SPECS.map((st) => {
                  const active = config.stadiumId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, stadiumId: st.id })}
                      className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/22 border-sky-400 text-white'
                          : 'bg-[#162742] border-transparent text-slate-300 hover:bg-[#1e3356]'
                      }`}
                    >
                      <div className="text-xs font-extrabold truncate">{st.name}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums truncate">
                        {st.city} · {st.boundaryRx}m×{st.boundaryRz}m
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pitch Condition */}
            <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 mb-2">
                Pitch Surface
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PITCH_SPECS.map((p) => {
                  const active = config.pitchCondition === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, pitchCondition: p.id })}
                      className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-2 py-1 text-left transition cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-[#162742] border-transparent text-slate-200 hover:bg-[#1e3356]'
                      }`}
                    >
                      <div className="text-xs font-black">{p.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          active ? 'text-slate-900 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {p.id === 'flat'
                          ? 'True Bounce'
                          : p.id === 'green'
                            ? 'Seam & Swing'
                            : p.id === 'dry'
                              ? 'Sharp Pace'
                              : 'Big Turn'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weather & Day/Night Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 mb-2">
                  <CloudSun className="h-3.5 w-3.5" />
                  <span>Weather</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WEATHER_SPECS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, weatherCondition: w.id })}
                      className={`min-h-[44px] rounded-xl px-2 text-xs font-extrabold transition cursor-pointer ${
                        config.weatherCondition === w.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-orange-300 mb-2">
                  <SunMoon className="h-3.5 w-3.5" />
                  <span>Day / Night</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_OF_DAY_SPECS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, timeOfDay: t.id })}
                      className={`min-h-[44px] rounded-xl px-1.5 text-xs font-extrabold transition cursor-pointer ${
                        config.timeOfDay === t.id
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Umpire Camera Mode (FPP / TPP) */}
            <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Umpire Camera Perspective</span>
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  Switchable anytime in-match
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCamera('fpp')}
                  className={`min-h-[46px] rounded-xl border px-3 text-left transition cursor-pointer ${
                    config.cameraPerspective === 'fpp'
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-[#162742] border-transparent text-slate-200 hover:bg-[#1e3356]'
                  }`}
                >
                  <div className="text-xs font-black">Umpire FPP (First Person)</div>
                  <div
                    className={`text-[10px] ${
                      config.cameraPerspective === 'fpp' ? 'text-slate-900 font-bold' : 'text-slate-400'
                    }`}
                  >
                    Eye-level behind bowler&apos;s stumps
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setCamera('tpp')}
                  className={`min-h-[46px] rounded-xl border px-3 text-left transition cursor-pointer ${
                    config.cameraPerspective === 'tpp'
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-[#162742] border-transparent text-slate-200 hover:bg-[#1e3356]'
                  }`}
                >
                  <div className="text-xs font-black">Umpire TPP (Third Person)</div>
                  <div
                    className={`text-[10px] ${
                      config.cameraPerspective === 'tpp' ? 'text-slate-900 font-bold' : 'text-slate-400'
                    }`}
                  >
                    Broadcast chase behind umpire
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
