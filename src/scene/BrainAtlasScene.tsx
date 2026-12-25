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
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCappedTubeGeometry } from './neuronGeometries';
import {
  BRAIN_REGIONS,
  getBrainPathwayById,
  getBrainRegionById,
  getConsciousnessNetworkById,
  getMemorySystemById,
  type BrainPathwayId,
  type BrainRegionId,
} from '../data/brainAtlas';
import { useSimStore } from '../store/useSimStore';

const CLUTTER_REGEX =
  /artery|sinus|vein|spinal|plexus|tentorium|falx|tract|radiation|peduncle|striate branches|meningeal branch|ventricle/i;

function isPeripheralNerve(name: string): boolean {
  // Separate peripheral/cranial nerves (e.g. Lingual nerve, Trigeminal nerve, Optic chiasm, roots)
  // into their own dedicated 'nerves' layer while keeping brainstem nuclei inside 'brainstem'.
  return /(nerve|chiasm|root of)/i.test(name) && !/nucleus/i.test(name);
}

const WHITE_MATTER_PRIORITY_REGEX =
  /corpus callosum|anterior commissure|posterior commissure|white matter|fasciculus/i;

const PULSES_PER_TRACT = 4;

type RegionBucketKey = BrainRegionId | 'nerves' | 'other';

/** Which anatomical region buckets glow softly as targets for each neurotransmitter pathway */
const PATHWAY_TARGET_REGIONS: Readonly<Record<BrainPathwayId, readonly BrainRegionId[]>> = {
  dopamine: ['striatum', 'frontal', 'brainstem'],
  norepinephrine: ['brainstem', 'cerebellum', 'frontal', 'parietal', 'limbic'],
  serotonin: ['brainstem', 'cerebellum', 'limbic', 'frontal', 'temporal'],
  acetylcholine: ['limbic', 'frontal', 'parietal', 'temporal'],
};

interface MergedRegionMesh {
  readonly key: RegionBucketKey;
  readonly geometry: BufferGeometry;
}

interface DetailSubstructureMesh {
  readonly id: string;
  readonly nameRu: string;
  readonly colorHex: string;
  readonly geometry: BufferGeometry;
}

/**
 * Normalizes a GLB sub-mesh geometry while PRESERVING its index buffer.
 * Keeping indexed geometry cuts vertex count ~3x and lets the GPU vertex cache work,
 * giving a huge FPS boost with zero visual quality loss.
 */
function normalizeGeometryIndexed(mesh: Mesh): BufferGeometry | null {
  const src = mesh.geometry;
  const posAttr = src.getAttribute('position');
  if (!posAttr) return null;

  const g = src.clone();
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal') {
      g.deleteAttribute(attrName);
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  // Ensure every geometry in a bucket has an index so mergeGeometries succeeds cleanly
  if (!g.index) {
    const count = posAttr.count;
    const indices =
      count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i = 0; i < count; i += 1) {
      indices[i] = i;
    }
    g.setIndex(Array.from(indices));
  }
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

function classifyMeshRegion(
  name: string,
  regionMatchers: readonly { readonly id: BrainRegionId; readonly re: RegExp }[],
): RegionBucketKey {
  if (WHITE_MATTER_PRIORITY_REGEX.test(name)) {
    return 'callosum';
  }
  for (const rm of regionMatchers) {
    if (rm.re.test(name)) {
      return rm.id;
    }
  }
  return 'other';
}

export function BrainAtlasScene() {
  const { scene } = useGLTF('/models/brain.glb', '/draco/');

  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const selectedMemorySystem = useSimStore((s) => s.selectedMemorySystem);
  const selectedConsciousnessNetwork = useSimStore((s) => s.selectedConsciousnessNetwork);
  const unselectedBrainOpacity = useSimStore((s) => s.unselectedBrainOpacity);
  const showCranialNerves = useSimStore((s) => s.showCranialNerves);
  const brainDetailMode = useSimStore((s) => s.brainDetailMode);
  const selectedSubstructureId = useSimStore((s) => s.selectedSubstructureId);
  const showLabels = useSimStore((s) => s.showLabels);
  const setSelectedBrainRegion = useSimStore((s) => s.setSelectedBrainRegion);
  const enterBrainDetailMode = useSimStore((s) => s.enterBrainDetailMode);
  const setSelectedSubstructureId = useSimStore((s) => s.setSelectedSubstructureId);

  const pulseMeshRef = useRef<InstancedMesh>(null);
  const beaconMatRef = useRef<MeshStandardMaterial>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const pulseClockRef = useRef(0);

  const regionMatchers = useMemo(
    () =>
      BRAIN_REGIONS.map((r) => ({
        id: r.id,
        re: new RegExp(r.meshPattern, 'i'),
      })),
    [],
  );

  /**
   * Performance optimization:
   * Collapses ~273 anatomical cortical/subcortical meshes from brain.glb into 9 indexed
   * BufferGeometries (1 per brain zone) with zero loss of vertex detail.
   * No onPointerOver/Out handlers are attached to avoid 1M-triangle CPU raycasts on mouse move.
   */
  const mergedRegions = useMemo<MergedRegionMesh[]>(() => {
    scene.updateMatrixWorld(true);

    const buckets = new Map<RegionBucketKey, BufferGeometry[]>();
    const pushToBucket = (key: RegionBucketKey, geo: BufferGeometry) => {
      const list = buckets.get(key);
      if (list) list.push(geo);
      else buckets.set(key, [geo]);
    };

    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const rawName = obj.name || obj.parent?.name || '';
      const name = rawName.replace(/_/g, ' ');
      if (CLUTTER_REGEX.test(name)) return;

      const matched: RegionBucketKey = isPeripheralNerve(name)
        ? 'nerves'
        : classifyMeshRegion(name, regionMatchers);
      const normalized = normalizeGeometryIndexed(obj);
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
  }, [scene, regionMatchers]);

  useEffect(() => {
    return () => {
      for (const item of mergedRegions) {
        item.geometry.dispose();
      }
    };
  }, [mergedRegions]);

  /**
   * Internal-architecture detail view for the selected brain region IN PLACE inside the full brain.
   * Built lazily only when brainDetailMode is active: splits the selected zone into its
   * real anatomical substructures while preserving full spatial context of the rest of the brain.
   */
  const detailMeshes = useMemo<readonly DetailSubstructureMesh[] | null>(() => {
    if (!brainDetailMode || atlasSubMode !== 'regions') return null;

    scene.updateMatrixWorld(true);
    const region = getBrainRegionById(selectedBrainRegion);
    const subMatchers = region.substructures.map((sub) => ({
      sub,
      re: new RegExp(sub.meshPattern, 'i'),
    }));

    const subBuckets = new Map<string, BufferGeometry[]>();
    const pushSub = (id: string, geo: BufferGeometry) => {
      const list = subBuckets.get(id);
      if (list) list.push(geo);
      else subBuckets.set(id, [geo]);
    };

    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const rawName = obj.name || obj.parent?.name || '';
      const name = rawName.replace(/_/g, ' ');
      if (CLUTTER_REGEX.test(name) || isPeripheralNerve(name)) return;

      const regionKey = classifyMeshRegion(name, regionMatchers);
      if (regionKey !== selectedBrainRegion) return;

      let matchedSubId = region.substructures[0]?.id ?? 'fallback';
      for (const sm of subMatchers) {
        if (sm.re.test(name)) {
          matchedSubId = sm.sub.id;
          break;
        }
      }

      const normalized = normalizeGeometryIndexed(obj);
      if (normalized) {
        pushSub(matchedSubId, normalized);
      }
    });

    const meshes: DetailSubstructureMesh[] = [];
    for (const sub of region.substructures) {
      const geos = subBuckets.get(sub.id);
      if (!geos || geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        meshes.push({
          id: sub.id,
          nameRu: sub.nameRu,
          colorHex: sub.colorHex,
          geometry: merged,
        });
      }
    }

    return meshes;
  }, [brainDetailMode, atlasSubMode, selectedBrainRegion, scene, regionMatchers]);

  useEffect(() => {
    return () => {
      if (!detailMeshes) return;
      for (const m of detailMeshes) {
        m.geometry.dispose();
      }
    };
  }, [detailMeshes]);

  const activeRegion = getBrainRegionById(selectedBrainRegion);
  const activePathway = getBrainPathwayById(selectedBrainPathway);
  const activeMemory = getMemorySystemById(selectedMemorySystem);
  const activeConsciousness = getConsciousnessNetworkById(selectedConsciousnessNetwork);
  const isMemoryMode = atlasSubMode === 'memory';
  const isConsciousnessMode = atlasSubMode === 'consciousness';
  const hasOverlayTracts =
    atlasSubMode === 'pathways' || isMemoryMode || isConsciousnessMode;
  const activeOverlay = isConsciousnessMode
    ? activeConsciousness
    : isMemoryMode
      ? activeMemory
      : activePathway;

  const regionColorMap = useMemo(
    () => new Map<BrainRegionId, string>(BRAIN_REGIONS.map((r) => [r.id, r.colorHex])),
    [],
  );

  // Build smooth 3D CatmullRom curves & TubeGeometries for the active pathway or memory circuit
  const pathwayTracts = useMemo(() => {
    return activeOverlay.tracts.map((tract) => {
      const curve = new CatmullRomCurve3(
        tract.points.map(([x, y, z]) => new Vector3(x, y, z)),
      );
      const geo = createCappedTubeGeometry(curve, 24, 0.028, 7);
      return { name: tract.name, curve, geo };
    });
  }, [activeOverlay]);

  useEffect(() => {
    return () => {
      for (const t of pathwayTracts) {
        t.geo.dispose();
      }
    };
  }, [pathwayTracts]);

  const totalPulses = pathwayTracts.length * PULSES_PER_TRACT;

  useFrame((_, delta) => {
    if (!hasOverlayTracts) return;
    const store = useSimStore.getState();
    if (store.isPlaying) {
      pulseClockRef.current += Math.min(delta, 0.05) * store.timeScale;
    }
    const tClock = pulseClockRef.current;

    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = 2.0 + Math.sin(tClock * 4) * 0.9;
    }

    if (pulseMeshRef.current) {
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
    // Ignore drag-release from OrbitControls (pointer moved > 4px)
    if (e.delta > 4) return;
    // Do not accidentally switch brain region while inspecting substructures inside a zone
    if (brainDetailMode) return;
    if (atlasSubMode !== 'regions' || key === 'other' || key === 'nerves') return;
    e.stopPropagation();
    setSelectedBrainRegion(key);
  };

  const handleRegionDoubleClick =
    (key: RegionBucketKey) => (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 4) return;
      if (brainDetailMode) return;
      if (atlasSubMode !== 'regions' || key === 'other' || key === 'nerves') return;
      e.stopPropagation();
      enterBrainDetailMode(key);
    };

  const handleSubstructureClick = (subId: string) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    setSelectedSubstructureId(selectedSubstructureId === subId ? null : subId);
  };

  const pathwayTargets = isConsciousnessMode
    ? activeConsciousness.targetRegions
    : isMemoryMode
      ? activeMemory.targetRegions
      : PATHWAY_TARGET_REGIONS[selectedBrainPathway];

  const activeSubstructure = detailMeshes
    ? activeRegion.substructures.find((s) => s.id === selectedSubstructureId) ?? null
    : null;

  const labelPos: [number, number, number] = [0, -1.42, 0];
  const labelTitle = detailMeshes
    ? activeSubstructure
      ? activeSubstructure.nameRu
      : `${activeRegion.nameRu} — разбор`
    : isConsciousnessMode
      ? activeConsciousness.nameRu
      : isMemoryMode
        ? activeMemory.nameRu
        : atlasSubMode === 'pathways'
          ? `Синтез: ${activePathway.shortLabel}`
          : activeRegion.nameRu;
  const labelSub = detailMeshes
    ? 'Кликните по части внутри зоны для акцента'
    : isConsciousnessMode
      ? activeConsciousness.shortTag
      : isMemoryMode
        ? `${activeMemory.capacity} · ${activeMemory.duration}`
        : atlasSubMode === 'pathways'
          ? activePathway.synthesisSite
          : 'Клик — выбор зоны · 2× клик — разбор внутри';
  const labelColor = detailMeshes
    ? (activeSubstructure?.colorHex ?? activeRegion.colorHex)
    : isConsciousnessMode
      ? activeConsciousness.colorHex
      : isMemoryMode
        ? activeMemory.colorHex
        : atlasSubMode === 'pathways'
          ? activePathway.colorHex
          : activeRegion.colorHex;

  // Perceptual power curve: cortical meshes have ~10 overlapping sulci layers, so linear
  // alpha saturates in the first 20%. Mapping slider [0..1] via t^1.85 * 0.28 distributes
  // visual change smoothly across the entire slider and keeps unselected regions translucent.
  const bgAlpha =
    unselectedBrainOpacity <= 0.005
      ? 0
      : Math.pow(unselectedBrainOpacity, 1.85) * 0.28;
  const nerveAlpha =
    unselectedBrainOpacity <= 0.005
      ? 0
      : Math.pow(unselectedBrainOpacity, 1.35) * 0.55;
  const siblingAlpha = Math.min(0.42, bgAlpha + 0.11);

  return (
    <group position={[0, 0.35, 0]}>
      {/* Full 9-zone indexed 3D human brain; in detail mode the active zone splits into substructures IN PLACE */}
      <group scale={22}>
        <group position={[0, -1.6, 0.012]}>
          {mergedRegions.map(({ key, geometry }) => {
            if (key === 'nerves') {
              if (!showCranialNerves || nerveAlpha <= 0.004) return null;
              return (
                <mesh key={key} geometry={geometry}>
                  <meshLambertMaterial
                    color="#cbd5e1"
                    emissive="#38bdf8"
                    emissiveIntensity={0.14}
                    transparent
                    opacity={nerveAlpha}
                    depthWrite={false}
                  />
                </mesh>
              );
            }

            const isRegionMode = atlasSubMode === 'regions';
            const isSelectedRegion = isRegionMode && key === selectedBrainRegion;

            // In detail mode, replace ONLY the selected region mesh with its color-coded substructures in place
            if (detailMeshes && isSelectedRegion) {
              return null;
            }

            const isPathwayTarget =
              !isRegionMode &&
              key !== 'other' &&
              pathwayTargets.includes(key);

            const baseHex =
              key !== 'other' ? (regionColorMap.get(key) ?? '#475569') : '#475569';

            const isHighlighted = isRegionMode ? isSelectedRegion : isPathwayTarget;
            const highlightHex = isRegionMode ? baseHex : activeOverlay.colorHex;

            const opacity = isHighlighted
              ? isRegionMode || isMemoryMode || isConsciousnessMode
                ? Math.min(0.62, bgAlpha + 0.34)
                : Math.min(0.42, bgAlpha + 0.1)
              : bgAlpha;

            if (opacity <= 0.004) {
              return null;
            }

            const color = isHighlighted ? highlightHex : '#475569';
            const emissive = isHighlighted ? highlightHex : '#0f172a';
            const emissiveIntensity = isHighlighted
              ? isRegionMode || isMemoryMode || isConsciousnessMode
                ? 0.45
                : 0.38
              : 0.08;

            return (
              <mesh
                key={key}
                geometry={geometry}
                onClick={handleRegionClick(key)}
                onDoubleClick={handleRegionDoubleClick(key)}
              >
                <meshLambertMaterial
                  color={color}
                  emissive={emissive}
                  emissiveIntensity={emissiveIntensity}
                  transparent
                  opacity={opacity}
                  depthWrite={false}
                />
              </mesh>
            );
          })}

          {/* In-place color-coded substructures of the active zone (same holographic style, preserving whole-brain context) */}
          {detailMeshes &&
            detailMeshes.map((sub) => {
              const hasSelection = selectedSubstructureId !== null;
              const isSelected = selectedSubstructureId === sub.id;

              const opacity = !hasSelection
                ? Math.min(0.62, bgAlpha + 0.34)
                : isSelected
                  ? Math.min(0.68, bgAlpha + 0.42)
                  : siblingAlpha;
              const emissiveIntensity = !hasSelection ? 0.42 : isSelected ? 0.52 : 0.16;

              return (
                <mesh
                  key={sub.id}
                  geometry={sub.geometry}
                  onClick={handleSubstructureClick(sub.id)}
                >
                  <meshLambertMaterial
                    color={sub.colorHex}
                    emissive={sub.colorHex}
                    emissiveIntensity={emissiveIntensity}
                    transparent
                    opacity={opacity}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
        </group>
      </group>

      {/* Active Neurotransmitter Pathways or Memory Circuits Overlay */}
      {!detailMeshes && hasOverlayTracts && (
        <group>
          <mesh position={[...activeOverlay.sourcePoint]}>
            <sphereGeometry args={[0.16, 16, 16]} />
            <meshStandardMaterial
              ref={beaconMatRef}
              color={activeOverlay.colorHex}
              emissive={activeOverlay.colorHex}
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[...activeOverlay.sourcePoint]}>
            <sphereGeometry args={[0.28, 12, 12]} />
            <meshBasicMaterial
              color={activeOverlay.colorHex}
              transparent
              opacity={0.22}
              toneMapped={false}
            />
          </mesh>

          {pathwayTracts.map((tract, i) => (
            <mesh key={`tract-${atlasSubMode}-${activeOverlay.id}-${i}`} geometry={tract.geo}>
              <meshStandardMaterial
                color={activeOverlay.colorHex}
                emissive={activeOverlay.colorHex}
                emissiveIntensity={1.2}
                transparent
                opacity={0.72}
                toneMapped={false}
              />
            </mesh>
          ))}

          <instancedMesh
            key={`pulses-${atlasSubMode}-${activeOverlay.id}`}
            ref={pulseMeshRef}
            args={[undefined, undefined, totalPulses]}
          >
            <sphereGeometry args={[0.068, 10, 10]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={activeOverlay.colorHex}
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </instancedMesh>
        </group>
      )}

      {/* Clean Single Focal Label */}
      <Html position={labelPos} center distanceFactor={6.2} zIndexRange={[100000, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div
          className={`m3-surface pointer-events-none select-none whitespace-nowrap rounded-xl px-3 py-1.5 text-center transition-opacity duration-200 ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-md-on-surface">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: labelColor }}
            />
            <span>{labelTitle}</span>
          </div>
          <div className="mt-0.5 max-w-[20rem] truncate font-mono text-[10px] text-md-on-surface-variant">
            {labelSub}
          </div>
        </div>
      </Html>
    </group>
  );
}

useGLTF.preload('/models/brain.glb', '/draco/');
