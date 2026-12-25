import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Quaternion,
  Vector3,
} from 'three';
import { getNeurotransmitterById } from '../data/neurotransmitters';
import type { ProbeEntityId } from '../data/probeEntities';
import { getLessonById } from '../data/tutorialLessons';
import type { TutorialStepId } from '../sim/types';
import { useSimStore } from '../store/useSimStore';
import { ION_COLORS, STRUCTURE_COLORS } from '../ui/palette';
import {
  createBoutonGeometry,
  createCappedTubeGeometry,
  createDendriticArborGeometries,
  createMushroomSpineGeometry,
  createMyelinSheathGeometry,
  createOrganicSpineBranchGeometry,
  createTaperedTubeGeometry,
} from './neuronGeometries';

const NEUROTRANSMITTER_COUNT = 28;
const MODULATOR_COUNT = 16;
const ADENOSINE_COUNT = 12;
const NEIGHBOR_CLEFT_NT_PER_SYNAPSE = 4;

interface UpstreamNeighborSpec {
  readonly spineCurve: CatmullRomCurve3;
  readonly spineHeadPos: Vector3;
  readonly boutonPos: Vector3;
  readonly boutonFacePos: Vector3;
  readonly boutonQuat: Quaternion;
  readonly boutonScale: number;
  readonly somaPos: Vector3;
  readonly axonCurve: CatmullRomCurve3;
  readonly axonGeo: BufferGeometry;
  readonly stubDendrites: BufferGeometry[];
  readonly period: number;
  readonly phaseOffset: number;
}

interface ReceptorSpec {
  readonly pos: [number, number, number];
  readonly kind: 'AMPA' | 'NMDA';
}

const POSTSYNAPTIC_RECEPTORS: readonly ReceptorSpec[] = [
  { pos: [0.43, 0.99, 0.0], kind: 'AMPA' },
  { pos: [0.43, 0.82, 0.23], kind: 'NMDA' },
  { pos: [0.43, 0.82, -0.23], kind: 'AMPA' },
  { pos: [0.43, 0.54, 0.17], kind: 'AMPA' },
  { pos: [0.43, 0.54, -0.17], kind: 'NMDA' },
];

const VESICLE_OFFSETS: readonly { pos: [number, number, number]; docked: boolean }[] = [
  { pos: [-0.74, 0.86, 0.12], docked: false },
  { pos: [-0.7, 0.56, -0.13], docked: false },
  { pos: [-0.54, 0.8, 0.14], docked: true },
  { pos: [-0.54, 0.54, 0.1], docked: true },
  { pos: [-0.72, 0.74, -0.15], docked: false },
  { pos: [-0.52, 0.88, -0.06], docked: true },
  { pos: [-0.52, 0.65, -0.12], docked: true },
];

const REUPTAKE_PUMP_POSITIONS: readonly {
  pos: [number, number, number];
  rotZ: number;
}[] = [
  { pos: [-0.58, 1.13, 0.0], rotZ: 0 },
  { pos: [-0.58, 0.27, 0.0], rotZ: Math.PI },
];

const ADENOSINE_RECEPTOR_POSITIONS: readonly [number, number, number][] = [
  [-0.78, 1.09, 0.15],
  [-0.78, 0.31, 0.15],
  [-0.92, 0.7, 0.28],
];

const CA_CHANNEL_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const RANVIER_CHANNEL_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const SUBUNIT_ANGLES = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

interface StepLabelSpec {
  readonly position: [number, number, number];
  readonly title: string;
  readonly subtitle: string;
  readonly accent: 'cyan' | 'amber' | 'emerald' | 'violet';
}

const STEP_LABELS: Readonly<Record<TutorialStepId, readonly StepLabelSpec[]>> = {
  1: [
    {
      position: [-4.15, 1.92, 0],
      title: 'Нейрон 1 (Сома)',
      subtitle: 'Мембрана держит −70 mV (покой)',
      accent: 'cyan',
    },
  ],
  2: [
    {
      position: [-2.05, 1.68, 0],
      title: 'Аксон 1 + миелин',
      subtitle: 'Импульс прыгает по перехватам Ранвье',
      accent: 'cyan',
    },
  ],
  3: [
    {
      position: [-0.62, 1.68, 0],
      title: 'Терминаль и каналы Ca²⁺',
      subtitle: 'Кальций запускает выброс везикул',
      accent: 'amber',
    },
  ],
  4: [
    {
      position: [0, 1.72, 0],
      title: 'Синаптическая щель (~20 нм)',
      subtitle: 'Химическая прослойка (вычисление и знак +/−)',
      accent: 'amber',
    },
  ],
  5: [
    {
      position: [0.58, 1.68, 0],
      title: 'Рецепторы AMPA и NMDA',
      subtitle: '4-субъединичные каналы (блок Mg²⁺)',
      accent: 'emerald',
    },
  ],
  6: [
    {
      position: [-1.1, 1.88, 0],
      title: 'Насосы Reuptake',
      subtitle: 'Затягивают медиатор обратно (сброс)',
      accent: 'violet',
    },
    {
      position: [2.2, 1.62, 0],
      title: 'Дендрит 2 → Сома 2',
      subtitle: 'Ответный импульс (EPSP)',
      accent: 'emerald',
    },
  ],
};

interface ParticleSeed {
  readonly startY: number;
  readonly startZ: number;
  readonly targetIdx: number;
  readonly pumpIdx: number;
  readonly phaseOffset: number;
  readonly speed: number;
}

function SceneLabel({
  position,
  title,
  subtitle,
  accent,
  visible = true,
}: StepLabelSpec & { readonly visible?: boolean }) {
  const dotClass =
    accent === 'cyan'
      ? 'bg-[#22d3ee]'
      : accent === 'amber'
        ? 'bg-[#f59e0b]'
        : accent === 'violet'
          ? 'bg-[#e879f9]'
          : 'bg-[#34d399]';

  return (
    <Html position={position} center distanceFactor={10.5} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
      <div
        className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition-opacity duration-200 ${
          visible && title ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-md-on-surface">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          <span>{title}</span>
        </div>
        <div className="mt-0.5 font-mono text-[9.5px] text-md-on-surface-variant">
          {subtitle}
        </div>
      </div>
    </Html>
  );
}

export function TwoNeuronSynapse() {
  const showLabels = useSimStore((s) => s.showLabels);
  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const caffeineActive = useSimStore((s) => s.caffeineActive);
  const selectedEntityId = useSimStore((s) => s.selectedEntityId);
  const selectEntity = useSimStore((s) => s.selectEntity);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const probeHandlers = (id: ProbeEntityId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 4) return;
      e.stopPropagation();
      selectEntity(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = 'auto';
    },
  });

  const lesson = getLessonById(tutorialStep);
  const ntEntry = getNeurotransmitterById(neurotransmitter);
  const isBiochem = activeModule === 'biochemistry';
  const showThirdAxon = isBiochem && ntEntry.usesThirdAxon;
  const showAdenosine = isBiochem && neurotransmitter === 'adenosine';

  const soma1MatRef = useRef<MeshStandardMaterial>(null);
  const soma2MatRef = useRef<MeshStandardMaterial>(null);
  const terminalMatRef = useRef<MeshStandardMaterial>(null);
  const caChannelMatRef = useRef<MeshStandardMaterial>(null);
  const pulse1MeshRef = useRef<Mesh>(null);
  const pulse1LightRef = useRef<PointLight>(null);
  const pulse2MeshRef = useRef<Mesh>(null);
  const pulse2LightRef = useRef<PointLight>(null);
  const nodeChannelMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const receptorMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const reuptakeMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const focusRingRef = useRef<Group>(null);
  const neurotransmittersRef = useRef<InstancedMesh>(null);
  const ntMatRef = useRef<MeshStandardMaterial>(null);
  const gabaShieldMatRef = useRef<MeshStandardMaterial>(null);
  const mgPlugRefs = useRef<(Mesh | null)[]>([]);
  const modulatorsRef = useRef<InstancedMesh>(null);
  const adenosineRef = useRef<InstancedMesh>(null);
  const neighborClockRef = useRef(0);
  const neighborSomaMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const neighborBoutonMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const neighborPulsesRef = useRef<InstancedMesh>(null);
  const neighborCleftNtsRef = useRef<InstancedMesh>(null);
  const neighborEpspsRef = useRef<InstancedMesh>(null);

  const dummy = useMemo(() => new Object3D(), []);
  const tmpColor = useMemo(() => new Color(), []);

  const {
    axon1Curve,
    axon1Geo,
    axon1MicrotubuleA,
    axon1MicrotubuleB,
    dendrite2Curve,
    dendrite2Geo,
    dendrite2SideBranches,
    upstreamNeighbors,
    axon2Curve,
    axon2Geo,
    modulatorAxonGeo,
    dendrites1Arbor,
    boutonGeo,
    mushroomSpineGeo,
    myelinSheathGeo,
    myelin1Positions,
    ranvierNodePositions,
    myelin2Positions,
    particleSeeds,
  } = useMemo(() => {
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    // Axon 1: starts inside Soma 1 hillock (-3.55), arrives strictly horizontal at Bouton neck (-1.28, 0.7, 0)
    const a1Curve = new CatmullRomCurve3([
      new Vector3(-3.55, 0.7, 0),
      new Vector3(-2.65, 0.79, 0.06),
      new Vector3(-1.68, 0.7, 0),
      new Vector3(-1.28, 0.7, 0),
    ]);

    const a1TubeA = new CatmullRomCurve3([
      new Vector3(-3.5, 0.724, 0.02),
      new Vector3(-2.65, 0.814, 0.08),
      new Vector3(-1.68, 0.722, 0.02),
      new Vector3(-1.28, 0.72, 0.02),
    ]);
    const a1TubeB = new CatmullRomCurve3([
      new Vector3(-3.5, 0.676, -0.02),
      new Vector3(-2.65, 0.766, 0.04),
      new Vector3(-1.68, 0.678, -0.02),
      new Vector3(-1.28, 0.68, -0.02),
    ]);

    // Dendrite 2: starts strictly horizontal flush with Mushroom Spine neck (1.30, 0.7, 0, r=0.078)
    // and flows smoothly into Soma 2 hillock (3.38, 0.7, 0)
    const d2Curve = new CatmullRomCurve3([
      new Vector3(1.3, 0.7, 0),
      new Vector3(1.64, 0.7, 0),
      new Vector3(2.26, 0.74, -0.04),
      new Vector3(2.86, 0.67, 0.03),
      new Vector3(3.38, 0.7, 0),
    ]);

    // Organic single-mesh dendritic spines anchored directly on d2Curve (flared root + smooth mushroom head),
    // each paired with 1 upstream presynaptic neighbor neuron delivering synaptic input across a cleft
    const d2SideSpecs: {
      u: number;
      offset: [number, number, number];
      shaft: number;
      head: number;
      somaOffset: [number, number, number];
      period: number;
      phaseOffset: number;
    }[] = [
      {
        u: 0.19,
        offset: [-0.08, 0.46, 0.18],
        shaft: 0.03,
        head: 0.064,
        somaOffset: [-0.15, 1.48, 0.85],
        period: 2.7,
        phaseOffset: 0.08,
      },
      {
        u: 0.44,
        offset: [-0.08, -0.46, -0.24],
        shaft: 0.03,
        head: 0.062,
        somaOffset: [0.05, -1.42, -1.05],
        period: 3.15,
        phaseOffset: 0.42,
      },
      {
        u: 0.68,
        offset: [-0.06, 0.44, -0.2],
        shaft: 0.03,
        head: 0.062,
        somaOffset: [0.22, 1.45, -1.02],
        period: 2.9,
        phaseOffset: 0.71,
      },
      {
        u: 0.34,
        offset: [0.02, 0.22, 0.14],
        shaft: 0.024,
        head: 0.052,
        somaOffset: [0.45, 1.05, 1.25],
        period: 3.45,
        phaseOffset: 0.25,
      },
      {
        u: 0.56,
        offset: [0.03, -0.2, 0.18],
        shaft: 0.024,
        head: 0.05,
        somaOffset: [0.38, -1.18, 1.12],
        period: 3.0,
        phaseOffset: 0.88,
      },
    ];

    const upVec = new Vector3(0, 1, 0);
    const d2SideBranches: BufferGeometry[] = [];
    const upstreamNeighbors: UpstreamNeighborSpec[] = [];

    for (let sIdx = 0; sIdx < d2SideSpecs.length; sIdx += 1) {
      const spec = d2SideSpecs[sIdx]!;
      const a = d2Curve.getPointAt(spec.u);
      const b = new Vector3(
        a.x + spec.offset[0],
        a.y + spec.offset[1],
        a.z + spec.offset[2],
      );
      const mid = a.clone().lerp(b, 0.52);
      mid.y += spec.offset[1] > 0 ? 0.03 : -0.03;
      const spineCurve = new CatmullRomCurve3([a, mid, b]);
      d2SideBranches.push(
        createOrganicSpineBranchGeometry(spineCurve, spec.shaft, spec.head),
      );

      // Outward direction from spine head into the mini synaptic cleft
      const spineDir = b.clone().sub(mid).normalize();
      const boutonScale = 0.27;
      const cleftGap = 0.11;
      // Bouton local active zone sits at +0.362*scale, neck sits at -0.58*scale (radius 0.085*scale)
      const boutonFacePos = b.clone().addScaledVector(spineDir, spec.head + cleftGap);
      const boutonPos = boutonFacePos
        .clone()
        .addScaledVector(spineDir, 0.362 * boutonScale);
      const neckPos = boutonPos
        .clone()
        .addScaledVector(spineDir, 0.58 * boutonScale);
      const boutonQuat = new Quaternion().setFromUnitVectors(
        upVec,
        spineDir.clone().negate(),
      );

      const somaPos = new Vector3(
        b.x + spec.somaOffset[0],
        b.y + spec.somaOffset[1],
        b.z + spec.somaOffset[2],
      );
      const leadIn = neckPos.clone().addScaledVector(spineDir, 0.24);
      const axonMid = somaPos.clone().lerp(leadIn, 0.5);
      axonMid.x += sIdx % 2 === 0 ? 0.14 : -0.14;
      axonMid.z += sIdx % 2 === 0 ? 0.08 : -0.08;

      const nAxonCurve = new CatmullRomCurve3([somaPos, axonMid, leadIn, neckPos]);
      const neckRadius = 0.085 * boutonScale;
      const nAxonGeo = createTaperedTubeGeometry(
        nAxonCurve,
        (t) => {
          // Smooth axon hillock flare leaving the upstream neighbor soma, flush at mini-bouton neck
          const hillock = 1 + 1.25 * (1 - smoothstep(0, 0.18, t));
          return neckRadius * hillock;
        },
        {
          tubularSegments: 26,
          radialSegments: 12,
          capStart: false,
          capEnd: false,
          pnSubdivisions: 1,
        },
      );

      // 3 compact receiving dendrites radiating away from the synapse on each upstream neighbor soma
      const awayDir = somaPos.clone().sub(b).normalize();
      const orthoA = new Vector3(-awayDir.z, 0.35, awayDir.x).normalize();
      const orthoB = awayDir.clone().cross(orthoA).normalize();
      const stubDirs = [
        awayDir.clone().addScaledVector(orthoA, 0.65).normalize(),
        awayDir.clone().addScaledVector(orthoA, -0.55).addScaledVector(orthoB, 0.5).normalize(),
        awayDir.clone().addScaledVector(orthoB, -0.7).normalize(),
      ];
      const stubDendrites = stubDirs.map((dir) => {
        const tip = somaPos.clone().addScaledVector(dir, 0.52);
        const stubMid = somaPos
          .clone()
          .addScaledVector(dir, 0.27)
          .addScaledVector(orthoA, 0.04);
        return createTaperedTubeGeometry(
          new CatmullRomCurve3([somaPos, stubMid, tip]),
          (t) => 0.018 * (1 + 0.9 * (1 - smoothstep(0, 0.25, t))) * (1 - 0.5 * t),
          {
            tubularSegments: 10,
            radialSegments: 8,
            capStart: false,
            capEnd: true,
            capRings: 4,
            pnSubdivisions: 1,
          },
        );
      });

      upstreamNeighbors.push({
        spineCurve,
        spineHeadPos: b,
        boutonPos,
        boutonFacePos,
        boutonQuat,
        boutonScale,
        somaPos,
        axonCurve: nAxonCurve,
        axonGeo: nAxonGeo,
        stubDendrites,
        period: spec.period,
        phaseOffset: spec.phaseOffset,
      });
    }

    const a2Curve = new CatmullRomCurve3([
      new Vector3(4.62, 0.7, 0),
      new Vector3(5.55, 0.76, -0.04),
      new Vector3(6.65, 0.66, 0.04),
    ]);

    // 3rd Modulatory Axon: arrives strictly vertical flush with scaled Bouton neck (0, 2.537, -0.08, r=0.0612)
    const modCurve = new CatmullRomCurve3([
      new Vector3(0.0, 3.65, -0.4),
      new Vector3(0.02, 3.05, -0.18),
      new Vector3(0.0, 2.76, -0.08),
      new Vector3(0.0, 2.537, -0.08),
    ]);

    const a1Geo = createTaperedTubeGeometry(
      a1Curve,
      (t) => {
        // Smooth axon hillock flare out of Soma 1, exact 0.085 flush with Bouton neck
        const hillock = 1 + 1.15 * (1 - smoothstep(0, 0.16, t));
        return 0.085 * hillock;
      },
      {
        tubularSegments: 42,
        radialSegments: 20,
        capStart: false,
        capEnd: false,
        pnSubdivisions: 2,
      },
    );
    const a1MicroA = createCappedTubeGeometry(a1TubeA, 32, 0.013, 6);
    const a1MicroB = createCappedTubeGeometry(a1TubeB, 32, 0.013, 6);

    const d2Geo = createTaperedTubeGeometry(
      d2Curve,
      (t) => {
        // Exact 0.078 flush with Mushroom Spine neck at t=0, smooth hillock flare into Soma 2 at t=1
        const somaFlare = 1 + 1.15 * smoothstep(0.84, 1, t);
        const midSlim = 1 - 0.06 * Math.sin(smoothstep(0.12, 0.82, t) * Math.PI);
        return 0.078 * midSlim * somaFlare;
      },
      {
        tubularSegments: 42,
        radialSegments: 20,
        capStart: false,
        capEnd: false,
        pnSubdivisions: 2,
      },
    );

    const a2Geo = createTaperedTubeGeometry(
      a2Curve,
      (t) => {
        const hillock = 1 + 1.1 * (1 - smoothstep(0, 0.18, t));
        return 0.082 * hillock;
      },
      {
        tubularSegments: 32,
        radialSegments: 18,
        capStart: false,
        capEnd: true,
        capRings: 6,
        pnSubdivisions: 2,
      },
    );

    const modGeo = createTaperedTubeGeometry(
      modCurve,
      () => 0.0612,
      {
        tubularSegments: 24,
        radialSegments: 16,
        capStart: true,
        capEnd: false,
        capRings: 5,
        pnSubdivisions: 2,
      },
    );

    const d1Arbor = createDendriticArborGeometries([-4.15, 0.7, 0], -1);

    const bGeo = createBoutonGeometry();
    const sGeo = createMushroomSpineGeometry();
    const mGeo = createMyelinSheathGeometry(0.18, 0.27);

    const m1Ts = [0.22, 0.5, 0.78];
    const m1Pos = m1Ts.map((t) => ({
      point: a1Curve.getPoint(t),
      tangent: a1Curve.getTangent(t),
    }));
    const nodeTs = [0.36, 0.64];
    const nodePos = nodeTs.map((t) => ({
      t,
      point: a1Curve.getPoint(t),
      tangent: a1Curve.getTangent(t),
    }));

    const m2Ts = [0.32, 0.74];
    const m2Pos = m2Ts.map((t) => ({
      point: a2Curve.getPoint(t),
      tangent: a2Curve.getTangent(t),
    }));

    const seeds: ParticleSeed[] = Array.from(
      { length: NEUROTRANSMITTER_COUNT },
      (_, idx) => ({
        startY: 0.7 + Math.sin(idx * 2.1) * 0.24,
        startZ: Math.cos(idx * 1.7) * 0.24,
        targetIdx: idx % POSTSYNAPTIC_RECEPTORS.length,
        pumpIdx: idx % REUPTAKE_PUMP_POSITIONS.length,
        phaseOffset: (idx / NEUROTRANSMITTER_COUNT) * Math.PI * 2,
        speed: 0.82 + (idx % 5) * 0.11,
      }),
    );

    return {
      axon1Curve: a1Curve,
      axon1Geo: a1Geo,
      axon1MicrotubuleA: a1MicroA,
      axon1MicrotubuleB: a1MicroB,
      dendrite2Curve: d2Curve,
      dendrite2Geo: d2Geo,
      dendrite2SideBranches: d2SideBranches,
      upstreamNeighbors: upstreamNeighbors,
      axon2Curve: a2Curve,
      axon2Geo: a2Geo,
      modulatorAxonGeo: modGeo,
      dendrites1Arbor: d1Arbor,
      boutonGeo: bGeo,
      mushroomSpineGeo: sGeo,
      myelinSheathGeo: mGeo,
      myelin1Positions: m1Pos,
      ranvierNodePositions: nodePos,
      myelin2Positions: m2Pos,
      particleSeeds: seeds,
    };
  }, []);

  useEffect(() => {
    return () => {
      axon1Geo.dispose();
      axon1MicrotubuleA.dispose();
      axon1MicrotubuleB.dispose();
      dendrite2Geo.dispose();
      for (const g of dendrite2SideBranches) g.dispose();
      for (const n of upstreamNeighbors) {
        n.axonGeo.dispose();
        for (const s of n.stubDendrites) s.dispose();
      }
      axon2Geo.dispose();
      modulatorAxonGeo.dispose();
      for (const g of dendrites1Arbor.primary) g.dispose();
      for (const g of dendrites1Arbor.secondary) g.dispose();
      boutonGeo.dispose();
      mushroomSpineGeo.dispose();
      myelinSheathGeo.dispose();
    };
  }, [
    axon1Geo,
    axon1MicrotubuleA,
    axon1MicrotubuleB,
    dendrite2Geo,
    dendrite2SideBranches,
    upstreamNeighbors,
    axon2Geo,
    modulatorAxonGeo,
    dendrites1Arbor,
    boutonGeo,
    mushroomSpineGeo,
    myelinSheathGeo,
  ]);

  useFrame((clockState, delta) => {
    const dtMs = Math.min(delta * 1000, 50);
    const store = useSimStore.getState();

    if (store.isPlaying) {
      store.advanceSimulation(dtMs);
      neighborClockRef.current += (dtMs / 1000) * store.timeScale;
    }

    // Animate the 5 upstream presynaptic neighbor neurons feeding Dendrite 2's spines
    // Direction: Upstream Soma -> Neighbor Axon (AP) -> Mini Bouton -> Cleft NT -> Spine Head -> EPSP down Spine into Dendrite 2
    const nTime = neighborClockRef.current;
    for (let i = 0; i < upstreamNeighbors.length; i += 1) {
      const nb = upstreamNeighbors[i]!;
      const p = ((nTime / nb.period) + nb.phaseOffset) % 1;

      // 1. Upstream neighbor soma depolarization flash (p in 0.0 .. 0.16)
      const somaMat = neighborSomaMatRefs.current[i];
      if (somaMat) {
        const somaFlash = p < 0.16 ? Math.sin((p / 0.16) * Math.PI) : 0;
        somaMat.emissiveIntensity = 0.55 + somaFlash * 2.4;
      }

      // 2. Action potential orb traveling down upstream axon toward the dendritic spine (p in 0.08 .. 0.56)
      if (neighborPulsesRef.current) {
        if (p >= 0.08 && p <= 0.56) {
          const u = (p - 0.08) / 0.48;
          const pt = nb.axonCurve.getPointAt(u);
          dummy.position.copy(pt);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.45);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        neighborPulsesRef.current.setMatrixAt(i, dummy.matrix);
      }

      // 3. Presynaptic mini-bouton activation + neurotransmitter puff crossing the mini cleft (p in 0.52 .. 0.78)
      const boutonMat = neighborBoutonMatRefs.current[i];
      const cleftActive = p >= 0.52 && p <= 0.78;
      if (boutonMat) {
        const bFlash = cleftActive ? Math.sin(((p - 0.52) / 0.26) * Math.PI) : 0;
        boutonMat.emissiveIntensity = 0.3 + bFlash * 1.9;
      }

      if (neighborCleftNtsRef.current) {
        for (let k = 0; k < NEIGHBOR_CLEFT_NT_PER_SYNAPSE; k += 1) {
          const instIdx = i * NEIGHBOR_CLEFT_NT_PER_SYNAPSE + k;
          if (cleftActive) {
            const u = Math.min(1, ((p - 0.52) / 0.26) * (0.85 + k * 0.09));
            const angle = k * 1.57 + i * 1.1;
            const spread = 0.028 * Math.sin(u * Math.PI);
            dummy.position.lerpVectors(nb.boutonFacePos, nb.spineHeadPos, u);
            dummy.position.x += Math.cos(angle) * spread;
            dummy.position.y += Math.sin(angle) * spread;
            dummy.position.z += Math.cos(angle * 1.3) * spread;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(0.6 + Math.sin(u * Math.PI) * 0.55);
          } else {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.0001);
          }
          dummy.updateMatrix();
          neighborCleftNtsRef.current.setMatrixAt(instIdx, dummy.matrix);
        }
      }

      // 4. Local postsynaptic EPSP wave flowing DOWN the dendritic spine into Dendrite 2 (p in 0.72 .. 0.96)
      if (neighborEpspsRef.current) {
        if (p >= 0.72 && p <= 0.96) {
          const u = (p - 0.72) / 0.24;
          // 1 - u travels from spine head (t=1) down into Dendrite 2 shaft (t=0)
          const pt = nb.spineCurve.getPointAt(Math.max(0, 1 - u));
          dummy.position.copy(pt);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.75 + Math.sin(u * Math.PI) * 0.55);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        neighborEpspsRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (neighborPulsesRef.current) {
      neighborPulsesRef.current.instanceMatrix.needsUpdate = true;
    }
    if (neighborCleftNtsRef.current) {
      neighborCleftNtsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (neighborEpspsRef.current) {
      neighborEpspsRef.current.instanceMatrix.needsUpdate = true;
    }

    const sim = useSimStore.getState().simState;
    const stepId = store.tutorialStep;
    const biochemMode = store.activeModule === 'biochemistry';
    const ntId = store.neurotransmitter;
    const isGaba = biochemMode && ntId === 'gaba';
    const elapsed = clockState.clock.elapsedTime;

    if (focusRingRef.current) {
      focusRingRef.current.rotation.z = elapsed * 0.28;
    }

    if (ntMatRef.current) {
      ntMatRef.current.color.set(isGaba ? '#bae6fd' : '#fde68a');
      ntMatRef.current.emissive.set(isGaba ? '#38bdf8' : '#f59e0b');
    }

    const v1Norm = Math.max(0, Math.min(1, (sim.voltageMv + 70) / 110));
    if (soma1MatRef.current) {
      const restPulse = !biochemMode && stepId === 1 ? 0.25 * Math.sin(elapsed * 2.2) : 0;
      soma1MatRef.current.emissiveIntensity = 0.75 + restPulse + v1Norm * 2.5;
    }

    if (pulse1MeshRef.current && pulse1LightRef.current) {
      if (sim.axon1PulsePos >= 0 && sim.axon1PulsePos <= 1) {
        const pt = axon1Curve.getPoint(sim.axon1PulsePos);
        pulse1MeshRef.current.visible = true;
        pulse1MeshRef.current.position.copy(pt);
        const pulseScale = 1 + Math.sin(sim.axon1PulsePos * Math.PI) * 0.45;
        pulse1MeshRef.current.scale.setScalar(pulseScale);
        pulse1LightRef.current.position.copy(pt);
        pulse1LightRef.current.intensity = 3.2;
      } else {
        pulse1MeshRef.current.visible = false;
        pulse1LightRef.current.intensity = 0;
      }
    }

    ranvierNodePositions.forEach((node, idx) => {
      const mat = nodeChannelMatRefs.current[idx];
      if (!mat) return;
      const dist =
        sim.axon1PulsePos >= 0 ? Math.abs(sim.axon1PulsePos - node.t) : 1;
      const flash = Math.max(0, 1 - dist * 7);
      const stepBoost = !biochemMode && stepId === 2 ? 0.95 : 0.3;
      mat.emissiveIntensity = stepBoost + flash * 3.0;
    });

    const caNorm = Math.max(0, Math.min(1, (sim.synapse.presynapticCa2uM - 0.1) / 12));
    if (terminalMatRef.current) {
      terminalMatRef.current.emissiveIntensity = 0.35 + caNorm * 1.6;
    }
    if (caChannelMatRef.current) {
      const stepBoost = !biochemMode && stepId === 3 ? 1.0 : 0.4;
      caChannelMatRef.current.emissiveIntensity = stepBoost + caNorm * 3.2;
    }

    const reuptake = sim.synapse.reuptakeActiveFraction;
    for (const mat of reuptakeMatRefs.current) {
      if (mat) {
        const stepBoost = !biochemMode && stepId === 6 ? 1.0 : 0.35;
        mat.emissiveIntensity = stepBoost + reuptake * 2.8;
      }
    }

    const cleftFrac = sim.synapse.cleftTransmitterFraction;
    const isFatigued = biochemMode && ntId === 'adenosine' && !store.caffeineActive;
    const isSerotonin = biochemMode && ntId === 'serotonin';
    const isNorepi = biochemMode && ntId === 'norepinephrine';
    const isDopamine = biochemMode && ntId === 'dopamine';

    const activeParticleLimit = isFatigued
      ? 6
      : isSerotonin
        ? 15
        : NEUROTRANSMITTER_COUNT;
    const scatterAmp = isNorepi ? 0.008 : isSerotonin ? 0.025 : 0.058;

    if (neurotransmittersRef.current) {
      for (let i = 0; i < NEUROTRANSMITTER_COUNT; i += 1) {
        const seed = particleSeeds[i];
        const receptor = POSTSYNAPTIC_RECEPTORS[seed.targetIdx];
        const pump = REUPTAKE_PUMP_POSITIONS[seed.pumpIdx];
        if (!seed || !receptor || !pump) continue;

        const isReleased = i < activeParticleLimit;
        const travel = isReleased
          ? Math.min(1, cleftFrac * seed.speed * (isDopamine ? 1.38 : 1.25))
          : 0;
        const jitterY =
          Math.sin(elapsed * 4.6 + seed.phaseOffset) * scatterAmp * cleftFrac;
        const jitterZ =
          Math.cos(elapsed * 3.9 + seed.phaseOffset) * scatterAmp * cleftFrac;

        let x = -0.39 + travel * (receptor.pos[0] - 0.06 - -0.39);
        let y = seed.startY + (receptor.pos[1] - seed.startY) * travel + jitterY;
        let z = seed.startZ + (receptor.pos[2] - seed.startZ) * travel + jitterZ;

        if (isReleased && reuptake > 0.05) {
          const pull = Math.min(1, reuptake * 1.15);
          x = x + (pump.pos[0] - x) * pull;
          y = y + (pump.pos[1] - y) * pull;
          z = z + (pump.pos[2] - z) * pull;
        }

        dummy.position.set(x, y, z);
        const activeActivity = isReleased ? Math.max(cleftFrac, reuptake * 0.8) : 0;
        const baseScale = isDopamine ? 0.65 : isSerotonin ? 0.42 : 0.52;
        const scale =
          activeActivity > 0.04 ? baseScale + activeActivity * 0.62 : 0.18;
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        neurotransmittersRef.current.setMatrixAt(i, dummy.matrix);
      }
      neurotransmittersRef.current.instanceMatrix.needsUpdate = true;
    }

    if (gabaShieldMatRef.current) {
      const shieldGlow = isGaba ? sim.synapse.boundReceptorFraction : 0;
      gabaShieldMatRef.current.opacity = shieldGlow * 0.55;
      gabaShieldMatRef.current.emissiveIntensity = 0.5 + shieldGlow * 2.8;
    }

    const mgUnblock =
      isDopamine && sim.synapse.boundReceptorFraction > 0.25
        ? sim.synapse.boundReceptorFraction * 0.18
        : 0;
    for (const plug of mgPlugRefs.current) {
      if (plug) {
        plug.position.x = -0.075 - mgUnblock;
      }
    }

    if (modulatorsRef.current && biochemMode) {
      for (let i = 0; i < MODULATOR_COUNT; i += 1) {
        const tFall = (elapsed * 0.45 + i / MODULATOR_COUNT) % 1;
        const angle = i * 1.7 + elapsed * 0.8;
        const spread = 0.12 + tFall * 0.48;
        const x = Math.cos(angle) * spread;
        const y = 1.92 - tFall * 1.38;
        const z = -0.05 + Math.sin(angle) * spread * 0.55;
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(0.55 + Math.sin(tFall * Math.PI) * 0.45);
        dummy.updateMatrix();
        modulatorsRef.current.setMatrixAt(i, dummy.matrix);
      }
      modulatorsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (adenosineRef.current && biochemMode && ntId === 'adenosine') {
      const caf = store.caffeineActive;
      for (let i = 0; i < ADENOSINE_COUNT; i += 1) {
        const recPos = ADENOSINE_RECEPTOR_POSITIONS[i % ADENOSINE_RECEPTOR_POSITIONS.length];
        if (!recPos) continue;
        const phase = i * 1.3 + elapsed * 1.5;
        if (!caf && i < 3) {
          dummy.position.set(recPos[0], recPos[1], recPos[2]);
          dummy.scale.setScalar(1.0);
        } else {
          const radius = caf ? 0.48 + (i % 4) * 0.14 : 0.34 + (i % 4) * 0.12;
          dummy.position.set(
            -0.68 + Math.cos(phase) * radius,
            0.7 + Math.sin(phase * 0.9) * radius,
            0.15 + Math.sin(phase * 1.3) * 0.25,
          );
          dummy.scale.setScalar(0.75);
        }
        dummy.updateMatrix();
        adenosineRef.current.setMatrixAt(i, dummy.matrix);
      }
      adenosineRef.current.instanceMatrix.needsUpdate = true;
    }

    const bound = sim.synapse.boundReceptorFraction;
    POSTSYNAPTIC_RECEPTORS.forEach((rec, idx) => {
      const mat = receptorMatRefs.current[idx];
      if (!mat) return;
      const targetHex = isGaba
        ? ION_COLORS.cl
        : rec.kind === 'AMPA'
          ? STRUCTURE_COLORS.ampaEmissive
          : STRUCTURE_COLORS.nmdaEmissive;
      const stepBoost = !biochemMode && stepId === 5 ? 0.85 : 0.3;
      tmpColor.set('#334155').lerp(new Color(targetHex), Math.max(bound, stepBoost * 0.55));
      mat.emissive.copy(tmpColor);
      mat.emissiveIntensity = stepBoost + bound * 2.8;
    });

    const v2Delta = sim.postsynapticVoltageMv + 70;
    const v2Norm = Math.max(0, Math.min(1, v2Delta / 95));
    if (soma2MatRef.current) {
      if (isGaba && v2Delta < -1) {
        soma2MatRef.current.emissive.set('#0284c7');
        soma2MatRef.current.emissiveIntensity = 0.35;
      } else {
        soma2MatRef.current.emissive.set(STRUCTURE_COLORS.neuron2Emissive);
        soma2MatRef.current.emissiveIntensity = 0.55 + v2Norm * 2.5;
      }
    }
    if (pulse2MeshRef.current && pulse2LightRef.current) {
      if (sim.neuron2PulsePos >= 0 && sim.neuron2PulsePos <= 1) {
        const pt2 =
          sim.neuron2PulsePos <= 0.72
            ? dendrite2Curve.getPoint(sim.neuron2PulsePos / 0.72)
            : axon2Curve.getPoint((sim.neuron2PulsePos - 0.72) / 0.28);
        pulse2MeshRef.current.visible = true;
        pulse2MeshRef.current.position.copy(pt2);
        const scale2 = 1 + Math.sin(sim.neuron2PulsePos * Math.PI) * 0.4;
        pulse2MeshRef.current.scale.setScalar(scale2);
        pulse2LightRef.current.position.copy(pt2);
        pulse2LightRef.current.intensity = 3.0;
      } else {
        pulse2MeshRef.current.visible = false;
        pulse2LightRef.current.intensity = 0;
      }
    }
  });

  const focusCenter: [number, number, number] = isBiochem
    ? [0, showThirdAxon ? 1.05 : 0.7, 0]
    : [...lesson.focusCenter];
  const focusRadius = isBiochem ? (showThirdAxon ? 1.45 : 1.15) : lesson.focusRadius;
  const focusColor = isBiochem ? ntEntry.colorHex : lesson.focusColor;

  const activeLabels: readonly StepLabelSpec[] = isBiochem
    ? showThirdAxon
      ? [
          {
            position: [0, 2.58, 0],
            title: `Отдельный аксон: ${ntEntry.nameRu}`,
            subtitle: ntEntry.sourceNucleus,
            accent: 'violet',
          },
        ]
      : showAdenosine
        ? [
            {
              position: [-0.72, 1.82, 0],
              title: caffeineActive
                ? 'Кофеин блокирует A1/A2A'
                : 'Аденозин тормозит терминаль',
              subtitle: caffeineActive
                ? 'Сигнал восстановлен, аденозин копится'
                : 'Давление сна: слабый выброс везикул',
              accent: caffeineActive ? 'emerald' : 'amber',
            },
          ]
        : [
            {
              position: [0, 1.78, 0],
              title: `${ntEntry.nameRu} — ${ntEntry.categoryLabel}`,
              subtitle: ntEntry.sourceNucleus,
              accent: neurotransmitter === 'gaba' ? 'cyan' : 'amber',
            },
          ]
    : STEP_LABELS[tutorialStep];

  return (
    <group>
      {/* ===================== FOCUS RETICLE ===================== */}
      <group position={focusCenter}>
        <group ref={focusRingRef}>
          <mesh>
            <torusGeometry args={[focusRadius, 0.015, 12, 64]} />
            <meshStandardMaterial
              color={focusColor}
              emissive={focusColor}
              emissiveIntensity={1.8}
              transparent
              opacity={0.7}
              toneMapped={false}
            />
          </mesh>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle, i) => (
            <mesh
              key={`tick-${i}`}
              position={[
                Math.cos(angle) * (focusRadius + 0.08),
                Math.sin(angle) * (focusRadius + 0.08),
                0,
              ]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[0.13, 0.022, 0.022]} />
              <meshStandardMaterial
                color={focusColor}
                emissive={focusColor}
                emissiveIntensity={2.1}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* ===================== 3RD MODULATORY AXON (DISTINCT ANATOMICAL PROJECTION) ===================== */}
      <group
        visible={showThirdAxon}
        rotation={[
          0,
          neurotransmitter === 'dopamine'
            ? -0.18
            : neurotransmitter === 'norepinephrine'
              ? 0.22
              : neurotransmitter === 'acetylcholine'
                ? -0.35
                : 0.38,
          neurotransmitter === 'dopamine'
            ? -0.1
            : neurotransmitter === 'norepinephrine'
              ? 0.12
              : neurotransmitter === 'acetylcholine'
                ? 0.06
                : -0.08,
        ]}
        {...probeHandlers('third_axon')}
      >
        <mesh geometry={modulatorAxonGeo}>
          <meshStandardMaterial
            color={ntEntry.colorHex}
            emissive={ntEntry.colorHex}
            emissiveIntensity={selectedEntityId === 'third_axon' ? 1.4 : 0.45}
            roughness={0.28}
          />
        </mesh>
        {/* Sculpted flask-shaped modulatory terminal pointing downward (-Y) */}
        <mesh
          geometry={boutonGeo}
          position={[0, 2.12, -0.08]}
          rotation={[Math.PI, 0, 0]}
          scale={[0.72, 0.72, 0.72]}
        >
          <meshPhysicalMaterial
            color={ntEntry.colorHex}
            emissive={ntEntry.colorHex}
            emissiveIntensity={selectedEntityId === 'third_axon' ? 1.6 : 0.65}
            transparent
            opacity={0.55}
            roughness={0.18}
            clearcoat={0.6}
            toneMapped={false}
          />
        </mesh>
        <instancedMesh
          ref={modulatorsRef}
          args={[undefined, undefined, MODULATOR_COUNT]}
        >
          <octahedronGeometry args={[0.048, 0]} />
          <meshStandardMaterial
            color={ntEntry.colorHex}
            emissive={ntEntry.colorHex}
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* ===================== ADENOSINE + CAFFEINE BLOCKERS ===================== */}
      <group visible={showAdenosine}>
        {ADENOSINE_RECEPTOR_POSITIONS.map((pos, idx) => (
          <group
            key={`a1-rec-${idx}`}
            position={pos}
            {...probeHandlers('caffeine_blocker')}
          >
            {/* GPCR-style transmembrane barrel */}
            <mesh>
              <cylinderGeometry args={[0.046, 0.042, 0.11, 12]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.3} />
            </mesh>
            <mesh position={[0, 0.055, 0]}>
              <torusGeometry args={[0.046, 0.014, 8, 16]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.25} />
            </mesh>
            {caffeineActive && (
              <mesh position={[0, 0.085, 0]}>
                <cylinderGeometry args={[0.072, 0.058, 0.075, 6]} />
                <meshStandardMaterial
                  color={STRUCTURE_COLORS.caffeine}
                  emissive={STRUCTURE_COLORS.caffeineEmissive}
                  emissiveIntensity={selectedEntityId === 'caffeine_blocker' ? 3.4 : 2.4}
                  toneMapped={false}
                />
              </mesh>
            )}
          </group>
        ))}

        <instancedMesh
          ref={adenosineRef}
          args={[undefined, undefined, ADENOSINE_COUNT]}
        >
          <dodecahedronGeometry args={[0.048, 0]} />
          <meshStandardMaterial
            color={STRUCTURE_COLORS.adenosine}
            emissive={STRUCTURE_COLORS.adenosineEmissive}
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* ===================== NEURON 1 (PRESYNAPTIC — LEFT) ===================== */}
      <group>
        {/* Soma 1: glossy lipid bilayer + ER rings + nucleus + nucleolus */}
        <group position={[-4.15, 0.7, 0]} {...probeHandlers('soma1')}>
          <mesh>
            <sphereGeometry args={[0.76, 36, 36]} />
            <meshPhysicalMaterial
              color={STRUCTURE_COLORS.neuron1Base}
              transparent
              opacity={selectedEntityId === 'soma1' ? 0.45 : 0.28}
              roughness={0.16}
              clearcoat={0.75}
              clearcoatRoughness={0.15}
            />
          </mesh>
          {/* Endoplasmic Reticulum (ER) folded rings */}
          <mesh rotation={[0.5, 0.4, 0.2]}>
            <torusGeometry args={[0.52, 0.025, 10, 32]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.45}
              transparent
              opacity={0.5}
            />
          </mesh>
          <mesh rotation={[-0.6, 0.8, 0.5]}>
            <torusGeometry args={[0.47, 0.02, 10, 32]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#0ea5e9"
              emissiveIntensity={0.35}
              transparent
              opacity={0.42}
            />
          </mesh>
          {/* Nucleus */}
          <mesh>
            <sphereGeometry args={[0.36, 28, 28]} />
            <meshStandardMaterial
              ref={soma1MatRef}
              color={STRUCTURE_COLORS.neuron1Core}
              emissive={STRUCTURE_COLORS.neuron1Emissive}
              emissiveIntensity={0.8}
              roughness={0.25}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
          {/* Inner Nucleolus */}
          <mesh position={[0.06, 0.04, 0.05]}>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#bae6fd"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Two-level branching dendritic arbor on Neuron 1 */}
        {dendrites1Arbor.primary.map((geo, idx) => (
          <mesh key={`d1-p-${idx}`} geometry={geo}>
            <meshStandardMaterial
              color={STRUCTURE_COLORS.neuron1Branch}
              emissive={STRUCTURE_COLORS.neuron1Core}
              emissiveIntensity={0.28}
              roughness={0.35}
            />
          </mesh>
        ))}
        {dendrites1Arbor.secondary.map((geo, idx) => (
          <mesh key={`d1-s-${idx}`} geometry={geo}>
            <meshStandardMaterial
              color={STRUCTURE_COLORS.neuron1Branch}
              emissive={STRUCTURE_COLORS.neuron1Emissive}
              emissiveIntensity={0.2}
              roughness={0.4}
            />
          </mesh>
        ))}

        {/* Axon 1 membrane + internal cytoskeletal microtubules */}
        <mesh geometry={axon1Geo}>
          <meshPhysicalMaterial
            color={STRUCTURE_COLORS.neuron1Base}
            emissive={STRUCTURE_COLORS.neuron1Core}
            emissiveIntensity={0.3}
            transparent
            opacity={0.62}
            roughness={0.22}
            clearcoat={0.5}
          />
        </mesh>
        <mesh geometry={axon1MicrotubuleA}>
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#38bdf8"
            emissiveIntensity={0.7}
          />
        </mesh>
        <mesh geometry={axon1MicrotubuleB}>
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#0ea5e9"
            emissiveIntensity={0.55}
          />
        </mesh>

        {/* Sculpted Myelin Sheaths with paranodal tapering + inner lamellae */}
        {myelin1Positions.map(({ point, tangent }, idx) => {
          const rotZ = Math.atan2(tangent.y, tangent.x) - Math.PI / 2;
          return (
            <group
              key={`myelin1-${idx}`}
              position={[point.x, point.y, point.z]}
              rotation={[0, 0, rotZ]}
              {...probeHandlers('myelin')}
            >
              <mesh geometry={myelinSheathGeo}>
                <meshPhysicalMaterial
                  color={STRUCTURE_COLORS.neuron1Myelin}
                  emissive={STRUCTURE_COLORS.neuron1Myelin}
                  emissiveIntensity={selectedEntityId === 'myelin' ? 1.1 : 0.12}
                  transparent
                  opacity={selectedEntityId === 'myelin' ? 0.52 : 0.3}
                  roughness={0.14}
                  clearcoat={0.75}
                />
              </mesh>
              {/* Concentric myelin wrap band */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.14, 0.012, 8, 24]} />
                <meshStandardMaterial
                  color="#bae6fd"
                  transparent
                  opacity={0.35}
                />
              </mesh>
            </group>
          );
        })}

        {/* Nodes of Ranvier: 8 radial voltage-gated Na+/K+ protein barrel channels */}
        {ranvierNodePositions.map(({ point, tangent }, idx) => {
          const rotZ = Math.atan2(tangent.y, tangent.x) - Math.PI / 2;
          return (
            <group
              key={`ranvier-${idx}`}
              position={[point.x, point.y, point.z]}
              rotation={[0, 0, rotZ]}
              {...probeHandlers('ranvier_node')}
            >
              {RANVIER_CHANNEL_ANGLES.map((angle, chIdx) => (
                <mesh
                  key={`rch-${chIdx}`}
                  position={[
                    Math.cos(angle) * 0.095,
                    0,
                    Math.sin(angle) * 0.095,
                  ]}
                  rotation={[0, -angle, Math.PI / 2]}
                >
                  <cylinderGeometry args={[0.022, 0.022, 0.055, 8]} />
                  <meshStandardMaterial
                    ref={
                      chIdx === 0
                        ? (el) => {
                            nodeChannelMatRefs.current[idx] = el;
                          }
                        : undefined
                    }
                    color={chIdx % 2 === 0 ? ION_COLORS.na : ION_COLORS.k}
                    emissive={chIdx % 2 === 0 ? ION_COLORS.na : ION_COLORS.k}
                    emissiveIntensity={selectedEntityId === 'ranvier_node' ? 2.4 : 0.9}
                    toneMapped={false}
                  />
                </mesh>
              ))}
            </group>
          );
        })}

        {/* Traveling action potential orb on Axon 1 */}
        <mesh ref={pulse1MeshRef} visible={false}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive={STRUCTURE_COLORS.neuron1Myelin}
            emissiveIntensity={3.6}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          ref={pulse1LightRef}
          color={STRUCTURE_COLORS.neuron1Myelin}
          distance={3.5}
          intensity={0}
        />

        {/* Sculpted Presynaptic Bouton (LatheGeometry flask with flat active zone) */}
        <mesh
          geometry={boutonGeo}
          position={[-0.7, 0.7, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          {...probeHandlers('vesicles')}
        >
          <meshPhysicalMaterial
            ref={terminalMatRef}
            color={STRUCTURE_COLORS.neuron1Base}
            emissive={STRUCTURE_COLORS.neuron1Core}
            emissiveIntensity={0.35}
            transparent
            opacity={0.38}
            roughness={0.16}
            clearcoat={0.75}
          />
        </mesh>

        {/* Detailed Mitochondrion with internal cristae baffles */}
        <group
          position={[-0.86, 0.72, -0.04]}
          rotation={[0.2, 0.1, 0.45]}
          {...probeHandlers('mitochondria')}
        >
          <mesh>
            <capsuleGeometry args={[0.082, 0.2, 10, 16]} />
            <meshPhysicalMaterial
              color={STRUCTURE_COLORS.mitochondria}
              emissive={STRUCTURE_COLORS.mitochondriaEmissive}
              emissiveIntensity={selectedEntityId === 'mitochondria' ? 2.2 : 0.55}
              transparent
              opacity={0.62}
              roughness={0.2}
              clearcoat={0.5}
            />
          </mesh>
          {/* Internal cristae discs */}
          {[-0.075, -0.025, 0.025, 0.075].map((yOff, cIdx) => (
            <mesh key={`cristae-${cIdx}`} position={[0, yOff, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.012, 12]} />
              <meshStandardMaterial
                color="#fed7aa"
                emissive="#fb923c"
                emissiveIntensity={1.2}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>

        {/* 8 Voltage-Gated Ca2+ Barrel Channels around the Active Zone perimeter */}
        <group position={[-0.36, 0.7, 0]} {...probeHandlers('ca_channels')}>
          {CA_CHANNEL_ANGLES.map((angle, idx) => (
            <mesh
              key={`cach-${idx}`}
              position={[0, Math.cos(angle) * 0.28, Math.sin(angle) * 0.28]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.032, 0.028, 0.07, 10]} />
              <meshStandardMaterial
                ref={idx === 0 ? caChannelMatRef : undefined}
                color={STRUCTURE_COLORS.vesicle}
                emissive={ION_COLORS.ca}
                emissiveIntensity={selectedEntityId === 'ca_channels' ? 2.8 : 0.9}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>

        {/* Sculpted Reuptake Transporter Pumps (funnel + transmembrane barrel + inner collar) */}
        {REUPTAKE_PUMP_POSITIONS.map((pump, idx) => (
          <group
            key={`reuptake-${idx}`}
            position={pump.pos}
            rotation={[0, 0, pump.rotZ]}
            {...probeHandlers('reuptake_pump')}
          >
            {/* Outer capture funnel */}
            <mesh position={[0, 0.065, 0]}>
              <cylinderGeometry args={[0.072, 0.048, 0.06, 12]} />
              <meshStandardMaterial
                ref={(el) => {
                  reuptakeMatRefs.current[idx] = el;
                }}
                color={STRUCTURE_COLORS.reuptake}
                emissive={STRUCTURE_COLORS.reuptakeEmissive}
                emissiveIntensity={0.6}
                toneMapped={false}
              />
            </mesh>
            {/* Transmembrane barrel */}
            <mesh>
              <cylinderGeometry args={[0.048, 0.048, 0.1, 12]} />
              <meshStandardMaterial
                color="#a21caf"
                emissive={STRUCTURE_COLORS.reuptake}
                emissiveIntensity={0.5}
              />
            </mesh>
            {/* Inner collar */}
            <mesh position={[0, -0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.046, 0.015, 8, 16]} />
              <meshStandardMaterial
                color="#f0abfc"
                emissive={STRUCTURE_COLORS.reuptakeEmissive}
                emissiveIntensity={0.9}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Layered Synaptic Vesicles (translucent membrane + glowing transmitter core + SNARE tether) */}
        {VESICLE_OFFSETS.map((ves, idx) => (
          <group
            key={`ves-${idx}`}
            position={ves.pos}
            {...probeHandlers('vesicles')}
          >
            <mesh>
              <sphereGeometry args={[0.064, 14, 14]} />
              <meshPhysicalMaterial
                color={
                  isBiochem && neurotransmitter === 'gaba'
                    ? ION_COLORS.cl
                    : STRUCTURE_COLORS.vesicle
                }
                transparent
                opacity={0.38}
                roughness={0.15}
                clearcoat={0.6}
              />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.036, 10, 10]} />
              <meshStandardMaterial
                color={
                  isBiochem && neurotransmitter === 'gaba'
                    ? '#bae6fd'
                    : '#fef08a'
                }
                emissive={
                  isBiochem && neurotransmitter === 'gaba'
                    ? ION_COLORS.cl
                    : STRUCTURE_COLORS.vesicleEmissive
                }
                emissiveIntensity={selectedEntityId === 'vesicles' ? 2.8 : 1.5}
                toneMapped={false}
              />
            </mesh>
            {/* SNARE protein docking tether on front vesicles */}
            {ves.docked && (
              <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.009, 0.009, 0.09, 6]} />
                <meshStandardMaterial
                  color="#94a3b8"
                  emissive="#cbd5e1"
                  emissiveIntensity={0.4}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* ===================== SYNAPTIC CLEFT (NEUROTRANSMITTERS) ===================== */}
      <instancedMesh
        ref={neurotransmittersRef}
        args={[undefined, undefined, NEUROTRANSMITTER_COUNT]}
      >
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial
          ref={ntMatRef}
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </instancedMesh>

      {/* ===================== NEURON 2 (POSTSYNAPTIC — RIGHT) ===================== */}
      <group>
        {/* Sculpted Mushroom Dendritic Spine (LatheGeometry) */}
        <mesh
          geometry={mushroomSpineGeo}
          position={[0.7, 0.7, 0]}
          rotation={[0, 0, Math.PI / 2]}
          {...probeHandlers('ampa_receptor')}
        >
          <meshPhysicalMaterial
            color={STRUCTURE_COLORS.neuron2Base}
            emissive={STRUCTURE_COLORS.neuron2Core}
            emissiveIntensity={0.28}
            transparent
            opacity={0.38}
            roughness={0.16}
            clearcoat={0.75}
          />
        </mesh>

        {/* Multi-layered Postsynaptic Density (PSD) scaffolding plate */}
        <mesh position={[0.48, 0.7, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.27, 0.29, 0.045, 24]} />
          <meshStandardMaterial
            color={STRUCTURE_COLORS.neuron2Core}
            emissive={STRUCTURE_COLORS.neuron2Emissive}
            emissiveIntensity={0.5}
            transparent
            opacity={0.68}
          />
        </mesh>
        <mesh position={[0.53, 0.7, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.21, 0.23, 0.03, 20]} />
          <meshStandardMaterial
            color="#6ee7b7"
            emissive="#10b981"
            emissiveIntensity={0.35}
            transparent
            opacity={0.45}
          />
        </mesh>

        {/* GABA Cl- inhibitory barrier shield on postsynaptic membrane */}
        <mesh
          position={[0.33, 0.7, 0]}
          rotation={[0, Math.PI / 2, 0]}
          visible={isBiochem && neurotransmitter === 'gaba'}
        >
          <ringGeometry args={[0.14, 0.42, 32]} />
          <meshStandardMaterial
            ref={gabaShieldMatRef}
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={1.5}
            transparent
            opacity={0}
            side={2}
            toneMapped={false}
          />
        </mesh>

        {/* Tetrameric AMPA & NMDA Receptor Complexes (4 protein subunits around central ion pore!) */}
        {POSTSYNAPTIC_RECEPTORS.map((rec, idx) => {
          const isNmda = rec.kind === 'NMDA';
          const subunitOffset = isNmda ? 0.034 : 0.026;
          const subunitRadius = isNmda ? 0.02 : 0.016;
          return (
            <group
              key={`rec-${idx}`}
              position={rec.pos}
              {...probeHandlers(isNmda ? 'nmda_receptor' : 'ampa_receptor')}
            >
              {SUBUNIT_ANGLES.map((angle, sIdx) => (
                <mesh
                  key={`sub-${sIdx}`}
                  position={[
                    0,
                    Math.cos(angle) * subunitOffset,
                    Math.sin(angle) * subunitOffset,
                  ]}
                  rotation={[0, 0, Math.PI / 2]}
                >
                  <capsuleGeometry args={[subunitRadius, 0.11, 6, 10]} />
                  <meshStandardMaterial
                    ref={
                      sIdx === 0
                        ? (el) => {
                            receptorMatRefs.current[idx] = el;
                          }
                        : undefined
                    }
                    color={isNmda ? STRUCTURE_COLORS.nmdaBase : '#64748b'}
                    emissive={
                      isNmda
                        ? STRUCTURE_COLORS.nmdaEmissive
                        : STRUCTURE_COLORS.ampaEmissive
                    }
                    emissiveIntensity={0.45}
                    roughness={0.25}
                    toneMapped={false}
                  />
                </mesh>
              ))}
              {/* Ligand-binding extracellular crown ring */}
              <mesh position={[-0.065, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[subunitOffset + 0.008, 0.01, 8, 16]} />
                <meshStandardMaterial
                  color={isNmda ? '#a5b4fc' : '#6ee7b7'}
                  emissive={isNmda ? '#818cf8' : '#34d399'}
                  emissiveIntensity={0.6}
                />
              </mesh>
              {/* Visible Mg2+ ion plug inside NMDA central pore */}
              {isNmda && (
                <mesh
                  ref={(el) => {
                    mgPlugRefs.current[idx] = el;
                  }}
                  position={[-0.075, 0, 0]}
                >
                  <sphereGeometry args={[0.026, 12, 12]} />
                  <meshStandardMaterial
                    color={STRUCTURE_COLORS.mgPlug}
                    emissive={STRUCTURE_COLORS.mgPlugEmissive}
                    emissiveIntensity={
                      (!isBiochem && tutorialStep === 5) ||
                      (isBiochem && neurotransmitter === 'dopamine') ||
                      selectedEntityId === 'nmda_receptor'
                        ? 2.8
                        : 1.1
                    }
                    toneMapped={false}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        {/* Dendrite 2 + organic tessellated dendritic spines (flared root + integrated mushroom head) */}
        <mesh geometry={dendrite2Geo} {...probeHandlers('dendrite2')}>
          <meshPhysicalMaterial
            color={STRUCTURE_COLORS.neuron2Branch}
            emissive={STRUCTURE_COLORS.neuron2Core}
            emissiveIntensity={selectedEntityId === 'dendrite2' ? 1.2 : 0.3}
            roughness={0.28}
            clearcoat={0.45}
          />
        </mesh>
        {dendrite2SideBranches.map((geo, idx) => (
          <mesh
            key={`d2-side-${idx}`}
            geometry={geo}
            {...probeHandlers('dendrite2')}
          >
            <meshPhysicalMaterial
              color={STRUCTURE_COLORS.neuron2Branch}
              emissive={STRUCTURE_COLORS.neuron2Core}
              emissiveIntensity={0.28}
              roughness={0.28}
              clearcoat={0.4}
            />
          </mesh>
        ))}

        {/* ===================== 5 UPSTREAM NEIGHBOR NEURONS (CONVERGENT INPUTS ON DENDRITE 2 SPINES) ===================== */}
        <group>
          {upstreamNeighbors.map((nb, idx) => (
            <group key={`upstream-nb-${idx}`}>
              {/* Upstream Neighbor Soma (translucent membrane + glowing nucleus) */}
              <group position={[nb.somaPos.x, nb.somaPos.y, nb.somaPos.z]}>
                <mesh>
                  <sphereGeometry args={[0.24, 24, 24]} />
                  <meshPhysicalMaterial
                    color="#38bdf8"
                    emissive="#0284c7"
                    emissiveIntensity={0.22}
                    transparent
                    opacity={0.34}
                    roughness={0.18}
                    clearcoat={0.7}
                  />
                </mesh>
                <mesh>
                  <sphereGeometry args={[0.105, 16, 16]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      neighborSomaMatRefs.current[idx] = el;
                    }}
                    color="#7dd3fc"
                    emissive="#38bdf8"
                    emissiveIntensity={0.55}
                    toneMapped={false}
                  />
                </mesh>
              </group>

              {/* Upstream Neighbor's own receiving dendrites */}
              {nb.stubDendrites.map((stubGeo, sIdx) => (
                <mesh key={`nb-stub-${idx}-${sIdx}`} geometry={stubGeo}>
                  <meshStandardMaterial
                    color="#0ea5e9"
                    emissive="#0369a1"
                    emissiveIntensity={0.2}
                    transparent
                    opacity={0.62}
                    roughness={0.35}
                  />
                </mesh>
              ))}

              {/* Upstream Neighbor Axon delivering signal toward Dendrite 2's spine */}
              <mesh geometry={nb.axonGeo}>
                <meshPhysicalMaterial
                  color="#38bdf8"
                  emissive="#0284c7"
                  emissiveIntensity={0.25}
                  transparent
                  opacity={0.62}
                  roughness={0.22}
                  clearcoat={0.45}
                />
              </mesh>

              {/* Mini Presynaptic Bouton facing the Dendritic Spine across the synaptic cleft */}
              <mesh
                geometry={boutonGeo}
                position={[nb.boutonPos.x, nb.boutonPos.y, nb.boutonPos.z]}
                quaternion={nb.boutonQuat}
                scale={[nb.boutonScale, nb.boutonScale, nb.boutonScale]}
              >
                <meshPhysicalMaterial
                  ref={(el) => {
                    neighborBoutonMatRefs.current[idx] = el;
                  }}
                  color="#38bdf8"
                  emissive="#0ea5e9"
                  emissiveIntensity={0.3}
                  transparent
                  opacity={0.52}
                  roughness={0.18}
                  clearcoat={0.65}
                />
              </mesh>
            </group>
          ))}

          {/* Action potentials traveling down the 5 upstream axons */}
          <instancedMesh
            ref={neighborPulsesRef}
            args={[undefined, undefined, upstreamNeighbors.length]}
          >
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Neurotransmitter bursts crossing the 5 mini synaptic clefts */}
          <instancedMesh
            ref={neighborCleftNtsRef}
            args={[
              undefined,
              undefined,
              upstreamNeighbors.length * NEIGHBOR_CLEFT_NT_PER_SYNAPSE,
            ]}
          >
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={2.6}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Local EPSP waves flowing down the 5 dendritic spines into Dendrite 2 */}
          <instancedMesh
            ref={neighborEpspsRef}
            args={[undefined, undefined, upstreamNeighbors.length]}
          >
            <sphereGeometry args={[0.044, 12, 12]} />
            <meshStandardMaterial
              color="#d1fae5"
              emissive="#34d399"
              emissiveIntensity={2.8}
              toneMapped={false}
            />
          </instancedMesh>
        </group>

        <mesh ref={pulse2MeshRef} visible={false}>
          <sphereGeometry args={[0.17, 16, 16]} />
          <meshStandardMaterial
            color="#d1fae5"
            emissive={STRUCTURE_COLORS.neuron2Emissive}
            emissiveIntensity={3.4}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          ref={pulse2LightRef}
          color={STRUCTURE_COLORS.neuron2Emissive}
          distance={3.5}
          intensity={0}
        />

        {/* Soma 2: glossy bilayer + ER rings + nucleus + nucleolus */}
        <group position={[4.0, 0.7, 0]} {...probeHandlers('soma2')}>
          <mesh>
            <sphereGeometry args={[0.76, 36, 36]} />
            <meshPhysicalMaterial
              color={STRUCTURE_COLORS.neuron2Base}
              transparent
              opacity={selectedEntityId === 'soma2' ? 0.48 : 0.28}
              roughness={0.16}
              clearcoat={0.75}
              clearcoatRoughness={0.15}
            />
          </mesh>
          <mesh rotation={[0.4, -0.5, 0.3]}>
            <torusGeometry args={[0.5, 0.024, 10, 32]} />
            <meshStandardMaterial
              color="#34d399"
              emissive="#059669"
              emissiveIntensity={0.4}
              transparent
              opacity={0.45}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.36, 28, 28]} />
            <meshStandardMaterial
              ref={soma2MatRef}
              color={STRUCTURE_COLORS.neuron2Core}
              emissive={STRUCTURE_COLORS.neuron2Emissive}
              emissiveIntensity={0.6}
              roughness={0.25}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-0.06, 0.04, 0.05]}>
            <sphereGeometry args={[0.13, 16, 16]} />
            <meshStandardMaterial
              color="#d1fae5"
              emissive="#6ee7b7"
              emissiveIntensity={1.4}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Outgoing Axon 2 with sculpted myelin sheaths */}
        <mesh geometry={axon2Geo}>
          <meshPhysicalMaterial
            color={STRUCTURE_COLORS.neuron2Branch}
            emissive={STRUCTURE_COLORS.neuron2Core}
            emissiveIntensity={0.32}
            roughness={0.25}
            clearcoat={0.5}
          />
        </mesh>
        {myelin2Positions.map(({ point, tangent }, idx) => {
          const rotZ = Math.atan2(tangent.y, tangent.x) - Math.PI / 2;
          return (
            <mesh
              key={`myelin2-${idx}`}
              geometry={myelinSheathGeo}
              position={[point.x, point.y, point.z]}
              rotation={[0, 0, rotZ]}
            >
              <meshPhysicalMaterial
                color={STRUCTURE_COLORS.neuron2Emissive}
                transparent
                opacity={0.28}
                roughness={0.14}
                clearcoat={0.75}
              />
            </mesh>
          );
        })}
      </group>

      {/* ===================== CLEAN PER-STEP 3D LABELS (STABLE SLOTS) ===================== */}
      <SceneLabel
        key="label-slot-0"
        position={activeLabels[0]?.position ?? [0, -50, 0]}
        title={activeLabels[0]?.title ?? ''}
        subtitle={activeLabels[0]?.subtitle ?? ''}
        accent={activeLabels[0]?.accent ?? 'cyan'}
        visible={showLabels && Boolean(activeLabels[0])}
      />
      <SceneLabel
        key="label-slot-1"
        position={activeLabels[1]?.position ?? [0, -50, 0]}
        title={activeLabels[1]?.title ?? ''}
        subtitle={activeLabels[1]?.subtitle ?? ''}
        accent={activeLabels[1]?.accent ?? 'emerald'}
        visible={showLabels && Boolean(activeLabels[1])}
      />
    </group>
  );
}
