import rawAtlas from '../../data/compiled/brain_atlas.json';

export type BrainRegionId =
  | 'frontal'
  | 'parietal'
  | 'temporal'
  | 'occipital'
  | 'limbic'
  | 'striatum'
  | 'callosum'
  | 'cerebellum'
  | 'brainstem';

export type BrainPathwayId =
  | 'dopamine'
  | 'norepinephrine'
  | 'serotonin'
  | 'acetylcholine';

export type MemorySystemId =
  | 'working'
  | 'episodic'
  | 'procedural'
  | 'emotional'
  | 'consolidation';

export type ConsciousnessNetworkId =
  | 'dmn'
  | 'ecn'
  | 'salience'
  | 'global_workspace';

export type AtlasSubMode = 'regions' | 'pathways' | 'memory' | 'consciousness';

export interface BrainSubstructureEntry {
  readonly id: string;
  readonly nameRu: string;
  readonly colorHex: string;
  readonly meshPattern: string;
  readonly role: string;
}

export interface BrainRegionEntry {
  readonly id: BrainRegionId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly meshPattern: string;
  readonly center: readonly [number, number, number];
  readonly processes: string;
  readonly dominantTransmitters: string;
  readonly networkRole: string;
  readonly practical: string;
  readonly substructures: readonly BrainSubstructureEntry[];
}

export interface BrainPathwayTract {
  readonly name: string;
  readonly points: readonly (readonly [number, number, number])[];
}

export interface BrainPathwayEntry {
  readonly id: BrainPathwayId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly synthesisSite: string;
  readonly sourcePoint: readonly [number, number, number];
  readonly highlightPattern: string;
  readonly networkArchitecture: string;
  readonly functionSummary: string;
  readonly practical: string;
  readonly tracts: readonly BrainPathwayTract[];
}

export interface MemorySystemEntry {
  readonly id: MemorySystemId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly targetRegions: readonly BrainRegionId[];
  readonly sourcePoint: readonly [number, number, number];
  readonly locationSummary: string;
  readonly storageMechanism: string;
  readonly capacity: string;
  readonly duration: string;
  readonly architecture: string;
  readonly howItChanges: string;
  readonly tracts: readonly BrainPathwayTract[];
}

export interface ConsciousnessNetworkEntry {
  readonly id: ConsciousnessNetworkId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly targetRegions: readonly BrainRegionId[];
  readonly sourcePoint: readonly [number, number, number];
  readonly shortTag: string;
  readonly locationSummary: string;
  readonly mechanism: string;
  readonly observerRole: string;
  readonly howToManage: string;
  readonly tracts: readonly BrainPathwayTract[];
}

export const BRAIN_REGIONS: readonly BrainRegionEntry[] =
  rawAtlas.regions as unknown as readonly BrainRegionEntry[];

export const BRAIN_PATHWAYS: readonly BrainPathwayEntry[] =
  rawAtlas.pathways as unknown as readonly BrainPathwayEntry[];

export const MEMORY_SYSTEMS: readonly MemorySystemEntry[] =
  rawAtlas.memorySystems as unknown as readonly MemorySystemEntry[];

export const CONSCIOUSNESS_NETWORKS: readonly ConsciousnessNetworkEntry[] =
  rawAtlas.consciousnessNetworks as unknown as readonly ConsciousnessNetworkEntry[];

export function getBrainRegionById(id: BrainRegionId): BrainRegionEntry {
  return BRAIN_REGIONS.find((r) => r.id === id) ?? BRAIN_REGIONS[0];
}

export function getBrainPathwayById(id: BrainPathwayId): BrainPathwayEntry {
  return BRAIN_PATHWAYS.find((p) => p.id === id) ?? BRAIN_PATHWAYS[0];
}

export function getMemorySystemById(id: MemorySystemId): MemorySystemEntry {
  return MEMORY_SYSTEMS.find((m) => m.id === id) ?? MEMORY_SYSTEMS[0];
}

export function getConsciousnessNetworkById(
  id: ConsciousnessNetworkId,
): ConsciousnessNetworkEntry {
  return CONSCIOUSNESS_NETWORKS.find((c) => c.id === id) ?? CONSCIOUSNESS_NETWORKS[0];
}
