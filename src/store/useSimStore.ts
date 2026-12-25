import { create } from 'zustand';
import type {
  AtlasSubMode,
  BrainPathwayId,
  BrainRegionId,
  ConsciousnessNetworkId,
  MemorySystemId,
} from '../data/brainAtlas';
import type { BbbSubstanceId } from '../data/bbbData';
import type { ProbeEntityId } from '../data/probeEntities';
import { getLessonById } from '../data/tutorialLessons';
import {
  createInitialSimulationState,
  DEFAULT_RESTING_POTENTIAL_MV,
  step,
  triggerImpulse,
} from '../sim/engine';
import type {
  ActionPotentialPhase,
  AppModule,
  KnowledgeLevel,
  NeurotransmitterId,
  PlaceholderSignalMode,
  SimulationState,
  TransmissionStage,
  TutorialStepId,
} from '../sim/types';

export interface SimStoreState {
  isPlaying: boolean;
  pauseOnStageChange: boolean;
  timeScale: number;
  activeModule: AppModule;
  tutorialStep: TutorialStepId;
  neurotransmitter: NeurotransmitterId;
  caffeineActive: boolean;
  atlasSubMode: AtlasSubMode;
  selectedBrainRegion: BrainRegionId;
  selectedBrainPathway: BrainPathwayId;
  selectedMemorySystem: MemorySystemId;
  selectedConsciousnessNetwork: ConsciousnessNetworkId;
  unselectedBrainOpacity: number;
  showCranialNerves: boolean;
  brainDetailMode: boolean;
  selectedSubstructureId: string | null;
  selectedBbbSubstance: BbbSubstanceId;
  selectedEntityId: ProbeEntityId | null;
  activeLevel: KnowledgeLevel;
  signalMode: PlaceholderSignalMode;
  showLabels: boolean;
  fontScale: number;
  voltageMv: number;
  postsynapticVoltageMv: number;
  timeMs: number;
  phase: ActionPotentialPhase;
  transmissionStage: TransmissionStage;
  simState: SimulationState;

  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  stepToNextPhase: () => void;
  setTimeScale: (scale: number) => void;
  setActiveModule: (mod: AppModule) => void;
  setTutorialStep: (stepId: TutorialStepId) => void;
  nextStep: () => void;
  prevStep: () => void;
  setNeurotransmitter: (nt: NeurotransmitterId) => void;
  toggleCaffeine: () => void;
  setAtlasSubMode: (mode: AtlasSubMode) => void;
  setSelectedBrainRegion: (id: BrainRegionId) => void;
  setSelectedBrainPathway: (id: BrainPathwayId) => void;
  setSelectedMemorySystem: (id: MemorySystemId) => void;
  setSelectedConsciousnessNetwork: (id: ConsciousnessNetworkId) => void;
  setUnselectedBrainOpacity: (opacity: number) => void;
  toggleCranialNerves: () => void;
  enterBrainDetailMode: (regionId?: BrainRegionId) => void;
  exitBrainDetailMode: () => void;
  setSelectedSubstructureId: (id: string | null) => void;
  setSelectedBbbSubstance: (id: BbbSubstanceId) => void;
  selectEntity: (id: ProbeEntityId | null) => void;
  setActiveLevel: (level: KnowledgeLevel) => void;
  setSignalMode: (mode: PlaceholderSignalMode) => void;
  toggleLabels: () => void;
  setFontScale: (scale: number) => void;
  fireImpulse: () => void;
  advanceSimulation: (dtMs: number) => void;
  resetSimulation: () => void;
}

const FONT_SCALE_STORAGE_KEY = 'axonmesh_font_scale';
const UI_STATE_STORAGE_KEY = 'axonmesh_ui_state';

const VALID_MODULES: readonly AppModule[] = ['mechanics', 'biochemistry', 'atlas', 'bbb'];
const VALID_ATLAS_MODES: readonly AtlasSubMode[] = [
  'pathways',
  'regions',
  'memory',
  'consciousness',
];
const VALID_MEMORY_SYSTEMS: readonly MemorySystemId[] = [
  'working',
  'episodic',
  'procedural',
  'emotional',
  'consolidation',
];
const VALID_CONSCIOUSNESS_NETWORKS: readonly ConsciousnessNetworkId[] = [
  'dmn',
  'ecn',
  'salience',
  'global_workspace',
];
const VALID_BRAIN_REGIONS: readonly BrainRegionId[] = [
  'frontal',
  'parietal',
  'temporal',
  'occipital',
  'limbic',
  'striatum',
  'callosum',
  'cerebellum',
  'brainstem',
];
const VALID_BRAIN_PATHWAYS: readonly BrainPathwayId[] = [
  'dopamine',
  'norepinephrine',
  'serotonin',
  'acetylcholine',
];
const VALID_NEUROTRANSMITTERS: readonly NeurotransmitterId[] = [
  'glutamate',
  'gaba',
  'dopamine',
  'norepinephrine',
  'acetylcholine',
  'serotonin',
  'adenosine',
];

interface PersistedUiState {
  activeModule: AppModule;
  tutorialStep: TutorialStepId;
  neurotransmitter: NeurotransmitterId;
  atlasSubMode: AtlasSubMode;
  selectedBrainRegion: BrainRegionId;
  selectedBrainPathway: BrainPathwayId;
  selectedMemorySystem: MemorySystemId;
  selectedConsciousnessNetwork: ConsciousnessNetworkId;
  brainDetailMode: boolean;
  unselectedBrainOpacity: number;
  showCranialNerves: boolean;
  selectedBbbSubstance: BbbSubstanceId;
}

function loadPersistedUiState(): PersistedUiState {
  const defaults: PersistedUiState = {
    activeModule: 'mechanics',
    tutorialStep: 1,
    neurotransmitter: 'glutamate',
    atlasSubMode: 'pathways',
    selectedBrainRegion: 'frontal',
    selectedBrainPathway: 'dopamine',
    selectedMemorySystem: 'working',
    selectedConsciousnessNetwork: 'dmn',
    brainDetailMode: false,
    unselectedBrainOpacity: 0.42,
    showCranialNerves: true,
    selectedBbbSubstance: 'caffeine',
  };
  try {
    const raw = window.localStorage.getItem(UI_STATE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedUiState>;
    const stepNum = Number(parsed.tutorialStep);
    const validStep: TutorialStepId =
      Number.isInteger(stepNum) && stepNum >= 1 && stepNum <= 6
        ? (stepNum as TutorialStepId)
        : defaults.tutorialStep;
    const opacityNum = Number(parsed.unselectedBrainOpacity);
    const validOpacity = Number.isFinite(opacityNum)
      ? Math.min(1, Math.max(0, opacityNum))
      : defaults.unselectedBrainOpacity;

    return {
      activeModule:
        parsed.activeModule && VALID_MODULES.includes(parsed.activeModule)
          ? parsed.activeModule
          : defaults.activeModule,
      tutorialStep: validStep,
      neurotransmitter:
        parsed.neurotransmitter && VALID_NEUROTRANSMITTERS.includes(parsed.neurotransmitter)
          ? parsed.neurotransmitter
          : defaults.neurotransmitter,
      atlasSubMode:
        parsed.atlasSubMode && VALID_ATLAS_MODES.includes(parsed.atlasSubMode)
          ? parsed.atlasSubMode
          : defaults.atlasSubMode,
      selectedBrainRegion:
        parsed.selectedBrainRegion && VALID_BRAIN_REGIONS.includes(parsed.selectedBrainRegion)
          ? parsed.selectedBrainRegion
          : defaults.selectedBrainRegion,
      selectedBrainPathway:
        parsed.selectedBrainPathway && VALID_BRAIN_PATHWAYS.includes(parsed.selectedBrainPathway)
          ? parsed.selectedBrainPathway
          : defaults.selectedBrainPathway,
      selectedMemorySystem:
        parsed.selectedMemorySystem && VALID_MEMORY_SYSTEMS.includes(parsed.selectedMemorySystem)
          ? parsed.selectedMemorySystem
          : defaults.selectedMemorySystem,
      selectedConsciousnessNetwork:
        parsed.selectedConsciousnessNetwork &&
        VALID_CONSCIOUSNESS_NETWORKS.includes(parsed.selectedConsciousnessNetwork)
          ? parsed.selectedConsciousnessNetwork
          : defaults.selectedConsciousnessNetwork,
      brainDetailMode:
        typeof parsed.brainDetailMode === 'boolean'
          ? parsed.brainDetailMode
          : defaults.brainDetailMode,
      unselectedBrainOpacity: validOpacity,
      showCranialNerves:
        typeof parsed.showCranialNerves === 'boolean'
          ? parsed.showCranialNerves
          : defaults.showCranialNerves,
      selectedBbbSubstance:
        typeof parsed.selectedBbbSubstance === 'string' && parsed.selectedBbbSubstance.length > 0
          ? (parsed.selectedBbbSubstance as BbbSubstanceId)
          : defaults.selectedBbbSubstance,
    };
  } catch {
    return defaults;
  }
}

function loadInitialFontScale(): number {
  try {
    const raw = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (!raw) return 1.0;
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(1.35, Math.max(0.85, parsed));
    }
  } catch {
    // ignore storage errors
  }
  return 1.0;
}

const persistedUi = loadPersistedUiState();
const initialLesson = getLessonById(persistedUi.tutorialStep);
const initialLevel: KnowledgeLevel =
  persistedUi.activeModule === 'biochemistry' ? 'L3' : initialLesson.level;
const initialSim = createInitialSimulationState(initialLevel);

export const useSimStore = create<SimStoreState>((set, get) => ({
  isPlaying: true,
  pauseOnStageChange: false,
  timeScale: 1.0,
  activeModule: persistedUi.activeModule,
  tutorialStep: persistedUi.tutorialStep,
  neurotransmitter: persistedUi.neurotransmitter,
  caffeineActive: false,
  atlasSubMode: persistedUi.atlasSubMode,
  selectedBrainRegion: persistedUi.selectedBrainRegion,
  selectedBrainPathway: persistedUi.selectedBrainPathway,
  selectedMemorySystem: persistedUi.selectedMemorySystem,
  selectedConsciousnessNetwork: persistedUi.selectedConsciousnessNetwork,
  unselectedBrainOpacity: persistedUi.unselectedBrainOpacity,
  showCranialNerves: persistedUi.showCranialNerves,
  brainDetailMode: persistedUi.brainDetailMode,
  selectedSubstructureId: null,
  selectedBbbSubstance: persistedUi.selectedBbbSubstance,
  selectedEntityId: null,
  activeLevel: initialLevel,
  signalMode: 'auto_pulse',
  showLabels: true,
  fontScale: loadInitialFontScale(),
  voltageMv: initialSim.voltageMv,
  postsynapticVoltageMv: initialSim.postsynapticVoltageMv,
  timeMs: initialSim.timeMs,
  phase: initialSim.phase,
  transmissionStage: initialSim.transmissionStage,
  simState: initialSim,

  togglePlay: () =>
    set((state) => ({
      isPlaying: !state.isPlaying,
      pauseOnStageChange: false,
    })),

  setPlaying: (playing) => set({ isPlaying: playing, pauseOnStageChange: false }),

  stepToNextPhase: () =>
    set((state) => {
      // If on resting Step 1, jump to full-cycle Step 6 so phases actually advance
      if (state.activeModule === 'mechanics' && state.tutorialStep === 1) {
        const step6 = getLessonById(6);
        return {
          tutorialStep: 6,
          activeLevel: step6.level,
          isPlaying: true,
          pauseOnStageChange: true,
          signalMode: 'auto_pulse',
          simState: { ...triggerImpulse(state.simState), activeLevel: step6.level },
        };
      }
      return {
        isPlaying: true,
        pauseOnStageChange: true,
        signalMode: 'auto_pulse',
      };
    }),

  setTimeScale: (scale) => {
    const clamped = Math.min(3, Math.max(0.1, Math.round(scale * 20) / 20));
    set({ timeScale: clamped });
  },

  setActiveModule: (mod) =>
    set((state) => ({
      activeModule: mod,
      activeLevel: mod === 'biochemistry' ? 'L3' : getLessonById(state.tutorialStep).level,
      brainDetailMode: mod === 'atlas' ? state.brainDetailMode : false,
      selectedSubstructureId: mod === 'atlas' ? state.selectedSubstructureId : null,
      isPlaying: true,
      pauseOnStageChange: false,
      signalMode: 'auto_pulse',
      simState: triggerImpulse(state.simState),
    })),

  setTutorialStep: (stepId) => {
    const lesson = getLessonById(stepId);
    set((state) => ({
      activeModule: 'mechanics',
      tutorialStep: stepId,
      activeLevel: lesson.level,
      isPlaying: true,
      pauseOnStageChange: false,
      signalMode: 'auto_pulse',
      simState: {
        ...triggerImpulse(state.simState),
        activeLevel: lesson.level,
      },
    }));
  },

  nextStep: () => {
    const cur = get().tutorialStep;
    if (cur < 6) {
      get().setTutorialStep((cur + 1) as TutorialStepId);
    } else {
      get().setActiveModule('biochemistry');
    }
  },

  prevStep: () => {
    const cur = get().tutorialStep;
    if (cur > 1) {
      get().setTutorialStep((cur - 1) as TutorialStepId);
    }
  },

  setNeurotransmitter: (nt) =>
    set((state) => ({
      activeModule: 'biochemistry',
      neurotransmitter: nt,
      activeLevel: 'L3',
      isPlaying: true,
      pauseOnStageChange: false,
      signalMode: 'auto_pulse',
      simState: triggerImpulse(state.simState),
    })),

  toggleCaffeine: () =>
    set((state) => ({
      caffeineActive: !state.caffeineActive,
      pauseOnStageChange: false,
      simState: triggerImpulse(state.simState),
    })),

  setAtlasSubMode: (mode) =>
    set({
      atlasSubMode: mode,
      brainDetailMode: false,
      selectedSubstructureId: null,
    }),

  setSelectedBrainRegion: (id) =>
    set((state) => ({
      activeModule: 'atlas',
      atlasSubMode: 'regions',
      selectedBrainRegion: id,
      // If user switches region while in detail mode, keep detail mode open and reset substructure selection
      selectedSubstructureId: state.selectedBrainRegion === id ? state.selectedSubstructureId : null,
    })),

  setSelectedBrainPathway: (id) =>
    set({
      activeModule: 'atlas',
      atlasSubMode: 'pathways',
      selectedBrainPathway: id,
      brainDetailMode: false,
      selectedSubstructureId: null,
    }),

  setSelectedMemorySystem: (id) =>
    set({
      activeModule: 'atlas',
      atlasSubMode: 'memory',
      selectedMemorySystem: id,
      brainDetailMode: false,
      selectedSubstructureId: null,
    }),

  setSelectedConsciousnessNetwork: (id) =>
    set({
      activeModule: 'atlas',
      atlasSubMode: 'consciousness',
      selectedConsciousnessNetwork: id,
      brainDetailMode: false,
      selectedSubstructureId: null,
    }),

  setUnselectedBrainOpacity: (opacity) => {
    const clamped = Math.min(1, Math.max(0, Math.round(opacity * 100) / 100));
    set({
      unselectedBrainOpacity: clamped,
    });
  },

  toggleCranialNerves: () =>
    set((state) => ({ showCranialNerves: !state.showCranialNerves })),

  enterBrainDetailMode: (regionId) =>
    set((state) => ({
      activeModule: 'atlas',
      atlasSubMode: 'regions',
      selectedBrainRegion: regionId ?? state.selectedBrainRegion,
      brainDetailMode: true,
      selectedSubstructureId: null,
    })),

  exitBrainDetailMode: () =>
    set({
      brainDetailMode: false,
      selectedSubstructureId: null,
    }),

  setSelectedSubstructureId: (id) => set({ selectedSubstructureId: id }),

  setSelectedBbbSubstance: (id) =>
    set({
      activeModule: 'bbb',
      selectedBbbSubstance: id,
      isPlaying: true,
    }),

  selectEntity: (id) => set({ selectedEntityId: id }),

  setActiveLevel: (level) =>
    set((state) => ({
      activeLevel: level,
      simState: { ...state.simState, activeLevel: level },
    })),

  setSignalMode: (mode) => set({ signalMode: mode }),

  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),

  setFontScale: (scale) => {
    const clamped = Math.min(1.35, Math.max(0.85, Math.round(scale * 20) / 20));
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    set({ fontScale: clamped });
  },

  fireImpulse: () =>
    set((state) => {
      if (state.activeModule === 'biochemistry') {
        return {
          isPlaying: true,
          pauseOnStageChange: false,
          signalMode: 'auto_pulse',
          simState: triggerImpulse(state.simState),
        };
      }
      const nextStepId: TutorialStepId =
        state.tutorialStep === 1 ? 6 : state.tutorialStep;
      const lesson = getLessonById(nextStepId);
      const triggered = triggerImpulse(state.simState);
      return {
        isPlaying: true,
        pauseOnStageChange: false,
        signalMode: 'auto_pulse',
        tutorialStep: nextStepId,
        activeLevel: lesson.level,
        simState: { ...triggered, activeLevel: lesson.level },
      };
    }),

  advanceSimulation: (dtMs) => {
    const {
      isPlaying,
      pauseOnStageChange,
      timeScale,
      signalMode,
      tutorialStep,
      activeModule,
      neurotransmitter,
      caffeineActive,
      simState,
    } = get();
    if (!isPlaying) return;

    const prevStage = simState.transmissionStage;
    const next = step(simState, dtMs, {
      timeScale,
      restingPotentialMv: DEFAULT_RESTING_POTENTIAL_MV,
      signalMode,
      tutorialStep,
      activeModule,
      neurotransmitter,
      caffeineActive,
    });

    const hitNewPhase =
      pauseOnStageChange &&
      next.transmissionStage !== prevStage &&
      next.transmissionStage !== 'idle';

    set({
      simState: next,
      voltageMv: next.voltageMv,
      postsynapticVoltageMv: next.postsynapticVoltageMv,
      timeMs: next.timeMs,
      phase: next.phase,
      transmissionStage: next.transmissionStage,
      isPlaying: hitNewPhase ? false : isPlaying,
      pauseOnStageChange: hitNewPhase ? false : pauseOnStageChange,
    });
  },

  resetSimulation: () => {
    const { activeLevel } = get();
    const fresh = createInitialSimulationState(activeLevel);
    set({
      simState: fresh,
      voltageMv: fresh.voltageMv,
      postsynapticVoltageMv: fresh.postsynapticVoltageMv,
      timeMs: fresh.timeMs,
      phase: fresh.phase,
      transmissionStage: fresh.transmissionStage,
      pauseOnStageChange: false,
    });
  },
}));

// Persist navigation & view selections so page reload keeps the active tab/zone/substance
let lastSavedUiJson = '';
useSimStore.subscribe((state) => {
  const snapshot: PersistedUiState = {
    activeModule: state.activeModule,
    tutorialStep: state.tutorialStep,
    neurotransmitter: state.neurotransmitter,
    atlasSubMode: state.atlasSubMode,
    selectedBrainRegion: state.selectedBrainRegion,
    selectedBrainPathway: state.selectedBrainPathway,
    selectedMemorySystem: state.selectedMemorySystem,
    selectedConsciousnessNetwork: state.selectedConsciousnessNetwork,
    brainDetailMode: state.brainDetailMode,
    unselectedBrainOpacity: state.unselectedBrainOpacity,
    showCranialNerves: state.showCranialNerves,
    selectedBbbSubstance: state.selectedBbbSubstance,
  };
  const json = JSON.stringify(snapshot);
  if (json === lastSavedUiJson) return;
  lastSavedUiJson = json;
  try {
    window.localStorage.setItem(UI_STATE_STORAGE_KEY, json);
  } catch {
    // ignore storage errors
  }
});
