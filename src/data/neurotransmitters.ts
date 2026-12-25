import rawData from '../../data/compiled/l3_neurotransmitters.json';
import type { NeurotransmitterId } from '../sim/types';

export type NeurotransmitterCategory = 'fast_direct' | 'modulator' | 'metabolic';

export interface CleftImpactMetrics {
  readonly releasePct: number;
  readonly transmissionPct: number;
  readonly signalClarityPct: number;
  readonly ionDirectionLabel: string;
}

export interface NeurotransmitterEntry {
  readonly id: NeurotransmitterId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly category: NeurotransmitterCategory;
  readonly categoryLabel: string;
  readonly colorHex: string;
  readonly receptorLabel: string;
  readonly ionMechanism: string;
  readonly postsynapticDeltaMv: number;
  readonly usesThirdAxon: boolean;
  readonly timescale: string;
  readonly clearance: string;
  readonly sourceNucleus: string;
  readonly coTransmissionNote: string;
  readonly cleftEffectHeadline: string;
  readonly cleftMetrics: CleftImpactMetrics;
  readonly cleftActionDetail: string;
  readonly lookAt3D: string;
  readonly summary: string;
  readonly practical: string;
}

export const NEUROTRANSMITTERS: readonly NeurotransmitterEntry[] =
  rawData.neurotransmitters as readonly NeurotransmitterEntry[];

export function getNeurotransmitterById(
  id: NeurotransmitterId,
): NeurotransmitterEntry {
  return NEUROTRANSMITTERS.find((n) => n.id === id) ?? NEUROTRANSMITTERS[0];
}
