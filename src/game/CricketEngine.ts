import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { stadiumAudio } from './audio';
import { CommentaryContext, englishCommentary } from './commentary';
import {
  CharacterBuildContext,
  CharacterParts,
  createCricketer,
  createUmpire,
  updateCricketerKit,
} from './models/characters';
import { buildCricketStadium, StadiumBuildResult, WicketHandles } from './models/stadium';
import {
  BallPhysics,
  ColliderSegments,
  DeliveryTelemetry,
  PhysicsEventType,
} from './physics/BallPhysics';
import {
  createContactShadowTexture,
  createCricketBallTexture,
  createTossCoinTextures,
  GiantScreenMode,
  GiantScreenRenderState,
} from './textures';
import {
  DEFAULT_MATCH_CONFIG,
  MatchRosterState,
  NORTH_STUMP_Z,
  SOUTH_STUMP_Z,
  THIRTY_YARD_RADIUS_M,
  buildFirstInningsSummary,
  computeDynamicFieldPlacements,
  computePowerplayPhase,
  createInitialRoster,
  createInitialScore,
  createRosterFromConfig,
  createScoreFromConfig,
  createSecondInningsRoster,
  createSecondInningsScore,
  formatCurrentRunRate,
  formatOvers,
  getPitchById,
  getStadiumById,
  getTeamById,
  getWeatherById,
  isInsideThirtyYardCircle,
} from './matchData';
import {
  applyBatsmanPose,
  BatsmanShotPlan,
  calibrateShotPlanToRig,
  computeSwingingBatsmanPose,
  planBatsmanShot,
  predictBallAtBatter,
} from './batting/BattingSystem';
import {
  ALL_DECISION_SPECS,
  AppealType,
  BOWLING_SPECS,
  BowlingType,
  CoinSide,
  DeliveryPhase,
  DeliveryVariation,
  FieldRadarState,
  GamePhase,
  GraphicsQuality,
  JoystickVector,
  LegUmpireObservation,
  LegUmpireSignalType,
  MatchConfig,
  MatchScore,
  PowerplayPhaseInfo,
  ReplayEventMarker,
  ReviewTelemetrySummary,
  ShotType,
  ThirdUmpireCamAngle,
  ThirdUmpirePanel,
  ThirdUmpireVerdict,
  TossStage,
  TrackPoint2D,
  UmpireCameraPerspective,
  UmpireDecision,
  UmpireHudInfo,
  UmpireViewMode,
} from './types';

// Pre-allocated scratch vectors/matrices for zero-GC 60fps loop
const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camDesiredTarget = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _ballWorldPos = new THREE.Vector3();
const _throwOrigin = new THREE.Vector3();
const _catchPos = new THREE.Vector3();
const _spinAxis = new THREE.Vector3();
const _spinQuat = new THREE.Quaternion();
const _normalMat = new THREE.Matrix3();
const _invMat = new THREE.Matrix4();
const _tmpVec = new THREE.Vector3();
const _ueSavedPos = new THREE.Vector3();
const _ueSavedQuat = new THREE.Quaternion();

const _colliders: ColliderSegments = {
  batStart: new THREE.Vector3(),
  batEnd: new THREE.Vector3(),
  batFaceNormal: new THREE.Vector3(0, 0, 1),
  batSwinging: false,
  batDisabled: false,
  shotType: 'straight_drive',
  shotPower: 0.7,
  shotOffsetAngle: 0,
  leftGlovePos: new THREE.Vector3(),
  rightGlovePos: new THREE.Vector3(),
  leftPadStart: new THREE.Vector3(),
  leftPadEnd: new THREE.Vector3(),
  rightPadStart: new THREE.Vector3(),
  rightPadEnd: new THREE.Vector3(),
  keeperPos: new THREE.Vector3(0, 0.72, -12.75),
  keeperLeftHandPos: new THREE.Vector3(-0.16, 0.85, -12.45),
  keeperRightHandPos: new THREE.Vector3(0.16, 0.85, -12.45),
  nonStrikerPos: new THREE.Vector3(0.85, 0, 8.84),
  bowlerPos: new THREE.Vector3(-0.34, 0, 21.5),
  batsmanInNorthCrease: true,
  batsmanInSouthCrease: true,
  batsmanCreaseMarginNorth: 0,
  batsmanCreaseMarginSouth: 0,
};

interface FielderActor {
  rig: CharacterParts;
  homeX: number;
  homeZ: number;
  posX: number;
  posZ: number;
  rotY: number;
  phaseOffset: number;
  baseRotY: number;
  state: 'idle' | 'chasing' | 'diving' | 'catching' | 'throwing';
  runCycle: number;
  throwTimer: number;
  diveTimer: number;
  diveDirX: number;
  diveDirZ: number;
  fumbledThisBall: boolean;
}

interface ReplayFrame {
  ballPosX: number;
  ballPosY: number;
  ballPosZ: number;
  ballQuatX: number;
  ballQuatY: number;
  ballQuatZ: number;
  ballQuatW: number;
  bowlerZ: number;
  bowlerRotY: number;
  bowlerBodyY: number;
  bowlerLArmX: number;
  bowlerRArmX: number;
  bowlerLLegX: number;
  bowlerRLegX: number;
  batsmanX: number;
  batsmanZ: number;
  batsmanRotY: number;
  batsmanBodyY: number;
  batsmanTorsoX: number;
  batsmanTorsoY: number;
  batsmanLArmX: number;
  batsmanLArmZ: number;
  batsmanLForeX: number;
  batsmanRArmX: number;
  batsmanRArmZ: number;
  batsmanRForeX: number;
  batsmanLLegX: number;
  batsmanLLegZ: number;
  batsmanRLegX: number;
  batsmanRLegZ: number;
  batsmanRShinX: number;
  batsmanBatRotX: number;
  batsmanBatRotY: number;
  batsmanBatRotZ: number;
  nonStrikerZ: number;
  nonStrikerRotY: number;
  nonStrikerBodyY: number;
  nonStrikerTorsoX: number;
  nonStrikerLegX: number;
  nonStrikerRArmX: number;
  nonStrikerRForeX: number;
  keeperX: number;
  keeperZ: number;
  keeperBodyY: number;
  keeperTorsoX: number;
  keeperTorsoZ: number;
  keeperLArmX: number;
  keeperLArmZ: number;
  keeperRArmX: number;
  keeperRArmZ: number;
  keeperLForeX: number;
  keeperRForeX: number;
  keeperLLegX: number;
  keeperRLegX: number;
  keeperLShinX: number;
  keeperRShinX: number;
  chaserIdx: number;
  chaserX: number;
  chaserZ: number;
  chaserRotY: number;
  chaserBodyY: number;
  chaserTorsoX: number;
  chaserLArmX: number;
  chaserLegX: number;
  chaserLShinX: number;
  chaserRShinX: number;
  chaserArmX: number;
  legUmpireX: number;
  legUmpireZ: number;
  legUmpireRotY: number;
  legUmpireLArmX: number;
  legUmpireLArmZ: number;
  legUmpireRArmX: number;
  legUmpireRArmZ: number;
  legUmpireRForeX: number;
  stumpTiltX0: number;
  stumpTiltX1: number;
  stumpTiltX2: number;
  stumpTiltZ0: number;
  stumpTiltZ1: number;
  stumpTiltZ2: number;
  bail0X: number;
  bail0Y: number;
  bail0Z: number;
  bail0RX: number;
  bail0RY: number;
  bail0RZ: number;
  bail1X: number;
  bail1Y: number;
  bail1Z: number;
  bail1RX: number;
  bail1RY: number;
  bail1RZ: number;
  southStumpTiltX0: number;
  southStumpTiltX1: number;
  southStumpTiltX2: number;
  southStumpTiltZ0: number;
  southStumpTiltZ1: number;
  southStumpTiltZ2: number;
  southBail0X: number;
  southBail0Y: number;
  southBail0Z: number;
  southBail0RX: number;
  southBail0RY: number;
  southBail0RZ: number;
  southBail1X: number;
  southBail1Y: number;
  southBail1Z: number;
  southBail1RX: number;
  southBail1RY: number;
  southBail1RZ: number;
  event: ReplayEventMarker['type'] | 'throw_missed' | null;
}

const MAX_REPLAY_FRAMES = 360;

function createEmptyReplayFrame(): ReplayFrame {
  return {
    ballPosX: 0,
    ballPosY: 0,
    ballPosZ: 0,
    ballQuatX: 0,
    ballQuatY: 0,
    ballQuatZ: 0,
    ballQuatW: 1,
    bowlerZ: 21.5,
    bowlerRotY: Math.PI,
    bowlerBodyY: 0,
    bowlerLArmX: 0,
    bowlerRArmX: 0,
    bowlerLLegX: 0,
    bowlerRLegX: 0,
    batsmanX: 0.24,
    batsmanZ: -8.84,
    batsmanRotY: -Math.PI * 0.46,
    batsmanBodyY: -0.06,
    batsmanTorsoX: 0,
    batsmanTorsoY: 0,
    batsmanLArmX: -0.28,
    batsmanLArmZ: 0.24,
    batsmanLForeX: -0.58,
    batsmanRArmX: -0.26,
    batsmanRArmZ: -0.15,
    batsmanRForeX: -0.52,
    batsmanLLegX: -0.18,
    batsmanLLegZ: 0,
    batsmanRLegX: -0.18,
    batsmanRLegZ: 0,
    batsmanRShinX: 0.28,
    batsmanBatRotX: 0,
    batsmanBatRotY: Math.PI * 0.5,
    batsmanBatRotZ: 0,
    nonStrikerZ: 8.84,
    nonStrikerRotY: Math.PI,
    nonStrikerBodyY: 0,
    nonStrikerTorsoX: 0,
    nonStrikerLegX: 0,
    nonStrikerRArmX: -0.32,
    nonStrikerRForeX: -0.65,
    keeperX: 0,
    keeperZ: -12.85,
    keeperBodyY: -0.24,
    keeperTorsoX: 0.42,
    keeperTorsoZ: 0,
    keeperLArmX: -0.6,
    keeperLArmZ: 0,
    keeperRArmX: -0.6,
    keeperRArmZ: 0,
    keeperLForeX: -0.68,
    keeperRForeX: -0.68,
    keeperLLegX: -0.45,
    keeperRLegX: -0.45,
    keeperLShinX: 0.92,
    keeperRShinX: 0.92,
    chaserIdx: -1,
    chaserX: 0,
    chaserZ: 0,
    chaserRotY: 0,
    chaserBodyY: 0,
    chaserTorsoX: 0.12,
    chaserLArmX: -0.22,
    chaserLegX: 0,
    chaserLShinX: 0.08,
    chaserRShinX: 0.08,
    chaserArmX: -0.22,
    legUmpireX: 14.8,
    legUmpireZ: -8.84,
    legUmpireRotY: -Math.PI / 2,
    legUmpireLArmX: 0,
    legUmpireLArmZ: 0,
    legUmpireRArmX: 0,
    legUmpireRArmZ: 0,
    legUmpireRForeX: -0.18,
    stumpTiltX0: 0,
    stumpTiltX1: 0,
    stumpTiltX2: 0,
    stumpTiltZ0: 0,
    stumpTiltZ1: 0,
    stumpTiltZ2: 0,
    bail0X: -0.057,
    bail0Y: 0.718,
    bail0Z: 0,
    bail0RX: 0,
    bail0RY: 0,
    bail0RZ: 0,
    bail1X: 0.057,
    bail1Y: 0.718,
    bail1Z: 0,
    bail1RX: 0,
    bail1RY: 0,
    bail1RZ: 0,
    southStumpTiltX0: 0,
    southStumpTiltX1: 0,
    southStumpTiltX2: 0,
    southStumpTiltZ0: 0,
    southStumpTiltZ1: 0,
    southStumpTiltZ2: 0,
    southBail0X: -0.057,
    southBail0Y: 0.718,
    southBail0Z: 0,
    southBail0RX: 0,
    southBail0RY: 0,
    southBail0RZ: 0,
    southBail1X: 0.057,
    southBail1Y: 0.718,
    southBail1Z: 0,
    southBail1RX: 0,
    southBail1RY: 0,
    southBail1RZ: 0,
    event: null,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSkyDome(): { mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.Material } {
  const geo = new THREE.SphereGeometry(290, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x2262a8) },
      uMidColor: { value: new THREE.Color(0x76b2e3) },
      uHorizonColor: { value: new THREE.Color(0xcce2f2) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.7, 0.45).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
        float sunGlow = pow(max(0.0, dot(dir, uSunDir)), 42.0);
        col += vec3(1.0, 0.94, 0.82) * sunGlow * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, geo, mat };
}

type BowlingState = 'idle' | 'runup' | 'delivery' | 'walkback';

export class CricketEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private graphicsQuality: GraphicsQuality = 'high';

  private phase: GamePhase = 'title';
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private floodlightGlowMats: THREE.MeshBasicMaterial[] = [];
  private updateGiantScreenFn?: (state: GiantScreenRenderState) => void;
  private giantScreenMode: GiantScreenMode = 'live';
  private giantScreenAnimTime = 0;
  private giantScreenHoldTimer = 0;
  private giantScreenRefreshTimer = 0;
  private giantScreenDirty = true;

  private crowdUniforms: { uTime: { value: number } } = { uTime: { value: 0 } };
  private skyMat!: THREE.ShaderMaterial;
  private stadiumHandles!: StadiumBuildResult;
  private northWickets!: WicketHandles;
  private southWickets!: WicketHandles;
  private boundaryRx = 60;
  private boundaryRz = 64;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private bounceLight!: THREE.DirectionalLight;

  // Characters & ball
  private umpire!: CharacterParts;
  private legUmpire!: CharacterParts;
  private batsman!: CharacterParts;
  private nonStriker!: CharacterParts;
  private bowler!: CharacterParts;
  private keeper!: CharacterParts;
  private fielders: FielderActor[] = [];
  private ballMesh!: THREE.Mesh;

  // 3D Pitch Coin Toss ceremony actors & props (autonomous captain-to-captain)
  private homeCaptain!: CharacterParts;
  private awayCaptain!: CharacterParts;
  private tossCoinGroup!: THREE.Group;
  private tossCoinMeshGroup!: THREE.Group;
  private tossCoinShadow!: THREE.Mesh;
  private tossCoinShadowMat!: THREE.MeshBasicMaterial;
  private tossStage: TossStage = 'call';
  private tossCallerTeamId: string = DEFAULT_MATCH_CONFIG.awayTeamId;
  private tossFlipperTeamId: string = DEFAULT_MATCH_CONFIG.homeTeamId;
  private tossCall: CoinSide = 'HEADS';
  private tossResult: CoinSide = 'HEADS';
  private tossWinnerTeamId: string = DEFAULT_MATCH_CONFIG.homeTeamId;
  private tossCaptainChoice: 'bat' | 'bowl' = 'bat';
  private tossTimer = 0;
  private tossLandSoundPlayed = false;
  private tossSpinTotalAngle = 0;
  private tossResultTimer = 0;
  private tossCoinX = -0.46;
  private tossCoinY = 1.24;
  private tossCoinZ = 0.28;

  // Third Umpire 3D Ball Tracking (Hawk-Eye) & Hot Spot visuals
  private ballTrackGroup!: THREE.Group;
  private recordedTrackLine!: THREE.Line;
  private recordedTrackAttr!: THREE.BufferAttribute;
  private projectedTrackLine!: THREE.Line;
  private projectedTrackAttr!: THREE.BufferAttribute;
  private projectedTrackMat!: THREE.LineBasicMaterial;
  private pitchImpactDisc!: THREE.Mesh;
  private pitchImpactMat!: THREE.MeshBasicMaterial;
  private impactPointSphere!: THREE.Mesh;
  private impactPointMat!: THREE.MeshBasicMaterial;
  private stumpImpactSphere!: THREE.Mesh;
  private stumpImpactMat!: THREE.MeshBasicMaterial;
  private stumpZoneBox!: THREE.Mesh;
  private stumpZoneMat!: THREE.MeshBasicMaterial;
  private ballTrackSamples: { x: number; y: number; z: number; phase: 'recorded' | 'projected' }[] = [];
  private ballTrackRecordedEnd = 0;
  private ballTrackCursor = 0;
  private ballTrackBounceSample = -1;
  private ballTrackImpactSample = -1;
  private ballTrackWicketSample = -1;
  private hotSpotGroup!: THREE.Group;
  private hotSpotBatMesh!: THREE.Mesh;
  private hotSpotGloveMesh!: THREE.Mesh;
  private hotSpotPadMesh!: THREE.Mesh;
  private batLocalImpact = new THREE.Vector3();
  private gloveLocalImpact = new THREE.Vector3();
  private padLocalImpact = new THREE.Vector3();
  private gloveImpactIsRight = true;
  private padImpactIsRight = false;

  // Ball physics, bowling & match speed controls
  private ballPhysics = new BallPhysics();
  private deliveryPhase: DeliveryPhase = 'idle';
  private bowlingType: BowlingType = 'fast';
  private deliveryVariationMode: DeliveryVariation = 'fast';
  private bowlingSpeedKmh: number = BOWLING_SPECS.fast.defaultKmh;
  private slowMotion = false;
  private matchSpeed = 1;
  private bowlingState: BowlingState = 'idle';
  private actionTimer = 0;
  private releasedThisBall = false;
  private bowlerStepSign = 1;
  private deliveryIndex = 0;
  private deliveryOverstep = false;
  private deliveryWide = false;
  private deliveryLineVariation = 0;
  private lastOutcome = 'READY';
  private titleAutoBowlTimer = 1.2;

  // AI Batsman, Keeper, Fielder & Running simulation state
  private shotProgress = 0;
  private batsmanSwinging = false;
  private batDisabledForDelivery = false;
  private missedShotTimer = 0;
  private activeShotType: ShotType = 'straight_drive';
  private lastShotType: ShotType | null = null;
  private activeShotPower = 0.7;
  private shotOffsetAngle = 0;
  private shotTriggeredForBall = false;
  private hitWicketTriggeredForBall = false;
  private currentShotPlan: BatsmanShotPlan | null = null;
  private batsmanX = 0.24;
  private batsmanZ = -8.84;
  private nonStrikerZ = 8.84;
  private strikerAtNorth = true;
  private isRunning = false;
  private strikerDiving = false;
  private nonStrikerDiving = false;
  private runTargetTotal = 0;
  private runsCompletedOnBall = 0;
  private runningPhaseCycle = 0;
  private ballCollectedByFielder = false;
  private activeChaserIdx = -1;
  private keeperX = 0;
  private keeperZ = -12.85;
  private keeperStumpingTimer = 0;
  private keeperActionState: 'ready' | 'diving' | 'jumping' | 'catching' | 'dropped' | 'missed' | 'stumping' = 'ready';
  private keeperActionTimer = 0;
  private keeperDiveDir = 0;
  private runOutThrowLaunched = false;
  private deliverySettleTimer = 0;
  private ballReachedKeeperTime = -1;
  private deliveryStrikerIdx = 0;
  private deliveryNonStrikerIdx = 1;
  private strikerTargetEnd: 'north' | 'south' = 'south';
  private nonStrikerTargetEnd: 'north' | 'south' = 'north';
  private strikerRetreating = false;
  private nonStrikerRetreating = false;
  private runOutVictimIdx: number | null = null;
  private predictedInterceptX = 0;
  private predictedInterceptZ = 0;
  private hasPredictedIntercept = false;

  // Scoring, signals, appeals & complete match state
  private umpireSignal: UmpireDecision | null = null;
  private umpireSignalTimer = 0;
  private teamAppealAnimTimer = 0;
  private activeAppeal: AppealType = 'NONE';
  private appealMessage = '';
  private appealTriggeredForBall = false;
  private decisionPending = false;
  private suggestedDecision: UmpireDecision | null = null;
  private suggestedHint = '';
  private decisionScoredForBall = false;
  private autoCreditedBatRuns = 0;
  private ballCountedOnScoreboard = false;
  private penaltyAwardedForBall = false;
  private activeDecisionBanner: string | null = null;
  private activeDecisionDetail: string | null = null;
  private decisionBannerTimer = 0;
  private inningsBreak = false;
  private matchConcluded = false;
  private autoNextBallTimer = -1;
  private insideEdgeCommentaryPlayedForBall = false;
  private score: MatchScore = createInitialScore();
  private roster: MatchRosterState = createInitialRoster();
  private matchConfig: MatchConfig = { ...DEFAULT_MATCH_CONFIG };

  // Sequential Three-Umpire Review Workflow state
  private viewMode: UmpireViewMode = 'first';
  private cameraPerspective: UmpireCameraPerspective = 'tpp';
  private liveCameraPreset: ThirdUmpireCamAngle | null = null;
  private thirdCamAngle: ThirdUmpireCamAngle = 'front_on';
  private activeThirdPanel: ThirdUmpirePanel = 'view';
  private thirdReplayPaused = false;
  private thirdReplaySpeed = 0.25;
  private ultraEdgeEnabled = false;
  private hotSpotEnabled = false;
  private hotSpotZoom = 1;
  private ballTrackingEnabled = false;
  private softSignal: 'OUT' | 'NOT_OUT' = 'NOT_OUT';
  private ultraEdgeLeftZoom = 1;
  private ultraEdgeRightZoom = 1;
  private ballTrackZoom = 1;
  private challengedThisBall = false;
  private drsChallengeActive = false;
  private sixCommentaryPlayedForBall = false;
  private reviewCamYawOffset = 0;
  private reviewCamPitchOffset = 0;
  private reviewCamDistOffset = 0;
  private currentViewYawOffset = 0;
  private currentViewPitchOffset = 0;
  private currentViewDistOffset = 0;

  // Replay ring buffer & synced event frame markers
  private replayFrames: ReplayFrame[] = Array.from(
    { length: MAX_REPLAY_FRAMES },
    createEmptyReplayFrame,
  );
  private replayCount = 0;
  private deliveryStartFrame = 0;
  private replayMarkers: ReplayEventMarker[] = [];
  private recordAccum = 0;
  private pendingReplayEvent: ReplayEventMarker['type'] | 'throw_missed' | null = null;
  private isReplaying = false;
  private replayCursor = 0;
  private lastReplayEventIdx = -1;

  // Umpire movement (stands behind bowler's end stumps by default) & Leg Umpire AI
  private umpirePos = new THREE.Vector3(0, 0, 11.9);
  private umpireHeading = Math.PI;
  private umpireWalkCycle = 0;
  private lastStepSign = 1;
  private umpireTvSignalTimer = 0;
  private legUmpirePos = new THREE.Vector3(14.8, 0, -8.84);
  private legUmpireHeading = -Math.PI / 2;
  private legUmpireWalkCycle = 0;
  private legUmpireSignal: LegUmpireSignalType = 'NONE';
  private legUmpireSignalTimer = 0;
  private legObservation: LegUmpireObservation = {
    signal: 'NONE',
    headline: '',
    detail: '',
    recommendsThirdUmpire: false,
    incidentKind: 'NONE',
  };
  private shortRunDetected = false;
  private shortRunCount = 0;
  private shortRunEnd: 'north' | 'south' | null = null;
  private shortRunMarginMeters = 0;
  private currentTurnShortTarget: 'north' | 'south' | null = null;
  private shortRunReplayMarked = false;
  private joystick: JoystickVector = { x: 0, y: 0 };
  private keys = new Set<string>();

  // Camera
  private camYaw = 0;
  private targetCamYaw = 0;
  private camPitch = 0.28;
  private targetCamPitch = 0.28;
  private camDistance = 4.6;
  private targetCamDistance = 4.6;
  private currentCamTarget = new THREE.Vector3(0, 1.48, 11.9);
  private currentCamPos = new THREE.Vector3(0, 2.8, 16.5);
  private titleOrbitAngle = 0.35;

  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  private onHudUpdate?: (info: UmpireHudInfo) => void;
  private hudThrottleTimer = 0;

  constructor(container: HTMLElement, onHudUpdate?: (info: UmpireHudInfo) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, width < 960 ? 1.5 : 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ac9ea);
    this.scene.fog = new THREE.FogExp2(0xb7d9ee, 0.0022);

    const aspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(aspect), aspect, 0.15, 420);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.setupLighting();
    this.setupWorld();
    this.applyGraphicsQuality();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateCameraImmediate();
    englishCommentary.loadManifest();
    this.tick();
  }

  private getCommentaryContext(dismissalDetail?: string): CommentaryContext {
    const striker = this.roster.batters[this.roster.strikerIdx];
    const bowler = this.roster.bowlers[this.roster.bowlerIdx];
    return {
      strikerName: striker?.name,
      bowlerName: bowler?.name,
      shotType: this.lastShotType ?? this.activeShotType,
      speedKmh: Math.round(this.bowlingSpeedKmh),
      dismissalDetail,
    };
  }

  private computeQualityPixelRatio(width: number): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    switch (this.graphicsQuality) {
      case 'low':
        return 1;
      case 'medium':
        return Math.min(dpr, width < 960 ? 1.2 : 1.35);
      case 'high':
        return Math.min(dpr, width < 960 ? 1.5 : 1.75);
      case 'ultra':
        return Math.min(dpr, 2.25);
    }
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    this.applyGraphicsQuality();
  }

  private disposeComposer(): void {
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }

  private ensureUltraComposer(width: number, height: number): void {
    if (this.isSoftwareGl || this.graphicsQuality !== 'ultra') {
      this.disposeComposer();
      return;
    }
    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.computeQualityPixelRatio(width));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.2,
        0.35,
        0.94,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } else {
      this.composer.setPixelRatio(this.computeQualityPixelRatio(width));
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
    }
  }

  private applyGraphicsQuality(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.computeQualityPixelRatio(width));
    this.renderer.setSize(width, height);

    if (this.isSoftwareGl || !this.sunLight) return;

    const enableShadows = this.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    this.renderer.shadowMap.type =
      this.graphicsQuality === 'high' || this.graphicsQuality === 'ultra'
        ? THREE.PCFSoftShadowMap
        : THREE.PCFShadowMap;

    const targetMapSize =
      this.graphicsQuality === 'ultra'
        ? 2048
        : this.graphicsQuality === 'high'
          ? 1536
          : this.graphicsQuality === 'medium'
            ? 1024
            : 512;

    if (this.sunLight.shadow.mapSize.width !== targetMapSize) {
      this.sunLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.ensureUltraComposer(width, height);
    this.applySceneReviewLighting();
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0xaad7ff, 0x265e2d, 0.96);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d4, 2.45);
    this.sunLight.position.set(34, 48, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 125;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0xd4e9ff, 0.56);
    rim.position.set(-40, 28, -32);
    this.scene.add(rim);

    this.bounceLight = new THREE.DirectionalLight(0x88c088, 0.32);
    this.bounceLight.position.set(0, -18, 12);
    this.scene.add(this.bounceLight);
  }

  private setupWorld(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const sky = createSkyDome();
    this.skyMat = sky.mat as THREE.ShaderMaterial;
    this.geometries.push(sky.geo);
    this.materials.push(sky.mat);
    this.scene.add(sky.mesh);

    const stadium = buildCricketStadium(maxAniso);
    this.stadiumHandles = stadium;
    this.crowdUniforms = stadium.crowdUniforms;
    this.northWickets = stadium.northWickets;
    this.southWickets = stadium.southWickets;
    this.boundaryRx = stadium.boundaryRx;
    this.boundaryRz = stadium.boundaryRz;
    this.ballPhysics.setBoundaryDimensions(this.boundaryRx, this.boundaryRz);
    this.floodlightGlowMats = stadium.floodlightGlowMats;
    this.updateGiantScreenFn = stadium.updateGiantScreen;
    this.geometries.push(...stadium.geometries);
    this.materials.push(...stadium.materials);
    this.textures.push(...stadium.textures);
    this.scene.add(stadium.group);

    const contactTex = createContactShadowTexture();
    this.textures.push(contactTex);
    const charCtx: CharacterBuildContext = {
      contactShadowTexture: contactTex,
      geometries: this.geometries,
      materials: this.materials,
      textures: this.textures,
      maxAnisotropy: maxAniso,
    };

    // Main First Umpire
    this.umpire = createUmpire(charCtx);
    this.umpire.root.position.copy(this.umpirePos);
    this.umpire.root.rotation.y = this.umpireHeading;
    this.scene.add(this.umpire.root);

    // Square-Leg Second Umpire (true leg-side alignment at +X = 14.8m facing popping crease)
    this.legUmpire = createUmpire(charCtx);
    this.legUmpire.root.position.copy(this.legUmpirePos);
    this.legUmpire.root.rotation.y = this.legUmpireHeading;
    this.scene.add(this.legUmpire.root);

    this.setupThirdUmpireOverlays();

    // Striker Batsman
    this.batsman = createCricketer(charCtx, {
      role: 'batsman',
      jerseyColor: 0xf4f5f0,
      accentColor: 0x163860,
      trouserColor: 0xf0f1eb,
      skinColor: 0xc98b63,
      squadNumber: '45',
      facialHair: true,
    });
    this.batsman.root.position.set(0.24, 0.015, this.batsmanZ);
    this.batsman.root.rotation.y = -Math.PI * 0.46;
    this.batsman.headPivot.rotation.y = Math.PI * 0.42;
    this.scene.add(this.batsman.root);

    // Non-Striker Batsman (leg side +X, completely clear of bowler lane)
    this.nonStriker = createCricketer(charCtx, {
      role: 'batsman',
      jerseyColor: 0xf4f5f0,
      accentColor: 0x163860,
      trouserColor: 0xf0f1eb,
      skinColor: 0xb57952,
      squadNumber: '18',
      facialHair: true,
    });
    this.nonStriker.root.position.set(0.85, 0.015, this.nonStrikerZ);
    this.nonStriker.root.rotation.y = Math.PI;
    this.scene.add(this.nonStriker.root);

    // Wicketkeeper
    this.keeper = createCricketer(charCtx, {
      role: 'keeper',
      jerseyColor: 0x163968,
      accentColor: 0xf2b71d,
      trouserColor: 0x112b4f,
      skinColor: 0xb97b56,
      squadNumber: '07',
      facialHair: true,
    });
    this.keeper.root.position.set(0.0, 0.0, -12.85);
    this.keeper.root.rotation.y = 0;
    this.scene.add(this.keeper.root);

    // Bowler (aligned over the wicket at x = -0.34, aiming toward striker at z = -8.84)
    this.bowler = createCricketer(charCtx, {
      role: 'bowler',
      jerseyColor: 0x163968,
      accentColor: 0xf2b71d,
      trouserColor: 0x112b4f,
      skinColor: 0x9b6444,
      squadNumber: '93',
      facialHair: true,
    });
    this.bowler.root.position.set(-0.34, 0.015, 21.5);
    this.bowler.root.rotation.y = Math.PI - 0.032;
    this.scene.add(this.bowler.root);

    // Realistic Cricket Ball with raised stitched seam normalMap & glossy leather clearcoat
    const ballTex = createCricketBallTexture(maxAniso);
    this.textures.push(ballTex.map, ballTex.roughnessMap, ballTex.normalMap);

    const ballGeo = new THREE.SphereGeometry(this.ballPhysics.radius, 20, 16);
    this.geometries.push(ballGeo);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex.map,
      roughnessMap: ballTex.roughnessMap,
      normalMap: ballTex.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.78,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.24,
    });
    this.materials.push(ballMat);
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;

    const seamGeo = new THREE.TorusGeometry(this.ballPhysics.radius * 1.01, 0.0024, 6, 20);
    seamGeo.rotateX(Math.PI / 2);
    this.geometries.push(seamGeo);
    const seamMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e4,
      roughness: 0.72,
      metalness: 0.0,
    });
    this.materials.push(seamMat);
    const seam = new THREE.Mesh(seamGeo, seamMat);
    this.ballMesh.add(seam);
    this.scene.add(this.ballMesh);

    // 9 Fielders
    const fielderCoords: [number, number][] = [
      [-1.55, -12.3],
      [-15.5, -8.4],
      [-21.5, -0.5],
      [-11.5, 11.2],
      [11.2, 11.6],
      [21.5, -1.2],
      [19.2, -8.8],
      [16.5, -31.0],
      [-18.5, -30.5],
    ];
    const skinTones = [0xc98b63, 0x9d6442, 0xd8a37f, 0x7d4c32, 0xb87a56];
    const squadNums = ['11', '23', '33', '09', '14', '27', '77', '19', '03'];

    fielderCoords.forEach(([fx, fz], idx) => {
      const f = createCricketer(charCtx, {
        role: 'fielder',
        jerseyColor: 0x163968,
        accentColor: 0xf2b71d,
        trouserColor: 0x112b4f,
        skinColor: skinTones[idx % skinTones.length],
        squadNumber: squadNums[idx % squadNums.length],
        facialHair: idx % 2 === 0,
      });
      f.root.position.set(fx, 0, fz);
      const rotY = Math.atan2(0 - fx, -8.84 - fz);
      f.root.rotation.y = rotY;
      this.scene.add(f.root);
      this.fielders.push({
        rig: f,
        homeX: fx,
        homeZ: fz,
        posX: fx,
        posZ: fz,
        rotY,
        phaseOffset: idx * 0.95,
        baseRotY: rotY,
        state: 'idle',
        runCycle: 0,
        throwTimer: 0,
        diveTimer: 0,
        diveDirX: 0,
        diveDirZ: 0,
        fumbledThisBall: false,
      });
    });

    this.refreshFieldPlacements(true);

    // Team Captains for realistic 3D Pitch Coin Toss ceremony (wearing team caps & bare hands)
    this.homeCaptain = createCricketer(charCtx, {
      role: 'fielder',
      jerseyColor: 0x0f56a3,
      accentColor: 0xf97316,
      trouserColor: 0x0b3f7a,
      skinColor: 0xc98b63,
      squadNumber: 'C',
      facialHair: true,
    });
    this.homeCaptain.root.position.set(-0.92, 0.015, 0.18);
    this.homeCaptain.root.rotation.y = Math.PI * 0.42;
    this.homeCaptain.root.visible = false;
    this.scene.add(this.homeCaptain.root);

    this.awayCaptain = createCricketer(charCtx, {
      role: 'fielder',
      jerseyColor: 0x166534,
      accentColor: 0xfacc15,
      trouserColor: 0x14532d,
      skinColor: 0xd8a37f,
      squadNumber: 'C',
      facialHair: false,
    });
    this.awayCaptain.root.position.set(0.92, 0.015, 0.14);
    this.awayCaptain.root.rotation.y = -Math.PI * 0.44;
    this.awayCaptain.root.visible = false;
    this.scene.add(this.awayCaptain.root);

    // Composite 3D Brass/Silver Cricket Toss Coin with embossed HEADS / TAILS faces
    const coinTex = createTossCoinTextures(maxAniso);
    this.textures.push(coinTex.headsMap, coinTex.tailsMap, coinTex.bumpMap);

    this.tossCoinGroup = new THREE.Group();
    this.tossCoinGroup.visible = false;

    this.tossCoinMeshGroup = new THREE.Group();
    const coinRadius = 0.135;
    const coinThickness = 0.022;

    const rimGeo = new THREE.CylinderGeometry(coinRadius, coinRadius, coinThickness, 48, 1, true);
    const bevelGeo = new THREE.TorusGeometry(coinRadius - 0.004, 0.011, 10, 48);
    bevelGeo.rotateX(Math.PI / 2);
    const faceGeo = new THREE.CircleGeometry(coinRadius - 0.003, 48);
    this.geometries.push(rimGeo, bevelGeo, faceGeo);

    const goldRimMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b43a,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
    const headsMat = new THREE.MeshPhysicalMaterial({
      map: coinTex.headsMap,
      bumpMap: coinTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.78,
      roughness: 0.26,
      clearcoat: 0.25,
    });
    const tailsMat = new THREE.MeshPhysicalMaterial({
      map: coinTex.tailsMap,
      bumpMap: coinTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.78,
      roughness: 0.26,
      clearcoat: 0.25,
    });
    this.materials.push(goldRimMat, headsMat, tailsMat);

    const rimMesh = new THREE.Mesh(rimGeo, goldRimMat);
    rimMesh.castShadow = true;
    const bevelMesh = new THREE.Mesh(bevelGeo, goldRimMat);
    bevelMesh.castShadow = true;

    const headsFace = new THREE.Mesh(faceGeo, headsMat);
    headsFace.position.y = coinThickness * 0.5 + 0.0006;
    headsFace.rotation.x = -Math.PI / 2;
    headsFace.castShadow = true;

    const tailsFace = new THREE.Mesh(faceGeo, tailsMat);
    tailsFace.position.y = -(coinThickness * 0.5 + 0.0006);
    tailsFace.rotation.x = Math.PI / 2;
    tailsFace.castShadow = true;

    this.tossCoinMeshGroup.add(rimMesh, bevelMesh, headsFace, tailsFace);
    this.tossCoinGroup.add(this.tossCoinMeshGroup);

    const coinShadowGeo = new THREE.PlaneGeometry(0.36, 0.36);
    coinShadowGeo.rotateX(-Math.PI / 2);
    this.geometries.push(coinShadowGeo);
    this.tossCoinShadowMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.materials.push(this.tossCoinShadowMat);
    this.tossCoinShadow = new THREE.Mesh(coinShadowGeo, this.tossCoinShadowMat);
    this.tossCoinShadow.position.set(0, 0.018, 0);
    this.tossCoinGroup.add(this.tossCoinShadow);

    this.scene.add(this.tossCoinGroup);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;

    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
  }

  private onPointerDown = (e: PointerEvent): void => {
    stadiumAudio.unlock();
    if (this.phase !== 'playing') return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      this.lastPinchDist = this.getPinchDistance();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    const prev = this.activePointers.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 1) {
      if (this.viewMode === 'first' && !this.liveCameraPreset) {
        this.targetCamYaw -= dx * 0.0058;
        if (this.cameraPerspective === 'fpp') {
          this.targetCamPitch = THREE.MathUtils.clamp(
            this.targetCamPitch - dy * 0.0046,
            -0.38,
            0.55,
          );
        } else {
          this.targetCamPitch = THREE.MathUtils.clamp(
            this.targetCamPitch + dy * 0.0046,
            0.06,
            1.08,
          );
        }
      } else {
        this.reviewCamYawOffset = THREE.MathUtils.clamp(
          this.reviewCamYawOffset - dx * 0.0055,
          -1.4,
          1.4,
        );
        this.reviewCamPitchOffset = THREE.MathUtils.clamp(
          this.reviewCamPitchOffset + dy * 0.0042,
          -0.35,
          0.75,
        );
      }
    } else if (this.activePointers.size >= 2) {
      const dist = this.getPinchDistance();
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - dist;
        if (this.viewMode === 'first') {
          this.targetCamDistance = THREE.MathUtils.clamp(
            this.targetCamDistance + delta * 0.022,
            2.4,
            22.0,
          );
        } else {
          this.reviewCamDistOffset = THREE.MathUtils.clamp(
            this.reviewCamDistOffset + delta * 0.02,
            -5.5,
            8.0,
          );
        }
      }
      this.lastPinchDist = dist;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    if (this.viewMode === 'first') {
      this.targetCamDistance = THREE.MathUtils.clamp(
        this.targetCamDistance + e.deltaY * 0.008,
        2.4,
        22.0,
      );
    } else {
      this.reviewCamDistOffset = THREE.MathUtils.clamp(
        this.reviewCamDistOffset + e.deltaY * 0.007,
        -5.5,
        8.0,
      );
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      this.keys.add(e.code);
    } else if (e.code === 'Space' && this.phase === 'playing' && !e.repeat) {
      e.preventDefault();
      this.triggerBowl();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.activePointers.clear();
    this.joystick = { x: 0, y: 0 };
  };

  private computeResponsiveFov(aspect: number): number {
    if (aspect >= 1.9) return 56;
    if (aspect >= 1.25) return 54;
    return 62;
  }

  private onOrientationChange = (): void => {
    this.onResize();
    window.setTimeout(this.onResize, 120);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computeQualityPixelRatio(width));
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(this.computeQualityPixelRatio(width));
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
    }
  };

  // --- Public Controls ---

  public setPhase(nextPhase: GamePhase): void {
    const prevPhase = this.phase;
    this.phase = nextPhase;
    if (nextPhase !== 'playing') {
      this.keys.clear();
      this.activePointers.clear();
      this.joystick = { x: 0, y: 0 };
      if (prevPhase === 'playing') {
        englishCommentary.stopActiveAudio();
      }
    }

    stadiumAudio.setGroundAmbienceActive(nextPhase === 'playing' || nextPhase === 'toss');

    if (nextPhase === 'toss' && prevPhase !== 'toss') {
      this.prepareTossScene();
    } else if (prevPhase === 'toss' && nextPhase !== 'toss') {
      this.exitTossScene();
    }

    const wasInMenu =
      prevPhase === 'title' ||
      prevPhase === 'setup' ||
      prevPhase === 'toss' ||
      prevPhase === 'tournament';
    if (wasInMenu && nextPhase === 'playing') {
      this.resetBowlingToReady();
      this.autoNextBallTimer = 1.05;
    }
    this.pushHudNow();
  }

  private setMatchActorsVisible(visible: boolean): void {
    this.batsman.root.visible = visible;
    this.nonStriker.root.visible = visible;
    this.keeper.root.visible = visible;
    this.bowler.root.visible = visible;
    this.ballMesh.visible = visible;
    this.legUmpire.root.visible = visible;
    for (let i = 0; i < this.fielders.length; i++) {
      this.fielders[i].rig.root.visible = visible;
    }
  }

  private prepareTossScene(): void {
    const homeSpec = getTeamById(this.matchConfig.homeTeamId);
    const awaySpec = getTeamById(this.matchConfig.awayTeamId);

    updateCricketerKit(
      this.homeCaptain,
      homeSpec.jerseyHex,
      homeSpec.accentHex,
      homeSpec.trouserHex,
      homeSpec.helmetHex,
    );
    updateCricketerKit(
      this.awayCaptain,
      awaySpec.jerseyHex,
      awaySpec.accentHex,
      awaySpec.trouserHex,
      awaySpec.helmetHex,
    );

    this.homeCaptain.root.position.set(-0.92, 0.015, 0.18);
    this.homeCaptain.root.rotation.y = Math.PI * 0.42;
    this.awayCaptain.root.position.set(0.92, 0.015, 0.14);
    this.awayCaptain.root.rotation.y = -Math.PI * 0.44;

    // Main Umpire stands politely nearby, observing the two captains conduct the toss
    this.umpirePos.set(0, 0, -1.05);
    this.umpireHeading = 0;
    this.umpire.root.position.copy(this.umpirePos);
    this.umpire.root.rotation.y = this.umpireHeading;
    this.umpire.root.visible = true;

    this.setMatchActorsVisible(false);
    this.homeCaptain.root.visible = true;
    this.awayCaptain.root.visible = true;
    this.tossCoinGroup.visible = true;

    const homeCalls = Math.random() < 0.5;
    this.tossCallerTeamId = homeCalls ? this.matchConfig.homeTeamId : this.matchConfig.awayTeamId;
    this.tossFlipperTeamId = homeCalls ? this.matchConfig.awayTeamId : this.matchConfig.homeTeamId;
    this.tossCall = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
    this.tossResult = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
    const callerWon = this.tossResult === this.tossCall;
    this.tossWinnerTeamId = callerWon ? this.tossCallerTeamId : this.tossFlipperTeamId;

    const seamFriendly =
      this.matchConfig.pitchCondition === 'green' ||
      this.matchConfig.weatherCondition === 'overcast' ||
      this.matchConfig.weatherCondition === 'humid';
    const bowlBias = seamFriendly ? 0.68 : 0.28;
    this.tossCaptainChoice = Math.random() < bowlBias ? 'bowl' : 'bat';
    this.tossSpinTotalAngle = this.tossResult === 'HEADS' ? Math.PI * 14 : Math.PI * 15;

    this.tossStage = 'call';
    this.tossTimer = 0;
    this.tossResultTimer = 0;
    this.tossLandSoundPlayed = false;

    const flipperIsHome = this.tossFlipperTeamId === this.matchConfig.homeTeamId;
    this.tossCoinX = flipperIsHome ? -0.44 : 0.44;
    this.tossCoinY = 1.24;
    this.tossCoinZ = 0.28;
    this.tossCoinMeshGroup.position.set(this.tossCoinX, this.tossCoinY, this.tossCoinZ);
    this.tossCoinMeshGroup.rotation.set(0.32, 0, 0.1);
    this.tossCoinShadow.position.set(this.tossCoinX, 0.018, this.tossCoinZ);

    // Frame captains immediately without panning from distant menu orbit
    this.currentCamTarget.set(0, 1.12, -0.05);
    this.currentCamPos.set(0, 1.76, 3.25);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamTarget);
  }

  private exitTossScene(): void {
    this.homeCaptain.root.visible = false;
    this.awayCaptain.root.visible = false;
    this.tossCoinGroup.visible = false;
    this.setMatchActorsVisible(true);
    this.umpire.headPivot.rotation.x = 0;
    this.umpirePos.set(0, 0, 11.9);
    this.umpireHeading = Math.PI;
    this.umpire.root.position.copy(this.umpirePos);
    this.umpire.root.rotation.y = this.umpireHeading;
  }

  private updateTossScene(dt: number): void {
    const damp = 1 - Math.exp(-10 * dt);
    const breathe = Math.sin(this.elapsed * 2.1) * 0.018;
    const flipperIsHome = this.tossFlipperTeamId === this.matchConfig.homeTeamId;
    const flipperRig = flipperIsHome ? this.homeCaptain : this.awayCaptain;
    const callerRig = flipperIsHome ? this.awayCaptain : this.homeCaptain;
    const coinStartX = flipperIsHome ? -0.44 : 0.44;

    if (this.tossStage === 'call') {
      this.tossTimer += dt;
      // Flipper captain holds gleaming 3D coin poised on thumb; caller gestures while calling Heads/Tails
      flipperRig.torso.rotation.set(breathe, 0, 0);
      flipperRig.headPivot.rotation.set(-0.08, flipperIsHome ? -0.16 : 0.16, 0);
      flipperRig.leftArmPivot.rotation.set(0.06, 0, -0.06);
      flipperRig.leftForearmPivot.rotation.x = -0.35;
      flipperRig.rightArmPivot.rotation.set(-0.56, 0, 0.08);
      flipperRig.rightForearmPivot.rotation.x = -0.82;

      callerRig.torso.rotation.set(-breathe, 0, 0);
      callerRig.headPivot.rotation.set(-0.05, flipperIsHome ? 0.16 : -0.16, 0);
      callerRig.leftArmPivot.rotation.set(0.08, 0, -0.05);
      callerRig.leftForearmPivot.rotation.x = -0.45;
      callerRig.rightArmPivot.rotation.set(-0.42, 0, -0.08);
      callerRig.rightForearmPivot.rotation.x = -0.68;

      this.umpire.headPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.headPivot.rotation.x,
        0.04,
        damp,
      );

      this.tossCoinX = coinStartX;
      this.tossCoinY = 1.24 + breathe * 0.5;
      this.tossCoinZ = 0.28;
      this.tossCoinMeshGroup.position.set(this.tossCoinX, this.tossCoinY, this.tossCoinZ);
      this.tossCoinMeshGroup.rotation.set(0.36, this.elapsed * 0.9, 0.1);

      if (this.tossTimer >= 1.55) {
        this.tossStage = 'flipping';
        this.tossTimer = 0;
        this.tossLandSoundPlayed = false;
        stadiumAudio.playCoinFlip();
        this.pushHudNow();
      }
    } else if (this.tossStage === 'flipping') {
      this.tossTimer += dt;
      const airDuration = 1.55;
      const bounceDuration = 0.42;
      const totalDuration = airDuration + bounceDuration;

      // Flipper flicks right arm upward at launch, then relaxes watching coin
      const flickT = Math.min(1, this.tossTimer / 0.22);
      const returnT = THREE.MathUtils.clamp((this.tossTimer - 0.3) / 0.5, 0, 1);
      const armFlick = Math.sin(flickT * Math.PI * 0.5) * (1 - returnT);
      flipperRig.rightArmPivot.rotation.x = -0.56 - armFlick * 0.65 + returnT * 0.42;
      flipperRig.rightForearmPivot.rotation.x = -0.82 + armFlick * 0.65;
      callerRig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        callerRig.rightArmPivot.rotation.x,
        0.08,
        damp,
      );
      callerRig.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        callerRig.rightForearmPivot.rotation.x,
        -0.4,
        damp,
      );

      if (this.tossTimer < airDuration) {
        const u = THREE.MathUtils.clamp(this.tossTimer / airDuration, 0, 1);
        this.tossCoinX = THREE.MathUtils.lerp(coinStartX, 0.0, u);
        this.tossCoinZ = THREE.MathUtils.lerp(0.28, 0.24, u);
        this.tossCoinY = 1.24 * (1 - u) + 0.028 * u + Math.sin(u * Math.PI) * 2.15;
        const spinX = u * this.tossSpinTotalAngle;
        const wobbleZ = Math.sin(u * Math.PI * 6) * 0.16 * (1 - u);
        this.tossCoinMeshGroup.rotation.set(spinX, 0.15 * (1 - u), wobbleZ);
      } else {
        if (!this.tossLandSoundPlayed) {
          this.tossLandSoundPlayed = true;
          stadiumAudio.playCoinLand();
        }
        const v = THREE.MathUtils.clamp((this.tossTimer - airDuration) / bounceDuration, 0, 1);
        this.tossCoinX = 0.0;
        this.tossCoinZ = 0.24;
        const bounceH =
          v < 0.58
            ? Math.sin((v / 0.58) * Math.PI) * 0.13
            : Math.sin(((v - 0.58) / 0.42) * Math.PI) * 0.04;
        this.tossCoinY = 0.026 + bounceH;
        const settleWobble = Math.sin(v * Math.PI * 4) * 0.22 * (1 - v);
        this.tossCoinMeshGroup.rotation.set(
          this.tossSpinTotalAngle + settleWobble,
          0,
          settleWobble * 0.5,
        );
      }

      this.tossCoinMeshGroup.position.set(this.tossCoinX, this.tossCoinY, this.tossCoinZ);

      // Captains & observing umpire track the coin height
      const lookPitch = THREE.MathUtils.clamp(Math.atan2(this.tossCoinY - 1.62, 1.1), -0.95, 0.72);
      this.homeCaptain.headPivot.rotation.x = THREE.MathUtils.lerp(
        this.homeCaptain.headPivot.rotation.x,
        -lookPitch,
        damp,
      );
      this.awayCaptain.headPivot.rotation.x = THREE.MathUtils.lerp(
        this.awayCaptain.headPivot.rotation.x,
        -lookPitch,
        damp,
      );
      this.umpire.headPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.headPivot.rotation.x,
        -lookPitch,
        damp,
      );

      if (this.tossTimer >= totalDuration) {
        this.tossCoinY = 0.026;
        this.tossCoinMeshGroup.position.set(0.0, 0.026, 0.24);
        this.tossCoinMeshGroup.rotation.set(this.tossSpinTotalAngle, 0, 0);
        this.tossStage = 'verdict';
        this.tossResultTimer = 0;
        stadiumAudio.playDecisionSignal();
        this.pushHudNow();
      }
    } else {
      this.tossResultTimer += dt;
      this.tossCoinMeshGroup.position.set(0.0, 0.026, 0.24);
      this.tossCoinMeshGroup.rotation.set(this.tossSpinTotalAngle, 0, 0);

      if (this.tossStage === 'verdict' && this.tossResultTimer >= 1.75) {
        this.tossStage = 'choice';
        this.pushHudNow();
      }

      const winnerRig =
        this.tossWinnerTeamId === this.matchConfig.homeTeamId
          ? this.homeCaptain
          : this.awayCaptain;
      const loserRig =
        this.tossWinnerTeamId === this.matchConfig.homeTeamId
          ? this.awayCaptain
          : this.homeCaptain;

      winnerRig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        winnerRig.rightArmPivot.rotation.x,
        this.tossStage === 'choice' ? -1.45 : -2.25 + Math.sin(this.elapsed * 4.5) * 0.08,
        damp,
      );
      winnerRig.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        winnerRig.rightForearmPivot.rotation.x,
        -0.45,
        damp,
      );
      winnerRig.headPivot.rotation.x = THREE.MathUtils.lerp(
        winnerRig.headPivot.rotation.x,
        0.16,
        damp,
      );

      loserRig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        loserRig.rightArmPivot.rotation.x,
        -0.12,
        damp,
      );
      loserRig.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        loserRig.rightForearmPivot.rotation.x,
        -0.4,
        damp,
      );
      loserRig.headPivot.rotation.x = THREE.MathUtils.lerp(
        loserRig.headPivot.rotation.x,
        0.48,
        damp,
      );

      this.umpire.headPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.headPivot.rotation.x,
        0.52,
        damp,
      );
    }

    // Grounded contact shadow tracks coin directly underneath on the pitch
    this.tossCoinShadow.position.set(this.tossCoinX, 0.017, this.tossCoinZ);
    const heightScale = 1 + Math.max(0, this.tossCoinY - 0.026) * 0.38;
    this.tossCoinShadow.scale.setScalar(heightScale);
    this.tossCoinShadowMat.opacity = THREE.MathUtils.clamp(
      0.66 - Math.max(0, this.tossCoinY - 0.026) * 0.18,
      0.14,
      0.66,
    );
  }

  public setCameraPerspective(perspective: UmpireCameraPerspective): void {
    this.cameraPerspective = perspective;
    this.matchConfig = { ...this.matchConfig, cameraPerspective: perspective };
    this.liveCameraPreset = null;
    if (this.viewMode !== 'first') {
      this.setUmpireViewMode('first');
    }
    this.targetCamYaw = 0;
    this.targetCamPitch = perspective === 'fpp' ? -0.045 : 0.28;
    this.targetCamDistance = 4.6;
    this.applySceneReviewLighting();
    this.pushHudNow();
  }

  private applyTeamKitsForInnings(innings: 1 | 2): void {
    const firstBatId = this.matchConfig.battingFirstTeamId;
    const firstBowlId =
      firstBatId === this.matchConfig.homeTeamId
        ? this.matchConfig.awayTeamId
        : this.matchConfig.homeTeamId;
    const battingTeamId = innings === 1 ? firstBatId : firstBowlId;
    const bowlingTeamId = innings === 1 ? firstBowlId : firstBatId;

    const battingSpec = getTeamById(battingTeamId);
    const bowlingSpec = getTeamById(bowlingTeamId);

    updateCricketerKit(
      this.batsman,
      battingSpec.jerseyHex,
      battingSpec.accentHex,
      battingSpec.trouserHex,
      battingSpec.helmetHex,
    );
    updateCricketerKit(
      this.nonStriker,
      battingSpec.jerseyHex,
      battingSpec.accentHex,
      battingSpec.trouserHex,
      battingSpec.helmetHex,
    );
    updateCricketerKit(
      this.keeper,
      bowlingSpec.jerseyHex,
      bowlingSpec.accentHex,
      bowlingSpec.trouserHex,
      bowlingSpec.helmetHex,
    );
    updateCricketerKit(
      this.bowler,
      bowlingSpec.jerseyHex,
      bowlingSpec.accentHex,
      bowlingSpec.trouserHex,
      bowlingSpec.helmetHex,
    );
    for (let i = 0; i < this.fielders.length; i++) {
      updateCricketerKit(
        this.fielders[i].rig,
        bowlingSpec.jerseyHex,
        bowlingSpec.accentHex,
        bowlingSpec.trouserHex,
        bowlingSpec.helmetHex,
      );
    }
  }

  public applyMatchConfig(config: MatchConfig): void {
    this.matchConfig = { ...config };
    this.cameraPerspective = config.cameraPerspective;
    this.targetCamYaw = 0;
    this.targetCamPitch = config.cameraPerspective === 'fpp' ? -0.045 : 0.28;
    this.targetCamDistance = 4.6;

    this.ballPhysics.pitchCondition = config.pitchCondition;
    this.ballPhysics.weatherCondition = config.weatherCondition;

    const stadiumSpec = getStadiumById(config.stadiumId);
    const pitchSpec = getPitchById(config.pitchCondition);
    this.boundaryRx = stadiumSpec.boundaryRx;
    this.boundaryRz = stadiumSpec.boundaryRz;
    this.ballPhysics.setBoundaryDimensions(this.boundaryRx, this.boundaryRz);

    if (this.stadiumHandles) {
      this.stadiumHandles.boundaryGroup.scale.set(
        stadiumSpec.boundaryRx / 60,
        1,
        stadiumSpec.boundaryRz / 64,
      );
      this.stadiumHandles.outfieldMat.color.setHex(stadiumSpec.outfieldTint);
      this.stadiumHandles.concreteMat.color.setHex(stadiumSpec.concreteTint);
      this.stadiumHandles.darkSeatBaseMat.color.setHex(stadiumSpec.seatTint);
      this.stadiumHandles.pitchMat.color.setHex(pitchSpec.pitchTint);
    }

    this.resetMatchScore();
    if (this.phase === 'toss') {
      this.prepareTossScene();
    }
  }

  public startSecondInnings(): void {
    if (!this.inningsBreak || !this.score.firstInnings) return;
    this.inningsBreak = false;
    this.matchConcluded = false;
    this.autoNextBallTimer = -1;
    this.deliveryIndex = 0;
    this.replayCount = 0;
    this.replayCursor = 0;
    this.deliveryStartFrame = 0;
    this.replayMarkers = [];
    this.pendingReplayEvent = null;
    this.ballTrackSamples = [];
    this.activeDecisionBanner = null;
    this.activeDecisionDetail = null;
    this.decisionBannerTimer = 0;
    this.umpireSignal = null;
    this.umpireSignalTimer = 0;
    this.teamAppealAnimTimer = 0;

    this.score = createSecondInningsScore(this.matchConfig, this.score.firstInnings);
    this.roster = createSecondInningsRoster(this.matchConfig);

    const openBowler = this.roster.bowlers[0];
    if (openBowler) {
      this.bowlingType = openBowler.bowlingType;
      this.bowlingSpeedKmh = openBowler.defaultKmh;
    }

    this.applyTeamKitsForInnings(2);
    this.refreshFieldPlacements(true);
    this.viewMode = 'first';
    this.liveCameraPreset = null;
    this.applySceneReviewLighting();
    this.resetBowlingToReady();
    this.lastOutcome = '2ND INNINGS';
    this.autoNextBallTimer = 1.25;
    this.giantScreenMode = 'live';
    this.giantScreenHoldTimer = 0;
    this.giantScreenDirty = true;
    englishCommentary.stopActiveAudio();
    this.syncGiantScreen(true);
    this.pushHudNow();
  }

  private checkInningsOrMatchCompletion(): void {
    if (this.matchConfig.mode === 'practice') return;
    if (this.decisionPending || this.isReplaying || this.isRunning) return;

    const allOut = this.score.wickets >= 10;
    const oversDone = this.score.balls >= this.score.totalOvers * 6;
    const chasedTarget =
      this.score.innings === 2 &&
      this.score.targetRuns !== null &&
      this.score.runs >= this.score.targetRuns;

    if (this.score.innings === 1 && (allOut || oversDone)) {
      this.autoNextBallTimer = -1;
      const summary = buildFirstInningsSummary(this.matchConfig, this.score, this.roster);
      this.score = {
        ...this.score,
        firstInnings: summary,
      };
      this.inningsBreak = true;
      this.matchConcluded = false;
      this.lastOutcome = 'INNINGS BREAK';
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    } else if (this.score.innings === 2 && (chasedTarget || allOut || oversDone)) {
      this.autoNextBallTimer = -1;
      this.inningsBreak = false;
      this.matchConcluded = true;
      this.lastOutcome = chasedTarget ? 'TARGET CHASED' : 'MATCH COMPLETE';
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    }
  }

  public setJoystick(vec: JoystickVector): void {
    this.joystick.x = vec.x;
    this.joystick.y = vec.y;
  }

  public adjustZoom(deltaDistance: number): void {
    if (this.viewMode === 'first' && this.liveCameraPreset === null) {
      this.targetCamDistance = THREE.MathUtils.clamp(
        this.targetCamDistance + deltaDistance,
        2.4,
        22.0,
      );
    } else if (this.viewMode === 'third' && this.activeThirdPanel === 'ball_tracking') {
      this.adjustBallTrackZoom(-deltaDistance * 0.08);
    } else {
      this.reviewCamDistOffset = THREE.MathUtils.clamp(
        this.reviewCamDistOffset + deltaDistance,
        -12.0,
        14.0,
      );
    }
  }

  public adjustUltraEdgeZoom(side: 'left' | 'right', delta: number): void {
    if (side === 'left') {
      this.ultraEdgeLeftZoom = THREE.MathUtils.clamp(
        Math.round((this.ultraEdgeLeftZoom + delta) * 100) / 100,
        0.7,
        2.8,
      );
    } else {
      this.ultraEdgeRightZoom = THREE.MathUtils.clamp(
        Math.round((this.ultraEdgeRightZoom + delta) * 100) / 100,
        0.7,
        3.0,
      );
    }
    this.pushHudNow();
  }

  public adjustBallTrackZoom(delta: number): void {
    this.ballTrackZoom = THREE.MathUtils.clamp(
      Math.round((this.ballTrackZoom + delta) * 100) / 100,
      0.7,
      2.8,
    );
    this.pushHudNow();
  }

  public setBowlingType(type: BowlingType): void {
    this.bowlingType = type;
    const spec = BOWLING_SPECS[type];
    this.bowlingSpeedKmh = THREE.MathUtils.clamp(
      this.bowlingSpeedKmh,
      spec.minKmh,
      spec.maxKmh,
    );
  }

  public setBowlingSpeed(speedKmh: number): void {
    const spec = BOWLING_SPECS[this.bowlingType];
    this.bowlingSpeedKmh = THREE.MathUtils.clamp(speedKmh, spec.minKmh, spec.maxKmh);
  }

  public setSlowMotion(enabled: boolean): void {
    this.slowMotion = enabled;
    this.pushHudNow();
  }

  public setMatchSpeed(speed: number): void {
    this.matchSpeed = THREE.MathUtils.clamp(speed, 0.5, 2.0);
    this.pushHudNow();
  }

  public triggerBowl(): void {
    if (this.bowlingState === 'runup' || this.bowlingState === 'delivery') {
      return;
    }
    if (this.isReplaying || this.viewMode === 'third') {
      return;
    }
    if (this.phase === 'playing' && (this.decisionPending || this.inningsBreak)) {
      return;
    }
    if (this.matchConcluded) {
      return;
    }
    if (this.phase === 'playing' && englishCommentary.isImportantCommentaryBlocking()) {
      if (this.autoNextBallTimer <= 0) {
        this.autoNextBallTimer = 0.25;
      }
      this.pushHudNow();
      return;
    }
    this.autoNextBallTimer = -1;
    if (this.phase === 'playing' && englishCommentary.isPlaying()) {
      englishCommentary.stopActiveAudio();
    }
    if (
      this.matchConfig.mode === 'practice' &&
      (this.score.wickets >= 10 || this.score.balls >= this.score.totalOvers * 6)
    ) {
      this.resetMatchScore();
    }
    this.viewMode = 'first';
    this.applySceneReviewLighting();
    this.startNewDelivery();
    this.pushHudNow();
  }

  public selectBowler(bowlerIdx: number): void {
    if (bowlerIdx < 0 || bowlerIdx >= this.roster.bowlers.length) return;
    const b = this.roster.bowlers[bowlerIdx];
    this.roster = { ...this.roster, bowlerIdx };
    this.bowlingType = b.bowlingType;
    this.bowlingSpeedKmh = b.defaultKmh;
    this.refreshFieldPlacements(this.deliveryPhase === 'idle');
    this.pushHudNow();
  }

  private applyAutomaticBatRun(): void {
    const batters = this.roster.batters.map((b) => ({ ...b }));
    const bowlers = this.roster.bowlers.map((w) => ({ ...w }));
    const curStriker = batters[this.deliveryStrikerIdx];
    const curBowler = bowlers[this.roster.bowlerIdx];

    if (curStriker) curStriker.runs += 1;
    if (curBowler) curBowler.runs += 1;

    this.score = {
      ...this.score,
      runs: this.score.runs + 1,
      partnership: {
        runs: this.score.partnership.runs + 1,
        balls: this.score.partnership.balls,
      },
    };

    this.roster = {
      ...this.roster,
      batters,
      bowlers,
    };
    this.autoCreditedBatRuns += 1;
    if (
      this.score.innings === 2 &&
      this.score.targetRuns !== null &&
      this.score.runs >= this.score.targetRuns
    ) {
      this.runTargetTotal = this.runsCompletedOnBall;
    }
    this.giantScreenDirty = true;
  }

  private finalizeAutoBallCount(overChip: string, completedRunsForParity = 0): void {
    if (this.ballCountedOnScoreboard) return;
    this.ballCountedOnScoreboard = true;

    const nextBalls = this.score.balls + 1;
    const nextOverLog =
      this.score.balls > 0 && this.score.balls % 6 === 0 && this.score.currentOverLog.length >= 6
        ? [overChip]
        : [...this.score.currentOverLog, overChip];

    this.score = {
      ...this.score,
      balls: nextBalls,
      partnership: {
        runs: this.score.partnership.runs,
        balls: this.score.partnership.balls + 1,
      },
      currentOverLog: nextOverLog.slice(-10),
    };

    const batters = this.roster.batters.map((b) => ({ ...b }));
    const bowlers = this.roster.bowlers.map((w) => ({ ...w }));
    const curStriker = batters[this.deliveryStrikerIdx];
    const curBowler = bowlers[this.roster.bowlerIdx];
    if (curStriker) curStriker.balls += 1;
    if (curBowler) curBowler.balls += 1;

    let nextStrikerIdx = this.roster.strikerIdx;
    let nextNonStrikerIdx = this.roster.nonStrikerIdx;
    let nextBowlerIdx = this.roster.bowlerIdx;

    if (completedRunsForParity % 2 === 1) {
      const tmp = nextStrikerIdx;
      nextStrikerIdx = nextNonStrikerIdx;
      nextNonStrikerIdx = tmp;
    }

    if (nextBalls > 0 && nextBalls % 6 === 0) {
      const tmp = nextStrikerIdx;
      nextStrikerIdx = nextNonStrikerIdx;
      nextNonStrikerIdx = tmp;
      nextBowlerIdx = this.selectNextOverBowler(bowlers, nextBowlerIdx, nextBalls);
      const nextBowler = bowlers[nextBowlerIdx];
      this.bowlingType = nextBowler.bowlingType;
      this.bowlingSpeedKmh = nextBowler.defaultKmh;
    }

    this.roster = {
      ...this.roster,
      batters,
      bowlers,
      strikerIdx: nextStrikerIdx,
      nonStrikerIdx: nextNonStrikerIdx,
      bowlerIdx: nextBowlerIdx,
    };
    if (nextBalls > 0 && nextBalls % 6 === 0) {
      this.refreshFieldPlacements(this.deliveryPhase === 'idle' || this.deliveryPhase === 'delivery_complete');
      if (this.phase === 'playing' && nextBalls < this.score.totalOvers * 6) {
        englishCommentary.trigger('over_complete', this.getCommentaryContext(), {
          queueAfterImportant: true,
        });
      }
    }
    this.giantScreenDirty = true;
  }

  private selectNextOverBowler(
    bowlers: MatchRosterState['bowlers'],
    currentIdx: number,
    ballsBowled: number,
  ): number {
    if (bowlers.length <= 1) return currentIdx;
    const totalOvers = Math.max(1, this.score.totalOvers);
    const maxBallsPerBowler = Math.max(6, Math.ceil(totalOvers / 5) * 6);
    const pp = computePowerplayPhase(
      totalOvers,
      ballsBowled,
      this.matchConfig.mode === 'practice',
    );
    const isDeathOver = pp.stageId === 'DEATH' || pp.stageId === 'P3';
    const isOpeningPowerplay = pp.stageId === 'P1';
    const isSpinFriendly =
      this.matchConfig.pitchCondition === 'dry' || this.matchConfig.pitchCondition === 'dusty';
    const isSeamFriendly =
      this.matchConfig.pitchCondition === 'green' ||
      this.matchConfig.weatherCondition === 'overcast';

    let bestIdx = (currentIdx + 1) % bowlers.length;
    let bestScore = -Infinity;

    for (let i = 0; i < bowlers.length; i++) {
      if (i === currentIdx) continue;
      const bw = bowlers[i];
      const underQuota = bw.balls < maxBallsPerBowler ? 20 : -30;
      const isPace = bw.bowlingType === 'fast' || bw.bowlingType === 'medium';
      const isSpin = !isPace;
      let tactical = 0;
      if (isDeathOver && isPace) tactical += 12;
      if (isOpeningPowerplay && isPace) tactical += 8;
      if (!isDeathOver && !isOpeningPowerplay && isSpin && isSpinFriendly) tactical += 14;
      if (isSeamFriendly && isPace) tactical += 10;
      const formBonus = bw.wickets * 4 - (bw.runs / Math.max(6, bw.balls)) * 1.2;
      const freshness = -bw.balls * 0.45;
      const score = underQuota + tactical + formBonus + freshness + Math.random() * 4;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /**
   * Applies scoring atomically & prevents duplicate scoring for the same delivery.
   */
  private applyScoringEvent(params: {
    runs: number;
    isWicket: boolean;
    countsAsBall: boolean;
    extraType: 'none' | 'wide' | 'noball' | 'bye' | 'legbye' | 'penalty';
    extraRuns: number;
    isFour?: boolean;
    isSix?: boolean;
    overChip: string;
    dismissalText?: string;
    creditBowlerWicket?: boolean;
    battingRunsOverride?: number;
    totalCompletedRunsForParity?: number;
    targetBatterIdx?: number;
    dismissedBatterIdx?: number;
    runOutEnd?: 'north' | 'south';
  }): void {
    const {
      runs,
      isWicket,
      countsAsBall,
      extraType,
      extraRuns,
      isFour = false,
      isSix = false,
      overChip,
      dismissalText = 'out',
      creditBowlerWicket = true,
      battingRunsOverride,
      totalCompletedRunsForParity,
      targetBatterIdx,
      dismissedBatterIdx,
      runOutEnd,
    } = params;

    const nextBalls = this.score.balls + (countsAsBall ? 1 : 0);
    const nextWickets = Math.min(10, this.score.wickets + (isWicket ? 1 : 0));

    const prevBr = this.score.extrasBreakdown;
    const extrasBreakdown = {
      wides: prevBr.wides + (extraType === 'wide' ? extraRuns : 0),
      noBalls: prevBr.noBalls + (extraType === 'noball' ? extraRuns : 0),
      byes: prevBr.byes + (extraType === 'bye' ? extraRuns : 0),
      legByes: prevBr.legByes + (extraType === 'legbye' ? extraRuns : 0),
      penalties: prevBr.penalties + (extraType === 'penalty' ? extraRuns : 0),
    };

    const nextOverLog =
      this.score.balls > 0 && this.score.balls % 6 === 0 && this.score.currentOverLog.length >= 6
        ? [overChip]
        : [...this.score.currentOverLog, overChip];

    const battingRuns =
      battingRunsOverride !== undefined
        ? battingRunsOverride
        : extraType === 'none' || extraType === 'noball'
          ? Math.max(0, runs - (extraType === 'noball' ? 1 : 0))
          : 0;
    const partnershipRuns =
      extraType === 'penalty' ? this.score.partnership.runs : this.score.partnership.runs + runs;
    const partnershipBalls = this.score.partnership.balls + (countsAsBall ? 1 : 0);

    this.score = {
      ...this.score,
      runs: this.score.runs + runs,
      wickets: nextWickets,
      balls: nextBalls,
      extras: this.score.extras + extraRuns,
      extrasBreakdown,
      partnership: isWicket
        ? { runs: 0, balls: 0 }
        : { runs: partnershipRuns, balls: partnershipBalls },
      currentOverLog: nextOverLog.slice(-10),
    };

    const batters = this.roster.batters.map((b) => ({ ...b }));
    const bowlers = this.roster.bowlers.map((w) => ({ ...w }));
    const curBowler = bowlers[this.roster.bowlerIdx];
    const strikeIdx = targetBatterIdx ?? this.deliveryStrikerIdx ?? this.roster.strikerIdx;
    const curStriker = batters[strikeIdx];

    if (curStriker) {
      if (countsAsBall || (extraType === 'noball' && this.autoCreditedBatRuns === 0)) {
        curStriker.balls += 1;
      }
      if (battingRuns !== 0 || isFour || isSix) {
        curStriker.runs += battingRuns;
        if (isFour) curStriker.fours += 1;
        if (isSix) curStriker.sixes += 1;
      }
    }
    if (isWicket) {
      const victimIdx = dismissedBatterIdx ?? strikeIdx;
      const victim = batters[victimIdx];
      if (victim) {
        victim.isOut = true;
        victim.dismissal = dismissalText;
      }
    }

    if (curBowler) {
      if (countsAsBall) curBowler.balls += 1;
      if (extraType === 'wide') curBowler.wides += 1;
      if (extraType === 'noball') curBowler.noBalls += 1;
      if (extraType !== 'bye' && extraType !== 'legbye' && extraType !== 'penalty') {
        curBowler.runs += runs;
      }
      if (isWicket && creditBowlerWicket) {
        curBowler.wickets += 1;
      }
    }

    let nextStrikerIdx = this.roster.strikerIdx;
    let nextNonStrikerIdx = this.roster.nonStrikerIdx;
    let nextBowlerIdx = this.roster.bowlerIdx;

    if (isWicket) {
      const victimIdx = dismissedBatterIdx ?? strikeIdx;
      const nextBat = Math.max(nextStrikerIdx, nextNonStrikerIdx) + 1;
      if (nextBat < batters.length) {
        if (runOutEnd) {
          const survivingIdx = victimIdx === nextStrikerIdx ? nextNonStrikerIdx : nextStrikerIdx;
          if (runOutEnd === 'north') {
            nextStrikerIdx = nextBat;
            nextNonStrikerIdx = survivingIdx;
          } else {
            nextStrikerIdx = survivingIdx;
            nextNonStrikerIdx = nextBat;
          }
        } else {
          if (victimIdx === nextNonStrikerIdx) {
            nextNonStrikerIdx = nextBat;
          } else {
            nextStrikerIdx = nextBat;
          }
        }
      }
    } else if (extraType !== 'penalty') {
      const totalRuns = totalCompletedRunsForParity ?? runs;
      const completedRunsOnPitch =
        extraType === 'wide' || extraType === 'noball' ? Math.max(0, totalRuns - 1) : totalRuns;
      const targetSwapped = !isFour && !isSix ? completedRunsOnPitch % 2 : 0;
      if (targetSwapped === 1) {
        const tmp = nextStrikerIdx;
        nextStrikerIdx = nextNonStrikerIdx;
        nextNonStrikerIdx = tmp;
      }
    }

    // Over complete -> swap ends and rotate AI bowler intelligently
    if (countsAsBall && nextBalls > 0 && nextBalls % 6 === 0) {
      const tmp = nextStrikerIdx;
      nextStrikerIdx = nextNonStrikerIdx;
      nextNonStrikerIdx = tmp;
      nextBowlerIdx = this.selectNextOverBowler(bowlers, nextBowlerIdx, nextBalls);
      const nextBowler = bowlers[nextBowlerIdx];
      this.bowlingType = nextBowler.bowlingType;
      this.bowlingSpeedKmh = nextBowler.defaultKmh;
    }

    this.roster = {
      ...this.roster,
      batters,
      bowlers,
      strikerIdx: nextStrikerIdx,
      nonStrikerIdx: nextNonStrikerIdx,
      bowlerIdx: nextBowlerIdx,
    };
    if (countsAsBall && nextBalls > 0 && nextBalls % 6 === 0) {
      this.refreshFieldPlacements(this.deliveryPhase === 'idle' || this.deliveryPhase === 'delivery_complete');
      if (this.phase === 'playing' && nextBalls < this.score.totalOvers * 6) {
        englishCommentary.trigger('over_complete', this.getCommentaryContext(), {
          queueAfterImportant: true,
        });
      }
    }
    this.giantScreenDirty = true;
  }

  private stopRunningOnBoundary(): void {
    this.isRunning = false;
    this.strikerDiving = false;
    this.nonStrikerDiving = false;
    this.strikerRetreating = false;
    this.nonStrikerRetreating = false;
    this.runTargetTotal = 0;
    this.runsCompletedOnBall = 0;
    this.batsman.bodyPivot.position.y = 0;
    this.batsman.torso.rotation.set(0, 0, 0);
    this.batsman.leftLegPivot.rotation.x = 0;
    this.batsman.rightLegPivot.rotation.x = 0;
    this.batsman.leftShinPivot.rotation.x = 0.12;
    this.batsman.rightShinPivot.rotation.x = 0.12;
    this.nonStriker.bodyPivot.position.y = 0;
    this.nonStriker.torso.rotation.set(0, 0, 0);
    this.nonStriker.leftLegPivot.rotation.x = 0;
    this.nonStriker.rightLegPivot.rotation.x = 0;
    this.nonStriker.leftShinPivot.rotation.x = 0.12;
    this.nonStriker.rightShinPivot.rotation.x = 0.12;
  }

  private finalizeBoundaryFromPhysics(): void {
    if (this.decisionScoredForBall || !this.releasedThisBall) return;
    this.stopRunningOnBoundary();

    const tel = this.ballPhysics.telemetry;
    const touchedBatOrGlove = tel.hitBat || tel.hitGlove;
    const isSix = !tel.bouncedBeforeBoundary;

    // Front-foot No Ball + Boundary -> Main Umpire confirms NO BALL (+1 + 4/6)
    if (tel.bowlerOverstepped) {
      if (isSix && touchedBatOrGlove && !this.sixCommentaryPlayedForBall) {
        this.sixCommentaryPlayedForBall = true;
        englishCommentary.trigger('six', this.getCommentaryContext());
      }
      this.decisionPending = true;
      this.activeAppeal = 'BOUNDARY';
      this.suggestedDecision = 'NO_BALL';
      this.suggestedHint = isSix
        ? 'No Ball + Six — Signal NO BALL in Umpire Panel'
        : 'No Ball + Four — Signal NO BALL in Umpire Panel';
      this.appealMessage = 'FRONT-FOOT NO BALL & BOUNDARY — Signal NO BALL!';
      this.lastOutcome = 'DECISION: NO BALL?';
      this.triggerLegUmpireObservation('BOUNDARY');
      this.pushHudNow();
      return;
    }

    // Wide to boundary (5 Wides) -> Main Umpire signals WIDE
    if (tel.wideLineCrossed && !touchedBatOrGlove && !tel.hitPad) {
      this.decisionPending = true;
      this.activeAppeal = 'NONE';
      this.suggestedDecision = 'WIDE';
      this.suggestedHint = 'Wide delivery raced to rope (5Wd) — Signal WIDE';
      this.appealMessage = 'WIDE BOUNDARY — Signal WIDE in Umpire Panel!';
      this.lastOutcome = 'DECISION: WIDE?';
      this.triggerLegUmpireObservation('BOUNDARY');
      this.pushHudNow();
      return;
    }

    // 4 Leg Byes / 4 Byes -> Main Umpire signals LEG BYE or BYE
    if (!touchedBatOrGlove) {
      const isLegBye = tel.hitPad;
      this.decisionPending = true;
      this.activeAppeal = 'BOUNDARY';
      this.suggestedDecision = isLegBye ? 'LEG_BYE' : 'BYE';
      this.suggestedHint = isLegBye
        ? '4 Leg Byes off pad — Signal LEG BYE'
        : '4 Byes past keeper — Signal BYE';
      this.appealMessage = isLegBye
        ? 'BOUNDARY OFF PAD — Signal LEG BYE in Umpire Panel!'
        : 'BOUNDARY PAST KEEPER — Signal BYE in Umpire Panel!';
      this.lastOutcome = isLegBye ? 'DECISION: LEG BYE?' : 'DECISION: BYE?';
      this.triggerLegUmpireObservation('BOUNDARY');
      this.pushHudNow();
      return;
    }

    // Clean Bat/Glove Boundary -> Immediately stop running, award exact 4 or 6, signal & celebrate
    const boundaryRuns = isSix ? 6 : 4;
    const netRuns = boundaryRuns - this.autoCreditedBatRuns;
    this.decisionScoredForBall = true;
    this.decisionPending = false;
    this.activeAppeal = 'NONE';
    this.appealMessage = '';
    this.suggestedDecision = null;
    this.suggestedHint = '';

    const countsAsBall = !this.ballCountedOnScoreboard;
    this.ballCountedOnScoreboard = true;

    this.applyScoringEvent({
      runs: netRuns,
      isWicket: false,
      countsAsBall,
      extraType: 'none',
      extraRuns: 0,
      isFour: !isSix,
      isSix,
      overChip: isSix ? '6' : '4',
      battingRunsOverride: netRuns,
      totalCompletedRunsForParity: boundaryRuns,
      targetBatterIdx: this.deliveryStrikerIdx,
    });

    this.umpireSignal = isSix ? 'SIX' : 'FOUR';
    this.umpireSignalTimer = 2.4;
    this.activeDecisionBanner = isSix ? 'SIX!' : 'FOUR!';
    this.activeDecisionDetail = isSix
      ? 'Cleared boundary rope without touching ground (+6)'
      : 'Touched ground inside field & crossed boundary rope (+4)';
    this.decisionBannerTimer = 2.8;
    this.lastOutcome = isSix ? 'SIX (6)' : 'FOUR (4)';
    this.triggerLegUmpireObservation('BOUNDARY');

    if (this.viewMode !== 'third' && this.giantScreenMode !== 'pending') {
      this.giantScreenMode = isSix ? 'six' : 'four';
      this.giantScreenAnimTime = 0;
      this.giantScreenHoldTimer = 4.8;
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    }

    if (this.phase === 'playing') {
      const ctx = this.getCommentaryContext(this.activeDecisionDetail);
      stadiumAudio.playDecisionBoundary(isSix ? 'SIX' : 'FOUR');
      if (isSix) {
        if (!this.sixCommentaryPlayedForBall) {
          this.sixCommentaryPlayedForBall = true;
          englishCommentary.trigger('six', ctx);
        }
      } else {
        englishCommentary.trigger('four', ctx);
      }
    }

    this.checkInningsOrMatchCompletion();
    if (!this.inningsBreak && !this.matchConcluded && this.phase === 'playing') {
      this.autoNextBallTimer = 2.05;
    }
    this.pushHudNow();
  }

  private finalizeSettledDeliveryFromPhysics(): void {
    if (this.decisionScoredForBall || !this.releasedThisBall) return;
    if (this.activeAppeal !== 'NONE' || this.isRunning) return;

    const tel = this.ballPhysics.telemetry;
    const touchedBatOrGlove = tel.hitBat || tel.hitGlove;
    this.deliveryPhase = 'delivery_complete';

    const ran = this.runsCompletedOnBall;

    // 1. Clean 1, 2, or 3 bat/glove runs -> auto-complete delivery & bowl next ball
    if (
      !this.shortRunDetected &&
      !tel.bowlerOverstepped &&
      !tel.wideLineCrossed &&
      touchedBatOrGlove &&
      this.autoCreditedBatRuns >= 1 &&
      this.autoCreditedBatRuns <= 3 &&
      !tel.crossedBoundary
    ) {
      this.finalizeAutoBallCount(String(this.autoCreditedBatRuns), this.autoCreditedBatRuns);
      this.decisionScoredForBall = true;
      this.decisionPending = false;
      this.suggestedDecision = null;
      this.suggestedHint = '';
      this.lastOutcome = `${this.autoCreditedBatRuns} ${this.autoCreditedBatRuns === 1 ? 'RUN' : 'RUNS'}`;
      if (this.phase === 'playing') {
        stadiumAudio.playCrowdApplause(this.autoCreditedBatRuns >= 2 ? 'medium' : 'light');
        const evt =
          this.autoCreditedBatRuns === 1
            ? 'runs_1'
            : this.autoCreditedBatRuns === 2
              ? 'runs_2'
              : 'runs_3';
        englishCommentary.trigger(evt, this.getCommentaryContext());
      }
      this.checkInningsOrMatchCompletion();
      if (!this.inningsBreak && !this.matchConcluded && this.phase === 'playing') {
        this.autoNextBallTimer = 1.65;
      }
      this.pushHudNow();
      return;
    }

    // 2. Front-foot No Ball -> Main Umpire signals NO BALL
    if (tel.bowlerOverstepped && !tel.crossedBoundary) {
      this.decisionPending = true;
      this.suggestedDecision = 'NO_BALL';
      this.suggestedHint =
        ran > 0
          ? `Front-foot No Ball + ${ran} run${ran > 1 ? 's' : ''} — Signal NO BALL`
          : 'Bowler overstepped popping crease — Signal NO BALL';
      this.appealMessage = 'FRONT-FOOT NO BALL — Signal NO BALL in Umpire Panel!';
      this.lastOutcome = 'DECISION: NO BALL?';
      this.pushHudNow();
      return;
    }

    // 3. Wide delivery -> Main Umpire signals WIDE
    if (tel.wideLineCrossed && !touchedBatOrGlove && !tel.hitPad && !tel.crossedBoundary) {
      this.decisionPending = true;
      this.suggestedDecision = 'WIDE';
      this.suggestedHint =
        ran > 0
          ? `Wide + ${ran} run${ran > 1 ? 's' : ''} — Signal WIDE`
          : 'Ball passed outside wide guideline — Signal WIDE';
      this.appealMessage = 'WIDE BALL — Signal WIDE in Umpire Panel!';
      this.lastOutcome = 'DECISION: WIDE?';
      this.pushHudNow();
      return;
    }

    // 4. 1, 2, or 3 Byes / Leg Byes -> Main Umpire signals LEG BYE or BYE
    if (
      !this.shortRunDetected &&
      !tel.bowlerOverstepped &&
      !tel.wideLineCrossed &&
      !touchedBatOrGlove &&
      ran >= 1 &&
      ran <= 3 &&
      !tel.crossedBoundary
    ) {
      const isLegBye = tel.hitPad;
      this.decisionPending = true;
      this.suggestedDecision = isLegBye ? 'LEG_BYE' : 'BYE';
      this.suggestedHint = isLegBye
        ? `${ran} Leg Bye${ran > 1 ? 's' : ''} off pad — Signal LEG BYE`
        : `${ran} Bye${ran > 1 ? 's' : ''} past keeper — Signal BYE`;
      this.appealMessage = isLegBye
        ? `${ran} LEG BYE${ran > 1 ? 'S' : ''} — Signal LEG BYE in Umpire Panel!`
        : `${ran} BYE${ran > 1 ? 'S' : ''} — Signal BYE in Umpire Panel!`;
      this.lastOutcome = isLegBye ? 'DECISION: LEG BYE?' : 'DECISION: BYE?';
      this.pushHudNow();
      return;
    }

    // 5. Short Run spotted by Leg Umpire (on 1-3 runs without dismissal appeal) -> auto-disallow 1 run & continue
    if (this.shortRunDetected && !tel.crossedBoundary) {
      const keptRuns = Math.max(0, this.autoCreditedBatRuns);
      this.finalizeAutoBallCount(keptRuns > 0 ? `${keptRuns}SR` : 'SR', keptRuns);
      this.decisionScoredForBall = true;
      this.decisionPending = false;
      this.suggestedDecision = null;
      this.suggestedHint = '';
      this.umpireSignal = 'SHORT_RUN';
      this.umpireSignalTimer = 1.9;
      this.activeDecisionBanner =
        keptRuns > 0 ? `SHORT RUN · ${keptRuns}` : 'SHORT RUN (DISALLOWED)';
      this.activeDecisionDetail = 'Leg Umpire spotted short turn — 1 run disallowed';
      this.decisionBannerTimer = 2.2;
      this.lastOutcome = 'SHORT RUN';
      if (this.phase === 'playing') {
        stadiumAudio.playDecisionSignal();
        const srEvt = keptRuns === 1 ? 'runs_1' : keptRuns === 2 ? 'runs_2' : 'dot';
        englishCommentary.trigger(srEvt, this.getCommentaryContext());
      }
      this.checkInningsOrMatchCompletion();
      if (!this.inningsBreak && !this.matchConcluded && this.phase === 'playing') {
        this.autoNextBallTimer = 1.75;
      }
      this.pushHudNow();
      return;
    }

    // 6. Clean Dot Ball (0 runs, no active appeal) -> automatically score dot & start next ball!
    this.finalizeAutoBallCount('•', 0);
    this.decisionScoredForBall = true;
    this.decisionPending = false;
    this.suggestedDecision = null;
    this.suggestedHint = '';
    this.lastOutcome = 'DOT BALL (0)';
    if (this.phase === 'playing') {
      stadiumAudio.playPlayerReaction('dot_pressure');
      if (tel.edgeSide === 'inside' && !tel.hitStump && !this.insideEdgeCommentaryPlayedForBall) {
        this.insideEdgeCommentaryPlayedForBall = true;
        englishCommentary.trigger('inside_edge', this.getCommentaryContext());
      } else if (!this.insideEdgeCommentaryPlayedForBall) {
        englishCommentary.trigger('dot', this.getCommentaryContext());
      }
    }
    this.checkInningsOrMatchCompletion();
    if (!this.inningsBreak && !this.matchConcluded && this.phase === 'playing') {
      this.autoNextBallTimer = 1.5;
    }
    this.pushHudNow();
  }

  private isReviewableIncidentActive(): boolean {
    const tel = this.ballPhysics.telemetry;
    return (
      this.activeAppeal !== 'NONE' ||
      tel.runOutAttempted ||
      tel.stumpedByKeeper ||
      tel.caughtInField ||
      tel.batEdgedBehind ||
      tel.hitPad ||
      tel.hitStump ||
      tel.hitWicket ||
      tel.crossedBoundary ||
      this.shortRunDetected
    );
  }

  private getActiveReviewTitle(): string {
    const tel = this.ballPhysics.telemetry;
    if (this.activeAppeal === 'RUN_OUT' || tel.runOutAttempted) return 'RUN OUT REVIEW';
    if (this.activeAppeal === 'STUMPING' || tel.stumpedByKeeper) return 'STUMPING REVIEW';
    if (this.activeAppeal === 'CAUGHT' || tel.caughtInField) return 'FAIR CATCH REVIEW';
    if (this.activeAppeal === 'BOUNDARY' || tel.crossedBoundary) return 'BOUNDARY REVIEW';
    if (this.activeAppeal === 'SHORT_RUN' || this.shortRunDetected) return 'SHORT RUN REVIEW';
    if (this.activeAppeal === 'HIT_WICKET' || tel.hitWicket) return 'HIT WICKET REVIEW';
    if (this.activeAppeal === 'CAUGHT_BEHIND' || (tel.hitBat && tel.hitPad)) {
      return 'BAT / PAD CONTACT';
    }
    if (this.activeAppeal === 'LBW' || tel.hitPad) return 'LBW REVIEW';
    if (this.activeAppeal === 'BOWLED' || tel.hitStump) return 'BOWLED REVIEW';
    return 'OFFICIAL REVIEW';
  }

  private triggerLegUmpireObservation(
    kind: 'RUN_OUT' | 'STUMPING' | 'CATCH' | 'BOUNDARY' | 'SHORT_RUN',
  ): void {
    const tel = this.ballPhysics.telemetry;
    this.legUmpireSignalTimer = 2.6;

    if (kind === 'SHORT_RUN') {
      const cm = Math.round(Math.abs(this.shortRunMarginMeters) * 100) || 22;
      const endName = this.shortRunEnd === 'south' ? 'South' : 'North';
      this.legUmpireSignal = 'SHORT_RUN';
      this.legObservation = {
        signal: 'SHORT_RUN',
        headline: 'LEG UMPIRE · SHORT RUN',
        detail: `Batter turned ${cm}cm short of ${endName} crease — Confirm SHORT RUN`,
        recommendsThirdUmpire: true,
        incidentKind: 'SHORT_RUN',
      };
      return;
    }

    if (kind === 'RUN_OUT') {
      const margin = tel.creaseMarginAtWicket;
      const cm = Math.round(Math.abs(margin) * 100);
      const endName = tel.throwTargetEnd === 'south' ? 'South' : 'North';
      const tight = Math.abs(margin) < 0.35;
      if (tight) {
        this.legUmpireSignal = 'TV_REVIEW';
        this.legObservation = {
          signal: 'TV_REVIEW',
          headline: 'LEG UMPIRE · CLOSE RUN OUT',
          detail: `Tight at ${endName} crease (${cm}cm) — Third Umpire recommended`,
          recommendsThirdUmpire: true,
          incidentKind: 'RUN_OUT',
        };
      } else if (tel.batsmanOutOfCreaseAtWicket) {
        this.legUmpireSignal = 'OUT_SIGNAL';
        this.legObservation = {
          signal: 'OUT_SIGNAL',
          headline: 'LEG UMPIRE · SHORT OF CREASE',
          detail: `Batter ${cm}cm short at ${endName} end — Confirm OUT or review`,
          recommendsThirdUmpire: true,
          incidentKind: 'RUN_OUT',
        };
      } else {
        this.legUmpireSignal = 'SAFE_SIGNAL';
        this.legObservation = {
          signal: 'SAFE_SIGNAL',
          headline: 'LEG UMPIRE · BATTER SAFE',
          detail: `Safely grounded (+${cm}cm inside ${endName} crease) — Your call`,
          recommendsThirdUmpire: false,
          incidentKind: 'RUN_OUT',
        };
      }
      return;
    }

    if (kind === 'STUMPING') {
      const cm = Math.round(Math.abs(tel.creaseMarginAtWicket) * 100);
      const tight = Math.abs(tel.creaseMarginAtWicket) < 0.3;
      this.legUmpireSignal = tight ? 'TV_REVIEW' : 'OUT_SIGNAL';
      this.legObservation = {
        signal: this.legUmpireSignal,
        headline: 'LEG UMPIRE · STUMPING CHECK',
        detail: tight
          ? `Foot near line (${cm}cm) — Check Leg / Third Umpire view`
          : `Foot ${cm}cm outside popping crease — Confirm OUT or review`,
        recommendsThirdUmpire: true,
        incidentKind: 'STUMPING',
      };
      return;
    }

    if (kind === 'CATCH') {
      const lowCatch = tel.catchHeightMeters > 0 && tel.catchHeightMeters < 0.45;
      const cm = Math.round(tel.catchHeightMeters * 100);
      this.legUmpireSignal = lowCatch ? 'TV_REVIEW' : 'OUT_SIGNAL';
      this.legObservation = {
        signal: this.legUmpireSignal,
        headline: lowCatch ? 'LEG UMPIRE · FAIR CATCH CHECK' : 'LEG UMPIRE · CATCH OBSERVED',
        detail: lowCatch
          ? `Low catch (${cm}cm above turf) — Verify clean carry on Third Umpire`
          : `Clean catch observed (${cm}cm above ground) — Your decision`,
        recommendsThirdUmpire: lowCatch,
        incidentKind: 'CATCH',
      };
      return;
    }

    // BOUNDARY
    const tightRope =
      !tel.bouncedBeforeBoundary &&
      tel.boundaryCrossPos !== null &&
      tel.boundaryCrossPos.y < 0.65;
    if (tightRope) {
      this.legUmpireSignal = 'TV_REVIEW';
      this.legObservation = {
        signal: 'TV_REVIEW',
        headline: 'LEG UMPIRE · BOUNDARY CHECK',
        detail: 'Low clearance over boundary rope — Third Umpire recommended',
        recommendsThirdUmpire: true,
        incidentKind: 'BOUNDARY',
      };
    } else if (tel.bouncedBeforeBoundary) {
      this.legUmpireSignal = 'BOUNDARY_FOUR';
      this.legObservation = {
        signal: 'BOUNDARY_FOUR',
        headline: 'LEG UMPIRE · FOUR OBSERVED',
        detail: 'Ball bounced before rope — Confirm FOUR (4)',
        recommendsThirdUmpire: false,
        incidentKind: 'BOUNDARY',
      };
    } else {
      this.legUmpireSignal = 'BOUNDARY_SIX';
      this.legObservation = {
        signal: 'BOUNDARY_SIX',
        headline: 'LEG UMPIRE · SIX OBSERVED',
        detail: 'Cleared boundary on the full — Confirm SIX (6)',
        recommendsThirdUmpire: false,
        incidentKind: 'BOUNDARY',
      };
    }
  }

  private syncGiantScreen(force = false): void {
    if (!this.updateGiantScreenFn) return;
    if (!force && !this.giantScreenDirty) return;
    this.giantScreenDirty = false;
    const striker = this.roster.batters[this.roster.strikerIdx];
    const nonStriker = this.roster.batters[this.roster.nonStrikerIdx];
    const bowler = this.roster.bowlers[this.roster.bowlerIdx];
    this.updateGiantScreenFn({
      mode: this.giantScreenMode,
      animTime: this.giantScreenAnimTime,
      battingTeam: this.roster.battingTeam,
      bowlingTeam: this.roster.bowlingTeam,
      battingShort: this.roster.battingShort,
      bowlingShort: this.roster.bowlingShort,
      innings: this.score.innings,
      runs: this.score.runs,
      wickets: this.score.wickets,
      oversText: formatOvers(this.score.balls),
      crrText: formatCurrentRunRate(this.score.runs, this.score.balls),
      targetRuns: this.score.targetRuns,
      strikerName: striker?.name ?? 'Striker',
      strikerRuns: striker?.runs ?? 0,
      strikerBalls: striker?.balls ?? 0,
      nonStrikerName: nonStriker?.name ?? 'Non-Striker',
      nonStrikerRuns: nonStriker?.runs ?? 0,
      nonStrikerBalls: nonStriker?.balls ?? 0,
      bowlerName: bowler?.name ?? 'Bowler',
      bowlerWickets: bowler?.wickets ?? 0,
      bowlerRuns: bowler?.runs ?? 0,
      bowlerOvers: formatOvers(bowler?.balls ?? 0),
      lastOutcome: this.lastOutcome,
      softSignal: this.softSignal,
      appealLabel: this.activeAppeal,
      reviewTitle: this.getActiveReviewTitle(),
    });
  }

  /**
   * User First-Umpire Final Decision: triggers 3D umpire animation, audio, physics feedback & scoreboard.
   * Strictly prevents duplicate scoring and updates Giant Screen ONLY on manual user press!
   */
  public submitDecision(decision: UmpireDecision): void {
    const opt = ALL_DECISION_SPECS.find((d) => d.id === decision);
    if (!opt) return;
    this.autoNextBallTimer = -1;

    const tel = this.ballPhysics.telemetry;

    // Fielding team can request a DRS Review when on-field umpire gives NOT OUT on a plausible appeal (LBW, Caught Behind, Catch, Stumping, Run Out)
    if (
      this.viewMode !== 'third' &&
      decision === 'NOT_OUT' &&
      this.phase === 'playing' &&
      this.releasedThisBall &&
      !this.decisionScoredForBall &&
      !this.challengedThisBall &&
      this.score.reviewsRemaining.bowling > 0
    ) {
      const plausibleLbw =
        (this.activeAppeal === 'LBW' || tel.hitPad) &&
        !tel.pitchedOutsideLeg &&
        (tel.wouldHitStumps || tel.padInLine || Math.abs(tel.projectedStumpX) <= 0.24);
      const plausibleCatchBehind =
        this.activeAppeal === 'CAUGHT_BEHIND' &&
        (tel.hitBat || tel.hitGlove || (tel.caughtByKeeper && tel.hitPad));
      const plausibleFieldCatch = this.activeAppeal === 'CAUGHT' && tel.caughtInField;
      const plausibleStumpOrRunOut =
        (this.activeAppeal === 'STUMPING' && tel.stumpedByKeeper) ||
        (this.activeAppeal === 'RUN_OUT' && tel.runOutAttempted);

      if (
        plausibleLbw ||
        plausibleCatchBehind ||
        plausibleFieldCatch ||
        plausibleStumpOrRunOut
      ) {
        this.challengedThisBall = true;
        this.drsChallengeActive = true;
        this.softSignal = 'NOT_OUT';
        this.decisionPending = true;
        this.umpireSignal = 'NOT_OUT';
        this.umpireSignalTimer = 0.75;
        this.umpireTvSignalTimer = 1.25;
        this.activeDecisionBanner = `${this.roster.bowlingShort} DRS REVIEW`;
        this.activeDecisionDetail =
          'Fielding team challenged NOT OUT — Inspect replay & tracking evidence';
        this.decisionBannerTimer = 3.0;
        this.lastOutcome = 'DRS REVIEW!';
        stadiumAudio.playDecisionSignal();
        this.setUmpireViewMode('third');
        if (
          plausibleLbw &&
          !plausibleCatchBehind &&
          !plausibleFieldCatch &&
          !plausibleStumpOrRunOut &&
          !tel.batEdgedBehind
        ) {
          this.setThirdPanel('ball_tracking');
        } else if (plausibleCatchBehind || tel.batEdgedBehind || tel.batBeforePad) {
          this.setThirdPanel('ultra_edge');
        }
        this.pushHudNow();
        return;
      }
    }

    const wasReviewActive =
      this.isReviewableIncidentActive() ||
      this.giantScreenMode === 'pending' ||
      this.viewMode === 'third';
    const wasDrsChallenge = this.drsChallengeActive;
    this.drsChallengeActive = false;

    if (this.viewMode !== 'first') {
      this.viewMode = 'first';
      this.isReplaying = false;
      this.thirdReplayPaused = false;
      this.ballTrackingEnabled = false;
      this.hotSpotEnabled = false;
      this.ultraEdgeEnabled = false;
      this.applySceneReviewLighting();
      if (this.replayCount > 0) {
        this.applyReplayFrame(this.replayFrames[this.replayCount - 1], this.replayCount - 1);
      }
      this.bowlingState = 'idle';
    }

    this.umpireSignal = decision;
    this.umpireSignalTimer = 2.4;
    this.deliveryPhase = 'delivery_complete';

    let detail = this.describeDecisionPhysics(decision, tel);
    if (wasDrsChallenge) {
      if (decision === 'OUT') {
        detail = `${this.roster.bowlingShort} review successful · Overturned! (${detail})`;
      } else if (decision === 'NOT_OUT') {
        const isLbwReview =
          (this.activeAppeal === 'LBW' || tel.hitPad) &&
          !tel.batBeforePad &&
          !tel.hitBat &&
          !tel.batEdgedBehind &&
          !tel.caughtByKeeper;
        const umpiresCallRetained =
          isLbwReview && !tel.pitchedOutsideLeg && tel.padInLine && tel.umpiresCallStumps;
        if (!umpiresCallRetained && this.score.reviewsRemaining.bowling > 0) {
          const nextRev = Math.max(0, this.score.reviewsRemaining.bowling - 1);
          this.score = {
            ...this.score,
            reviewsRemaining: {
              ...this.score.reviewsRemaining,
              bowling: nextRev,
            },
          };
          detail = `${this.roster.bowlingShort} loses review (${nextRev} left) · ${detail}`;
        } else if (umpiresCallRetained) {
          detail = `Umpire's Call · ${this.roster.bowlingShort} retains review · ${detail}`;
        }
      }
    }

    if (this.phase === 'playing') {
      const ctx = this.getCommentaryContext(detail);
      if (decision === 'OUT' || decision === 'RETIRED_OUT') {
        stadiumAudio.playDecisionOut();
        stadiumAudio.playPlayerReaction('celebrate');
        if (tel.stumpedByKeeper) {
          englishCommentary.trigger('stumping', ctx);
        } else if (tel.batEdgedBehind && tel.caughtByKeeper) {
          englishCommentary.trigger('caught_behind', ctx);
        } else if (tel.caughtInField) {
          englishCommentary.trigger('catch', ctx);
        } else if (tel.runOutAttempted) {
          englishCommentary.trigger('run_out', ctx);
        } else if (tel.hitPad && !tel.hitStump) {
          englishCommentary.trigger('lbw', ctx);
        } else {
          englishCommentary.trigger('wicket', ctx);
        }
      } else if (decision === 'FOUR' || decision === 'SIX') {
        stadiumAudio.playDecisionBoundary(decision);
        if (decision === 'SIX') {
          if (!this.sixCommentaryPlayedForBall) {
            this.sixCommentaryPlayedForBall = true;
            englishCommentary.trigger('six', ctx);
          }
        } else {
          englishCommentary.trigger('four', ctx);
        }
      } else {
        stadiumAudio.playDecisionSignal();
        if (decision === 'NOT_OUT') {
          stadiumAudio.playCrowdApplause('light');
          const activeEvt = englishCommentary.getActiveEvent();
          if (activeEvt === 'appeal' || activeEvt === 'lbw_appeal') {
            englishCommentary.stopActiveAudio();
          }
          englishCommentary.trigger('not_out', ctx);
        } else if (decision === 'WIDE') {
          englishCommentary.trigger('wide', ctx);
        } else if (decision === 'NO_BALL') {
          englishCommentary.trigger('no_ball', ctx, { queueAfterImportant: true });
        } else if (decision === 'BYE') {
          englishCommentary.trigger('bye', ctx);
        } else if (decision === 'LEG_BYE') {
          englishCommentary.trigger('leg_bye', ctx);
        }
      }
    }

    const touchedBatOrGlove = tel.hitBat || tel.hitGlove;

    // Penalty (+5) and Retired Out can be signaled anytime once per ball/event
    if (decision === 'PENALTY') {
      if (!this.penaltyAwardedForBall) {
        this.penaltyAwardedForBall = true;
        this.applyScoringEvent({
          runs: 5,
          isWicket: false,
          countsAsBall: false,
          extraType: 'penalty',
          extraRuns: 5,
          overChip: 'P5',
        });
      }
      this.activeDecisionBanner = 'PENALTY +5';
      this.activeDecisionDetail = detail;
      this.decisionBannerTimer = 2.8;
      this.lastOutcome = 'PENALTY +5';
      this.checkInningsOrMatchCompletion();
      this.pushHudNow();
      return;
    }

    if (decision === 'RETIRED_OUT') {
      this.decisionScoredForBall = true;
      this.decisionPending = false;
      this.suggestedDecision = null;
      this.suggestedHint = '';
      this.activeAppeal = 'NONE';
      this.appealMessage = '';
      this.isRunning = false;
      this.applyScoringEvent({
        runs: 0,
        isWicket: true,
        countsAsBall: false,
        extraType: 'none',
        extraRuns: 0,
        overChip: 'RET',
        dismissalText: 'retired out',
        creditBowlerWicket: false,
      });
      this.activeDecisionBanner = 'RETIRED OUT';
      this.activeDecisionDetail = detail;
      this.decisionBannerTimer = 2.8;
      this.lastOutcome = 'RETIRED OUT';
      this.checkInningsOrMatchCompletion();
      this.pushHudNow();
      return;
    }

    const boundaryWide = decision === 'WIDE' && tel.crossedBoundary && !touchedBatOrGlove && !tel.hitPad;
    const boundaryBye =
      (decision === 'BYE' || decision === 'LEG_BYE') && tel.crossedBoundary && !touchedBatOrGlove;

    const creditedRuns =
      decision === 'NOT_OUT' || decision === 'SHORT_RUN'
        ? this.runsCompletedOnBall
        : decision === 'WIDE'
          ? boundaryWide
            ? 5
            : 1 + this.runsCompletedOnBall
          : decision === 'NO_BALL'
            ? 1 + (tel.crossedBoundary ? (tel.bouncedBeforeBoundary ? 4 : 6) : this.runsCompletedOnBall)
            : decision === 'BYE' || decision === 'LEG_BYE'
              ? boundaryBye
                ? 4
                : Math.max(1, this.runsCompletedOnBall)
              : opt.runs;

    this.activeDecisionBanner =
      decision === 'SHORT_RUN'
        ? this.autoCreditedBatRuns > 0
          ? `SHORT RUN · ${this.autoCreditedBatRuns} ${this.autoCreditedBatRuns === 1 ? 'RUN' : 'RUNS'}`
          : 'SHORT RUN (1 DISALLOWED)'
        : decision === 'NOT_OUT' && creditedRuns > 0
          ? `NOT OUT · ${creditedRuns} ${creditedRuns === 1 ? 'RUN' : 'RUNS'}`
          : boundaryWide
            ? '5 WIDES'
            : boundaryBye
              ? `4 ${decision === 'BYE' ? 'BYES' : 'LEG BYES'}`
              : opt.label;
    this.activeDecisionDetail = detail;
    this.decisionBannerTimer = 2.8;
    this.lastOutcome =
      decision === 'SHORT_RUN'
        ? 'SHORT RUN'
        : decision === 'NOT_OUT' && creditedRuns > 0
          ? `${creditedRuns} ${creditedRuns === 1 ? 'RUN' : 'RUNS'}`
          : this.activeDecisionBanner;

    if (this.releasedThisBall && !this.decisionScoredForBall) {
      this.decisionScoredForBall = true;
      this.decisionPending = false;
      this.suggestedDecision = null;
      this.suggestedHint = '';
      this.activeAppeal = 'NONE';
      this.appealMessage = '';
      this.isRunning = false;

      const curBowler = this.roster.bowlers[this.roster.bowlerIdx];
      const firstBatId = this.matchConfig.battingFirstTeamId;
      const firstBowlId =
        firstBatId === this.matchConfig.homeTeamId
          ? this.matchConfig.awayTeamId
          : this.matchConfig.homeTeamId;
      const bowlingTeamId = this.score.innings === 1 ? firstBowlId : firstBatId;
      const bowlingTeamSpec = getTeamById(bowlingTeamId);
      const keeperName =
        bowlingTeamSpec.batters.find((b) => /keeper/i.test(b.role))?.name ?? 'wk';

      let dismissalText = 'out';
      let creditBowler = true;
      if (opt.isWicket) {
        if (tel.hitWicket) {
          dismissalText = `hit wicket b ${curBowler.name}`;
        } else if (tel.runOutAttempted) {
          dismissalText = 'run out';
          creditBowler = false;
        } else if (tel.stumpedByKeeper) {
          dismissalText = `st ${keeperName} b ${curBowler.name}`;
        } else if (tel.caughtInField) {
          dismissalText = `c Fielder b ${curBowler.name}`;
        } else if (tel.batEdgedBehind && tel.caughtByKeeper) {
          dismissalText = `c ${keeperName} b ${curBowler.name}`;
        } else if (tel.hitPad) {
          dismissalText = `lbw b ${curBowler.name}`;
        } else {
          dismissalText = `b ${curBowler.name}`;
        }
      }

      const extraType: 'none' | 'wide' | 'noball' | 'bye' | 'legbye' =
        decision === 'WIDE'
          ? 'wide'
          : decision === 'NO_BALL'
            ? 'noball'
            : decision === 'BYE'
              ? 'bye'
              : decision === 'LEG_BYE'
                ? 'legbye'
                : 'none';

      const runOutPriorNonBatRuns =
        opt.isWicket && tel.runOutAttempted && !touchedBatOrGlove
          ? Math.max(0, this.runsCompletedOnBall - this.autoCreditedBatRuns)
          : 0;
      const runOutTotalCompleted =
        opt.isWicket && tel.runOutAttempted
          ? Math.max(this.runsCompletedOnBall, this.autoCreditedBatRuns)
          : 0;

      const chip = opt.isWicket
        ? runOutTotalCompleted > 0
          ? `${runOutTotalCompleted}W`
          : 'W'
        : decision === 'SHORT_RUN'
          ? this.autoCreditedBatRuns > 0
            ? `${this.autoCreditedBatRuns}SR`
            : 'SR'
          : decision === 'WIDE'
            ? boundaryWide
              ? '5Wd'
              : this.runsCompletedOnBall > 0
                ? `Wd+${this.runsCompletedOnBall}`
                : 'Wd'
            : decision === 'NO_BALL'
              ? creditedRuns > 1
                ? `Nb+${creditedRuns - 1}`
                : 'Nb'
              : decision === 'DEAD_BALL'
                ? 'Db'
                : decision === 'BYE'
                  ? `${creditedRuns}B`
                  : decision === 'LEG_BYE'
                    ? `${creditedRuns}LB`
                    : `${creditedRuns}`;

      const effectiveRunsToCredit =
        opt.isWicket
          ? runOutPriorNonBatRuns
          : decision === 'SHORT_RUN'
            ? 0
            : creditedRuns - this.autoCreditedBatRuns;
      const effectiveCountsAsBall = opt.countsAsBall && !this.ballCountedOnScoreboard;
      this.ballCountedOnScoreboard = this.ballCountedOnScoreboard || effectiveCountsAsBall;

      const battingRunsOverride =
        opt.isWicket ||
        decision === 'WIDE' ||
        decision === 'BYE' ||
        decision === 'LEG_BYE' ||
        decision === 'DEAD_BALL' ||
        decision === 'SHORT_RUN'
          ? 0
          : decision === 'NO_BALL'
            ? touchedBatOrGlove
              ? effectiveRunsToCredit - 1
              : -this.autoCreditedBatRuns
            : effectiveRunsToCredit;

      const noBallHitBoundaryFour =
        decision === 'NO_BALL' && touchedBatOrGlove && tel.crossedBoundary && tel.bouncedBeforeBoundary;
      const noBallHitBoundarySix =
        decision === 'NO_BALL' && touchedBatOrGlove && tel.crossedBoundary && !tel.bouncedBeforeBoundary;

      const resolvedExtraType: 'none' | 'wide' | 'noball' | 'bye' | 'legbye' =
        opt.isWicket && runOutPriorNonBatRuns > 0
          ? tel.hitPad
            ? 'legbye'
            : 'bye'
          : extraType;

      const resolvedExtraRuns =
        opt.isWicket && runOutPriorNonBatRuns > 0
          ? runOutPriorNonBatRuns
          : decision === 'NO_BALL'
            ? touchedBatOrGlove
              ? 1
              : Math.max(1, effectiveRunsToCredit)
            : opt.isExtra
              ? Math.max(0, effectiveRunsToCredit)
              : 0;

      this.applyScoringEvent({
        runs: effectiveRunsToCredit,
        isWicket: opt.isWicket,
        countsAsBall: effectiveCountsAsBall,
        extraType: resolvedExtraType,
        extraRuns: resolvedExtraRuns,
        isFour: decision === 'FOUR' || noBallHitBoundaryFour,
        isSix: decision === 'SIX' || noBallHitBoundarySix,
        overChip: chip,
        dismissalText,
        creditBowlerWicket: creditBowler,
        battingRunsOverride,
        totalCompletedRunsForParity: decision === 'SHORT_RUN' ? this.autoCreditedBatRuns : creditedRuns,
        targetBatterIdx: this.deliveryStrikerIdx,
        dismissedBatterIdx:
          opt.isWicket && tel.runOutAttempted
            ? (this.runOutVictimIdx ?? this.deliveryStrikerIdx)
            : undefined,
        runOutEnd: opt.isWicket && tel.runOutAttempted ? tel.throwTargetEnd : undefined,
      });
    } else {
      this.decisionPending = false;
      this.suggestedDecision = null;
      this.suggestedHint = '';
      this.activeAppeal = 'NONE';
      this.appealMessage = '';
    }

    // Giant Screen Verdict: remove 'DECISION PENDING' immediately & display large animated OUT / NOT OUT / FOUR / SIX
    if (
      wasReviewActive &&
      (decision === 'OUT' || decision === 'NOT_OUT' || decision === 'FOUR' || decision === 'SIX')
    ) {
      this.giantScreenMode =
        decision === 'OUT'
          ? 'out'
          : decision === 'NOT_OUT'
            ? 'not_out'
            : decision === 'FOUR'
              ? 'four'
              : 'six';
      this.giantScreenAnimTime = 0;
      this.giantScreenHoldTimer = 6.5;
      this.giantScreenDirty = true;
    } else if (this.giantScreenMode === 'pending') {
      this.giantScreenMode = 'live';
      this.giantScreenHoldTimer = 0;
      this.giantScreenDirty = true;
    } else {
      this.giantScreenDirty = true;
    }
    this.checkInningsOrMatchCompletion();
    if (!this.inningsBreak && !this.matchConcluded && this.phase === 'playing') {
      this.autoNextBallTimer = 1.7;
    }
    this.syncGiantScreen(true);

    this.pushHudNow();
  }

  private describeDecisionPhysics(decision: UmpireDecision, tel: DeliveryTelemetry): string {
    if (!this.releasedThisBall && decision !== 'PENALTY' && decision !== 'RETIRED_OUT') {
      return `Practice signal: ${decision.replace('_', ' ')}`;
    }
    if (decision === 'SHORT_RUN') {
      return this.shortRunDetected
        ? 'Short Run confirmed — Batter failed to ground behind popping crease'
        : 'Short Run signaled by First Umpire';
    }
    if (decision === 'OUT') {
      if (tel.hitWicket) return 'Hit Wicket — Batter dislodged the stumps with bat/body';
      if (tel.caughtInField) {
        return tel.bouncedBeforeCatch
          ? 'Physics note: Ball bounced before fielder gathered'
          : 'Caught in the field — Cleanly intercepted before bounce';
      }
      if (tel.stumpedByKeeper) {
        return tel.batsmanOutOfCreaseAtWicket
          ? 'Stumped — Wicketkeeper broke stumps with batter out of crease'
          : 'Physics note: Batter had foot grounded inside crease';
      }
      if (tel.hitStump) {
        return tel.edgeSide === 'inside'
          ? 'Bowled — Inside edge dragged back onto the stumps'
          : 'Clean Bowled — Ball struck the stumps';
      }
      if (tel.runOutAttempted) {
        return tel.batsmanOutOfCreaseAtWicket
          ? 'Run Out confirmed — Batsman short of crease'
          : 'Close call — Batsman grounded inside crease';
      }
      if (tel.batEdgedBehind && tel.keeperCleanCatch && !tel.bouncedBeforeCatch) {
        const edgeDesc =
          tel.edgeSide === 'inside'
            ? 'Inside edge'
            : tel.edgeSide === 'outside'
              ? 'Outside edge'
              : 'Clean edge';
        return `Caught Behind — ${edgeDesc} taken by wicketkeeper`;
      }
      if (tel.keeperDroppedCatch) {
        return 'Physics note: Wicketkeeper dropped the catch onto turf';
      }
      if (tel.bouncedBeforeCatch) {
        return 'Physics note: Ball bounced before reaching keeper gloves';
      }
      if (tel.hitPad) {
        if (tel.batBeforePad || tel.hitBat) return 'Physics note: Inside edge / bat before pad';
        if (tel.pitchedOutsideLeg) return 'Physics note: Ball pitched outside leg stump';
        if (tel.wouldHitStumps && tel.padInLine) {
          return 'LBW confirmed — Pitched in line, hitting stumps';
        }
        return tel.wouldHitStumps
          ? 'LBW — Impact outside off, projected hitting stumps'
          : 'Physics note: Ball projected missing stumps';
      }
      return 'Umpire decision: OUT';
    }
    if (decision === 'NOT_OUT') {
      if (tel.hitStump || tel.hitWicket) return 'Physics note: Stumps were disturbed';
      if (tel.caughtInField) {
        return tel.bouncedBeforeCatch
          ? 'Not Out — Ball bounced just in front of fielder'
          : 'Physics note: Ball carried cleanly to fielder';
      }
      if (tel.keeperDroppedCatch) {
        return 'Not Out — Wicketkeeper dropped catch, ball touched turf';
      }
      if (tel.bouncedBeforeCatch) {
        return 'Not Out — Ball bounced before reaching wicketkeeper';
      }
      if (tel.stumpedByKeeper) {
        return tel.batsmanOutOfCreaseAtWicket
          ? 'Physics note: Foot appeared out of crease at bail break'
          : 'Not Out — Back foot grounded safely inside crease';
      }
      if (tel.runOutAttempted) {
        return tel.batsmanOutOfCreaseAtWicket
          ? 'Physics note: Batsman was out of crease'
          : 'Not Out confirmed — Batsman safely inside crease';
      }
      if (tel.hitPad) {
        if (tel.batBeforePad || tel.hitBat) return 'Good call — Inside edge onto pad (Bat first)';
        if (tel.pitchedOutsideLeg) return 'Good call — Ball pitched outside leg stump';
        if (!tel.padInLine) return 'Good call — Impact outside off stump';
        if (!tel.wouldHitStumps) return 'Good call — Ball missing the stumps';
        return 'Umpire’s call — Given Not Out';
      }
      if (this.runsCompletedOnBall > 0) {
        return `${this.runsCompletedOnBall} ${this.runsCompletedOnBall === 1 ? 'run' : 'runs'} completed between wickets`;
      }
      return 'Not Out — No dismissal on collision telemetry';
    }
    if (decision === 'FOUR') {
      return tel.crossedBoundary && tel.bouncedBeforeBoundary
        ? 'Boundary Four — Ball crossed rope after bounce'
        : '4 runs signaled by First Umpire';
    }
    if (decision === 'SIX') {
      return tel.crossedBoundary && !tel.bouncedBeforeBoundary
        ? 'Maximum Six — Cleared boundary on the full'
        : '6 runs signaled by First Umpire';
    }
    if (decision === 'WIDE') {
      return tel.wideLineCrossed
        ? 'Wide confirmed — Passed outside wide guideline'
        : 'Wide signaled by First Umpire (+1 extra)';
    }
    if (decision === 'NO_BALL') {
      return tel.bowlerOverstepped
        ? 'No Ball confirmed — Bowler overstepped popping crease'
        : 'No Ball signaled by First Umpire (+1 extra)';
    }
    if (decision === 'PENALTY') return '5 Penalty Runs awarded to batting side';
    if (decision === 'RETIRED_OUT') return 'Batter Retired Out — Next batter walks in';
    if (decision === 'DEAD_BALL') return 'Dead Ball — No ball or runs counted';
    if (decision === 'BYE') return 'Bye signaled (+1 extra)';
    return 'Leg Bye signaled (+1 extra)';
  }

  private setupThirdUmpireOverlays(): void {
    this.ballTrackGroup = new THREE.Group();
    this.ballTrackGroup.visible = false;
    this.scene.add(this.ballTrackGroup);

    const recGeo = new THREE.BufferGeometry();
    const recArr = new Float32Array(MAX_REPLAY_FRAMES * 3);
    this.recordedTrackAttr = new THREE.BufferAttribute(recArr, 3);
    recGeo.setAttribute('position', this.recordedTrackAttr);
    recGeo.setDrawRange(0, 0);
    this.geometries.push(recGeo);
    const recMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.materials.push(recMat);
    this.recordedTrackLine = new THREE.Line(recGeo, recMat);
    this.recordedTrackLine.frustumCulled = false;
    this.ballTrackGroup.add(this.recordedTrackLine);

    const projGeo = new THREE.BufferGeometry();
    const projArr = new Float32Array(128 * 3);
    this.projectedTrackAttr = new THREE.BufferAttribute(projArr, 3);
    projGeo.setAttribute('position', this.projectedTrackAttr);
    projGeo.setDrawRange(0, 0);
    this.geometries.push(projGeo);
    this.projectedTrackMat = new THREE.LineBasicMaterial({ color: 0xef4444 });
    this.materials.push(this.projectedTrackMat);
    this.projectedTrackLine = new THREE.Line(projGeo, this.projectedTrackMat);
    this.projectedTrackLine.frustumCulled = false;
    this.ballTrackGroup.add(this.projectedTrackLine);

    const discGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.012, 16);
    this.geometries.push(discGeo);
    this.pitchImpactMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.9,
    });
    this.materials.push(this.pitchImpactMat);
    this.pitchImpactDisc = new THREE.Mesh(discGeo, this.pitchImpactMat);
    this.pitchImpactDisc.visible = false;
    this.ballTrackGroup.add(this.pitchImpactDisc);

    const sphereGeo = new THREE.SphereGeometry(0.055, 12, 10);
    this.geometries.push(sphereGeo);
    this.impactPointMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.materials.push(this.impactPointMat);
    this.impactPointSphere = new THREE.Mesh(sphereGeo, this.impactPointMat);
    this.impactPointSphere.visible = false;
    this.ballTrackGroup.add(this.impactPointSphere);

    this.stumpImpactMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.materials.push(this.stumpImpactMat);
    this.stumpImpactSphere = new THREE.Mesh(sphereGeo, this.stumpImpactMat);
    this.stumpImpactSphere.visible = false;
    this.ballTrackGroup.add(this.stumpImpactSphere);

    const zoneGeo = new THREE.BoxGeometry(0.28, 0.74, 0.03);
    this.geometries.push(zoneGeo);
    this.stumpZoneMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.materials.push(this.stumpZoneMat);
    this.stumpZoneBox = new THREE.Mesh(zoneGeo, this.stumpZoneMat);
    this.stumpZoneBox.position.set(0, 0.38, -10.06);
    this.ballTrackGroup.add(this.stumpZoneBox);

    this.hotSpotGroup = new THREE.Group();
    this.hotSpotGroup.visible = false;
    this.scene.add(this.hotSpotGroup);

    const spotGeo = new THREE.SphereGeometry(0.072, 14, 12);
    this.geometries.push(spotGeo);
    const batSpotMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
    });
    const gloveSpotMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.96,
    });
    const padSpotMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });
    this.materials.push(batSpotMat, gloveSpotMat, padSpotMat);
    this.hotSpotBatMesh = new THREE.Mesh(spotGeo, batSpotMat);
    this.hotSpotGloveMesh = new THREE.Mesh(spotGeo, gloveSpotMat);
    this.hotSpotPadMesh = new THREE.Mesh(spotGeo, padSpotMat);
    this.hotSpotBatMesh.visible = false;
    this.hotSpotGloveMesh.visible = false;
    this.hotSpotPadMesh.visible = false;
    this.hotSpotGroup.add(this.hotSpotBatMesh, this.hotSpotGloveMesh, this.hotSpotPadMesh);
  }

  private refreshBallTrackingGeometry(): void {
    const tel = this.ballPhysics.telemetry;
    const startIdx = Math.max(0, Math.min(this.deliveryStartFrame, this.replayCount - 1));

    this.ballTrackSamples = [];
    this.ballTrackBounceSample = -1;
    this.ballTrackImpactSample = -1;
    this.ballTrackWicketSample = -1;

    let recPts = 0;
    for (let i = startIdx; i < this.replayCount && recPts < MAX_REPLAY_FRAMES; i++) {
      const f = this.replayFrames[i];
      this.recordedTrackAttr.setXYZ(recPts, f.ballPosX, f.ballPosY, f.ballPosZ);
      const sIdx = this.ballTrackSamples.length;
      this.ballTrackSamples.push({
        x: f.ballPosX,
        y: f.ballPosY,
        z: f.ballPosZ,
        phase: 'recorded',
      });
      if (f.event === 'bounce' && this.ballTrackBounceSample < 0) {
        this.ballTrackBounceSample = sIdx;
      }
      if (
        (f.event === 'pad' || f.event === 'bat' || f.event === 'glove' || f.event === 'stump') &&
        this.ballTrackImpactSample < 0
      ) {
        this.ballTrackImpactSample = sIdx;
      }
      recPts++;
      if ((tel.hitPad && f.event === 'pad') || (tel.hitStump && f.event === 'stump')) {
        break;
      }
    }
    this.recordedTrackAttr.needsUpdate = true;
    this.ballTrackRecordedEnd = recPts;

    let projPts = 0;
    const pArr = tel.projectedPoints;
    for (let i = 0; i < pArr.length && projPts < 128; i++) {
      this.projectedTrackAttr.setXYZ(projPts, pArr[i].x, pArr[i].y, pArr[i].z);
      this.ballTrackSamples.push({
        x: pArr[i].x,
        y: pArr[i].y,
        z: pArr[i].z,
        phase: 'projected',
      });
      projPts++;
    }
    this.projectedTrackAttr.needsUpdate = true;

    if (this.ballTrackImpactSample < 0 && tel.hitPad) {
      this.ballTrackImpactSample = Math.max(0, recPts - 1);
    }
    if (this.ballTrackBounceSample < 0 && tel.bouncedOnPitch && recPts > 2) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < recPts; i++) {
        const s = this.ballTrackSamples[i];
        const d = Math.hypot(s.x - tel.pitchX, s.z - tel.pitchZ) + s.y;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      this.ballTrackBounceSample = bestIdx;
    }

    const hitting = tel.wouldHitStumps || tel.hitStump;
    const trackColor = hitting ? 0xef4444 : 0x22c55e;
    this.projectedTrackMat.color.setHex(trackColor);
    this.stumpImpactMat.color.setHex(trackColor);
    this.stumpZoneMat.color.setHex(trackColor);

    if (tel.bouncedOnPitch) {
      this.pitchImpactDisc.position.set(tel.pitchX, 0.022, tel.pitchZ);
      this.pitchImpactMat.color.setHex(
        tel.pitchedOutsideLeg ? 0xf59e0b : 0x22c55e,
      );
    }

    if (tel.hitPad && tel.padImpactPos) {
      this.impactPointSphere.position.set(tel.padImpactPos.x, tel.padImpactPos.y, tel.padImpactPos.z);
    } else if (this.ballTrackImpactSample >= 0) {
      const imp = this.ballTrackSamples[this.ballTrackImpactSample];
      this.impactPointSphere.position.set(imp.x, imp.y, imp.z);
    }

    if (projPts > 0 || tel.hitStump || tel.hitPad || tel.wouldHitStumps || tel.projectedStumpY > 0) {
      this.ballTrackWicketSample = Math.max(0, this.ballTrackSamples.length - 1);
      this.stumpImpactSphere.position.set(
        tel.projectedStumpX,
        Math.max(0.05, Math.min(0.85, tel.projectedStumpY || 0.36)),
        -10.06,
      );
    }

    this.ballTrackCursor = 0;
    this.applyBallTrackingSample(0);
  }

  private applyBallTrackingSample(sampleIdx: number): void {
    const total = this.ballTrackSamples.length;
    if (total === 0) {
      this.recordedTrackLine.geometry.setDrawRange(0, 0);
      this.projectedTrackLine.geometry.setDrawRange(0, 0);
      this.pitchImpactDisc.visible = false;
      this.impactPointSphere.visible = false;
      this.stumpImpactSphere.visible = false;
      return;
    }

    const clamped = THREE.MathUtils.clamp(sampleIdx, 0, total - 1);
    const s = this.ballTrackSamples[clamped];
    this.ballMesh.position.set(s.x, s.y, s.z);

    const recCount = Math.min(clamped + 1, this.ballTrackRecordedEnd);
    this.recordedTrackLine.geometry.setDrawRange(0, recCount);

    const projCount = Math.max(0, clamped + 1 - this.ballTrackRecordedEnd);
    this.projectedTrackLine.geometry.setDrawRange(0, projCount);

    const tel = this.ballPhysics.telemetry;
    this.pitchImpactDisc.visible =
      tel.bouncedOnPitch &&
      (this.ballTrackBounceSample < 0 || clamped >= this.ballTrackBounceSample);

    this.impactPointSphere.visible =
      tel.hitPad &&
      this.ballTrackImpactSample >= 0 &&
      clamped >= this.ballTrackImpactSample;

    this.stumpImpactSphere.visible =
      this.ballTrackWicketSample >= 0 && clamped >= Math.max(0, this.ballTrackWicketSample - 1);
  }

  public replayBallTracking(): void {
    if (this.ballTrackSamples.length < 2) {
      this.refreshBallTrackingGeometry();
    }
    this.ballTrackCursor = 0;
    this.thirdReplayPaused = false;
    this.applyBallTrackingSample(0);
    this.pushHudNow();
  }

  private applySceneReviewLighting(): void {
    const isThermal =
      this.viewMode === 'third' && this.activeThirdPanel === 'hot_spot' && this.hotSpotEnabled;

    const qualityGlowScale =
      this.graphicsQuality === 'ultra'
        ? 0.68
        : this.graphicsQuality === 'high'
          ? 0.52
          : this.graphicsQuality === 'medium'
            ? 0.34
            : 0.0;

    if (isThermal) {
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.setHex(0x070a0f);
      }
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x070a0f);
        this.scene.fog.density = 0.0022;
      }
      this.hemiLight.intensity = 0.28;
      this.sunLight.intensity = 0.6;
      if (this.bounceLight) this.bounceLight.intensity = 0.1;
      this.renderer.toneMappingExposure = 0.78;
      for (let i = 0; i < this.floodlightGlowMats.length; i++) {
        this.floodlightGlowMats[i].opacity = 0.05;
      }
    } else {
      const tod = this.matchConfig.timeOfDay;
      const weatherSpec = getWeatherById(this.matchConfig.weatherCondition);
      const cloudy =
        this.matchConfig.weatherCondition === 'overcast' ||
        this.matchConfig.weatherCondition === 'humid';

      let topHex = 0x2262a8;
      let midHex = 0x76b2e3;
      let horHex = 0xcce2f2;
      let bgHex = 0x9ac9ea;
      let fogHex = 0xb7d9ee;
      let baseFogDensity = 0.0022;
      let hemiSkyHex = 0xaad7ff;
      let hemiGroundHex = 0x265e2d;
      let hemiIntensity = 0.96;
      let sunColorHex = 0xfff1d4;
      let sunIntensity = 2.45;
      let bounceIntensity = 0.32;
      let exposure = 1.08;
      let glowTimeScale = 0.32;
      let sunX = 34;
      let sunY = 48;
      let sunZ = 24;

      if (tod === 'day' && cloudy) {
        topHex = 0x4b6884;
        midHex = 0x829bb3;
        horHex = 0xbfc8d2;
        bgHex = 0x8fa7bd;
        fogHex = 0xb2c1cf;
        hemiSkyHex = 0xb5c6d6;
        hemiIntensity = 0.92;
        sunColorHex = 0xeff3f8;
        sunIntensity = 1.92;
        exposure = 1.02;
        glowTimeScale = 0.5;
      } else if (tod === 'twilight') {
        topHex = 0x162447;
        midHex = cloudy ? 0x574c6b : 0x6b4f78;
        horHex = cloudy ? 0xb57b65 : 0xf29f67;
        bgHex = 0x2b2d4e;
        fogHex = 0x6b5368;
        baseFogDensity = 0.0027;
        hemiSkyHex = 0x9b82b8;
        hemiGroundHex = 0x1d3b28;
        hemiIntensity = 0.8;
        sunColorHex = 0xffad66;
        sunIntensity = 1.68;
        bounceIntensity = 0.26;
        exposure = 1.05;
        glowTimeScale = 0.88;
        sunX = -46;
        sunY = 17;
        sunZ = -22;
      } else if (tod === 'night') {
        topHex = 0x050b18;
        midHex = 0x0d1b36;
        horHex = 0x182c4f;
        bgHex = 0x070f20;
        fogHex = 0x0c172c;
        baseFogDensity = 0.0025;
        hemiSkyHex = 0x6382b8;
        hemiGroundHex = 0x1b3a24;
        hemiIntensity = 0.78;
        sunColorHex = 0xf2f7ff;
        sunIntensity = 2.02;
        bounceIntensity = 0.4;
        exposure = 1.15;
        glowTimeScale = 1.0;
        sunX = 28;
        sunY = 44;
        sunZ = 22;
      }

      if (this.skyMat) {
        this.skyMat.uniforms.uTopColor.value.setHex(topHex);
        this.skyMat.uniforms.uMidColor.value.setHex(midHex);
        this.skyMat.uniforms.uHorizonColor.value.setHex(horHex);
        this.skyMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();
      }

      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.setHex(bgHex);
      }
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(fogHex);
        this.scene.fog.density = baseFogDensity * weatherSpec.fogDensityScale;
      }
      this.hemiLight.color.setHex(hemiSkyHex);
      this.hemiLight.groundColor.setHex(hemiGroundHex);
      this.hemiLight.intensity = hemiIntensity;
      this.sunLight.color.setHex(sunColorHex);
      this.sunLight.position.set(sunX, sunY, sunZ);
      this.sunLight.intensity = sunIntensity;
      if (this.bounceLight) this.bounceLight.intensity = bounceIntensity;
      this.renderer.toneMappingExposure = exposure;

      const finalGlowOpacity = qualityGlowScale * glowTimeScale;
      for (let i = 0; i < this.floodlightGlowMats.length; i++) {
        this.floodlightGlowMats[i].opacity = finalGlowOpacity;
      }
    }

    const isBallTrackingOnly =
      this.viewMode === 'third' &&
      this.activeThirdPanel === 'ball_tracking' &&
      this.ballTrackingEnabled;

    // Hide ALL player models when Ball Tracking view is active; restore immediately on exit
    const playersVisible = !isBallTrackingOnly;
    this.batsman.root.visible = playersVisible;
    this.nonStriker.root.visible = playersVisible;
    this.bowler.root.visible = playersVisible;
    this.keeper.root.visible = playersVisible;
    this.umpire.root.visible = playersVisible;
    this.legUmpire.root.visible = playersVisible;
    for (let i = 0; i < this.fielders.length; i++) {
      this.fielders[i].rig.root.visible = playersVisible;
    }

    this.ballTrackGroup.visible = isBallTrackingOnly && this.replayCount > 0;
    this.hotSpotGroup.visible = isThermal;
  }

  private updateHotSpotVisibilityForFrame(frameIdx: number): void {
    if (
      this.viewMode !== 'third' ||
      this.activeThirdPanel !== 'hot_spot' ||
      !this.hotSpotEnabled
    ) {
      this.hotSpotBatMesh.visible = false;
      this.hotSpotGloveMesh.visible = false;
      this.hotSpotPadMesh.visible = false;
      return;
    }
    this.batsman.root.updateMatrixWorld(true);
    const tel = this.ballPhysics.telemetry;
    const batMarker = this.replayMarkers.find((m) => m.type === 'bat');
    const gloveMarker = this.replayMarkers.find((m) => m.type === 'glove');
    const padMarker = this.replayMarkers.find((m) => m.type === 'pad');

    if (
      tel.hitBat &&
      tel.batImpactPos &&
      this.batsman.batGroup &&
      (!batMarker || frameIdx >= batMarker.frame)
    ) {
      _tmpVec.copy(this.batLocalImpact).applyMatrix4(this.batsman.batGroup.matrixWorld);
      this.hotSpotBatMesh.position.copy(_tmpVec);
      this.hotSpotBatMesh.visible = true;
    } else {
      this.hotSpotBatMesh.visible = false;
    }

    if (tel.hitGlove && tel.gloveImpactPos && (!gloveMarker || frameIdx >= gloveMarker.frame)) {
      const pivot = this.gloveImpactIsRight
        ? this.batsman.rightForearmPivot
        : this.batsman.leftForearmPivot;
      _tmpVec.copy(this.gloveLocalImpact).applyMatrix4(pivot.matrixWorld);
      this.hotSpotGloveMesh.position.copy(_tmpVec);
      this.hotSpotGloveMesh.visible = true;
    } else {
      this.hotSpotGloveMesh.visible = false;
    }

    if (tel.hitPad && tel.padImpactPos && (!padMarker || frameIdx >= padMarker.frame)) {
      const shinPivot = this.padImpactIsRight
        ? this.batsman.rightShinPivot
        : this.batsman.leftShinPivot;
      _tmpVec.copy(this.padLocalImpact).applyMatrix4(shinPivot.matrixWorld);
      this.hotSpotPadMesh.position.copy(_tmpVec);
      this.hotSpotPadMesh.visible = true;
    } else {
      this.hotSpotPadMesh.visible = false;
    }
  }

  public setUmpireViewMode(mode: UmpireViewMode): void {
    if (this.viewMode === mode) return;
    this.autoNextBallTimer = -1;
    this.viewMode = mode;
    this.reviewCamYawOffset = 0;
    this.reviewCamPitchOffset = 0;
    this.reviewCamDistOffset = 0;

    if (mode === 'first') {
      this.liveCameraPreset = null;
      this.isReplaying = false;
      this.thirdReplayPaused = false;
      this.ballTrackingEnabled = false;
      this.hotSpotEnabled = false;
      this.ultraEdgeEnabled = false;
      this.activeThirdPanel = 'view';
      if (this.replayCount > 0) {
        this.applyReplayFrame(this.replayFrames[this.replayCount - 1], this.replayCount - 1);
      }
      this.bowlingState = 'idle';
      this.applySceneReviewLighting();
      this.pushHudNow();
      return;
    }

    const tel = this.ballPhysics.telemetry;
    const isRunOutCheck = tel.runOutAttempted || this.activeAppeal === 'RUN_OUT';
    if (this.replayCount >= 10) {
      this.isReplaying = true;
      const stumpMarker = isRunOutCheck
        ? this.replayMarkers.find((m) => m.type === 'stump')
        : undefined;
      const impactMarker = this.replayMarkers.find(
        (m) =>
          m.type === 'pad' ||
          m.type === 'bat' ||
          m.type === 'glove' ||
          m.type === 'stump' ||
          m.type === 'catch' ||
          m.type === 'stumping' ||
          m.type === 'short_run' ||
          m.type === 'boundary',
      );
      const startAt = stumpMarker
        ? Math.max(0, stumpMarker.frame - 75)
        : Math.max(
            0,
            this.deliveryStartFrame > 0
              ? this.deliveryStartFrame
              : impactMarker
                ? Math.max(0, impactMarker.frame - 35)
                : 0,
          );
      this.replayCursor = startAt;
      this.lastReplayEventIdx = startAt - 1;
      this.thirdReplayPaused = false;
      this.applyReplayFrame(this.replayFrames[startAt], startAt);
    }

    if (mode === 'third') {
      this.umpireTvSignalTimer = 1.15;
      this.activeThirdPanel = 'view';
      this.thirdReplaySpeed = 0.25;
      this.hotSpotZoom = 1;
      this.ultraEdgeLeftZoom = 1;
      this.ultraEdgeRightZoom = 1;
      this.ballTrackZoom = 1;
      this.ballTrackingEnabled = false;
      this.hotSpotEnabled = false;
      this.ultraEdgeEnabled = false;
      if (this.liveCameraPreset) {
        this.thirdCamAngle = this.liveCameraPreset;
      } else if (
        tel.caughtInField ||
        tel.crossedBoundary ||
        this.activeAppeal === 'CAUGHT' ||
        this.activeAppeal === 'BOUNDARY'
      ) {
        this.thirdCamAngle = 'boundary_catch';
      } else if (
        tel.runOutAttempted ||
        tel.stumpedByKeeper ||
        this.shortRunDetected ||
        this.activeAppeal === 'RUN_OUT' ||
        this.activeAppeal === 'STUMPING' ||
        this.activeAppeal === 'SHORT_RUN'
      ) {
        this.thirdCamAngle = 'side_on';
      } else {
        this.thirdCamAngle = 'front_on';
      }
      this.refreshBallTrackingGeometry();
    } else {
      this.ballTrackingEnabled = false;
      this.hotSpotEnabled = false;
      this.ultraEdgeEnabled = false;
    }

    if (
      !this.decisionScoredForBall &&
      (mode === 'third' || this.isReviewableIncidentActive())
    ) {
      this.giantScreenMode = 'pending';
      this.giantScreenAnimTime = 0;
      this.giantScreenHoldTimer = 0;
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    }

    this.applySceneReviewLighting();
    this.pushHudNow();
  }

  public setLiveCameraPreset(angle: ThirdUmpireCamAngle | null): void {
    this.liveCameraPreset = angle;
    this.reviewCamYawOffset = 0;
    this.reviewCamPitchOffset = 0;
    this.reviewCamDistOffset = 0;
    if (angle && this.viewMode === 'third') {
      this.thirdCamAngle = angle;
    }
    this.pushHudNow();
  }

  public openDrsPanel(panel: ThirdUmpirePanel): void {
    if (this.viewMode !== 'third') {
      this.setUmpireViewMode('third');
    }
    this.setThirdPanel(panel);
  }

  public setThirdCamAngle(angle: ThirdUmpireCamAngle): void {
    this.thirdCamAngle = angle;
    this.liveCameraPreset = angle;
    this.reviewCamYawOffset = 0;
    this.reviewCamPitchOffset = 0;
    this.reviewCamDistOffset = 0;
    this.pushHudNow();
  }

  public setThirdPanel(panel: ThirdUmpirePanel): void {
    this.activeThirdPanel = panel;
    this.ballTrackingEnabled = panel === 'ball_tracking';
    this.hotSpotEnabled = panel === 'hot_spot';
    this.ultraEdgeEnabled = panel === 'ultra_edge';
    if (panel !== 'hot_spot') {
      this.hotSpotZoom = 1;
    }
    if (panel === 'ball_tracking') {
      this.refreshBallTrackingGeometry();
      this.thirdReplayPaused = false;
    } else {
      if (
        panel === 'ultra_edge' &&
        this.replayCount > 2 &&
        this.thirdReplayPaused &&
        Math.floor(this.replayCursor) >= this.replayCount - 2
      ) {
        const contactMarker = this.replayMarkers.find(
          (m) => m.type === 'bat' || m.type === 'glove' || m.type === 'pad' || m.type === 'stump',
        );
        this.replayCursor = Math.max(
          0,
          contactMarker ? Math.max(this.deliveryStartFrame, contactMarker.frame - 24) : this.deliveryStartFrame,
        );
        this.thirdReplayPaused = false;
      }
      const idx = THREE.MathUtils.clamp(
        Math.floor(this.replayCursor),
        0,
        Math.max(0, this.replayCount - 1),
      );
      if (this.replayCount > 0) {
        this.applyReplayFrame(this.replayFrames[idx], idx);
      }
    }
    this.applySceneReviewLighting();
    if (panel === 'hot_spot') {
      this.updateHotSpotVisibilityForFrame(Math.floor(this.replayCursor));
    }
    this.pushHudNow();
  }

  public setHotSpotZoom(zoom: number): void {
    this.hotSpotZoom = THREE.MathUtils.clamp(zoom, 1, 3);
    this.pushHudNow();
  }

  public setSoftSignal(sig: 'OUT' | 'NOT_OUT'): void {
    this.softSignal = sig;
    if (this.giantScreenMode === 'pending') {
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    }
    this.pushHudNow();
  }

  public submitThirdVerdict(verdict: ThirdUmpireVerdict): void {
    if (verdict === 'STANDS') {
      this.submitDecision(this.softSignal);
    } else {
      this.submitDecision(verdict);
    }
  }

  public setThirdReplaySpeed(speed: number): void {
    this.thirdReplaySpeed = speed;
    this.pushHudNow();
  }

  public toggleThirdReplayPaused(): void {
    if (this.viewMode === 'third' && this.activeThirdPanel === 'ball_tracking') {
      const total = this.ballTrackSamples.length;
      if (total < 2) return;
      this.thirdReplayPaused = !this.thirdReplayPaused;
      if (!this.thirdReplayPaused && Math.floor(this.ballTrackCursor) >= total - 1) {
        this.ballTrackCursor = 0;
        this.applyBallTrackingSample(0);
      }
      this.pushHudNow();
      return;
    }
    if (this.replayCount < 2) return;
    this.thirdReplayPaused = !this.thirdReplayPaused;
    if (!this.thirdReplayPaused && Math.floor(this.replayCursor) >= this.replayCount - 1) {
      this.replayCursor = Math.max(0, this.deliveryStartFrame);
      this.lastReplayEventIdx = this.replayCursor - 1;
    }
    this.pushHudNow();
  }

  public stepReplayFrame(deltaFrames: number): void {
    if (this.viewMode === 'third' && this.activeThirdPanel === 'ball_tracking') {
      const total = this.ballTrackSamples.length;
      if (total < 2) return;
      this.thirdReplayPaused = true;
      const nextIdx = THREE.MathUtils.clamp(
        Math.round(this.ballTrackCursor) + deltaFrames,
        0,
        total - 1,
      );
      this.ballTrackCursor = nextIdx;
      this.applyBallTrackingSample(nextIdx);
      this.pushHudNow();
      return;
    }
    if (this.replayCount < 2) return;
    this.isReplaying = true;
    this.thirdReplayPaused = true;
    const nextIdx = THREE.MathUtils.clamp(
      Math.round(this.replayCursor) + deltaFrames,
      0,
      this.replayCount - 1,
    );
    this.replayCursor = nextIdx;
    this.applyReplayFrame(this.replayFrames[nextIdx], nextIdx);
    this.pushHudNow();
  }

  public seekReplayFrame(frameIndex: number): void {
    if (this.viewMode === 'third' && this.activeThirdPanel === 'ball_tracking') {
      const total = this.ballTrackSamples.length;
      if (total < 2) return;
      const clamped = THREE.MathUtils.clamp(Math.round(frameIndex), 0, total - 1);
      this.ballTrackCursor = clamped;
      this.applyBallTrackingSample(clamped);
      this.pushHudNow();
      return;
    }
    if (this.replayCount < 2) return;
    this.isReplaying = true;
    const clamped = THREE.MathUtils.clamp(Math.round(frameIndex), 0, this.replayCount - 1);
    this.replayCursor = clamped;
    this.lastReplayEventIdx = clamped - 1;
    this.applyReplayFrame(this.replayFrames[clamped], clamped);
    this.pushHudNow();
  }

  public setUltraEdgeEnabled(enabled: boolean): void {
    this.ultraEdgeEnabled = enabled;
    this.pushHudNow();
  }

  public setHotSpotEnabled(enabled: boolean): void {
    this.hotSpotEnabled = enabled;
    if (!enabled) this.hotSpotZoom = 1;
    this.applySceneReviewLighting();
    this.updateHotSpotVisibilityForFrame(Math.floor(this.replayCursor));
    this.pushHudNow();
  }

  public setBallTrackingEnabled(enabled: boolean): void {
    this.ballTrackingEnabled = enabled;
    if (enabled) {
      this.refreshBallTrackingGeometry();
    }
    this.applySceneReviewLighting();
    this.pushHudNow();
  }

  public startReplay(): void {
    if (this.replayCount < 10) return;
    if (this.isReplaying) {
      this.stopReplay();
      return;
    }
    this.isReplaying = true;
    this.thirdReplayPaused = false;
    this.replayCursor = Math.max(0, this.deliveryStartFrame);
    this.lastReplayEventIdx = this.replayCursor - 1;
    this.lastOutcome = 'REPLAY';
    if (this.isReviewableIncidentActive() && !this.decisionScoredForBall) {
      this.giantScreenMode = 'pending';
      this.giantScreenAnimTime = 0;
      this.giantScreenHoldTimer = 0;
      this.giantScreenDirty = true;
      this.syncGiantScreen(true);
    }
    this.pushHudNow();
  }

  public stopReplay(): void {
    if (!this.isReplaying) return;
    this.isReplaying = false;
    this.thirdReplayPaused = false;
    if (this.replayCount > 0) {
      this.applyReplayFrame(this.replayFrames[this.replayCount - 1], this.replayCount - 1);
    }
    this.bowlingState = 'idle';
    this.bowler.root.position.set(-0.34, 0.015, 21.5);
    this.bowler.root.rotation.y = Math.PI - 0.032;
    this.ballPhysics.active = false;
    if (
      this.phase === 'playing' &&
      this.viewMode === 'first' &&
      !this.decisionPending &&
      !this.inningsBreak &&
      !this.matchConcluded &&
      this.decisionScoredForBall &&
      this.autoNextBallTimer <= 0
    ) {
      this.autoNextBallTimer = 0.65;
    }
    this.pushHudNow();
  }

  public resetUmpireAndCamera(): void {
    this.viewMode = 'first';
    this.liveCameraPreset = null;
    this.isReplaying = false;
    this.thirdReplayPaused = false;
    this.applySceneReviewLighting();
    this.umpirePos.set(0, 0, 11.9);
    this.umpireHeading = Math.PI;
    this.umpire.root.position.copy(this.umpirePos);
    this.umpire.root.rotation.y = this.umpireHeading;
    this.targetCamYaw = 0;
    this.targetCamPitch = this.cameraPerspective === 'fpp' ? -0.045 : 0.28;
    this.targetCamDistance = 4.6;
    this.reviewCamYawOffset = 0;
    this.reviewCamPitchOffset = 0;
    this.reviewCamDistOffset = 0;
    this.pushHudNow();
  }

  public resetMatchScore(): void {
    this.inningsBreak = false;
    this.matchConcluded = false;
    this.autoNextBallTimer = -1;
    this.deliveryIndex = 0;
    this.replayCount = 0;
    this.replayCursor = 0;
    this.deliveryStartFrame = 0;
    this.replayMarkers = [];
    this.pendingReplayEvent = null;
    this.ballTrackSamples = [];
    this.activeDecisionBanner = null;
    this.activeDecisionDetail = null;
    this.decisionBannerTimer = 0;
    this.umpireSignal = null;
    this.umpireSignalTimer = 0;
    this.teamAppealAnimTimer = 0;

    this.score = createScoreFromConfig(this.matchConfig);
    this.roster = createRosterFromConfig(this.matchConfig);
    const openBowler = this.roster.bowlers[0];
    this.bowlingType = openBowler.bowlingType;
    this.bowlingSpeedKmh = openBowler.defaultKmh;
    this.applyTeamKitsForInnings(1);
    this.refreshFieldPlacements(true);
    this.viewMode = 'first';
    this.liveCameraPreset = null;
    this.applySceneReviewLighting();
    this.resetBowlingToReady();
    this.giantScreenMode = 'live';
    this.giantScreenHoldTimer = 0;
    this.giantScreenDirty = true;
    englishCommentary.stopActiveAudio();
    this.syncGiantScreen(true);
    this.pushHudNow();
  }

  private getCurrentPowerplayInfo(): PowerplayPhaseInfo {
    let outsideCount = 0;
    for (let i = 0; i < this.fielders.length; i++) {
      if (!isInsideThirtyYardCircle(this.fielders[i].homeX, this.fielders[i].homeZ)) {
        outsideCount += 1;
      }
    }
    return computePowerplayPhase(
      this.score.totalOvers,
      this.score.balls,
      this.matchConfig.mode === 'practice',
      outsideCount,
    );
  }

  private refreshFieldPlacements(snapIdleFielders = true): void {
    if (this.fielders.length === 0) return;
    const phase = computePowerplayPhase(
      this.score.totalOvers,
      this.score.balls,
      this.matchConfig.mode === 'practice',
    );
    const { coords } = computeDynamicFieldPlacements({
      phase,
      bowlingType: this.bowlingType,
      pitchCondition: this.matchConfig.pitchCondition,
      boundaryRx: this.boundaryRx,
      boundaryRz: this.boundaryRz,
    });
    for (let i = 0; i < this.fielders.length && i < coords.length; i++) {
      const f = this.fielders[i];
      const [fx, fz] = coords[i];
      const rotY = Math.atan2(0 - fx, -8.84 - fz);
      f.homeX = fx;
      f.homeZ = fz;
      f.baseRotY = rotY;
      if (snapIdleFielders && f.state === 'idle') {
        f.posX = fx;
        f.posZ = fz;
        f.rotY = rotY;
        f.rig.root.position.set(fx, 0, fz);
        f.rig.root.rotation.y = rotY;
      }
    }
  }

  private resetFieldersToHome(): void {
    for (let i = 0; i < this.fielders.length; i++) {
      const f = this.fielders[i];
      f.posX = f.homeX;
      f.posZ = f.homeZ;
      f.rotY = f.baseRotY;
      f.state = 'idle';
      f.runCycle = 0;
      f.throwTimer = 0;
      f.diveTimer = 0;
      f.diveDirX = 0;
      f.diveDirZ = 0;
      f.fumbledThisBall = false;
      f.rig.root.position.set(f.homeX, 0, f.homeZ);
      f.rig.root.rotation.y = f.baseRotY;
      f.rig.bodyPivot.position.y = 0;
      f.rig.torso.rotation.set(0, 0, 0);
      f.rig.leftLegPivot.rotation.set(0, 0, 0);
      f.rig.rightLegPivot.rotation.set(0, 0, 0);
      f.rig.leftShinPivot.rotation.x = 0.05;
      f.rig.rightShinPivot.rotation.x = 0.05;
      f.rig.leftArmPivot.rotation.set(0, 0, 0);
      f.rig.rightArmPivot.rotation.set(0, 0, 0);
      f.rig.leftForearmPivot.rotation.x = -0.35;
      f.rig.rightForearmPivot.rotation.x = -0.35;
    }
    this.activeChaserIdx = -1;
  }

  private resetBatsmanStance(): void {
    this.batsmanX = 0.24;
    this.batsman.root.position.set(this.batsmanX, 0.015, this.batsmanZ);
    this.batsman.root.rotation.y = -Math.PI * 0.46;
    this.batsman.bodyPivot.position.y = -0.06;
    this.batsman.torso.rotation.set(0, 0, 0);
    this.batsman.headPivot.rotation.y = Math.PI * 0.42;
    this.batsman.leftLegPivot.rotation.set(-0.18, 0, 0);
    this.batsman.rightLegPivot.rotation.set(-0.18, 0, 0);
    this.batsman.leftShinPivot.rotation.x = 0.28;
    this.batsman.rightShinPivot.rotation.x = 0.28;
    this.batsman.leftArmPivot.rotation.set(-0.28, 0, 0.24);
    this.batsman.rightArmPivot.rotation.set(-0.26, 0, -0.15);
    this.batsman.leftForearmPivot.rotation.x = -0.58;
    this.batsman.rightForearmPivot.rotation.x = -0.52;
    if (this.batsman.batGroup) {
      this.batsman.batGroup.rotation.set(0, Math.PI * 0.5, 0);
    }

    this.nonStriker.root.position.set(0.85, 0.015, this.nonStrikerZ);
    this.nonStriker.root.rotation.y = Math.PI;
    this.nonStriker.bodyPivot.position.y = 0;
    this.nonStriker.torso.rotation.set(0, 0, 0);
    this.nonStriker.leftLegPivot.rotation.x = 0;
    this.nonStriker.rightLegPivot.rotation.x = 0;
    this.nonStriker.leftShinPivot.rotation.x = 0.1;
    this.nonStriker.rightShinPivot.rotation.x = 0.1;
    this.nonStriker.leftArmPivot.rotation.x = -0.32;
    this.nonStriker.rightArmPivot.rotation.x = -0.32;
    this.nonStriker.leftForearmPivot.rotation.x = -0.65;
    this.nonStriker.rightForearmPivot.rotation.x = -0.65;
  }

  private getDefaultKeeperZ(): number {
    return this.bowlingType === 'off_spin' || this.bowlingType === 'leg_spin'
      ? -11.35
      : -12.85;
  }

  private resetBowlingToReady(): void {
    this.isReplaying = false;
    this.thirdReplayPaused = false;
    this.autoNextBallTimer = -1;
    this.bowlingState = 'idle';
    this.deliveryPhase = 'idle';
    this.actionTimer = 0;
    this.releasedThisBall = false;
    this.bowlerStepSign = 1;
    this.ballPhysics.active = false;
    this.ballPhysics.resetWickets();
    this.syncWicketMeshes();

    this.bowler.root.position.set(-0.34, 0.015, 21.5);
    this.bowler.root.rotation.y = Math.PI - 0.032;
    this.bowler.leftArmPivot.rotation.set(0, 0, 0);
    this.bowler.rightArmPivot.rotation.set(0, 0, 0);
    this.bowler.leftForearmPivot.rotation.set(-0.3, 0, 0);
    this.bowler.rightForearmPivot.rotation.set(-0.3, 0, 0);
    this.bowler.leftLegPivot.rotation.set(0, 0, 0);
    this.bowler.rightLegPivot.rotation.set(0, 0, 0);
    this.bowler.leftShinPivot.rotation.set(0, 0, 0);
    this.bowler.rightShinPivot.rotation.set(0, 0, 0);
    this.bowler.bodyPivot.position.y = 0;

    this.batsmanZ = -8.84;
    this.nonStrikerZ = 8.84;
    this.strikerAtNorth = true;
    this.isRunning = false;
    this.strikerDiving = false;
    this.nonStrikerDiving = false;
    this.strikerTargetEnd = 'south';
    this.nonStrikerTargetEnd = 'north';
    this.strikerRetreating = false;
    this.nonStrikerRetreating = false;
    this.runOutVictimIdx = null;
    this.hasPredictedIntercept = false;
    this.runTargetTotal = 0;
    this.runsCompletedOnBall = 0;
    this.runningPhaseCycle = 0;
    this.ballCollectedByFielder = false;
    this.deliverySettleTimer = 0;
    this.ballReachedKeeperTime = -1;
    this.keeperX = 0;
    this.keeperZ = this.getDefaultKeeperZ();
    this.keeperStumpingTimer = 0;
    this.keeperActionState = 'ready';
    this.keeperActionTimer = 0;
    this.keeperDiveDir = 0;
    this.keeper.torso.rotation.z = 0;
    this.keeper.root.position.set(this.keeperX, 0, this.keeperZ);

    this.resetBatsmanStance();
    this.resetFieldersToHome();

    this.shotTriggeredForBall = false;
    this.hitWicketTriggeredForBall = false;
    this.currentShotPlan = null;
    this.batsmanSwinging = false;
    this.batDisabledForDelivery = false;
    this.missedShotTimer = 0;
    this.shotProgress = 0;
    this.lastShotType = null;
    this.runOutThrowLaunched = false;
    this.activeAppeal = 'NONE';
    this.appealMessage = '';
    this.decisionPending = false;
    this.suggestedDecision = null;
    this.suggestedHint = '';
    this.decisionScoredForBall = false;
    this.autoCreditedBatRuns = 0;
    this.ballCountedOnScoreboard = false;
    this.penaltyAwardedForBall = false;
    this.deliveryStrikerIdx = this.roster.strikerIdx;
    this.deliveryNonStrikerIdx = this.roster.nonStrikerIdx;
    this.legUmpireSignal = 'NONE';
    this.legUmpireSignalTimer = 0;
    this.legObservation = {
      signal: 'NONE',
      headline: '',
      detail: '',
      recommendsThirdUmpire: false,
      incidentKind: 'NONE',
    };
    this.shortRunDetected = false;
    this.shortRunCount = 0;
    this.shortRunEnd = null;
    this.shortRunMarginMeters = 0;
    this.currentTurnShortTarget = null;
    this.shortRunReplayMarked = false;
    this.sixCommentaryPlayedForBall = false;
    this.insideEdgeCommentaryPlayedForBall = false;
    this.umpireTvSignalTimer = 0;
    this.lastOutcome = 'READY';
    this.giantScreenMode = 'live';
    this.giantScreenHoldTimer = 0;
    this.giantScreenDirty = true;
    this.syncGiantScreen(true);
  }

  private startNewDelivery(): void {
    this.isReplaying = false;
    this.thirdReplayPaused = false;
    this.autoNextBallTimer = -1;
    this.hotSpotEnabled = false;
    this.ballTrackingEnabled = false;
    this.ultraEdgeEnabled = false;
    this.activeThirdPanel = 'view';
    this.hotSpotZoom = 1;
    this.ultraEdgeLeftZoom = 1;
    this.ultraEdgeRightZoom = 1;
    this.ballTrackZoom = 1;
    this.challengedThisBall = false;
    this.drsChallengeActive = false;
    this.sixCommentaryPlayedForBall = false;
    this.insideEdgeCommentaryPlayedForBall = false;
    this.bowlingState = 'runup';
    this.deliveryPhase = 'bowling';
    this.actionTimer = 0;
    this.releasedThisBall = false;
    this.bowlerStepSign = 1;
    this.shotTriggeredForBall = false;
    this.hitWicketTriggeredForBall = false;
    this.currentShotPlan = null;
    this.batsmanSwinging = false;
    this.batDisabledForDelivery = false;
    this.missedShotTimer = 0;
    this.shotProgress = 0;
    this.lastShotType = null;
    this.runOutThrowLaunched = false;
    this.appealTriggeredForBall = false;
    this.decisionPending = false;
    this.suggestedDecision = null;
    this.suggestedHint = '';
    this.decisionScoredForBall = false;
    this.autoCreditedBatRuns = 0;
    this.ballCountedOnScoreboard = false;
    this.penaltyAwardedForBall = false;
    this.deliveryStrikerIdx = this.roster.strikerIdx;
    this.deliveryNonStrikerIdx = this.roster.nonStrikerIdx;
    this.activeAppeal = 'NONE';
    this.appealMessage = '';
    this.legUmpireSignal = 'NONE';
    this.legUmpireSignalTimer = 0;
    this.legObservation = {
      signal: 'NONE',
      headline: '',
      detail: '',
      recommendsThirdUmpire: false,
      incidentKind: 'NONE',
    };
    this.shortRunDetected = false;
    this.shortRunCount = 0;
    this.shortRunEnd = null;
    this.shortRunMarginMeters = 0;
    this.currentTurnShortTarget = null;
    this.shortRunReplayMarked = false;
    this.umpireTvSignalTimer = 0;
    this.batsmanZ = -8.84;
    this.nonStrikerZ = 8.84;
    this.strikerAtNorth = true;
    this.isRunning = false;
    this.strikerDiving = false;
    this.nonStrikerDiving = false;
    this.strikerTargetEnd = 'south';
    this.nonStrikerTargetEnd = 'north';
    this.strikerRetreating = false;
    this.nonStrikerRetreating = false;
    this.runOutVictimIdx = null;
    this.hasPredictedIntercept = false;
    this.runTargetTotal = 0;
    this.runsCompletedOnBall = 0;
    this.runningPhaseCycle = 0;
    this.ballCollectedByFielder = false;
    this.deliverySettleTimer = 0;
    this.ballReachedKeeperTime = -1;
    this.keeperX = 0;
    this.keeperZ = this.getDefaultKeeperZ();
    this.keeperStumpingTimer = 0;
    this.keeperActionState = 'ready';
    this.keeperActionTimer = 0;
    this.keeperDiveDir = 0;
    this.keeper.torso.rotation.z = 0;
    this.keeper.root.position.set(this.keeperX, 0, this.keeperZ);

    this.resetBatsmanStance();
    this.refreshFieldPlacements(false);
    for (let i = 0; i < this.fielders.length; i++) {
      this.fielders[i].fumbledThisBall = false;
      this.fielders[i].diveTimer = 0;
      this.fielders[i].throwTimer = 0;
    }
    this.activeChaserIdx = -1;
    this.applySceneReviewLighting();

    this.deliveryIndex += 1;
    const isPace = this.bowlingType === 'fast' || this.bowlingType === 'medium';
    const totalMatchBalls = Math.max(6, this.score.totalOvers * 6);
    const remBalls = Math.max(1, totalMatchBalls - this.score.balls);
    const reqRrr =
      this.score.innings === 2 && this.score.targetRuns !== null
        ? (Math.max(0, this.score.targetRuns - this.score.runs) / remBalls) * 6
        : 6.5;
    const ppPhase = this.getCurrentPowerplayInfo();
    const isUrgentDeath =
      reqRrr >= 9.0 || ppPhase.stageId === 'DEATH' || ppPhase.stageId === 'P3';
    const isPowerplay = ppPhase.stageId === 'P1';
    const activeBowler = this.roster.bowlers[this.roster.bowlerIdx];
    const baseKmh = activeBowler?.defaultKmh ?? BOWLING_SPECS[this.bowlingType].defaultKmh;

    // AI selects intelligent delivery variation & speed
    const vr = Math.random();
    if (!isPace) {
      this.deliveryVariationMode = vr < 0.28 ? 'slower' : 'spin';
      this.bowlingSpeedKmh =
        this.deliveryVariationMode === 'slower'
          ? Math.round(THREE.MathUtils.clamp(baseKmh - 7 + (Math.random() * 4 - 2), 72, 82))
          : Math.round(THREE.MathUtils.clamp(baseKmh + (Math.random() * 6 - 3), 78, 92));
    } else if (isUrgentDeath) {
      this.deliveryVariationMode =
        vr < 0.3
          ? 'yorker'
          : vr < 0.54
            ? 'slower'
            : vr < 0.72
              ? 'bouncer'
              : vr < 0.88
                ? 'fast'
                : 'swing';
    } else if (
      isPowerplay ||
      this.matchConfig.weatherCondition === 'overcast' ||
      this.matchConfig.pitchCondition === 'green'
    ) {
      this.deliveryVariationMode =
        vr < 0.4
          ? 'swing'
          : vr < 0.74
            ? 'fast'
            : vr < 0.86
              ? 'bouncer'
              : vr < 0.94
                ? 'yorker'
                : 'slower';
    } else {
      this.deliveryVariationMode =
        vr < 0.27
          ? 'fast'
          : vr < 0.5
            ? 'swing'
            : vr < 0.7
              ? 'slower'
              : vr < 0.86
                ? 'bouncer'
                : 'yorker';
    }

    if (isPace) {
      if (this.deliveryVariationMode === 'slower') {
        this.bowlingSpeedKmh = Math.round(
          THREE.MathUtils.clamp(baseKmh * 0.81 + (Math.random() * 6 - 3), 108, 123),
        );
      } else if (this.deliveryVariationMode === 'bouncer') {
        this.bowlingSpeedKmh = Math.round(
          THREE.MathUtils.clamp(baseKmh + 3 + Math.random() * 5, 128, 152),
        );
      } else if (this.deliveryVariationMode === 'swing') {
        this.bowlingSpeedKmh = Math.round(
          THREE.MathUtils.clamp(baseKmh - 3 + (Math.random() * 6 - 3), 120, 144),
        );
      } else {
        this.bowlingSpeedKmh = Math.round(
          THREE.MathUtils.clamp(baseKmh + (Math.random() * 6 - 2), 124, 152),
        );
      }
    }

    this.deliveryOverstep = isPace && Math.random() < (isUrgentDeath ? 0.06 : 0.04);
    this.deliveryWide = !this.deliveryOverstep && Math.random() < (isUrgentDeath ? 0.065 : 0.045);
    this.deliveryLineVariation =
      this.deliveryVariationMode === 'yorker'
        ? (Math.random() * 2 - 1) * 0.42
        : this.deliveryVariationMode === 'bouncer'
          ? (Math.random() * 2 - 1) * 0.55
          : (Math.random() * 2 - 1) * 0.85;

    this.ballPhysics.active = false;
    this.ballPhysics.resetWickets();
    this.syncWicketMeshes();

    this.replayCount = 0;
    this.deliveryStartFrame = 0;
    this.replayMarkers = [];
    this.recordAccum = 0;
    this.pendingReplayEvent = null;

    this.lastOutcome = 'RUN-UP';
    this.giantScreenMode = 'live';
    this.giantScreenHoldTimer = 0;
    this.giantScreenDirty = true;
    this.syncGiantScreen(true);
  }

  private updateCameraImmediate(): void {
    this.currentCamTarget.set(this.umpirePos.x, 1.48, this.umpirePos.z);
    const cosP = Math.cos(this.camPitch);
    this.currentCamPos.set(
      this.currentCamTarget.x + Math.sin(this.camYaw) * cosP * this.camDistance,
      this.currentCamTarget.y + Math.sin(this.camPitch) * this.camDistance,
      this.currentCamTarget.z + Math.cos(this.camYaw) * cosP * this.camDistance,
    );
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamTarget);
  }

  private updateUmpire(dt: number): void {
    if (this.umpireSignalTimer > 0) {
      this.umpireSignalTimer = Math.max(0, this.umpireSignalTimer - dt);
      if (this.umpireSignalTimer === 0) {
        this.umpireSignal = null;
      }
    }
    if (this.umpireTvSignalTimer > 0) {
      this.umpireTvSignalTimer = Math.max(0, this.umpireTvSignalTimer - dt);
    }

    if (this.decisionBannerTimer > 0) {
      this.decisionBannerTimer = Math.max(0, this.decisionBannerTimer - dt);
      if (this.decisionBannerTimer === 0) {
        this.activeDecisionBanner = null;
        this.activeDecisionDetail = null;
      }
    }

    let inX = this.joystick.x;
    let inY = this.joystick.y;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY -= 1;

    const mag = Math.hypot(inX, inY);
    if (mag > 1) {
      inX /= mag;
      inY /= mag;
    }

    const moveSpeed = 5.4;
    const isMoving = mag > 0.06 && this.phase === 'playing' && this.viewMode === 'first';
    const damp = 1 - Math.exp(-12 * dt);

    if (isMoving) {
      _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

      _moveDir
        .set(0, 0, 0)
        .addScaledVector(_right, inX)
        .addScaledVector(_forward, inY);

      const moveLen = _moveDir.length();
      if (moveLen > 0.001) {
        _moveDir.divideScalar(moveLen);
        const speedFactor = Math.min(mag, 1);
        this.umpirePos.addScaledVector(_moveDir, moveSpeed * speedFactor * dt);

        const maxRx = this.boundaryRx - 1.5;
        const maxRz = this.boundaryRz - 1.5;
        const ovalNorm =
          (this.umpirePos.x * this.umpirePos.x) / (maxRx * maxRx) +
          (this.umpirePos.z * this.umpirePos.z) / (maxRz * maxRz);
        if (ovalNorm > 1) {
          const inv = 1 / Math.sqrt(ovalNorm);
          this.umpirePos.x *= inv;
          this.umpirePos.z *= inv;
        }

        for (const wz of [-10.06, 10.06]) {
          const dx = this.umpirePos.x;
          const dz = this.umpirePos.z - wz;
          const dist = Math.hypot(dx, dz);
          const minDist = 0.72;
          if (dist < minDist && dist > 0.001) {
            this.umpirePos.x = (dx / dist) * minDist;
            this.umpirePos.z = wz + (dz / dist) * minDist;
          }
        }

        const targetHeading = Math.atan2(_moveDir.x, _moveDir.z);
        let diff = targetHeading - this.umpireHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.umpireHeading += diff * damp;

        this.umpireWalkCycle += dt * (5.8 + speedFactor * 4.5);
        const swing = Math.sin(this.umpireWalkCycle);
        const stepSign = swing >= 0 ? 1 : -1;
        if (stepSign !== this.lastStepSign) {
          this.lastStepSign = stepSign;
          const onPitch =
            Math.abs(this.umpirePos.x) < 1.6 && Math.abs(this.umpirePos.z) < 11.6;
          stadiumAudio.playFootstep(onPitch);
        }

        const strideAmp = 0.52 * speedFactor;
        this.umpire.leftLegPivot.rotation.x = swing * strideAmp;
        this.umpire.rightLegPivot.rotation.x = -swing * strideAmp;
        this.umpire.leftShinPivot.rotation.x = Math.max(0, -swing * 0.42 * speedFactor);
        this.umpire.rightShinPivot.rotation.x = Math.max(0, swing * 0.42 * speedFactor);
        this.umpire.leftArmPivot.rotation.x = -swing * strideAmp * 0.72;
        this.umpire.rightArmPivot.rotation.x = swing * strideAmp * 0.72;
        this.umpire.leftForearmPivot.rotation.x = -0.25;
        this.umpire.rightForearmPivot.rotation.x = -0.25;
        this.umpire.leftArmPivot.rotation.z *= 1 - damp;
        this.umpire.rightArmPivot.rotation.z *= 1 - damp;
        this.umpire.headPivot.rotation.y *= 1 - damp;
        this.umpire.bodyPivot.position.y =
          Math.abs(Math.cos(this.umpireWalkCycle)) * 0.045 * speedFactor;
        this.umpire.torso.rotation.x = 0.06 * speedFactor;
      }
    } else if (this.umpireSignal && this.umpireSignalTimer > 0) {
      const sigTime = 2.4 - this.umpireSignalTimer;
      let targetLArmX = 0;
      let targetLArmZ = 0;
      let targetLForeX = -0.15;
      let targetRArmX = 0;
      let targetRArmZ = 0;
      let targetRForeX = -0.15;
      let targetRLegX = 0;
      let targetRShinX = 0;
      let targetHeadY = 0;

      switch (this.umpireSignal) {
        case 'OUT':
          targetRArmX = -Math.PI * 0.94;
          targetRArmZ = -0.08;
          targetRForeX = 0;
          break;
        case 'NOT_OUT':
          targetHeadY = Math.sin(sigTime * 15) * 0.36;
          targetLArmX = -0.3;
          targetRArmX = -0.3;
          targetLForeX = -0.25;
          targetRForeX = -0.25;
          break;
        case 'FOUR':
          targetRArmX = -1.2;
          targetRArmZ = -0.45 + Math.sin(sigTime * 11) * 0.55;
          targetRForeX = -0.35;
          break;
        case 'SIX':
          targetLArmX = -Math.PI * 0.92;
          targetRArmX = -Math.PI * 0.92;
          targetLArmZ = -0.1;
          targetRArmZ = 0.1;
          targetLForeX = 0;
          targetRForeX = 0;
          break;
        case 'WIDE':
          targetLArmZ = -Math.PI * 0.48;
          targetRArmZ = Math.PI * 0.48;
          targetLForeX = 0;
          targetRForeX = 0;
          break;
        case 'NO_BALL':
          targetRArmZ = Math.PI * 0.48;
          targetRForeX = 0;
          break;
        case 'DEAD_BALL': {
          const wave = Math.sin(sigTime * 8) * 0.22;
          targetLArmX = -0.78;
          targetRArmX = -0.78;
          targetLArmZ = 0.38 + wave;
          targetRArmZ = -0.38 - wave;
          targetLForeX = -0.35;
          targetRForeX = -0.35;
          break;
        }
        case 'BYE':
          targetRArmX = -Math.PI * 0.92;
          targetRArmZ = 0.18;
          targetRForeX = 0;
          break;
        case 'LEG_BYE':
          targetRLegX = -0.82;
          targetRShinX = 1.1;
          targetRArmX = -0.68;
          targetRArmZ = -0.16;
          targetRForeX = -0.25;
          break;
        case 'PENALTY':
          targetRArmX = -1.05;
          targetRArmZ = -0.35;
          targetRForeX = -1.35;
          break;
        case 'SHORT_RUN':
          targetRArmX = -1.25;
          targetRArmZ = -0.58;
          targetRForeX = -1.65;
          break;
        case 'RETIRED_OUT':
          targetLArmZ = -0.55;
          targetRArmX = -0.85;
          targetRForeX = -0.3;
          break;
      }

      this.umpire.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.leftArmPivot.rotation.x,
        targetLArmX,
        damp,
      );
      this.umpire.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.umpire.leftArmPivot.rotation.z,
        targetLArmZ,
        damp,
      );
      this.umpire.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.leftForearmPivot.rotation.x,
        targetLForeX,
        damp,
      );
      this.umpire.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightArmPivot.rotation.x,
        targetRArmX,
        damp,
      );
      this.umpire.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.umpire.rightArmPivot.rotation.z,
        targetRArmZ,
        damp,
      );
      this.umpire.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightForearmPivot.rotation.x,
        targetRForeX,
        damp,
      );
      this.umpire.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightLegPivot.rotation.x,
        targetRLegX,
        damp,
      );
      this.umpire.rightShinPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightShinPivot.rotation.x,
        targetRShinX,
        damp,
      );
      this.umpire.leftLegPivot.rotation.x *= 1 - damp;
      this.umpire.leftShinPivot.rotation.x *= 1 - damp;
      this.umpire.headPivot.rotation.y = THREE.MathUtils.lerp(
        this.umpire.headPivot.rotation.y,
        targetHeadY,
        damp,
      );
      this.umpire.bodyPivot.position.y *= 1 - damp;
      this.umpire.torso.rotation.x *= 1 - damp;
    } else if (this.umpireTvSignalTimer > 0) {
      const tvTime = 1.15 - this.umpireTvSignalTimer;
      const boxWave = Math.sin(tvTime * 8) * 0.14;
      this.umpire.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.leftArmPivot.rotation.x,
        -1.12,
        damp,
      );
      this.umpire.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightArmPivot.rotation.x,
        -1.12,
        damp,
      );
      this.umpire.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.umpire.leftArmPivot.rotation.z,
        -0.18 - boxWave,
        damp,
      );
      this.umpire.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.umpire.rightArmPivot.rotation.z,
        0.18 + boxWave,
        damp,
      );
      this.umpire.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.leftForearmPivot.rotation.x,
        -1.15,
        damp,
      );
      this.umpire.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightForearmPivot.rotation.x,
        -1.15,
        damp,
      );
      this.umpire.leftLegPivot.rotation.x *= 1 - damp;
      this.umpire.rightLegPivot.rotation.x *= 1 - damp;
      this.umpire.leftShinPivot.rotation.x *= 1 - damp;
      this.umpire.rightShinPivot.rotation.x *= 1 - damp;
      this.umpire.headPivot.rotation.y *= 1 - damp;
      this.umpire.bodyPivot.position.y *= 1 - damp;
      this.umpire.torso.rotation.x *= 1 - damp;
    } else {
      const relax = 1 - Math.exp(-10 * dt);
      let targetHeadY = 0;
      if (this.ballPhysics.active) {
        const angleToBall = Math.atan2(
          this.ballMesh.position.x - this.umpirePos.x,
          this.ballMesh.position.z - this.umpirePos.z,
        );
        let rel = angleToBall - this.umpireHeading;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        targetHeadY = THREE.MathUtils.clamp(rel, -0.58, 0.58);
      }
      this.umpire.leftLegPivot.rotation.x *= 1 - relax;
      this.umpire.rightLegPivot.rotation.x *= 1 - relax;
      this.umpire.leftShinPivot.rotation.x *= 1 - relax;
      this.umpire.rightShinPivot.rotation.x *= 1 - relax;
      this.umpire.leftArmPivot.rotation.x *= 1 - relax;
      this.umpire.leftArmPivot.rotation.z *= 1 - relax;
      this.umpire.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.leftForearmPivot.rotation.x,
        -0.18,
        relax,
      );
      this.umpire.rightArmPivot.rotation.x *= 1 - relax;
      this.umpire.rightArmPivot.rotation.z *= 1 - relax;
      this.umpire.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.umpire.rightForearmPivot.rotation.x,
        -0.18,
        relax,
      );
      this.umpire.headPivot.rotation.y = THREE.MathUtils.lerp(
        this.umpire.headPivot.rotation.y,
        this.phase === 'toss' ? 0 : targetHeadY,
        relax,
      );
      if (this.phase !== 'toss') {
        this.umpire.headPivot.rotation.x *= 1 - relax;
      }
      this.umpire.bodyPivot.position.y *= 1 - relax;
      this.umpire.torso.rotation.x *= 1 - relax;
      this.umpire.torso.rotation.z = Math.sin(this.elapsed * 1.4) * 0.012;
    }

    this.umpire.root.position.set(
      this.umpirePos.x,
      Math.abs(this.umpirePos.x) < 1.55 && Math.abs(this.umpirePos.z) < 11.6 ? 0.015 : 0,
      this.umpirePos.z,
    );
    this.umpire.root.rotation.y = this.umpireHeading;
  }

  private updateLegUmpire(dt: number, simDt: number): void {
    if (this.legUmpireSignalTimer > 0) {
      this.legUmpireSignalTimer = Math.max(0, this.legUmpireSignalTimer - dt);
      if (this.legUmpireSignalTimer === 0) {
        this.legUmpireSignal = 'NONE';
      }
    }

    if (this.isReplaying) return;

    const damp = 1 - Math.exp(-10 * dt);
    const homeX = 14.8;
    const homeZ = -8.84;

    // Step clear if struck cricket ball passes close to square-leg umpire
    let desiredX = homeX;
    let desiredZ = homeZ;
    let evading = false;

    if (this.ballPhysics.active && !this.ballPhysics.inThrowMode) {
      const bx = this.ballPhysics.pos.x;
      const bz = this.ballPhysics.pos.z;
      const dx = this.legUmpirePos.x - bx;
      const dz = this.legUmpirePos.z - bz;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5 && this.ballPhysics.vel.length() > 3.5) {
        evading = true;
        const inv = 1 / Math.max(0.01, dist);
        desiredX = THREE.MathUtils.clamp(this.legUmpirePos.x + dx * inv * 2.8, 12.2, 22.5);
        desiredZ = THREE.MathUtils.clamp(this.legUmpirePos.z + dz * inv * 2.8, -13.8, -4.0);
      }
    }

    const toDestX = desiredX - this.legUmpirePos.x;
    const toDestZ = desiredZ - this.legUmpirePos.z;
    const destDist = Math.hypot(toDestX, toDestZ);

    if (destDist > 0.14) {
      const speed = evading ? 5.2 : 2.6;
      const step = Math.min(destDist, speed * simDt);
      const nx = toDestX / destDist;
      const nz = toDestZ / destDist;
      this.legUmpirePos.x += nx * step;
      this.legUmpirePos.z += nz * step;

      const moveHeading = Math.atan2(nx, nz);
      let diff = moveHeading - this.legUmpireHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.legUmpireHeading += diff * damp;

      this.legUmpireWalkCycle += simDt * (evading ? 10.5 : 6.2);
      const swing = Math.sin(this.legUmpireWalkCycle);
      this.legUmpire.leftLegPivot.rotation.x = swing * 0.45;
      this.legUmpire.rightLegPivot.rotation.x = -swing * 0.45;
      this.legUmpire.leftShinPivot.rotation.x = Math.max(0, -swing * 0.38);
      this.legUmpire.rightShinPivot.rotation.x = Math.max(0, swing * 0.38);
      this.legUmpire.leftArmPivot.rotation.x = -swing * 0.32;
      this.legUmpire.rightArmPivot.rotation.x = swing * 0.32;
      this.legUmpire.bodyPivot.position.y = Math.abs(Math.cos(this.legUmpireWalkCycle)) * 0.038;
      this.legUmpire.torso.rotation.x = 0.08;
    } else {
      // Sight the North popping crease or track play in the outfield
      const watchOutfield =
        this.deliveryPhase === 'ball_in_play' ||
        this.deliveryPhase === 'fielding' ||
        this.ballPhysics.telemetry.crossedBoundary;
      const lookX = watchOutfield ? this.ballMesh.position.x : 0.0;
      const lookZ = watchOutfield
        ? this.ballMesh.position.z
        : this.isRunning && this.ballPhysics.telemetry.throwTargetEnd === 'south'
          ? 8.84
          : -8.84;
      const targetHeading = Math.atan2(
        lookX - this.legUmpirePos.x,
        lookZ - this.legUmpirePos.z,
      );
      let diff = targetHeading - this.legUmpireHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.legUmpireHeading += diff * damp;

      this.legUmpire.leftLegPivot.rotation.x *= 1 - damp;
      this.legUmpire.rightLegPivot.rotation.x *= 1 - damp;
      this.legUmpire.leftShinPivot.rotation.x *= 1 - damp;
      this.legUmpire.rightShinPivot.rotation.x *= 1 - damp;
      this.legUmpire.bodyPivot.position.y *= 1 - damp;
      // Lean forward intently along popping crease during run-out/stumping/running
      const leanCrease = this.isRunning || this.deliveryPhase === 'run_out_check' ? 0.14 : 0;
      this.legUmpire.torso.rotation.x = THREE.MathUtils.lerp(
        this.legUmpire.torso.rotation.x,
        leanCrease,
        damp,
      );

      if (this.legUmpireSignal !== 'NONE' && this.legUmpireSignalTimer > 0) {
        const sigTime = 2.6 - this.legUmpireSignalTimer;
        let tLArmX = 0;
        let tLArmZ = 0;
        let tLForeX = -0.18;
        let tRArmX = 0;
        let tRArmZ = 0;
        let tRForeX = -0.18;

        switch (this.legUmpireSignal) {
          case 'SHORT_RUN':
            tRArmX = -1.25;
            tRArmZ = -0.58;
            tRForeX = -1.65;
            break;
          case 'TV_REVIEW': {
            const boxWave = Math.sin(sigTime * 8) * 0.14;
            tLArmX = -1.12;
            tRArmX = -1.12;
            tLArmZ = -0.18 - boxWave;
            tRArmZ = 0.18 + boxWave;
            tLForeX = -1.15;
            tRForeX = -1.15;
            break;
          }
          case 'BOUNDARY_FOUR':
            tRArmX = -1.2;
            tRArmZ = -0.45 + Math.sin(sigTime * 11) * 0.55;
            tRForeX = -0.35;
            break;
          case 'BOUNDARY_SIX':
            tLArmX = -Math.PI * 0.92;
            tRArmX = -Math.PI * 0.92;
            tLArmZ = -0.1;
            tRArmZ = 0.1;
            tLForeX = 0;
            tRForeX = 0;
            break;
          case 'OUT_SIGNAL':
            tRArmX = -Math.PI * 0.94;
            tRArmZ = -0.08;
            tRForeX = 0;
            break;
          case 'SAFE_SIGNAL': {
            const safeWave = Math.sin(sigTime * 9) * 0.22;
            tLArmX = -0.55;
            tRArmX = -0.55;
            tLArmZ = 0.25 + safeWave;
            tRArmZ = -0.25 - safeWave;
            tLForeX = -0.35;
            tRForeX = -0.35;
            break;
          }
        }

        this.legUmpire.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.leftArmPivot.rotation.x,
          tLArmX,
          damp,
        );
        this.legUmpire.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
          this.legUmpire.leftArmPivot.rotation.z,
          tLArmZ,
          damp,
        );
        this.legUmpire.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.leftForearmPivot.rotation.x,
          tLForeX,
          damp,
        );
        this.legUmpire.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.rightArmPivot.rotation.x,
          tRArmX,
          damp,
        );
        this.legUmpire.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
          this.legUmpire.rightArmPivot.rotation.z,
          tRArmZ,
          damp,
        );
        this.legUmpire.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.rightForearmPivot.rotation.x,
          tRForeX,
          damp,
        );
      } else {
        this.legUmpire.leftArmPivot.rotation.x *= 1 - damp;
        this.legUmpire.leftArmPivot.rotation.z *= 1 - damp;
        this.legUmpire.rightArmPivot.rotation.x *= 1 - damp;
        this.legUmpire.rightArmPivot.rotation.z *= 1 - damp;
        this.legUmpire.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.leftForearmPivot.rotation.x,
          -0.18,
          damp,
        );
        this.legUmpire.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.legUmpire.rightForearmPivot.rotation.x,
          -0.18,
          damp,
        );
      }

      if (this.ballPhysics.active) {
        const angleToBall = Math.atan2(
          this.ballMesh.position.x - this.legUmpirePos.x,
          this.ballMesh.position.z - this.legUmpirePos.z,
        );
        let relHead = angleToBall - this.legUmpireHeading;
        while (relHead > Math.PI) relHead -= Math.PI * 2;
        while (relHead < -Math.PI) relHead += Math.PI * 2;
        this.legUmpire.headPivot.rotation.y = THREE.MathUtils.lerp(
          this.legUmpire.headPivot.rotation.y,
          THREE.MathUtils.clamp(relHead, -0.58, 0.58),
          damp,
        );
      } else {
        this.legUmpire.headPivot.rotation.y *= 1 - damp;
      }
    }

    this.legUmpire.root.position.set(this.legUmpirePos.x, 0, this.legUmpirePos.z);
    this.legUmpire.root.rotation.y = this.legUmpireHeading;
  }

  private syncWicketMeshes(): void {
    const w = this.ballPhysics.wickets;
    for (let i = 0; i < 3; i++) {
      this.northWickets.stumps[i].rotation.set(w.stumpTiltX[i], 0, w.stumpTiltZ[i]);
    }
    for (let b = 0; b < 2; b++) {
      this.northWickets.bails[b].position.copy(w.bailPos[b]);
      this.northWickets.bails[b].rotation.copy(w.bailRot[b]);
    }
    const sw = this.ballPhysics.southWickets;
    for (let i = 0; i < 3; i++) {
      this.southWickets.stumps[i].rotation.set(sw.stumpTiltX[i], 0, sw.stumpTiltZ[i]);
    }
    for (let b = 0; b < 2; b++) {
      this.southWickets.bails[b].position.copy(sw.bailPos[b]);
      this.southWickets.bails[b].rotation.copy(sw.bailRot[b]);
    }
  }

  private raiseAppealAlert(appeal: AppealType, msg: string): void {
    if (this.appealTriggeredForBall) return;
    this.appealTriggeredForBall = true;
    this.activeAppeal = appeal;
    this.appealMessage = msg;
    this.decisionPending = true;
    this.teamAppealAnimTimer = 1.65;
    if (this.phase === 'playing') {
      stadiumAudio.playAppealShout();
      stadiumAudio.playPlayerReaction('appeal');
      englishCommentary.trigger(
        appeal === 'LBW' ? 'lbw_appeal' : 'appeal',
        this.getCommentaryContext(),
      );
    }
  }

  private findClosestFielderIndex(x: number, z: number): { index: number; dist: number } {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.fielders.length; i++) {
      const f = this.fielders[i];
      const d = Math.hypot(f.posX - x, f.posZ - z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return { index: bestIdx, dist: bestDist };
  }

  private evaluateFieldAndRunningPlan(isContinuation = false, minReturnOverride = false): void {
    const pred = this.ballPhysics.predictOutfieldIntercept(
      this.fielders,
      this.ballCollectedByFielder ? 0 : 0.25,
    );
    this.activeChaserIdx = pred.bestFielderIdx;
    this.predictedInterceptX = pred.interceptX;
    this.predictedInterceptZ = pred.interceptZ;
    this.hasPredictedIntercept = true;

    if (this.ballPhysics.telemetry.crossedBoundary || this.decisionScoredForBall) {
      return;
    }

    const remBalls = Math.max(1, this.score.totalOvers * 6 - this.score.balls);
    const rrr =
      this.score.innings === 2 && this.score.targetRuns !== null
        ? (Math.max(0, this.score.targetRuns - this.score.runs) / remBalls) * 6
        : 6.5;
    const urgentChase = this.score.innings === 2 && rrr >= 9.0;

    if (isContinuation) {
      if (
        this.score.innings === 2 &&
        this.score.targetRuns !== null &&
        this.score.runs >= this.score.targetRuns
      ) {
        this.runTargetTotal = this.runsCompletedOnBall;
        this.isRunning = false;
        return;
      }

      if (this.ballCollectedByFielder || this.runsCompletedOnBall >= 3) {
        this.runTargetTotal = this.runsCompletedOnBall;
        this.isRunning = false;
        return;
      }

      if (pred.reachesBoundary && pred.boundaryTime > 1.7 && this.runsCompletedOnBall < 2) {
        this.runTargetTotal = Math.max(this.runTargetTotal, this.runsCompletedOnBall + 1);
        this.strikerTargetEnd = this.strikerAtNorth ? 'south' : 'north';
        this.nonStrikerTargetEnd = this.strikerAtNorth ? 'north' : 'south';
        return;
      }

      const safeNextLegEta = urgentChase ? 2.66 : 2.86;
      const riskyPush =
        pred.totalReturnTime >= 2.26 &&
        this.runsCompletedOnBall < this.runTargetTotal &&
        Math.random() < (urgentChase ? 0.34 : 0.14);

      if (pred.totalReturnTime >= safeNextLegEta || riskyPush) {
        this.runTargetTotal = Math.max(this.runTargetTotal, this.runsCompletedOnBall + 1);
        this.strikerTargetEnd = this.strikerAtNorth ? 'south' : 'north';
        this.nonStrikerTargetEnd = this.strikerAtNorth ? 'north' : 'south';
        if (this.runTargetTotal >= 2 && !this.currentTurnShortTarget && Math.random() < 0.05) {
          this.currentTurnShortTarget = this.strikerAtNorth ? 'south' : 'north';
        }
      } else {
        this.runTargetTotal = this.runsCompletedOnBall;
        this.isRunning = false;
      }
      return;
    }

    // Initial running assessment based on simulated ball stop distance, direction, fielder intercept & throw time
    let desiredRuns = 0;
    if (pred.reachesBoundary) {
      desiredRuns = pred.boundaryTime > 3.6 && !pred.likelySix ? 2 : 1;
    } else {
      const safeFirstRunEta = minReturnOverride
        ? urgentChase
          ? 2.48
          : 2.68
        : urgentChase
          ? 2.62
          : 2.86;
      const tooCloseToBatsman =
        pred.stopDistanceFromNorthCrease < 9.5 && pred.totalReturnTime < 3.15;

      if (tooCloseToBatsman || pred.totalReturnTime < safeFirstRunEta) {
        if (
          pred.totalReturnTime >= 2.34 &&
          pred.stopDistanceFromNorthCrease >= 8.0 &&
          Math.random() < (urgentChase ? 0.24 : 0.08)
        ) {
          desiredRuns = 1;
        }
      } else if (pred.totalReturnTime < (urgentChase ? 5.15 : 5.45)) {
        desiredRuns =
          pred.totalReturnTime >= 4.75 && Math.random() < (urgentChase ? 0.26 : 0.1) ? 2 : 1;
      } else if (pred.totalReturnTime < (urgentChase ? 7.65 : 8.05)) {
        desiredRuns =
          pred.totalReturnTime >= 7.15 && pred.stopDistanceFromNorthCrease >= 36 && Math.random() < 0.14
            ? 3
            : 2;
      } else {
        desiredRuns = pred.stopDistanceFromNorthCrease >= 38 ? 3 : 2;
      }
    }

    if (desiredRuns > 0) {
      this.isRunning = true;
      this.batsmanSwinging = false;
      this.runTargetTotal = desiredRuns;
      this.strikerTargetEnd = this.strikerAtNorth ? 'south' : 'north';
      this.nonStrikerTargetEnd = this.strikerAtNorth ? 'north' : 'south';
      this.strikerRetreating = false;
      this.nonStrikerRetreating = false;
      if (this.runTargetTotal >= 2 && Math.random() < 0.05) {
        this.currentTurnShortTarget = this.strikerAtNorth ? 'south' : 'north';
      }
      this.deliveryPhase = 'running';
    } else {
      this.runTargetTotal = 0;
      this.deliveryPhase = 'ball_in_play';
    }
  }

  private handlePhysicsEvent = (ev: PhysicsEventType): void => {
    if (ev !== 'throw_missed') {
      this.pendingReplayEvent = ev === 'keeper_drop' || ev === 'keeper_miss' ? 'keeper' : ev;
    }
    const audible = this.phase === 'playing';
    const tel = this.ballPhysics.telemetry;

    if (ev === 'bounce') {
      if (audible) stadiumAudio.playBallBounce();
    } else if (ev === 'bat') {
      this.batDisabledForDelivery = true;
      const shotLabel = this.activeShotType.replace('_', ' ').toUpperCase();
      this.lastOutcome = tel.batEdgedBehind
        ? tel.edgeSide === 'inside'
          ? 'INSIDE EDGE!'
          : tel.edgeSide === 'outside'
            ? 'OUTSIDE EDGE!'
            : 'EDGE!'
        : `${shotLabel} HIT`;
      if (audible) stadiumAudio.playBatHit();

      if (tel.batImpactPos && this.batsman.batGroup) {
        this.batsman.root.updateMatrixWorld(true);
        _invMat.copy(this.batsman.batGroup.matrixWorld).invert();
        this.batLocalImpact
          .set(tel.batImpactPos.x, tel.batImpactPos.y, tel.batImpactPos.z)
          .applyMatrix4(_invMat);
      }

      if (!tel.batEdgedBehind) {
        const ballSpeed = this.ballPhysics.vel.length();
        if (audible && ballSpeed > 13.5) {
          stadiumAudio.playPlayerReaction('shot');
        }
        if (ballSpeed > 3.2) {
          this.evaluateFieldAndRunningPlan(false);
        } else {
          this.deliveryPhase = 'ball_in_play';
        }
      } else {
        this.deliveryPhase = 'ball_in_play';
      }
    } else if (ev === 'glove') {
      this.batDisabledForDelivery = true;
      this.deliveryPhase = 'ball_in_play';
      this.lastOutcome = 'GLOVE EDGE!';
      if (audible) stadiumAudio.playGloveHit();

      if (tel.gloveImpactPos) {
        this.batsman.root.updateMatrixWorld(true);
        _colliders.leftGlovePos.set(0, -0.31, 0.04).applyMatrix4(this.batsman.leftForearmPivot.matrixWorld);
        _colliders.rightGlovePos.set(0, -0.31, 0.04).applyMatrix4(this.batsman.rightForearmPivot.matrixWorld);
        const dl = _tmpVec
          .set(tel.gloveImpactPos.x, tel.gloveImpactPos.y, tel.gloveImpactPos.z)
          .distanceToSquared(_colliders.leftGlovePos);
        const dr = _tmpVec.distanceToSquared(_colliders.rightGlovePos);
        this.gloveImpactIsRight = dr <= dl;
        const pivot = this.gloveImpactIsRight
          ? this.batsman.rightForearmPivot
          : this.batsman.leftForearmPivot;
        _invMat.copy(pivot.matrixWorld).invert();
        this.gloveLocalImpact
          .set(tel.gloveImpactPos.x, tel.gloveImpactPos.y, tel.gloveImpactPos.z)
          .applyMatrix4(_invMat);
      }
    } else if (ev === 'pad') {
      this.batDisabledForDelivery = true;
      this.deliveryPhase = 'ball_in_play';
      if (audible) stadiumAudio.playPadHit();
      if (tel.padImpactPos) {
        this.batsman.root.updateMatrixWorld(true);
        const dL = _tmpVec
          .set(tel.padImpactPos.x, tel.padImpactPos.y, tel.padImpactPos.z)
          .distanceToSquared(_colliders.leftPadEnd);
        const dR = _tmpVec.distanceToSquared(_colliders.rightPadEnd);
        this.padImpactIsRight = dR < dL;
        const shinPivot = this.padImpactIsRight
          ? this.batsman.rightShinPivot
          : this.batsman.leftShinPivot;
        _invMat.copy(shinPivot.matrixWorld).invert();
        this.padLocalImpact
          .set(tel.padImpactPos.x, tel.padImpactPos.y, tel.padImpactPos.z)
          .applyMatrix4(_invMat);
      }
      if (tel.batBeforePad || tel.hitBat) {
        this.lastOutcome = 'INSIDE EDGE ONTO PAD';
        if ((tel.wouldHitStumps || tel.padInLine) && Math.random() < 0.42) {
          this.suggestedDecision = 'NOT_OUT';
          this.suggestedHint = 'Inside edge onto pad detected — Bat first! Signal NOT OUT';
          this.raiseAppealAlert('LBW', 'HOWZAT! LBW SHOUT — Check UltraEdge for inside edge!');
        }
      } else {
        const genuineLbwAppeal =
          tel.wouldHitStumps ||
          (!tel.pitchedOutsideLeg && (tel.padInLine || Math.abs(tel.padImpactX) < 0.24));
        if (genuineLbwAppeal) {
          this.lastOutcome = 'LBW APPEAL!';
          const clearOut = !tel.pitchedOutsideLeg && tel.padInLine && tel.wouldHitStumps && !tel.umpiresCallStumps;
          const umpiresCall = !tel.pitchedOutsideLeg && tel.padInLine && tel.umpiresCallStumps;
          if (clearOut) {
            this.suggestedDecision = 'OUT';
            this.suggestedHint = 'LBW appeal — Pitched in line, impact in line, hitting stumps';
          } else if (umpiresCall) {
            this.suggestedDecision = Math.random() < 0.5 ? 'OUT' : 'NOT_OUT';
            this.suggestedHint = "Close LBW (Umpire's Call) — Inspect Ball Tracking";
          } else {
            this.suggestedDecision = 'NOT_OUT';
            this.suggestedHint = tel.pitchedOutsideLeg
              ? 'LBW appeal — Pitched outside leg (NOT OUT)'
              : !tel.padInLine
                ? 'LBW appeal — Impact outside line (Check Ball Tracking)'
                : 'LBW appeal — Projected missing stumps (Check Ball Tracking)';
          }
          this.raiseAppealAlert('LBW', 'HOWZAT! LBW APPEAL — Struck on the pad! Your call, Umpire!');
        } else {
          this.lastOutcome = tel.pitchedOutsideLeg ? 'PITCHED OUTSIDE LEG' : 'PAD IMPACT';
          const ballSpeed = this.ballPhysics.vel.length();
          if (!tel.wideLineCrossed && ballSpeed > 3.2) {
            this.evaluateFieldAndRunningPlan(false, true);
          }
        }
      }
    } else if (ev === 'stump') {
      this.batDisabledForDelivery = true;
      this.isRunning = false;
      this.deliveryPhase = 'delivery_complete';
      if (tel.runOutAttempted) {
        // Identify the exact batter running toward / short at the broken wicket end
        const targetEnd = tel.throwTargetEnd;
        if (this.strikerTargetEnd === targetEnd && this.nonStrikerTargetEnd !== targetEnd) {
          this.runOutVictimIdx = this.deliveryStrikerIdx;
        } else if (this.nonStrikerTargetEnd === targetEnd && this.strikerTargetEnd !== targetEnd) {
          this.runOutVictimIdx = this.deliveryNonStrikerIdx;
        } else {
          const targetCreaseZ = targetEnd === 'south' ? 8.84 : -8.84;
          const sDist = Math.abs(this.batsmanZ - targetCreaseZ);
          const nsDist = Math.abs(this.nonStrikerZ - targetCreaseZ);
          this.runOutVictimIdx = sDist >= nsDist ? this.deliveryStrikerIdx : this.deliveryNonStrikerIdx;
        }
        this.lastOutcome = 'RUN OUT CHECK';
        this.suggestedDecision = tel.batsmanOutOfCreaseAtWicket ? 'OUT' : 'NOT_OUT';
        this.suggestedHint = 'Third Umpire checking bat/foot vs crease & bail removal — Your verdict';
        this.triggerLegUmpireObservation('RUN_OUT');
        this.raiseAppealAlert('RUN_OUT', 'RUN OUT APPEAL! Referred to Third Umpire — Check crease!');
        if (this.phase === 'playing' && this.viewMode !== 'third') {
          this.setUmpireViewMode('third');
        }
      } else {
        this.lastOutcome = tel.edgeSide === 'inside' ? 'CHOPPED ON! BOWLED!' : 'BOWLED!';
        this.suggestedDecision = 'OUT';
        this.suggestedHint = 'Stumps rattled — Signal OUT in Umpire Panel';
        this.raiseAppealAlert('BOWLED', 'HOWZAT! BOWLED — Stumps rattled! Signal OUT.');
        if (this.viewMode !== 'third' && this.giantScreenMode !== 'pending') {
          this.giantScreenMode = 'wicket';
          this.giantScreenAnimTime = 0;
          this.giantScreenHoldTimer = 4.5;
          this.giantScreenDirty = true;
        }
      }
      if (audible) stadiumAudio.playStumpHit();
    } else if (ev === 'catch') {
      this.batDisabledForDelivery = true;
      this.isRunning = false;
      this.deliveryPhase = 'delivery_complete';
      const cleanCatch = !tel.bouncedBeforeCatch;
      this.lastOutcome = cleanCatch ? 'CAUGHT!' : 'BOUNCE CATCH CHECK';
      this.suggestedDecision = cleanCatch ? 'OUT' : 'NOT_OUT';
      this.suggestedHint = cleanCatch
        ? 'Fielder claims clean catch — Signal OUT or inspect replay'
        : 'Ball bounced before fielder — Signal NOT OUT';
      if (audible) stadiumAudio.playBatHit();
      this.triggerLegUmpireObservation('CATCH');
      this.raiseAppealAlert(
        'CAUGHT',
        cleanCatch
          ? 'CAUGHT! Fielder claims a clean catch — Your call!'
          : 'BUMP BALL APPEAL! Check if ball carried cleanly before turf!',
      );
      if (cleanCatch && this.viewMode !== 'third' && this.giantScreenMode !== 'pending') {
        this.giantScreenMode = 'wicket';
        this.giantScreenAnimTime = 0;
        this.giantScreenHoldTimer = 4.5;
        this.giantScreenDirty = true;
      }
    } else if (ev === 'stumping') {
      this.batDisabledForDelivery = true;
      this.isRunning = false;
      this.deliveryPhase = 'delivery_complete';
      this.lastOutcome = 'STUMPING CHECK';
      this.suggestedDecision = tel.batsmanOutOfCreaseAtWicket ? 'OUT' : 'NOT_OUT';
      this.suggestedHint = tel.batsmanOutOfCreaseAtWicket
        ? 'Batter short of crease at bail break — Check & signal OUT'
        : 'Foot grounded inside crease — Signal NOT OUT';
      if (audible) stadiumAudio.playStumpHit();
      this.triggerLegUmpireObservation('STUMPING');
      this.raiseAppealAlert('STUMPING', 'STUMPING APPEAL! Keeper broke the stumps!');
    } else if (ev === 'throw_missed') {
      this.batDisabledForDelivery = true;
      this.ballCollectedByFielder = true;
      this.deliveryPhase = this.isRunning ? 'running' : 'delivery_complete';
      if (!this.isRunning && this.activeAppeal === 'NONE') {
        this.lastOutcome =
          this.runsCompletedOnBall > 0
            ? `${this.runsCompletedOnBall} ${this.runsCompletedOnBall === 1 ? 'RUN' : 'RUNS'}`
            : 'MISSED THROW';
      }
    } else if (ev === 'keeper_drop') {
      this.batDisabledForDelivery = true;
      this.keeperActionState = 'dropped';
      this.keeperActionTimer = 1.05;
      this.deliveryPhase = 'ball_in_play';
      this.lastOutcome = 'DROPPED CATCH!';
      this.activeAppeal = 'NONE';
      this.appealMessage = '';
      if (audible) stadiumAudio.playGloveHit();
    } else if (ev === 'keeper_miss') {
      this.batDisabledForDelivery = true;
      this.keeperActionState = 'missed';
      this.keeperActionTimer = 0.85;
      this.deliveryPhase = 'ball_in_play';
      const ballSpeed = this.ballPhysics.vel.length();
      if (!tel.wideLineCrossed && ballSpeed > 4.2) {
        this.evaluateFieldAndRunningPlan(false, true);
      }
      if (this.lastOutcome === 'IN FLIGHT') {
        this.lastOutcome = 'PAST KEEPER';
      }
    } else if (ev === 'keeper') {
      this.batDisabledForDelivery = true;
      this.ballReachedKeeperTime = this.elapsed;
      if (tel.batEdgedBehind && tel.keeperCleanCatch && !tel.bouncedBeforeCatch) {
        this.keeperActionState = 'catching';
        this.keeperActionTimer = 0.85;
        this.deliveryPhase = 'delivery_complete';
        this.lastOutcome = 'CAUGHT BEHIND?';
        this.suggestedDecision = 'OUT';
        const edgeDesc =
          tel.edgeSide === 'inside'
            ? 'Inside edge'
            : tel.edgeSide === 'outside'
              ? 'Outside edge'
              : 'Clean edge';
        this.suggestedHint = `${edgeDesc} carried to keeper — Signal OUT or NOT OUT`;
        this.triggerLegUmpireObservation('CATCH');
        this.raiseAppealAlert(
          'CAUGHT_BEHIND',
          tel.hitGlove
            ? 'CAUGHT BEHIND APPEAL! Glove edge taken cleanly by keeper!'
            : `CAUGHT BEHIND APPEAL! ${edgeDesc} taken by keeper!`,
        );
        if (this.viewMode !== 'third' && this.giantScreenMode !== 'pending') {
          this.giantScreenMode = 'wicket';
          this.giantScreenAnimTime = 0;
          this.giantScreenHoldTimer = 4.5;
          this.giantScreenDirty = true;
        }
      } else if (tel.batEdgedBehind && (tel.bouncedBeforeCatch || !tel.keeperCleanCatch)) {
        this.keeperActionState = 'catching';
        this.keeperActionTimer = 0.55;
        this.deliveryPhase = 'delivery_complete';
        this.activeAppeal = 'NONE';
        this.appealMessage = '';
        this.lastOutcome = 'BOUNCED · NOT OUT';
      } else if (
        !tel.batEdgedBehind &&
        tel.hitPad &&
        !tel.hitBat &&
        !tel.hitGlove &&
        Math.random() < 0.36
      ) {
        this.keeperActionState = 'catching';
        this.keeperActionTimer = 0.65;
        this.deliveryPhase = 'delivery_complete';
        this.lastOutcome = 'CAUGHT BEHIND SHOUT?';
        this.suggestedDecision = 'NOT_OUT';
        this.suggestedHint = 'Pad sound only — Check UltraEdge for bat contact!';
        this.raiseAppealAlert(
          'CAUGHT_BEHIND',
          'CAUGHT BEHIND APPEAL! Keeper claims a nick — Inspect UltraEdge!',
        );
      } else if (
        this.batsmanZ > -8.72 &&
        !tel.hitBat &&
        !tel.hitGlove &&
        !tel.hitPad &&
        !tel.hitStump
      ) {
        const creaseMargin = -8.84 - this.batsmanZ;
        const outOfCrease = creaseMargin < 0;
        this.keeperActionState = 'stumping';
        this.deliveryPhase = 'delivery_complete';
        this.keeperStumpingTimer = 0.28;
        this.ballPhysics.markStumpedAtWicket(creaseMargin);
        this.syncWicketMeshes();
        this.pendingReplayEvent = 'stumping';
        this.lastOutcome = 'STUMPING CHECK';
        this.suggestedDecision = outOfCrease ? 'OUT' : 'NOT_OUT';
        this.suggestedHint = outOfCrease
          ? 'Batter out of crease at bail break — Signal OUT'
          : 'Batter back inside crease — Signal NOT OUT';
        if (audible) stadiumAudio.playStumpHit();
        this.triggerLegUmpireObservation('STUMPING');
        this.raiseAppealAlert(
          'STUMPING',
          'STUMPING APPEAL! Keeper broke the stumps — Check crease!',
        );
      } else {
        this.keeperActionState = 'catching';
        this.keeperActionTimer = 0.45;
        this.deliveryPhase = 'delivery_complete';
        if (tel.wideLineCrossed) {
          this.lastOutcome = 'WIDE';
        } else if (tel.bowlerOverstepped) {
          this.lastOutcome = 'NO BALL';
        } else if (
          audible &&
          tel.batEdgedBehind &&
          tel.edgeSide === 'inside' &&
          !tel.hitStump &&
          !this.insideEdgeCommentaryPlayedForBall
        ) {
          this.insideEdgeCommentaryPlayedForBall = true;
          this.lastOutcome = 'INSIDE EDGE!';
          englishCommentary.trigger('inside_edge', this.getCommentaryContext());
        } else if (this.lastOutcome === 'IN FLIGHT') {
          this.lastOutcome = 'DOT BALL (0)';
        }
      }
    } else if (ev === 'boundary') {
      this.batDisabledForDelivery = true;
      this.stopRunningOnBoundary();
      this.deliveryPhase = 'delivery_complete';
      if (this.phase === 'playing') {
        this.finalizeBoundaryFromPhysics();
      } else {
        this.lastOutcome = tel.bouncedBeforeBoundary ? 'FOUR (4)' : 'SIX (6)';
      }
    }
  };

  private buildColliders(): void {
    this.batsman.root.updateMatrixWorld(true);
    this.keeper.root.updateMatrixWorld(true);

    if (this.batsman.batGroup) {
      _colliders.batStart.set(0, -0.24, 0.01).applyMatrix4(this.batsman.batGroup.matrixWorld);
      _colliders.batEnd.set(0, -0.82, 0.01).applyMatrix4(this.batsman.batGroup.matrixWorld);
      _normalMat.getNormalMatrix(this.batsman.batGroup.matrixWorld);
      _colliders.batFaceNormal.set(0, 0, 1).applyMatrix3(_normalMat).normalize();
    }
    const batBlocked =
      this.batDisabledForDelivery ||
      this.deliveryPhase !== 'batting' ||
      this.isRunning ||
      this.ballCollectedByFielder ||
      this.ballPhysics.inThrowMode;
    _colliders.batDisabled = batBlocked;
    _colliders.batSwinging = !batBlocked && this.batsmanSwinging && this.shotProgress >= 0.14;
    _colliders.shotType = this.activeShotType;
    _colliders.shotPower = this.activeShotPower;
    _colliders.shotOffsetAngle = this.shotOffsetAngle;

    _colliders.leftGlovePos
      .set(0, -0.31, 0.04)
      .applyMatrix4(this.batsman.leftForearmPivot.matrixWorld);
    _colliders.rightGlovePos
      .set(0, -0.31, 0.04)
      .applyMatrix4(this.batsman.rightForearmPivot.matrixWorld);

    _colliders.leftPadStart.set(0, -0.35, 0.02).applyMatrix4(this.batsman.leftShinPivot.matrixWorld);
    _colliders.leftPadEnd.set(0, 0.07, 0.03).applyMatrix4(this.batsman.leftShinPivot.matrixWorld);
    _colliders.rightPadStart.set(0, -0.35, 0.02).applyMatrix4(this.batsman.rightShinPivot.matrixWorld);
    _colliders.rightPadEnd.set(0, 0.07, 0.03).applyMatrix4(this.batsman.rightShinPivot.matrixWorld);

    _colliders.keeperPos.set(this.keeperX, 0.72, this.keeperZ + 0.13);
    _colliders.keeperLeftHandPos
      .set(0, -0.31, 0.04)
      .applyMatrix4(this.keeper.leftForearmPivot.matrixWorld);
    _colliders.keeperRightHandPos
      .set(0, -0.31, 0.04)
      .applyMatrix4(this.keeper.rightForearmPivot.matrixWorld);
    _colliders.nonStrikerPos.set(0.85, 0.72, this.nonStrikerZ);
    _colliders.bowlerPos.set(-0.34, 0.72, this.bowler.root.position.z);

    const strikerReach = this.isRunning
      ? this.strikerDiving
        ? 0.56
        : Math.abs((this.strikerAtNorth ? 8.84 : -8.84) - this.batsmanZ) < 1.35
          ? 0.24
          : 0
      : 0;
    const nonStrikerReach = this.isRunning
      ? this.nonStrikerDiving
        ? 0.56
        : Math.abs((this.strikerAtNorth ? -8.84 : 8.84) - this.nonStrikerZ) < 1.35
          ? 0.24
          : 0
      : 0;

    const strikerNorthBound =
      this.isRunning && !this.strikerAtNorth ? this.batsmanZ - strikerReach : this.batsmanZ;
    const strikerSouthBound =
      this.isRunning && this.strikerAtNorth ? this.batsmanZ + strikerReach : this.batsmanZ;
    const nonStrikerNorthBound =
      this.isRunning && this.strikerAtNorth ? this.nonStrikerZ - nonStrikerReach : this.nonStrikerZ;
    const nonStrikerSouthBound =
      this.isRunning && !this.strikerAtNorth ? this.nonStrikerZ + nonStrikerReach : this.nonStrikerZ;

    const minZ = Math.min(strikerNorthBound, nonStrikerNorthBound);
    const maxZ = Math.max(strikerSouthBound, nonStrikerSouthBound);
    _colliders.batsmanInNorthCrease = minZ <= -8.84;
    _colliders.batsmanInSouthCrease = maxZ >= 8.84;
    _colliders.batsmanCreaseMarginNorth = -8.84 - minZ;
    _colliders.batsmanCreaseMarginSouth = maxZ - 8.84;
  }

  private recordReplayFrame(): void {
    if (this.replayCount >= MAX_REPLAY_FRAMES) return;
    const frameIdx = this.replayCount++;
    const f = this.replayFrames[frameIdx];
    f.ballPosX = this.ballMesh.position.x;
    f.ballPosY = this.ballMesh.position.y;
    f.ballPosZ = this.ballMesh.position.z;
    f.ballQuatX = this.ballMesh.quaternion.x;
    f.ballQuatY = this.ballMesh.quaternion.y;
    f.ballQuatZ = this.ballMesh.quaternion.z;
    f.ballQuatW = this.ballMesh.quaternion.w;

    f.bowlerZ = this.bowler.root.position.z;
    f.bowlerRotY = this.bowler.root.rotation.y;
    f.bowlerBodyY = this.bowler.bodyPivot.position.y;
    f.bowlerLArmX = this.bowler.leftArmPivot.rotation.x;
    f.bowlerRArmX = this.bowler.rightArmPivot.rotation.x;
    f.bowlerLLegX = this.bowler.leftLegPivot.rotation.x;
    f.bowlerRLegX = this.bowler.rightLegPivot.rotation.x;

    f.batsmanX = this.batsman.root.position.x;
    f.batsmanZ = this.batsmanZ;
    f.batsmanRotY = this.batsman.root.rotation.y;
    f.batsmanBodyY = this.batsman.bodyPivot.position.y;
    f.batsmanTorsoX = this.batsman.torso.rotation.x;
    f.batsmanTorsoY = this.batsman.torso.rotation.y;
    f.batsmanLArmX = this.batsman.leftArmPivot.rotation.x;
    f.batsmanLArmZ = this.batsman.leftArmPivot.rotation.z;
    f.batsmanLForeX = this.batsman.leftForearmPivot.rotation.x;
    f.batsmanRArmX = this.batsman.rightArmPivot.rotation.x;
    f.batsmanRArmZ = this.batsman.rightArmPivot.rotation.z;
    f.batsmanRForeX = this.batsman.rightForearmPivot.rotation.x;
    f.batsmanLLegX = this.batsman.leftLegPivot.rotation.x;
    f.batsmanLLegZ = this.batsman.leftLegPivot.rotation.z;
    f.batsmanRLegX = this.batsman.rightLegPivot.rotation.x;
    f.batsmanRLegZ = this.batsman.rightLegPivot.rotation.z;
    f.batsmanRShinX = this.batsman.rightShinPivot.rotation.x;
    if (this.batsman.batGroup) {
      f.batsmanBatRotX = this.batsman.batGroup.rotation.x;
      f.batsmanBatRotY = this.batsman.batGroup.rotation.y;
      f.batsmanBatRotZ = this.batsman.batGroup.rotation.z;
    }

    f.nonStrikerZ = this.nonStrikerZ;
    f.nonStrikerRotY = this.nonStriker.root.rotation.y;
    f.nonStrikerBodyY = this.nonStriker.bodyPivot.position.y;
    f.nonStrikerTorsoX = this.nonStriker.torso.rotation.x;
    f.nonStrikerLegX = this.nonStriker.leftLegPivot.rotation.x;
    f.nonStrikerRArmX = this.nonStriker.rightArmPivot.rotation.x;
    f.nonStrikerRForeX = this.nonStriker.rightForearmPivot.rotation.x;

    f.keeperX = this.keeperX;
    f.keeperZ = this.keeperZ;
    f.keeperBodyY = this.keeper.bodyPivot.position.y;
    f.keeperTorsoX = this.keeper.torso.rotation.x;
    f.keeperTorsoZ = this.keeper.torso.rotation.z;
    f.keeperLArmX = this.keeper.leftArmPivot.rotation.x;
    f.keeperLArmZ = this.keeper.leftArmPivot.rotation.z;
    f.keeperRArmX = this.keeper.rightArmPivot.rotation.x;
    f.keeperRArmZ = this.keeper.rightArmPivot.rotation.z;
    f.keeperLForeX = this.keeper.leftForearmPivot.rotation.x;
    f.keeperRForeX = this.keeper.rightForearmPivot.rotation.x;
    f.keeperLLegX = this.keeper.leftLegPivot.rotation.x;
    f.keeperRLegX = this.keeper.rightLegPivot.rotation.x;
    f.keeperLShinX = this.keeper.leftShinPivot.rotation.x;
    f.keeperRShinX = this.keeper.rightShinPivot.rotation.x;

    f.chaserIdx = this.activeChaserIdx;
    if (this.activeChaserIdx >= 0 && this.activeChaserIdx < this.fielders.length) {
      const ch = this.fielders[this.activeChaserIdx];
      f.chaserX = ch.posX;
      f.chaserZ = ch.posZ;
      f.chaserRotY = ch.rotY;
      f.chaserBodyY = ch.rig.bodyPivot.position.y;
      f.chaserTorsoX = ch.rig.torso.rotation.x;
      f.chaserLArmX = ch.rig.leftArmPivot.rotation.x;
      f.chaserLegX = ch.rig.leftLegPivot.rotation.x;
      f.chaserLShinX = ch.rig.leftShinPivot.rotation.x;
      f.chaserRShinX = ch.rig.rightShinPivot.rotation.x;
      f.chaserArmX = ch.rig.rightArmPivot.rotation.x;
    } else {
      f.chaserX = 0;
      f.chaserZ = 0;
      f.chaserRotY = 0;
      f.chaserBodyY = 0;
      f.chaserTorsoX = 0.12;
      f.chaserLArmX = -0.22;
      f.chaserLegX = 0;
      f.chaserLShinX = 0.08;
      f.chaserRShinX = 0.08;
      f.chaserArmX = -0.22;
    }

    f.legUmpireX = this.legUmpirePos.x;
    f.legUmpireZ = this.legUmpirePos.z;
    f.legUmpireRotY = this.legUmpireHeading;
    f.legUmpireLArmX = this.legUmpire.leftArmPivot.rotation.x;
    f.legUmpireLArmZ = this.legUmpire.leftArmPivot.rotation.z;
    f.legUmpireRArmX = this.legUmpire.rightArmPivot.rotation.x;
    f.legUmpireRArmZ = this.legUmpire.rightArmPivot.rotation.z;
    f.legUmpireRForeX = this.legUmpire.rightForearmPivot.rotation.x;

    const w = this.ballPhysics.wickets;
    f.stumpTiltX0 = w.stumpTiltX[0];
    f.stumpTiltX1 = w.stumpTiltX[1];
    f.stumpTiltX2 = w.stumpTiltX[2];
    f.stumpTiltZ0 = w.stumpTiltZ[0];
    f.stumpTiltZ1 = w.stumpTiltZ[1];
    f.stumpTiltZ2 = w.stumpTiltZ[2];

    f.bail0X = w.bailPos[0].x;
    f.bail0Y = w.bailPos[0].y;
    f.bail0Z = w.bailPos[0].z;
    f.bail0RX = w.bailRot[0].x;
    f.bail0RY = w.bailRot[0].y;
    f.bail0RZ = w.bailRot[0].z;

    f.bail1X = w.bailPos[1].x;
    f.bail1Y = w.bailPos[1].y;
    f.bail1Z = w.bailPos[1].z;
    f.bail1RX = w.bailRot[1].x;
    f.bail1RY = w.bailRot[1].y;
    f.bail1RZ = w.bailRot[1].z;

    const sw = this.ballPhysics.southWickets;
    f.southStumpTiltX0 = sw.stumpTiltX[0];
    f.southStumpTiltX1 = sw.stumpTiltX[1];
    f.southStumpTiltX2 = sw.stumpTiltX[2];
    f.southStumpTiltZ0 = sw.stumpTiltZ[0];
    f.southStumpTiltZ1 = sw.stumpTiltZ[1];
    f.southStumpTiltZ2 = sw.stumpTiltZ[2];

    f.southBail0X = sw.bailPos[0].x;
    f.southBail0Y = sw.bailPos[0].y;
    f.southBail0Z = sw.bailPos[0].z;
    f.southBail0RX = sw.bailRot[0].x;
    f.southBail0RY = sw.bailRot[0].y;
    f.southBail0RZ = sw.bailRot[0].z;

    f.southBail1X = sw.bailPos[1].x;
    f.southBail1Y = sw.bailPos[1].y;
    f.southBail1Z = sw.bailPos[1].z;
    f.southBail1RX = sw.bailRot[1].x;
    f.southBail1RY = sw.bailRot[1].y;
    f.southBail1RZ = sw.bailRot[1].z;

    f.event = this.pendingReplayEvent;
    if (f.event && f.event !== 'throw_missed') {
      this.replayMarkers.push({ frame: frameIdx, type: f.event });
    }
    this.pendingReplayEvent = null;
  }

  private applyReplayFrame(f: ReplayFrame, frameIdx: number): void {
    this.ballMesh.position.set(f.ballPosX, f.ballPosY, f.ballPosZ);
    this.ballMesh.quaternion.set(f.ballQuatX, f.ballQuatY, f.ballQuatZ, f.ballQuatW);

    this.bowler.root.position.set(-0.34, 0.015, f.bowlerZ);
    this.bowler.root.rotation.y = f.bowlerRotY;
    this.bowler.bodyPivot.position.y = f.bowlerBodyY;
    this.bowler.leftArmPivot.rotation.x = f.bowlerLArmX;
    this.bowler.rightArmPivot.rotation.x = f.bowlerRArmX;
    this.bowler.leftLegPivot.rotation.x = f.bowlerLLegX;
    this.bowler.rightLegPivot.rotation.x = f.bowlerRLegX;
    this.bowler.leftShinPivot.rotation.x = Math.max(0, -f.bowlerLLegX * 0.75);
    this.bowler.rightShinPivot.rotation.x = Math.max(0, -f.bowlerRLegX * 0.75);

    this.batsman.root.position.set(f.batsmanX, 0.015, f.batsmanZ);
    this.batsman.root.rotation.y = f.batsmanRotY;
    this.batsman.bodyPivot.position.y = f.batsmanBodyY;
    this.batsman.torso.rotation.x = f.batsmanTorsoX;
    this.batsman.torso.rotation.y = f.batsmanTorsoY;
    this.batsman.leftArmPivot.rotation.x = f.batsmanLArmX;
    this.batsman.leftArmPivot.rotation.z = f.batsmanLArmZ;
    this.batsman.leftForearmPivot.rotation.x = f.batsmanLForeX;
    this.batsman.rightArmPivot.rotation.x = f.batsmanRArmX;
    this.batsman.rightArmPivot.rotation.z = f.batsmanRArmZ;
    this.batsman.rightForearmPivot.rotation.x = f.batsmanRForeX;
    this.batsman.leftLegPivot.rotation.x = f.batsmanLLegX;
    this.batsman.leftLegPivot.rotation.z = f.batsmanLLegZ;
    this.batsman.rightLegPivot.rotation.x = f.batsmanRLegX;
    this.batsman.rightLegPivot.rotation.z = f.batsmanRLegZ;
    this.batsman.leftShinPivot.rotation.x = Math.max(0.18, -f.batsmanLLegX * 0.65);
    this.batsman.rightShinPivot.rotation.x = f.batsmanRShinX;
    if (this.batsman.batGroup) {
      this.batsman.batGroup.rotation.set(f.batsmanBatRotX, f.batsmanBatRotY, f.batsmanBatRotZ);
    }

    this.nonStriker.root.position.set(0.85, 0.015, f.nonStrikerZ);
    this.nonStriker.root.rotation.y = f.nonStrikerRotY;
    this.nonStriker.bodyPivot.position.y = f.nonStrikerBodyY;
    this.nonStriker.torso.rotation.x = f.nonStrikerTorsoX;
    this.nonStriker.leftLegPivot.rotation.x = f.nonStrikerLegX;
    this.nonStriker.rightLegPivot.rotation.x = -f.nonStrikerLegX;
    this.nonStriker.leftShinPivot.rotation.x = Math.max(0, -f.nonStrikerLegX * 0.7);
    this.nonStriker.rightShinPivot.rotation.x = Math.max(0, f.nonStrikerLegX * 0.7);
    this.nonStriker.rightArmPivot.rotation.x = f.nonStrikerRArmX;
    this.nonStriker.rightForearmPivot.rotation.x = f.nonStrikerRForeX;

    this.keeper.root.position.set(f.keeperX, 0, f.keeperZ);
    this.keeper.bodyPivot.position.y = f.keeperBodyY;
    this.keeper.torso.rotation.x = f.keeperTorsoX;
    this.keeper.torso.rotation.z = f.keeperTorsoZ;
    this.keeper.leftArmPivot.rotation.x = f.keeperLArmX;
    this.keeper.leftArmPivot.rotation.z = f.keeperLArmZ;
    this.keeper.rightArmPivot.rotation.x = f.keeperRArmX;
    this.keeper.rightArmPivot.rotation.z = f.keeperRArmZ;
    this.keeper.leftForearmPivot.rotation.x = f.keeperLForeX;
    this.keeper.rightForearmPivot.rotation.x = f.keeperRForeX;
    this.keeper.leftLegPivot.rotation.x = f.keeperLLegX;
    this.keeper.rightLegPivot.rotation.x = f.keeperRLegX;
    this.keeper.leftShinPivot.rotation.x = f.keeperLShinX;
    this.keeper.rightShinPivot.rotation.x = f.keeperRShinX;

    if (f.chaserIdx >= 0 && f.chaserIdx < this.fielders.length) {
      const ch = this.fielders[f.chaserIdx];
      ch.rig.root.position.set(f.chaserX, 0, f.chaserZ);
      ch.rig.root.rotation.y = f.chaserRotY;
      ch.rig.bodyPivot.position.y = f.chaserBodyY;
      ch.rig.torso.rotation.x = f.chaserTorsoX;
      ch.rig.leftArmPivot.rotation.x = f.chaserLArmX;
      ch.rig.leftLegPivot.rotation.x = f.chaserLegX;
      ch.rig.rightLegPivot.rotation.x = -f.chaserLegX;
      ch.rig.leftShinPivot.rotation.x = f.chaserLShinX;
      ch.rig.rightShinPivot.rotation.x = f.chaserRShinX;
      ch.rig.rightArmPivot.rotation.x = f.chaserArmX;
    }

    this.legUmpire.root.position.set(f.legUmpireX, 0, f.legUmpireZ);
    this.legUmpire.root.rotation.y = f.legUmpireRotY;
    this.legUmpire.leftArmPivot.rotation.x = f.legUmpireLArmX;
    this.legUmpire.leftArmPivot.rotation.z = f.legUmpireLArmZ;
    this.legUmpire.rightArmPivot.rotation.x = f.legUmpireRArmX;
    this.legUmpire.rightArmPivot.rotation.z = f.legUmpireRArmZ;
    this.legUmpire.rightForearmPivot.rotation.x = f.legUmpireRForeX;

    this.northWickets.stumps[0].rotation.set(f.stumpTiltX0, 0, f.stumpTiltZ0);
    this.northWickets.stumps[1].rotation.set(f.stumpTiltX1, 0, f.stumpTiltZ1);
    this.northWickets.stumps[2].rotation.set(f.stumpTiltX2, 0, f.stumpTiltZ2);

    this.northWickets.bails[0].position.set(f.bail0X, f.bail0Y, f.bail0Z);
    this.northWickets.bails[0].rotation.set(f.bail0RX, f.bail0RY, f.bail0RZ);
    this.northWickets.bails[1].position.set(f.bail1X, f.bail1Y, f.bail1Z);
    this.northWickets.bails[1].rotation.set(f.bail1RX, f.bail1RY, f.bail1RZ);

    this.southWickets.stumps[0].rotation.set(f.southStumpTiltX0, 0, f.southStumpTiltZ0);
    this.southWickets.stumps[1].rotation.set(f.southStumpTiltX1, 0, f.southStumpTiltZ1);
    this.southWickets.stumps[2].rotation.set(f.southStumpTiltX2, 0, f.southStumpTiltZ2);

    this.southWickets.bails[0].position.set(f.southBail0X, f.southBail0Y, f.southBail0Z);
    this.southWickets.bails[0].rotation.set(f.southBail0RX, f.southBail0RY, f.southBail0RZ);
    this.southWickets.bails[1].position.set(f.southBail1X, f.southBail1Y, f.southBail1Z);
    this.southWickets.bails[1].rotation.set(f.southBail1RX, f.southBail1RY, f.southBail1RZ);

    this.updateHotSpotVisibilityForFrame(frameIdx);

    if (f.event && frameIdx > this.lastReplayEventIdx && !this.thirdReplayPaused) {
      this.lastReplayEventIdx = frameIdx;
      if (f.event === 'bounce') stadiumAudio.playBallBounce();
      else if (f.event === 'bat' || f.event === 'catch') stadiumAudio.playBatHit();
      else if (f.event === 'glove') stadiumAudio.playGloveHit();
      else if (f.event === 'pad') stadiumAudio.playPadHit();
      else if (f.event === 'stump' || f.event === 'stumping') stadiumAudio.playStumpHit();
    }
  }

  private updateCricketAction(simDt: number, rawDt: number): void {
    if (this.teamAppealAnimTimer > 0) {
      this.teamAppealAnimTimer = Math.max(0, this.teamAppealAnimTimer - simDt);
    }
    if (this.keeperStumpingTimer > 0) {
      this.keeperStumpingTimer = Math.max(0, this.keeperStumpingTimer - simDt);
    }

    if (!this.isReplaying) {
      if (
        this.phase === 'playing' &&
        this.viewMode === 'first' &&
        !this.decisionPending &&
        !this.inningsBreak &&
        !this.matchConcluded &&
        this.bowlingState === 'idle' &&
        this.autoNextBallTimer > 0
      ) {
        if (englishCommentary.isDeliverySyncBlocked()) {
          this.autoNextBallTimer = Math.max(this.autoNextBallTimer - rawDt, 0.08);
        } else {
          this.autoNextBallTimer -= rawDt;
          if (this.autoNextBallTimer <= 0) {
            this.autoNextBallTimer = -1;
            this.triggerBowl();
            return;
          }
        }
      }
      this.updateFieldersAI(simDt);
    }

    if (this.isReplaying) {
      if (this.viewMode === 'third' && this.activeThirdPanel === 'ball_tracking') {
        const total = this.ballTrackSamples.length;
        if (total === 0) return;
        if (!this.thirdReplayPaused) {
          this.ballTrackCursor += rawDt * 34 * this.thirdReplaySpeed;
          if (this.ballTrackCursor >= total - 1) {
            this.ballTrackCursor = total - 1;
            this.thirdReplayPaused = true;
            this.pushHudNow();
          }
        }
        const sIdx = THREE.MathUtils.clamp(Math.floor(this.ballTrackCursor), 0, total - 1);
        this.applyBallTrackingSample(sIdx);
        if (!this.thirdReplayPaused) {
          _spinAxis.set(0.35, 0.25, -0.9).normalize();
          _spinQuat.setFromAxisAngle(_spinAxis, rawDt * 22 * this.thirdReplaySpeed);
          this.ballMesh.quaternion.premultiply(_spinQuat).normalize();
        }
        return;
      }

      if (this.replayCount === 0) return;
      if (this.viewMode === 'third') {
        if (!this.thirdReplayPaused) {
          this.replayCursor += rawDt * 45 * this.thirdReplaySpeed;
          if (this.replayCursor >= this.replayCount - 1) {
            this.replayCursor = this.replayCount - 1;
            this.thirdReplayPaused = true;
            this.pushHudNow();
          }
        }
        const idx = THREE.MathUtils.clamp(Math.floor(this.replayCursor), 0, this.replayCount - 1);
        this.applyReplayFrame(this.replayFrames[idx], idx);
        return;
      }

      const replayRate = this.slowMotion ? 24 : 36;
      this.replayCursor += (simDt / (this.slowMotion ? 0.25 : 1.0)) * replayRate;
      const idx = Math.floor(this.replayCursor);
      if (idx >= this.replayCount) {
        this.stopReplay();
        return;
      }
      this.applyReplayFrame(this.replayFrames[idx], idx);
      return;
    }

    if (this.phase === 'toss') {
      return;
    }

    const isMenuPreview =
      this.phase === 'title' ||
      this.phase === 'setup' ||
      this.phase === 'tournament';
    if (isMenuPreview && this.bowlingState === 'idle') {
      this.titleAutoBowlTimer -= simDt;
      if (this.titleAutoBowlTimer <= 0) {
        this.titleAutoBowlTimer = 4.5;
        this.startNewDelivery();
      }
    }

    this.actionTimer += simDt;
    const t = this.actionTimer;
    const isAppealingAnim = this.teamAppealAnimTimer > 0;

    if (this.bowlingState === 'idle') {
      const bDamp = 1 - Math.exp(-9 * simDt);
      this.bowler.root.position.x = THREE.MathUtils.lerp(this.bowler.root.position.x, -0.34, bDamp);
      this.bowler.root.position.y = 0.015;
      this.bowler.root.position.z = THREE.MathUtils.lerp(this.bowler.root.position.z, 21.5, bDamp);
      this.bowler.root.rotation.y = THREE.MathUtils.lerp(
        this.bowler.root.rotation.y,
        Math.PI - 0.032,
        bDamp,
      );
      if (isAppealingAnim) {
        this.bowler.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.bowler.leftArmPivot.rotation.x,
          -Math.PI * 0.85,
          bDamp * 1.4,
        );
        this.bowler.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.bowler.rightArmPivot.rotation.x,
          -Math.PI * 0.85,
          bDamp * 1.4,
        );
        this.bowler.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.bowler.leftForearmPivot.rotation.x,
          -0.15,
          bDamp * 1.4,
        );
        this.bowler.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
          this.bowler.rightForearmPivot.rotation.x,
          -0.15,
          bDamp * 1.4,
        );
      } else {
        const breathe = Math.sin(this.elapsed * 2.2) * 0.025;
        this.bowler.torso.rotation.x = THREE.MathUtils.lerp(this.bowler.torso.rotation.x, breathe, bDamp);
        this.bowler.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.leftArmPivot.rotation.x, 0, bDamp);
        this.bowler.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.rightArmPivot.rotation.x, -0.18, bDamp);
        this.bowler.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.leftForearmPivot.rotation.x, -0.3, bDamp);
        this.bowler.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.rightForearmPivot.rotation.x, -0.35, bDamp);
        this.bowler.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.leftLegPivot.rotation.x, 0, bDamp);
        this.bowler.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.rightLegPivot.rotation.x, 0, bDamp);
        this.bowler.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.leftShinPivot.rotation.x, 0, bDamp);
        this.bowler.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.rightShinPivot.rotation.x, 0, bDamp);
        this.bowler.bodyPivot.position.y = THREE.MathUtils.lerp(this.bowler.bodyPivot.position.y, 0, bDamp);

        if (!this.ballPhysics.active && this.bowler.ballMount) {
          this.bowler.ballMount.getWorldPosition(_ballWorldPos);
          this.ballMesh.position.copy(_ballWorldPos);
        }
      }
    } else if (this.bowlingState === 'runup') {
      const isSpin = this.bowlingType === 'off_spin' || this.bowlingType === 'leg_spin';
      const runDur = isSpin ? 1.5 : 1.8;
      const startZ = isSpin ? 15.2 : 21.5;

      if (t < runDur) {
        const p = t / runDur;
        const z = THREE.MathUtils.lerp(startZ, 9.25, p * p * 0.35 + p * 0.65);
        this.bowler.root.position.set(-0.34, 0.015, z);
        this.bowler.root.rotation.y = Math.PI - 0.032;
        const cadence = isSpin ? 10.5 : 15.0;
        const runSwing = Math.sin(t * cadence);
        const stepSign = runSwing >= 0 ? 1 : -1;
        if (stepSign !== this.bowlerStepSign) {
          this.bowlerStepSign = stepSign;
          if (this.phase === 'playing') stadiumAudio.playBowlerStep();
        }
        const amp = isSpin ? 0.55 : 0.78;
        this.bowler.leftLegPivot.rotation.x = runSwing * amp;
        this.bowler.rightLegPivot.rotation.x = -runSwing * amp;
        this.bowler.leftShinPivot.rotation.x = Math.max(0, -runSwing * amp * 1.15);
        this.bowler.rightShinPivot.rotation.x = Math.max(0, runSwing * amp * 1.15);
        this.bowler.leftArmPivot.rotation.x = -runSwing * amp * 0.8;
        this.bowler.leftForearmPivot.rotation.x = -0.85;
        this.bowler.rightForearmPivot.rotation.x = p > 0.76 ? -0.05 : -0.85;
        this.bowler.rightArmPivot.rotation.x =
          p > 0.76 ? -Math.PI * 1.22 * ((p - 0.76) / 0.24) : runSwing * amp * 0.8;
        this.bowler.bodyPivot.position.y = Math.abs(Math.cos(t * cadence)) * (isSpin ? 0.05 : 0.085);

        if (this.bowler.ballMount) {
          this.bowler.ballMount.getWorldPosition(_ballWorldPos);
          this.ballMesh.position.copy(_ballWorldPos);
        }
      } else {
        this.bowlingState = 'delivery';
        this.actionTimer = 0;
      }
    } else if (this.bowlingState === 'delivery') {
      const releaseTime = 0.13;
      const followDur = 0.98;
      const overstep = this.deliveryOverstep;
      const releaseZStart = overstep ? 8.65 : 9.25;

      if (t < 0.34) {
        const p = t / 0.34;
        const z = THREE.MathUtils.lerp(releaseZStart, releaseZStart - 1.05, p);
        this.bowler.root.position.set(-0.34, 0.015, z);
        this.bowler.root.rotation.y = Math.PI - 0.032;
        this.bowler.rightArmPivot.rotation.x = -Math.PI * 1.22 + p * Math.PI * 1.0;
        this.bowler.rightForearmPivot.rotation.x = -0.04;
        this.bowler.leftArmPivot.rotation.x = 0.65 - p * 1.25;
        this.bowler.leftForearmPivot.rotation.x = -0.45;
        this.bowler.leftLegPivot.rotation.x = -0.35;
        this.bowler.leftShinPivot.rotation.x = 0.12;
        this.bowler.rightLegPivot.rotation.x = 0.42 * p;
        this.bowler.rightShinPivot.rotation.x = 0.55 * p;
        this.bowler.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.14;

        if (!this.releasedThisBall && t >= releaseTime && this.bowler.ballMount) {
          this.releasedThisBall = true;
          this.deliveryPhase = 'batting';
          this.deliveryStartFrame = Math.max(0, this.replayCount - 10);
          this.bowler.root.updateMatrixWorld(true);
          this.bowler.ballMount.getWorldPosition(_ballWorldPos);

          const variation = this.deliveryLineVariation;
          const wideBall = this.deliveryWide;

          this.ballPhysics.launchDelivery(
            this.bowlingType,
            this.bowlingSpeedKmh,
            _ballWorldPos,
            variation,
            overstep,
            wideBall,
            this.deliveryVariationMode,
          );
          if (this.phase === 'playing') stadiumAudio.playBowlingRelease();
          this.lastOutcome = overstep ? 'NO BALL' : 'IN FLIGHT';
        } else if (!this.releasedThisBall && this.bowler.ballMount) {
          this.bowler.ballMount.getWorldPosition(_ballWorldPos);
          this.ballMesh.position.copy(_ballWorldPos);
        }
      } else if (t < followDur) {
        const p = (t - 0.34) / (followDur - 0.34);
        const z = THREE.MathUtils.lerp(8.2, 5.8, 1 - Math.pow(1 - p, 2));
        this.bowler.root.position.set(-0.34, 0.015, z);
        if (isAppealingAnim) {
          this.bowler.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.leftArmPivot.rotation.x, -Math.PI * 0.85, 0.3);
          this.bowler.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.bowler.rightArmPivot.rotation.x, -Math.PI * 0.85, 0.3);
        } else {
          this.bowler.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-0.22 * Math.PI, 0, p);
          this.bowler.leftArmPivot.rotation.x = THREE.MathUtils.lerp(-0.6, 0, p);
          this.bowler.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(-0.04, -0.25, p);
          this.bowler.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(-0.45, -0.25, p);
        }
        this.bowler.leftLegPivot.rotation.x = Math.sin(p * Math.PI * 2) * 0.3 * (1 - p);
        this.bowler.rightLegPivot.rotation.x = -Math.sin(p * Math.PI * 2) * 0.3 * (1 - p);
        this.bowler.leftShinPivot.rotation.x = 0.2 * (1 - p);
        this.bowler.rightShinPivot.rotation.x = 0.2 * (1 - p);
        this.bowler.bodyPivot.position.y = 0;
      } else {
        this.bowlingState = 'walkback';
        this.actionTimer = 0;
      }
    } else if (this.bowlingState === 'walkback') {
      const walkDur = 1.75;
      const p = Math.min(t / walkDur, 1);
      const smoothP = p * p * (3 - 2 * p);
      const z = THREE.MathUtils.lerp(5.8, 21.5, smoothP);
      this.bowler.root.position.set(-0.34, 0.015, z);
      this.bowler.root.rotation.y =
        p < 0.84 ? 0 : THREE.MathUtils.lerp(0, Math.PI - 0.032, (p - 0.84) / 0.16);
      if (isAppealingAnim) {
        this.bowler.leftArmPivot.rotation.x = -Math.PI * 0.85;
        this.bowler.rightArmPivot.rotation.x = -Math.PI * 0.85;
      } else {
        const walkSwing = Math.sin(t * 7.2) * 0.34 * (1 - p * 0.45);
        this.bowler.leftLegPivot.rotation.x = walkSwing;
        this.bowler.rightLegPivot.rotation.x = -walkSwing;
        this.bowler.leftShinPivot.rotation.x = Math.max(0, -walkSwing * 0.7);
        this.bowler.rightShinPivot.rotation.x = Math.max(0, walkSwing * 0.7);
        this.bowler.leftArmPivot.rotation.x = -walkSwing * 0.55;
        this.bowler.rightArmPivot.rotation.x = walkSwing * 0.55;
        this.bowler.leftForearmPivot.rotation.x = -0.25;
        this.bowler.rightForearmPivot.rotation.x = -0.25;
      }

      if (p >= 1) {
        this.bowlingState = 'idle';
        this.actionTimer = 0;
        if (this.phase === 'playing' && !this.decisionScoredForBall && this.activeAppeal === 'NONE' && !this.isRunning) {
          this.finalizeSettledDeliveryFromPhysics();
        }
      }
    }

    // Hard lock: disable batting once ball passes stumps or enters fielding/running/throw states
    if (
      this.ballPhysics.inThrowMode ||
      this.isRunning ||
      this.ballCollectedByFielder ||
      (this.ballPhysics.active && this.ballPhysics.pos.z <= -10.5)
    ) {
      this.batDisabledForDelivery = true;
      if (this.deliveryPhase === 'batting') {
        this.deliveryPhase = this.isRunning ? 'running' : 'ball_in_play';
      }
      if (this.ballPhysics.inThrowMode || this.isRunning || this.ballCollectedByFielder) {
        this.batsmanSwinging = false;
      }
    }

    // AI Batsman reaction strictly permitted ONLY in 'batting' phase before contact/throw/running
    if (
      this.deliveryPhase === 'batting' &&
      !this.batDisabledForDelivery &&
      !this.shotTriggeredForBall &&
      this.ballPhysics.active &&
      !this.ballPhysics.inThrowMode &&
      !this.isRunning &&
      !this.ballCollectedByFielder &&
      this.ballPhysics.vel.z < -1.0
    ) {
      const prediction = predictBallAtBatter(
        this.ballPhysics.pos,
        this.ballPhysics.vel,
        -8.6,
        this.bowlingType,
        this.ballPhysics.radius,
        this.ballPhysics.pitchCount > 0,
        this.ballPhysics.swingAccelX,
        this.ballPhysics.magnusDip,
        this.ballPhysics.seamTurnX,
        this.deliveryVariationMode,
      );

      if (prediction && prediction.tta <= 0.27) {
        this.shotTriggeredForBall = true;
        const plan = planBatsmanShot(
          prediction,
          this.bowlingType,
          this.deliveryIndex,
          {
            innings: this.score.innings,
            runs: this.score.runs,
            wickets: this.score.wickets,
            balls: this.score.balls,
            totalOvers: this.score.totalOvers,
            targetRuns: this.score.targetRuns,
            pitchCondition: this.matchConfig.pitchCondition,
            weatherCondition: this.matchConfig.weatherCondition,
            strikerRole: this.roster.batters[this.roster.strikerIdx]?.role,
            powerplay: this.getCurrentPowerplayInfo(),
          },
          this.deliveryVariationMode,
        );
        this.currentShotPlan = plan;

        if (!plan.shouldLeave) {
          calibrateShotPlanToRig(
            this.batsman,
            plan,
            prediction,
            this.ballPhysics.vel.z,
            -8.84,
          );
          this.batsmanSwinging = true;
          this.shotProgress = 0;
          this.activeShotType = plan.shotType;
          this.lastShotType = plan.shotType;
          this.activeShotPower = plan.shotPower;
          this.shotOffsetAngle = plan.shotOffsetAngle;
        }
      }
    }

    if (this.missedShotTimer > 0) {
      this.missedShotTimer = Math.max(0, this.missedShotTimer - simDt);
    }

    // Synchronized Running Between Wickets, Dynamic Turn/Retreat Decisions, Diving & Run-Out Check
    if (this.isRunning && !this.ballPhysics.telemetry.crossedBoundary) {
      const strikerOriginZ = this.strikerAtNorth ? -8.84 : 8.84;
      const nonStrikerOriginZ = this.strikerAtNorth ? 8.84 : -8.84;
      const strikerMoved = Math.abs(this.batsmanZ - strikerOriginZ);
      const nonStrikerMoved = Math.abs(this.nonStrikerZ - nonStrikerOriginZ);

      // If fielder collects the ball while batters have barely stepped out, retreat safely instead of sprinting into a hopeless run-out
      if (
        this.ballCollectedByFielder &&
        !this.strikerRetreating &&
        !this.nonStrikerRetreating &&
        strikerMoved < 1.85 &&
        nonStrikerMoved < 1.85
      ) {
        if (strikerMoved < 0.35 && nonStrikerMoved < 0.35) {
          this.batsmanZ = strikerOriginZ;
          this.nonStrikerZ = nonStrikerOriginZ;
          this.runTargetTotal = this.runsCompletedOnBall;
          this.isRunning = false;
          this.strikerDiving = false;
          this.nonStrikerDiving = false;
          this.deliveryPhase = this.ballPhysics.inThrowMode ? 'run_out_check' : 'delivery_complete';
          this.nonStriker.bodyPivot.position.y = 0;
          this.nonStriker.torso.rotation.set(0, 0, 0);
          this.nonStriker.leftLegPivot.rotation.x = 0;
          this.nonStriker.rightLegPivot.rotation.x = 0;
          this.nonStriker.leftShinPivot.rotation.x = 0.12;
          this.nonStriker.rightShinPivot.rotation.x = 0.12;
          this.lastOutcome =
            this.runsCompletedOnBall > 0
              ? `${this.runsCompletedOnBall} ${this.runsCompletedOnBall === 1 ? 'RUN' : 'RUNS'}`
              : 'NO RUN';
        } else {
          this.strikerRetreating = true;
          this.nonStrikerRetreating = true;
          this.strikerTargetEnd = this.strikerAtNorth ? 'north' : 'south';
          this.nonStrikerTargetEnd = this.strikerAtNorth ? 'south' : 'north';
          this.runTargetTotal = this.runsCompletedOnBall;
        }
      }

      if (this.isRunning) {
        const legTargetEnd: 'north' | 'south' = this.strikerTargetEnd;
        const isShortTurnThisLeg =
          !this.strikerRetreating &&
          this.currentTurnShortTarget === legTargetEnd &&
          !this.shortRunDetected;
        const targetStrikerZ = isShortTurnThisLeg
          ? legTargetEnd === 'south'
            ? 8.62
            : -8.62
          : this.strikerTargetEnd === 'south'
            ? 8.84
            : -8.84;
        const targetNonStrikerZ = this.nonStrikerTargetEnd === 'south' ? 8.84 : -8.84;

        const distLeftStriker = Math.abs(targetStrikerZ - this.batsmanZ);
        const distLeftNonStriker = Math.abs(targetNonStrikerZ - this.nonStrikerZ);
        const underPressure = this.ballCollectedByFielder || this.ballPhysics.inThrowMode;

        this.strikerDiving = underPressure && distLeftStriker < 2.35 && distLeftStriker > 0.12;
        this.nonStrikerDiving = underPressure && distLeftNonStriker < 2.35 && distLeftNonStriker > 0.12;

        const runSpeed =
          this.strikerDiving || this.nonStrikerDiving ? 7.4 : underPressure ? 6.95 : 6.5;
        const dirStriker = Math.sign(targetStrikerZ - this.batsmanZ);
        const dirNonStriker = Math.sign(targetNonStrikerZ - this.nonStrikerZ);

        // Clamp per-frame motion so runners never overshoot or oscillate across the popping crease
        this.batsmanZ += dirStriker * Math.min(distLeftStriker, runSpeed * simDt);
        this.nonStrikerZ += dirNonStriker * Math.min(distLeftNonStriker, runSpeed * simDt);
        this.runningPhaseCycle += simDt * 14.5;
        const legSwing = Math.sin(this.runningPhaseCycle) * 0.7;

        const nearCrease = distLeftStriker < 1.35;

        if (dirStriker !== 0) {
          this.batsman.root.rotation.y = dirStriker > 0 ? 0 : Math.PI;
        }
        if (this.strikerDiving) {
          this.batsman.torso.rotation.set(1.08, 0, 0);
          this.batsman.bodyPivot.position.y = -0.38;
          this.batsman.leftLegPivot.rotation.set(-0.35, 0, 0);
          this.batsman.rightLegPivot.rotation.set(0.45, 0, 0);
          this.batsman.leftShinPivot.rotation.x = 0.25;
          this.batsman.rightShinPivot.rotation.x = 0.2;
          this.batsman.leftArmPivot.rotation.set(0.35, 0, 0);
          this.batsman.rightArmPivot.rotation.set(-2.05, 0, 0);
          this.batsman.leftForearmPivot.rotation.x = -0.4;
          this.batsman.rightForearmPivot.rotation.x = -0.08;
        } else {
          this.batsman.torso.rotation.set(0.14, 0, 0);
          this.batsman.leftLegPivot.rotation.set(legSwing, 0, 0);
          this.batsman.rightLegPivot.rotation.set(-legSwing, 0, 0);
          this.batsman.leftShinPivot.rotation.x = Math.max(0, -legSwing * 0.85);
          this.batsman.rightShinPivot.rotation.x = Math.max(0, legSwing * 0.85);
          this.batsman.leftArmPivot.rotation.set(-legSwing * 0.72, 0, 0);
          this.batsman.rightArmPivot.rotation.set(nearCrease ? -1.15 : legSwing * 0.72, 0, 0);
          this.batsman.leftForearmPivot.rotation.x = -0.95;
          this.batsman.rightForearmPivot.rotation.x = nearCrease ? -0.15 : -0.95;
          this.batsman.bodyPivot.position.y = Math.abs(Math.cos(this.runningPhaseCycle)) * 0.06;
        }
        if (this.batsman.batGroup) this.batsman.batGroup.rotation.set(0, Math.PI * 0.5, 0);

        if (dirNonStriker !== 0) {
          this.nonStriker.root.rotation.y = dirNonStriker > 0 ? 0 : Math.PI;
        }
        if (this.nonStrikerDiving) {
          this.nonStriker.torso.rotation.set(1.08, 0, 0);
          this.nonStriker.bodyPivot.position.y = -0.38;
          this.nonStriker.leftLegPivot.rotation.x = -0.35;
          this.nonStriker.rightLegPivot.rotation.x = 0.45;
          this.nonStriker.leftShinPivot.rotation.x = 0.25;
          this.nonStriker.rightShinPivot.rotation.x = 0.2;
          this.nonStriker.leftArmPivot.rotation.x = 0.35;
          this.nonStriker.rightArmPivot.rotation.x = -2.05;
          this.nonStriker.leftForearmPivot.rotation.x = -0.4;
          this.nonStriker.rightForearmPivot.rotation.x = -0.08;
        } else {
          this.nonStriker.torso.rotation.set(0.14, 0, 0);
          this.nonStriker.leftLegPivot.rotation.x = -legSwing;
          this.nonStriker.rightLegPivot.rotation.x = legSwing;
          this.nonStriker.leftShinPivot.rotation.x = Math.max(0, legSwing * 0.85);
          this.nonStriker.rightShinPivot.rotation.x = Math.max(0, -legSwing * 0.85);
          this.nonStriker.leftArmPivot.rotation.x = legSwing * 0.72;
          this.nonStriker.rightArmPivot.rotation.x = distLeftNonStriker < 1.35 ? -1.15 : -legSwing * 0.72;
          this.nonStriker.leftForearmPivot.rotation.x = -0.95;
          this.nonStriker.rightForearmPivot.rotation.x = distLeftNonStriker < 1.35 ? -0.15 : -0.95;
          this.nonStriker.bodyPivot.position.y = Math.abs(Math.cos(this.runningPhaseCycle)) * 0.06;
        }

        const reachedStriker = Math.abs(targetStrikerZ - this.batsmanZ) < 0.06;
        const reachedNonStriker = Math.abs(targetNonStrikerZ - this.nonStrikerZ) < 0.06;
        if (reachedStriker && reachedNonStriker) {
          this.batsmanZ = targetStrikerZ;
          this.nonStrikerZ = targetNonStrikerZ;

          if (this.strikerRetreating || this.nonStrikerRetreating) {
            this.strikerRetreating = false;
            this.nonStrikerRetreating = false;
            this.isRunning = false;
            this.strikerDiving = false;
            this.nonStrikerDiving = false;
            this.deliveryPhase = this.ballPhysics.inThrowMode ? 'run_out_check' : 'delivery_complete';
            this.batsman.leftLegPivot.rotation.x = 0;
            this.batsman.rightLegPivot.rotation.x = 0;
            this.batsman.leftShinPivot.rotation.x = 0.15;
            this.batsman.rightShinPivot.rotation.x = 0.15;
            this.nonStriker.bodyPivot.position.y = 0;
            this.nonStriker.torso.rotation.set(0, 0, 0);
            this.nonStriker.leftLegPivot.rotation.x = 0;
            this.nonStriker.rightLegPivot.rotation.x = 0;
            this.nonStriker.leftShinPivot.rotation.x = 0.15;
            this.nonStriker.rightShinPivot.rotation.x = 0.15;
            if (!this.ballPhysics.telemetry.runOutAttempted) {
              this.lastOutcome =
                this.runsCompletedOnBall > 0
                  ? `${this.runsCompletedOnBall} ${this.runsCompletedOnBall === 1 ? 'RUN' : 'RUNS'}`
                  : 'NO RUN';
            }
          } else {
            this.strikerAtNorth = !this.strikerAtNorth;

            if (isShortTurnThisLeg) {
              this.currentTurnShortTarget = null;
              this.shortRunDetected = true;
              this.shortRunCount += 1;
              this.shortRunEnd = legTargetEnd;
              this.shortRunMarginMeters = -0.22;
              this.runTargetTotal = Math.max(1, this.runTargetTotal - 1);
              if (!this.shortRunReplayMarked) {
                this.shortRunReplayMarked = true;
                this.pendingReplayEvent = 'short_run';
              }
              this.decisionPending = true;
              this.activeAppeal = 'SHORT_RUN';
              this.appealMessage = 'LEG UMPIRE ALERT! Batter turned short of crease — Confirm SHORT RUN!';
              this.suggestedDecision = 'SHORT_RUN';
              this.suggestedHint = 'Leg Umpire spotted SHORT RUN (22cm short) — Signal SHORT RUN';
              this.triggerLegUmpireObservation('SHORT_RUN');
              this.strikerTargetEnd = this.strikerAtNorth ? 'south' : 'north';
              this.nonStrikerTargetEnd = this.strikerAtNorth ? 'north' : 'south';
            } else {
              this.runsCompletedOnBall += 1;
              const runTel = this.ballPhysics.telemetry;
              if (
                (runTel.hitBat || runTel.hitGlove) &&
                !runTel.bowlerOverstepped &&
                !runTel.crossedBoundary
              ) {
                this.applyAutomaticBatRun();
              }
              // Re-evaluate live ball & fielder positions before committing to another run
              this.evaluateFieldAndRunningPlan(true);
            }

            if (
              !this.isRunning ||
              this.ballCollectedByFielder ||
              this.runsCompletedOnBall >= this.runTargetTotal
            ) {
              this.isRunning = false;
              this.strikerDiving = false;
              this.nonStrikerDiving = false;
              this.deliveryPhase = this.ballPhysics.inThrowMode ? 'run_out_check' : 'delivery_complete';
              this.batsman.leftLegPivot.rotation.x = 0;
              this.batsman.rightLegPivot.rotation.x = 0;
              this.batsman.leftShinPivot.rotation.x = 0.15;
              this.batsman.rightShinPivot.rotation.x = 0.15;
              this.nonStriker.bodyPivot.position.y = 0;
              this.nonStriker.torso.rotation.set(0, 0, 0);
              this.nonStriker.leftLegPivot.rotation.x = 0;
              this.nonStriker.rightLegPivot.rotation.x = 0;
              this.nonStriker.leftShinPivot.rotation.x = 0.15;
              this.nonStriker.rightShinPivot.rotation.x = 0.15;
              if (!this.ballPhysics.telemetry.runOutAttempted && !this.shortRunDetected) {
                this.lastOutcome = `${this.runsCompletedOnBall} ${this.runsCompletedOnBall === 1 ? 'RUN' : 'RUNS'}`;
              } else if (this.shortRunDetected) {
                this.lastOutcome = 'SHORT RUN CHECK';
              }
            }
          }
        }
        this.batsman.root.position.set(0.28, 0.015, this.batsmanZ);
        this.nonStriker.root.position.set(0.85, 0.015, this.nonStrikerZ);
      }
    } else if (this.batsmanSwinging && this.currentShotPlan) {
      const tel = this.ballPhysics.telemetry;
      this.shotProgress += simDt * this.currentShotPlan.swingRate;
      if (this.shotProgress >= 1) {
        this.batsmanSwinging = false;
        this.shotProgress = 0;
        if (!tel.hitBat && !tel.hitGlove) {
          this.missedShotTimer = 0.36;
        }
      } else {
        const pose = computeSwingingBatsmanPose(this.shotProgress, this.currentShotPlan, -8.84);
        this.batsmanX = pose.footX;
        this.batsmanZ = pose.footZ;
        applyBatsmanPose(this.batsman, pose);

        // Genuine Hit Wicket collision check if batter steps back onto north stumps
        if (this.batsmanZ <= -9.85 && !this.hitWicketTriggeredForBall && this.ballPhysics.active) {
          this.hitWicketTriggeredForBall = true;
          this.ballPhysics.triggerHitWicket();
          this.syncWicketMeshes();
          this.pendingReplayEvent = 'stump';
          this.lastOutcome = 'HIT WICKET!';
          if (this.phase === 'playing') stadiumAudio.playStumpHit();
          this.raiseAppealAlert('HIT_WICKET', 'HIT WICKET APPEAL! Batter clipped the stumps!');
        }
      }
    } else if (this.missedShotTimer > 0) {
      const batDamp = 1 - Math.exp(-12 * simDt);
      const mp = Math.sin((this.missedShotTimer / 0.36) * Math.PI);
      this.batsman.torso.rotation.set(0, -mp * 0.45, 0);
      this.batsman.headPivot.rotation.y = Math.PI * 0.42 - mp * 0.5;
      this.batsman.rightArmPivot.rotation.set(-0.32 - mp * 0.2, 0, -0.15);
      this.batsman.leftArmPivot.rotation.set(-0.32 - mp * 0.2, 0, 0.24);
      this.batsman.bodyPivot.position.y = THREE.MathUtils.lerp(this.batsman.bodyPivot.position.y, -0.06, batDamp);
    } else {
      const batDamp = 1 - Math.exp(-10 * simDt);
      const atSouthEnd = Math.abs(this.batsmanZ - (-8.84)) > 1.0;
      if (atSouthEnd) {
        this.batsmanX = THREE.MathUtils.lerp(this.batsmanX, 0.28, batDamp);
        this.batsman.root.position.set(this.batsmanX, 0.015, this.batsmanZ);
        this.batsman.root.rotation.y = THREE.MathUtils.lerp(this.batsman.root.rotation.y, Math.PI, batDamp);
        this.batsman.headPivot.rotation.y = THREE.MathUtils.lerp(this.batsman.headPivot.rotation.y, 0, batDamp);
        this.batsman.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightArmPivot.rotation.x, -0.22, batDamp);
        this.batsman.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.rightArmPivot.rotation.z, -0.08, batDamp);
        this.batsman.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftArmPivot.rotation.x, -0.22, batDamp);
        this.batsman.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.leftArmPivot.rotation.z, 0.08, batDamp);
        this.batsman.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftForearmPivot.rotation.x, -0.35, batDamp);
        this.batsman.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightForearmPivot.rotation.x, -0.35, batDamp);
        this.batsman.torso.rotation.x = THREE.MathUtils.lerp(this.batsman.torso.rotation.x, 0, batDamp);
        this.batsman.torso.rotation.y = THREE.MathUtils.lerp(this.batsman.torso.rotation.y, 0, batDamp);
        this.batsman.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftLegPivot.rotation.x, 0, batDamp);
        this.batsman.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightLegPivot.rotation.x, 0, batDamp);
        this.batsman.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftShinPivot.rotation.x, 0.1, batDamp);
        this.batsman.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightShinPivot.rotation.x, 0.1, batDamp);
        this.batsman.bodyPivot.position.y = THREE.MathUtils.lerp(this.batsman.bodyPivot.position.y, 0, batDamp);
        if (this.batsman.batGroup) {
          this.batsman.batGroup.rotation.x = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.x, 0, batDamp);
          this.batsman.batGroup.rotation.y = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.y, Math.PI * 0.5, batDamp);
          this.batsman.batGroup.rotation.z = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.z, 0, batDamp);
        }
      } else {
        const tap = Math.max(0, Math.sin(this.elapsed * 3.6)) * 0.08;
        this.batsmanX = THREE.MathUtils.lerp(this.batsmanX, 0.24, batDamp);
        this.batsmanZ = THREE.MathUtils.lerp(this.batsmanZ, -8.84, batDamp);
        this.batsman.root.position.set(this.batsmanX, 0.015, this.batsmanZ);
        this.batsman.root.rotation.y = THREE.MathUtils.lerp(this.batsman.root.rotation.y, -Math.PI * 0.46, batDamp);
        this.batsman.headPivot.rotation.y = THREE.MathUtils.lerp(this.batsman.headPivot.rotation.y, Math.PI * 0.42, batDamp);
        this.batsman.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightArmPivot.rotation.x, -0.26 - tap, batDamp);
        this.batsman.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.rightArmPivot.rotation.z, -0.15, batDamp);
        this.batsman.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftArmPivot.rotation.x, -0.28 - tap, batDamp);
        this.batsman.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.leftArmPivot.rotation.z, 0.24, batDamp);
        this.batsman.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftForearmPivot.rotation.x, -0.58, batDamp);
        this.batsman.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightForearmPivot.rotation.x, -0.52, batDamp);
        this.batsman.torso.rotation.x = THREE.MathUtils.lerp(this.batsman.torso.rotation.x, 0, batDamp);
        this.batsman.torso.rotation.y = THREE.MathUtils.lerp(this.batsman.torso.rotation.y, 0, batDamp);
        this.batsman.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftLegPivot.rotation.x, -0.18, batDamp);
        this.batsman.leftLegPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.leftLegPivot.rotation.z, 0, batDamp);
        this.batsman.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightLegPivot.rotation.x, -0.18, batDamp);
        this.batsman.rightLegPivot.rotation.z = THREE.MathUtils.lerp(this.batsman.rightLegPivot.rotation.z, 0, batDamp);
        this.batsman.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.leftShinPivot.rotation.x, 0.28, batDamp);
        this.batsman.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.batsman.rightShinPivot.rotation.x, 0.28, batDamp);
        this.batsman.bodyPivot.position.y = THREE.MathUtils.lerp(this.batsman.bodyPivot.position.y, -0.06, batDamp);
        if (this.batsman.batGroup) {
          this.batsman.batGroup.rotation.x = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.x, 0, batDamp);
          this.batsman.batGroup.rotation.y = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.y, Math.PI * 0.5, batDamp);
          this.batsman.batGroup.rotation.z = THREE.MathUtils.lerp(this.batsman.batGroup.rotation.z, 0, batDamp);
        }
      }
      this.nonStriker.bodyPivot.position.y = THREE.MathUtils.lerp(this.nonStriker.bodyPivot.position.y, 0, batDamp);
      this.nonStriker.torso.rotation.x = THREE.MathUtils.lerp(this.nonStriker.torso.rotation.x, 0, batDamp);
      this.nonStriker.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.nonStriker.leftArmPivot.rotation.x, -0.32, batDamp);
      this.nonStriker.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.nonStriker.rightArmPivot.rotation.x, -0.32, batDamp);
      this.nonStriker.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.nonStriker.leftForearmPivot.rotation.x, -0.65, batDamp);
      this.nonStriker.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.nonStriker.rightForearmPivot.rotation.x, -0.65, batDamp);
    }

    if (this.keeperActionTimer > 0) {
      this.keeperActionTimer = Math.max(0, this.keeperActionTimer - simDt);
      if (this.keeperActionTimer === 0 && this.keeperActionState !== 'ready') {
        this.keeperActionState = 'ready';
      }
    }

    // Wicketkeeper lateral tracking, jumping, diving, catching, dropped catch & stumping animation
    const ballApproachingNorth =
      this.ballPhysics.active &&
      !this.ballPhysics.inThrowMode &&
      this.ballPhysics.vel.z < -0.5 &&
      this.ballPhysics.pos.z < -1.5 &&
      this.ballPhysics.pos.z > -13.8;
    const kDamp = 1 - Math.exp(-9 * simDt);

    if (this.keeperStumpingTimer > 0) {
      this.keeperZ = THREE.MathUtils.lerp(this.keeperZ, -10.38, kDamp * 1.6);
      this.keeperX = THREE.MathUtils.lerp(this.keeperX, 0.0, kDamp * 1.6);
      this.keeper.leftArmPivot.rotation.set(-1.25, 0, 0);
      this.keeper.rightArmPivot.rotation.set(-1.25, 0, 0);
      this.keeper.leftForearmPivot.rotation.x = -0.2;
      this.keeper.rightForearmPivot.rotation.x = -0.2;
      this.keeper.bodyPivot.position.y = -0.14;
      this.keeper.torso.rotation.set(0.32, 0, 0);
    } else if (this.keeperActionState === 'dropped' && this.keeperActionTimer > 0) {
      // Recoil / dismay after dropping a catch off fingertips
      this.keeper.bodyPivot.position.y = THREE.MathUtils.lerp(this.keeper.bodyPivot.position.y, -0.04, kDamp);
      this.keeper.torso.rotation.x = THREE.MathUtils.lerp(this.keeper.torso.rotation.x, 0.28, kDamp);
      this.keeper.torso.rotation.z = THREE.MathUtils.lerp(this.keeper.torso.rotation.z, 0, kDamp);
      this.keeper.leftArmPivot.rotation.set(-0.95, 0, 0.45);
      this.keeper.rightArmPivot.rotation.set(-0.95, 0, -0.45);
      this.keeper.leftForearmPivot.rotation.x = -0.85;
      this.keeper.rightForearmPivot.rotation.x = -0.85;
    } else if (this.keeperActionState === 'missed' && this.keeperActionTimer > 0) {
      // Outstretched dive / reach follow-through after ball beats keeper gloves
      const lean = this.keeperDiveDir * 0.62;
      this.keeper.bodyPivot.position.y = THREE.MathUtils.lerp(this.keeper.bodyPivot.position.y, -0.34, kDamp);
      this.keeper.torso.rotation.x = THREE.MathUtils.lerp(this.keeper.torso.rotation.x, 0.48, kDamp);
      this.keeper.torso.rotation.z = THREE.MathUtils.lerp(this.keeper.torso.rotation.z, -lean, kDamp);
      this.keeper.leftArmPivot.rotation.set(-1.45, 0, 0.25);
      this.keeper.rightArmPivot.rotation.set(-1.45, 0, -0.25);
      this.keeper.leftForearmPivot.rotation.x = -0.18;
      this.keeper.rightForearmPivot.rotation.x = -0.18;
    } else if (this.keeperActionState === 'catching' && this.keeperActionTimer > 0) {
      // Absorbing catch cleanly into chest / gloves
      this.keeper.bodyPivot.position.y = THREE.MathUtils.lerp(this.keeper.bodyPivot.position.y, 0.0, kDamp);
      this.keeper.torso.rotation.x = THREE.MathUtils.lerp(this.keeper.torso.rotation.x, 0.16, kDamp);
      this.keeper.torso.rotation.z = THREE.MathUtils.lerp(this.keeper.torso.rotation.z, 0, kDamp);
      this.keeper.leftArmPivot.rotation.set(-0.92, 0, -0.18);
      this.keeper.rightArmPivot.rotation.set(-0.92, 0, 0.18);
      this.keeper.leftForearmPivot.rotation.x = -0.95;
      this.keeper.rightForearmPivot.rotation.x = -0.95;
      this.keeper.leftLegPivot.rotation.x = -0.22;
      this.keeper.rightLegPivot.rotation.x = -0.22;
      this.keeper.leftShinPivot.rotation.x = 0.42;
      this.keeper.rightShinPivot.rotation.x = 0.42;
    } else {
      let targetKeeperX = 0.0;
      let targetBodyY = isAppealingAnim ? 0.0 : -0.24;
      let targetTorsoX = isAppealingAnim ? 0.08 : 0.42;
      let targetTorsoZ = 0;
      let armX = isAppealingAnim ? -Math.PI * 0.88 : -0.6;
      let armZSpread = 0;
      let foreX = isAppealingAnim ? -0.15 : -0.68;
      let legFlex = 0;

      if (ballApproachingNorth && !isAppealingAnim) {
        const dz = Math.max(0.05, this.ballPhysics.pos.z - this.keeperZ);
        const tToKeeper = Math.min(0.45, dz / Math.max(4.0, Math.abs(this.ballPhysics.vel.z)));
        const turnBias = this.ballPhysics.pitchCount === 0 ? this.ballPhysics.seamTurnX * 0.14 : 0;
        const predX = this.ballPhysics.pos.x + this.ballPhysics.vel.x * tToKeeper + turnBias;
        const predY = Math.max(
          0.18,
          this.ballPhysics.pos.y + this.ballPhysics.vel.y * tToKeeper - 0.5 * 9.81 * tToKeeper * tToKeeper,
        );
        targetKeeperX = THREE.MathUtils.clamp(predX, -1.45, 1.45);

        const maxLatStep = 5.8 * simDt;
        const dx = targetKeeperX - this.keeperX;
        this.keeperX += THREE.MathUtils.clamp(dx, -maxLatStep, maxLatStep);

        const absDx = Math.abs(dx);
        if (absDx > 0.36) {
          // Lateral dive toward wide/edged ball
          this.keeperDiveDir = Math.sign(dx);
          targetTorsoZ = -this.keeperDiveDir * Math.min(0.68, absDx * 0.72);
          targetBodyY = -0.28;
          armX = -1.48;
          foreX = -0.18;
          armZSpread = 0.16;
          legFlex = 0.25;
        } else if (predY > 1.48) {
          // Jump up to take high bouncer / top-edge
          const jumpBoost = Math.min(0.42, (predY - 1.35) * 0.65);
          targetBodyY = jumpBoost;
          targetTorsoX = 0.06;
          armX = -2.45;
          foreX = -0.22;
          legFlex = 0.15;
        } else {
          // Rise smoothly with bounce and position gloves at predicted ball height
          const heightAlpha = THREE.MathUtils.clamp((predY - 0.45) / 1.0, 0, 1);
          targetBodyY = -0.18 + heightAlpha * 0.2;
          targetTorsoX = 0.34 - heightAlpha * 0.22;
          armX = -0.78 - heightAlpha * 0.75;
          foreX = -0.68 + heightAlpha * 0.32;
          legFlex = 0.75 - heightAlpha * 0.45;
        }
      } else {
        this.keeperX = THREE.MathUtils.lerp(this.keeperX, 0.0, kDamp);
        legFlex = isAppealingAnim ? 0.1 : 0.9;
      }

      this.keeperZ = THREE.MathUtils.lerp(this.keeperZ, this.getDefaultKeeperZ(), kDamp);
      this.keeper.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.keeper.bodyPivot.position.y,
        targetBodyY,
        kDamp,
      );
      this.keeper.torso.rotation.x = THREE.MathUtils.lerp(
        this.keeper.torso.rotation.x,
        targetTorsoX,
        kDamp,
      );
      this.keeper.torso.rotation.z = THREE.MathUtils.lerp(
        this.keeper.torso.rotation.z,
        targetTorsoZ,
        kDamp,
      );
      this.keeper.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.leftLegPivot.rotation.x,
        -0.46 * legFlex,
        kDamp,
      );
      this.keeper.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.rightLegPivot.rotation.x,
        -0.46 * legFlex,
        kDamp,
      );
      this.keeper.leftShinPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.leftShinPivot.rotation.x,
        0.92 * legFlex,
        kDamp,
      );
      this.keeper.rightShinPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.rightShinPivot.rotation.x,
        0.92 * legFlex,
        kDamp,
      );
      this.keeper.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.leftArmPivot.rotation.x,
        armX,
        kDamp * 1.4,
      );
      this.keeper.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.rightArmPivot.rotation.x,
        armX,
        kDamp * 1.4,
      );
      this.keeper.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.keeper.leftArmPivot.rotation.z,
        armZSpread,
        kDamp * 1.4,
      );
      this.keeper.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        this.keeper.rightArmPivot.rotation.z,
        -armZSpread,
        kDamp * 1.4,
      );
      this.keeper.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.leftForearmPivot.rotation.x,
        foreX,
        kDamp * 1.4,
      );
      this.keeper.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.keeper.rightForearmPivot.rotation.x,
        foreX,
        kDamp * 1.4,
      );
    }
    this.keeper.root.position.set(this.keeperX, 0, this.keeperZ);

    // Step 3D ball & wicket physics
    if (this.ballPhysics.active) {
      this.buildColliders();
      this.ballPhysics.step(simDt, _colliders, this.handlePhysicsEvent);
      this.ballMesh.position.copy(this.ballPhysics.pos);

      const spinLen = this.ballPhysics.spinVec.length();
      if (spinLen > 0.1) {
        _spinAxis.copy(this.ballPhysics.spinVec).divideScalar(spinLen);
        _spinQuat.setFromAxisAngle(_spinAxis, spinLen * simDt);
        this.ballMesh.quaternion.premultiply(_spinQuat).normalize();
      }
    }
    this.syncWicketMeshes();

    // Auto-run Byes / Leg-Byes when ball beats keeper or deflects clear into outfield
    if (
      this.ballPhysics.active &&
      !this.ballPhysics.inThrowMode &&
      !this.isRunning &&
      this.runsCompletedOnBall === 0 &&
      !this.ballCollectedByFielder &&
      !this.decisionScoredForBall &&
      this.activeAppeal === 'NONE'
    ) {
      const tel = this.ballPhysics.telemetry;
      if (
        !tel.hitBat &&
        !tel.hitGlove &&
        !tel.hitStump &&
        !tel.caughtByKeeper &&
        !tel.crossedBoundary
      ) {
        const pastKeeper = this.ballPhysics.pos.z < -13.6 && this.ballPhysics.vel.length() > 4.5;
        const padDeflectedClear =
          tel.hitPad && !tel.padInLine && this.ballPhysics.vel.length() > 4.2 && this.ballPhysics.pos.z < -9.5;
        if (pastKeeper || padDeflectedClear) {
          this.isRunning = true;
          this.batsmanSwinging = false;
          this.batDisabledForDelivery = true;
          this.runTargetTotal = 1;
          this.deliveryPhase = 'running';
          this.lastOutcome = tel.hitPad ? 'LEG BYE RUN' : 'BYE RUN';
        }
      }
    }

    // Auto-settle delivery immediately when ball finishes play without an active appeal
    if (
      this.phase === 'playing' &&
      this.releasedThisBall &&
      !this.decisionScoredForBall &&
      this.activeAppeal === 'NONE' &&
      !this.isRunning
    ) {
      const tel = this.ballPhysics.telemetry;
      const ballSpeed = this.ballPhysics.vel.length();
      const readyToSettle =
        (tel.caughtByKeeper &&
          this.ballReachedKeeperTime >= 0 &&
          this.elapsed - this.ballReachedKeeperTime >= 0.45) ||
        (this.ballCollectedByFielder && !this.ballPhysics.active) ||
        (!this.ballPhysics.active && this.bowlingState === 'idle') ||
        (ballSpeed < 0.35 && this.bowlingState !== 'delivery');

      if (readyToSettle) {
        this.deliverySettleTimer += simDt;
        if (this.deliverySettleTimer >= 0.42) {
          this.finalizeSettledDeliveryFromPhysics();
        }
      } else {
        this.deliverySettleTimer = 0;
      }
    }

    // Record Replay frames continuously through ball in play, running, fielding & run-out checks
    if (
      this.bowlingState !== 'idle' ||
      this.ballPhysics.active ||
      this.isRunning ||
      this.deliveryPhase === 'fielding' ||
      this.deliveryPhase === 'run_out_check'
    ) {
      this.recordAccum += simDt;
      while (this.recordAccum >= 1 / 60) {
        this.recordAccum -= 1 / 60;
        this.recordReplayFrame();
      }
    }
  }

  private updateFieldersAI(simDt: number): void {
    const tel = this.ballPhysics.telemetry;
    const ballLiveInField =
      this.ballPhysics.active &&
      !this.ballPhysics.inThrowMode &&
      !tel.crossedBoundary &&
      !tel.caughtInField &&
      (((tel.hitBat || tel.hitGlove) && (!tel.batEdgedBehind || this.ballPhysics.pos.z < -13.0)) ||
        (this.ballPhysics.pos.z < -13.3 && !tel.caughtByKeeper && !tel.hitStump));

    if (ballLiveInField && !this.ballCollectedByFielder) {
      const pred = this.ballPhysics.predictOutfieldIntercept(this.fielders, 0.25);
      this.activeChaserIdx = pred.bestFielderIdx;
      this.predictedInterceptX = pred.interceptX;
      this.predictedInterceptZ = pred.interceptZ;
      this.hasPredictedIntercept = true;
    }

    for (let i = 0; i < this.fielders.length; i++) {
      const f = this.fielders[i];
      const dx = this.ballPhysics.pos.x - f.posX;
      const dz = this.ballPhysics.pos.z - f.posZ;
      const dist = Math.hypot(dx, dz);

      // Any fielder physically intercepts a ball passing within body/hand reach (prevents tunneling)
      if (ballLiveInField && !this.ballCollectedByFielder) {
        if (
          (tel.hitBat || tel.hitGlove) &&
          this.ballPhysics.groundBouncesAfterBat === 0 &&
          this.ballPhysics.pos.y >= 0.25 &&
          this.ballPhysics.pos.y <= 2.38 &&
          dist <= 0.96
        ) {
          this.activeChaserIdx = i;
          f.state = 'catching';
          _catchPos.set(
            f.posX,
            Math.min(1.55, Math.max(0.85, this.ballPhysics.pos.y)),
            f.posZ,
          );
          this.ballPhysics.markCaughtInField(_catchPos);
          this.ballMesh.position.copy(_catchPos);
          this.handlePhysicsEvent('catch');
          f.rig.root.position.set(f.posX, 0, f.posZ);
          f.rig.root.rotation.y = Math.atan2(dx, dz);
          continue;
        }
        if (
          (this.ballPhysics.groundBouncesAfterBat > 0 || !tel.hitBat || this.ballPhysics.pos.y <= 1.05) &&
          dist <= (i === this.activeChaserIdx ? 1.08 : 0.85)
        ) {
          const speed = this.ballPhysics.vel.length();
          if (!f.fumbledThisBall && speed > 14.0 && Math.random() < 0.05) {
            f.fumbledThisBall = true;
            this.ballPhysics.vel.multiplyScalar(0.45);
            this.lastOutcome = 'MISFIELD!';
            if (this.isRunning) {
              this.evaluateFieldAndRunningPlan(true);
            } else if (!this.decisionScoredForBall && !tel.batEdgedBehind) {
              this.evaluateFieldAndRunningPlan(false);
            }
          } else {
            this.activeChaserIdx = i;
            this.ballCollectedByFielder = true;
            this.deliveryPhase = 'fielding';
            f.state = 'throwing';
            f.throwTimer = this.isRunning ? 0.16 : 0.24;
            f.rotY = Math.atan2(dx, dz);
            this.ballPhysics.vel.set(0, 0, 0);
            this.ballPhysics.pos.set(f.posX, 0.85, f.posZ);
            this.ballMesh.position.copy(this.ballPhysics.pos);
            if (this.phase === 'playing') stadiumAudio.playFieldingPickup();
          }
        }
      }

      if (i === this.activeChaserIdx && ballLiveInField && !this.ballCollectedByFielder) {
        const ballSpeed = this.ballPhysics.vel.length();
        // Realistic athletic dive when fast ball passes within lateral diving reach
        if (
          f.state !== 'diving' &&
          f.diveTimer <= 0 &&
          dist >= 1.1 &&
          dist <= 2.4 &&
          ballSpeed >= 8.5 &&
          this.ballPhysics.pos.y <= 1.9
        ) {
          f.state = 'diving';
          f.diveTimer = 0.52;
          const inv = 1 / Math.max(0.01, dist);
          f.diveDirX = dx * inv;
          f.diveDirZ = dz * inv;
          f.rotY = Math.atan2(dx, dz);
        }

        if (f.state === 'diving') {
          f.diveTimer -= simDt;
          const dp = 1 - Math.max(0, f.diveTimer) / 0.52;
          const diveArc = Math.sin(dp * Math.PI);
          f.posX += f.diveDirX * 5.8 * simDt;
          f.posZ += f.diveDirZ * 5.8 * simDt;
          f.rig.bodyPivot.position.y = 0.36 * diveArc;
          f.rig.torso.rotation.x = 1.32 * diveArc;
          f.rig.leftArmPivot.rotation.x = -2.45 * diveArc;
          f.rig.rightArmPivot.rotation.x = -2.45 * diveArc;
          f.rig.leftForearmPivot.rotation.x = -0.15;
          f.rig.rightForearmPivot.rotation.x = -0.15;
          f.rig.leftLegPivot.rotation.x = 0.48 * diveArc;
          f.rig.rightLegPivot.rotation.x = 0.62 * diveArc;
          f.rig.leftShinPivot.rotation.x = 0.25;
          f.rig.rightShinPivot.rotation.x = 0.35;

          if (f.diveTimer <= 0) {
            f.state = 'chasing';
            f.rig.bodyPivot.position.y = 0;
            f.rig.torso.rotation.x = 0.2;
          }
        } else {
          f.state = 'chasing';
          const useIntercept = this.hasPredictedIntercept && dist > 3.2;
          const chaseTargetX = useIntercept ? this.predictedInterceptX : this.ballPhysics.pos.x;
          const chaseTargetZ = useIntercept ? this.predictedInterceptZ : this.ballPhysics.pos.z;
          const cDx = chaseTargetX - f.posX;
          const cDz = chaseTargetZ - f.posZ;
          const cDist = Math.hypot(cDx, cDz);
          const moveSpeed = 7.6;
          const step = Math.min(cDist, moveSpeed * simDt);
          if (cDist > 0.05) {
            f.posX += (cDx / cDist) * step;
            f.posZ += (cDz / cDist) * step;
            f.rotY = Math.atan2(cDx, cDz);
          }
          f.runCycle += simDt * 13.5;
          const stride = Math.sin(f.runCycle) * 0.72;
          f.rig.leftLegPivot.rotation.x = stride;
          f.rig.rightLegPivot.rotation.x = -stride;
          f.rig.leftShinPivot.rotation.x = Math.max(0, -stride * 0.9);
          f.rig.rightShinPivot.rotation.x = Math.max(0, stride * 0.9);
          f.rig.leftArmPivot.rotation.x = -stride * 0.72;
          f.rig.rightArmPivot.rotation.x = stride * 0.72;
          f.rig.leftForearmPivot.rotation.x = -0.92;
          f.rig.rightForearmPivot.rotation.x = -0.92;
          f.rig.torso.rotation.x = 0.2;
          f.rig.bodyPivot.position.y = Math.abs(Math.cos(f.runCycle)) * 0.06;
        }
      } else if (f.state === 'throwing') {
        f.throwTimer -= simDt;
        f.rig.torso.rotation.x = 0.14;
        f.rig.bodyPivot.position.y = 0;
        f.rig.rightArmPivot.rotation.x = -Math.PI * 0.85 * Math.max(0, f.throwTimer / 0.24);
        f.rig.rightForearmPivot.rotation.x = -0.35;
        f.rig.leftArmPivot.rotation.x = -0.35;
        if (f.throwTimer <= 0) {
          f.state = 'idle';
          if (this.isRunning && !this.runOutThrowLaunched) {
            this.runOutThrowLaunched = true;
            this.batsmanSwinging = false;
            this.batDisabledForDelivery = true;
            this.deliveryPhase = 'run_out_check';

            // Target whichever wicket end gives the highest run-out probability
            const sReach = this.strikerDiving ? 0.56 : 0;
            const nsReach = this.nonStrikerDiving ? 0.56 : 0;
            const runnerAtNorthZ =
              this.strikerTargetEnd === 'north'
                ? this.batsmanZ - sReach
                : this.nonStrikerTargetEnd === 'north'
                  ? this.nonStrikerZ - nsReach
                  : Math.min(this.batsmanZ - sReach, this.nonStrikerZ - nsReach);
            const runnerAtSouthZ =
              this.strikerTargetEnd === 'south'
                ? this.batsmanZ + sReach
                : this.nonStrikerTargetEnd === 'south'
                  ? this.nonStrikerZ + nsReach
                  : Math.max(this.batsmanZ + sReach, this.nonStrikerZ + nsReach);

            const northGap = Math.max(0, runnerAtNorthZ + 8.84);
            const southGap = Math.max(0, 8.84 - runnerAtSouthZ);
            const tThrowNorth = Math.hypot(f.posX, f.posZ + 10.06) / 27.5;
            const tThrowSouth = Math.hypot(f.posX, f.posZ - 10.06) / 27.5;
            const northAdvantage = northGap / 7.0 - tThrowNorth;
            const southAdvantage = southGap / 7.0 - tThrowSouth;

            const targetEnd: 'north' | 'south' =
              northGap < 0.05 && southGap >= 0.05
                ? 'south'
                : southGap < 0.05 && northGap >= 0.05
                  ? 'north'
                  : northAdvantage >= southAdvantage
                    ? 'north'
                    : 'south';
            _throwOrigin.set(f.posX, 1.35, f.posZ);
            this.ballPhysics.launchThrowToStumps(_throwOrigin, targetEnd);
          } else {
            this.ballPhysics.active = false;
            this.deliveryPhase = 'delivery_complete';
          }
        }
      } else if (f.state === 'catching' || this.teamAppealAnimTimer > 0) {
        f.rig.torso.rotation.x = 0;
        f.rig.leftArmPivot.rotation.x = -Math.PI * 0.85;
        f.rig.rightArmPivot.rotation.x = -Math.PI * 0.85;
        f.rig.leftForearmPivot.rotation.x = -0.15;
        f.rig.rightForearmPivot.rotation.x = -0.15;
        f.rig.leftLegPivot.rotation.x = 0;
        f.rig.rightLegPivot.rotation.x = 0;
        f.rig.bodyPivot.position.y = 0.04;
      } else {
        const homeDx = f.homeX - f.posX;
        const homeDz = f.homeZ - f.posZ;
        const homeDist = Math.hypot(homeDx, homeDz);
        const fDamp = 1 - Math.exp(-9 * simDt);
        if (!ballLiveInField && homeDist > 0.14) {
          const jogStep = Math.min(homeDist, 4.8 * simDt);
          f.posX += (homeDx / homeDist) * jogStep;
          f.posZ += (homeDz / homeDist) * jogStep;
          const jogHeading = Math.atan2(homeDx, homeDz);
          let hDiff = jogHeading - f.rotY;
          while (hDiff > Math.PI) hDiff -= Math.PI * 2;
          while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          f.rotY += hDiff * fDamp;
          f.runCycle += simDt * 8.8;
          const stride = Math.sin(f.runCycle) * 0.42;
          f.rig.leftLegPivot.rotation.x = stride;
          f.rig.rightLegPivot.rotation.x = -stride;
          f.rig.leftShinPivot.rotation.x = Math.max(0, -stride * 0.7);
          f.rig.rightShinPivot.rotation.x = Math.max(0, stride * 0.7);
          f.rig.leftArmPivot.rotation.x = -stride * 0.5;
          f.rig.rightArmPivot.rotation.x = stride * 0.5;
          f.rig.leftForearmPivot.rotation.x = -0.55;
          f.rig.rightForearmPivot.rotation.x = -0.55;
          f.rig.torso.rotation.x = 0.1;
          f.rig.bodyPivot.position.y = Math.abs(Math.cos(f.runCycle)) * 0.032;
        } else {
          let rDiff = f.baseRotY - f.rotY;
          while (rDiff > Math.PI) rDiff -= Math.PI * 2;
          while (rDiff < -Math.PI) rDiff += Math.PI * 2;
          f.rotY += rDiff * fDamp;
          const sway = Math.sin(this.elapsed * 1.8 + f.phaseOffset);
          f.rig.torso.rotation.x = THREE.MathUtils.lerp(f.rig.torso.rotation.x, 0.12 + sway * 0.03, fDamp);
          f.rig.bodyPivot.position.y = THREE.MathUtils.lerp(
            f.rig.bodyPivot.position.y,
            -0.03 + Math.abs(sway) * 0.015,
            fDamp,
          );
          f.rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
            f.rig.leftArmPivot.rotation.x,
            -0.22 + sway * 0.05,
            fDamp,
          );
          f.rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
            f.rig.rightArmPivot.rotation.x,
            -0.22 - sway * 0.05,
            fDamp,
          );
          f.rig.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(f.rig.leftForearmPivot.rotation.x, -0.35, fDamp);
          f.rig.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(f.rig.rightForearmPivot.rotation.x, -0.35, fDamp);
          f.rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(f.rig.leftLegPivot.rotation.x, 0, fDamp);
          f.rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(f.rig.rightLegPivot.rotation.x, 0, fDamp);
          f.rig.leftShinPivot.rotation.x = THREE.MathUtils.lerp(f.rig.leftShinPivot.rotation.x, 0.08, fDamp);
          f.rig.rightShinPivot.rotation.x = THREE.MathUtils.lerp(f.rig.rightShinPivot.rotation.x, 0.08, fDamp);
        }
      }

      f.rig.root.position.set(f.posX, 0, f.posZ);
      f.rig.root.rotation.y = f.rotY;
    }
  }

  private updateCamera(dt: number): void {
    const baseFov = this.computeResponsiveFov(this.camera.aspect || 1.6);

    if (this.phase === 'toss') {
      this.umpire.root.visible = true;
      if (Math.abs(this.camera.fov - baseFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov, 1 - Math.exp(-8 * dt));
        this.camera.updateProjectionMatrix();
      }

      if (this.tossStage === 'call') {
        _camDesiredTarget.set(0, 1.15, -0.1);
        _camDesiredPos.set(Math.sin(this.elapsed * 0.35) * 0.22, 1.78, 3.35);
      } else if (this.tossStage === 'flipping') {
        const trackY = THREE.MathUtils.clamp(this.tossCoinY * 0.72 + 0.38, 0.65, 2.35);
        _camDesiredTarget.set(this.tossCoinX * 0.5, trackY, this.tossCoinZ);
        _camDesiredPos.set(
          Math.sin(this.tossTimer * 0.5) * 0.28,
          1.62 + THREE.MathUtils.clamp((this.tossCoinY - 1.0) * 0.26, 0, 0.75),
          3.05,
        );
      } else if (this.tossStage === 'verdict') {
        // Close angled macro reveal of the landed 3D coin face with captains behind
        const zoomP = THREE.MathUtils.clamp(this.tossResultTimer / 0.85, 0, 1);
        _camDesiredTarget.set(0, THREE.MathUtils.lerp(0.65, 0.16, zoomP), 0.2);
        _camDesiredPos.set(
          Math.sin(this.elapsed * 0.25) * 0.08,
          THREE.MathUtils.lerp(1.55, 0.92, zoomP),
          THREE.MathUtils.lerp(2.4, 0.98, zoomP),
        );
      } else {
        // Pull back to frame winning captain announcing BAT/BOWL with umpire observing
        _camDesiredTarget.set(0, 1.12, -0.05);
        _camDesiredPos.set(0.18, 1.66, 2.95);
      }

      const damp = 1 - Math.exp(-7.5 * dt);
      this.currentCamTarget.lerp(_camDesiredTarget, damp);
      this.currentCamPos.lerp(_camDesiredPos, damp);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamTarget);
      return;
    }

    const isMenuCamera =
      this.phase === 'title' ||
      this.phase === 'setup' ||
      this.phase === 'tournament';

    if (isMenuCamera) {
      this.umpire.root.visible = true;
      if (Math.abs(this.camera.fov - baseFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov, 1 - Math.exp(-8 * dt));
        this.camera.updateProjectionMatrix();
      }
      this.titleOrbitAngle += dt * 0.11;
      const radius = 14.5;
      _camDesiredTarget.set(0, 1.35, 3.0);
      _camDesiredPos.set(
        Math.sin(this.titleOrbitAngle) * radius,
        5.8 + Math.sin(this.titleOrbitAngle * 0.7) * 0.9,
        3.0 + Math.cos(this.titleOrbitAngle) * radius,
      );
      const damp = 1 - Math.exp(-4.5 * dt);
      this.currentCamTarget.lerp(_camDesiredTarget, damp);
      this.currentCamPos.lerp(_camDesiredPos, damp);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamTarget);
      return;
    }

    const isBallTrackingOnly =
      this.viewMode === 'third' &&
      this.activeThirdPanel === 'ball_tracking' &&
      this.ballTrackingEnabled;

    const camDamp = 1 - Math.exp(-11 * dt);
    if (this.viewMode === 'first' && !this.liveCameraPreset) {
      this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.targetCamYaw, camDamp);
      this.camPitch = THREE.MathUtils.lerp(this.camPitch, this.targetCamPitch, camDamp);
      this.camDistance = THREE.MathUtils.lerp(this.camDistance, this.targetCamDistance, camDamp);

      const ballFollowActive =
        !this.isReplaying &&
        this.releasedThisBall &&
        this.deliveryPhase !== 'idle' &&
        this.deliveryPhase !== 'delivery_complete' &&
        (this.deliveryPhase === 'ball_in_play' ||
          this.deliveryPhase === 'fielding' ||
          this.deliveryPhase === 'running' ||
          this.deliveryPhase === 'run_out_check' ||
          (this.ballPhysics.active &&
            (this.ballPhysics.telemetry.hitBat ||
              this.ballPhysics.telemetry.hitGlove ||
              this.ballPhysics.pos.z < -10.5)));

      if (this.cameraPerspective === 'fpp') {
        const eyeY = 1.66 + this.umpire.bodyPivot.position.y * 0.65;
        _camDesiredPos.set(this.umpirePos.x, eyeY, this.umpirePos.z - 0.12);

        if (ballFollowActive) {
          const bx = this.ballMesh.position.x;
          const by = this.ballMesh.position.y;
          const bz = this.ballMesh.position.z;
          _camDesiredTarget.set(bx, Math.max(0.75, Math.min(5.0, by * 0.72 + 0.55)), bz);
        } else {
          const clampedPitch = THREE.MathUtils.clamp(this.camPitch, -0.45, 0.65);
          const cosP = Math.cos(clampedPitch);
          _camDesiredTarget.set(
            _camDesiredPos.x - Math.sin(this.camYaw) * cosP * 12,
            _camDesiredPos.y + Math.sin(clampedPitch) * 12,
            _camDesiredPos.z - Math.cos(this.camYaw) * cosP * 12,
          );
        }

        const fppDesiredFov = THREE.MathUtils.clamp(
          baseFov + (this.camDistance - 4.6) * 2.2,
          28,
          72,
        );
        if (Math.abs(this.camera.fov - fppDesiredFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, fppDesiredFov, camDamp);
          this.camera.updateProjectionMatrix();
        }
        this.umpire.root.visible =
          !isBallTrackingOnly && this.currentCamPos.distanceTo(_camDesiredPos) > 1.45;
      } else {
        this.umpire.root.visible = !isBallTrackingOnly;
        if (Math.abs(this.camera.fov - baseFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov, camDamp);
          this.camera.updateProjectionMatrix();
        }
        if (ballFollowActive) {
          const bx = this.ballMesh.position.x;
          const by = this.ballMesh.position.y;
          const bz = this.ballMesh.position.z;
          _camDesiredTarget.set(
            bx * 0.82,
            Math.max(0.75, Math.min(4.5, by * 0.65 + 0.55)),
            bz * 0.82,
          );

          const distFromUmpire = Math.hypot(bx - this.umpirePos.x, bz - this.umpirePos.z);
          const dirX = distFromUmpire > 0.25 ? (this.umpirePos.x - bx) / distFromUmpire : 0;
          const dirZ = distFromUmpire > 0.25 ? (this.umpirePos.z - bz) / distFromUmpire : 1;
          _camDesiredPos.set(
            this.umpirePos.x + dirX * 5.2 + Math.sin(this.camYaw) * 1.4,
            Math.max(2.9, 2.75 + Math.min(2.6, distFromUmpire * 0.055)),
            this.umpirePos.z + dirZ * 5.2,
          );
        } else {
          _camDesiredTarget.set(this.umpirePos.x, 1.48, this.umpirePos.z);
          const clampedPitch = THREE.MathUtils.clamp(this.camPitch, 0.04, 1.15);
          const cosP = Math.cos(clampedPitch);
          _camOffset.set(
            Math.sin(this.camYaw) * cosP * this.camDistance,
            Math.sin(clampedPitch) * this.camDistance,
            Math.cos(this.camYaw) * cosP * this.camDistance,
          );
          _camDesiredPos.copy(_camDesiredTarget).add(_camOffset);
        }
      }
    } else {
      this.umpire.root.visible = !isBallTrackingOnly;
      this.legUmpire.root.visible = !isBallTrackingOnly;
      if (Math.abs(this.camera.fov - baseFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov, camDamp);
        this.camera.updateProjectionMatrix();
      }
      this.currentViewYawOffset = THREE.MathUtils.lerp(
        this.currentViewYawOffset,
        this.reviewCamYawOffset,
        camDamp,
      );
      this.currentViewPitchOffset = THREE.MathUtils.lerp(
        this.currentViewPitchOffset,
        this.reviewCamPitchOffset,
        camDamp,
      );
      this.currentViewDistOffset = THREE.MathUtils.lerp(
        this.currentViewDistOffset,
        this.reviewCamDistOffset,
        camDamp,
      );

      let baseYaw = 0;
      let basePitch = 0.16;
      let baseDist = 14.5;

      const tel = this.ballPhysics.telemetry;
      const isSouthRunOut = tel.runOutAttempted && tel.throwTargetEnd === 'south';
      const targetCreaseZ = isSouthRunOut ? 9.25 : -9.25;
      const endSign = isSouthRunOut ? -1 : 1;

      if (this.viewMode === 'leg' && !this.liveCameraPreset) {
        _camDesiredTarget.set(0.05, 0.86, targetCreaseZ);
        baseYaw = Math.PI / 2 - 0.06 * endSign;
        basePitch = 0.13;
        baseDist = 14.5;
      } else {
        const activePreset =
          this.viewMode === 'third' ? this.thirdCamAngle : (this.liveCameraPreset ?? 'front_on');
        switch (activePreset) {
          case 'front_on':
            _camDesiredTarget.set(0.0, 0.68, isSouthRunOut ? 9.5 : -9.5);
            baseYaw = isSouthRunOut ? Math.PI : 0.0;
            basePitch = 0.14;
            baseDist = 13.5;
            break;
          case 'side_on':
            _camDesiredTarget.set(0.05, 0.62, targetCreaseZ);
            baseYaw = -Math.PI / 2;
            basePitch = 0.11;
            baseDist = 6.8;
            break;
          case 'behind_stumps':
            _camDesiredTarget.set(0.08, 0.72, isSouthRunOut ? 8.8 : -8.8);
            baseYaw = isSouthRunOut ? 0.08 : Math.PI - 0.08;
            basePitch = 0.12;
            baseDist = 5.4;
            break;
          case 'square_leg':
            _camDesiredTarget.set(0.05, 0.72, targetCreaseZ);
            baseYaw = Math.PI / 2 - 0.06 * endSign;
            basePitch = 0.13;
            baseDist = 9.2;
            break;
          case 'leg_umpire':
            _camDesiredTarget.set(0.05, 0.88, targetCreaseZ);
            baseYaw = Math.PI / 2 - 0.04 * endSign;
            basePitch = 0.06;
            baseDist = Math.max(
              13.5,
              Math.hypot(this.legUmpirePos.x - 0.05, this.legUmpirePos.z - targetCreaseZ),
            );
            break;
          case 'gallery':
            _camDesiredTarget.set(0.0, 1.0, -1.5);
            baseYaw = -0.74;
            basePitch = 0.195;
            baseDist = 77.0;
            break;
          case 'commentary_box':
            _camDesiredTarget.set(0.0, 0.9, 1.5);
            baseYaw = Math.PI - 0.125;
            basePitch = 0.135;
            baseDist = 93.2;
            break;
          case 'top_down':
            _camDesiredTarget.set(0.0, 0.1, isSouthRunOut ? 8.4 : -8.4);
            baseYaw = 0.0;
            basePitch = 1.38;
            baseDist = 11.5;
            break;
          case 'boundary_catch': {
            const ch =
              this.activeChaserIdx >= 0 && this.activeChaserIdx < this.fielders.length
                ? this.fielders[this.activeChaserIdx]
                : null;
            const fx =
              tel.catchPos?.x ??
              tel.boundaryCrossPos?.x ??
              ch?.posX ??
              this.ballMesh.position.x;
            const fy =
              tel.catchPos?.y ??
              tel.boundaryCrossPos?.y ??
              Math.max(0.55, this.ballMesh.position.y);
            const fz =
              tel.catchPos?.z ??
              tel.boundaryCrossPos?.z ??
              ch?.posZ ??
              this.ballMesh.position.z;
            _camDesiredTarget.set(fx, Math.min(2.2, Math.max(0.45, fy)), fz);
            baseYaw = Math.atan2(fx, fz);
            basePitch = 0.2;
            baseDist = 7.4;
            break;
          }
          case 'giant_screen':
            _camDesiredTarget.set(0.0, 16.8, -83.8);
            baseYaw = 0.0;
            basePitch = -0.02;
            baseDist = 22.0;
            break;
        }

        if (activePreset === 'leg_umpire') {
          this.legUmpire.root.visible =
            !isBallTrackingOnly &&
            Math.hypot(
              this.currentCamPos.x - this.legUmpirePos.x,
              this.currentCamPos.z - this.legUmpirePos.z,
            ) > 1.35;
        }

        if (this.viewMode === 'third' && this.hotSpotEnabled && this.hotSpotZoom > 1) {
          const focusPos = tel.batImpactPos ?? tel.gloveImpactPos ?? tel.padImpactPos;
          if (focusPos) {
            _camDesiredTarget.set(focusPos.x, focusPos.y, focusPos.z);
          } else {
            _camDesiredTarget.set(0.1, 0.65, -8.9);
          }
          baseDist = Math.max(1.8, baseDist / this.hotSpotZoom);
        }
      }

      if (isBallTrackingOnly) {
        // Real Broadcast Hawk-Eye layout: Right-side animated trajectory + undistorted dolly zoom
        const trackDist = THREE.MathUtils.clamp(11.6 / this.ballTrackZoom, 3.8, 17.5);
        // Shift camera target slightly to -X (left in world space) so stumps & trajectory sit squarely in the Right side away from Left PITCHING/IMPACT/WICKETS cards
        _camDesiredTarget.set(-0.105 * trackDist, 0.56, -9.2);
        const trackYaw = this.currentViewYawOffset * 0.25;
        const trackPitch = THREE.MathUtils.clamp(0.125 + this.currentViewPitchOffset * 0.25, 0.02, 0.65);
        const trackCosP = Math.cos(trackPitch);
        _camOffset.set(
          Math.sin(trackYaw) * trackCosP * trackDist,
          Math.sin(trackPitch) * trackDist,
          Math.cos(trackYaw) * trackCosP * trackDist,
        );
        _camDesiredPos.copy(_camDesiredTarget).add(_camOffset);
      } else {
        const yaw = baseYaw + this.currentViewYawOffset;
        const pitch = THREE.MathUtils.clamp(basePitch + this.currentViewPitchOffset, -0.15, 1.48);
        const dist = THREE.MathUtils.clamp(baseDist + this.currentViewDistOffset, 1.4, 115.0);
        const cosP = Math.cos(pitch);
        _camOffset.set(
          Math.sin(yaw) * cosP * dist,
          Math.sin(pitch) * dist,
          Math.cos(yaw) * cosP * dist,
        );
        _camDesiredPos.copy(_camDesiredTarget).add(_camOffset);
      }
    }

    if (_camDesiredPos.y < 0.35) _camDesiredPos.y = 0.35;

    const camTravel = this.currentCamPos.distanceTo(_camDesiredPos);
    const followDamp = 1 - Math.exp(-(camTravel > 4.0 ? 7.5 : 12.0) * dt);
    this.currentCamTarget.lerp(_camDesiredTarget, followDamp);
    this.currentCamPos.lerp(_camDesiredPos, followDamp);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamTarget);
  }

  private renderUltraEdgeSplitView(): void {
    const fullW = this.container.clientWidth || window.innerWidth;
    const fullH = this.container.clientHeight || window.innerHeight;
    const halfW = Math.max(1, Math.floor(fullW / 2));
    const rightW = Math.max(1, fullW - halfW);

    const prevAspect = this.camera.aspect;
    const prevFov = this.camera.fov;
    _ueSavedPos.copy(this.camera.position);
    _ueSavedQuat.copy(this.camera.quaternion);
    const prevUmpireVis = this.umpire.root.visible;
    const prevLegUmpireVis = this.legUmpire.root.visible;

    const tel = this.ballPhysics.telemetry;
    const isSouthRunOut = tel.runOutAttempted && tel.throwTargetEnd === 'south';
    const creaseZ = isSouthRunOut ? 9.1 : -8.92;

    this.umpire.root.visible = false;
    this.legUmpire.root.visible = false;
    this.renderer.setScissorTest(true);

    // LEFT VIEWPORT: Synchronized Front Camera View (bowler's end straight down the pitch)
    const leftAspect = halfW / Math.max(1, fullH);
    this.camera.aspect = leftAspect;
    this.camera.fov = THREE.MathUtils.clamp(this.computeResponsiveFov(leftAspect) * 0.82, 38, 52);
    this.camera.updateProjectionMatrix();

    _camDesiredTarget.set(0.0, 0.72, isSouthRunOut ? 9.4 : -9.35);
    const frontYaw = (isSouthRunOut ? Math.PI : 0.0) + this.currentViewYawOffset * 0.35;
    const frontPitch = THREE.MathUtils.clamp(0.11 + this.currentViewPitchOffset * 0.35, -0.04, 0.75);
    const frontDist = THREE.MathUtils.clamp(11.4 / this.ultraEdgeLeftZoom, 3.8, 19.0);
    const frontCosP = Math.cos(frontPitch);
    _camOffset.set(
      Math.sin(frontYaw) * frontCosP * frontDist,
      Math.sin(frontPitch) * frontDist,
      Math.cos(frontYaw) * frontCosP * frontDist,
    );
    _camDesiredPos.copy(_camDesiredTarget).add(_camOffset);
    if (_camDesiredPos.y < 0.35) _camDesiredPos.y = 0.35;
    this.camera.position.copy(_camDesiredPos);
    this.camera.lookAt(_camDesiredTarget);

    this.renderer.setViewport(0, 0, halfW, fullH);
    this.renderer.setScissor(0, 0, halfW, fullH);
    this.renderer.render(this.scene, this.camera);

    // RIGHT VIEWPORT: Synchronized Off-Side Close-Up Camera View (-X side focused on bat/glove/ball edge)
    const rightAspect = rightW / Math.max(1, fullH);
    this.camera.aspect = rightAspect;
    this.camera.fov = THREE.MathUtils.clamp(this.computeResponsiveFov(rightAspect) * 0.76, 36, 48);
    this.camera.updateProjectionMatrix();

    const impactFocus = !isSouthRunOut
      ? (tel.batImpactPos ?? tel.gloveImpactPos ?? tel.padImpactPos)
      : null;
    if (impactFocus) {
      _camDesiredTarget.set(
        THREE.MathUtils.clamp(impactFocus.x, -0.45, 0.45),
        THREE.MathUtils.clamp(impactFocus.y, 0.42, 1.18),
        THREE.MathUtils.clamp(impactFocus.z, -9.55, -8.25),
      );
    } else {
      _camDesiredTarget.set(0.06, 0.72, creaseZ);
    }
    const offYaw = -Math.PI * 0.5 + 0.24 + this.currentViewYawOffset * 0.45;
    const offPitch = THREE.MathUtils.clamp(0.11 + this.currentViewPitchOffset * 0.35, -0.04, 0.75);
    const offDist = THREE.MathUtils.clamp(3.05 / this.ultraEdgeRightZoom, 1.0, 5.2);
    const offCosP = Math.cos(offPitch);
    _camOffset.set(
      Math.sin(offYaw) * offCosP * offDist,
      Math.sin(offPitch) * offDist,
      Math.cos(offYaw) * offCosP * offDist,
    );
    _camDesiredPos.copy(_camDesiredTarget).add(_camOffset);
    if (_camDesiredPos.y < 0.32) _camDesiredPos.y = 0.32;
    this.camera.position.copy(_camDesiredPos);
    this.camera.lookAt(_camDesiredTarget);

    this.renderer.setViewport(halfW, 0, rightW, fullH);
    this.renderer.setScissor(halfW, 0, rightW, fullH);
    this.renderer.render(this.scene, this.camera);

    // Restore full canvas viewport & main camera state
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, fullW, fullH);
    this.camera.aspect = prevAspect;
    this.camera.fov = prevFov;
    this.camera.position.copy(_ueSavedPos);
    this.camera.quaternion.copy(_ueSavedQuat);
    this.camera.updateProjectionMatrix();
    this.umpire.root.visible = prevUmpireVis;
    this.legUmpire.root.visible = prevLegUmpireVis;
  }

  private buildReviewSummary(): ReviewTelemetrySummary {
    const tel = this.ballPhysics.telemetry;

    let pitchingLabel = 'IN LINE';
    let pitchingStatus: ReviewTelemetrySummary['pitchingStatus'] = 'inline';
    if (!tel.bouncedOnPitch) {
      pitchingLabel = 'FULL TOSS';
      pitchingStatus = 'full_toss';
    } else if (tel.pitchedOutsideLeg) {
      pitchingLabel = 'OUTSIDE LEG';
      pitchingStatus = 'outside_leg';
    } else if (tel.pitchX < -0.135) {
      pitchingLabel = 'OUTSIDE OFF';
      pitchingStatus = 'outside_off';
    }

    let impactLabel = 'NO PAD IMPACT';
    let impactStatus: ReviewTelemetrySummary['impactStatus'] = 'none';
    if (tel.hitPad) {
      if (tel.padImpactX > 0.145) {
        impactLabel = 'OUTSIDE LEG';
        impactStatus = 'outside_leg';
      } else if (tel.padImpactX < -0.145) {
        impactLabel = 'OUTSIDE OFF';
        impactStatus = 'outside_off';
      } else {
        impactLabel = 'IN LINE';
        impactStatus = 'inline';
      }
    }

    let wicketsLabel = 'NO PROJECTION';
    let wicketsStatus: ReviewTelemetrySummary['wicketsStatus'] = 'none';
    if (tel.hitStump || tel.hitWicket) {
      wicketsLabel = 'HITTING STUMPS';
      wicketsStatus = 'hitting';
    } else if (tel.hitPad || tel.projectedPoints.length > 0 || tel.projectedStumpY > 0) {
      if (tel.umpiresCallStumps) {
        wicketsLabel = "UMPIRE'S CALL";
        wicketsStatus = 'umpires_call';
      } else if (tel.wouldHitStumps) {
        wicketsLabel = 'HITTING STUMPS';
        wicketsStatus = 'hitting';
      } else {
        wicketsLabel = 'WICKETS MISSING';
        wicketsStatus = 'missing';
      }
    }

    const startIdx = Math.max(0, Math.min(this.deliveryStartFrame, this.replayCount - 1));
    const recordedTrackPoints: TrackPoint2D[] = [];
    for (let i = startIdx; i < this.replayCount; i += 2) {
      const rf = this.replayFrames[i];
      recordedTrackPoints.push({ x: rf.ballPosX, y: rf.ballPosY, z: rf.ballPosZ });
      if ((tel.hitPad && rf.event === 'pad') || (tel.hitStump && rf.event === 'stump')) {
        break;
      }
    }
    const projectedTrackPoints: TrackPoint2D[] = tel.projectedPoints.map((p) => ({
      x: p.x,
      y: p.y,
      z: p.z,
    }));

    return {
      bouncedOnPitch: tel.bouncedOnPitch,
      pitchX: tel.pitchX,
      pitchZ: tel.pitchZ,
      pitchingLabel,
      pitchingStatus,
      impactLabel,
      impactStatus,
      padImpactX: tel.padImpactPos ? tel.padImpactPos.x : tel.padImpactX,
      padImpactY: tel.padImpactPos ? tel.padImpactPos.y : 0.32,
      wicketsLabel,
      wicketsStatus,
      projectedStumpX: tel.projectedStumpX,
      projectedStumpY: tel.projectedStumpY,
      recordedTrackPoints,
      projectedTrackPoints,
      hitBat: tel.hitBat,
      hitGlove: tel.hitGlove,
      batEdgedBehind: tel.batEdgedBehind,
      edgeSide: tel.edgeSide,
      batBeforePad: tel.batBeforePad,
      hitPad: tel.hitPad,
      hitStump: tel.hitStump,
      hitWicket: tel.hitWicket,
      caughtByKeeper: tel.caughtByKeeper,
      keeperCleanCatch: tel.keeperCleanCatch,
      keeperDroppedCatch: tel.keeperDroppedCatch,
      keeperMissedCatch: tel.keeperMissedCatch,
      caughtInField: tel.caughtInField,
      stumpedByKeeper: tel.stumpedByKeeper,
      runOutAttempted: tel.runOutAttempted,
      batsmanOutOfCrease: tel.batsmanOutOfCreaseAtWicket,
      creaseMarginMeters: tel.creaseMarginAtWicket,
      catchHeightMeters: tel.catchHeightMeters,
      bouncedBeforeCatch: tel.bouncedBeforeCatch,
      boundaryCrossed: tel.crossedBoundary,
      boundaryBouncedBeforeRope: tel.bouncedBeforeBoundary,
      boundaryHeightAtRope: tel.boundaryCrossPos ? tel.boundaryCrossPos.y : 0,
      shortRunDetected: this.shortRunDetected,
      shortRunCount: this.shortRunCount,
      shortRunEnd: this.shortRunEnd,
    };
  }

  private pushHudNow(): void {
    this.hudThrottleTimer = 10;
    this.emitHudInfo(0);
  }

  private buildRadarState(): FieldRadarState {
    const rx = Math.max(1, this.boundaryRx);
    const rz = Math.max(1, this.boundaryRz);
    const clampNorm = (v: number) => THREE.MathUtils.clamp(v, -1, 1);

    const fielders = this.fielders.map((f) => ({
      x: clampNorm(f.rig.root.position.x / rx),
      z: clampNorm(f.rig.root.position.z / rz),
    }));

    const strikerPos = this.batsman.root.position;
    const nonStrikerPos = this.nonStriker.root.position;
    const keeperPos = this.keeper.root.position;
    const bowlerPos = this.bowler.root.position;
    const ballActive = this.ballPhysics.active || this.isReplaying;
    const ballX = ballActive ? this.ballMesh.position.x : bowlerPos.x;
    const ballZ = ballActive ? this.ballMesh.position.z : bowlerPos.z;

    return {
      fielders,
      keeper: { x: clampNorm(keeperPos.x / rx), z: clampNorm(keeperPos.z / rz) },
      bowler: { x: clampNorm(bowlerPos.x / rx), z: clampNorm(bowlerPos.z / rz) },
      striker: { x: clampNorm(strikerPos.x / rx), z: clampNorm(strikerPos.z / rz) },
      nonStriker: { x: clampNorm(nonStrikerPos.x / rx), z: clampNorm(nonStrikerPos.z / rz) },
      ball: {
        x: clampNorm(ballX / rx),
        z: clampNorm(ballZ / rz),
        active: ballActive,
      },
      circleNormX: THIRTY_YARD_RADIUS_M / rx,
      circleNormZ: THIRTY_YARD_RADIUS_M / rz,
      northStumpNormZ: NORTH_STUMP_Z / rz,
      southStumpNormZ: SOUTH_STUMP_Z / rz,
    };
  }

  private emitHudInfo(dt: number): void {
    if (!this.onHudUpdate) return;
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer < 0.06) return;
    this.hudThrottleTimer = 0;

    const x = this.umpirePos.x;
    const z = this.umpirePos.z;
    const distToPitchCenter = Math.hypot(x, z);
    let zoneLabel = 'Outfield';
    if (this.viewMode === 'leg') {
      zoneLabel = 'Leg Umpire';
    } else if (this.viewMode === 'third') {
      zoneLabel = 'Third Umpire';
    } else if (Math.abs(x) < 3.2 && z > 8.5 && z < 16.0) {
      zoneLabel = "Bowler's End";
    } else if (Math.abs(x) > 10 && Math.abs(x) < 28 && Math.abs(z + 8.84) < 8) {
      zoneLabel = 'Square Leg';
    } else if (Math.abs(x) < 2.5 && Math.abs(z) <= 11.2) {
      zoneLabel = 'On Pitch';
    } else if (distToPitchCenter < 30) {
      zoneLabel = '30-Yd Circle';
    }

    const zoomPercent = Math.round(
      THREE.MathUtils.mapLinear(this.camDistance, 22.0, 2.4, 50, 200),
    );
    const distanceToCrease = Math.round(Math.hypot(x, z - 10.06) * 10) / 10;

    this.onHudUpdate({
      viewMode: this.viewMode,
      cameraPerspective: this.cameraPerspective,
      liveCameraPreset: this.liveCameraPreset,
      matchConfig: this.matchConfig,
      deliveryPhase: this.deliveryPhase,
      zoneLabel,
      zoomPercent,
      distanceToCrease,
      lastSpeedKmh: Math.round(this.bowlingSpeedKmh),
      lastDeliveryVariation: this.deliveryVariationMode,
      lastOutcome: this.lastOutcome,
      lastShotType: this.lastShotType,
      matchSpeed: this.matchSpeed,
      isBowling: this.bowlingState === 'runup' || this.bowlingState === 'delivery',
      hasReplay: this.replayCount >= 10,
      isReplaying: this.isReplaying,
      slowMotion: this.slowMotion,
      isRunning: this.isRunning,
      liveRunsThisBall: this.runsCompletedOnBall,
      activeAppeal: this.activeAppeal,
      appealMessage: this.appealMessage,
      canAppeal: this.releasedThisBall && this.bowlingState !== 'runup' && !this.isReplaying,
      decisionPending: this.decisionPending,
      suggestedDecision: this.suggestedDecision,
      suggestedHint: this.suggestedHint,
      activeDecisionBanner: this.activeDecisionBanner,
      activeDecisionDetail: this.activeDecisionDetail,
      legObservation: this.legObservation,
      reviewTitle: this.getActiveReviewTitle(),
      drsChallengeActive: this.drsChallengeActive,
      inningsBreak: this.inningsBreak,
      matchConcluded: this.matchConcluded,
      autoNextBallActive: this.autoNextBallTimer > 0,
      toss: {
        stage: this.tossStage,
        callerTeamId: this.tossCallerTeamId,
        flipperTeamId: this.tossFlipperTeamId,
        call: this.tossCall,
        result: this.tossResult,
        winnerTeamId: this.tossWinnerTeamId,
        captainChoice: this.tossCaptainChoice,
      },
      score: this.score,
      roster: this.roster,
      powerplay: this.getCurrentPowerplayInfo(),
      radar: this.buildRadarState(),
      thirdUmpire: {
        camAngle: this.thirdCamAngle,
        activePanel: this.activeThirdPanel,
        paused: this.thirdReplayPaused,
        speed: this.thirdReplaySpeed,
        currentFrame: THREE.MathUtils.clamp(
          Math.floor(this.replayCursor),
          0,
          Math.max(0, this.replayCount - 1),
        ),
        totalFrames: this.replayCount,
        ultraEdge: this.ultraEdgeEnabled,
        ultraEdgeLeftZoom: this.ultraEdgeLeftZoom,
        ultraEdgeRightZoom: this.ultraEdgeRightZoom,
        hotSpot: this.hotSpotEnabled,
        hotSpotZoom: this.hotSpotZoom,
        ballTracking: this.ballTrackingEnabled,
        ballTrackZoom: this.ballTrackZoom,
        ballTrackFrame: THREE.MathUtils.clamp(
          Math.floor(this.ballTrackCursor),
          0,
          Math.max(0, this.ballTrackSamples.length - 1),
        ),
        ballTrackTotalFrames: this.ballTrackSamples.length,
        ballTrackBounceFrame: this.ballTrackBounceSample,
        ballTrackImpactFrame: this.ballTrackImpactSample,
        ballTrackWicketFrame: this.ballTrackWicketSample,
        softSignal: this.softSignal,
        markers: this.replayMarkers,
      },
      reviewSummary: this.buildReviewSummary(),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const simDt =
      this.phase === 'playing'
        ? dt * (this.slowMotion ? 0.25 : this.matchSpeed)
        : dt;

    if (this.phase !== 'paused') {
      this.elapsed += simDt;
      this.crowdUniforms.uTime.value = this.elapsed;
      this.updateUmpire(dt);
      if (this.phase === 'toss') {
        this.updateTossScene(dt);
      } else {
        this.updateLegUmpire(dt, simDt);
        this.updateCricketAction(simDt, dt);
      }

      if (this.giantScreenHoldTimer > 0) {
        this.giantScreenHoldTimer = Math.max(0, this.giantScreenHoldTimer - dt);
        if (
          this.giantScreenHoldTimer === 0 &&
          (this.giantScreenMode === 'out' ||
            this.giantScreenMode === 'not_out' ||
            this.giantScreenMode === 'four' ||
            this.giantScreenMode === 'six' ||
            this.giantScreenMode === 'wicket')
        ) {
          this.giantScreenMode = 'live';
          this.giantScreenDirty = true;
        }
      }

      if (this.giantScreenMode !== 'live') {
        this.giantScreenAnimTime += dt;
        this.giantScreenRefreshTimer += dt;
        if (this.giantScreenRefreshTimer >= 0.055) {
          this.giantScreenRefreshTimer = 0;
          this.giantScreenDirty = true;
        }
      }
      this.syncGiantScreen(false);
    }

    this.updateCamera(dt);
    this.emitHudInfo(dt);

    const isUltraEdgeSplit =
      this.phase === 'playing' &&
      this.viewMode === 'third' &&
      this.activeThirdPanel === 'ultra_edge';

    if (isUltraEdgeSplit) {
      this.renderUltraEdgeSplitView();
    } else if (this.composer && this.graphicsQuality === 'ultra' && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    englishCommentary.dispose();
    this.unbindEvents();
    this.disposeComposer();

    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.envRenderTarget?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
