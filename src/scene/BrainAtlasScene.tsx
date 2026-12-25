import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import {
  BufferGeometry,
  CatmullRomCurve3,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BRAIN_REGIONS,
  getBrainPathwayById,
  getBrainRegionById,
  type BrainPathwayId,
  type BrainRegionId,
} from '../data/brainAtlas';
import { useSimStore } from '../store/useSimStore';

const CLUTTER_REGEX =
  /artery|sinus|vein|spinal|plexus|tentorium|falx|tract|radiation|peduncle/i;

const PULSES_PER_TRACT = 4;

type RegionBucketKey = BrainRegionId | 'other';

/** Which anatomical region buckets glow softly as targets for each neurotransmitter pathway */
const PATHWAY_TARGET_REGIONS: Readonly<Record<BrainPathwayId, readonly BrainRegionId[]>> = {
  dopamine: ['striatum', 'frontal', 'brainstem'],
  norepinephrine: ['brainstem', 'frontal', 'parietal', 'limbic'],
  serotonin: ['brainstem', 'limbic', 'frontal', 'temporal'],
  acetylcholine: ['limbic', 'frontal', 'parietal', 'temporal'],
};

interface MergedRegionMesh {
  readonly key: RegionBucketKey;
  readonly geometry: BufferGeometry;
}

/**
 * Normalizes a GLB sub-mesh geometry (non-indexed, position + normal only, world transform baked)
 * so mergeGeometries combines hundreds of meshes into a single draw call cleanly.
 */
function normalizeGeometryForMerge(mesh: Mesh): BufferGeometry | null {
  const src = mesh.geometry;
  if (!src.getAttribute('position')) return null;

  const g = src.index ? src.toNonIndexed() : src.clone();
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal') {
      g.deleteAttribute(attrName);
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

export function BrainAtlasScene() {
  const { scene } = useGLTF('/models/brain.glb', '/draco/');

  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const brainXray = useSimStore((s) => s.brainXray);
  const showLabels = useSimStore((s) => s.showLabels);
  const setSelectedBrainRegion = useSimStore((s) => s.setSelectedBrainRegion);

  const pulseMeshRef = useRef<InstancedMesh>(null);
  const beaconMatRef = useRef<MeshStandardMaterial>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const pulseClockRef = useRef(0);

  /**
   * Performance optimization:
   * Collapses ~350+ individual cortical/subcortical meshes from brain.glb into just 8 merged
   * BufferGeometries (7 anatomical regions + 1 'other' shell) with zero loss of vertex detail.
   * Reduces draw calls by ~40x and eliminates per-frame CPU transparency sorting overhead.
   */
  const mergedRegions = useMemo<MergedRegionMesh[]>(() => {
    scene.updateMatrixWorld(true);
    const regionMatchers = BRAIN_REGIONS.map((r) => ({
      id: r.id,
      re: new RegExp(r.meshPattern, 'i'),
    }));

    const buckets = new Map<RegionBucketKey, BufferGeometry[]>();
    const pushToBucket = (key: RegionBucketKey, geo: BufferGeometry) => {
      const list = buckets.get(key);
      if (list) list.push(geo);
      else buckets.set(key, [geo]);
    };

    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const name = obj.name || obj.parent?.name || '';
      if (CLUTTER_REGEX.test(name)) return;

      let matched: RegionBucketKey = 'other';
      for (const rm of regionMatchers) {
        if (rm.re.test(name)) {
          matched = rm.id;
          break;
        }
      }

      const normalized = normalizeGeometryForMerge(obj);
      if (normalized) {
        pushToBucket(matched, normalized);
      }
    });

    const result: MergedRegionMesh[] = [];
    for (const [key, geos] of buckets.entries()) {
      if (geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        result.push({ key, geometry: merged });
      }
    }
    return result;
  }, [scene]);

  useEffect(() => {
    return () => {
      for (const item of mergedRegions) {
        item.geometry.dispose();
      }
      document.body.style.cursor = 'auto';
    };
  }, [mergedRegions]);

  const activeRegion = getBrainRegionById(selectedBrainRegion);
  const activePathway = getBrainPathwayById(selectedBrainPathway);

  const regionColorMap = useMemo(
    () => new Map<BrainRegionId, string>(BRAIN_REGIONS.map((r) => [r.id, r.colorHex])),
    [],
  );

  // Build smooth 3D CatmullRom curves & TubeGeometries for the active neurotransmitter pathway
  const pathwayTracts = useMemo(() => {
    return activePathway.tracts.map((tract) => {
      const curve = new CatmullRomCurve3(
        tract.points.map(([x, y, z]) => new Vector3(x, y, z)),
      );
      const geo = new TubeGeometry(curve, 28, 0.028, 8, false);
      return { name: tract.name, curve, geo };
    });
  }, [activePathway]);

  useEffect(() => {
    return () => {
      for (const t of pathwayTracts) {
        t.geo.dispose();
      }
    };
  }, [pathwayTracts]);

  const totalPulses = pathwayTracts.length * PULSES_PER_TRACT;

  useFrame((_, delta) => {
    const store = useSimStore.getState();
    if (store.isPlaying) {
      pulseClockRef.current += Math.min(delta, 0.05) * store.timeScale;
    }
    const tClock = pulseClockRef.current;

    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = 2.0 + Math.sin(tClock * 4) * 0.9;
    }

    if (atlasSubMode === 'pathways' && pulseMeshRef.current) {
      let idx = 0;
      for (let ti = 0; ti < pathwayTracts.length; ti += 1) {
        const tract = pathwayTracts[ti];
        if (!tract) continue;
        for (let pi = 0; pi < PULSES_PER_TRACT; pi += 1) {
          const progress = (tClock * 0.42 + pi / PULSES_PER_TRACT + ti * 0.11) % 1;
          const pt = tract.curve.getPoint(progress);
          dummy.position.copy(pt);
          const s = 0.75 + Math.sin(progress * Math.PI) * 0.55;
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          pulseMeshRef.current.setMatrixAt(idx, dummy.matrix);
          idx += 1;
        }
      }
      pulseMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleRegionClick = (key: RegionBucketKey) => (e: ThreeEvent<MouseEvent>) => {
    if (atlasSubMode !== 'regions' || key === 'other') return;
    e.stopPropagation();
    setSelectedBrainRegion(key);
  };

  const pathwayTargets = PATHWAY_TARGET_REGIONS[selectedBrainPathway];

  const labelPos: [number, number, number] = [0, -1.42, 0];
  const labelTitle =
    atlasSubMode === 'pathways'
      ? `Синтез: ${activePathway.shortLabel}`
      : activeRegion.nameRu;
  const labelSub =
    atlasSubMode === 'pathways'
      ? activePathway.synthesisSite
      : 'Кликните по любой зоне мозга';
  const labelColor =
    atlasSubMode === 'pathways' ? activePathway.colorHex : activeRegion.colorHex;

  return (
    <group position={[0, 0.35, 0]}>
      {/* Optimized 8-draw-call merged 3D human brain (full vertex detail preserved!) */}
      <group scale={22}>
        <group position={[0, -1.6, 0.012]}>
          {mergedRegions.map(({ key, geometry }) => {
            const isRegionMode = atlasSubMode === 'regions';
            const isSelectedRegion = isRegionMode && key === selectedBrainRegion;
            const isPathwayTarget =
              !isRegionMode &&
              key !== 'other' &&
              pathwayTargets.includes(key);

            const baseHex =
              key !== 'other' ? (regionColorMap.get(key) ?? '#475569') : '#475569';

            let color = '#475569';
            let emissive = '#0f172a';
            let emissiveIntensity = 0.08;
            let opacity = brainXray ? 0.12 : 0.32;
            let depthWrite = false;

            if (isRegionMode) {
              if (isSelectedRegion) {
                color = baseHex;
                emissive = baseHex;
                emissiveIntensity = 0.72;
                opacity = 0.9;
                depthWrite = true;
              } else {
                color = baseHex;
                emissive = '#0f172a';
                emissiveIntensity = 0.1;
                opacity = brainXray ? 0.15 : 0.45;
                depthWrite = !brainXray;
              }
            } else if (isPathwayTarget) {
              color = activePathway.colorHex;
              emissive = activePathway.colorHex;
              emissiveIntensity = 0.4;
              opacity = brainXray ? 0.25 : 0.5;
              depthWrite = false;
            }

            return (
              <mesh
                key={key}
                geometry={geometry}
                onClick={handleRegionClick(key)}
                onPointerOver={
                  isRegionMode && key !== 'other'
                    ? (e) => {
                        e.stopPropagation();
                        document.body.style.cursor = 'pointer';
                      }
                    : undefined
                }
                onPointerOut={
                  isRegionMode && key !== 'other'
                    ? () => {
                        document.body.style.cursor = 'auto';
                      }
                    : undefined
                }
              >
                <meshStandardMaterial
                  color={color}
                  emissive={emissive}
                  emissiveIntensity={emissiveIntensity}
                  transparent={opacity < 0.98}
                  opacity={opacity}
                  roughness={0.34}
                  metalness={0.08}
                  depthWrite={depthWrite}
                />
              </mesh>
            );
          })}
        </group>
      </group>

      {/* Active Neurotransmitter Pathways Overlay */}
      {atlasSubMode === 'pathways' && (
        <group>
          <mesh position={[...activePathway.sourcePoint]}>
            <sphereGeometry args={[0.16, 18, 18]} />
            <meshStandardMaterial
              ref={beaconMatRef}
              color={activePathway.colorHex}
              emissive={activePathway.colorHex}
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[...activePathway.sourcePoint]}>
            <sphereGeometry args={[0.28, 14, 14]} />
            <meshStandardMaterial
              color={activePathway.colorHex}
              emissive={activePathway.colorHex}
              emissiveIntensity={0.8}
              transparent
              opacity={0.25}
              toneMapped={false}
            />
          </mesh>

          {pathwayTracts.map((tract, i) => (
            <mesh key={`tract-${activePathway.id}-${i}`} geometry={tract.geo}>
              <meshStandardMaterial
                color={activePathway.colorHex}
                emissive={activePathway.colorHex}
                emissiveIntensity={1.2}
                transparent
                opacity={0.72}
                toneMapped={false}
              />
            </mesh>
          ))}

          <instancedMesh
            key={`pulses-${activePathway.id}`}
            ref={pulseMeshRef}
            args={[undefined, undefined, totalPulses]}
          >
            <sphereGeometry args={[0.068, 10, 10]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={activePathway.colorHex}
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </instancedMesh>
        </group>
      )}

      {/* Clean Single Focal Label */}
      <Html position={labelPos} center distanceFactor={6.2} zIndexRange={[5, 0]}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-lg border bg-slate-950/92 px-3 py-1.5 text-center backdrop-blur-md transition-opacity duration-200 ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            borderColor: `${labelColor}aa`,
            boxShadow: `0 0 18px ${labelColor}33`,
          }}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-white">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: labelColor }}
            />
            <span>{labelTitle}</span>
          </div>
          <div className="mt-0.5 max-w-[18rem] truncate font-mono text-[10px] text-slate-300">
            {labelSub}
          </div>
        </div>
      </Html>
    </group>
  );
}

useGLTF.preload('/models/brain.glb', '/draco/');
