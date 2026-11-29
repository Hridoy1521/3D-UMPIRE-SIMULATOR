import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {
  CRICKET_TEAMS,
  OVERS_OPTIONS,
  PITCH_SPECS,
  TIME_OF_DAY_SPECS,
  WEATHER_SPECS,
  getStadiumById,
  getTeamById,
} from '../game/matchData';
import {
  MatchOvers,
  PitchCondition,
  TimeOfDay,
  TournamentFixture,
  TournamentState,
  UmpireCameraPerspective,
  WeatherCondition,
} from '../game/types';
import { TeamFlag } from './TeamFlag';

interface TournamentModalProps {
  tournament: TournamentState | null;
  pitchCondition: PitchCondition;
  weatherCondition: WeatherCondition;
  timeOfDay: TimeOfDay;
  cameraPerspective: UmpireCameraPerspective;
  onChangeConditions: (
    pitch: PitchCondition,
    weather: WeatherCondition,
    time: TimeOfDay,
    cam: UmpireCameraPerspective,
  ) => void;
  onCreateTournament: (teamId: string, overs: MatchOvers) => void;
  onPlayFixture: (fixture: TournamentFixture) => void;
  onResetTournament: () => void;
  onBack: () => void;
}

export const TournamentModal: React.FC<TournamentModalProps> = ({
  tournament,
  pitchCondition,
  weatherCondition,
  timeOfDay,
  cameraPerspective,
  onChangeConditions,
  onCreateTournament,
  onPlayFixture,
  onResetTournament,
  onBack,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState(CRICKET_TEAMS[0].id);
  const [selectedOvers, setSelectedOvers] = useState<MatchOvers>(5);

  const activeFixture = tournament?.fixtures.find(
    (f) => f.id === tournament.activeFixtureId,
  );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060d18]/78 pt-[max(8px,env(safe-area-inset-top))] pb-[max(8px,env(safe-area-inset-bottom))] pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))]">
      <div className="flex h-full max-h-[calc(100dvh-16px)] w-full max-w-5xl flex-col rounded-2xl bg-[#0b1526]/96 border border-[#2c446e] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="flex h-11 items-center gap-1.5 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-3 text-xs font-extrabold text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Menu</span>
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                Champions Cup Knockout
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight leading-none">
                {tournament ? `4-Team Cup · ${tournament.overs} Overs` : 'Enter 4-Team Tournament'}
              </h2>
            </div>
          </div>

          {tournament ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetTournament}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#162742] hover:bg-[#1e3356] border border-[#2c446e] px-3 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-orange-400" />
                <span>New Cup</span>
              </button>
              {activeFixture &&
                (tournament.stage === 'semi' || tournament.stage === 'final') && (
                  <button
                    type="button"
                    onClick={() => onPlayFixture(activeFixture)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-4 text-xs sm:text-sm font-black uppercase text-slate-950 shadow-lg cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    <span>Play {activeFixture.label}</span>
                  </button>
                )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onCreateTournament(selectedTeamId, selectedOvers)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 px-4 sm:px-5 text-xs sm:text-sm font-black uppercase text-slate-950 shadow-lg cursor-pointer"
            >
              <Trophy className="h-4 w-4" />
              <span>Create Bracket</span>
            </button>
          )}
        </div>

        {/* Body */}
        {!tournament ? (
          <div className="grid flex-1 grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto p-4">
            <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-2">
                Featured International Team
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CRICKET_TEAMS.map((team) => {
                  const active = selectedTeamId === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setSelectedTeamId(team.id)}
                      className={`flex min-h-[50px] items-center justify-between rounded-xl border px-3 text-left transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/22 border-emerald-400 text-white'
                          : 'bg-[#162742] border-transparent text-slate-200 hover:bg-[#1e3356]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamFlag teamId={team.id} className="h-4 w-6 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{team.name}</div>
                          <div className="text-[10px] text-slate-400">{team.city}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-black text-amber-300 tabular-nums">
                        {team.rating}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-orange-400 mb-2">
                  Knockout Overs Per Match
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {OVERS_OPTIONS.map((ov) => (
                    <button
                      key={ov}
                      type="button"
                      onClick={() => setSelectedOvers(ov)}
                      className={`min-h-[46px] rounded-xl text-xs font-black tabular-nums cursor-pointer ${
                        selectedOvers === ov
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#162742] text-slate-200 hover:bg-[#1e3356]'
                      }`}
                    >
                      {ov} Ov
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#122138] border border-[#253a5e] p-3.5 flex-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-sky-300 mb-1.5">
                  Bangladesh Cup Format
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Four top international squads battle across Semi-Finals in Chittagong and Sylhet
                  before meeting in the Grand Final at Sher-e-Bangla National Cricket Stadium,
                  Dhaka. Both teams are AI-controlled while you officiate every appeal.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3 overflow-y-auto p-3.5 sm:p-4">
            {/* Bracket Fixtures */}
            <div className="flex flex-col gap-2.5">
              {(tournament.stage === 'champion' || tournament.stage === 'eliminated') && (
                <div
                  className={`flex items-center justify-between rounded-xl border p-3.5 ${
                    tournament.stage === 'champion'
                      ? 'bg-amber-500/18 border-amber-400 text-white'
                      : 'bg-rose-500/15 border-rose-400/70 text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Award
                      className={`h-8 w-8 shrink-0 ${
                        tournament.stage === 'champion' ? 'text-amber-300' : 'text-rose-300'
                      }`}
                    />
                    <div>
                      <div className="font-display text-lg font-extrabold uppercase">
                        {tournament.stage === 'champion'
                          ? `${getTeamById(tournament.userTeamId).name} Are Champions!`
                          : 'Eliminated From Champions Cup'}
                      </div>
                      <div className="text-xs text-slate-200">
                        {tournament.stage === 'champion'
                          ? 'Clean tournament run completed. Start a new cup anytime!'
                          : 'Strong effort in the knockouts. Start a fresh tournament bracket.'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {tournament.fixtures.map((fix) => {
                  const tA = getTeamById(fix.teamAId);
                  const tB = getTeamById(fix.teamBId);
                  const st = getStadiumById(fix.stadiumId);
                  const isCurrent =
                    fix.id === tournament.activeFixtureId &&
                    (tournament.stage === 'semi' || tournament.stage === 'final');

                  return (
                    <div
                      key={fix.id}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                        fix.id === 'final' ? 'sm:col-span-2 ' : ''
                      }${
                        isCurrent
                          ? 'bg-[#162b4a] border-emerald-400'
                          : 'bg-[#122138] border-[#253a5e]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-black uppercase">
                        <span className={isCurrent ? 'text-emerald-300' : 'text-amber-300'}>
                          {fix.label}
                        </span>
                        <span className="text-slate-400">{st.city}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TeamFlag teamId={tA.id} className="h-3.5 w-5 shrink-0" />
                          <span
                            className={`truncate ${
                              fix.winnerId === tA.id ? 'text-emerald-300 font-black' : 'text-white'
                            }`}
                          >
                            {tA.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-slate-400">VS</span>
                        <div className="flex items-center gap-1.5 min-w-0 justify-end">
                          <span
                            className={`truncate ${
                              fix.winnerId === tB.id ? 'text-emerald-300 font-black' : 'text-white'
                            }`}
                          >
                            {tB.name}
                          </span>
                          <TeamFlag teamId={tB.id} className="h-3.5 w-5 shrink-0" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px]">
                        <span className="text-slate-300 truncate">{fix.summary}</span>
                        {isCurrent && (
                          <button
                            type="button"
                            onClick={() => onPlayFixture(fix)}
                            className="min-h-[36px] rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 text-[11px] font-black uppercase text-slate-950 shrink-0 cursor-pointer"
                          >
                            Play
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Conditions & Camera Panel for Next Knockout Match */}
            <div className="flex flex-col gap-2.5 rounded-xl bg-[#122138] border border-[#253a5e] p-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                Match Conditions & Camera
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Pitch</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PITCH_SPECS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onChangeConditions(p.id, weatherCondition, timeOfDay, cameraPerspective)
                      }
                      className={`min-h-[40px] rounded-lg text-xs font-extrabold cursor-pointer ${
                        pitchCondition === p.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Weather</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {WEATHER_SPECS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() =>
                        onChangeConditions(pitchCondition, w.id, timeOfDay, cameraPerspective)
                      }
                      className={`min-h-[40px] rounded-lg text-xs font-extrabold cursor-pointer ${
                        weatherCondition === w.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Day / Night</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_OF_DAY_SPECS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        onChangeConditions(pitchCondition, weatherCondition, t.id, cameraPerspective)
                      }
                      className={`min-h-[40px] rounded-lg text-xs font-extrabold cursor-pointer ${
                        timeOfDay === t.id
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-[#1a2f52] text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 mb-1">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Umpire Camera</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConditions(pitchCondition, weatherCondition, timeOfDay, 'fpp')
                    }
                    className={`min-h-[42px] rounded-lg text-xs font-black cursor-pointer ${
                      cameraPerspective === 'fpp'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1a2f52] text-slate-200'
                    }`}
                  >
                    Umpire FPP
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConditions(pitchCondition, weatherCondition, timeOfDay, 'tpp')
                    }
                    className={`min-h-[42px] rounded-lg text-xs font-black cursor-pointer ${
                      cameraPerspective === 'tpp'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1a2f52] text-slate-200'
                    }`}
                  >
                    Umpire TPP
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
