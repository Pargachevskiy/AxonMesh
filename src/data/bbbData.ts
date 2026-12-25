import rawBbb from '../../data/compiled/bbb_substances.json';

export type BbbSubstanceId =
  | 'caffeine'
  | 'l_theanine'
  | 'glucose'
  | 'ldopa'
  | 'l_tyrosine'
  | 'alpha_gpc'
  | 'citicoline'
  | 'creatine'
  | 'magnesium_threonate'
  | 'semax'
  | 'selank'
  | 'phenylpiracetam'
  | 'bromantane'
  | 'aniracetam'
  | 'nicotine'
  | 'rhodiola'
  | 'methylene_blue'
  | 'omega3_dha'
  | 'htp5'
  | 'melatonin'
  | 'modafinil'
  | 'phenibut'
  | 'piracetam_noopept'
  | 'lions_mane'
  | 'ginkgo_biloba'
  | 'bacopa'
  | 'gaba_oral'
  | 'dopamine_oral'
  | 'peptides_fake'
  | 'pgp_efflux';

export type BbbRouteType =
  | 'passive_diffusion'
  | 'glut1'
  | 'lat1'
  | 'intranasal_bypass'
  | 'blocked_polar'
  | 'blocked_size'
  | 'efflux_pgp';

export interface BbbRule {
  readonly title: string;
  readonly detail: string;
}

export interface BbbFakeItem {
  readonly name: string;
  readonly verdict: string;
  readonly reason: string;
}

export interface BbbSubstanceEntry {
  readonly id: BbbSubstanceId;
  readonly nameRu: string;
  readonly shortLabel: string;
  readonly regionTag: string;
  readonly passes: boolean;
  readonly route: BbbRouteType;
  readonly routeLabel: string;
  readonly colorHex: string;
  readonly mwDa: number;
  readonly hBonds: number;
  readonly logP: number;
  readonly pgpSubstrate: boolean;
  readonly particleScale: number;
  readonly verdictBadge: string;
  readonly lookAt3D: string;
  readonly mechanism: string;
}

export const BBB_RULES: readonly BbbRule[] = rawBbb.rules;
export const BBB_FAKES: readonly BbbFakeItem[] = rawBbb.hypedFakes;
export const BBB_SUBSTANCES: readonly BbbSubstanceEntry[] =
  rawBbb.substances as unknown as readonly BbbSubstanceEntry[];

export function getBbbSubstanceById(id: BbbSubstanceId): BbbSubstanceEntry {
  return BBB_SUBSTANCES.find((s) => s.id === id) ?? BBB_SUBSTANCES[0];
}
