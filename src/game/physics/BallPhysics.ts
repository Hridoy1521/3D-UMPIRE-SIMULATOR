import * as THREE from 'three';
import { getPitchById, getWeatherById } from '../matchData';
import {
  BowlingType,
  DeliveryVariation,
  PitchCondition,
  ShotType,
  WeatherCondition,
} from '../types';

export type PhysicsEventType =
  | 'bounce'
  | 'bat'
  | 'glove'
  | 'pad'
  | 'stump'
  | 'keeper'
  | 'keeper_drop'
  | 'keeper_miss'
  | 'catch'
  | 'stumping'
  | 'throw_missed'
  | 'boundary';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface OutfieldFielderSnapshot {
  posX: number;
  posZ: number;
  speed?: number;
}

export interface OutfieldInterceptPrediction {
  reachesBoundary: boolean;
  likelySix: boolean;
  boundaryTime: number;
  stopDistanceFromNorthCrease: number;
  stopTime: number;
  bestFielderIdx: number;
  interceptX: number;
  interceptZ: number;
  fielderCollectTime: number;
  throwTargetEnd: 'north' | 'south';
  throwReturnTime: number;
  totalReturnTime: number;
}

export interface DeliveryTelemetry {
  bouncedOnPitch: boolean;
  pitchX: number;
  pitchZ: number;
  pitchedOutsideLeg: boolean;
  bowlerOverstepped: boolean;
  wideLineCrossed: boolean;
  hitBat: boolean;
  hitGlove: boolean;
  batEdgedBehind: boolean;
  edgeSide: 'none' | 'inside' | 'outside';
  batBeforePad: boolean;
  shotType: ShotType | null;
  batImpactPos: Vec3Tuple | null;
  gloveImpactPos: Vec3Tuple | null;
  hitPad: boolean;
  padImpactX: number;
  padImpactPos: Vec3Tuple | null;
  padInLine: boolean;
  wouldHitStumps: boolean;
  umpiresCallStumps: boolean;
  projectedStumpX: number;
  projectedStumpY: number;
  projectedPoints: Vec3Tuple[];
  hitStump: boolean;
  hitWicket: boolean;
  caughtByKeeper: boolean;
  keeperCleanCatch: boolean;
  keeperDroppedCatch: boolean;
  keeperMissedCatch: boolean;
  caughtInField: boolean;
  catchPos: Vec3Tuple | null;
  catchHeightMeters: number;
  bouncedBeforeCatch: boolean;
  stumpedByKeeper: boolean;
  crossedBoundary: boolean;
  bouncedBeforeBoundary: boolean;
  boundaryCrossPos: Vec3Tuple | null;
  runOutAttempted: boolean;
  throwTargetEnd: 'north' | 'south';
  batsmanOutOfCreaseAtWicket: boolean;
  creaseMarginAtWicket: number;
}

export interface StumpAndBailState {
  stumpTiltX: [number, number, number];
  stumpTiltZ: [number, number, number];
  stumpVelX: [number, number, number];
  stumpVelZ: [number, number, number];
  bailsAirborne: boolean;
  bailPos: [THREE.Vector3, THREE.Vector3];
  bailVel: [THREE.Vector3, THREE.Vector3];
  bailRot: [THREE.Euler, THREE.Euler];
  bailAngVel: [THREE.Vector3, THREE.Vector3];
}

export interface ColliderSegments {
  batStart: THREE.Vector3;
  batEnd: THREE.Vector3;
  batFaceNormal: THREE.Vector3;
  batSwinging: boolean;
  batDisabled: boolean;
  shotType: ShotType;
  shotPower: number;
  shotOffsetAngle: number;
  leftGlovePos: THREE.Vector3;
  rightGlovePos: THREE.Vector3;
  leftPadStart: THREE.Vector3;
  leftPadEnd: THREE.Vector3;
  rightPadStart: THREE.Vector3;
  rightPadEnd: THREE.Vector3;
  keeperPos: THREE.Vector3;
  keeperLeftHandPos: THREE.Vector3;
  keeperRightHandPos: THREE.Vector3;
  nonStrikerPos: THREE.Vector3;
  bowlerPos: THREE.Vector3;
  batsmanInNorthCrease: boolean;
  batsmanInSouthCrease: boolean;
  batsmanCreaseMarginNorth: number;
  batsmanCreaseMarginSouth: number;
}

// Pre-allocated scratch math helpers (zero GC)
const _prevPos = new THREE.Vector3();
const _segU = new THREE.Vector3();
const _segV = new THREE.Vector3();
const _segW = new THREE.Vector3();
const _closestA = new THREE.Vector3();
const _closestB = new THREE.Vector3();
const _stumpBot = new THREE.Vector3();
const _stumpTop = new THREE.Vector3();
const _normal = new THREE.Vector3();

function closestPointsBetweenSegments(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
  outA: THREE.Vector3,
  outB: THREE.Vector3,
): number {
  _segU.subVectors(q1, p1);
  _segV.subVectors(q2, p2);
  _segW.subVectors(p1, p2);
  const a = _segU.dot(_segU);
  const b = _segU.dot(_segV);
  const c = _segV.dot(_segV);
  const d = _segU.dot(_segW);
  const e = _segV.dot(_segW);
  const EPS = 1e-6;

  let sN: number;
  let sD = a * c - b * b;
  let tN: number;
  let tD = sD;

  if (sD < EPS) {
    sN = 0.0;
    sD = 1.0;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0.0) {
      sN = 0.0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0.0) {
    tN = 0.0;
    if (-d < 0.0) sN = 0.0;
    else if (-d > a) sN = sD;
    else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0.0) sN = 0.0;
    else if (-d + b > a) sN = sD;
    else {
      sN = -d + b;
      sD = a;
    }
  }

  const sc = Math.abs(sN) < EPS ? 0.0 : sN / sD;
  const tc = Math.abs(tN) < EPS ? 0.0 : tN / tD;

  outA.copy(p1).addScaledVector(_segU, sc);
  outB.copy(p2).addScaledVector(_segV, tc);
  return outA.distanceTo(outB);
}

function pointToSegmentDistSq(
  pt: THREE.Vector3,
  segA: THREE.Vector3,
  segB: THREE.Vector3,
  outClosest: THREE.Vector3,
): number {
  _segU.subVectors(segB, segA);
  const lenSq = _segU.lengthSq();
  if (lenSq < 1e-6) {
    outClosest.copy(segA);
    return pt.distanceToSquared(segA);
  }
  _segW.subVectors(pt, segA);
  const t = THREE.MathUtils.clamp(_segW.dot(_segU) / lenSq, 0, 1);
  outClosest.copy(segA).addScaledVector(_segU, t);
  return pt.distanceToSquared(outClosest);
}

function createEmptyTelemetry(): DeliveryTelemetry {
  return {
    bouncedOnPitch: false,
    pitchX: 0,
    pitchZ: 0,
    pitchedOutsideLeg: false,
    bowlerOverstepped: false,
    wideLineCrossed: false,
    hitBat: false,
    hitGlove: false,
    batEdgedBehind: false,
    edgeSide: 'none',
    batBeforePad: false,
    shotType: null,
    batImpactPos: null,
    gloveImpactPos: null,
    hitPad: false,
    padImpactX: 0,
    padImpactPos: null,
    padInLine: false,
    wouldHitStumps: false,
    umpiresCallStumps: false,
    projectedStumpX: 0,
    projectedStumpY: 0,
    projectedPoints: [],
    hitStump: false,
    hitWicket: false,
    caughtByKeeper: false,
    keeperCleanCatch: false,
    keeperDroppedCatch: false,
    keeperMissedCatch: false,
    caughtInField: false,
    catchPos: null,
    catchHeightMeters: 0,
    bouncedBeforeCatch: false,
    stumpedByKeeper: false,
    crossedBoundary: false,
    bouncedBeforeBoundary: false,
    boundaryCrossPos: null,
    runOutAttempted: false,
    throwTargetEnd: 'north',
    batsmanOutOfCreaseAtWicket: false,
    creaseMarginAtWicket: 0,
  };
}

function createWicketState(): StumpAndBailState {
  return {
    stumpTiltX: [0, 0, 0],
    stumpTiltZ: [0, 0, 0],
    stumpVelX: [0, 0, 0],
    stumpVelZ: [0, 0, 0],
    bailsAirborne: false,
    bailPos: [new THREE.Vector3(-0.057, 0.718, 0), new THREE.Vector3(0.057, 0.718, 0)],
    bailVel: [new THREE.Vector3(), new THREE.Vector3()],
    bailRot: [new THREE.Euler(), new THREE.Euler()],
    bailAngVel: [new THREE.Vector3(), new THREE.Vector3()],
  };
}

export class BallPhysics {
  public readonly radius = 0.038;
  public pos = new THREE.Vector3(-0.6, 2.05, 8.95);
  public vel = new THREE.Vector3();
  public spinVec = new THREE.Vector3();
  public active = false;

  public telemetry: DeliveryTelemetry = createEmptyTelemetry();

  private bowlingType: BowlingType = 'fast';
  public deliveryVariationMode: DeliveryVariation = 'fast';
  public pitchCondition: PitchCondition = 'flat';
  public weatherCondition: WeatherCondition = 'clear';
  public swingAccelX = 0;
  public magnusDip = 0;
  public seamTurnX = 0;
  public pitchCount = 0;
  public groundBouncesAfterBat = 0;
  private checkedWideLine = false;
  private recordedStumpPlane = false;
  private isThrowMode = false;
  private hitBat = false;
  private hitGlove = false;
  private hitPad = false;
  private hitStump = false;
  private caughtByKeeper = false;
  private caughtInField = false;
  private nonStrikerDeflected = false;
  private bowlerDeflected = false;
  public boundaryRx = 60;
  public boundaryRz = 64;

  public setBoundaryDimensions(rx: number, rz: number): void {
    this.boundaryRx = Math.max(40, rx);
    this.boundaryRz = Math.max(40, rz);
  }

  public get inThrowMode(): boolean {
    return this.isThrowMode;
  }

  public wickets: StumpAndBailState = createWicketState();
  public southWickets: StumpAndBailState = createWicketState();

  private resetWicketState(w: StumpAndBailState): void {
    w.stumpTiltX = [0, 0, 0];
    w.stumpTiltZ = [0, 0, 0];
    w.stumpVelX = [0, 0, 0];
    w.stumpVelZ = [0, 0, 0];
    w.bailsAirborne = false;
    w.bailPos[0].set(-0.057, 0.718, 0);
    w.bailPos[1].set(0.057, 0.718, 0);
    w.bailVel[0].set(0, 0, 0);
    w.bailVel[1].set(0, 0, 0);
    w.bailRot[0].set(0, 0, 0);
    w.bailRot[1].set(0, 0, 0);
    w.bailAngVel[0].set(0, 0, 0);
    w.bailAngVel[1].set(0, 0, 0);
  }

  public resetWickets(): void {
    this.resetWicketState(this.wickets);
    this.resetWicketState(this.southWickets);
  }

  public launchDelivery(
    type: BowlingType,
    speedKmh: number,
    releasePos: THREE.Vector3,
    deliveryVariation: number,
    bowlerOverstepped = false,
    isWideBall = false,
    variationMode?: DeliveryVariation,
  ): void {
    this.resetWickets();
    this.telemetry = createEmptyTelemetry();
    this.telemetry.bowlerOverstepped = bowlerOverstepped;

    this.bowlingType = type;
    this.deliveryVariationMode =
      variationMode ??
      (type === 'off_spin' || type === 'leg_spin'
        ? 'spin'
        : type === 'medium'
          ? 'swing'
          : 'fast');
    this.pos.copy(releasePos);
    this.active = true;
    this.isThrowMode = false;
    this.pitchCount = 0;
    this.groundBouncesAfterBat = 0;
    this.checkedWideLine = false;
    this.recordedStumpPlane = false;
    this.hitBat = false;
    this.hitGlove = false;
    this.hitPad = false;
    this.hitStump = false;
    this.caughtByKeeper = false;
    this.caughtInField = false;
    this.nonStrikerDeflected = false;
    this.bowlerDeflected = false;

    const speedMs = speedKmh / 3.6;

    // Always aim toward the Striker at the North end (x ≈ 0, z = -8.84 / stumps -10.06)
    let targetBounceZ = -3.4;
    let targetBounceX = -0.05;
    this.swingAccelX = 0;
    this.magnusDip = 0;
    this.seamTurnX = 0;

    const lineJitter = deliveryVariation * 0.14;
    const mode = this.deliveryVariationMode;

    if (mode === 'yorker') {
      targetBounceZ = -8.22 - Math.abs(deliveryVariation) * 0.34;
      targetBounceX = isWideBall
        ? -0.96
        : -0.04 + lineJitter * 0.65;
      this.swingAccelX = isWideBall ? -0.7 : deliveryVariation >= 0 ? 0.65 : -0.55;
      this.seamTurnX = deliveryVariation >= 0 ? 0.15 : -0.15;
      this.magnusDip = -0.4;
      this.spinVec.set(-46, 0, deliveryVariation * 14);
    } else if (mode === 'bouncer') {
      targetBounceZ = -1.15 - Math.abs(deliveryVariation) * 0.95;
      targetBounceX = isWideBall
        ? -0.96
        : -0.08 + lineJitter * 0.65;
      this.swingAccelX = deliveryVariation >= 0 ? 0.35 : -0.35;
      this.seamTurnX = deliveryVariation >= 0 ? 0.25 : -0.22;
      this.magnusDip = 0.25;
      this.spinVec.set(-38, 0, deliveryVariation * 12);
    } else if (mode === 'slower') {
      const isSpinner = type === 'off_spin' || type === 'leg_spin';
      targetBounceZ = isSpinner ? -5.1 + deliveryVariation * 0.65 : -4.2 + deliveryVariation * 0.85;
      targetBounceX = isWideBall
        ? -0.98
        : (isSpinner ? -0.12 : -0.14) + lineJitter * 0.6;
      this.magnusDip = isSpinner ? -2.65 : -1.65;
      this.swingAccelX = deliveryVariation >= 0 ? 0.45 : -0.45;
      this.seamTurnX = isSpinner
        ? type === 'off_spin'
          ? 0.45
          : -0.45
        : deliveryVariation >= 0
          ? 0.72
          : -0.68;
      this.spinVec.set(-48, 0, deliveryVariation * 38);
    } else if (mode === 'swing') {
      targetBounceZ = -4.25 + deliveryVariation * 0.75;
      const inswing = deliveryVariation >= 0;
      targetBounceX = isWideBall
        ? -0.98
        : (inswing ? -0.22 : -0.02) + lineJitter * 0.55;
      this.swingAccelX = isWideBall ? -1.05 : inswing ? 1.55 : -1.48;
      this.seamTurnX = isWideBall ? -0.42 : inswing ? 0.55 : -0.52;
      this.spinVec.set(-36, 0, deliveryVariation * 22);
    } else if (mode === 'spin' || type === 'off_spin' || type === 'leg_spin') {
      const isOff = type === 'off_spin' || (type !== 'leg_spin' && deliveryVariation >= 0);
      targetBounceZ = -4.95 + deliveryVariation * 0.7;
      targetBounceX = isWideBall
        ? isOff
          ? -1.04
          : 1.02
        : (isOff ? -0.27 : 0.12) + lineJitter * 0.45;
      this.magnusDip = -2.35;
      this.swingAccelX = isOff ? -0.35 : 0.35;
      this.seamTurnX = isWideBall ? (isOff ? -0.5 : 0.5) : isOff ? 2.25 : -2.2;
      this.spinVec.set(-55, isOff ? -26 : 26, isOff ? 185 : -190);
    } else {
      // fast seam
      targetBounceZ = -3.35 + deliveryVariation * 0.95;
      const inswing = deliveryVariation >= 0;
      targetBounceX = isWideBall
        ? -0.96
        : (inswing ? -0.16 : -0.06) + lineJitter * 0.65;
      this.swingAccelX = isWideBall ? -0.95 : inswing ? 0.82 : -0.82;
      this.seamTurnX = isWideBall ? -0.35 : inswing ? 0.38 : -0.34;
      this.spinVec.set(-44, 0, deliveryVariation * 16);
    }

    const pitchSpec = getPitchById(this.pitchCondition);
    const weatherSpec = getWeatherById(this.weatherCondition);
    this.swingAccelX =
      this.swingAccelX * pitchSpec.swingFactor * weatherSpec.swingBonus +
      weatherSpec.windDriftX * 0.25;
    this.seamTurnX *= pitchSpec.seamTurnFactor;

    const dz = targetBounceZ - releasePos.z;
    const vz = -speedMs * 0.988;

    // Solve flight time accounting for quadratic air drag (dragCoeff = 0.0038)
    const dragK = 0.0038;
    let tFlight = Math.abs(dz / vz);
    for (let iter = 0; iter < 3; iter++) {
      const avgDragScale = Math.max(0.86, 1 - 0.5 * dragK * speedMs * tFlight);
      tFlight = Math.abs(dz / (vz * avgDragScale));
    }

    const totalAy = -9.81 + this.magnusDip;
    const groundAtBounce = 0.015 + this.radius;
    const vy = (groundAtBounce - releasePos.y - 0.5 * totalAy * tFlight * tFlight) / tFlight;
    const vx =
      (targetBounceX - releasePos.x - 0.5 * this.swingAccelX * tFlight * tFlight) / tFlight;

    this.vel.set(vx, vy, vz);
  }

  /**
   * Launches a direct fielder throw toward the targeted stumps for genuine Run Out collisions.
   */
  public launchThrowToStumps(
    fromPos: THREE.Vector3,
    targetEnd: 'north' | 'south' = 'north',
  ): void {
    this.isThrowMode = true;
    this.active = true;
    this.caughtByKeeper = false;
    this.caughtInField = false;
    this.hitStump = false;
    this.telemetry.runOutAttempted = true;
    this.telemetry.throwTargetEnd = targetEnd;
    this.pos.copy(fromPos);
    this.swingAccelX = 0;
    this.magnusDip = 0;
    this.seamTurnX = 0;

    const dist = Math.hypot(-fromPos.x, (targetEnd === 'north' ? -10.06 : 10.06) - fromPos.z);
    // Natural throw accuracy: laser-accurate inside inner ring, slight variance from deep boundary
    const throwSpread = dist > 28 ? (Math.random() - 0.5) * 0.28 : (Math.random() - 0.5) * 0.05;
    const targetX = throwSpread;
    const targetY = 0.42;
    const targetZ = targetEnd === 'north' ? -10.06 : 10.06;
    const speed = dist < 24 ? 29.0 : 26.8;
    const tFlight = Math.max(0.16, dist / speed);

    const vx = (targetX - fromPos.x) / tFlight;
    const vz = (targetZ - fromPos.z) / tFlight;
    const vy = (targetY - fromPos.y + 0.5 * 9.81 * tFlight * tFlight) / tFlight;
    this.vel.set(vx, vy, vz);
  }

  public markCaughtInField(catchPos: THREE.Vector3): void {
    this.caughtInField = true;
    this.telemetry.caughtInField = true;
    this.telemetry.catchPos = { x: catchPos.x, y: catchPos.y, z: catchPos.z };
    this.telemetry.catchHeightMeters = catchPos.y;
    this.telemetry.bouncedBeforeCatch = this.groundBouncesAfterBat > 0;
    this.active = false;
    this.vel.set(0, 0, 0);
    this.pos.copy(catchPos);
  }

  public markStumpedAtWicket(creaseMarginMeters = -0.25): void {
    if (this.hitStump) return;
    this.hitStump = true;
    this.telemetry.stumpedByKeeper = true;
    this.telemetry.batsmanOutOfCreaseAtWicket = creaseMarginMeters < 0;
    this.telemetry.creaseMarginAtWicket = creaseMarginMeters;
    const w = this.wickets;
    w.stumpVelX[1] = 8.5;
    w.stumpVelZ[1] = 1.5;
    w.bailsAirborne = true;
    w.bailVel[0].set(-1.1, 2.8, 1.4);
    w.bailVel[1].set(1.2, 3.0, 1.6);
    w.bailAngVel[0].set(12, 16, 18);
    w.bailAngVel[1].set(-14, -12, 20);
  }

  public triggerHitWicket(): void {
    if (this.hitStump) return;
    this.hitStump = true;
    this.telemetry.hitWicket = true;
    const w = this.wickets;
    w.stumpVelX[0] = -7.5;
    w.stumpVelX[1] = -9.5;
    w.stumpVelZ[0] = -1.2;
    w.bailsAirborne = true;
    w.bailVel[0].set(-1.4, 2.9, -1.5);
    w.bailVel[1].set(1.3, 3.1, -1.6);
    w.bailAngVel[0].set(-12, 14, 16);
    w.bailAngVel[1].set(14, -14, 18);
  }

  private computeProjectedPath(startPos: THREE.Vector3, startVel: THREE.Vector3): boolean {
    const pts: Vec3Tuple[] = [{ x: startPos.x, y: startPos.y, z: startPos.z }];
    if (startVel.z >= -0.8) {
      this.telemetry.projectedPoints = pts;
      return false;
    }

    let px = startPos.x;
    let py = startPos.y;
    let pz = startPos.z;
    let vx = startVel.x;
    let vy = startVel.y;
    let vz = startVel.z;

    const stepDt = 0.004;
    let crossedStumps = false;
    let stumpX = px;
    let stumpY = py;
    let sampleAccum = 0;
    let simBounced = this.pitchCount > 0;
    const isSpin = this.bowlingType === 'off_spin' || this.bowlingType === 'leg_spin';
    const restitution =
      this.bowlingType === 'fast' ? 0.63 : this.bowlingType === 'medium' ? 0.6 : 0.55;

    for (let i = 0; i < 180; i++) {
      const prevPx = px;
      const prevPy = py;
      const prevPz = pz;

      const spd = Math.hypot(vx, vy, vz);
      if (spd > 0.01) {
        const drag = Math.max(0.9, 1 - 0.0038 * spd * stepDt);
        vx *= drag;
        vy *= drag;
        vz *= drag;
      }
      vy += (-9.81 + this.magnusDip) * stepDt;
      vx += this.swingAccelX * stepDt;

      px += vx * stepDt;
      py += vy * stepDt;
      pz += vz * stepDt;

      if (py <= 0.015 + this.radius && vy < 0) {
        py = 0.015 + this.radius;
        vy = -vy * restitution;
        if (!simBounced) {
          simBounced = true;
          vz *= isSpin ? 0.86 : 0.94;
          vx += this.seamTurnX;
          if (isSpin) vy *= 1.07;
        }
      }

      if (!crossedStumps && pz <= -10.06 && prevPz > -10.06) {
        const alpha = (-10.06 - prevPz) / (pz - prevPz);
        stumpX = prevPx + (px - prevPx) * alpha;
        stumpY = prevPy + (py - prevPy) * alpha;
        crossedStumps = true;
        pts.push({ x: stumpX, y: stumpY, z: -10.06 });
      }

      sampleAccum += stepDt;
      if (sampleAccum >= 0.015) {
        sampleAccum = 0;
        pts.push({ x: px, y: py, z: pz });
      }

      if (pz <= -10.55) break;
    }

    this.telemetry.projectedPoints = pts;
    this.telemetry.projectedStumpX = stumpX;
    this.telemetry.projectedStumpY = stumpY;

    if (!crossedStumps) return false;
    const absX = Math.abs(stumpX);
    const hitting = absX <= 0.142 && stumpY >= 0.015 && stumpY <= 0.745;
    this.telemetry.umpiresCallStumps = hitting && (absX >= 0.108 || stumpY >= 0.695);
    return hitting;
  }

  /**
   * Simulates the live ball's trajectory, ground bounces, grass rolling deceleration,
   * boundary rope crossing, and earliest outfielder interception for realistic running AI.
   */
  public predictOutfieldIntercept(
    fielders: OutfieldFielderSnapshot[],
    reactionTime = 0.26,
  ): OutfieldInterceptPrediction {
    const rx = this.boundaryRx;
    const rz = this.boundaryRz;

    let px = this.pos.x;
    let py = this.pos.y;
    let pz = this.pos.z;
    let vx = this.vel.x;
    let vy = this.vel.y;
    let vz = this.vel.z;
    let bouncedSinceAction =
      this.hitBat || this.hitGlove ? this.groundBouncesAfterBat > 0 : this.pitchCount > 0;

    const findNearestTo = (tx: number, tz: number) => {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < fielders.length; i++) {
        const d = Math.hypot(fielders[i].posX - tx, fielders[i].posZ - tz);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return { bestIdx, bestDist };
    };

    const calcThrowReturn = (ix: number, iz: number): { end: 'north' | 'south'; time: number } => {
      const distNorth = Math.hypot(ix, iz + 10.06);
      const distSouth = Math.hypot(ix, iz - 10.06);
      const end: 'north' | 'south' = distNorth <= distSouth ? 'north' : 'south';
      const throwDist = Math.min(distNorth, distSouth);
      return { end, time: throwDist / 27.5 + 0.22 };
    };

    const stepDt = 0.04;
    const maxSteps = 170; // 6.8 seconds forward lookahead
    let t = 0;

    for (let i = 0; i < maxSteps; i++) {
      const speed = Math.hypot(vx, vy, vz);
      if (speed > 0.01) {
        const dragFactor = Math.max(0.9, 1 - 0.0038 * speed * stepDt);
        vx *= dragFactor;
        vy *= dragFactor;
        vz *= dragFactor;
      }

      vy += -9.81 * stepDt;
      px += vx * stepDt;
      py += vy * stepDt;
      pz += vz * stepDt;
      t += stepDt;

      const onPitch = Math.abs(px) < 1.54 && Math.abs(pz) < 11.6;
      const groundY = onPitch ? 0.015 : 0.0;
      if (py <= groundY + this.radius) {
        py = groundY + this.radius;
        if (vy < -0.25) {
          bouncedSinceAction = true;
          vy = -vy * (onPitch ? 0.6 : 0.42);
          vx *= onPitch ? 0.94 : 0.92;
          vz *= onPitch ? 0.94 : 0.92;
        } else {
          if (vy <= 0.05) bouncedSinceAction = true;
          vy = 0;
          const rollDecay = Math.exp((onPitch ? -0.68 : -0.28) * stepDt);
          vx *= rollDecay;
          vz *= rollDecay;
          const hSpd = Math.hypot(vx, vz);
          if (hSpd > 0.001) {
            const decel = Math.min(hSpd, (onPitch ? 1.65 : 0.72) * stepDt);
            const s = (hSpd - decel) / hSpd;
            vx *= s;
            vz *= s;
          }
        }
      }

      // Check fielder intercept while ball is within playable vertical reach
      if (py <= 2.15 && fielders.length > 0) {
        for (let fIdx = 0; fIdx < fielders.length; fIdx++) {
          const f = fielders[fIdx];
          const fSpeed = f.speed ?? 7.6;
          const reachRadius = Math.max(0, t - reactionTime) * fSpeed + 0.9;
          const dist = Math.hypot(px - f.posX, pz - f.posZ);
          if (dist <= reachRadius) {
            const thr = calcThrowReturn(px, pz);
            return {
              reachesBoundary: false,
              likelySix: false,
              boundaryTime: Infinity,
              stopDistanceFromNorthCrease: Math.hypot(px, pz + 8.84),
              stopTime: t,
              bestFielderIdx: fIdx,
              interceptX: px,
              interceptZ: pz,
              fielderCollectTime: t,
              throwTargetEnd: thr.end,
              throwReturnTime: thr.time,
              totalReturnTime: t + thr.time,
            };
          }
        }
      }

      // Check boundary rope crossing
      const bNorm = (px * px) / (rx * rx) + (pz * pz) / (rz * rz);
      if (bNorm >= 1.0) {
        const { bestIdx, bestDist } = findNearestTo(px, pz);
        const fSpeed = fielders[bestIdx]?.speed ?? 7.6;
        const collectEst = Math.max(t + 0.3, reactionTime + bestDist / fSpeed);
        const thr = calcThrowReturn(px, pz);
        return {
          reachesBoundary: true,
          likelySix: !bouncedSinceAction,
          boundaryTime: t,
          stopDistanceFromNorthCrease: Math.hypot(px, pz + 8.84),
          stopTime: t,
          bestFielderIdx: bestIdx,
          interceptX: px,
          interceptZ: pz,
          fielderCollectTime: collectEst,
          throwTargetEnd: thr.end,
          throwReturnTime: thr.time,
          totalReturnTime: collectEst + thr.time,
        };
      }

      // Ball came to rest inside the field before any fielder arrived
      if (Math.hypot(vx, vz) < 0.35 && py <= groundY + this.radius + 0.05) {
        const { bestIdx, bestDist } = findNearestTo(px, pz);
        const fSpeed = fielders[bestIdx]?.speed ?? 7.6;
        const collectTime = Math.max(t, reactionTime + bestDist / fSpeed);
        const thr = calcThrowReturn(px, pz);
        return {
          reachesBoundary: false,
          likelySix: false,
          boundaryTime: Infinity,
          stopDistanceFromNorthCrease: Math.hypot(px, pz + 8.84),
          stopTime: t,
          bestFielderIdx: bestIdx,
          interceptX: px,
          interceptZ: pz,
          fielderCollectTime: collectTime,
          throwTargetEnd: thr.end,
          throwReturnTime: thr.time,
          totalReturnTime: collectTime + thr.time,
        };
      }
    }

    const { bestIdx, bestDist } = findNearestTo(px, pz);
    const fSpeed = fielders[bestIdx]?.speed ?? 7.6;
    const collectTime = Math.max(t, reactionTime + bestDist / fSpeed);
    const thr = calcThrowReturn(px, pz);
    return {
      reachesBoundary: false,
      likelySix: false,
      boundaryTime: Infinity,
      stopDistanceFromNorthCrease: Math.hypot(px, pz + 8.84),
      stopTime: t,
      bestFielderIdx: bestIdx,
      interceptX: px,
      interceptZ: pz,
      fielderCollectTime: collectTime,
      throwTargetEnd: thr.end,
      throwReturnTime: thr.time,
      totalReturnTime: collectTime + thr.time,
    };
  }

  public step(
    dt: number,
    colliders: ColliderSegments,
    onEvent: (ev: PhysicsEventType) => void,
  ): void {
    this.stepWickets(dt, this.wickets);
    this.stepWickets(dt, this.southWickets);

    if (!this.active) return;

    const subSteps = 10;
    const subDt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      _prevPos.copy(this.pos);

      const speedSq = this.vel.lengthSq();
      const speed = Math.sqrt(speedSq);
      const dragCoeff = 0.0038;
      if (speed > 0.01) {
        const dragFactor = 1 - dragCoeff * speed * subDt;
        this.vel.multiplyScalar(Math.max(0.9, dragFactor));
      }

      this.vel.y +=
        (-9.81 + (this.hitBat || this.hitGlove || this.isThrowMode ? 0 : this.magnusDip)) * subDt;
      if (!this.hitBat && !this.hitGlove && !this.caughtByKeeper && !this.isThrowMode) {
        const weatherSpec = getWeatherById(this.weatherCondition);
        this.vel.x += (this.swingAccelX + weatherSpec.windDriftX * 0.35) * subDt;
      }

      this.pos.addScaledVector(this.vel, subDt);

      // Check Wide guideline crossing at popping crease (z = -8.84)
      if (
        !this.isThrowMode &&
        !this.checkedWideLine &&
        !this.hitBat &&
        !this.hitGlove &&
        !this.hitPad &&
        this.pos.z <= -8.84
      ) {
        this.checkedWideLine = true;
        if (Math.abs(this.pos.x) > 0.86) {
          this.telemetry.wideLineCrossed = true;
        }
      }

      // 1. Ground / Pitch Bounce Collision
      const onPitch = Math.abs(this.pos.x) < 1.54 && Math.abs(this.pos.z) < 11.6;
      const groundY = onPitch ? 0.015 : 0.0;
      if (this.pos.y <= groundY + this.radius) {
        this.pos.y = groundY + this.radius;
        if (this.vel.y < -0.25) {
          this.pitchCount += 1;
          if (this.hitBat || this.hitGlove) {
            this.groundBouncesAfterBat += 1;
          }

          const pitchSpec = getPitchById(this.pitchCondition);
          const basePitchRestitution =
            this.deliveryVariationMode === 'bouncer'
              ? 0.72
              : this.bowlingType === 'fast'
                ? 0.63
                : this.bowlingType === 'medium'
                  ? 0.6
                  : 0.55;
          const restitution = onPitch
            ? THREE.MathUtils.clamp(
                basePitchRestitution * pitchSpec.bounceFactor,
                0.44,
                this.deliveryVariationMode === 'bouncer' ? 0.8 : 0.74,
              )
            : 0.42;

          this.vel.y = -this.vel.y * restitution;

          if (this.pitchCount === 1 && !this.hitBat && !this.hitGlove && !this.isThrowMode && onPitch) {
            this.telemetry.bouncedOnPitch = true;
            this.telemetry.pitchX = this.pos.x;
            this.telemetry.pitchZ = this.pos.z;
            // For RH batsman, leg side is +X -> outside leg stump is > +0.135
            this.telemetry.pitchedOutsideLeg = this.pos.x > 0.135;

            const isSpin =
              this.bowlingType === 'off_spin' || this.bowlingType === 'leg_spin';
            this.vel.z *= isSpin ? 0.86 : 0.94;
            this.vel.x += this.seamTurnX;
            if (isSpin) {
              this.vel.y *= 1.07;
            }
            onEvent('bounce');
          } else {
            this.vel.x *= onPitch ? 0.94 : 0.92;
            this.vel.z *= onPitch ? 0.94 : 0.92;
          }
        } else {
          if (!this.isThrowMode && !this.hitBat && !this.hitGlove && this.pitchCount === 0) {
            this.pitchCount = 1;
          }
          if (
            !this.isThrowMode &&
            (this.hitBat || this.hitGlove) &&
            this.vel.y <= 0.05 &&
            this.groundBouncesAfterBat === 0
          ) {
            this.groundBouncesAfterBat = 1;
          }
          this.vel.y = 0;
          const rollDecay = Math.exp((onPitch ? -0.68 : -0.28) * subDt);
          this.vel.x *= rollDecay;
          this.vel.z *= rollDecay;
          const hSpd = Math.hypot(this.vel.x, this.vel.z);
          if (hSpd > 0.001) {
            const decel = Math.min(hSpd, (onPitch ? 1.65 : 0.72) * subDt);
            const s = (hSpd - decel) / hSpd;
            this.vel.x *= s;
            this.vel.z *= s;
          }
        }
      }

      // 2. Bat Blade Collision (7-Shot Realistic Exit Physics + Thin Edges)
      // Hard-locked out during throw mode, if bat is disabled, or after first bat/glove contact
      if (
        !this.isThrowMode &&
        !colliders.batDisabled &&
        !this.hitBat &&
        !this.hitGlove &&
        !this.hitPad &&
        !this.hitStump &&
        !this.caughtByKeeper &&
        !this.caughtInField &&
        colliders.batSwinging
      ) {
        const dist = closestPointsBetweenSegments(
          _prevPos,
          this.pos,
          colliders.batStart,
          colliders.batEnd,
          _closestA,
          _closestB,
        );
        const batRadius = 0.086;
        if (dist <= batRadius + this.radius) {
          this.hitBat = true;
          this.telemetry.hitBat = true;
          this.telemetry.shotType = colliders.shotType;
          this.telemetry.batImpactPos = {
            x: _closestA.x,
            y: _closestA.y,
            z: _closestA.z,
          };
          this.groundBouncesAfterBat = 0;

          // Edge detection: measure lateral offset across bat blade width and determine inside vs outside edge
          _segU.subVectors(colliders.batEnd, colliders.batStart).normalize();
          _segV.crossVectors(colliders.batFaceNormal, _segU);
          if (_segV.lengthSq() > 1e-4) _segV.normalize();
          _segW.subVectors(_closestA, _closestB);
          const lateralOffset = Math.abs(_segW.dot(_segV));
          const isEdge =
            colliders.shotType !== 'defensive'
              ? lateralOffset > 0.05
              : lateralOffset > 0.066;

          if (isEdge) {
            // Right-handed batsman at +X: leg-side (inside) is +X, off-side (outside) is -X
            const signedWorldX = _closestA.x - _closestB.x;
            const isInsideEdge =
              colliders.shotType === 'pull' || colliders.shotType === 'sweep'
                ? signedWorldX > -0.008
                : signedWorldX >= 0.01;
            this.telemetry.edgeSide = isInsideEdge ? 'inside' : 'outside';
            this.telemetry.batEdgedBehind = true;

            if (isInsideEdge) {
              // Inside edge: can deflect into pads/stumps ("chopped on") or behind leg-side toward keeper/fine-leg
              const towardStumps = _closestA.x > -0.02 && Math.random() < 0.45;
              this.vel.z = -Math.max(7.2, Math.abs(this.vel.z) * 0.38);
              this.vel.x = towardStumps
                ? -(0.45 + Math.random() * 0.85)
                : 1.45 + Math.random() * 1.65;
              this.vel.y = 0.65 + Math.random() * 0.85;
            } else {
              // Outside edge: flies off-side behind toward keeper / slips
              this.vel.z = -Math.max(10.2, Math.abs(this.vel.z) * 0.48);
              this.vel.x = -(1.25 + Math.random() * 1.65);
              this.vel.y = 1.25 + Math.random() * 0.95;
            }
          } else {
            const pwr = colliders.shotPower;
            const angle = THREE.MathUtils.clamp(colliders.shotOffsetAngle, -2.42, 2.42);
            switch (colliders.shotType) {
              case 'defensive': {
                const spd = 3.2 + pwr * 4.2;
                this.vel.set(Math.sin(angle) * spd, 0.45, Math.cos(angle) * spd);
                break;
              }
              case 'straight_drive': {
                const loft = pwr > 0.85 ? 2.6 : 1.1 + pwr * 1.35;
                const spd = 10.5 + pwr * 24.5;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
              case 'cover_drive': {
                const loft = pwr > 0.85 ? 2.8 : 1.15 + pwr * 1.4;
                const spd = 10.8 + pwr * 24.2;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
              case 'lofted_drive': {
                const loft = 7.8 + pwr * 8.4;
                const spd = 19.5 + pwr * 15.5;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
              case 'pull': {
                const behindSquare = Math.abs(angle) > 1.55;
                const loft = behindSquare
                  ? 1.5 + pwr * 3.8
                  : pwr > 0.8
                    ? 7.2 + pwr * 6.5
                    : 2.0 + pwr * 3.2;
                const spd = 11.2 + pwr * 22.0;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
              case 'cut': {
                const loft = Math.abs(angle) > 1.85 ? 1.4 + pwr * 2.9 : 1.6 + pwr * 3.3;
                const spd = 11.0 + pwr * 21.5;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
              case 'sweep': {
                const loft = 1.6 + pwr * 3.9;
                const spd = 10.8 + pwr * 20.8;
                this.vel.set(Math.sin(angle) * spd, loft, Math.cos(angle) * spd);
                break;
              }
            }
          }

          _normal.copy(this.vel);
          if (_normal.lengthSq() < 1e-4) _normal.set(0, 0, 1);
          _normal.normalize();
          this.pos.copy(_closestA).addScaledVector(_normal, 0.03);
          this.swingAccelX = 0;
          this.magnusDip = 0;
          onEvent('bat');
          continue;
        }
      }

      // 2b. Glove-Ball Collision (caught behind / deflection detection for Snicko & Hot Spot)
      if (
        !this.isThrowMode &&
        !colliders.batDisabled &&
        !this.hitBat &&
        !this.hitGlove &&
        !this.hitPad &&
        !this.hitStump &&
        !this.caughtByKeeper
      ) {
        const gloveRadius = 0.068 + this.radius;
        const gloveDistSqL = pointToSegmentDistSq(
          colliders.leftGlovePos,
          _prevPos,
          this.pos,
          _closestA,
        );
        const gloveDistSqR = pointToSegmentDistSq(
          colliders.rightGlovePos,
          _prevPos,
          this.pos,
          _closestB,
        );
        const hitLeft = gloveDistSqL <= gloveRadius * gloveRadius;
        const hitRight = gloveDistSqR <= gloveRadius * gloveRadius;
        if (hitLeft || hitRight) {
          const hitPt = hitLeft ? _closestA : _closestB;
          this.hitGlove = true;
          this.telemetry.hitGlove = true;
          this.telemetry.batEdgedBehind = true;
          this.telemetry.gloveImpactPos = { x: hitPt.x, y: hitPt.y, z: hitPt.z };
          this.groundBouncesAfterBat = 0;
          this.vel.z = -Math.max(8.5, Math.abs(this.vel.z) * 0.42);
          this.vel.x = (this.pos.x < 0 ? -1 : 1) * (0.9 + Math.random() * 0.8);
          this.vel.y = 1.35;
          this.swingAccelX = 0;
          this.magnusDip = 0;
          onEvent('glove');
          continue;
        }
      }

      // 3. Batsman Pads Collision (with real LBW trajectory projection; also detects inside-edge onto pad)
      if (
        !this.isThrowMode &&
        (!this.hitBat || this.telemetry.edgeSide === 'inside') &&
        !this.hitGlove &&
        !this.hitPad &&
        !this.hitStump &&
        !this.caughtByKeeper
      ) {
        const padRadius = 0.095;
        const dLeft = closestPointsBetweenSegments(
          _prevPos,
          this.pos,
          colliders.leftPadStart,
          colliders.leftPadEnd,
          _closestA,
          _closestB,
        );
        let padHit = dLeft <= padRadius + this.radius;
        if (!padHit) {
          const dRight = closestPointsBetweenSegments(
            _prevPos,
            this.pos,
            colliders.rightPadStart,
            colliders.rightPadEnd,
            _closestA,
            _closestB,
          );
          padHit = dRight <= padRadius + this.radius;
        }
        if (padHit) {
          this.hitPad = true;
          this.telemetry.hitPad = true;
          if (this.hitBat) {
            this.telemetry.batBeforePad = true;
          }
          this.telemetry.padImpactX = _closestA.x;
          this.telemetry.padImpactPos = {
            x: _closestA.x,
            y: _closestA.y,
            z: _closestA.z,
          };
          this.telemetry.padInLine = Math.abs(_closestA.x) <= 0.145;
          this.telemetry.wouldHitStumps = this.computeProjectedPath(_closestA, this.vel);

          _normal.subVectors(_closestA, _closestB);
          if (_normal.lengthSq() < 1e-5) _normal.set(0.2, 0.1, 1);
          _normal.normalize();
          const vn = this.vel.dot(_normal);
          if (vn < 0) {
            this.vel.addScaledVector(_normal, -(1 + 0.34) * vn);
          }
          this.vel.multiplyScalar(0.55);
          this.swingAccelX = 0;
          this.magnusDip = 0;
          onEvent('pad');
          continue;
        }
      }

      // Track natural stump-plane crossing if ball missed bat/glove/pad/stumps
      if (
        !this.isThrowMode &&
        !this.recordedStumpPlane &&
        !this.hitPad &&
        !this.hitBat &&
        !this.hitGlove &&
        this.pos.z <= -10.06 &&
        _prevPos.z > -10.06
      ) {
        this.recordedStumpPlane = true;
        const alpha = (-10.06 - _prevPos.z) / (this.pos.z - _prevPos.z);
        this.telemetry.projectedStumpX = _prevPos.x + (this.pos.x - _prevPos.x) * alpha;
        this.telemetry.projectedStumpY = _prevPos.y + (this.pos.y - _prevPos.y) * alpha;
        const absX = Math.abs(this.telemetry.projectedStumpX);
        this.telemetry.wouldHitStumps =
          absX <= 0.142 &&
          this.telemetry.projectedStumpY >= 0.015 &&
          this.telemetry.projectedStumpY <= 0.745;
        this.telemetry.umpiresCallStumps =
          this.telemetry.wouldHitStumps &&
          (absX >= 0.108 || this.telemetry.projectedStumpY >= 0.695);
      }

      // 4. Stumps & Bails Collision (North at z = -10.06, or South at z = +10.06 on throw)
      // Allows chopped-on inside-edge bowled, while blocking phantom bowled after clean front-face drives
      if (
        !this.hitStump &&
        !this.caughtByKeeper &&
        !this.caughtInField &&
        (this.isThrowMode || (!this.hitBat && !this.hitGlove) || this.telemetry.edgeSide === 'inside')
      ) {
        const targetIsSouth = this.isThrowMode && this.telemetry.throwTargetEnd === 'south';
        const stumpZ = targetIsSouth ? 10.06 : -10.06;
        const w = targetIsSouth ? this.southWickets : this.wickets;
        const stumpXs = [-0.114, 0, 0.114];
        const stumpRadius = 0.026;

        for (let i = 0; i < 3; i++) {
          const sx = stumpXs[i];
          _stumpBot.set(sx, 0.015, stumpZ);
          _stumpTop.set(sx, 0.735, stumpZ);
          const d = closestPointsBetweenSegments(
            _prevPos,
            this.pos,
            _stumpBot,
            _stumpTop,
            _closestA,
            _closestB,
          );
          if (d <= stumpRadius + this.radius) {
            this.hitStump = true;
            if (this.isThrowMode) {
              const inCrease = targetIsSouth
                ? colliders.batsmanInSouthCrease
                : colliders.batsmanInNorthCrease;
              this.telemetry.batsmanOutOfCreaseAtWicket = !inCrease;
              this.telemetry.creaseMarginAtWicket = targetIsSouth
                ? colliders.batsmanCreaseMarginSouth
                : colliders.batsmanCreaseMarginNorth;
            } else {
              this.telemetry.hitStump = true;
              this.telemetry.wouldHitStumps = true;
              this.telemetry.projectedStumpX = _closestA.x;
              this.telemetry.projectedStumpY = _closestA.y;
            }

            const impactSpeed = Math.max(this.vel.length(), 10);
            _normal.subVectors(_closestA, _closestB);
            if (_normal.lengthSq() < 1e-5) _normal.set(0, 0.1, targetIsSouth ? -1 : 1);
            _normal.normalize();

            this.vel.multiplyScalar(0.45);
            this.vel.addScaledVector(_normal, impactSpeed * 0.22);
            this.vel.y = Math.max(this.vel.y, 1.8);

            const dirSign = targetIsSouth ? 1 : -1;
            w.stumpVelX[i] = dirSign * Math.min(14, impactSpeed * 0.35);
            w.stumpVelZ[i] = (this.pos.x - sx) * 45;

            w.bailsAirborne = true;
            w.bailVel[0].set(
              -1.6 - Math.random() * 1.1,
              3.4 + Math.random() * 1.4,
              dirSign * (2.2 + Math.random() * 1.4),
            );
            w.bailVel[1].set(
              1.6 + Math.random() * 1.1,
              3.7 + Math.random() * 1.5,
              dirSign * (2.5 + Math.random() * 1.5),
            );
            w.bailAngVel[0].set(14, 18, 22);
            w.bailAngVel[1].set(-16, -15, 24);

            onEvent('stump');
            break;
          }
        }
      }

      // 4b. Prevent struck ball from passing invisibly through Non-Striker or Bowler bodies
      if (!this.isThrowMode && (this.hitBat || this.hitGlove) && this.pos.y < 1.68) {
        if (!this.nonStrikerDeflected) {
          const dx = this.pos.x - colliders.nonStrikerPos.x;
          const dz = this.pos.z - colliders.nonStrikerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.28 && d > 0.001) {
            this.nonStrikerDeflected = true;
            const nx = dx / d;
            const nz = dz / d;
            this.pos.x = colliders.nonStrikerPos.x + nx * 0.29;
            this.pos.z = colliders.nonStrikerPos.z + nz * 0.29;
            const vn = this.vel.x * nx + this.vel.z * nz;
            if (vn < 0) {
              this.vel.x -= 1.45 * vn * nx;
              this.vel.z -= 1.45 * vn * nz;
            }
            this.vel.multiplyScalar(0.62);
          }
        }
        if (!this.bowlerDeflected && this.vel.z > 2.0) {
          const dx = this.pos.x - colliders.bowlerPos.x;
          const dz = this.pos.z - colliders.bowlerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.28 && d > 0.001) {
            this.bowlerDeflected = true;
            const nx = dx / d;
            const nz = dz / d;
            this.pos.x = colliders.bowlerPos.x + nx * 0.29;
            this.pos.z = colliders.bowlerPos.z + nz * 0.29;
            const vn = this.vel.x * nx + this.vel.z * nz;
            if (vn < 0) {
              this.vel.x -= 1.45 * vn * nx;
              this.vel.z -= 1.45 * vn * nz;
            }
            this.vel.multiplyScalar(0.55);
          }
        }
      }

      // 5. Realistic Wicketkeeper Glove Collision, Clean Catch, Dropped Catch & Miss
      if (
        !this.isThrowMode &&
        (!this.hitBat || this.telemetry.batEdgedBehind) &&
        !this.hitStump &&
        !this.caughtByKeeper &&
        !this.caughtInField &&
        !this.telemetry.keeperDroppedCatch &&
        !this.telemetry.keeperMissedCatch &&
        this.vel.z < -0.2 &&
        this.pos.z <= colliders.keeperPos.z + 0.55 &&
        this.pos.z >= colliders.keeperPos.z - 0.65
      ) {
        const dSqL = pointToSegmentDistSq(
          colliders.keeperLeftHandPos,
          _prevPos,
          this.pos,
          _closestA,
        );
        const dSqR = pointToSegmentDistSq(
          colliders.keeperRightHandPos,
          _prevPos,
          this.pos,
          _closestB,
        );
        const minDistSq = Math.min(dSqL, dSqR);
        const dHand = Math.sqrt(minDistSq);
        const isEdge = this.hitBat || this.hitGlove;
        const gloveReach = isEdge ? 0.29 : 0.35;

        if (dHand <= gloveReach) {
          const bouncedSinceEdge = isEdge && this.groundBouncesAfterBat > 0;
          const ballSpeed = this.vel.length();
          const latStretch = Math.abs(this.pos.x - colliders.keeperPos.x);
          const awkwardHeight = this.pos.y > 1.66 || this.pos.y < 0.34;
          const isEasyCatch =
            dHand <= 0.155 && latStretch <= 0.42 && !awkwardHeight && ballSpeed <= 24.5;
          const difficultFactors =
            (dHand > 0.165 ? 1 : 0) +
            (latStretch > 0.45 ? 1 : 0) +
            (awkwardHeight ? 1 : 0) +
            (ballSpeed > 23.0 ? 1 : 0);
          const dropChance = isEasyCatch
            ? 0.02
            : difficultFactors >= 2
              ? 0.42
              : difficultFactors === 1
                ? 0.22
                : 0.05;
          const droppedDifficult =
            isEdge && !bouncedSinceEdge && Math.random() < dropChance;

          if (droppedDifficult) {
            // Tipped off keeper's fingertips / glove heel -> physical dropped catch onto turf
            this.telemetry.keeperDroppedCatch = true;
            this.telemetry.keeperCleanCatch = false;
            this.telemetry.bouncedBeforeCatch = false;
            this.telemetry.catchPos = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
            this.telemetry.catchHeightMeters = this.pos.y;
            this.vel.x = this.vel.x * 0.22 + (this.pos.x - colliders.keeperPos.x) * 1.45;
            this.vel.y = Math.max(-1.4, Math.min(1.5, this.vel.y * 0.22 + 0.55));
            this.vel.z = -Math.max(1.3, Math.abs(this.vel.z) * 0.2);
            this.pos.y = Math.max(0.18, this.pos.y - 0.03);
            this.pos.z -= 0.16;
            onEvent('keeper_drop');
          } else {
            // Cleanly gathered in keeper gloves (if bouncedSinceEdge, treated strictly as bounce-gather -> NOT OUT)
            this.caughtByKeeper = true;
            this.telemetry.caughtByKeeper = true;
            this.telemetry.keeperCleanCatch = isEdge && !bouncedSinceEdge;
            this.telemetry.bouncedBeforeCatch = bouncedSinceEdge;
            this.telemetry.catchPos = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
            this.telemetry.catchHeightMeters = this.pos.y;
            this.vel.set(0, 0, 0);
            this.pos.copy(dSqL <= dSqR ? colliders.keeperLeftHandPos : colliders.keeperRightHandPos);
            onEvent('keeper');
          }
        } else if (this.pos.z < colliders.keeperPos.z - 0.34) {
          // Check body/pad deflection or genuine keeper miss
          const bodyDist = Math.hypot(
            this.pos.x - colliders.keeperPos.x,
            this.pos.y - colliders.keeperPos.y,
          );
          if (bodyDist < 0.26) {
            if (isEdge) {
              this.telemetry.keeperDroppedCatch = true;
            } else {
              this.telemetry.keeperMissedCatch = true;
            }
            this.vel.x = (this.pos.x - colliders.keeperPos.x) * 3.2;
            this.vel.y = Math.max(0.3, Math.abs(this.vel.y) * 0.3);
            this.vel.z = Math.abs(this.vel.z) * 0.18;
            this.pos.z += 0.22;
            onEvent(isEdge ? 'keeper_drop' : 'keeper_miss');
          } else {
            this.telemetry.keeperMissedCatch = true;
            onEvent('keeper_miss');
          }
        }
      }

      // 5b. Missed Run-Out Throw Backup / Collection behind targeted stumps
      if (this.isThrowMode && !this.hitStump) {
        const targetIsSouth = this.telemetry.throwTargetEnd === 'south';
        const pastNorth = !targetIsSouth && this.pos.z <= -11.6 && this.vel.z < 0;
        const pastSouth = targetIsSouth && this.pos.z >= 11.6 && this.vel.z > 0;
        if (pastNorth || pastSouth) {
          this.active = false;
          this.vel.set(0, 0, 0);
          onEvent('throw_missed');
          break;
        }
      }

      // 6. Boundary Rope Crossing Check (dynamic stadium ellipse rx * rz + segment interpolation)
      if (!this.isThrowMode && !this.caughtInField) {
        const rx = this.boundaryRx;
        const rz = this.boundaryRz;
        const bNorm = (this.pos.x * this.pos.x) / (rx * rx) + (this.pos.z * this.pos.z) / (rz * rz);
        if (!this.telemetry.crossedBoundary && bNorm >= 1.0) {
          const prevNorm =
            (_prevPos.x * _prevPos.x) / (rx * rx) + (_prevPos.z * _prevPos.z) / (rz * rz);
          const denom = Math.max(1e-5, bNorm - prevNorm);
          const alpha =
            prevNorm < 1.0 ? THREE.MathUtils.clamp((1.0 - prevNorm) / denom, 0, 1) : 1;
          const crossX = _prevPos.x + (this.pos.x - _prevPos.x) * alpha;
          const crossY = _prevPos.y + (this.pos.y - _prevPos.y) * alpha;
          const crossZ = _prevPos.z + (this.pos.z - _prevPos.z) * alpha;

          this.telemetry.crossedBoundary = true;
          this.telemetry.bouncedBeforeBoundary =
            this.hitBat || this.hitGlove ? this.groundBouncesAfterBat > 0 : this.pitchCount > 0;
          this.telemetry.boundaryCrossPos = {
            x: crossX,
            y: crossY,
            z: crossZ,
          };
          this.vel.x *= 0.2;
          this.vel.z *= 0.2;
          this.vel.y = Math.min(this.vel.y * 0.25, 0);
          onEvent('boundary');
        } else if (this.telemetry.crossedBoundary && bNorm > 1.055) {
          const inv = 1.055 / Math.sqrt(bNorm);
          this.pos.x *= inv;
          this.pos.z *= inv;
          this.vel.multiplyScalar(0.3);
          if (this.vel.lengthSq() < 0.25) {
            this.vel.set(0, 0, 0);
            this.active = false;
            break;
          }
        }
      }
    }
  }

  private stepWickets(dt: number, w: StumpAndBailState): void {
    for (let i = 0; i < 3; i++) {
      if (Math.abs(w.stumpVelX[i]) > 0.01 || Math.abs(w.stumpVelZ[i]) > 0.01) {
        w.stumpTiltX[i] += w.stumpVelX[i] * dt;
        w.stumpTiltZ[i] += w.stumpVelZ[i] * dt;
        const totalTilt = Math.hypot(w.stumpTiltX[i], w.stumpTiltZ[i]);
        if (totalTilt > 1.42) {
          const s = 1.42 / totalTilt;
          w.stumpTiltX[i] *= s;
          w.stumpTiltZ[i] *= s;
          w.stumpVelX[i] = 0;
          w.stumpVelZ[i] = 0;
        } else {
          w.stumpVelX[i] *= Math.exp(-1.5 * dt);
          w.stumpVelZ[i] *= Math.exp(-1.5 * dt);
        }
      }
    }

    if (w.bailsAirborne) {
      for (let b = 0; b < 2; b++) {
        const pos = w.bailPos[b];
        const vel = w.bailVel[b];
        const rot = w.bailRot[b];
        const ang = w.bailAngVel[b];

        vel.y -= 9.81 * dt;
        pos.addScaledVector(vel, dt);
        rot.x += ang.x * dt;
        rot.y += ang.y * dt;
        rot.z += ang.z * dt;

        if (pos.y <= 0.018) {
          pos.y = 0.018;
          if (vel.y < -0.3) {
            vel.y = -vel.y * 0.42;
            vel.x *= 0.68;
            vel.z *= 0.68;
            ang.multiplyScalar(0.65);
          } else {
            vel.set(0, 0, 0);
            ang.set(0, 0, 0);
          }
        }
      }
    }
  }
}
