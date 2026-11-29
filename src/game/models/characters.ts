import * as THREE from 'three';
import {
  createBatWillowTexture,
  createFaceTexture,
  createJerseyTexture,
  createPadTexture,
  PbrMapPair,
} from '../textures';

export type CharacterRole = 'umpire' | 'batsman' | 'bowler' | 'keeper' | 'fielder';

export interface CharacterParts {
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
  ballMount?: THREE.Group;
  kitHandles?: {
    jerseyMat: THREE.MeshPhysicalMaterial;
    sleeveMat: THREE.MeshPhysicalMaterial;
    accentMat: THREE.MeshStandardMaterial;
    trouserMat: THREE.MeshPhysicalMaterial;
    helmetMat: THREE.MeshPhysicalMaterial;
    squadNumber: string;
    maxAnisotropy: number;
  };
}

export interface CharacterBuildContext {
  contactShadowTexture: THREE.Texture;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  maxAnisotropy?: number;
}

interface SharedGeoPool {
  shadowPlane: THREE.PlaneGeometry;
  pelvis: THREE.CylinderGeometry;
  belt: THREE.CylinderGeometry;
  beltBuckle: THREE.BoxGeometry;
  chest: THREE.BufferGeometry;
  collarRing: THREE.TorusGeometry;
  neck: THREE.CylinderGeometry;
  head: THREE.BufferGeometry;
  eyeball: THREE.SphereGeometry;
  irisDisc: THREE.CircleGeometry;
  pupilDisc: THREE.CircleGeometry;
  eyelidHood: THREE.TorusGeometry;
  eyebrowArch: THREE.CapsuleGeometry;
  lipUpper: THREE.CapsuleGeometry;
  lipLower: THREE.CapsuleGeometry;
  hairCrown: THREE.SphereGeometry;
  hairBack: THREE.SphereGeometry;
  noseBridge: THREE.CylinderGeometry;
  noseTip: THREE.SphereGeometry;
  nostril: THREE.SphereGeometry;
  jaw: THREE.SphereGeometry;
  ear: THREE.TorusGeometry;
  thigh: THREE.LatheGeometry;
  kneeCap: THREE.SphereGeometry;
  shin: THREE.LatheGeometry;
  shoeUpper: THREE.LatheGeometry;
  shoeSole: THREE.BoxGeometry;
  shoeToe: THREE.SphereGeometry;
  shoeLaces: THREE.BoxGeometry;
  shoeCleat: THREE.CylinderGeometry;
  padFront: THREE.CylinderGeometry;
  padBolster: THREE.CapsuleGeometry;
  padKneeRoll: THREE.CylinderGeometry;
  padTopWing: THREE.BoxGeometry;
  padStrap: THREE.CylinderGeometry;
  padBuckle: THREE.BoxGeometry;
  shoulderCap: THREE.SphereGeometry;
  upperArm: THREE.LatheGeometry;
  elbowJoint: THREE.SphereGeometry;
  forearm: THREE.LatheGeometry;
  wristBand: THREE.CylinderGeometry;
  handPalm: THREE.BoxGeometry;
  handFingerProx: THREE.CapsuleGeometry;
  handFingerDist: THREE.CapsuleGeometry;
  handThumbProx: THREE.CapsuleGeometry;
  handThumbDist: THREE.CapsuleGeometry;
  glovePalm: THREE.BoxGeometry;
  gloveFingerProx: THREE.CapsuleGeometry;
  gloveFingerDist: THREE.CapsuleGeometry;
  gloveKnuckle: THREE.BoxGeometry;
  gloveThumb: THREE.CapsuleGeometry;
  gloveCuff: THREE.CylinderGeometry;
  keeperWeb: THREE.BoxGeometry;
  helmetDome: THREE.SphereGeometry;
  helmetVent: THREE.BoxGeometry;
  helmetStripe: THREE.BoxGeometry;
  helmetPeak: THREE.CylinderGeometry;
  helmetEar: THREE.BoxGeometry;
  helmetNeckGuard: THREE.CylinderGeometry;
  helmetGrilleTop: THREE.TubeGeometry;
  helmetGrilleMid: THREE.TubeGeometry;
  helmetGrilleBot: THREE.TubeGeometry;
  helmetGrilleBar: THREE.CylinderGeometry;
  helmetStrap: THREE.TorusGeometry;
  helmetChinCup: THREE.BoxGeometry;
  capDome: THREE.SphereGeometry;
  capVisor: THREE.CylinderGeometry;
  hatCrown: THREE.LatheGeometry;
  hatBand: THREE.CylinderGeometry;
  batHandle: THREE.CylinderGeometry;
  batGripRing: THREE.TorusGeometry;
  batBlade: THREE.BufferGeometry;
  batSpine: THREE.BoxGeometry;
  batToeGuard: THREE.BoxGeometry;
  umpireCoat: THREE.LatheGeometry;
  umpireLapel: THREE.BoxGeometry;
  umpireTie: THREE.BoxGeometry;
  umpireBtn: THREE.CylinderGeometry;
  umpireBadge: THREE.BoxGeometry;
  umpirePouch: THREE.BoxGeometry;
}

const _poolCache = new WeakMap<CharacterBuildContext, SharedGeoPool>();
const _batTexCache = new WeakMap<CharacterBuildContext, PbrMapPair>();
const _padTexCache = new WeakMap<CharacterBuildContext, PbrMapPair>();

function trackGeo<T extends THREE.BufferGeometry>(ctx: CharacterBuildContext, geo: T): T {
  ctx.geometries.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(ctx: CharacterBuildContext, mat: T): T {
  ctx.materials.push(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(ctx: CharacterBuildContext, tex: T): T {
  ctx.textures.push(tex);
  return tex;
}

function createLatheLimb(
  ctx: CharacterBuildContext,
  radii: [number, number][],
  radialSegs = 14,
): THREE.LatheGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(r, y));
  return trackGeo(ctx, new THREE.LatheGeometry(pts, radialSegs));
}

/**
 * Vertex-sculpted anatomical human skull with brow ridge, recessed orbital sockets,
 * cheekbone projection, tapered jaw, and occipital curve (+Z front).
 */
function sculptHumanHeadGeometry(ctx: CharacterBuildContext): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.118, 28, 22);
  geo.scale(0.9, 1.09, 0.98);
  geo.rotateY(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (z > 0.02) {
      // Recessed orbital eye sockets
      for (const ex of [-0.036, 0.036]) {
        const dEye = Math.hypot((x - ex) / 0.022, (y - 0.008) / 0.015);
        if (dEye < 1.25) {
          const w = Math.cos((Math.min(1, dEye / 1.25) * Math.PI) / 2);
          z -= 0.014 * w * w;
        }
      }
      // Subtle brow ridge above sockets
      const dBrow = Math.hypot(x / 0.065, (y - 0.03) / 0.013);
      if (dBrow < 1.2) {
        z += 0.007 * (1 - dBrow / 1.2);
      }
      // Cheekbone lift
      for (const cx of [-0.056, 0.056]) {
        const dCheek = Math.hypot((x - cx) / 0.026, (y + 0.024) / 0.02);
        if (dCheek < 1.15) {
          const w = 1 - dCheek / 1.15;
          z += 0.008 * w;
          x += Math.sign(cx) * 0.005 * w;
        }
      }
    }

    // Taper lower jaw & project chin
    if (y < -0.02) {
      const jawFactor = Math.min(1, (-0.02 - y) / 0.1);
      x *= 1 - jawFactor * 0.19;
      if (z > 0.02) {
        z += jawFactor * 0.011 * Math.max(0, 1 - Math.abs(x) / 0.055);
      }
    }

    // Slight temple narrow
    if (y > 0.01 && y < 0.06 && Math.abs(x) > 0.075 && z > -0.02) {
      x *= 0.96;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return trackGeo(ctx, geo);
}

/**
 * Vertex-sculpted athletic torso with pectoral contour, spinal groove, and tapered waist.
 */
function sculptAthleticTorsoGeometry(ctx: CharacterBuildContext): THREE.BufferGeometry {
  const pts = [
    [0.15, 0.0],
    [0.145, 0.12],
    [0.168, 0.26],
    [0.198, 0.4],
    [0.208, 0.5],
    [0.148, 0.565],
    [0.065, 0.585],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.15, 1.0, 0.72);
  geo.rotateY(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    // Pectoral chest contour in front (+Z)
    if (z > 0.03 && y > 0.28 && y < 0.51) {
      for (const px of [-0.075, 0.075]) {
        const dp = Math.hypot((x - px) / 0.072, (y - 0.39) / 0.095);
        if (dp < 1.1) {
          z += 0.015 * Math.cos((Math.min(1, dp / 1.1) * Math.PI) / 2);
        }
      }
    }

    // Subtle spinal groove on back (-Z)
    if (z < -0.03 && y > 0.14 && y < 0.5 && Math.abs(x) < 0.045) {
      z += 0.01 * (1 - Math.abs(x) / 0.045);
    }

    // Taper waist cleanly
    if (y < 0.24) {
      const w = 1 - y / 0.24;
      x *= 1 - w * 0.03;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return trackGeo(ctx, geo);
}

/**
 * Curved 3D titanium faceguard arc via TubeGeometry.
 */
function createCurvedGrilleTube(
  ctx: CharacterBuildContext,
  radius: number,
  yOff: number,
  arcHalfAngle: number,
  tubeRadius: number,
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = -arcHalfAngle + t * arcHalfAngle * 2;
    pts.push(new THREE.Vector3(Math.sin(ang) * radius, yOff, Math.cos(ang) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return trackGeo(ctx, new THREE.TubeGeometry(curve, 16, tubeRadius, 6, false));
}

/**
 * Sculpted beveled English willow bat blade with genuine rear spine ridge.
 */
function createSculptedBatBlade(ctx: CharacterBuildContext): THREE.BufferGeometry {
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.054, 0);
  bladeShape.lineTo(0.054, 0);
  bladeShape.lineTo(0.052, -0.55);
  bladeShape.lineTo(0.0, -0.585);
  bladeShape.lineTo(-0.052, -0.55);
  bladeShape.closePath();

  const geo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.013);

  // Add subtle triangular sweet-spot spine ridge on back face (-Z)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z < -0.006 && y < -0.08 && y > -0.53) {
      const centerWeight = Math.max(0, 1 - Math.abs(x) / 0.048);
      const sweetSpotWeight = Math.sin(((y + 0.08) / -0.45) * Math.PI);
      z -= 0.014 * centerWeight * sweetSpotWeight;
      pos.setZ(i, z);
    }
  }
  geo.computeVertexNormals();
  return trackGeo(ctx, geo);
}

function getSharedPool(ctx: CharacterBuildContext): SharedGeoPool {
  const existing = _poolCache.get(ctx);
  if (existing) return existing;

  const shadowPlane = trackGeo(ctx, new THREE.PlaneGeometry(1.24, 1.24));
  shadowPlane.rotateX(-Math.PI / 2);

  const chest = sculptAthleticTorsoGeometry(ctx);
  const head = sculptHumanHeadGeometry(ctx);

  // Tailored umpire blazer profile
  const coatPts = [
    new THREE.Vector2(0.205, -0.09),
    new THREE.Vector2(0.176, 0.05),
    new THREE.Vector2(0.172, 0.22),
    new THREE.Vector2(0.212, 0.44),
    new THREE.Vector2(0.195, 0.545),
    new THREE.Vector2(0.075, 0.585),
  ];
  const umpireCoat = trackGeo(ctx, new THREE.LatheGeometry(coatPts, 18));
  umpireCoat.scale(1.12, 1.0, 0.74);

  // Anatomical contoured thighs, calves, biceps & forearms
  const thigh = createLatheLimb(
    ctx,
    [
      [0.063, -0.21],
      [0.079, -0.07],
      [0.094, 0.08],
      [0.096, 0.21],
    ],
    14,
  );
  const shin = createLatheLimb(
    ctx,
    [
      [0.041, -0.2],
      [0.053, -0.08],
      [0.074, 0.07],
      [0.066, 0.2],
    ],
    14,
  );
  const upperArm = createLatheLimb(
    ctx,
    [
      [0.045, -0.135],
      [0.058, -0.03],
      [0.064, 0.07],
      [0.058, 0.135],
    ],
    12,
  );
  const forearm = createLatheLimb(
    ctx,
    [
      [0.031, -0.125],
      [0.042, -0.02],
      [0.05, 0.08],
      [0.046, 0.125],
    ],
    12,
  );

  const shoeUpper = createLatheLimb(
    ctx,
    [
      [0.052, -0.03],
      [0.056, 0.0],
      [0.046, 0.028],
      [0.036, 0.036],
    ],
    12,
  );
  shoeUpper.scale(0.95, 1.0, 1.85);

  const padKneeRoll = trackGeo(ctx, new THREE.CylinderGeometry(0.046, 0.046, 0.145, 12));
  padKneeRoll.rotateZ(Math.PI / 2);

  const hatPts = [
    new THREE.Vector2(0.285, 0.0),
    new THREE.Vector2(0.245, 0.014),
    new THREE.Vector2(0.165, 0.025),
    new THREE.Vector2(0.155, 0.06),
    new THREE.Vector2(0.142, 0.14),
    new THREE.Vector2(0.11, 0.168),
    new THREE.Vector2(0.0, 0.165),
  ];
  const hatCrown = trackGeo(ctx, new THREE.LatheGeometry(hatPts, 18));

  const collarRing = trackGeo(ctx, new THREE.TorusGeometry(0.086, 0.022, 8, 16));
  collarRing.rotateX(Math.PI / 2);

  const ear = trackGeo(ctx, new THREE.TorusGeometry(0.017, 0.0075, 6, 10));
  ear.rotateY(Math.PI / 2);

  const jaw = trackGeo(ctx, new THREE.SphereGeometry(0.081, 14, 10));
  jaw.scale(0.88, 0.64, 0.96);

  const eyelidHood = trackGeo(ctx, new THREE.TorusGeometry(0.0155, 0.0036, 6, 12, Math.PI));

  const eyebrowArch = trackGeo(ctx, new THREE.CapsuleGeometry(0.0038, 0.024, 3, 6));
  eyebrowArch.rotateZ(Math.PI / 2);

  const lipUpper = trackGeo(ctx, new THREE.CapsuleGeometry(0.0038, 0.021, 3, 6));
  lipUpper.rotateZ(Math.PI / 2);

  const lipLower = trackGeo(ctx, new THREE.CapsuleGeometry(0.0044, 0.017, 3, 6));
  lipLower.rotateZ(Math.PI / 2);

  const umpireBtn = trackGeo(ctx, new THREE.CylinderGeometry(0.011, 0.011, 0.01, 8));
  umpireBtn.rotateX(Math.PI / 2);

  const helmetGrilleTop = createCurvedGrilleTube(ctx, 0.128, 0.132, 0.88, 0.0052);
  const helmetGrilleMid = createCurvedGrilleTube(ctx, 0.125, 0.102, 0.82, 0.0046);
  const helmetGrilleBot = createCurvedGrilleTube(ctx, 0.12, 0.072, 0.74, 0.0044);

  const helmetStrap = trackGeo(ctx, new THREE.TorusGeometry(0.112, 0.007, 6, 12, Math.PI));
  helmetStrap.rotateX(Math.PI * 0.72);

  const batBlade = createSculptedBatBlade(ctx);
  const batGripRing = trackGeo(ctx, new THREE.TorusGeometry(0.0185, 0.0028, 6, 12));
  batGripRing.rotateX(Math.PI / 2);

  const pool: SharedGeoPool = {
    shadowPlane,
    pelvis: trackGeo(ctx, new THREE.CylinderGeometry(0.162, 0.165, 0.14, 14)),
    belt: trackGeo(ctx, new THREE.CylinderGeometry(0.167, 0.167, 0.035, 14)),
    beltBuckle: trackGeo(ctx, new THREE.BoxGeometry(0.056, 0.042, 0.02)),
    chest,
    collarRing,
    neck: trackGeo(ctx, new THREE.CylinderGeometry(0.05, 0.063, 0.098, 12)),
    head,
    eyeball: trackGeo(ctx, new THREE.SphereGeometry(0.0135, 12, 10)),
    irisDisc: trackGeo(ctx, new THREE.CircleGeometry(0.0068, 12)),
    pupilDisc: trackGeo(ctx, new THREE.CircleGeometry(0.0034, 10)),
    eyelidHood,
    eyebrowArch,
    lipUpper,
    lipLower,
    hairCrown: trackGeo(
      ctx,
      new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    ),
    hairBack: trackGeo(
      ctx,
      new THREE.SphereGeometry(0.116, 14, 10, Math.PI * 0.65, Math.PI * 0.7, 0.28, 1.2),
    ),
    noseBridge: trackGeo(ctx, new THREE.CylinderGeometry(0.0072, 0.012, 0.036, 8)),
    noseTip: trackGeo(ctx, new THREE.SphereGeometry(0.012, 10, 8)),
    nostril: trackGeo(ctx, new THREE.SphereGeometry(0.0038, 6, 6)),
    jaw,
    ear,
    thigh,
    kneeCap: trackGeo(ctx, new THREE.SphereGeometry(0.064, 10, 8)),
    shin,
    shoeUpper,
    shoeSole: trackGeo(ctx, new THREE.BoxGeometry(0.112, 0.024, 0.242)),
    shoeToe: trackGeo(ctx, new THREE.SphereGeometry(0.051, 10, 8)),
    shoeLaces: trackGeo(ctx, new THREE.BoxGeometry(0.052, 0.012, 0.082)),
    shoeCleat: trackGeo(ctx, new THREE.CylinderGeometry(0.006, 0.004, 0.012, 6)),
    padFront: trackGeo(
      ctx,
      new THREE.CylinderGeometry(0.089, 0.072, 0.45, 16, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
    ),
    padBolster: trackGeo(ctx, new THREE.CapsuleGeometry(0.022, 0.36, 4, 8)),
    padKneeRoll,
    padTopWing: trackGeo(ctx, new THREE.BoxGeometry(0.132, 0.115, 0.042)),
    padStrap: trackGeo(
      ctx,
      new THREE.CylinderGeometry(0.075, 0.075, 0.022, 10, 1, true, Math.PI * 0.45, Math.PI * 1.1),
    ),
    padBuckle: trackGeo(ctx, new THREE.BoxGeometry(0.024, 0.028, 0.012)),
    shoulderCap: trackGeo(ctx, new THREE.SphereGeometry(0.068, 12, 10)),
    upperArm,
    elbowJoint: trackGeo(ctx, new THREE.SphereGeometry(0.046, 10, 8)),
    forearm,
    wristBand: trackGeo(ctx, new THREE.CylinderGeometry(0.037, 0.037, 0.046, 10)),
    handPalm: trackGeo(ctx, new THREE.BoxGeometry(0.058, 0.064, 0.028)),
    handFingerProx: trackGeo(ctx, new THREE.CapsuleGeometry(0.0068, 0.022, 3, 6)),
    handFingerDist: trackGeo(ctx, new THREE.CapsuleGeometry(0.0058, 0.018, 3, 6)),
    handThumbProx: trackGeo(ctx, new THREE.CapsuleGeometry(0.0082, 0.018, 3, 6)),
    handThumbDist: trackGeo(ctx, new THREE.CapsuleGeometry(0.007, 0.014, 3, 6)),
    glovePalm: trackGeo(ctx, new THREE.BoxGeometry(0.088, 0.076, 0.06)),
    gloveFingerProx: trackGeo(ctx, new THREE.CapsuleGeometry(0.0115, 0.026, 4, 6)),
    gloveFingerDist: trackGeo(ctx, new THREE.CapsuleGeometry(0.01, 0.018, 4, 6)),
    gloveKnuckle: trackGeo(ctx, new THREE.BoxGeometry(0.088, 0.036, 0.068)),
    gloveThumb: trackGeo(ctx, new THREE.CapsuleGeometry(0.013, 0.032, 4, 6)),
    gloveCuff: trackGeo(ctx, new THREE.CylinderGeometry(0.051, 0.044, 0.066, 10)),
    keeperWeb: trackGeo(ctx, new THREE.BoxGeometry(0.128, 0.128, 0.068)),
    helmetDome: trackGeo(
      ctx,
      new THREE.SphereGeometry(0.136, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    ),
    helmetVent: trackGeo(ctx, new THREE.BoxGeometry(0.016, 0.01, 0.06)),
    helmetStripe: trackGeo(ctx, new THREE.BoxGeometry(0.036, 0.024, 0.21)),
    helmetPeak: trackGeo(
      ctx,
      new THREE.CylinderGeometry(0.136, 0.15, 0.015, 16, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
    ),
    helmetEar: trackGeo(ctx, new THREE.BoxGeometry(0.026, 0.078, 0.088)),
    helmetNeckGuard: trackGeo(
      ctx,
      new THREE.CylinderGeometry(0.13, 0.125, 0.062, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7),
    ),
    helmetGrilleTop,
    helmetGrilleMid,
    helmetGrilleBot,
    helmetGrilleBar: trackGeo(ctx, new THREE.CylinderGeometry(0.0044, 0.0044, 0.088, 6)),
    helmetStrap,
    helmetChinCup: trackGeo(ctx, new THREE.BoxGeometry(0.058, 0.03, 0.038)),
    capDome: trackGeo(
      ctx,
      new THREE.SphereGeometry(0.124, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    ),
    capVisor: trackGeo(
      ctx,
      new THREE.CylinderGeometry(0.124, 0.138, 0.014, 14, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    ),
    hatCrown,
    hatBand: trackGeo(ctx, new THREE.CylinderGeometry(0.156, 0.16, 0.026, 18)),
    batHandle: trackGeo(ctx, new THREE.CylinderGeometry(0.0168, 0.0188, 0.28, 12)),
    batGripRing,
    batBlade,
    batSpine: trackGeo(ctx, new THREE.BoxGeometry(0.036, 0.34, 0.014)),
    batToeGuard: trackGeo(ctx, new THREE.BoxGeometry(0.106, 0.028, 0.036)),
    umpireCoat,
    umpireLapel: trackGeo(ctx, new THREE.BoxGeometry(0.048, 0.24, 0.016)),
    umpireTie: trackGeo(ctx, new THREE.BoxGeometry(0.032, 0.22, 0.014)),
    umpireBtn,
    umpireBadge: trackGeo(ctx, new THREE.BoxGeometry(0.055, 0.045, 0.012)),
    umpirePouch: trackGeo(ctx, new THREE.BoxGeometry(0.075, 0.095, 0.055)),
  };

  _poolCache.set(ctx, pool);
  return pool;
}

function addContactShadow(group: THREE.Group, ctx: CharacterBuildContext, scale = 1.0): void {
  const pool = getSharedPool(ctx);
  const mat = trackMat(
    ctx,
    new THREE.MeshBasicMaterial({
      map: ctx.contactShadowTexture,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const shadow = new THREE.Mesh(pool.shadowPlane, mat);
  shadow.position.y = 0.022;
  shadow.scale.setScalar(scale);
  shadow.renderOrder = 2;
  group.add(shadow);
}

/**
 * Adds an articulated bare hand with palm + 4 two-segment fingers + 2-segment opposable thumb.
 */
function addDetailedBareHand(
  forearmPivot: THREE.Group,
  pool: SharedGeoPool,
  skinMat: THREE.Material,
  side: 'L' | 'R',
  palmY = -0.272,
): void {
  const palm = new THREE.Mesh(pool.handPalm, skinMat);
  palm.position.y = palmY;
  palm.castShadow = true;
  forearmPivot.add(palm);

  const offsetsX = [-0.021, -0.007, 0.007, 0.021];
  const scalesY = [0.96, 1.08, 1.0, 0.84];
  for (let i = 0; i < 4; i++) {
    const prox = new THREE.Mesh(pool.handFingerProx, skinMat);
    prox.scale.set(1, scalesY[i], 1);
    prox.position.set(offsetsX[i], palmY - 0.038 * scalesY[i], 0.004);
    prox.rotation.x = 0.14;
    forearmPivot.add(prox);

    const dist = new THREE.Mesh(pool.handFingerDist, skinMat);
    dist.scale.set(1, scalesY[i], 1);
    dist.position.set(offsetsX[i], palmY - 0.062 * scalesY[i], 0.012);
    dist.rotation.x = 0.36;
    forearmPivot.add(dist);
  }

  const thumbProx = new THREE.Mesh(pool.handThumbProx, skinMat);
  thumbProx.position.set(side === 'L' ? 0.033 : -0.033, palmY - 0.008, 0.014);
  thumbProx.rotation.z = side === 'L' ? -0.48 : 0.48;
  thumbProx.rotation.x = 0.22;
  forearmPivot.add(thumbProx);

  const thumbDist = new THREE.Mesh(pool.handThumbDist, skinMat);
  thumbDist.position.set(side === 'L' ? 0.044 : -0.044, palmY - 0.022, 0.024);
  thumbDist.rotation.z = side === 'L' ? -0.26 : 0.26;
  thumbDist.rotation.x = 0.42;
  forearmPivot.add(thumbDist);
}

/**
 * Adds split-finger multi-roll batting or wicketkeeping gloves.
 */
function addDetailedPaddedGlove(
  forearmPivot: THREE.Group,
  pool: SharedGeoPool,
  padMat: THREE.Material,
  accentMat: THREE.Material,
  side: 'L' | 'R',
  withKeeperWeb: boolean,
): void {
  const cuff = new THREE.Mesh(pool.gloveCuff, accentMat);
  cuff.position.y = -0.235;
  forearmPivot.add(cuff);

  const glove = new THREE.Mesh(pool.glovePalm, padMat);
  glove.position.y = -0.285;
  glove.castShadow = true;
  forearmPivot.add(glove);

  const knuckle = new THREE.Mesh(pool.gloveKnuckle, accentMat);
  knuckle.position.set(0, -0.302, 0.012);
  forearmPivot.add(knuckle);

  const offsetsX = [-0.032, -0.011, 0.011, 0.032];
  const scalesY = [0.95, 1.06, 0.98, 0.85];
  for (let i = 0; i < 4; i++) {
    const prox = new THREE.Mesh(pool.gloveFingerProx, padMat);
    prox.scale.set(1, scalesY[i], 1);
    prox.position.set(offsetsX[i], -0.332, 0.012);
    prox.rotation.x = 0.16;
    forearmPivot.add(prox);

    const dist = new THREE.Mesh(pool.gloveFingerDist, padMat);
    dist.scale.set(1, scalesY[i], 1);
    dist.position.set(offsetsX[i], -0.358, 0.021);
    dist.rotation.x = 0.34;
    forearmPivot.add(dist);
  }

  const gThumb = new THREE.Mesh(pool.gloveThumb, padMat);
  gThumb.position.set(side === 'L' ? 0.048 : -0.048, -0.295, 0.03);
  gThumb.rotation.z = side === 'L' ? -0.42 : 0.42;
  gThumb.rotation.x = 0.2;
  forearmPivot.add(gThumb);

  if (withKeeperWeb) {
    const web = new THREE.Mesh(pool.keeperWeb, accentMat);
    web.position.set(0, -0.32, 0.024);
    forearmPivot.add(web);
  }
}

function createCricketBat(ctx: CharacterBuildContext): THREE.Group {
  const pool = getSharedPool(ctx);
  const batGroup = new THREE.Group();

  let willowMaps = _batTexCache.get(ctx);
  if (!willowMaps) {
    willowMaps = createBatWillowTexture(ctx.maxAnisotropy ?? 4);
    trackTex(ctx, willowMaps.map);
    trackTex(ctx, willowMaps.normalMap);
    _batTexCache.set(ctx, willowMaps);
  }

  const willowMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      map: willowMaps.map,
      normalMap: willowMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.38,
      metalness: 0.04,
    }),
  );
  const gripMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x1a365d,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const stickerMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xd92638,
      roughness: 0.32,
      metalness: 0.16,
    }),
  );
  const toeMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const handle = new THREE.Mesh(pool.batHandle, gripMat);
  handle.position.y = -0.11;
  handle.castShadow = true;
  batGroup.add(handle);

  // Ribbed rubber grip rings
  for (let r = 0; r < 5; r++) {
    const ring = new THREE.Mesh(pool.batGripRing, stickerMat);
    ring.position.y = -0.025 - r * 0.044;
    batGroup.add(ring);
  }

  const blade = new THREE.Mesh(pool.batBlade, willowMat);
  blade.position.y = -0.24;
  blade.castShadow = true;
  batGroup.add(blade);

  const spine = new THREE.Mesh(pool.batSpine, stickerMat);
  spine.position.set(0, -0.47, -0.023);
  batGroup.add(spine);

  const toeGuard = new THREE.Mesh(pool.batToeGuard, toeMat);
  toeGuard.position.set(0, -0.805, 0);
  batGroup.add(toeGuard);

  return batGroup;
}

/**
 * Builds sculpted realistic human head with recessed 3D glossy eyeballs, iris/pupil discs,
 * upper eyelid hoods, 3D eyebrows, nose + nostrils, 3D lips, outer ears, and 3D sculpted hair.
 */
function buildHumanHead(
  headPivot: THREE.Group,
  ctx: CharacterBuildContext,
  skinColor: number,
  facialHair: boolean,
  hairColor = '#1c1816',
  showFullHair = false,
): THREE.MeshStandardMaterial {
  const pool = getSharedPool(ctx);
  const faceMaps = createFaceTexture(skinColor, { facialHair, hairColor }, ctx.maxAnisotropy ?? 4);
  trackTex(ctx, faceMaps.map);
  trackTex(ctx, faceMaps.normalMap);

  const faceMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      map: faceMaps.map,
      normalMap: faceMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.54,
      metalness: 0.0,
    }),
  );
  const skinMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: skinColor,
      normalMap: faceMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.56,
      metalness: 0.0,
    }),
  );
  const hairMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(hairColor),
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const scleraMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      color: 0xf8f9fb,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const irisMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x3b2818,
      roughness: 0.22,
      metalness: 0.05,
    }),
  );
  const pupilMat = trackMat(
    ctx,
    new THREE.MeshBasicMaterial({
      color: 0x07080a,
    }),
  );
  const lipMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(skinColor).lerp(new THREE.Color(0x8c423d), 0.52),
      roughness: 0.46,
      metalness: 0.0,
    }),
  );

  const neck = new THREE.Mesh(pool.neck, skinMat);
  neck.position.y = 0.036;
  headPivot.add(neck);

  const head = new THREE.Mesh(pool.head, faceMat);
  head.position.y = 0.165;
  head.castShadow = true;
  headPivot.add(head);

  // 3D glossy eyeballs seated cleanly in orbital sockets + eyelids + eyebrows
  for (const sideSign of [-1, 1]) {
    const ex = sideSign * 0.035;
    const ey = 0.172;
    const ez = 0.088;

    const eyeball = new THREE.Mesh(pool.eyeball, scleraMat);
    eyeball.position.set(ex, ey, ez);
    headPivot.add(eyeball);

    const iris = new THREE.Mesh(pool.irisDisc, irisMat);
    iris.position.set(ex, ey, ez + 0.0132);
    headPivot.add(iris);

    const pupil = new THREE.Mesh(pool.pupilDisc, pupilMat);
    pupil.position.set(ex, ey, ez + 0.0138);
    headPivot.add(pupil);

    const lid = new THREE.Mesh(pool.eyelidHood, skinMat);
    lid.position.set(ex, ey + 0.002, ez + 0.002);
    lid.rotation.x = 0.25;
    headPivot.add(lid);

    const brow = new THREE.Mesh(pool.eyebrowArch, hairMat);
    brow.position.set(ex, ey + 0.022, ez + 0.005);
    brow.rotation.z = sideSign * -0.09;
    headPivot.add(brow);
  }

  // Sculpted nasal bridge, tip & nostrils
  const noseBridge = new THREE.Mesh(pool.noseBridge, skinMat);
  noseBridge.position.set(0, 0.166, 0.109);
  noseBridge.rotation.x = -0.22;
  headPivot.add(noseBridge);

  const noseTip = new THREE.Mesh(pool.noseTip, skinMat);
  noseTip.position.set(0, 0.149, 0.118);
  noseTip.scale.set(1.0, 0.85, 1.05);
  headPivot.add(noseTip);

  const nostrilL = new THREE.Mesh(pool.nostril, lipMat);
  nostrilL.position.set(-0.006, 0.144, 0.115);
  headPivot.add(nostrilL);

  const nostrilR = new THREE.Mesh(pool.nostril, lipMat);
  nostrilR.position.set(0.006, 0.144, 0.115);
  headPivot.add(nostrilR);

  // Sculpted 3D lips
  const upperLip = new THREE.Mesh(pool.lipUpper, lipMat);
  upperLip.position.set(0, 0.123, 0.101);
  headPivot.add(upperLip);

  const lowerLip = new THREE.Mesh(pool.lipLower, lipMat);
  lowerLip.position.set(0, 0.116, 0.099);
  headPivot.add(lowerLip);

  // Rounded jaw/chin contour
  const jaw = new THREE.Mesh(pool.jaw, skinMat);
  jaw.position.set(0, 0.095, 0.026);
  headPivot.add(jaw);

  // Sculpted outer ears
  const leftEar = new THREE.Mesh(pool.ear, skinMat);
  leftEar.position.set(-0.105, 0.162, 0.0);
  headPivot.add(leftEar);

  const rightEar = new THREE.Mesh(pool.ear, skinMat);
  rightEar.position.set(0.105, 0.162, 0.0);
  headPivot.add(rightEar);

  // Layered 3D hair shell (nape/back hair always visible; full crown under umpire hat)
  const hairBack = new THREE.Mesh(pool.hairBack, hairMat);
  hairBack.position.set(0, 0.172, -0.008);
  hairBack.scale.set(0.94, 1.05, 1.02);
  headPivot.add(hairBack);

  if (showFullHair) {
    const hairCrown = new THREE.Mesh(pool.hairCrown, hairMat);
    hairCrown.position.set(0, 0.184, -0.004);
    hairCrown.scale.set(0.92, 1.04, 1.02);
    headPivot.add(hairCrown);
  }

  return skinMat;
}

/**
 * Builds the realistic Main & Leg Umpire character.
 */
export function createUmpire(ctx: CharacterBuildContext): CharacterParts {
  const pool = getSharedPool(ctx);
  const root = new THREE.Group();
  root.name = 'MainUmpire';
  addContactShadow(root, ctx, 1.06);

  const coatMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      color: 0x161920,
      roughness: 0.66,
      metalness: 0.06,
      sheen: 0.28,
      sheenRoughness: 0.78,
    }),
  );
  const trouserMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x101318,
      roughness: 0.74,
      metalness: 0.04,
    }),
  );
  const shirtMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xf4f5f7,
      roughness: 0.62,
      metalness: 0.0,
    }),
  );
  const tieMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x14335c,
      roughness: 0.48,
      metalness: 0.1,
    }),
  );
  const hatWhiteMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xf8f8f5,
      roughness: 0.48,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const goldAccentMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const shoeMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x0c0c0f,
      roughness: 0.3,
      metalness: 0.18,
    }),
  );

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const buildLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(pool.thigh, trouserMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.42, 0);
    hip.add(shinPivot);

    const knee = new THREE.Mesh(pool.kneeCap, trouserMat);
    shinPivot.add(knee);

    const shin = new THREE.Mesh(pool.shin, trouserMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    shinPivot.add(shin);

    const shoe = new THREE.Mesh(pool.shoeUpper, shoeMat);
    shoe.position.set(0, -0.422, 0.045);
    shoe.castShadow = true;
    shinPivot.add(shoe);

    const sole = new THREE.Mesh(pool.shoeSole, coatMat);
    sole.position.set(0, -0.449, 0.045);
    shinPivot.add(sole);

    return { hip, shinPivot };
  };

  const leftLeg = buildLeg(-0.112);
  const rightLeg = buildLeg(0.112);
  bodyPivot.add(leftLeg.hip, rightLeg.hip);

  const torso = new THREE.Group();
  torso.position.y = 0.88;
  bodyPivot.add(torso);

  const pelvis = new THREE.Mesh(pool.pelvis, trouserMat);
  pelvis.scale.set(1.1, 1, 0.72);
  torso.add(pelvis);

  const coat = new THREE.Mesh(pool.umpireCoat, coatMat);
  coat.castShadow = true;
  coat.receiveShadow = true;
  torso.add(coat);

  const shirt = new THREE.Mesh(pool.umpireLapel, shirtMat);
  shirt.scale.set(1.75, 0.9, 1.0);
  shirt.position.set(0, 0.44, 0.132);
  torso.add(shirt);

  const tie = new THREE.Mesh(pool.umpireTie, tieMat);
  tie.position.set(0, 0.42, 0.142);
  torso.add(tie);

  const lapelL = new THREE.Mesh(pool.umpireLapel, coatMat);
  lapelL.position.set(-0.06, 0.43, 0.138);
  lapelL.rotation.z = -0.24;
  torso.add(lapelL);

  const lapelR = new THREE.Mesh(pool.umpireLapel, coatMat);
  lapelR.position.set(0.06, 0.43, 0.138);
  lapelR.rotation.z = 0.24;
  torso.add(lapelR);

  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(pool.umpireBtn, goldAccentMat);
    btn.position.set(0, 0.28 - i * 0.09, 0.148);
    torso.add(btn);
  }

  const badge = new THREE.Mesh(pool.umpireBadge, goldAccentMat);
  badge.position.set(0.115, 0.42, 0.132);
  torso.add(badge);

  const pouch = new THREE.Mesh(pool.umpirePouch, shoeMat);
  pouch.position.set(-0.215, 0.07, 0.02);
  torso.add(pouch);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.57, 0);
  torso.add(headPivot);

  const skinMat = buildHumanHead(headPivot, ctx, 0xc98e68, true, '#2d2926', true);

  const hatCrown = new THREE.Mesh(pool.hatCrown, hatWhiteMat);
  hatCrown.position.y = 0.23;
  hatCrown.castShadow = true;
  headPivot.add(hatCrown);

  const hatBand = new THREE.Mesh(pool.hatBand, trouserMat);
  hatBand.position.y = 0.27;
  headPivot.add(hatBand);

  const buildArm = (xOffset: number, side: 'L' | 'R') => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.52, 0);

    const cap = new THREE.Mesh(pool.shoulderCap, coatMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(pool.upperArm, coatMat);
    upper.position.y = -0.135;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.27, 0);
    shoulder.add(forearmPivot);

    const elbow = new THREE.Mesh(pool.elbowJoint, coatMat);
    forearmPivot.add(elbow);

    const fore = new THREE.Mesh(pool.forearm, coatMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    forearmPivot.add(fore);

    addDetailedBareHand(forearmPivot, pool, skinMat, side, -0.275);

    return { shoulder, forearmPivot };
  };

  const leftArm = buildArm(-0.27, 'L');
  const rightArm = buildArm(0.27, 'R');
  torso.add(leftArm.shoulder, rightArm.shoulder);

  return {
    root,
    bodyPivot,
    torso,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftShinPivot: leftLeg.shinPivot,
    rightShinPivot: rightLeg.shinPivot,
  };
}

/**
 * Builds realistic articulated cricket players with sculpted faces, glossy 3D eyes,
 * sculpted muscles, 2-segment fingers, fabric-sheen jerseys, cleated shoes,
 * multi-bolster pads, split-finger gloves, curved titanium-grille helmets, and beveled English willow bat.
 */
export function createCricketer(
  ctx: CharacterBuildContext,
  options: {
    role: Exclude<CharacterRole, 'umpire'>;
    jerseyColor: number;
    accentColor: number;
    trouserColor: number;
    skinColor: number;
    squadNumber?: string;
    facialHair?: boolean;
  },
): CharacterParts {
  const pool = getSharedPool(ctx);
  const {
    role,
    jerseyColor,
    accentColor,
    trouserColor,
    skinColor,
    squadNumber = '18',
    facialHair = false,
  } = options;

  const root = new THREE.Group();
  root.name = `Cricketer_${role}`;
  addContactShadow(root, ctx, 1.0);

  const jerseyMaps = createJerseyTexture(
    jerseyColor,
    accentColor,
    squadNumber,
    ctx.maxAnisotropy ?? 4,
  );
  trackTex(ctx, jerseyMaps.map);
  trackTex(ctx, jerseyMaps.normalMap);

  const jerseyMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      map: jerseyMaps.map,
      normalMap: jerseyMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.68,
      metalness: 0.02,
      sheen: 0.38,
      sheenRoughness: 0.72,
    }),
  );
  const sleeveMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      color: jerseyColor,
      normalMap: jerseyMaps.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.68,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.74,
    }),
  );
  const accentMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.42,
      metalness: 0.16,
    }),
  );
  const trouserMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      color: trouserColor,
      normalMap: jerseyMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.74,
      metalness: 0.02,
      sheen: 0.22,
      sheenRoughness: 0.8,
    }),
  );
  const shoeMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xf6f7f9,
      roughness: 0.38,
      metalness: 0.08,
    }),
  );
  const soleMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x1b2638,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const metalBuckleMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0xd0d8e4,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );

  let padMaps = _padTexCache.get(ctx);
  if (!padMaps) {
    padMaps = createPadTexture(ctx.maxAnisotropy ?? 4);
    trackTex(ctx, padMaps.map);
    trackTex(ctx, padMaps.normalMap);
    _padTexCache.set(ctx, padMaps);
  }

  const padMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      map: padMaps.map,
      normalMap: padMaps.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: 0xfafaf7,
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35,
    }),
  );
  const strapMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      color: 0x163254,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const helmetMat = trackMat(
    ctx,
    new THREE.MeshPhysicalMaterial({
      color: 0x13284a,
      roughness: 0.22,
      metalness: 0.32,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    }),
  );

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hasPads = role === 'batsman' || role === 'keeper';

  const buildLeg = (xOffset: number, withPads: boolean) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(pool.thigh, trouserMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.42, 0);
    hip.add(shinPivot);

    const knee = new THREE.Mesh(pool.kneeCap, trouserMat);
    shinPivot.add(knee);

    const shin = new THREE.Mesh(pool.shin, trouserMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    shinPivot.add(shin);

    if (withPads) {
      const pad = new THREE.Mesh(pool.padFront, padMat);
      pad.position.set(0, -0.19, 0.024);
      pad.castShadow = true;
      shinPivot.add(pad);

      // 3 distinct vertical cane bolster ribs across pad front
      for (const bx of [-0.044, 0, 0.044]) {
        const bolster = new THREE.Mesh(pool.padBolster, padMat);
        bolster.position.set(bx, -0.2, 0.068 - Math.abs(bx) * 0.22);
        bolster.castShadow = true;
        shinPivot.add(bolster);
      }

      // 2 stacked cylindrical knee-roll bolsters
      const kneeRollBot = new THREE.Mesh(pool.padKneeRoll, padMat);
      kneeRollBot.position.set(0, 0.005, 0.056);
      kneeRollBot.castShadow = true;
      shinPivot.add(kneeRollBot);

      const kneeRollTop = new THREE.Mesh(pool.padKneeRoll, padMat);
      kneeRollTop.scale.set(0.85, 0.92, 0.85);
      kneeRollTop.position.set(0, 0.048, 0.052);
      shinPivot.add(kneeRollTop);

      const topWing = new THREE.Mesh(pool.padTopWing, padMat);
      topWing.position.set(0, 0.115, 0.042);
      topWing.rotation.x = -0.18;
      shinPivot.add(topWing);

      const strapTop = new THREE.Mesh(pool.padStrap, strapMat);
      strapTop.position.set(0, -0.09, 0.0);
      shinPivot.add(strapTop);

      const strapBot = new THREE.Mesh(pool.padStrap, strapMat);
      strapBot.position.set(0, -0.29, 0.0);
      shinPivot.add(strapBot);

      const buckleTop = new THREE.Mesh(pool.padBuckle, metalBuckleMat);
      buckleTop.position.set(xOffset < 0 ? -0.074 : 0.074, -0.09, -0.01);
      shinPivot.add(buckleTop);

      const buckleBot = new THREE.Mesh(pool.padBuckle, metalBuckleMat);
      buckleBot.position.set(xOffset < 0 ? -0.074 : 0.074, -0.29, -0.01);
      shinPivot.add(buckleBot);
    }

    // Athletic cricket spikes shoe with contoured upper, laces, toe cap & outsole cleats
    const shoe = new THREE.Mesh(pool.shoeUpper, shoeMat);
    shoe.position.set(0, -0.42, 0.036);
    shoe.castShadow = true;
    shinPivot.add(shoe);

    const laces = new THREE.Mesh(pool.shoeLaces, soleMat);
    laces.position.set(0, -0.39, 0.056);
    shinPivot.add(laces);

    const sole = new THREE.Mesh(pool.shoeSole, soleMat);
    sole.position.set(0, -0.449, 0.042);
    shinPivot.add(sole);

    for (const cz of [-0.045, 0.04, 0.11]) {
      for (const cx of [-0.034, 0.034]) {
        const cleat = new THREE.Mesh(pool.shoeCleat, metalBuckleMat);
        cleat.position.set(cx, -0.464, cz);
        shinPivot.add(cleat);
      }
    }

    const toe = new THREE.Mesh(pool.shoeToe, accentMat);
    toe.scale.set(0.92, 0.56, 0.92);
    toe.position.set(0, -0.426, 0.138);
    shinPivot.add(toe);

    return { hip, shinPivot };
  };

  const leftLeg = buildLeg(-0.108, hasPads);
  const rightLeg = buildLeg(0.108, hasPads);
  bodyPivot.add(leftLeg.hip, rightLeg.hip);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  bodyPivot.add(torso);

  const pelvis = new THREE.Mesh(pool.pelvis, trouserMat);
  pelvis.scale.set(1.06, 1, 0.72);
  torso.add(pelvis);

  const belt = new THREE.Mesh(pool.belt, strapMat);
  belt.scale.set(1.06, 1, 0.73);
  belt.position.y = 0.065;
  torso.add(belt);

  const buckle = new THREE.Mesh(pool.beltBuckle, metalBuckleMat);
  buckle.position.set(0, 0.065, 0.122);
  torso.add(buckle);

  const chest = new THREE.Mesh(pool.chest, jerseyMat);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  const collar = new THREE.Mesh(pool.collarRing, accentMat);
  collar.position.y = 0.565;
  torso.add(collar);

  // Head + face + helmet / cap
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.575, 0);
  torso.add(headPivot);

  const skinMat = buildHumanHead(headPivot, ctx, skinColor, facialHair, '#1c1816', false);

  if (role === 'batsman' || role === 'keeper') {
    const dome = new THREE.Mesh(pool.helmetDome, helmetMat);
    dome.position.y = 0.17;
    dome.castShadow = true;
    headPivot.add(dome);

    const stripe = new THREE.Mesh(pool.helmetStripe, accentMat);
    stripe.position.set(0, 0.292, 0.01);
    headPivot.add(stripe);

    // Top helmet vents
    for (const vx of [-0.042, 0.042]) {
      const vent = new THREE.Mesh(pool.helmetVent, strapMat);
      vent.position.set(vx, 0.285, 0.02);
      headPivot.add(vent);
    }

    const peak = new THREE.Mesh(pool.helmetPeak, helmetMat);
    peak.position.set(0, 0.19, 0.042);
    headPivot.add(peak);

    const earL = new THREE.Mesh(pool.helmetEar, helmetMat);
    earL.position.set(-0.122, 0.125, -0.01);
    headPivot.add(earL);

    const earR = new THREE.Mesh(pool.helmetEar, helmetMat);
    earR.position.set(0.122, 0.125, -0.01);
    headPivot.add(earR);

    const neckGuard = new THREE.Mesh(pool.helmetNeckGuard, strapMat);
    neckGuard.position.set(0, 0.1, -0.012);
    headPivot.add(neckGuard);

    const grilleMat = trackMat(
      ctx,
      new THREE.MeshStandardMaterial({
        color: 0xdbe2ec,
        roughness: 0.22,
        metalness: 0.92,
      }),
    );
    const grilleTop = new THREE.Mesh(pool.helmetGrilleTop, grilleMat);
    grilleTop.position.set(0, 0, 0.02);
    headPivot.add(grilleTop);

    const grilleMid = new THREE.Mesh(pool.helmetGrilleMid, grilleMat);
    grilleMid.position.set(0, 0, 0.02);
    headPivot.add(grilleMid);

    const grilleBot = new THREE.Mesh(pool.helmetGrilleBot, grilleMat);
    grilleBot.position.set(0, 0, 0.02);
    headPivot.add(grilleBot);

    const centerBar = new THREE.Mesh(pool.helmetGrilleBar, grilleMat);
    centerBar.position.set(0, 0.102, 0.146);
    headPivot.add(centerBar);

    for (const sx of [-0.068, 0.068]) {
      const sideBar = new THREE.Mesh(pool.helmetGrilleBar, grilleMat);
      sideBar.position.set(sx, 0.102, 0.124);
      headPivot.add(sideBar);
    }

    const strap = new THREE.Mesh(pool.helmetStrap, strapMat);
    strap.position.set(0, 0.11, 0.005);
    headPivot.add(strap);

    const chinCup = new THREE.Mesh(pool.helmetChinCup, padMat);
    chinCup.position.set(0, 0.056, 0.088);
    headPivot.add(chinCup);
  } else {
    const capDome = new THREE.Mesh(pool.capDome, sleeveMat);
    capDome.position.y = 0.175;
    capDome.castShadow = true;
    headPivot.add(capDome);

    const visor = new THREE.Mesh(pool.capVisor, accentMat);
    visor.position.set(0, 0.185, 0.046);
    headPivot.add(visor);
  }

  // Articulated arms with elbow joints & padded gloves / detailed 2-segment hands
  const buildArm = (xOffset: number, side: 'L' | 'R') => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.51, 0);

    const cap = new THREE.Mesh(pool.shoulderCap, sleeveMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(pool.upperArm, sleeveMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.26, 0);
    shoulder.add(forearmPivot);

    const elbow = new THREE.Mesh(pool.elbowJoint, skinMat);
    forearmPivot.add(elbow);

    const fore = new THREE.Mesh(pool.forearm, skinMat);
    fore.position.y = -0.12;
    fore.castShadow = true;
    forearmPivot.add(fore);

    if (role === 'batsman' || role === 'keeper') {
      addDetailedPaddedGlove(forearmPivot, pool, padMat, accentMat, side, role === 'keeper');
    } else {
      const wrist = new THREE.Mesh(pool.wristBand, accentMat);
      wrist.position.y = -0.22;
      forearmPivot.add(wrist);

      addDetailedBareHand(forearmPivot, pool, skinMat, side, -0.27);
    }

    if (role === 'bowler' && side === 'R') {
      const ballMount = new THREE.Group();
      ballMount.position.set(0, -0.32, 0.032);
      forearmPivot.add(ballMount);
      shoulder.userData.ballMount = ballMount;
    }

    return { shoulder, forearmPivot };
  };

  const leftArm = buildArm(-0.255, 'L');
  const rightArm = buildArm(0.255, 'R');
  torso.add(leftArm.shoulder, rightArm.shoulder);

  let batGroup: THREE.Group | undefined;
  if (role === 'batsman') {
    batGroup = createCricketBat(ctx);
    batGroup.position.set(0, -0.295, 0.042);
    rightArm.forearmPivot.add(batGroup);
  }

  return {
    root,
    bodyPivot,
    torso,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftShinPivot: leftLeg.shinPivot,
    rightShinPivot: rightLeg.shinPivot,
    batGroup,
    ballMount: rightArm.shoulder.userData.ballMount as THREE.Group | undefined,
    kitHandles: {
      jerseyMat,
      sleeveMat,
      accentMat,
      trouserMat,
      helmetMat,
      squadNumber,
      maxAnisotropy: ctx.maxAnisotropy ?? 4,
    },
  };
}

export function updateCricketerKit(
  parts: CharacterParts,
  jerseyHex: number,
  accentHex: number,
  trouserHex: number,
  helmetHex: number,
): void {
  const kh = parts.kitHandles;
  if (!kh) return;
  kh.sleeveMat.color.setHex(jerseyHex);
  kh.trouserMat.color.setHex(trouserHex);
  kh.accentMat.color.setHex(accentHex);
  kh.helmetMat.color.setHex(helmetHex);

  const nextMaps = createJerseyTexture(
    jerseyHex,
    accentHex,
    kh.squadNumber,
    kh.maxAnisotropy,
  );
  const prevMap = kh.jerseyMat.map;
  kh.jerseyMat.map = nextMaps.map;
  kh.jerseyMat.needsUpdate = true;
  if (prevMap && prevMap !== nextMaps.map) {
    prevMap.dispose();
  }
  nextMaps.normalMap.dispose();
}
