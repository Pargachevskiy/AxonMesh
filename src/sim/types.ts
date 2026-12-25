/**
 * Pure TypeScript domain types for the AxonMesh biophysical simulation core.
 * Zero React, Three.js, Zustand, or DOM dependencies allowed in src/sim/.
 */

export type KnowledgeLevel = 'L1' | 'L2' | 'L3' | 'L4';

/** Guided interactive tutorial step (1..6) */
export type TutorialStepId = 1 | 2 | 3 | 4 | 5 | 6;

export type AppModule = 'mechanics' | 'biochemistry' | 'atlas' | 'bbb';

export type NeurotransmitterId =
  | 'glutamate'
  | 'gaba'
  | 'dopamine'
  | 'norepinephrine'
  | 'acetylcholine'
  | 'serotonin'
  | 'adenosine';

export type IonSymbol = 'Na+' | 'K+' | 'Ca2+' | 'Cl-';

export interface IonSpecies {
  readonly symbol: IonSymbol;
  readonly valence: number;
  readonly intracellularMm: number;
  readonly extracellularMm: number;
  readonly equilibriumPotentialMv: number;
}

export type ChannelGatingType = 'voltage' | 'ligand' | 'leak' | 'pump';

export interface IonChannelState {
  readonly id: string;
  readonly ion: IonSymbol;
  readonly gating: ChannelGatingType;
  readonly maxConductanceMsCm2: number;
  readonly openProbability: number;
}

export type ActionPotentialPhase =
  | 'resting'
  | 'depolarization'
  | 'overshoot'
  | 'repolarization'
  | 'hyperpolarization'
  | 'refractory';

export type TransmissionStage =
  | 'idle'
  | 'axon_propagation'
  | 'ca_influx_exocytosis'
  | 'cleft_diffusion'
  | 'receptor_binding'
  | 'reuptake_and_response';

export interface SynapseSnapshot {
  readonly presynapticCa2uM: number;
  readonly vesiclesReady: number;
  readonly cleftTransmitterFraction: number;
  readonly boundReceptorFraction: number;
  readonly reuptakeActiveFraction: number;
  readonly reuptakeRatePerMs: number;
}

export type PlaceholderSignalMode = 'auto_pulse' | 'resting' | 'test_wave';

export interface SimulationParams {
  readonly timeScale: number;
  readonly restingPotentialMv: number;
  readonly signalMode: PlaceholderSignalMode;
  readonly tutorialStep: TutorialStepId;
  readonly activeModule: AppModule;
  readonly neurotransmitter: NeurotransmitterId;
  readonly caffeineActive: boolean;
}

export interface SimulationState {
  readonly timeMs: number;
  readonly voltageMv: number;
  readonly postsynapticVoltageMv: number;
  readonly phase: ActionPotentialPhase;
  readonly transmissionStage: TransmissionStage;
  /** Progress of the presynaptic electrical impulse along Axon 1 (0..1, -1 when inactive) */
  readonly axon1PulsePos: number;
  /** Progress of the postsynaptic response in Neuron 2 (0..1, -1 when inactive) */
  readonly neuron2PulsePos: number;
  /** Internal cycle timer in ms for the current step animation */
  readonly pulseElapsedMs: number;
  readonly activeLevel: KnowledgeLevel;
  readonly ions: Readonly<Record<IonSymbol, IonSpecies>>;
  readonly channels: readonly IonChannelState[];
  readonly synapse: SynapseSnapshot;
}
