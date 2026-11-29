import { MatchRosterState } from './matchData';

export type GamePhase = 'title' | 'setup' | 'toss' | 'tournament' | 'playing' | 'paused';

export type GameMode = 'quick' | 'tournament' | 'practice';

export type MatchOvers = 2 | 5 | 10 | 20 | 50;

export type StadiumId = 'dhaka' | 'sylhet' | 'chattogram' | 'bogura';

export type PitchCondition = 'flat' | 'green' | 'dry' | 'dusty';

export type WeatherCondition = 'clear' | 'overcast' | 'humid' | 'breezy';

export type TimeOfDay = 'day' | 'twilight' | 'night';

export type UmpireCameraPerspective = 'fpp' | 'tpp';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type BowlingType = 'fast' | 'medium' | 'off_spin' | 'leg_spin';

export type DeliveryVariation =
  | 'fast'
  | 'swing'
  | 'spin'
  | 'yorker'
  | 'bouncer'
  | 'slower';

export const DELIVERY_VARIATION_LABELS: Record<DeliveryVariation, string> = {
  fast: 'Fast Seam',
  swing: 'Swing',
  spin: 'Spin',
  yorker: 'Yorker',
  bouncer: 'Bouncer',
  slower: 'Slower Ball',
};

export type ShotType =
  | 'defensive'
  | 'straight_drive'
  | 'cover_drive'
  | 'pull'
  | 'cut'
  | 'lofted_drive'
  | 'sweep';

export type DeliveryPhase =
  | 'idle'
  | 'bowling'
  | 'batting'
  | 'ball_in_play'
  | 'fielding'
  | 'running'
  | 'run_out_check'
  | 'delivery_complete';

export type UmpireViewMode = 'first' | 'leg' | 'third';

export type ThirdUmpireCamAngle =
  | 'front_on'
  | 'side_on'
  | 'behind_stumps'
  | 'square_leg'
  | 'top_down'
  | 'boundary_catch'
  | 'giant_screen'
  | 'leg_umpire'
  | 'gallery'
  | 'commentary_box';

export type ThirdUmpirePanel =
  | 'view'
  | 'ultra_edge'
  | 'ball_tracking'
  | 'hot_spot';

export type ThirdUmpireVerdict = 'OUT' | 'NOT_OUT' | 'STANDS' | 'FOUR' | 'SIX';

export type UmpireDecision =
  | 'OUT'
  | 'NOT_OUT'
  | 'FOUR'
  | 'SIX'
  | 'WIDE'
  | 'NO_BALL'
  | 'DEAD_BALL'
  | 'BYE'
  | 'LEG_BYE'
  | 'PENALTY'
  | 'RETIRED_OUT'
  | 'SHORT_RUN';

export type AppealType =
  | 'NONE'
  | 'LBW'
  | 'CAUGHT_BEHIND'
  | 'CAUGHT'
  | 'STUMPING'
  | 'BOWLED'
  | 'RUN_OUT'
  | 'HIT_WICKET'
  | 'BOUNDARY'
  | 'SHORT_RUN'
  | 'GENERAL';

export type LegUmpireSignalType =
  | 'NONE'
  | 'SHORT_RUN'
  | 'TV_REVIEW'
  | 'BOUNDARY_FOUR'
  | 'BOUNDARY_SIX'
  | 'OUT_SIGNAL'
  | 'SAFE_SIGNAL';

export interface LegUmpireObservation {
  signal: LegUmpireSignalType;
  headline: string;
  detail: string;
  recommendsThirdUmpire: boolean;
  incidentKind: 'NONE' | 'RUN_OUT' | 'STUMPING' | 'CATCH' | 'BOUNDARY' | 'SHORT_RUN';
}

export interface BowlingSpec {
  id: BowlingType;
  label: string;
  shortLabel: string;
  minKmh: number;
  maxKmh: number;
  defaultKmh: number;
}

export const BOWLING_SPECS: Record<BowlingType, BowlingSpec> = {
  fast: {
    id: 'fast',
    label: 'Fast',
    shortLabel: 'Fast',
    minKmh: 128,
    maxKmh: 155,
    defaultKmh: 142,
  },
  medium: {
    id: 'medium',
    label: 'Swing / Med',
    shortLabel: 'Swing',
    minKmh: 112,
    maxKmh: 136,
    defaultKmh: 126,
  },
  off_spin: {
    id: 'off_spin',
    label: 'Off Spin',
    shortLabel: 'Off Spin',
    minKmh: 76,
    maxKmh: 94,
    defaultKmh: 84,
  },
  leg_spin: {
    id: 'leg_spin',
    label: 'Leg Spin',
    shortLabel: 'Leg Spin',
    minKmh: 74,
    maxKmh: 92,
    defaultKmh: 82,
  },
};

export interface DecisionOption {
  id: UmpireDecision;
  label: string;
  runs: number;
  isWicket: boolean;
  countsAsBall: boolean;
  isExtra: boolean;
}

export const DECISION_OPTIONS: DecisionOption[] = [
  { id: 'OUT', label: 'OUT', runs: 0, isWicket: true, countsAsBall: true, isExtra: false },
  { id: 'NOT_OUT', label: 'NOT OUT', runs: 0, isWicket: false, countsAsBall: true, isExtra: false },
  { id: 'FOUR', label: 'FOUR', runs: 4, isWicket: false, countsAsBall: true, isExtra: false },
  { id: 'SIX', label: 'SIX', runs: 6, isWicket: false, countsAsBall: true, isExtra: false },
  { id: 'WIDE', label: 'WIDE', runs: 1, isWicket: false, countsAsBall: false, isExtra: true },
  { id: 'NO_BALL', label: 'NO BALL', runs: 1, isWicket: false, countsAsBall: false, isExtra: true },
  { id: 'LEG_BYE', label: 'LEG BYE', runs: 1, isWicket: false, countsAsBall: true, isExtra: true },
  { id: 'BYE', label: 'BYE', runs: 1, isWicket: false, countsAsBall: true, isExtra: true },
];

export const ALL_DECISION_SPECS: DecisionOption[] = [
  ...DECISION_OPTIONS,
  { id: 'PENALTY', label: 'PENALTY +5', runs: 5, isWicket: false, countsAsBall: false, isExtra: true },
  { id: 'DEAD_BALL', label: 'DEAD BALL', runs: 0, isWicket: false, countsAsBall: false, isExtra: false },
  { id: 'SHORT_RUN', label: 'SHORT RUN', runs: 0, isWicket: false, countsAsBall: true, isExtra: false },
  { id: 'RETIRED_OUT', label: 'RET OUT', runs: 0, isWicket: true, countsAsBall: false, isExtra: false },
];

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
}

export interface PartnershipStats {
  runs: number;
  balls: number;
}

export interface FirstInningsSummary {
  teamId: string;
  teamName: string;
  shortName: string;
  runs: number;
  wickets: number;
  balls: number;
  extras: number;
  topBatterText: string;
  topBowlerText: string;
}

export interface MatchScore {
  innings: 1 | 2;
  runs: number;
  wickets: number;
  balls: number;
  extras: number;
  extrasBreakdown: ExtrasBreakdown;
  partnership: PartnershipStats;
  targetRuns: number | null;
  firstInnings: FirstInningsSummary | null;
  totalOvers: number;
  currentOverLog: string[];
  reviewsRemaining: {
    batting: number;
    bowling: number;
  };
}

export interface JoystickVector {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (backward) to +1 (forward)
}

export interface ReplayEventMarker {
  frame: number;
  type: 'bounce' | 'bat' | 'glove' | 'pad' | 'stump' | 'keeper' | 'catch' | 'stumping' | 'boundary' | 'short_run';
}

export interface TrackPoint2D {
  x: number;
  y: number;
  z: number;
}

export interface ThirdUmpireReviewState {
  camAngle: ThirdUmpireCamAngle;
  activePanel: ThirdUmpirePanel;
  paused: boolean;
  speed: number;
  currentFrame: number;
  totalFrames: number;
  ballTrackFrame: number;
  ballTrackTotalFrames: number;
  ballTrackBounceFrame: number;
  ballTrackImpactFrame: number;
  ballTrackWicketFrame: number;
  ultraEdge: boolean;
  ultraEdgeLeftZoom: number;
  ultraEdgeRightZoom: number;
  hotSpot: boolean;
  hotSpotZoom: number;
  ballTracking: boolean;
  ballTrackZoom: number;
  softSignal: 'OUT' | 'NOT_OUT';
  markers: ReplayEventMarker[];
}

export interface ReviewTelemetrySummary {
  bouncedOnPitch: boolean;
  pitchX: number;
  pitchZ: number;
  pitchingLabel: string;
  pitchingStatus: 'inline' | 'outside_off' | 'outside_leg' | 'full_toss';
  impactLabel: string;
  impactStatus: 'inline' | 'outside_off' | 'outside_leg' | 'none';
  padImpactX: number;
  padImpactY: number;
  wicketsLabel: string;
  wicketsStatus: 'hitting' | 'missing' | 'umpires_call' | 'none';
  projectedStumpX: number;
  projectedStumpY: number;
  recordedTrackPoints: TrackPoint2D[];
  projectedTrackPoints: TrackPoint2D[];
  hitBat: boolean;
  hitGlove: boolean;
  batEdgedBehind: boolean;
  edgeSide: 'none' | 'inside' | 'outside';
  batBeforePad: boolean;
  hitPad: boolean;
  hitStump: boolean;
  hitWicket: boolean;
  caughtByKeeper: boolean;
  keeperCleanCatch: boolean;
  keeperDroppedCatch: boolean;
  keeperMissedCatch: boolean;
  caughtInField: boolean;
  stumpedByKeeper: boolean;
  runOutAttempted: boolean;
  batsmanOutOfCrease: boolean;
  creaseMarginMeters: number;
  catchHeightMeters: number;
  bouncedBeforeCatch: boolean;
  boundaryCrossed: boolean;
  boundaryBouncedBeforeRope: boolean;
  boundaryHeightAtRope: number;
  shortRunDetected: boolean;
  shortRunCount: number;
  shortRunEnd: 'north' | 'south' | null;
}

export interface MatchConfig {
  mode: GameMode;
  overs: MatchOvers;
  homeTeamId: string;
  awayTeamId: string;
  battingFirstTeamId: string;
  stadiumId: StadiumId;
  pitchCondition: PitchCondition;
  weatherCondition: WeatherCondition;
  timeOfDay: TimeOfDay;
  cameraPerspective: UmpireCameraPerspective;
}

export interface TournamentFixture {
  id: string;
  round: 'semi' | 'final';
  label: string;
  teamAId: string;
  teamBId: string;
  stadiumId: StadiumId;
  winnerId: string | null;
  summary: string;
}

export interface TournamentState {
  userTeamId: string;
  overs: MatchOvers;
  stage: 'semi' | 'final' | 'champion' | 'eliminated';
  fixtures: TournamentFixture[];
  activeFixtureId: string;
}

export type CoinSide = 'HEADS' | 'TAILS';
export type TossStage = 'call' | 'flipping' | 'verdict' | 'choice';

export interface TossHudState {
  stage: TossStage;
  callerTeamId: string;
  flipperTeamId: string;
  call: CoinSide;
  result: CoinSide;
  winnerTeamId: string;
  captainChoice: 'bat' | 'bowl';
}

export type PowerplayStageId = 'P1' | 'P2' | 'P3' | 'MIDDLE' | 'DEATH' | 'PRACTICE';

export interface PowerplayPhaseInfo {
  stageId: PowerplayStageId;
  shortLabel: string;
  label: string;
  isPowerplay: boolean;
  currentOver: number;
  startOver: number;
  endOver: number;
  maxOutsideCircle: number;
  minInsideCircle: number;
  outsideCircleCount: number;
}

export interface RadarDot {
  x: number;
  z: number;
}

export interface FieldRadarState {
  fielders: RadarDot[];
  keeper: RadarDot;
  bowler: RadarDot;
  striker: RadarDot;
  nonStriker: RadarDot;
  ball: RadarDot & { active: boolean };
  circleNormX: number;
  circleNormZ: number;
  northStumpNormZ: number;
  southStumpNormZ: number;
}

export interface UmpireHudInfo {
  viewMode: UmpireViewMode;
  cameraPerspective: UmpireCameraPerspective;
  liveCameraPreset: ThirdUmpireCamAngle | null;
  matchConfig: MatchConfig;
  deliveryPhase: DeliveryPhase;
  zoneLabel: string;
  zoomPercent: number;
  distanceToCrease: number;
  lastSpeedKmh: number;
  lastDeliveryVariation: DeliveryVariation;
  lastOutcome: string;
  lastShotType: ShotType | null;
  matchSpeed: number;
  isBowling: boolean;
  hasReplay: boolean;
  isReplaying: boolean;
  slowMotion: boolean;
  isRunning: boolean;
  liveRunsThisBall: number;
  activeAppeal: AppealType;
  appealMessage: string;
  canAppeal: boolean;
  decisionPending: boolean;
  suggestedDecision: UmpireDecision | null;
  suggestedHint: string;
  activeDecisionBanner: string | null;
  activeDecisionDetail: string | null;
  legObservation: LegUmpireObservation;
  reviewTitle: string;
  drsChallengeActive: boolean;
  inningsBreak: boolean;
  matchConcluded: boolean;
  autoNextBallActive: boolean;
  toss: TossHudState;
  score: MatchScore;
  roster: MatchRosterState;
  powerplay: PowerplayPhaseInfo;
  radar: FieldRadarState;
  thirdUmpire: ThirdUmpireReviewState;
  reviewSummary: ReviewTelemetrySummary;
}
