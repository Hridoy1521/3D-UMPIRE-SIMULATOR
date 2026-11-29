import * as THREE from 'three';
import {
  BowlingType,
  DeliveryVariation,
  PitchCondition,
  PowerplayPhaseInfo,
  ShotType,
  WeatherCondition,
} from '../types';

export interface BallArrivalPrediction {
  tta: number;
  predX: number;
  predY: number;
}

export interface BattingMatchContext {
  innings: 1 | 2;
  runs: number;
  wickets: number;
  balls: number;
  totalOvers: number;
  targetRuns: number | null;
  pitchCondition: PitchCondition;
  weatherCondition: WeatherCondition;
  strikerRole?: string;
  powerplay?: PowerplayPhaseInfo;
}

export interface BatsmanShotPlan {
  shouldLeave: boolean;
  shotType: ShotType;
  shotPower: number;
  shotOffsetAngle: number;
  swingRate: number;
  targetFootX: number;
  targetArmX: number;
  targetForeX: number;
  targetBodyY: number;
  advanceZ: number;
  timingOffset: number;
  aimOffsetX: number;
}

export interface BatsmanRigRefs {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  batGroup?: THREE.Group;
}

export interface BatsmanPoseState {
  footX: number;
  footZ: number;
  rootRotY: number;
  bodyY: number;
  torsoX: number;
  torsoY: number;
  headY: number;
  lArmX: number;
  lArmZ: number;
  lForeX: number;
  rArmX: number;
  rArmZ: number;
  rForeX: number;
  lLegX: number;
  lLegZ: number;
  lShinX: number;
  rLegX: number;
  rLegZ: number;
  rShinX: number;
  batRotX: number;
  batRotY: number;
  batRotZ: number;
}

// Pre-allocated scratch helpers for zero-GC solver
const _batMidLocal = new THREE.Vector3(0, -0.53, 0.01);
const _batWorld = new THREE.Vector3();

/**
 * Predicts where the approaching ball will cross the batsman's hitting plane (z = hitPlaneZ).
 * Uses the actual current position/velocity and a realistic partial read of swing/spin/bounce
 * so standard deliveries are met cleanly while sharp turn/seam can naturally beat the bat.
 */
export function predictBallAtBatter(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  hitPlaneZ: number,
  bowlingType: BowlingType,
  ballRadius: number,
  alreadyBounced: boolean,
  swingAccelX = 0,
  magnusDip = 0,
  seamTurnX = 0,
  deliveryVariation?: DeliveryVariation,
): BallArrivalPrediction | null {
  if (vel.z >= -1.0 || pos.z < hitPlaneZ - 0.15) return null;

  const linearTta = (hitPlaneZ - pos.z) / vel.z;
  if (linearTta > 0.65) return null;

  let px = pos.x;
  let py = pos.y;
  let pz = pos.z;
  let vx = vel.x;
  let vy = vel.y;
  let vz = vel.z;

  const isSpin =
    deliveryVariation === 'spin' ||
    bowlingType === 'off_spin' ||
    bowlingType === 'leg_spin';
  const restitution =
    deliveryVariation === 'bouncer'
      ? 0.72
      : bowlingType === 'fast'
        ? 0.63
        : bowlingType === 'medium'
          ? 0.6
          : 0.55;
  const stepDt = 0.008;
  let tAccum = 0;
  let simBounced = alreadyBounced;

  // Batter reads ~88% of late swing/seam/spin before bounce, 100% of current path after bounce
  const readScale = alreadyBounced ? 1.0 : 0.88;

  for (let i = 0; i < 65; i++) {
    const prevPx = px;
    const prevPy = py;
    const prevPz = pz;

    const spd = Math.hypot(vx, vy, vz);
    if (spd > 0.01) {
      const drag = Math.max(0.92, 1 - 0.0038 * spd * stepDt);
      vx *= drag;
      vy *= drag;
      vz *= drag;
    }

    vy += (-9.81 + magnusDip) * stepDt;
    vx += swingAccelX * readScale * stepDt;

    px += vx * stepDt;
    py += vy * stepDt;
    pz += vz * stepDt;
    tAccum += stepDt;

    const groundY = 0.015 + ballRadius;
    if (py <= groundY && vy < 0) {
      py = groundY;
      vy = -vy * restitution;
      if (!simBounced) {
        simBounced = true;
        vz *= isSpin ? 0.86 : 0.94;
        vx += seamTurnX * readScale;
        if (isSpin) vy *= 1.07;
      }
    }

    if (pz <= hitPlaneZ && prevPz > hitPlaneZ) {
      const denom = pz - prevPz;
      const alpha = Math.abs(denom) > 1e-5 ? (hitPlaneZ - prevPz) / denom : 1;
      const crossT = tAccum - stepDt + stepDt * alpha;
      return {
        tta: crossT,
        predX: prevPx + (px - prevPx) * alpha,
        predY: THREE.MathUtils.clamp(prevPy + (py - prevPy) * alpha, 0.14, 1.35),
      };
    }
  }

  return {
    tta: Math.max(0, linearTta),
    predX: px,
    predY: THREE.MathUtils.clamp(py, 0.14, 1.35),
  };
}

/**
 * Chooses a realistic cricket shot + timing/footwork plan from ball arrival telemetry.
 * Includes occasional genuine mistimings/charges/leaves so edges, beats, LBW, and stumpings
 * occur authentically alongside crisp 1/2/3/4/6 hits.
 */
export function planBatsmanShot(
  prediction: BallArrivalPrediction,
  bowlingType: BowlingType,
  deliveryIndex: number,
  ctx?: BattingMatchContext,
  deliveryVariation?: DeliveryVariation,
): BatsmanShotPlan {
  const { predX, predY, tta } = prediction;
  const isSpin =
    deliveryVariation === 'spin' ||
    bowlingType === 'off_spin' ||
    bowlingType === 'leg_spin';

  // Situational match awareness (1st innings pacing vs 2nd innings chase pressure)
  const ballsTotal = Math.max(6, (ctx?.totalOvers ?? 5) * 6);
  const ballsPlayed = ctx?.balls ?? 0;
  const ballsLeft = Math.max(1, ballsTotal - ballsPlayed);
  const oversProgress = ballsPlayed / ballsTotal;
  const wicketsLost = ctx?.wickets ?? 0;

  let aggression = 0.54; // 0 = ultra-defensive, 1 = full attack
  if (ctx) {
    if (ctx.innings === 2 && ctx.targetRuns !== null) {
      const needed = Math.max(0, ctx.targetRuns - ctx.runs);
      const rrr = (needed / ballsLeft) * 6;
      if (needed <= 4 && ballsLeft >= 4) {
        aggression = 0.42; // Smart low-risk finish when chase is almost won
      } else if (rrr >= 11) {
        aggression = 0.88;
      } else if (rrr >= 8.5) {
        aggression = 0.74;
      } else if (rrr <= 5.5) {
        aggression = 0.45;
      } else {
        aggression = 0.6;
      }
    } else {
      // 1st innings: attack 2-fielder Powerplay gaps, build in middle overs, surge in death/P3
      const stageId = ctx.powerplay?.stageId;
      if (stageId === 'DEATH' || stageId === 'P3') {
        aggression = 0.80;
      } else if (stageId === 'P1') {
        aggression = 0.66;
      } else if (stageId === 'MIDDLE' || stageId === 'P2') {
        aggression = 0.56;
      } else {
        aggression = oversProgress > 0.72 ? 0.78 : oversProgress > 0.35 ? 0.62 : 0.48;
      }
    }

    // Pull back aggression after losing early/multiple wickets unless death chase demands it
    const isDeathPhase = ctx.powerplay?.stageId === 'DEATH' || ctx.powerplay?.stageId === 'P3';
    if (wicketsLost >= 7) {
      aggression -= 0.18;
    } else if (wicketsLost >= 4 && !isDeathPhase && oversProgress < 0.75) {
      aggression -= 0.14;
    }

    // Respect tricky seam/swing or dusty spin conditions
    if (ctx.pitchCondition === 'green' || ctx.weatherCondition === 'overcast') {
      aggression -= 0.08;
    } else if (ctx.pitchCondition === 'flat') {
      aggression += 0.08;
    }
    if (ctx.strikerRole && /bowler|tail/i.test(ctx.strikerRole)) {
      aggression -= 0.16;
    } else if (ctx.strikerRole && /finisher|all-rounder/i.test(ctx.strikerRole)) {
      aggression += 0.06;
    }
  }
  aggression = THREE.MathUtils.clamp(aggression, 0.22, 0.94);

  // Leave deliveries well outside off/leg or sharp bouncer over head (unless desperate last-over chase)
  const leaveThresholdX = aggression > 0.82 ? 0.86 : 0.75;
  if (
    (Math.abs(predX) > leaveThresholdX && predY > 0.28) ||
    (deliveryVariation === 'bouncer' && predY > 1.25 && aggression < 0.72)
  ) {
    return {
      shouldLeave: true,
      shotType: 'defensive',
      shotPower: 0.2,
      shotOffsetAngle: 0,
      swingRate: 2.0,
      targetFootX: 0.24,
      targetArmX: -0.25,
      targetForeX: -0.5,
      targetBodyY: -0.06,
      advanceZ: 0,
      timingOffset: 0,
      aimOffsetX: 0,
    };
  }

  const rShot = Math.random();
  let shotType: ShotType = 'straight_drive';
  if (deliveryVariation === 'bouncer' || predY > 0.82) {
    // Short/bouncer: cut on off-side (-X), pull/hook on middle & leg (+X)
    shotType = predX < -0.14 ? 'cut' : 'pull';
  } else if (deliveryVariation === 'yorker' || predY < 0.28) {
    // Yorker/low full toss: jam defensively, drive straight/cover, or flick/glance on leg pads
    if (predX > 0.14 && rShot < aggression + 0.15) {
      shotType = 'pull';
    } else if (predX < -0.22 && rShot < aggression + 0.1) {
      shotType = 'cover_drive';
    } else {
      shotType = rShot < aggression * 0.55 ? 'straight_drive' : 'defensive';
    }
  } else if (rShot > aggression + 0.14 && Math.abs(predX) < 0.28) {
    shotType = 'defensive';
  } else if (predX < -0.26) {
    // Wide off-stump channel: slash cuts to point/third man or crisp cover drives
    shotType = predY > 0.54 || (rShot < 0.42 && predY > 0.36) ? 'cut' : 'cover_drive';
  } else if (predX > 0.14) {
    // Leg-stump / pad line: flick/whip/glance behind square or sweep against spin
    if (isSpin && predY < 0.72 && rShot < 0.52) {
      shotType = 'sweep';
    } else if (rShot < aggression * 0.42 && predY > 0.36) {
      shotType = 'lofted_drive';
    } else {
      shotType = 'pull';
    }
  } else if (isSpin && predX > -0.1 && predY < 0.74 && Math.random() < 0.42) {
    shotType = 'sweep';
  } else if (rShot < aggression * 0.46) {
    shotType = 'lofted_drive';
  } else if (predX < -0.06) {
    shotType = Math.random() < 0.58 ? 'cover_drive' : 'cut';
  } else {
    const balancedChoices: ShotType[] = [
      'straight_drive',
      'cover_drive',
      'pull',
      'lofted_drive',
      'sweep',
    ];
    shotType = balancedChoices[Math.floor(Math.random() * balancedChoices.length)];
  }

  // Genuine stochastic timing & mistake probability scaled by shot risk + variation + conditions
  const riskFactor =
    shotType === 'lofted_drive' || shotType === 'sweep'
      ? 0.08
      : shotType === 'defensive'
        ? -0.06
        : 0.02;
  const varHazard =
    deliveryVariation === 'yorker' || deliveryVariation === 'slower'
      ? 0.04
      : deliveryVariation === 'swing'
        ? 0.03
        : 0;
  const mistakeRoll = Math.random();
  const beatProb = THREE.MathUtils.clamp(
    0.1 + riskFactor + varHazard + (aggression > 0.8 ? 0.03 : 0),
    0.04,
    0.22,
  );
  const edgeProb = THREE.MathUtils.clamp(0.11 + riskFactor * 0.6 + varHazard * 0.5, 0.04, 0.2);

  let timingOffset = 0;
  let aimJitterX = 0;
  let isBeaten = false;

  if (mistakeRoll < beatProb) {
    // Beaten by pace/seam/spin/yorker -> realistic Bowled / LBW / Stumping chance
    isBeaten = true;
    const earlyOnSlower = deliveryVariation === 'slower' && Math.random() < 0.75;
    const late = !earlyOnSlower && Math.random() < 0.58;
    timingOffset = late ? 0.12 + Math.random() * 0.03 : -(0.1 + Math.random() * 0.03);
    aimJitterX = (Math.random() < 0.5 ? -1 : 1) * (0.19 + Math.random() * 0.06);
  } else if (mistakeRoll < beatProb + edgeProb) {
    // Thin outside/inside edge onto keeper, slips or pad
    const sign = predX < 0 ? -1 : 1;
    timingOffset =
      deliveryVariation === 'slower'
        ? -(0.028 + Math.random() * 0.015)
        : (Math.random() < 0.5 ? -1 : 1) * (0.024 + Math.random() * 0.015);
    aimJitterX = sign * (0.056 + Math.random() * 0.022);
  } else {
    timingOffset = (Math.random() - 0.5) * 0.01;
    aimJitterX = (Math.random() - 0.5) * 0.018;
  }

  // Footwork aligns body ~0.34m to leg-side (+X) of ball's line, within crease reach
  const desiredBallX = predX + aimJitterX;
  const footBias =
    shotType === 'cut'
      ? 0.46
      : shotType === 'cover_drive'
        ? 0.40
        : shotType === 'pull' || shotType === 'sweep'
          ? 0.30
          : 0.34;
  const targetFootX = THREE.MathUtils.clamp(desiredBallX + footBias, -0.05, 0.70);

  // Compute natural arm pitch (rArmX) and elbow bend (rForeX) to match ball height predY
  const heightNorm = THREE.MathUtils.clamp((predY - 0.22) / 0.72, 0, 1);
  const targetBodyY =
    shotType === 'sweep'
      ? -0.22
      : shotType === 'defensive'
        ? -0.08
        : shotType === 'pull' || shotType === 'cut'
          ? -0.04
          : -0.09 + heightNorm * 0.04;

  const targetForeX =
    shotType === 'pull' || shotType === 'cut'
      ? -0.52 - heightNorm * 0.35
      : shotType === 'sweep'
        ? -0.45
        : -0.18 - heightNorm * 0.34;

  // Approximate reach across off-side: armX = -0.15..-0.65 moves bat toward world -X
  const lateralDelta = THREE.MathUtils.clamp(targetFootX - desiredBallX, -0.05, 0.72);
  const targetArmX = THREE.MathUtils.clamp(
    -0.12 - lateralDelta * 0.62 - heightNorm * 0.28,
    -0.88,
    0.16,
  );

  // Back foot stays safely behind popping crease (-8.84) on normal shots.
  // Explicit step-out charge leaves crease for stumping risk if beaten against spin.
  const stepBack =
    (shotType === 'pull' || shotType === 'cut') && Math.random() < 0.16;
  const stepOutCharge =
    !stepBack &&
    (shotType === 'lofted_drive' || shotType === 'straight_drive' || shotType === 'sweep') &&
    ((isSpin && aggression > 0.6 && Math.random() < 0.2) ||
      (isBeaten && isSpin && Math.random() < 0.34));

  const advanceZ = stepBack ? -0.95 : stepOutCharge ? 0.72 : 0.08;

  // Realistic power spread scaled by match aggression
  let shotPower = 0.58;
  if (shotType === 'defensive') {
    shotPower = 0.26 + Math.random() * 0.24;
  } else if (shotType === 'lofted_drive') {
    shotPower = THREE.MathUtils.clamp(
      0.66 + aggression * 0.24 + Math.random() * 0.14,
      0.62,
      0.99,
    );
  } else {
    const roll = Math.random();
    if (roll < 0.28) {
      shotPower = 0.22 + Math.random() * 0.24;
    } else if (roll < 0.68) {
      shotPower = 0.44 + Math.random() * 0.26;
    } else {
      shotPower = 0.66 + aggression * 0.24 + Math.random() * 0.12;
    }
  }
  shotPower = THREE.MathUtils.clamp(shotPower, 0.2, 0.99);

  // On beaten deliveries, keep front pad closer to line if ball is on stumps (authentic LBW/Bowled)
  const adjustedFootX = isBeaten
    ? THREE.MathUtils.clamp(predX + 0.18, -0.04, 0.55)
    : targetFootX;

  // True 360° shot azimuth (radians around wicket: 0 = straight down ground +Z, - = Off-side -X, + = Leg-side +X)
  const dirRand = Math.random();
  const jitter = (Math.random() - 0.5) * 0.24;
  let shotOffsetAngle = 0;
  switch (shotType) {
    case 'defensive':
      // Softly steer into gaps either side of wicket
      shotOffsetAngle = THREE.MathUtils.clamp(predX * 1.45 + (Math.random() - 0.5) * 0.9, -1.05, 1.05);
      break;
    case 'straight_drive':
      // Straight V: long-off (-0.42), straight past bowler (0), or on-drive (+0.45) as per ball line
      shotOffsetAngle = THREE.MathUtils.clamp(predX * 1.15 + jitter * 1.25, -0.52, 0.52);
      break;
    case 'cover_drive': {
      // Off-drive (-0.42) -> Extra Cover (-0.75) -> Deep Cover/Point (-1.18) as ball gets wider outside off
      const lineBias = predX < -0.32 ? -0.98 : predX < -0.18 ? -0.74 : -0.52;
      shotOffsetAngle = THREE.MathUtils.clamp(lineBias + jitter * 1.35, -1.28, -0.36);
      break;
    }
    case 'cut': {
      // Point (-1.35) -> Backward Point (-1.75) -> Deep Third Man / Late Cut (-2.28)
      const upperOrLateCut = predX < -0.34 ? dirRand < 0.62 : dirRand < 0.45;
      const baseCut = upperOrLateCut
        ? -1.86 - Math.random() * 0.46 // Behind square toward backward point & third man
        : -1.16 - Math.random() * 0.48; // Square through cover-point & point
      shotOffsetAngle = THREE.MathUtils.clamp(baseCut + jitter * 0.6, -2.38, -1.02);
      break;
    }
    case 'lofted_drive': {
      // Full 360° attacking arc matching ball line: inside-out extra cover (-0.85), straight (0), cow corner (+0.95)
      if (predX < -0.14) {
        shotOffsetAngle = THREE.MathUtils.clamp(-0.55 - Math.random() * 0.42 + jitter, -1.08, -0.12);
      } else if (predX > 0.1) {
        shotOffsetAngle = THREE.MathUtils.clamp(0.55 + Math.random() * 0.52 + jitter, 0.14, 1.18);
      } else {
        shotOffsetAngle = THREE.MathUtils.clamp((Math.random() - 0.5) * 1.15, -0.78, 0.85);
      }
      break;
    }
    case 'pull': {
      // Short/middle-leg balls: Mid-Wicket (+0.78) -> Square Leg (+1.48) -> Hook/Fine Leg Glance (+2.24)
      const isLegGlanceOrHook =
        (predX > 0.12 && predY < 0.62) || (deliveryVariation === 'bouncer' && dirRand < 0.48);
      if (isLegGlanceOrHook) {
        shotOffsetAngle = THREE.MathUtils.clamp(1.68 + Math.random() * 0.62, 1.48, 2.34);
      } else {
        shotOffsetAngle = THREE.MathUtils.clamp(0.68 + Math.random() * 0.92, 0.62, 1.65);
      }
      break;
    }
    case 'sweep': {
      // Spin / slower sweep: Mid-Wicket (+1.05), Square Leg (+1.55), Paddle Fine Leg (+2.18), occasional Reverse Sweep (-1.75)
      if (dirRand < 0.18 && predX <= 0.05) {
        shotOffsetAngle = THREE.MathUtils.clamp(-1.42 - Math.random() * 0.72, -2.22, -1.28);
      } else if (dirRand < 0.58) {
        shotOffsetAngle = THREE.MathUtils.clamp(1.52 + Math.random() * 0.68, 1.38, 2.28);
      } else {
        shotOffsetAngle = THREE.MathUtils.clamp(0.88 + Math.random() * 0.58, 0.82, 1.48);
      }
      break;
    }
  }

  // Impact occurs around p = 0.46 of the swing; synchronize swingRate with ball's tta
  const targetImpactTime = Math.max(0.14, tta + timingOffset);
  const swingRate = THREE.MathUtils.clamp(0.46 / targetImpactTime, 1.25, 2.75);

  return {
    shouldLeave: false,
    shotType,
    shotPower,
    shotOffsetAngle,
    swingRate,
    targetFootX: adjustedFootX,
    targetArmX,
    targetForeX,
    targetBodyY,
    advanceZ,
    timingOffset,
    aimOffsetX: aimJitterX,
  };
}

/**
 * Computes the articulated 3D pose at normalized swing progress p in [0, 1].
 * Key mechanics:
 * - Batsman root faces off-side (rotY ≈ -0.46*PI), so local +X points toward the bowler (+Z world)
 *   and local +Z points toward off-side (-X world).
 * - Rotating rightArmPivot around Z: negative = backlift toward keeper; 0 = vertical impact;
 *   positive = follow-through toward bowler.
 * - Rotating rightArmPivot around X: negative = reaching toward off-side (-X world).
 */
export function computeSwingingBatsmanPose(
  p: number,
  plan: BatsmanShotPlan,
  baseZ = -8.84,
): BatsmanPoseState {
  const { shotType, targetFootX, targetArmX, targetForeX, targetBodyY, advanceZ } = plan;
  const clampedP = THREE.MathUtils.clamp(p, 0, 1);

  // Smooth footwork curve: plants front foot by impact (p=0.45), eases back after p=0.78
  const footIn = THREE.MathUtils.smoothstep(clampedP, 0.0, 0.38);
  const footOut = THREE.MathUtils.smoothstep(clampedP, 0.78, 1.0);
  const strideEnv = footIn * (1 - footOut * 0.65);

  const footX = THREE.MathUtils.lerp(0.24, targetFootX, strideEnv);
  const footZ = baseZ + strideEnv * advanceZ;

  // Backlift -> Impact -> Follow-through curve on local Z (arm swing plane toward bowler)
  let armZ = 0;
  if (clampedP < 0.22) {
    const k = THREE.MathUtils.smoothstep(clampedP, 0, 0.22);
    armZ = THREE.MathUtils.lerp(-0.42, -0.95, k);
  } else if (clampedP < 0.46) {
    const k = (clampedP - 0.22) / 0.24;
    const ease = k * k * (1.4 - 0.4 * k);
    armZ = THREE.MathUtils.lerp(-0.95, 0.02, Math.min(1, ease));
  } else if (clampedP < 0.78) {
    const k = THREE.MathUtils.smoothstep(clampedP, 0.46, 0.78);
    const followMax =
      shotType === 'defensive'
        ? 0.28
        : shotType === 'lofted_drive'
          ? 1.32
          : shotType === 'pull' || shotType === 'sweep'
            ? 1.15
            : 0.96;
    armZ = THREE.MathUtils.lerp(0.02, followMax, k);
  } else {
    const k = THREE.MathUtils.smoothstep(clampedP, 0.78, 1.0);
    const followMax =
      shotType === 'defensive'
        ? 0.28
        : shotType === 'lofted_drive'
          ? 1.32
          : shotType === 'pull' || shotType === 'sweep'
            ? 1.15
            : 0.96;
    armZ = THREE.MathUtils.lerp(followMax, followMax * 0.45, k);
  }

  // Impact envelope peaks cleanly across [0.34, 0.58]
  const impactEnv = THREE.MathUtils.smoothstep(clampedP, 0.14, 0.42);
  const followEnv = THREE.MathUtils.smoothstep(clampedP, 0.42, 0.8);

  let rootRotY = -Math.PI * 0.46;
  let torsoX = 0.08 * strideEnv;
  let torsoY = 0;
  let rArmX = THREE.MathUtils.lerp(-0.26, targetArmX, impactEnv);
  let rForeX = THREE.MathUtils.lerp(-0.45, targetForeX, impactEnv);
  let batRotX = 0;
  let batRotY = Math.PI * 0.5; // Flat willow face oriented toward bowler (+X local = +Z world)
  let batRotZ = 0;

  switch (shotType) {
    case 'defensive':
      torsoX = 0.14 * strideEnv;
      torsoY = 0.08 * impactEnv;
      batRotY = Math.PI * 0.5 + THREE.MathUtils.clamp(plan.shotOffsetAngle * 0.22, -0.28, 0.28) * impactEnv;
      batRotZ = -0.14 * impactEnv; // Angled slightly downward to deaden ball
      break;
    case 'straight_drive':
      torsoX = 0.16 * strideEnv;
      torsoY = (0.12 + plan.shotOffsetAngle * 0.25) * followEnv;
      batRotY = Math.PI * 0.5 + plan.shotOffsetAngle * 0.35 * followEnv;
      break;
    case 'cover_drive':
      torsoX = 0.16 * strideEnv;
      torsoY = -0.28 * impactEnv;
      batRotY = Math.PI * 0.5 + THREE.MathUtils.clamp(plan.shotOffsetAngle * 0.42, -0.58, -0.18) * impactEnv;
      break;
    case 'lofted_drive':
      torsoX = 0.06 * strideEnv - 0.12 * followEnv;
      torsoY = (0.18 + plan.shotOffsetAngle * 0.3) * followEnv;
      batRotY = Math.PI * 0.5 + plan.shotOffsetAngle * 0.35 * followEnv;
      batRotZ = 0.18 * followEnv;
      break;
    case 'pull':
      // Open hips & shoulders toward leg-side (+X world), sweeping round to mid-wicket or fine leg
      rootRotY = -Math.PI * 0.46 + 0.22 * impactEnv;
      torsoY = (0.32 + Math.max(0, plan.shotOffsetAngle - 0.8) * 0.18) * impactEnv;
      rArmX = THREE.MathUtils.lerp(-0.32, targetArmX - 0.18, impactEnv);
      rForeX = THREE.MathUtils.lerp(-0.45, targetForeX - 0.14, impactEnv);
      batRotX = 0.36 * impactEnv;
      batRotY = Math.PI * 0.5 + THREE.MathUtils.clamp(plan.shotOffsetAngle * 0.34, 0.28, 0.72) * impactEnv;
      break;
    case 'cut':
      // Open chest toward off-side point / third man (-X world), crisp horizontal/late slash
      rootRotY = -Math.PI * 0.46 - 0.16 * impactEnv;
      torsoY = -0.34 * impactEnv;
      rArmX = THREE.MathUtils.lerp(-0.32, targetArmX - 0.22, impactEnv);
      rForeX = THREE.MathUtils.lerp(-0.45, targetForeX - 0.12, impactEnv);
      batRotX = -0.34 * impactEnv;
      batRotY = Math.PI * 0.5 + THREE.MathUtils.clamp(plan.shotOffsetAngle * 0.34, -0.74, -0.32) * impactEnv;
      break;
    case 'sweep':
      // Kneel low on back knee, sweep leg-side or reverse-sweep to off-side
      rootRotY = -Math.PI * 0.46 + (plan.shotOffsetAngle < 0 ? -0.14 : 0.18) * impactEnv;
      torsoX = 0.18 * impactEnv;
      torsoY = (plan.shotOffsetAngle < 0 ? -0.3 : 0.36) * impactEnv;
      batRotX = (plan.shotOffsetAngle < 0 ? -0.36 : 0.42) * impactEnv;
      batRotY = Math.PI * 0.5 + THREE.MathUtils.clamp(plan.shotOffsetAngle * 0.32, -0.65, 0.65) * impactEnv;
      break;
  }

  // Left arm (bottom hand at -0.255 local X) reaches across to meet the bat grip cleanly
  const lArmX = rArmX - 0.12;
  const lArmZ = armZ + 0.28;
  const lForeX = rForeX - 0.12;

  // Front leg (rightLegPivot at +0.108 local X, bowler side) strides forward along local +X (rotZ > 0)
  const frontStride =
    shotType === 'pull' || shotType === 'cut' ? 0.18 * strideEnv : 0.42 * strideEnv;
  const rLegX = -0.14 - strideEnv * 0.14;
  const rLegZ = frontStride;
  const rShinX = 0.24 + strideEnv * 0.42;

  const lLegX = shotType === 'sweep' ? -0.58 * strideEnv : -0.16;
  const lLegZ = -0.14 * strideEnv;
  const lShinX = shotType === 'sweep' ? 0.28 + 0.72 * strideEnv : 0.24 + strideEnv * 0.12;

  const bodyY = THREE.MathUtils.lerp(-0.06, targetBodyY, strideEnv);
  const headY = Math.PI * 0.42 - torsoY * 0.65;

  return {
    footX,
    footZ,
    rootRotY,
    bodyY,
    torsoX,
    torsoY,
    headY,
    lArmX,
    lArmZ,
    lForeX,
    rArmX,
    rArmZ: armZ,
    rForeX,
    lLegX,
    lLegZ,
    lShinX,
    rLegX,
    rLegZ,
    rShinX,
    batRotX,
    batRotY,
    batRotZ,
  };
}

/**
 * Refines `plan.targetFootX` and `plan.targetArmX` once at shot trigger time using the
 * actual Three.js rig transform at peak swing (p = 0.46) so the bat blade passes squarely
 * through the predicted `(predX, predY)` ball coordinate without any fake hit detection.
 */
export function calibrateShotPlanToRig(
  rig: BatsmanRigRefs,
  plan: BatsmanShotPlan,
  prediction: BallArrivalPrediction,
  ballVelZ = -28,
  baseZ = -8.84,
): void {
  if (plan.shouldLeave || !rig.batGroup) return;

  const targetX = prediction.predX + plan.aimOffsetX;
  const targetY = prediction.predY;

  for (let iter = 0; iter < 4; iter++) {
    const pose = computeSwingingBatsmanPose(0.46, plan, baseZ);
    applyBatsmanPose(rig, pose);
    rig.root.updateMatrixWorld(true);

    _batWorld.copy(_batMidLocal).applyMatrix4(rig.batGroup.matrixWorld);
    const errX = targetX - _batWorld.x;
    const errY = targetY - _batWorld.y;

    // Shift footwork toward ball's X line, and adjust shoulder pitch for remaining X/Y
    plan.targetFootX = THREE.MathUtils.clamp(plan.targetFootX + errX * 0.78, -0.1, 0.74);
    plan.targetArmX = THREE.MathUtils.clamp(
      plan.targetArmX + errX * 0.38 - errY * 0.58,
      -0.98,
      0.22,
    );
    plan.targetForeX = THREE.MathUtils.clamp(plan.targetForeX - errY * 0.52, -1.08, -0.1);
    plan.targetBodyY = THREE.MathUtils.clamp(plan.targetBodyY + errY * 0.24, -0.26, 0.0);
  }

  // Synchronize peak swing moment (p = 0.46) with the exact Z plane of the bat blade
  const finalPose = computeSwingingBatsmanPose(0.46, plan, baseZ);
  applyBatsmanPose(rig, finalPose);
  rig.root.updateMatrixWorld(true);
  _batWorld.copy(_batMidLocal).applyMatrix4(rig.batGroup.matrixWorld);

  const zDelta = _batWorld.z - -8.6;
  const vz = Math.min(-4.0, ballVelZ);
  const exactTta = Math.max(0.12, prediction.tta + zDelta / vz + plan.timingOffset);
  plan.swingRate = THREE.MathUtils.clamp(0.46 / exactTta, 1.35, 2.85);
}

export function applyBatsmanPose(rig: BatsmanRigRefs, pose: BatsmanPoseState): void {
  rig.root.position.set(pose.footX, 0.015, pose.footZ);
  rig.root.rotation.y = pose.rootRotY;
  rig.bodyPivot.position.y = pose.bodyY;
  rig.torso.rotation.x = pose.torsoX;
  rig.torso.rotation.y = pose.torsoY;
  rig.headPivot.rotation.y = pose.headY;

  rig.leftArmPivot.rotation.x = pose.lArmX;
  rig.leftArmPivot.rotation.z = pose.lArmZ;
  rig.leftForearmPivot.rotation.x = pose.lForeX;

  rig.rightArmPivot.rotation.x = pose.rArmX;
  rig.rightArmPivot.rotation.z = pose.rArmZ;
  rig.rightForearmPivot.rotation.x = pose.rForeX;

  rig.leftLegPivot.rotation.x = pose.lLegX;
  rig.leftLegPivot.rotation.z = pose.lLegZ;
  rig.leftShinPivot.rotation.x = pose.lShinX;

  rig.rightLegPivot.rotation.x = pose.rLegX;
  rig.rightLegPivot.rotation.z = pose.rLegZ;
  rig.rightShinPivot.rotation.x = pose.rShinX;

  if (rig.batGroup) {
    rig.batGroup.rotation.set(pose.batRotX, pose.batRotY, pose.batRotZ);
  }
}
