import { create } from 'zustand';
import type {
  AtlasSubMode,
  BrainPathwayId,
  BrainRegionId,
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
  brainXray: boolean;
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
  toggleBrainXray: () => void;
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

const initialStep: TutorialStepId = 1;
const initialLesson = getLessonById(initialStep);
const initialSim = createInitialSimulationState(initialLesson.level);

export const useSimStore = create<SimStoreState>((set, get) => ({
  isPlaying: true,
  pauseOnStageChange: false,
  timeScale: 1.0,
  activeModule: 'mechanics',
  tutorialStep: initialStep,
  neurotransmitter: 'glutamate',
  caffeineActive: false,
  atlasSubMode: 'pathways',
  selectedBrainRegion: 'frontal',
  selectedBrainPathway: 'dopamine',
  brainXray: true,
  selectedBbbSubstance: 'caffeine',
  selectedEntityId: null,
  activeLevel: initialLesson.level,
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

  setAtlasSubMode: (mode) => set({ atlasSubMode: mode }),

  setSelectedBrainRegion: (id) =>
    set({
      activeModule: 'atlas',
      atlasSubMode: 'regions',
      selectedBrainRegion: id,
    }),

  setSelectedBrainPathway: (id) =>
    set({
      activeModule: 'atlas',
      atlasSubMode: 'pathways',
      selectedBrainPathway: id,
    }),

  toggleBrainXray: () => set((state) => ({ brainXray: !state.brainXray })),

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
