import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LandscapePrompt, trySoftLockLandscape } from './components/LandscapePrompt';
import { MatchSetupModal } from './components/MatchSetupModal';
import { PauseModal } from './components/PauseModal';
import { ThirdUmpireRoom } from './components/ThirdUmpireRoom';
import { TitleOverlay } from './components/TitleOverlay';
import { TossModal } from './components/TossModal';
import { TournamentModal } from './components/TournamentModal';
import { CricketEngine } from './game/CricketEngine';
import { stadiumAudio } from './game/audio';
import { englishCommentary } from './game/commentary';
import {
  DEFAULT_MATCH_CONFIG,
  computePowerplayPhase,
  createDefaultRadarState,
  createInitialRoster,
  createInitialScore,
  createTournamentState,
  getTeamById,
} from './game/matchData';
import {
  BOWLING_SPECS,
  BowlingType,
  GamePhase,
  GraphicsQuality,
  MatchConfig,
  MatchOvers,
  PitchCondition,
  ThirdUmpireCamAngle,
  ThirdUmpirePanel,
  ThirdUmpireVerdict,
  TimeOfDay,
  TournamentFixture,
  TournamentState,
  UmpireCameraPerspective,
  UmpireDecision,
  UmpireHudInfo,
  UmpireViewMode,
  WeatherCondition,
} from './game/types';

function readInitialGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem('mh_cricket_gfx');
    if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'ultra') {
      return saved;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'high';
}

function readInitialCameraPerspective(): UmpireCameraPerspective {
  try {
    const saved = window.localStorage.getItem('mh_cricket_cam');
    if (saved === 'fpp' || saved === 'tpp') {
      return saved;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'tpp';
}

function readStoredNumber(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access failures
  }
  return fallback;
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage access failures
  }
  return fallback;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CricketEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [muted, setMuted] = useState(false);
  const [sfxVolume, setSfxVolume] = useState(() => readStoredNumber('mh_cricket_sfx_vol', 0.85));
  const [crowdVolume, setCrowdVolume] = useState(() => readStoredNumber('mh_cricket_crowd_vol', 0.8));
  const [commentaryEnabled, setCommentaryEnabled] = useState(() =>
    readStoredBool('mh_cricket_comm_on', true),
  );
  const [commentaryVolume, setCommentaryVolume] = useState(() =>
    readStoredNumber('mh_cricket_comm_vol', 0.9),
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(readInitialGraphicsQuality);
  const [defaultCamera, setDefaultCamera] = useState<UmpireCameraPerspective>(
    readInitialCameraPerspective,
  );
  const [defaultMatchSpeed, setDefaultMatchSpeed] = useState<number>(1);
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(() => ({
    ...DEFAULT_MATCH_CONFIG,
    cameraPerspective: readInitialCameraPerspective(),
  }));
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [bowlingType, setBowlingType] = useState<BowlingType>('fast');
  const [speedKmh, setSpeedKmh] = useState<number>(BOWLING_SPECS.fast.defaultKmh);

  const [hudInfo, setHudInfo] = useState<UmpireHudInfo>(() => ({
    viewMode: 'first',
    cameraPerspective: readInitialCameraPerspective(),
    liveCameraPreset: null,
    matchConfig: {
      ...DEFAULT_MATCH_CONFIG,
      cameraPerspective: readInitialCameraPerspective(),
    },
    zoneLabel: "Bowler's End",
    zoomPercent: 100,
    distanceToCrease: 1.8,
    lastSpeedKmh: BOWLING_SPECS.fast.defaultKmh,
    lastDeliveryVariation: 'fast',
    lastOutcome: 'READY',
    lastShotType: null,
    matchSpeed: 1,
    deliveryPhase: 'idle',
    isBowling: false,
    hasReplay: false,
    isReplaying: false,
    slowMotion: false,
    isRunning: false,
    liveRunsThisBall: 0,
    activeAppeal: 'NONE',
    appealMessage: '',
    canAppeal: false,
    decisionPending: false,
    suggestedDecision: null,
    suggestedHint: '',
    activeDecisionBanner: null,
    activeDecisionDetail: null,
    legObservation: {
      signal: 'NONE',
      headline: '',
      detail: '',
      recommendsThirdUmpire: false,
      incidentKind: 'NONE',
    },
    reviewTitle: 'OFFICIAL REVIEW',
    drsChallengeActive: false,
    inningsBreak: false,
    matchConcluded: false,
    autoNextBallActive: false,
    toss: {
      stage: 'call',
      callerTeamId: DEFAULT_MATCH_CONFIG.awayTeamId,
      flipperTeamId: DEFAULT_MATCH_CONFIG.homeTeamId,
      call: 'HEADS',
      result: 'HEADS',
      winnerTeamId: DEFAULT_MATCH_CONFIG.homeTeamId,
      captainChoice: 'bat',
    },
    score: createInitialScore(),
    roster: createInitialRoster(),
    powerplay: computePowerplayPhase(DEFAULT_MATCH_CONFIG.overs, 0, false, 2),
    radar: createDefaultRadarState(DEFAULT_MATCH_CONFIG),
    thirdUmpire: {
      camAngle: 'front_on',
      activePanel: 'view',
      paused: false,
      speed: 0.25,
      currentFrame: 0,
      totalFrames: 0,
      ultraEdge: false,
      ultraEdgeLeftZoom: 1,
      ultraEdgeRightZoom: 1,
      hotSpot: false,
      hotSpotZoom: 1,
      ballTracking: false,
      ballTrackZoom: 1,
      ballTrackFrame: 0,
      ballTrackTotalFrames: 0,
      ballTrackBounceFrame: -1,
      ballTrackImpactFrame: -1,
      ballTrackWicketFrame: -1,
      softSignal: 'NOT_OUT',
      markers: [],
    },
    reviewSummary: {
      bouncedOnPitch: false,
      pitchX: 0,
      pitchZ: -4,
      pitchingLabel: 'IN LINE',
      pitchingStatus: 'inline',
      impactLabel: 'NO PAD IMPACT',
      impactStatus: 'none',
      padImpactX: 0,
      padImpactY: 0.32,
      wicketsLabel: 'NO PROJECTION',
      wicketsStatus: 'none',
      projectedStumpX: 0,
      projectedStumpY: 0,
      recordedTrackPoints: [],
      projectedTrackPoints: [],
      hitBat: false,
      hitGlove: false,
      batEdgedBehind: false,
      edgeSide: 'none',
      batBeforePad: false,
      hitPad: false,
      hitStump: false,
      hitWicket: false,
      caughtByKeeper: false,
      keeperCleanCatch: false,
      keeperDroppedCatch: false,
      keeperMissedCatch: false,
      caughtInField: false,
      stumpedByKeeper: false,
      runOutAttempted: false,
      batsmanOutOfCrease: false,
      creaseMarginMeters: 0,
      catchHeightMeters: 0,
      bouncedBeforeCatch: false,
      boundaryCrossed: false,
      boundaryBouncedBeforeRope: false,
      boundaryHeightAtRope: 0,
      shortRunDetected: false,
      shortRunCount: 0,
      shortRunEnd: null,
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CricketEngine(container, (info) => {
      setHudInfo(info);
    });
    engine.setGraphicsQuality(readInitialGraphicsQuality());
    engine.applyMatchConfig({
      ...DEFAULT_MATCH_CONFIG,
      cameraPerspective: readInitialCameraPerspective(),
    });
    stadiumAudio.setSfxVolume(readStoredNumber('mh_cricket_sfx_vol', 0.85));
    stadiumAudio.setCrowdVolume(readStoredNumber('mh_cricket_crowd_vol', 0.8));
    englishCommentary.setEnabled(readStoredBool('mh_cricket_comm_on', true));
    englishCommentary.setVolume(readStoredNumber('mh_cricket_comm_vol', 0.9));
    englishCommentary.loadManifest();
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      englishCommentary.dispose();
      stadiumAudio.dispose();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPhase(phase);
  }, [phase]);

  // Sync UI bowling type & speed when over rotation switches bowler automatically
  const activeBowlerIdx = hudInfo.roster.bowlerIdx;
  useEffect(() => {
    const bw = hudInfo.roster.bowlers[activeBowlerIdx];
    if (bw) {
      setBowlingType(bw.bowlingType);
      setSpeedKmh(bw.defaultKmh);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBowlerIdx]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setPhase((prev) => {
          if (prev === 'playing') return 'paused';
          if (prev === 'paused') return 'playing';
          return prev;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleOpenQuickPlay = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    void trySoftLockLandscape();
    setMatchConfig((prev) => {
      const next: MatchConfig = {
        ...prev,
        mode: 'quick',
        overs: prev.overs,
        cameraPerspective: defaultCamera,
      };
      engineRef.current?.applyMatchConfig(next);
      return next;
    });
    setPhase('setup');
  }, [defaultCamera]);

  const handleOpenTournament = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    void trySoftLockLandscape();
    setPhase('tournament');
  }, []);

  const handleOpenPractice = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    void trySoftLockLandscape();
    setMatchConfig((prev) => {
      const next: MatchConfig = {
        ...prev,
        mode: 'practice',
        cameraPerspective: defaultCamera,
      };
      engineRef.current?.applyMatchConfig(next);
      return next;
    });
    setPhase('setup');
  }, [defaultCamera]);

  const handleChangeMatchConfig = useCallback((next: MatchConfig) => {
    stadiumAudio.playUiClick();
    setMatchConfig(next);
    engineRef.current?.applyMatchConfig(next);
  }, []);

  const handleProceedFromSetup = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    void trySoftLockLandscape();
    if (matchConfig.mode === 'practice') {
      engineRef.current?.applyMatchConfig(matchConfig);
      engineRef.current?.setBowlingType(bowlingType);
      engineRef.current?.setBowlingSpeed(speedKmh);
      engineRef.current?.setMatchSpeed(defaultMatchSpeed);
      engineRef.current?.resetUmpireAndCamera();
      setPhase('playing');
    } else {
      setPhase('toss');
    }
  }, [matchConfig, bowlingType, speedKmh, defaultMatchSpeed]);

  const handleStartMatchAfterToss = useCallback(
    (battingFirstTeamId: string) => {
      stadiumAudio.unlock();
      stadiumAudio.playUiClick();
      void trySoftLockLandscape();
      const finalConfig: MatchConfig = {
        ...matchConfig,
        battingFirstTeamId,
      };
      setMatchConfig(finalConfig);
      engineRef.current?.applyMatchConfig(finalConfig);
      engineRef.current?.setMatchSpeed(defaultMatchSpeed);
      engineRef.current?.resetUmpireAndCamera();
      setPhase('playing');
    },
    [matchConfig, defaultMatchSpeed],
  );

  const handleCreateTournament = useCallback(
    (teamId: string, overs: MatchOvers) => {
      stadiumAudio.playUiClick();
      const next = createTournamentState(teamId, overs);
      setTournament(next);
    },
    [],
  );

  const handleChangeTournamentConditions = useCallback(
    (
      pitchCondition: PitchCondition,
      weatherCondition: WeatherCondition,
      timeOfDay: TimeOfDay,
      cameraPerspective: UmpireCameraPerspective,
    ) => {
      stadiumAudio.playUiClick();
      setMatchConfig((prev) => {
        const next: MatchConfig = {
          ...prev,
          pitchCondition,
          weatherCondition,
          timeOfDay,
          cameraPerspective,
        };
        engineRef.current?.applyMatchConfig(next);
        return next;
      });
    },
    [],
  );

  const handlePlayTournamentFixture = useCallback(
    (fixture: TournamentFixture) => {
      stadiumAudio.unlock();
      stadiumAudio.playUiClick();
      void trySoftLockLandscape();
      const nextConfig: MatchConfig = {
        ...matchConfig,
        mode: 'tournament',
        overs: tournament?.overs ?? 5,
        homeTeamId: fixture.teamAId,
        awayTeamId: fixture.teamBId,
        battingFirstTeamId: fixture.teamAId,
        stadiumId: fixture.stadiumId,
      };
      setMatchConfig(nextConfig);
      engineRef.current?.applyMatchConfig(nextConfig);
      setPhase('toss');
    },
    [matchConfig, tournament],
  );

  const handleContinueTournament = useCallback(() => {
    stadiumAudio.playUiClick();
    if (!tournament) {
      setPhase('title');
      return;
    }

    const firstInningsTeamId = matchConfig.battingFirstTeamId;
    const secondInningsTeamId =
      firstInningsTeamId === matchConfig.homeTeamId
        ? matchConfig.awayTeamId
        : matchConfig.homeTeamId;
    const target = hudInfo.score.targetRuns ?? (hudInfo.score.firstInnings ? hudInfo.score.firstInnings.runs + 1 : 0);
    const chasingWon = hudInfo.score.innings === 2 && target > 0 && hudInfo.score.runs >= target;
    const tied =
      hudInfo.score.innings === 2 &&
      hudInfo.score.firstInnings !== null &&
      hudInfo.score.runs === hudInfo.score.firstInnings.runs;
    const matchWinnerId = tied
      ? getTeamById(firstInningsTeamId).rating >= getTeamById(secondInningsTeamId).rating
        ? firstInningsTeamId
        : secondInningsTeamId
      : chasingWon
        ? secondInningsTeamId
        : firstInningsTeamId;
    const userWon = matchWinnerId === tournament.userTeamId;

    const fixtures = tournament.fixtures.map((f) => ({ ...f }));
    if (tournament.stage === 'semi') {
      const sf1 = fixtures.find((f) => f.id === 'sf1');
      const sf2 = fixtures.find((f) => f.id === 'sf2');
      const fin = fixtures.find((f) => f.id === 'final');
      if (sf1) {
        sf1.winnerId = matchWinnerId;
        sf1.summary = `${getTeamById(matchWinnerId).shortName} advanced`;
      }
      let sf2WinnerId = sf2?.teamAId ?? 'pakistan';
      if (sf2) {
        const tA = getTeamById(sf2.teamAId);
        const tB = getTeamById(sf2.teamBId);
        const aScore = tA.rating + Math.random() * 8;
        const bScore = tB.rating + Math.random() * 8;
        sf2WinnerId = aScore >= bScore ? tA.id : tB.id;
        sf2.winnerId = sf2WinnerId;
        sf2.summary = `${getTeamById(sf2WinnerId).shortName} won`;
      }
      if (fin) {
        fin.teamAId = matchWinnerId;
        fin.teamBId = sf2WinnerId;
        fin.summary = `${getTeamById(matchWinnerId).shortName} vs ${getTeamById(sf2WinnerId).shortName}`;
      }
      setTournament({
        ...tournament,
        stage: userWon ? 'final' : 'eliminated',
        activeFixtureId: 'final',
        fixtures,
      });
    } else if (tournament.stage === 'final') {
      const fin = fixtures.find((f) => f.id === 'final');
      if (fin) {
        fin.winnerId = matchWinnerId;
        fin.summary = `${getTeamById(matchWinnerId).name} Won Final`;
      }
      setTournament({
        ...tournament,
        stage: userWon ? 'champion' : 'eliminated',
        fixtures,
      });
    }
    setPhase('tournament');
  }, [tournament, hudInfo.score.innings, hudInfo.score.runs, hudInfo.score.targetRuns, hudInfo.score.firstInnings, matchConfig]);

  const handlePause = useCallback(() => {
    stadiumAudio.playUiClick();
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    stadiumAudio.playUiClick();
    setPhase('playing');
  }, []);

  const handleResetCamera = useCallback(() => {
    stadiumAudio.playUiClick();
    engineRef.current?.resetUmpireAndCamera();
    setPhase('playing');
  }, []);

  const handleExitToTitle = useCallback(() => {
    stadiumAudio.playUiClick();
    engineRef.current?.resetUmpireAndCamera();
    setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    stadiumAudio.unlock();
    setMuted((prev) => {
      const next = !prev;
      stadiumAudio.setMuted(next);
      englishCommentary.setMuted(next);
      if (!next) stadiumAudio.playUiClick();
      return next;
    });
  }, []);

  const handleChangeSfxVolume = useCallback((nextVol: number) => {
    stadiumAudio.unlock();
    const clamped = Math.min(1, Math.max(0, nextVol));
    setSfxVolume(clamped);
    stadiumAudio.setSfxVolume(clamped);
    try {
      window.localStorage.setItem('mh_cricket_sfx_vol', String(clamped));
    } catch {
      // Ignore storage access failures
    }
    if (clamped > 0 && muted) {
      setMuted(false);
      stadiumAudio.setMuted(false);
      englishCommentary.setMuted(false);
    }
  }, [muted]);

  const handleChangeCrowdVolume = useCallback((nextVol: number) => {
    stadiumAudio.unlock();
    const clamped = Math.min(1, Math.max(0, nextVol));
    setCrowdVolume(clamped);
    stadiumAudio.setCrowdVolume(clamped);
    try {
      window.localStorage.setItem('mh_cricket_crowd_vol', String(clamped));
    } catch {
      // Ignore storage access failures
    }
    if (clamped > 0 && muted) {
      setMuted(false);
      stadiumAudio.setMuted(false);
      englishCommentary.setMuted(false);
    }
  }, [muted]);

  const handleToggleCommentary = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    setCommentaryEnabled((prev) => {
      const next = !prev;
      englishCommentary.setEnabled(next);
      try {
        window.localStorage.setItem('mh_cricket_comm_on', String(next));
      } catch {
        // Ignore storage access failures
      }
      return next;
    });
  }, []);

  const handleChangeCommentaryVolume = useCallback((nextVol: number) => {
    stadiumAudio.unlock();
    const clamped = Math.min(1, Math.max(0, nextVol));
    setCommentaryVolume(clamped);
    englishCommentary.setVolume(clamped);
    try {
      window.localStorage.setItem('mh_cricket_comm_vol', String(clamped));
    } catch {
      // Ignore storage access failures
    }
    if (clamped > 0 && muted) {
      setMuted(false);
      stadiumAudio.setMuted(false);
      englishCommentary.setMuted(false);
    }
  }, [muted]);

  const handleChangeGraphicsQuality = useCallback((quality: GraphicsQuality) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    setGraphicsQuality(quality);
    try {
      window.localStorage.setItem('mh_cricket_gfx', quality);
    } catch {
      // Ignore storage access failures
    }
    engineRef.current?.setGraphicsQuality(quality);
  }, []);

  const handleChangeDefaultCamera = useCallback((cam: UmpireCameraPerspective) => {
    stadiumAudio.playUiClick();
    setDefaultCamera(cam);
    try {
      window.localStorage.setItem('mh_cricket_cam', cam);
    } catch {
      // Ignore storage access failures
    }
    setMatchConfig((prev) => ({ ...prev, cameraPerspective: cam }));
    engineRef.current?.setCameraPerspective(cam);
  }, []);

  const handleChangeDefaultMatchSpeed = useCallback((spd: number) => {
    stadiumAudio.playUiClick();
    setDefaultMatchSpeed(spd);
    engineRef.current?.setMatchSpeed(spd);
  }, []);

  const handleChangeCameraPerspective = useCallback((perspective: UmpireCameraPerspective) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    setMatchConfig((prev) => ({ ...prev, cameraPerspective: perspective }));
    engineRef.current?.setCameraPerspective(perspective);
  }, []);

  const handleZoomChange = useCallback((delta: number) => {
    stadiumAudio.unlock();
    engineRef.current?.adjustZoom(delta);
  }, []);

  const handleChangePracticeBowling = useCallback((type: BowlingType, kmh: number) => {
    setBowlingType(type);
    setSpeedKmh(kmh);
    engineRef.current?.setBowlingType(type);
    engineRef.current?.setBowlingSpeed(kmh);
  }, []);

  const handleSelectMatchSpeed = useCallback((spd: number) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.setMatchSpeed(spd);
  }, []);

  const handleBowl = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.triggerBowl();
  }, []);

  const handleReplay = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.startReplay();
  }, []);

  const handleToggleSlowMo = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    setHudInfo((prev) => {
      const next = !prev.slowMotion;
      engineRef.current?.setSlowMotion(next);
      return { ...prev, slowMotion: next };
    });
  }, []);

  const handleSubmitDecision = useCallback((decision: UmpireDecision) => {
    stadiumAudio.unlock();
    engineRef.current?.submitDecision(decision);
  }, []);

  const handleResetScore = useCallback(() => {
    stadiumAudio.playUiClick();
    engineRef.current?.resetMatchScore();
    setPhase('playing');
  }, []);

  const handleStartSecondInnings = useCallback(() => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.startSecondInnings();
  }, []);

  const handleSwitchViewMode = useCallback((mode: UmpireViewMode) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.setUmpireViewMode(mode);
  }, []);

  const handleSelectThirdCamAngle = useCallback((angle: ThirdUmpireCamAngle) => {
    stadiumAudio.playUiClick();
    engineRef.current?.setThirdCamAngle(angle);
  }, []);

  const handleSelectThirdPanel = useCallback((panel: ThirdUmpirePanel) => {
    stadiumAudio.playUiClick();
    engineRef.current?.setThirdPanel(panel);
  }, []);

  const handleSelectLiveCameraPreset = useCallback((angle: ThirdUmpireCamAngle | null) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.setLiveCameraPreset(angle);
  }, []);

  const handleOpenDrsPanel = useCallback((panel: ThirdUmpirePanel) => {
    stadiumAudio.unlock();
    stadiumAudio.playUiClick();
    engineRef.current?.openDrsPanel(panel);
  }, []);

  const handleSetHotSpotZoom = useCallback((zoom: number) => {
    stadiumAudio.playUiClick();
    engineRef.current?.setHotSpotZoom(zoom);
  }, []);

  const handleAdjustUltraEdgeZoom = useCallback((side: 'left' | 'right', delta: number) => {
    stadiumAudio.playUiClick();
    engineRef.current?.adjustUltraEdgeZoom(side, delta);
  }, []);

  const handleAdjustBallTrackZoom = useCallback((delta: number) => {
    stadiumAudio.playUiClick();
    engineRef.current?.adjustBallTrackZoom(delta);
  }, []);

  const handleSetSoftSignal = useCallback((sig: 'OUT' | 'NOT_OUT') => {
    stadiumAudio.playUiClick();
    engineRef.current?.setSoftSignal(sig);
  }, []);

  const handleSubmitThirdVerdict = useCallback((verdict: ThirdUmpireVerdict) => {
    stadiumAudio.unlock();
    engineRef.current?.submitThirdVerdict(verdict);
  }, []);

  const handleToggleThirdPlayPause = useCallback(() => {
    stadiumAudio.playUiClick();
    engineRef.current?.toggleThirdReplayPaused();
  }, []);

  const handleStepReplayFrame = useCallback((delta: number) => {
    stadiumAudio.playUiClick();
    engineRef.current?.stepReplayFrame(delta);
  }, []);

  const handleSeekReplayFrame = useCallback((frame: number) => {
    engineRef.current?.seekReplayFrame(frame);
  }, []);

  const handleSelectThirdSpeed = useCallback((speed: number) => {
    stadiumAudio.playUiClick();
    engineRef.current?.setThirdReplaySpeed(speed);
  }, []);

  const handleReplayBallTracking = useCallback(() => {
    stadiumAudio.playUiClick();
    engineRef.current?.replayBallTracking();
  }, []);

  const isHotSpotThermal =
    phase === 'playing' &&
    hudInfo.viewMode === 'third' &&
    hudInfo.thirdUmpire.activePanel === 'hot_spot';

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1526]">
      {/* Isolated WebGL Stadium Viewport */}
      <div
        ref={mountRef}
        className={`fixed inset-0 h-full w-full transition-[filter] duration-150 ${
          isHotSpotThermal ? 'grayscale contrast-150 brightness-90' : ''
        }`}
      />

      {phase === 'title' && (
        <TitleOverlay
          graphicsQuality={graphicsQuality}
          muted={muted}
          sfxVolume={sfxVolume}
          crowdVolume={crowdVolume}
          commentaryEnabled={commentaryEnabled}
          commentaryVolume={commentaryVolume}
          defaultCamera={defaultCamera}
          defaultMatchSpeed={defaultMatchSpeed}
          onQuickPlay={handleOpenQuickPlay}
          onTournament={handleOpenTournament}
          onPractice={handleOpenPractice}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onToggleMute={handleToggleMute}
          onChangeSfxVolume={handleChangeSfxVolume}
          onChangeCrowdVolume={handleChangeCrowdVolume}
          onToggleCommentary={handleToggleCommentary}
          onChangeCommentaryVolume={handleChangeCommentaryVolume}
          onChangeDefaultCamera={handleChangeDefaultCamera}
          onChangeDefaultMatchSpeed={handleChangeDefaultMatchSpeed}
        />
      )}

      {phase === 'setup' && (
        <MatchSetupModal
          config={matchConfig}
          practiceBowlingType={bowlingType}
          practiceSpeedKmh={speedKmh}
          onChangeConfig={handleChangeMatchConfig}
          onChangePracticeBowling={handleChangePracticeBowling}
          onBack={() => setPhase('title')}
          onProceed={handleProceedFromSetup}
        />
      )}

      {phase === 'toss' && (
        <TossModal
          config={matchConfig}
          tossState={hudInfo.toss}
          onBack={() => setPhase(matchConfig.mode === 'tournament' ? 'tournament' : 'setup')}
          onStartMatch={handleStartMatchAfterToss}
        />
      )}

      {phase === 'tournament' && (
        <TournamentModal
          tournament={tournament}
          pitchCondition={matchConfig.pitchCondition}
          weatherCondition={matchConfig.weatherCondition}
          timeOfDay={matchConfig.timeOfDay}
          cameraPerspective={matchConfig.cameraPerspective}
          onChangeConditions={handleChangeTournamentConditions}
          onCreateTournament={handleCreateTournament}
          onPlayFixture={handlePlayTournamentFixture}
          onResetTournament={() => setTournament(null)}
          onBack={() => setPhase('title')}
        />
      )}

      {phase === 'playing' && hudInfo.viewMode !== 'third' && (
        <GameHUD
          hudInfo={hudInfo}
          graphicsQuality={graphicsQuality}
          muted={muted}
          sfxVolume={sfxVolume}
          crowdVolume={crowdVolume}
          commentaryEnabled={commentaryEnabled}
          commentaryVolume={commentaryVolume}
          isTournamentMatch={matchConfig.mode === 'tournament'}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onToggleMute={handleToggleMute}
          onChangeSfxVolume={handleChangeSfxVolume}
          onChangeCrowdVolume={handleChangeCrowdVolume}
          onToggleCommentary={handleToggleCommentary}
          onChangeCommentaryVolume={handleChangeCommentaryVolume}
          onPause={handlePause}
          onZoomChange={handleZoomChange}
          onResetCamera={handleResetCamera}
          onSelectMatchSpeed={handleSelectMatchSpeed}
          onBowl={handleBowl}
          onReplay={handleReplay}
          onToggleSlowMo={handleToggleSlowMo}
          onSubmitDecision={handleSubmitDecision}
          onSwitchViewMode={handleSwitchViewMode}
          onChangeCameraPerspective={handleChangeCameraPerspective}
          onSetSoftSignal={handleSetSoftSignal}
          onSelectCameraPreset={handleSelectLiveCameraPreset}
          onOpenDrsPanel={handleOpenDrsPanel}
          onPlayAgain={handleResetScore}
          onStartSecondInnings={handleStartSecondInnings}
          onContinueTournament={handleContinueTournament}
          onExitToMenu={handleExitToTitle}
        />
      )}

      {phase === 'playing' && hudInfo.viewMode === 'third' && (
        <ThirdUmpireRoom
          hudInfo={hudInfo}
          onSelectCamAngle={handleSelectThirdCamAngle}
          onSelectPanel={handleSelectThirdPanel}
          onSetHotSpotZoom={handleSetHotSpotZoom}
          onAdjustUltraEdgeZoom={handleAdjustUltraEdgeZoom}
          onAdjustBallTrackZoom={handleAdjustBallTrackZoom}
          onSetSoftSignal={handleSetSoftSignal}
          onTogglePlayPause={handleToggleThirdPlayPause}
          onStepFrame={handleStepReplayFrame}
          onSeekFrame={handleSeekReplayFrame}
          onSelectSpeed={handleSelectThirdSpeed}
          onReplayBallTracking={handleReplayBallTracking}
          onBackToLeg={() => handleSwitchViewMode('leg')}
          onBackToFirst={() => handleSwitchViewMode('first')}
          onPauseMatch={handlePause}
          onSubmitVerdict={handleSubmitThirdVerdict}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          muted={muted}
          sfxVolume={sfxVolume}
          crowdVolume={crowdVolume}
          commentaryEnabled={commentaryEnabled}
          commentaryVolume={commentaryVolume}
          graphicsQuality={graphicsQuality}
          cameraPerspective={hudInfo.cameraPerspective}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onChangeCameraPerspective={handleChangeCameraPerspective}
          onResume={handleResume}
          onResetPosition={handleResetCamera}
          onResetScore={handleResetScore}
          onToggleMute={handleToggleMute}
          onChangeSfxVolume={handleChangeSfxVolume}
          onChangeCrowdVolume={handleChangeCrowdVolume}
          onToggleCommentary={handleToggleCommentary}
          onChangeCommentaryVolume={handleChangeCommentaryVolume}
          onExitToTitle={handleExitToTitle}
        />
      )}

      <LandscapePrompt />
    </main>
  );
}
