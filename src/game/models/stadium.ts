import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBoundaryCushionTexture,
  createConcreteTexture,
  createGiantScreenTexture,
  createOutfieldTexture,
  createPitchTextures,
  createSoftGlowTexture,
  GiantScreenRenderState,
  renderGiantScreenCanvas,
} from '../textures';

export interface WicketHandles {
  stumps: THREE.Group[];
  bails: THREE.Mesh[];
}

export interface StadiumBuildResult {
  group: THREE.Group;
  crowdUniforms: { uTime: { value: number } };
  northWickets: WicketHandles;
  southWickets: WicketHandles;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  boundaryRx: number;
  boundaryRz: number;
  boundaryGroup: THREE.Group;
  pitchMat: THREE.MeshStandardMaterial;
  outfieldMat: THREE.MeshPhysicalMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  darkSeatBaseMat: THREE.MeshStandardMaterial;
  floodlightGlowMats: THREE.MeshBasicMaterial[];
  giantScreenMaterial: THREE.MeshStandardMaterial;
  updateGiantScreen: (state: GiantScreenRenderState) => void;
}

function addUv2(geo: THREE.BufferGeometry): void {
  if (geo.attributes.uv && !geo.attributes.uv1) {
    geo.setAttribute('uv1', geo.attributes.uv);
  }
}

export function buildCricketStadium(maxAnisotropy: number): StadiumBuildResult {
  const group = new THREE.Group();
  group.name = 'CricketStadium';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const floodlightGlowMats: THREE.MeshBasicMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const groundRadius = 74;
  const boundaryRx = 60;
  const boundaryRz = 64;

  // 1. Outer Horizon Parkland Apron & Distant Stadium Ring
  const apronGeo = trackGeo(new THREE.RingGeometry(groundRadius - 0.5, 320, 64));
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x204725,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.y = -0.04;
  apron.receiveShadow = false;
  group.add(apron);

  // 2. Detailed Green Cricket Outfield with Turf Normal & Roughness Maps
  const outfieldTex = createOutfieldTexture(groundRadius, maxAnisotropy);
  trackTex(outfieldTex.map);
  trackTex(outfieldTex.roughnessMap);
  trackTex(outfieldTex.normalMap);

  const outfieldGeo = trackGeo(new THREE.CircleGeometry(groundRadius, 72));
  outfieldGeo.rotateX(-Math.PI / 2);
  const outfieldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: outfieldTex.map,
      roughnessMap: outfieldTex.roughnessMap,
      normalMap: outfieldTex.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.25,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0x6bd46e),
    }),
  );
  const outfield = new THREE.Mesh(outfieldGeo, outfieldMat);
  outfield.receiveShadow = true;
  group.add(outfield);

  // 3. Cricket Pitch (22 yards between stumps = 20.12m; total clay strip = 23.2m x 3.05m)
  const pitchWidth = 3.05;
  const pitchLength = 23.2;
  const pitchTex = createPitchTextures(pitchWidth, pitchLength, maxAnisotropy);
  trackTex(pitchTex.map);
  trackTex(pitchTex.roughnessMap);
  trackTex(pitchTex.normalMap);

  const pitchGeo = trackGeo(new THREE.PlaneGeometry(pitchWidth, pitchLength));
  pitchGeo.rotateX(-Math.PI / 2);
  const pitchMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pitchTex.map,
      roughnessMap: pitchTex.roughnessMap,
      normalMap: pitchTex.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.position.y = 0.015;
  pitch.receiveShadow = true;
  group.add(pitch);

  // 4. Three Wickets (Stumps & ZING Bails) at Both Ends (z = -10.06 and z = +10.06)
  const stumpWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xead09d,
      roughness: 0.3,
      metalness: 0.04,
      clearcoat: 0.4,
      clearcoatRoughness: 0.25,
    }),
  );
  const bailWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe69f38,
      emissive: 0x3a1400,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.08,
    }),
  );
  const stumpBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc81e32,
      roughness: 0.3,
      metalness: 0.16,
    }),
  );
  const stumpCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.36,
      metalness: 0.28,
    }),
  );

  const stumpPts = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.021, 0.66),
    new THREE.Vector2(0.023, 0.69),
    new THREE.Vector2(0.014, 0.702),
    new THREE.Vector2(0.021, 0.711),
    new THREE.Vector2(0.0, 0.711),
  ];
  const stumpGeo = trackGeo(new THREE.LatheGeometry(stumpPts, 12));

  const bailPts = [
    new THREE.Vector2(0.008, -0.052),
    new THREE.Vector2(0.013, -0.025),
    new THREE.Vector2(0.016, 0.0),
    new THREE.Vector2(0.013, 0.025),
    new THREE.Vector2(0.008, 0.052),
    new THREE.Vector2(0.0, 0.052),
  ];
  const bailGeo = trackGeo(new THREE.LatheGeometry(bailPts, 10));
  bailGeo.rotateZ(Math.PI / 2);

  const bandGeo = trackGeo(new THREE.CylinderGeometry(0.0222, 0.0222, 0.11, 12));
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.0215, 0.0215, 0.032, 12));

  const buildWicketsAt = (zPos: number): WicketHandles => {
    const wicketSet = new THREE.Group();
    wicketSet.position.set(0, 0.015, zPos);

    const stumps: THREE.Group[] = [];
    const offsets = [-0.114, 0, 0.114];
    offsets.forEach((xOff, idx) => {
      const stumpPivot = new THREE.Group();
      stumpPivot.position.set(xOff, 0, 0);

      const stump = new THREE.Mesh(stumpGeo, stumpWoodMat);
      stump.castShadow = true;
      stumpPivot.add(stump);

      const topCap = new THREE.Mesh(capGeo, stumpCapMat);
      topCap.position.set(0, 0.692, 0);
      stumpPivot.add(topCap);

      if (idx === 1) {
        const band = new THREE.Mesh(bandGeo, stumpBandMat);
        band.position.set(0, 0.42, 0);
        stumpPivot.add(band);
      }
      wicketSet.add(stumpPivot);
      stumps.push(stumpPivot);
    });

    const bailLeft = new THREE.Mesh(bailGeo, bailWoodMat);
    bailLeft.position.set(-0.057, 0.718, 0);
    bailLeft.castShadow = true;
    wicketSet.add(bailLeft);

    const bailRight = new THREE.Mesh(bailGeo, bailWoodMat);
    bailRight.position.set(0.057, 0.718, 0);
    bailRight.castShadow = true;
    wicketSet.add(bailRight);

    group.add(wicketSet);
    return { stumps, bails: [bailLeft, bailRight] };
  };

  const northWickets = buildWicketsAt(-10.06);
  const southWickets = buildWicketsAt(10.06);

  // 5. Boundary Rope & Instanced Boundary Cushions
  const ovalPoints: THREE.Vector3[] = [];
  const segs = 96;
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    ovalPoints.push(
      new THREE.Vector3(
        Math.cos(theta) * boundaryRx,
        0.06,
        Math.sin(theta) * boundaryRz,
      ),
    );
  }
  const boundaryCurve = new THREE.CatmullRomCurve3(ovalPoints, true);
  const ropeGeo = trackGeo(new THREE.TubeGeometry(boundaryCurve, 144, 0.058, 8, true));
  const ropeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6f7f5,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );
  const boundaryGroup = new THREE.Group();
  boundaryGroup.name = 'BoundaryGroup';
  group.add(boundaryGroup);

  const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
  ropeMesh.castShadow = true;
  boundaryGroup.add(ropeMesh);

  const cushionShape = new THREE.Shape();
  cushionShape.moveTo(-0.24, 0);
  cushionShape.lineTo(0.24, 0);
  cushionShape.lineTo(0.14, 0.36);
  cushionShape.lineTo(-0.14, 0.36);
  cushionShape.closePath();

  const cushionGeo = trackGeo(
    new THREE.ExtrudeGeometry(cushionShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  cushionGeo.translate(0, 0, -1.175);

  const cushionTex = trackTex(
    createBoundaryCushionTexture('#0b1e38', '#f59e0b', 'MH CRICKET', maxAnisotropy),
  );
  const cushionMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: cushionTex,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.35,
      clearcoatRoughness: 0.32,
    }),
  );

  const cushionCount = 64;
  const cushionInstanced = new THREE.InstancedMesh(cushionGeo, cushionMat, cushionCount);
  cushionInstanced.castShadow = true;
  cushionInstanced.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cColorA = new THREE.Color(0xffffff);
  const cColorB = new THREE.Color(0xc2edd0);

  for (let i = 0; i < cushionCount; i++) {
    const t = i / cushionCount;
    const theta = t * Math.PI * 2;
    const x = Math.cos(theta) * (boundaryRx + 0.38);
    const z = Math.sin(theta) * (boundaryRz + 0.38);
    dummy.position.set(x, 0.0, z);
    const tx = -Math.sin(theta) * boundaryRx;
    const tz = Math.cos(theta) * boundaryRz;
    dummy.rotation.set(0, Math.atan2(tx, tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cushionInstanced.setMatrixAt(i, dummy.matrix);
    cushionInstanced.setColorAt(i, i % 2 === 0 ? cColorA : cColorB);
  }
  cushionInstanced.instanceMatrix.needsUpdate = true;
  if (cushionInstanced.instanceColor) cushionInstanced.instanceColor.needsUpdate = true;
  cushionInstanced.computeBoundingSphere();
  boundaryGroup.add(cushionInstanced);

  // 6. Dual White Sightscreens behind both ends
  const sightscreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f4,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x233040,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );

  const buildSightscreen = (zPos: number, faceSign: 1 | -1) => {
    const ss = new THREE.Group();
    ss.position.set(0, 0, zPos);

    const screenGeo = trackGeo(new THREE.BoxGeometry(12.6, 4.7, 0.25));
    const screen = new THREE.Mesh(screenGeo, sightscreenMat);
    screen.position.y = 2.6;
    screen.castShadow = true;
    screen.receiveShadow = true;
    ss.add(screen);

    const frameGeo = trackGeo(new THREE.BoxGeometry(12.9, 0.28, 0.38));
    const topBar = new THREE.Mesh(frameGeo, frameMat);
    topBar.position.y = 4.95;
    ss.add(topBar);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.24, 5.05, 0.38));
    for (const px of [-6.25, 0, 6.25]) {
      const post = new THREE.Mesh(postGeo, frameMat);
      post.position.set(px, 2.52, -faceSign * 0.16);
      ss.add(post);
    }
    group.add(ss);
  };

  buildSightscreen(-69.5, 1);
  buildSightscreen(69.5, -1);

  // 7. Multi-Tier Oval Stadium Stands with Concrete Normal/AO Maps, Reflective Press Box & Canopy
  const concreteTex = createConcreteTexture(maxAnisotropy);
  trackTex(concreteTex.map);
  trackTex(concreteTex.normalMap);
  trackTex(concreteTex.aoMap);

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTex.map,
      normalMap: concreteTex.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: concreteTex.aoMap,
      aoMapIntensity: 0.75,
      color: 0x8d97a1,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  const darkSeatBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162b46,
      aoMap: concreteTex.aoMap,
      aoMapIntensity: 0.6,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf0f5,
      roughness: 0.32,
      metalness: 0.42,
      side: THREE.DoubleSide,
    }),
  );
  const fasciaTex = trackTex(
    createBoundaryCushionTexture('#0b1b30', '#ffffff', 'MH CRICKET STADIUM', maxAnisotropy),
  );
  fasciaTex.wrapS = THREE.RepeatWrapping;
  fasciaTex.repeat.set(16, 1);
  const fasciaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: fasciaTex,
      emissive: 0x11223a,
      emissiveIntensity: 0.35,
      roughness: 0.44,
      metalness: 0.14,
    }),
  );

  const standGroup = new THREE.Group();
  standGroup.scale.set(1.0, 1.0, 1.055);
  group.add(standGroup);

  const wallGeo = trackGeo(new THREE.CylinderGeometry(74.2, 74.2, 1.8, 64, 1, true));
  const wall = new THREE.Mesh(wallGeo, fasciaMat);
  wall.position.y = 0.9;
  wall.material.side = THREE.DoubleSide;
  standGroup.add(wall);

  const railGeo = trackGeo(new THREE.TorusGeometry(74.2, 0.08, 6, 64));
  railGeo.rotateX(Math.PI / 2);
  const railMesh = new THREE.Mesh(railGeo, frameMat);
  railMesh.position.y = 1.85;
  standGroup.add(railMesh);

  const lowerTiers = 8;
  for (let i = 0; i < lowerTiers; i++) {
    const rIn = 74.2 + i * 1.85;
    const rOut = rIn + 1.9;
    const y = 1.65 + i * 0.92;
    const stepGeo = trackGeo(new THREE.RingGeometry(rIn, rOut, 64));
    stepGeo.rotateX(-Math.PI / 2);
    addUv2(stepGeo);
    const stepMesh = new THREE.Mesh(stepGeo, i % 2 === 0 ? darkSeatBaseMat : concreteMat);
    stepMesh.position.y = y;
    stepMesh.receiveShadow = true;
    standGroup.add(stepMesh);

    const riserGeo = trackGeo(new THREE.CylinderGeometry(rIn, rIn, 0.92, 64, 1, true));
    addUv2(riserGeo);
    const riserMesh = new THREE.Mesh(riserGeo, concreteMat);
    riserMesh.position.y = y - 0.46;
    riserMesh.material.side = THREE.DoubleSide;
    standGroup.add(riserMesh);
  }

  const midWallGeo = trackGeo(new THREE.CylinderGeometry(89.2, 89.2, 3.2, 64, 1, true));
  const midWall = new THREE.Mesh(midWallGeo, fasciaMat);
  midWall.position.y = 9.8;
  midWall.material.side = THREE.DoubleSide;
  standGroup.add(midWall);

  const upperTiers = 7;
  for (let i = 0; i < upperTiers; i++) {
    const rIn = 89.2 + i * 1.95;
    const rOut = rIn + 2.0;
    const y = 11.4 + i * 1.05;
    const stepGeo = trackGeo(new THREE.RingGeometry(rIn, rOut, 64));
    stepGeo.rotateX(-Math.PI / 2);
    addUv2(stepGeo);
    const stepMesh = new THREE.Mesh(stepGeo, i % 2 === 0 ? darkSeatBaseMat : concreteMat);
    stepMesh.position.y = y;
    standGroup.add(stepMesh);

    const riserGeo = trackGeo(new THREE.CylinderGeometry(rIn, rIn, 1.05, 64, 1, true));
    addUv2(riserGeo);
    const riserMesh = new THREE.Mesh(riserGeo, concreteMat);
    riserMesh.position.y = y - 0.525;
    riserMesh.material.side = THREE.DoubleSide;
    standGroup.add(riserMesh);
  }

  const outerWallGeo = trackGeo(new THREE.CylinderGeometry(103.5, 105.0, 22.5, 64, 1, true));
  addUv2(outerWallGeo);
  const outerWall = new THREE.Mesh(outerWallGeo, concreteMat);
  outerWall.position.y = 11.25;
  outerWall.material.side = THREE.DoubleSide;
  standGroup.add(outerWall);

  const canopyGeo = trackGeo(new THREE.CylinderGeometry(82.5, 105.5, 2.2, 64, 1, true));
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.y = 24.0;
  standGroup.add(canopy);

  const canopyRimGeo = trackGeo(new THREE.TorusGeometry(82.5, 0.44, 8, 64));
  canopyRimGeo.rotateX(Math.PI / 2);
  const canopyRim = new THREE.Mesh(canopyRimGeo, frameMat);
  canopyRim.position.y = 25.1;
  standGroup.add(canopyRim);

  // Grand Pavilion / Media Press Box behind North End with reflective Physical Glass
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16314f,
      roughness: 0.08,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    }),
  );
  const pavilion = new THREE.Group();
  pavilion.position.set(0, 12.2, -96.5);
  const pavBodyGeo = trackGeo(new THREE.BoxGeometry(28, 7.2, 7.5));
  addUv2(pavBodyGeo);
  const pavBody = new THREE.Mesh(pavBodyGeo, concreteMat);
  pavilion.add(pavBody);
  const pavGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 4.2, 0.3)), glassMat);
  pavGlass.position.set(0, 0.6, 3.85);
  pavilion.add(pavGlass);
  const pavRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(31, 0.7, 10)), canopyMat);
  pavRoof.position.set(0, 4.0, 1.0);
  pavilion.add(pavRoof);
  group.add(pavilion);

  // 7B. DUAL SYNCHRONIZED GIANT LED STADIUM SCREENS (North Pavilion & East Grandstand)
  const giantScreenAssets = createGiantScreenTexture(maxAnisotropy);
  trackTex(giantScreenAssets.texture);

  const giantScreenMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      map: giantScreenAssets.texture,
      emissive: 0xffffff,
      emissiveMap: giantScreenAssets.texture,
      emissiveIntensity: 0.92,
      roughness: 0.24,
      metalness: 0.06,
    }),
  );
  const bezelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.35,
      metalness: 0.78,
    }),
  );
  const accentLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  const towerSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9e1e8,
      roughness: 0.32,
      metalness: 0.82,
    }),
  );

  const buildGiantScreenUnit = (
    width: number,
    height: number,
    posX: number,
    posY: number,
    posZ: number,
    rotY: number,
    pitchX: number,
  ) => {
    const unit = new THREE.Group();
    unit.position.set(posX, posY, posZ);
    unit.rotation.set(pitchX, rotY, 0);

    // Steel backing chassis & perimeter LED cabinet
    const backBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width + 1.3, height + 1.3, 1.0)),
      bezelMat,
    );
    backBox.position.z = -0.56;
    backBox.castShadow = true;
    unit.add(backBox);

    // Subtle glowing accent strip framing the jumbo screen
    const topStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width + 1.4, 0.28, 0.2)),
      accentLedMat,
    );
    topStrip.position.set(0, height / 2 + 0.52, 0.02);
    unit.add(topStrip);

    const botStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width + 1.4, 0.28, 0.2)),
      accentLedMat,
    );
    botStrip.position.set(0, -height / 2 - 0.52, 0.02);
    unit.add(botStrip);

    // Structural steel gantry columns descending into terrace concrete footings (stays strictly below roof)
    const legHeight = Math.max(6.2, posY - height / 2 - 4.4);
    const legCenterY = -height / 2 - 0.62 - legHeight / 2;
    const colGeo = trackGeo(new THREE.BoxGeometry(0.72, legHeight, 0.72));
    const footingGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.9, 1.55));
    const colSpanX = width * 0.34;

    for (const px of [-colSpanX, colSpanX]) {
      const col = new THREE.Mesh(colGeo, frameMat);
      col.position.set(px, legCenterY, -0.68);
      col.castShadow = true;
      unit.add(col);

      const footing = new THREE.Mesh(footingGeo, concreteMat);
      footing.position.set(px, -height / 2 - 0.62 - legHeight, -0.68);
      unit.add(footing);
    }

    // Horizontal cross-girder & diagonal steel truss bracing between columns
    const girderGeo = trackGeo(new THREE.BoxGeometry(colSpanX * 2 + 0.7, 0.42, 0.48));
    const topGirder = new THREE.Mesh(girderGeo, frameMat);
    topGirder.position.set(0, -height / 2 - 1.15, -0.68);
    unit.add(topGirder);

    const midGirder = new THREE.Mesh(girderGeo, frameMat);
    midGirder.position.set(0, legCenterY - legHeight * 0.12, -0.68);
    unit.add(midGirder);

    const diagSpan = Math.hypot(colSpanX * 2, legHeight * 0.56);
    const diagAngle = Math.atan2(legHeight * 0.56, colSpanX * 2);
    const diagGeo = trackGeo(new THREE.BoxGeometry(diagSpan, 0.24, 0.24));
    for (const sign of [-1, 1]) {
      const diag = new THREE.Mesh(diagGeo, towerSteelMat);
      diag.position.set(0, legCenterY + 0.35, -0.68);
      diag.rotation.z = sign * diagAngle;
      unit.add(diag);
    }

    // Rear horizontal truss frame & under-canopy suspension struts (never protrudes above canopy)
    const rearBeamGeo = trackGeo(new THREE.BoxGeometry(width * 0.82, 0.38, 0.38));
    for (const ry of [-height * 0.28, height * 0.28]) {
      const rBeam = new THREE.Mesh(rearBeamGeo, towerSteelMat);
      rBeam.position.set(0, ry, -1.28);
      unit.add(rBeam);
    }
    const anchorStrutGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.36, 3.6));
    for (const px of [-colSpanX, colSpanX]) {
      const strut = new THREE.Mesh(anchorStrutGeo, frameMat);
      strut.position.set(px, height * 0.28, -2.6);
      unit.add(strut);
    }

    // Main LED display surface
    const screenPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(width, height)),
      giantScreenMaterial,
    );
    screenPlane.position.z = 0.02;
    unit.add(screenPlane);

    group.add(unit);
  };

  // North Stadium Giant Screen: cleanly inside bowl & below 25.1m canopy roof (top ~22.1m)
  buildGiantScreenUnit(20.6, 9.4, 0, 16.8, -83.8, 0, 0.08);

  const updateGiantScreen = (state: GiantScreenRenderState) => {
    renderGiantScreenCanvas(giantScreenAssets.ctx, giantScreenAssets.texture, state);
  };

  // Initial default scoreboard graphic
  updateGiantScreen({
    mode: 'live',
    animTime: 0,
    battingTeam: 'Royal Strikers',
    bowlingTeam: 'Blue Titans',
    battingShort: 'RST',
    bowlingShort: 'BLU',
    runs: 0,
    wickets: 0,
    oversText: '0.0',
    crrText: '0.00',
    innings: 1,
    targetRuns: null,
    strikerName: 'R. Sharma',
    strikerRuns: 0,
    strikerBalls: 0,
    nonStrikerName: 'V. Kohli',
    nonStrikerRuns: 0,
    nonStrikerBalls: 0,
    bowlerName: 'M. Starc',
    bowlerWickets: 0,
    bowlerRuns: 0,
    bowlerOvers: '0.0',
    lastOutcome: 'MATCH READY',
    softSignal: 'NOT_OUT',
    appealLabel: 'NONE',
  });

  // 8. Instanced Animated 3D Crowd (~2,400 spectators in 1 draw call)
  const torsoBox = new THREE.BoxGeometry(0.42, 0.5, 0.24);
  torsoBox.translate(0, 0.26, 0);
  const headSphere = new THREE.SphereGeometry(0.14, 7, 6);
  headSphere.translate(0, 0.64, 0);
  const leftArmCheer = new THREE.BoxGeometry(0.1, 0.34, 0.1);
  leftArmCheer.rotateZ(0.32);
  leftArmCheer.translate(-0.27, 0.48, 0.04);
  const rightArmCheer = new THREE.BoxGeometry(0.1, 0.34, 0.1);
  rightArmCheer.rotateZ(-0.32);
  rightArmCheer.translate(0.27, 0.48, 0.04);
  const spectatorGeo = trackGeo(
    mergeGeometries([torsoBox, headSphere, leftArmCheer, rightArmCheer])!,
  );
  torsoBox.dispose();
  headSphere.dispose();
  leftArmCheer.dispose();
  rightArmCheer.dispose();

  const crowdUniforms = { uTime: { value: 0 } };
  const crowdMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.02,
    }),
  );
  crowdMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = crowdUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        float cPhase = instanceMatrix[3][0] * 0.19 + instanceMatrix[3][2] * 0.23;
        float bob = max(0.0, sin(uTime * 2.7 + cPhase)) * 0.11;
        transformed.y += bob * smoothstep(0.05, 0.45, position.y);
      #endif
      `,
    );
  };

  const spectatorEntries: { x: number; y: number; z: number; rotY: number; scale: number }[] = [];
  for (let tier = 0; tier < lowerTiers; tier++) {
    const r = 75.15 + tier * 1.85;
    const y = 1.65 + tier * 0.92;
    const countInRing = 164;
    for (let j = 0; j < countInRing; j++) {
      if (j % 14 === 0) continue;
      if (Math.random() > 0.85) continue;
      const theta = (j / countInRing) * Math.PI * 2 + (tier % 2) * 0.015;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r * 1.055;
      spectatorEntries.push({
        x,
        y,
        z,
        rotY: Math.atan2(-x, -z),
        scale: 0.88 + Math.random() * 0.22,
      });
    }
  }
  for (let tier = 0; tier < upperTiers - 1; tier++) {
    const r = 90.2 + tier * 1.95;
    const y = 11.4 + tier * 1.05;
    const countInRing = 180;
    for (let j = 0; j < countInRing; j++) {
      if (j % 16 === 0) continue;
      if (Math.random() > 0.78) continue;
      const theta = (j / countInRing) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r * 1.055;
      spectatorEntries.push({
        x,
        y,
        z,
        rotY: Math.atan2(-x, -z),
        scale: 0.9 + Math.random() * 0.22,
      });
    }
  }

  const crowdInstanced = new THREE.InstancedMesh(
    spectatorGeo,
    crowdMat,
    spectatorEntries.length,
  );
  const crowdPalette = [
    new THREE.Color(0x1b4b8a),
    new THREE.Color(0x2d8a4e),
    new THREE.Color(0xf0b429),
    new THREE.Color(0xf2f4f7),
    new THREE.Color(0xd64545),
    new THREE.Color(0x3a86ff),
    new THREE.Color(0x243b53),
    new THREE.Color(0xf97316),
  ];

  spectatorEntries.forEach((entry, i) => {
    dummy.position.set(entry.x, entry.y, entry.z);
    dummy.rotation.set(0, entry.rotY, 0);
    dummy.scale.set(entry.scale, entry.scale, entry.scale);
    dummy.updateMatrix();
    crowdInstanced.setMatrixAt(i, dummy.matrix);
    crowdInstanced.setColorAt(i, crowdPalette[i % crowdPalette.length]);
  });
  crowdInstanced.instanceMatrix.needsUpdate = true;
  if (crowdInstanced.instanceColor) crowdInstanced.instanceColor.needsUpdate = true;
  crowdInstanced.computeBoundingSphere();
  group.add(crowdInstanced);

  // 9. Four Iconic Stadium Floodlight Towers with Multi-Lamp LED Arrays & Soft Additive Glare
  const ledFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d6,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const glowTex = trackTex(createSoftGlowTexture());

  const plinthGeo = trackGeo(new THREE.CylinderGeometry(2.4, 3.0, 3.0, 8));
  const mastGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.85, 44, 8));
  const collarRingGeo = trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 0.7, 10));
  const neckGeo = trackGeo(new THREE.BoxGeometry(2.8, 1.4, 2.8));
  const headFrameGeo = trackGeo(new THREE.BoxGeometry(11.8, 6.4, 0.9));
  const ledPanelGeo = trackGeo(new THREE.PlaneGeometry(10.6, 5.4));
  const haloPlaneGeo = trackGeo(new THREE.PlaneGeometry(24, 15));
  const barVGeo = trackGeo(new THREE.BoxGeometry(0.28, 5.8, 1.05));
  const barHGeo = trackGeo(new THREE.BoxGeometry(11.4, 0.28, 1.05));

  const towerAngles = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75,
  ];
  towerAngles.forEach((ang) => {
    const tower = new THREE.Group();
    const tx = Math.cos(ang) * 106;
    const tz = Math.sin(ang) * 112;
    tower.position.set(tx, 0, tz);
    tower.lookAt(0, 0, 0);

    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.y = 1.5;
    tower.add(plinth);

    const mast = new THREE.Mesh(mastGeo, towerSteelMat);
    mast.position.y = 24;
    tower.add(mast);

    const midCollar = new THREE.Mesh(collarRingGeo, frameMat);
    midCollar.position.y = 28;
    tower.add(midCollar);

    const neck = new THREE.Mesh(neckGeo, frameMat);
    neck.position.y = 46;
    tower.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 47.8, 0.5);
    headPivot.rotation.x = 0.38;
    tower.add(headPivot);

    const headFrame = new THREE.Mesh(headFrameGeo, frameMat);
    headPivot.add(headFrame);

    const ledPanel = new THREE.Mesh(ledPanelGeo, ledFaceMat);
    ledPanel.position.z = 0.48;
    headPivot.add(ledPanel);

    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    floodlightGlowMats.push(haloMat);
    const halo = new THREE.Mesh(haloPlaneGeo, haloMat);
    halo.position.z = 0.65;
    headPivot.add(halo);

    const hBar = new THREE.Mesh(barHGeo, frameMat);
    hBar.position.z = 0.2;
    headPivot.add(hBar);

    for (const bx of [-2.8, 0, 2.8]) {
      const vBar = new THREE.Mesh(barVGeo, frameMat);
      vBar.position.set(bx, 0, 0.2);
      headPivot.add(vBar);
    }

    group.add(tower);
  });

  return {
    group,
    crowdUniforms,
    northWickets,
    southWickets,
    geometries,
    materials,
    textures,
    boundaryRx,
    boundaryRz,
    boundaryGroup,
    pitchMat,
    outfieldMat,
    concreteMat,
    darkSeatBaseMat,
    floodlightGlowMats,
    giantScreenMaterial,
    updateGiantScreen,
  };
}
