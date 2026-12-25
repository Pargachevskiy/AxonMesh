import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { getBbbSubstanceById } from '../data/bbbData';
import { useSimStore } from '../store/useSimStore';
import { createTaperedTubeGeometry } from './neuronGeometries';
import { createTessellatedLatheGeometry } from './tessellation';

/**
 * Feathered 3D volumetric box shader for the bloodstream lumen:
 * fades smoothly to 0 alpha toward every outer face and softens grazing angles
 * so there are zero hard rectangular box edges from any camera angle.
 */
function createFeatheredBloodMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uColor: { value: new Color('#5c0d14') },
      uOpacity: { value: 0.2 },
      uHalfSize: { value: new Vector3(1.55, 1.7, 1.25) },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uHalfSize;
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vec3 n = abs(vLocalPos) / uHalfSize;
        // Extra-wide soft falloff on far left (-X), top/bottom (Y), and front/back (Z)
        float fadeX = vLocalPos.x < 0.0
          ? 1.0 - smoothstep(0.22, 1.0, n.x)
          : 1.0 - smoothstep(0.68, 1.0, n.x);
        float fadeY = 1.0 - smoothstep(0.28, 1.0, n.y);
        float fadeZ = 1.0 - smoothstep(0.25, 1.0, n.z);
        // Soften grazing box faces so sharp box edges never appear
        float facing = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.65);
        float alpha = uOpacity * fadeX * fadeY * fadeZ * (0.35 + 0.65 * facing);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Feathered anatomical slab shader for the BBB endothelial wall, basement membrane,
 * and tight-junction seals: keeps the central functional zone crisp with soft 3D
 * shading while dissolving the outer Y/Z cutaway borders smoothly into transparency.
 */
function createFeatheredSlabMaterial(
  baseHex: string,
  emissiveHex: string,
  emissiveStrength: number,
  opacity: number,
  yOffset = 0,
): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uColor: { value: new Color(baseHex) },
      uEmissive: { value: new Color(emissiveHex) },
      uEmissiveIntensity: { value: emissiveStrength },
      uOpacity: { value: opacity },
      uYOffset: { value: yOffset },
      uCenterY: { value: 0.68 },
      uHalfY: { value: 1.52 },
      uHalfZ: { value: 1.15 },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uEmissive;
      uniform float uEmissiveIntensity;
      uniform float uOpacity;
      uniform float uYOffset;
      uniform float uCenterY;
      uniform float uHalfY;
      uniform float uHalfZ;
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        float gy = vLocalPos.y + uYOffset;
        float ny = abs(gy - uCenterY) / uHalfY;
        float nz = abs(vLocalPos.z) / uHalfZ;

        // Smooth edge feathering along top/bottom (Y) and front/back (Z) cutaway boundaries
        float fadeY = 1.0 - smoothstep(0.58, 1.0, ny);
        float fadeZ = 1.0 - smoothstep(0.55, 1.0, nz);
        float edgeFade = fadeY * fadeZ;

        vec3 N = normalize(vNormalDir);
        vec3 V = normalize(vViewDir);
        vec3 L = normalize(vec3(0.45, 0.7, 0.55));
        float diff = 0.45 + 0.55 * abs(dot(N, L));
        float rim = pow(1.0 - abs(dot(N, V)), 2.2) * 0.28;

        vec3 col = uColor * diff + uEmissive * (uEmissiveIntensity + rim);
        float alpha = uOpacity * edgeFade;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

const MOLECULE_COUNT = 20;
const RBC_COUNT = 14;
const STREAM_LINE_COUNT = 12;
const SUBUNIT_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

const GLUT1_POS: readonly [number, number, number] = [0, 1.5, 0.14];
const LAT1_POS: readonly [number, number, number] = [0, 0.72, 0.14];
const PGP_POS: readonly [number, number, number] = [-0.34, -0.14, 0.14];

interface MoleculeSeed {
  readonly offset: number;
  readonly streamX: number;
  readonly contactY: number;
  readonly laneZ: number;
  readonly speed: number;
}

/** Realistic C2-smooth, PN-triangle tessellated biconcave red blood cell */
function createRbcGeometry(): BufferGeometry {
  const pts: Vector2[] = [
    new Vector2(0.002, 0.018),
    new Vector2(0.045, 0.024),
    new Vector2(0.095, 0.052),
    new Vector2(0.14, 0.056),
    new Vector2(0.165, 0.032),
    new Vector2(0.172, 0.0),
    new Vector2(0.165, -0.032),
    new Vector2(0.14, -0.056),
    new Vector2(0.095, -0.052),
    new Vector2(0.045, -0.024),
    new Vector2(0.002, -0.018),
  ];
  return createTessellatedLatheGeometry(pts, 22, 22, 2);
}

/** Creates a lipid bilayer bead grid on the blood-side and brain-side endothelial faces */
function buildLipidPositions(): readonly [number, number, number][] {
  const positions: [number, number, number][] = [];
  const yCenters = [1.68, 0.7, -0.3];
  for (const cy of yCenters) {
    for (let yi = -3; yi <= 3; yi += 1) {
      const y = cy + yi * 0.115;
      for (let zi = -4; zi <= 4; zi += 1) {
        const z = zi * 0.22;
        // Skip small apertures around GLUT1 and LAT1 gates
        const distGlut = Math.hypot(y - GLUT1_POS[1], z - GLUT1_POS[2]);
        const distLat = Math.hypot(y - LAT1_POS[1], z - LAT1_POS[2]);
        if (distGlut < 0.24 || distLat < 0.24) continue;
        // Blood-facing outer leaflet & brain-facing outer leaflet
        positions.push([-0.3, y, z]);
        positions.push([0.3, y, z]);
      }
    }
  }
  return positions;
}

/** Interlocking claudin/occludin zipper links between endothelial cells */
function buildTightJunctionLinks(): readonly [number, number, number][] {
  const links: [number, number, number][] = [];
  const junctionYs = [1.19, 0.2];
  for (const jy of junctionYs) {
    for (let zi = -8; zi <= 8; zi += 1) {
      const z = zi * 0.125;
      links.push([-0.14, jy + (zi % 2 === 0 ? 0.028 : -0.028), z]);
      links.push([0.0, jy + (zi % 2 === 0 ? -0.028 : 0.028), z]);
      links.push([0.14, jy + (zi % 2 === 0 ? 0.028 : -0.028), z]);
    }
  }
  return links;
}

export function BloodBrainBarrierScene() {
  const selectedBbbSubstance = useSimStore((s) => s.selectedBbbSubstance);
  const showLabels = useSimStore((s) => s.showLabels);
  const substance = getBbbSubstanceById(selectedBbbSubstance);

  const moleculesRef = useRef<InstancedMesh>(null);
  const rbcRef = useRef<InstancedMesh>(null);
  const streamRef = useRef<InstancedMesh>(null);
  const lipidRef = useRef<InstancedMesh>(null);
  const tjRef = useRef<InstancedMesh>(null);

  const glut1GroupRef = useRef<Object3D>(null);
  const lat1GroupRef = useRef<Object3D>(null);
  const pgpGroupRef = useRef<Object3D>(null);
  const glut1MatRef = useRef<MeshStandardMaterial>(null);
  const lat1MatRef = useRef<MeshStandardMaterial>(null);
  const pgpMatRef = useRef<MeshStandardMaterial>(null);
  const pgpWaveMatRef = useRef<MeshStandardMaterial>(null);
  const neuronCoreMatRef = useRef<MeshStandardMaterial>(null);

  const clockRef = useRef(0);
  const dummy = useMemo(() => new Object3D(), []);

  const {
    rbcGeo,
    astroBranches,
    neuronDendrites,
    pericyteArms,
    lipidPositions,
    tjLinks,
    molSeeds,
    rbcSeeds,
    streamSeeds,
    bloodFadeMat,
    endoFadeMats,
    tjBarFadeMats,
    basementFadeMat,
  } = useMemo(() => {
    const rGeo = createRbcGeometry();
    const bFadeMat = createFeatheredBloodMaterial();
    const eFadeMats = [1.68, 0.7, -0.3].map((cy) =>
      createFeatheredSlabMaterial('#0c2d48', '#075985', 0.28, 0.46, cy),
    );
    const tjFadeMats = [1.19, 0.2].map((jy) =>
      createFeatheredSlabMaterial('#f59e0b', '#d97706', 0.85, 0.74, jy),
    );
    const bmFadeMat = createFeatheredSlabMaterial('#d97706', '#92400e', 0.25, 0.3, 0.68);

    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    // Astrocyte body at [1.45, -0.35, -0.38] sending 4 organic flared endfeet processes onto the capillary wall
    const astroOrigin = new Vector3(1.45, -0.35, -0.38);
    const astroTargets = [
      new Vector3(0.56, 1.48, -0.15),
      new Vector3(0.56, 0.92, 0.35),
      new Vector3(0.56, 0.15, -0.3),
      new Vector3(0.56, -0.45, 0.25),
    ];
    const aBranches = astroTargets.map((tgt) => {
      const mid = astroOrigin.clone().lerp(tgt, 0.52);
      mid.y += 0.12;
      mid.z += (tgt.z - astroOrigin.z) * 0.25;
      return createTaperedTubeGeometry(
        new CatmullRomCurve3([astroOrigin, mid, tgt]),
        (t) => {
          // Smooth root flare from astrocyte body + organic endfoot flare onto capillary wall
          const rootFlare = 1 + 0.95 * (1 - smoothstep(0, 0.22, t));
          const footFlare = 1 + 0.85 * smoothstep(0.78, 1, t);
          return 0.038 * rootFlare * footFlare;
        },
        {
          tubularSegments: 22,
          radialSegments: 12,
          capStart: false,
          capEnd: true,
          capRings: 5,
          pnSubdivisions: 2,
        },
      );
    });

    // Target brain neuron at [2.58, 0.78, 0.05] with smoothly flared branching dendrites + outgoing axon
    const nOrigin = new Vector3(2.58, 0.78, 0.05);
    const dendriteTips = [
      new Vector3(1.55, 1.55, 0.22),
      new Vector3(1.48, 0.98, -0.28),
      new Vector3(1.62, 0.35, 0.36),
      new Vector3(2.25, 1.75, -0.18),
      new Vector3(2.38, -0.15, -0.25),
      new Vector3(3.65, 0.75, 0.08), // outgoing axon
    ];
    const nDendrites = dendriteTips.map((tip, idx) => {
      const mid = nOrigin.clone().lerp(tip, 0.5);
      mid.y += idx % 2 === 0 ? 0.12 : -0.08;
      const baseR = idx === 5 ? 0.048 : 0.034;
      return createTaperedTubeGeometry(
        new CatmullRomCurve3([nOrigin, mid, tip]),
        (t) => {
          const somaFlare = 1 + 0.95 * (1 - smoothstep(0, 0.24, t));
          const tipTaper = idx === 5 ? 1 - 0.15 * t : 1 - 0.45 * smoothstep(0.25, 1, t);
          return baseR * somaFlare * tipTaper;
        },
        {
          tubularSegments: 18,
          radialSegments: 12,
          capStart: false,
          capEnd: true,
          capRings: 5,
          pnSubdivisions: 2,
        },
      );
    });

    // Pericyte wrapping capillary basement membrane with smooth organic arms
    const periOrigin = new Vector3(0.42, 0.55, 0.72);
    const pArms = [
      createTaperedTubeGeometry(
        new CatmullRomCurve3([
          periOrigin,
          new Vector3(0.44, 1.05, 0.45),
          new Vector3(0.42, 1.45, -0.1),
        ]),
        (t) => 0.028 * (1 + 0.75 * (1 - smoothstep(0, 0.22, t))) * (1 - 0.35 * t),
        {
          tubularSegments: 18,
          radialSegments: 10,
          capStart: false,
          capEnd: true,
          capRings: 4,
          pnSubdivisions: 2,
        },
      ),
      createTaperedTubeGeometry(
        new CatmullRomCurve3([
          periOrigin,
          new Vector3(0.44, 0.05, 0.55),
          new Vector3(0.42, -0.42, 0.05),
        ]),
        (t) => 0.028 * (1 + 0.75 * (1 - smoothstep(0, 0.22, t))) * (1 - 0.35 * t),
        {
          tubularSegments: 18,
          radialSegments: 10,
          capStart: false,
          capEnd: true,
          capRings: 4,
          pnSubdivisions: 2,
        },
      ),
    ];

    const lPos = buildLipidPositions();
    const tjPos = buildTightJunctionLinks();

    const mSeeds: MoleculeSeed[] = Array.from({ length: MOLECULE_COUNT }, (_, i) => ({
      offset: i / MOLECULE_COUNT,
      streamX: -1.75 + (i % 4) * 0.28,
      contactY: 1.85 - ((i * 7) % 10) * 0.24,
      laneZ: Math.sin(i * 2.1) * 0.52,
      speed: 0.17 + (i % 4) * 0.022,
    }));

    const rSeeds = Array.from({ length: RBC_COUNT }, (_, i) => ({
      x: -1.15 - (i % 4) * 0.52,
      z: Math.cos(i * 1.7) * 0.78,
      offset: i / RBC_COUNT,
      rotSpeed: 0.35 + (i % 3) * 0.22,
    }));

    const sSeeds = Array.from({ length: STREAM_LINE_COUNT }, (_, i) => ({
      x: -0.95 - (i % 5) * 0.45,
      z: Math.sin(i * 2.5) * 0.85,
      offset: i / STREAM_LINE_COUNT,
      speed: 0.38 + (i % 3) * 0.08,
    }));

    return {
      rbcGeo: rGeo,
      astroBranches: aBranches,
      neuronDendrites: nDendrites,
      pericyteArms: pArms,
      lipidPositions: lPos,
      tjLinks: tjPos,
      molSeeds: mSeeds,
      rbcSeeds: rSeeds,
      streamSeeds: sSeeds,
      bloodFadeMat: bFadeMat,
      endoFadeMats: eFadeMats,
      tjBarFadeMats: tjFadeMats,
      basementFadeMat: bmFadeMat,
    };
  }, []);

  // Populate static instanced meshes once with smooth edge scale-feathering
  useEffect(() => {
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    if (lipidRef.current) {
      lipidPositions.forEach(([x, y, z], i) => {
        const ny = Math.abs(y - 0.68) / 1.48;
        const nz = Math.abs(z) / 1.08;
        const edgeScale =
          (1 - 0.65 * smoothstep(0.62, 1.0, ny)) *
          (1 - 0.65 * smoothstep(0.58, 1.0, nz));
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.25, edgeScale));
        dummy.updateMatrix();
        lipidRef.current?.setMatrixAt(i, dummy.matrix);
      });
      lipidRef.current.instanceMatrix.needsUpdate = true;
    }

    if (tjRef.current) {
      tjLinks.forEach(([x, y, z], i) => {
        const nz = Math.abs(z) / 1.1;
        const edgeScale = 1 - 0.72 * smoothstep(0.58, 1.0, nz);
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, i % 2 === 0 ? 0.45 : -0.45);
        dummy.scale.setScalar(Math.max(0.2, edgeScale));
        dummy.updateMatrix();
        tjRef.current?.setMatrixAt(i, dummy.matrix);
      });
      tjRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lipidPositions, tjLinks, dummy]);

  // Dispose procedural geometries & custom feathered shaders on unmount
  useEffect(() => {
    return () => {
      rbcGeo.dispose();
      for (const g of astroBranches) g.dispose();
      for (const g of neuronDendrites) g.dispose();
      for (const g of pericyteArms) g.dispose();
      bloodFadeMat.dispose();
      for (const m of endoFadeMats) m.dispose();
      for (const m of tjBarFadeMats) m.dispose();
      basementFadeMat.dispose();
    };
  }, [
    rbcGeo,
    astroBranches,
    neuronDendrites,
    pericyteArms,
    bloodFadeMat,
    endoFadeMats,
    tjBarFadeMats,
    basementFadeMat,
  ]);

  useFrame((_, delta) => {
    const store = useSimStore.getState();
    if (store.isPlaying) {
      clockRef.current += Math.min(delta, 0.05) * store.timeScale;
    }
    const t = clockRef.current;
    const sub = getBbbSubstanceById(store.selectedBbbSubstance);

    // Highlight & mechanically pulse active transporter / efflux pump
    const glutActive = sub.route === 'glut1';
    const latActive = sub.route === 'lat1';
    const pgpActive = sub.route === 'efflux_pgp';

    if (glut1MatRef.current) {
      glut1MatRef.current.emissiveIntensity = glutActive
        ? 2.0 + Math.sin(t * 5.5) * 0.65
        : 0.32;
    }
    if (glut1GroupRef.current) {
      const s = glutActive ? 1 + Math.sin(t * 5.5) * 0.1 : 1;
      glut1GroupRef.current.scale.set(1, s, s);
    }

    if (lat1MatRef.current) {
      lat1MatRef.current.emissiveIntensity = latActive
        ? 2.0 + Math.sin(t * 5.5) * 0.65
        : 0.32;
    }
    if (lat1GroupRef.current) {
      const s = latActive ? 1 + Math.sin(t * 5.5) * 0.1 : 1;
      lat1GroupRef.current.scale.set(1, s, s);
    }

    if (pgpMatRef.current) {
      pgpMatRef.current.emissiveIntensity = pgpActive
        ? 2.5 + Math.sin(t * 8.5) * 0.9
        : 0.38;
    }
    if (pgpGroupRef.current) {
      const s = pgpActive ? 1 + Math.sin(t * 8.5) * 0.12 : 1;
      pgpGroupRef.current.scale.set(s, s, s);
    }
    if (pgpWaveMatRef.current) {
      pgpWaveMatRef.current.opacity = pgpActive
        ? 0.25 + (0.5 + 0.5 * Math.sin(t * 8.5)) * 0.45
        : 0;
    }
    if (neuronCoreMatRef.current) {
      neuronCoreMatRef.current.emissiveIntensity = sub.passes
        ? 1.55 + Math.sin(t * 4.2) * 0.5
        : 0.35;
    }

    // Animate plasma flow lines drifting down capillary lumen with soft top/bottom fade-in/out
    if (streamRef.current) {
      for (let i = 0; i < STREAM_LINE_COUNT; i += 1) {
        const s = streamSeeds[i];
        if (!s) continue;
        const cycle = (t * s.speed + s.offset) % 1;
        const y = 2.65 - cycle * 4.2;
        const edgeFade = Math.sin(cycle * Math.PI);
        dummy.position.set(s.x, y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, Math.max(0.05, edgeFade), 1);
        dummy.updateMatrix();
        streamRef.current.setMatrixAt(i, dummy.matrix);
      }
      streamRef.current.instanceMatrix.needsUpdate = true;
    }

    // Animate biconcave red blood cells drifting down capillary lumen with smooth entry/exit fade
    if (rbcRef.current) {
      for (let i = 0; i < RBC_COUNT; i += 1) {
        const s = rbcSeeds[i];
        if (!s) continue;
        const cycle = (t * 0.14 + s.offset) % 1;
        const y = 2.65 - cycle * 4.2;
        const endFade = Math.min(1, Math.min(cycle, 1 - cycle) * 6.5);
        dummy.position.set(s.x, y, s.z);
        dummy.rotation.set(t * s.rotSpeed, t * 0.45, 0.35 + i * 0.2);
        dummy.scale.setScalar(1.05 * endFade);
        dummy.updateMatrix();
        rbcRef.current.setMatrixAt(i, dummy.matrix);
      }
      rbcRef.current.instanceMatrix.needsUpdate = true;
    }

    // Animate test substance molecules flowing top-to-bottom PARALLEL to blood cells first,
    // then interacting with the BBB wall according to the substance's physical transport route
    if (moleculesRef.current) {
      for (let i = 0; i < MOLECULE_COUNT; i += 1) {
        const s = molSeeds[i];
        if (!s) continue;
        const p = (t * s.speed + s.offset) % 1;
        const topY = 2.55;
        const bottomY = -1.45;
        let x = s.streamX;
        let y = topY;
        let z = s.laneZ;

        if (sub.route === 'passive_diffusion') {
          // Drift down with blood flow -> gently diffuse across lipid bilayer -> disperse toward neuron
          if (p < 0.35) {
            const u = p / 0.35;
            y = topY + (s.contactY - topY) * u;
            x = s.streamX + (-0.36 - s.streamX) * (u * u);
            z = s.laneZ + Math.sin(u * Math.PI + i) * 0.08;
          } else if (p < 0.62) {
            const u = (p - 0.35) / 0.27;
            x = -0.36 + u * 0.92;
            y = s.contactY - u * 0.22 + Math.sin(u * Math.PI) * 0.05;
            z = s.laneZ;
          } else {
            const u = (p - 0.62) / 0.38;
            x = 0.56 + u * 1.95;
            y = s.contactY - 0.22 + (0.78 - (s.contactY - 0.22)) * u * 0.65;
            z = s.laneZ * (1 - u * 0.5);
          }
        } else if (sub.route === 'glut1' || sub.route === 'lat1') {
          // Flow down capillary parallel to RBCs -> captured by GLUT1/LAT1 gate -> exit into brain
          const gate = sub.route === 'glut1' ? GLUT1_POS : LAT1_POS;
          if (p < 0.42) {
            const u = p / 0.42;
            y = topY + (gate[1] - topY) * u;
            x = s.streamX + (gate[0] - 0.35 - s.streamX) * (u * u);
            z = s.laneZ + (gate[2] - s.laneZ) * u;
          } else if (p < 0.58) {
            const u = (p - 0.42) / 0.16;
            x = -0.35 + u * 0.85;
            y = gate[1];
            z = gate[2];
          } else {
            const u = (p - 0.58) / 0.42;
            x = 0.5 + u * 2.05;
            y = gate[1] + (0.78 - gate[1]) * u * 0.65 + Math.sin(i * 1.7) * 0.3 * u;
            z = gate[2] + (s.laneZ - gate[2]) * u * 0.65;
          }
        } else if (sub.route === 'intranasal_bypass') {
          // Nose-to-brain olfactory nerve bypass: peptides arc OVER the capillary BBB wall directly into brain
          if (p < 0.5) {
            const u = p / 0.5;
            x = -1.75 + u * 2.55;
            y = 1.95 + Math.sin(u * Math.PI) * 0.65;
            z = s.laneZ * 0.55;
          } else {
            const u = (p - 0.5) / 0.5;
            x = 0.8 + u * 1.75;
            y = 1.95 + (0.78 - 1.95) * u + Math.sin(u * Math.PI + i) * 0.12;
            z = s.laneZ * 0.55 * (1 - u * 0.4);
          }
        } else if (sub.route === 'efflux_pgp') {
          // Flow down with blood -> enter membrane at red P-gp pump -> actively ejected back into stream -> carried down
          if (p < 0.48) {
            const u = p / 0.48;
            y = topY + (PGP_POS[1] - topY) * u;
            x = s.streamX + (PGP_POS[0] + 0.14 - s.streamX) * Math.pow(u, 2.2);
            z = s.laneZ + (PGP_POS[2] - s.laneZ) * u;
          } else if (p < 0.68) {
            const u = (p - 0.48) / 0.2;
            x = PGP_POS[0] + 0.14 - u * 1.45;
            y = PGP_POS[1] - u * 0.25 + Math.sin(u * Math.PI) * 0.14;
            z = PGP_POS[2] + s.laneZ * u * 0.6;
          } else {
            const u = (p - 0.68) / 0.32;
            x = PGP_POS[0] - 1.31 - u * 0.35;
            y = PGP_POS[1] - 0.25 + (bottomY - (PGP_POS[1] - 0.25)) * u;
            z = PGP_POS[2] + s.laneZ * 0.6;
          }
        } else {
          // blocked_polar or blocked_size: flow down parallel to RBCs -> brush wall -> bounce back into blood & keep flowing down
          const stopX = sub.route === 'blocked_size' ? -0.6 : -0.44;
          if (p < 0.44) {
            const u = p / 0.44;
            y = topY + (s.contactY - topY) * u;
            x = s.streamX + (stopX - s.streamX) * (u * u);
            z = s.laneZ;
          } else {
            const u = (p - 0.44) / 0.56;
            const bounceOut = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5);
            x = stopX + (s.streamX - 0.25 - stopX) * bounceOut;
            y = s.contactY + (bottomY - s.contactY) * u;
            z = s.laneZ;
          }
        }

        dummy.position.set(x, y, z);
        dummy.rotation.set(t + i, t * 0.7, i * 0.4);
        dummy.scale.setScalar(sub.particleScale);
        dummy.updateMatrix();
        moleculesRef.current.setMatrixAt(i, dummy.matrix);
      }
      moleculesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[0, 0.1, 0]}>
      {/* ===================== BLOODSTREAM LUMEN (LEFT) ===================== */}
      <group>
        {/* Softly feathered capillary lumen volume glow (zero sharp box corners) */}
        <mesh position={[-1.95, 0.68, -0.25]} material={bloodFadeMat}>
          <boxGeometry args={[3.1, 3.4, 2.5]} />
        </mesh>

        {/* Subtle downward plasma flow streaks */}
        <instancedMesh ref={streamRef} args={[undefined, undefined, STREAM_LINE_COUNT]}>
          <cylinderGeometry args={[0.008, 0.008, 0.48, 5]} />
          <meshBasicMaterial color="#f87171" transparent opacity={0.22} depthWrite={false} />
        </instancedMesh>

        {/* Biconcave Red Blood Cells */}
        <instancedMesh ref={rbcRef} args={[rbcGeo, undefined, RBC_COUNT]}>
          <meshStandardMaterial
            color="#b91c1c"
            emissive="#7f1d1d"
            emissiveIntensity={0.42}
            transparent
            opacity={0.72}
            roughness={0.35}
          />
        </instancedMesh>
      </group>

      {/* ===================== BBB ENDOTHELIAL WALL (CENTER) ===================== */}
      <group>
        {/* 3 Stacked Endothelial Cells with nuclei, mitochondria & softly feathered cutaway borders */}
        {[1.68, 0.7, -0.3].map((cy, idx) => (
          <group key={`endo-${idx}`} position={[0, cy, 0]}>
            <mesh material={endoFadeMats[idx]}>
              <boxGeometry args={[0.56, 0.88, 2.3]} />
            </mesh>
            {/* Flattened endothelial nucleus */}
            <mesh position={[0.04, 0, -0.52]} scale={[0.45, 0.85, 1.35]}>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0284c7"
                emissiveIntensity={0.5}
                transparent
                opacity={0.72}
              />
            </mesh>
            {/* Endothelial mitochondrion (powers active transport & P-gp ATPase!) */}
            <mesh position={[-0.06, -0.18, 0.55]} rotation={[0.4, 0.3, 0.2]}>
              <capsuleGeometry args={[0.045, 0.12, 6, 10]} />
              <meshStandardMaterial
                color="#fb923c"
                emissive="#ea580c"
                emissiveIntensity={0.65}
              />
            </mesh>
          </group>
        ))}

        {/* Phospholipid Bilayer Heads (Blood-facing & Brain-facing leaflets) */}
        <instancedMesh
          ref={lipidRef}
          args={[undefined, undefined, lipidPositions.length]}
        >
          <sphereGeometry args={[0.032, 7, 7]} />
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#0284c7"
            emissiveIntensity={0.35}
            transparent
            opacity={0.72}
            roughness={0.3}
          />
        </instancedMesh>

        {/* Tight Junctions: Claudin/Occludin glowing amber zipper seals with feathered outer Z edges */}
        {[1.19, 0.2].map((jy, idx) => (
          <mesh key={`tj-bar-${idx}`} position={[0, jy, 0]} material={tjBarFadeMats[idx]}>
            <boxGeometry args={[0.6, 0.06, 2.3]} />
          </mesh>
        ))}
        <instancedMesh ref={tjRef} args={[undefined, undefined, tjLinks.length]}>
          <capsuleGeometry args={[0.018, 0.08, 4, 6]} />
          <meshStandardMaterial
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </instancedMesh>

        {/* Basement Membrane (collagen sheath on brain side of endothelium, feathered cutaway edges) */}
        <mesh position={[0.37, 0.68, 0]} material={basementFadeMat}>
          <boxGeometry args={[0.07, 3.04, 2.3]} />
        </mesh>

        {/* Pericyte cell hugging the basement membrane */}
        <group>
          <mesh position={[0.42, 0.55, 0.72]} scale={[0.55, 1.0, 1.15]}>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#b45309"
              emissiveIntensity={0.45}
              transparent
              opacity={0.82}
            />
          </mesh>
          {pericyteArms.map((geo, i) => (
            <mesh key={`peri-arm-${i}`} geometry={geo}>
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#b45309"
                emissiveIntensity={0.35}
                transparent
                opacity={0.7}
              />
            </mesh>
          ))}
        </group>

        {/* 6-Subunit GLUT1 Glucose Transporter Gate (Cyan) */}
        <group ref={glut1GroupRef} position={[...GLUT1_POS]}>
          {SUBUNIT_ANGLES.map((ang, i) => (
            <mesh
              key={`glut-sub-${i}`}
              position={[0, Math.cos(ang) * 0.145, Math.sin(ang) * 0.145]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <capsuleGeometry args={[0.048, 0.62, 6, 8]} />
              <meshStandardMaterial
                ref={i === 0 ? glut1MatRef : undefined}
                color="#22d3ee"
                emissive="#06b6d4"
                emissiveIntensity={substance.route === 'glut1' ? 2.1 : 0.42}
                toneMapped={false}
              />
            </mesh>
          ))}
          <mesh position={[-0.33, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.155, 0.022, 8, 20]} />
            <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.1} toneMapped={false} />
          </mesh>
          <mesh position={[0.33, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.155, 0.022, 8, 20]} />
            <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.1} toneMapped={false} />
          </mesh>
        </group>

        {/* 6-Subunit LAT1 Amino Acid / L-DOPA Transporter Gate (Emerald) */}
        <group ref={lat1GroupRef} position={[...LAT1_POS]}>
          {SUBUNIT_ANGLES.map((ang, i) => (
            <mesh
              key={`lat-sub-${i}`}
              position={[0, Math.cos(ang) * 0.145, Math.sin(ang) * 0.145]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <capsuleGeometry args={[0.048, 0.62, 6, 8]} />
              <meshStandardMaterial
                ref={i === 0 ? lat1MatRef : undefined}
                color="#34d399"
                emissive="#10b981"
                emissiveIntensity={substance.route === 'lat1' ? 2.1 : 0.42}
                toneMapped={false}
              />
            </mesh>
          ))}
          <mesh position={[-0.33, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.155, 0.022, 8, 20]} />
            <meshStandardMaterial color="#6ee7b7" emissive="#34d399" emissiveIntensity={1.1} toneMapped={false} />
          </mesh>
          <mesh position={[0.33, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.155, 0.022, 8, 20]} />
            <meshStandardMaterial color="#6ee7b7" emissive="#34d399" emissiveIntensity={1.1} toneMapped={false} />
          </mesh>
        </group>

        {/* V-shaped P-glycoprotein (P-gp) Active Efflux Pump (Red ATP "Bouncer") */}
        <group ref={pgpGroupRef} position={[...PGP_POS]}>
          {/* Upper & lower transmembrane jaws opening toward bloodstream */}
          <mesh position={[0.04, 0.09, 0]} rotation={[0, 0, 0.45]}>
            <capsuleGeometry args={[0.055, 0.28, 6, 10]} />
            <meshStandardMaterial
              ref={pgpMatRef}
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.65}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.04, -0.09, 0]} rotation={[0, 0, -0.45]}>
            <capsuleGeometry args={[0.055, 0.28, 6, 10]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={substance.route === 'efflux_pgp' ? 2.4 : 0.55}
              toneMapped={false}
            />
          </mesh>
          {/* Repulsion ring facing blood */}
          <mesh position={[-0.22, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.24, 0.025, 8, 24]} />
            <meshStandardMaterial
              ref={pgpWaveMatRef}
              color="#fca5a5"
              emissive="#ef4444"
              emissiveIntensity={2.8}
              transparent
              opacity={0}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Star-shaped Astrocyte with Endfeet wrapping the Brain-side of the capillary */}
        <group>
          <mesh position={[1.45, -0.35, -0.38]}>
            <icosahedronGeometry args={[0.22, 1]} />
            <meshStandardMaterial
              color="#7c3aed"
              emissive="#6d28d9"
              emissiveIntensity={0.55}
              transparent
              opacity={0.78}
              roughness={0.3}
            />
          </mesh>
          {astroBranches.map((geo, i) => (
            <mesh key={`astro-br-${i}`} geometry={geo}>
              <meshStandardMaterial
                color="#8b5cf6"
                emissive="#6d28d9"
                emissiveIntensity={0.35}
                transparent
                opacity={0.68}
              />
            </mesh>
          ))}
          {[
            [0.54, 1.48, -0.15],
            [0.54, 0.92, 0.35],
            [0.54, 0.15, -0.3],
            [0.54, -0.45, 0.25],
          ].map(([ax, ay, az], idx) => (
            <mesh key={`astro-foot-${idx}`} position={[ax, ay, az]} scale={[0.28, 0.72, 1.15]}>
              <sphereGeometry args={[0.32, 14, 14]} />
              <meshPhysicalMaterial
                color="#5b21b6"
                emissive="#7c3aed"
                emissiveIntensity={0.32}
                transparent
                opacity={0.4}
                roughness={0.25}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* ===================== BRAIN PARENCHYMA TARGET NEURON (RIGHT) ===================== */}
      <group>
        <group position={[2.58, 0.78, 0.05]}>
          <mesh>
            <sphereGeometry args={[0.42, 24, 24]} />
            <meshPhysicalMaterial
              color="#059669"
              emissive="#10b981"
              emissiveIntensity={substance.passes ? 0.85 : 0.18}
              transparent
              opacity={0.4}
              roughness={0.2}
              clearcoat={0.65}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.19, 16, 16]} />
            <meshStandardMaterial
              ref={neuronCoreMatRef}
              color="#34d399"
              emissive="#34d399"
              emissiveIntensity={substance.passes ? 1.8 : 0.4}
              toneMapped={false}
            />
          </mesh>
        </group>
        {neuronDendrites.map((geo, i) => (
          <mesh key={`n-dend-${i}`} geometry={geo}>
            <meshStandardMaterial
              color="#10b981"
              emissive="#059669"
              emissiveIntensity={substance.passes ? 0.75 : 0.2}
              transparent
              opacity={0.78}
            />
          </mesh>
        ))}
      </group>

      {/* ===================== ANIMATED TEST SUBSTANCE MOLECULES ===================== */}
      <instancedMesh
        ref={moleculesRef}
        args={[undefined, undefined, MOLECULE_COUNT]}
      >
        <dodecahedronGeometry args={[0.095, 0]} />
        <meshStandardMaterial
          color={substance.colorHex}
          emissive={substance.colorHex}
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>

      {/* ===================== CLEAN EDUCATIONAL LABELS ===================== */}
      <Html position={[-1.45, 2.32, 0]} center distanceFactor={6.6} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-xl px-2.5 py-1 text-center text-xs font-medium text-md-on-surface transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="text-md-error">Кровь (капилляр)</div>
          <div className="font-mono text-[10px] text-md-on-surface-variant">Эритроциты · Плазма</div>
        </div>
      </Html>

      <Html position={[0, 2.36, 0]} center distanceFactor={6.6} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-xl px-2.5 py-1 text-center text-xs font-medium text-md-on-surface transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="text-md-warning">ГЭБ · Эндотелий + бислой</div>
          <div className="font-mono text-[10px] text-md-on-surface-variant">
            Плотные контакты · GLUT1 · LAT1 · P-gp
          </div>
        </div>
      </Html>

      <Html position={[1.75, 2.32, 0]} center distanceFactor={6.6} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-xl px-2.5 py-1 text-center text-xs font-medium text-md-on-surface transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="text-md-positive">Мозг (нейрон + астроцит)</div>
          <div className="font-mono text-[10px] text-md-on-surface-variant">
            {substance.passes ? 'Вещество прошло' : 'Защищено от входа'}
          </div>
        </div>
      </Html>

      {/* Compact inline gate tags */}
      <Html position={[0, 1.88, 0.55]} center distanceFactor={6.8} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-medium text-md-primary transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          GLUT1
        </div>
      </Html>

      <Html position={[0, 1.05, 0.55]} center distanceFactor={6.8} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-medium text-md-positive transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          LAT1
        </div>
      </Html>

      <Html position={[-0.68, -0.52, 0.45]} center distanceFactor={6.8} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-medium text-md-error transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Насос P-gp
        </div>
      </Html>

      {substance.route === 'intranasal_bypass' && (
        <Html position={[0.1, 2.75, 0.25]} center distanceFactor={6.8} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
          <div
            className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-full px-3 py-1 font-mono text-[10px] font-medium text-md-primary transition-opacity ${
              showLabels ? 'opacity-100' : 'opacity-0'
            }`}
          >
            ↗ Обход ГЭБ через обонятельный нерв (капли в нос)
          </div>
        </Html>
      )}
    </group>
  );
}
