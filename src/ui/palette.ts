/**
 * Unified Dual-Coding color palette shared across 3D scene, Oscilloscope, and HUD.
 * Keeps ion, structure, and waveform colors strictly consistent across all layers.
 */

export const ION_COLORS = {
  na: '#22d3ee',
  k: '#818cf8',
  ca: '#f59e0b',
  cl: '#38bdf8',
  mg: '#a78bfa',
} as const;

export const STRUCTURE_COLORS = {
  neuron1Base: '#0284c7',
  neuron1Core: '#0ea5e9',
  neuron1Emissive: '#22d3ee',
  neuron1Branch: '#0369a1',
  neuron1Myelin: '#38bdf8',

  neuron2Base: '#059669',
  neuron2Core: '#10b981',
  neuron2Emissive: '#34d399',
  neuron2Branch: '#047857',

  vesicle: '#fbbf24',
  vesicleEmissive: '#f59e0b',
  mitochondria: '#ea580c',
  mitochondriaEmissive: '#f97316',
  reuptake: '#d946ef',
  reuptakeEmissive: '#e879f9',

  ampaEmissive: '#34d399',
  nmdaBase: '#6366f1',
  nmdaEmissive: '#818cf8',
  mgPlug: '#c4b5fd',
  mgPlugEmissive: '#a78bfa',

  adenosine: '#fca5a5',
  adenosineEmissive: '#ef4444',
  caffeine: '#bef264',
  caffeineEmissive: '#84cc16',
} as const;

export const TRACE_COLORS = {
  neuron1: '#22d3ee',
  neuron1Glow: 'rgba(34, 211, 238, 0.6)',
  neuron2: '#34d399',
  neuron2Glow: 'rgba(52, 211, 153, 0.55)',
  thresholdLine: 'rgba(251, 191, 36, 0.3)',
  restingLine: 'rgba(34, 211, 238, 0.3)',
  gridMajor: 'rgba(148, 163, 184, 0.22)',
  gridMinor: 'rgba(148, 163, 184, 0.07)',
  crosshair: 'rgba(226, 232, 240, 0.45)',
} as const;
