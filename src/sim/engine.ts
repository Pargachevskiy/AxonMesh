/**
 * Pure TypeScript simulation engine supporting both step-by-step guided lessons (Steps 1..6)
 * and full two-neuron synaptic transmission cycles.
 * Real Hodgkin-Huxley / Izhikevich differential equations will be plugged in at Step 1
 * once data/compiled/*.json constants are ready.
 * Zero React, Three.js, Zustand, or DOM imports.
 */

import type {
  ActionPotentialPhase,
  IonChannelState,
  IonSpecies,
  IonSymbol,
  KnowledgeLevel,
  NeurotransmitterId,
  SimulationParams,
  SimulationState,
  TransmissionStage,
  TutorialStepId,
} from './types';

export const DEFAULT_RESTING_POTENTIAL_MV = -70;

const FULL_CYCLE_MS = 4000;
const FULL_CYCLE_PERIOD_MS = 4800;

const PLACEHOLDER_IONS: Readonly<Record<IonSymbol, IonSpecies>> = {
  'Na+': {
    symbol: 'Na+',
    valence: 1,
    intracellularMm: 15,
    extracellularMm: 145,
    equilibriumPotentialMv: 60,
  },
  'K+': {
    symbol: 'K+',
    valence: 1,
    intracellularMm: 140,
    extracellularMm: 4,
    equilibriumPotentialMv: -90,
  },
  'Ca2+': {
    symbol: 'Ca2+',
    valence: 2,
    intracellularMm: 0.0001,
    extracellularMm: 2,
    equilibriumPotentialMv: 120,
  },
  'Cl-': {
    symbol: 'Cl-',
    valence: -1,
    intracellularMm: 10,
    extracellularMm: 110,
    equilibriumPotentialMv: -65,
  },
};

const PLACEHOLDER_CHANNELS: readonly IonChannelState[] = [
  {
    id: 'nav-placeholder',
    ion: 'Na+',
    gating: 'voltage',
    maxConductanceMsCm2: 120,
    openProbability: 0,
  },
  {
    id: 'kv-placeholder',
    ion: 'K+',
    gating: 'voltage',
    maxConductanceMsCm2: 36,
    openProbability: 0.05,
  },
  {
    id: 'leak-placeholder',
    ion: 'K+',
    gating: 'leak',
    maxConductanceMsCm2: 0.3,
    openProbability: 1,
  },
];

export function createInitialSimulationState(
  activeLevel: KnowledgeLevel = 'L1',
): SimulationState {
  return {
    timeMs: 0,
    voltageMv: DEFAULT_RESTING_POTENTIAL_MV,
    postsynapticVoltageMv: DEFAULT_RESTING_POTENTIAL_MV,
    phase: 'resting',
    transmissionStage: 'idle',
    axon1PulsePos: -1,
    neuron2PulsePos: -1,
    pulseElapsedMs: 0,
    activeLevel,
    ions: PLACEHOLDER_IONS,
    channels: PLACEHOLDER_CHANNELS,
    synapse: {
      presynapticCa2uM: 0.1,
      vesiclesReady: 40,
      cleftTransmitterFraction: 0,
      boundReceptorFraction: 0,
      reuptakeActiveFraction: 0,
      reuptakeRatePerMs: 0.05,
    },
  };
}

export function triggerImpulse(state: SimulationState): SimulationState {
  return {
    ...state,
    pulseElapsedMs: 0,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function gaussian(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function stepForTutorial(
  state: SimulationState,
  nextTimeMs: number,
  pulseElapsedMs: number,
  restMv: number,
  tutorialStep: TutorialStepId,
): SimulationState {
  // Step 1: Resting potential (-70 mV) — calm, steady baseline
  if (tutorialStep === 1) {
    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: restMv,
      postsynapticVoltageMv: restMv,
      phase: 'resting',
      transmissionStage: 'idle',
      axon1PulsePos: -1,
      neuron2PulsePos: -1,
      pulseElapsedMs: 0,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1,
        vesiclesReady: 40,
        cleftTransmitterFraction: 0,
        boundReceptorFraction: 0,
        reuptakeActiveFraction: 0,
      },
    };
  }

  // Step 2: Action potential traveling along myelinated Axon 1 (Nodes of Ranvier)
  if (tutorialStep === 2) {
    const cycle = pulseElapsedMs % 2400;
    const pos = cycle <= 1550 ? clamp01(cycle / 1550) : -1;
    const v1 =
      restMv + 110 * gaussian(cycle, 460, 115) - 12 * gaussian(cycle, 820, 150);
    let phase: ActionPotentialPhase = 'resting';
    if (cycle > 250 && cycle <= 430) phase = 'depolarization';
    else if (cycle > 430 && cycle <= 520) phase = 'overshoot';
    else if (cycle > 520 && cycle <= 700) phase = 'repolarization';
    else if (cycle > 700 && cycle <= 1050) phase = 'hyperpolarization';

    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: v1,
      postsynapticVoltageMv: restMv,
      phase,
      transmissionStage: pos >= 0 ? 'axon_propagation' : 'idle',
      axon1PulsePos: pos,
      neuron2PulsePos: -1,
      pulseElapsedMs: cycle,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1,
        cleftTransmitterFraction: 0,
        boundReceptorFraction: 0,
        reuptakeActiveFraction: 0,
      },
    };
  }

  // Step 3: Terminal depolarization -> Ca2+ influx -> vesicle exocytosis
  if (tutorialStep === 3) {
    const cycle = pulseElapsedMs % 2600;
    const pos = cycle <= 700 ? clamp01(0.65 + (cycle / 700) * 0.35) : -1;
    const v1 = restMv + 95 * gaussian(cycle, 550, 130);
    const ca = gaussian(cycle, 1050, 260);
    const cleft = clamp01(gaussian(cycle, 1450, 320) * 0.55);

    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: v1,
      postsynapticVoltageMv: restMv,
      phase: cycle < 850 ? 'depolarization' : 'resting',
      transmissionStage: 'ca_influx_exocytosis',
      axon1PulsePos: pos,
      neuron2PulsePos: -1,
      pulseElapsedMs: cycle,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1 + ca * 12.0,
        vesiclesReady: Math.round(40 - cleft * 12),
        cleftTransmitterFraction: cleft,
        boundReceptorFraction: 0,
        reuptakeActiveFraction: 0,
      },
    };
  }

  // Step 4: Neurotransmitter diffusion across the 20 nm synaptic cleft
  if (tutorialStep === 4) {
    const cycle = pulseElapsedMs % 2800;
    const ca = gaussian(cycle, 450, 220);
    const cleft = clamp01(gaussian(cycle, 1350, 520));
    const bound = clamp01(gaussian(cycle, 1750, 340) * 0.65);

    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: restMv + 45 * gaussian(cycle, 300, 120),
      postsynapticVoltageMv: restMv + 18 * bound,
      phase: 'resting',
      transmissionStage: 'cleft_diffusion',
      axon1PulsePos: -1,
      neuron2PulsePos: -1,
      pulseElapsedMs: cycle,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1 + ca * 8.0,
        vesiclesReady: Math.round(40 - cleft * 10),
        cleftTransmitterFraction: cleft,
        boundReceptorFraction: bound,
        reuptakeActiveFraction: 0,
      },
    };
  }

  // Step 5: Lock-and-key receptor binding -> EPSP -> response in Neuron 2
  if (tutorialStep === 5) {
    const cycle = pulseElapsedMs % 3000;
    const cleft = clamp01(gaussian(cycle, 750, 340));
    const bound = clamp01(gaussian(cycle, 1050, 380));
    const n2Pos =
      cycle >= 950 && cycle <= 2450 ? clamp01((cycle - 950) / 1500) : -1;
    const v2 =
      restMv + 95 * gaussian(cycle, 1320, 175) - 8 * gaussian(cycle, 1760, 180);

    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: restMv,
      postsynapticVoltageMv: v2,
      phase: 'resting',
      transmissionStage: 'receptor_binding',
      axon1PulsePos: -1,
      neuron2PulsePos: n2Pos,
      pulseElapsedMs: cycle,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1,
        vesiclesReady: 34,
        cleftTransmitterFraction: cleft,
        boundReceptorFraction: bound,
        reuptakeActiveFraction: 0,
      },
    };
  }

  // Step 6: Complete end-to-end cycle with Reuptake clearance highlighted
  const t = pulseElapsedMs % FULL_CYCLE_PERIOD_MS;
  const axon1PulsePos = t <= 1300 ? clamp01(t / 1300) : -1;
  const spikeUp = 110 * gaussian(t, 420, 115);
  const undershoot = -12 * gaussian(t, 760, 160);
  const voltageMv = restMv + spikeUp + undershoot;

  const caInflux = gaussian(t, 1420, 220);
  const presynapticCa2uM = 0.1 + caInflux * 12.0;
  const cleftTransmitterFraction = clamp01(gaussian(t, 1950, 380));
  const boundReceptorFraction = clamp01(gaussian(t, 2320, 340));
  const reuptakeActiveFraction = clamp01(gaussian(t, 3000, 380));

  const neuron2PulsePos =
    t >= 2250 && t <= 3750 ? clamp01((t - 2250) / 1500) : -1;
  const epsp = 95 * gaussian(t, 2650, 170) - 8 * gaussian(t, 3050, 180);
  const postsynapticVoltageMv = restMv + epsp;

  let phase: ActionPotentialPhase = 'resting';
  if (t > 220 && t <= 390) phase = 'depolarization';
  else if (t > 390 && t <= 480) phase = 'overshoot';
  else if (t > 480 && t <= 660) phase = 'repolarization';
  else if (t > 660 && t <= 950) phase = 'hyperpolarization';

  let transmissionStage: TransmissionStage = 'idle';
  if (t < 1200) transmissionStage = 'axon_propagation';
  else if (t < 1650) transmissionStage = 'ca_influx_exocytosis';
  else if (t < 2150) transmissionStage = 'cleft_diffusion';
  else if (t < 2550) transmissionStage = 'receptor_binding';
  else if (t < FULL_CYCLE_MS) transmissionStage = 'reuptake_and_response';
  else transmissionStage = 'idle';

  return {
    ...state,
    timeMs: nextTimeMs,
    voltageMv,
    postsynapticVoltageMv,
    phase,
    transmissionStage,
    axon1PulsePos,
    neuron2PulsePos,
    pulseElapsedMs: t,
    synapse: {
      presynapticCa2uM,
      vesiclesReady: Math.round(40 - cleftTransmitterFraction * 12),
      cleftTransmitterFraction,
      boundReceptorFraction,
      reuptakeActiveFraction,
      reuptakeRatePerMs: 0.05,
    },
  };
}

function stepBiochemistry(
  state: SimulationState,
  nextTimeMs: number,
  pulseElapsedMs: number,
  restMv: number,
  nt: NeurotransmitterId,
  caffeineActive: boolean,
): SimulationState {
  const t = pulseElapsedMs % FULL_CYCLE_PERIOD_MS;
  const axon1PulsePos = t <= 1300 ? clamp01(t / 1300) : -1;
  const spikeUp = 110 * gaussian(t, 420, 115);
  const undershoot = -12 * gaussian(t, 760, 160);
  const voltageMv = restMv + spikeUp + undershoot;

  const isFatigued = nt === 'adenosine' && !caffeineActive;
  const releaseScale = isFatigued ? 0.28 : nt === 'dopamine' ? 1.2 : 1.0;

  const caInflux = gaussian(t, 1420, 220) * (isFatigued ? 0.35 : 1.0);
  const presynapticCa2uM = 0.1 + caInflux * 12.0;
  const cleftTransmitterFraction = clamp01(
    gaussian(t, 1950, 380) * releaseScale,
  );
  const boundReceptorFraction = clamp01(
    gaussian(t, 2320, 340) * releaseScale,
  );
  const reuptakeActiveFraction = clamp01(gaussian(t, 3000, 380));

  // Compute neurotransmitter-specific postsynaptic response (EPSP vs IPSP vs modulated)
  let postsynapticVoltageMv = restMv;
  let firesNeuron2 = true;

  if (nt === 'gaba') {
    // IPSP: Cl- influx hyperpolarizes membrane away from threshold (-70 -> -84 mV)
    postsynapticVoltageMv = restMv - 14 * gaussian(t, 2580, 260);
    firesNeuron2 = false;
  } else if (nt === 'serotonin') {
    // Stabilized sub-threshold response (-70 -> -58 mV, calm damping)
    postsynapticVoltageMv = restMv + 12 * gaussian(t, 2650, 300);
    firesNeuron2 = false;
  } else if (isFatigued) {
    // Adenosine suppresses vesicle release -> weak sub-threshold EPSP (-70 -> -60 mV)
    postsynapticVoltageMv = restMv + 10 * gaussian(t, 2650, 240);
    firesNeuron2 = false;
  } else if (nt === 'dopamine') {
    // Amplified EPSP + LTP readiness
    postsynapticVoltageMv =
      restMv + 112 * gaussian(t, 2600, 165) - 8 * gaussian(t, 3020, 170);
  } else if (nt === 'norepinephrine') {
    // Sharpened high signal-to-noise spike
    postsynapticVoltageMv =
      restMv + 104 * gaussian(t, 2580, 125) - 10 * gaussian(t, 2940, 140);
  } else if (nt === 'acetylcholine') {
    // Heightened attention gain
    postsynapticVoltageMv =
      restMv + 106 * gaussian(t, 2620, 160) - 8 * gaussian(t, 3020, 170);
  } else {
    // Glutamate or Adenosine+Caffeine (restored excitatory firing)
    postsynapticVoltageMv =
      restMv + 95 * gaussian(t, 2650, 170) - 8 * gaussian(t, 3050, 180);
  }

  const neuron2PulsePos =
    firesNeuron2 && t >= 2250 && t <= 3750
      ? clamp01((t - 2250) / 1500)
      : -1;

  let phase: ActionPotentialPhase = 'resting';
  if (t > 220 && t <= 390) phase = 'depolarization';
  else if (t > 390 && t <= 480) phase = 'overshoot';
  else if (t > 480 && t <= 660) phase = 'repolarization';
  else if (t > 660 && t <= 950) phase = 'hyperpolarization';

  let transmissionStage: TransmissionStage = 'idle';
  if (t < 1200) transmissionStage = 'axon_propagation';
  else if (t < 1650) transmissionStage = 'ca_influx_exocytosis';
  else if (t < 2150) transmissionStage = 'cleft_diffusion';
  else if (t < 2550) transmissionStage = 'receptor_binding';
  else if (t < FULL_CYCLE_MS) transmissionStage = 'reuptake_and_response';
  else transmissionStage = 'idle';

  return {
    ...state,
    timeMs: nextTimeMs,
    voltageMv,
    postsynapticVoltageMv,
    phase,
    transmissionStage,
    axon1PulsePos,
    neuron2PulsePos,
    pulseElapsedMs: t,
    synapse: {
      presynapticCa2uM,
      vesiclesReady: Math.round(40 - cleftTransmitterFraction * 12),
      cleftTransmitterFraction,
      boundReceptorFraction,
      reuptakeActiveFraction,
      reuptakeRatePerMs: 0.05,
    },
  };
}

export function step(
  state: SimulationState,
  dtMs: number,
  params: SimulationParams,
): SimulationState {
  if (dtMs <= 0) {
    return state;
  }

  const scaledDt = dtMs * Math.max(0, params.timeScale);
  const nextTimeMs = state.timeMs + scaledDt;

  if (params.signalMode === 'resting') {
    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: params.restingPotentialMv,
      postsynapticVoltageMv: params.restingPotentialMv,
      phase: 'resting',
      transmissionStage: 'idle',
      axon1PulsePos: -1,
      neuron2PulsePos: -1,
      pulseElapsedMs: 0,
      synapse: {
        ...state.synapse,
        presynapticCa2uM: 0.1,
        cleftTransmitterFraction: 0,
        boundReceptorFraction: 0,
        reuptakeActiveFraction: 0,
      },
    };
  }

  if (params.signalMode === 'test_wave') {
    const wave = params.restingPotentialMv + Math.sin(nextTimeMs * 0.012) * 12;
    return {
      ...state,
      timeMs: nextTimeMs,
      voltageMv: wave,
      postsynapticVoltageMv: params.restingPotentialMv,
      phase: 'resting',
      transmissionStage: 'idle',
      axon1PulsePos: -1,
      neuron2PulsePos: -1,
      pulseElapsedMs: 0,
    };
  }

  const nextPulseElapsed = Math.max(0, state.pulseElapsedMs) + scaledDt;

  if (params.activeModule === 'biochemistry') {
    return stepBiochemistry(
      state,
      nextTimeMs,
      nextPulseElapsed,
      params.restingPotentialMv,
      params.neurotransmitter,
      params.caffeineActive,
    );
  }

  return stepForTutorial(
    state,
    nextTimeMs,
    nextPulseElapsed,
    params.restingPotentialMv,
    params.tutorialStep,
  );
}
