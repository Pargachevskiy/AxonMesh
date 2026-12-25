import { useEffect } from 'react';
import { Brain, Cpu, FlaskConical, GraduationCap, ShieldAlert } from 'lucide-react';
import { BRAIN_PATHWAYS, BRAIN_REGIONS } from './data/brainAtlas';
import { NEUROTRANSMITTERS } from './data/neurotransmitters';
import { TUTORIAL_LESSONS } from './data/tutorialLessons';
import { SceneCanvas } from './scene/SceneCanvas';
import { useSimStore } from './store/useSimStore';
import { BbbSubstanceSelector } from './ui/BbbSubstanceSelector';
import { ControlPanel } from './ui/ControlPanel';
import { KnowledgeCard } from './ui/KnowledgeCard';
import { Oscilloscope } from './ui/Oscilloscope';
import { ProbeCard } from './ui/ProbeCard';

export function App() {
  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const fontScale = useSimStore((s) => s.fontScale);

  const setActiveModule = useSimStore((s) => s.setActiveModule);
  const setTutorialStep = useSimStore((s) => s.setTutorialStep);
  const setNeurotransmitter = useSimStore((s) => s.setNeurotransmitter);
  const setAtlasSubMode = useSimStore((s) => s.setAtlasSubMode);
  const setSelectedBrainRegion = useSimStore((s) => s.setSelectedBrainRegion);
  const setSelectedBrainPathway = useSimStore((s) => s.setSelectedBrainPathway);

  useEffect(() => {
    document.documentElement.style.fontSize = `${Math.round(fontScale * 100)}%`;
  }, [fontScale]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#050810] text-slate-100">
      {/* 3D Viewport */}
      <SceneCanvas />

      {/* HUD Overlay */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-4">
        {/* Top Bar: Brand + 4-Module Switcher + Active Module Navigation */}
        <header className="relative z-30 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 shadow-lg backdrop-blur-md">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <h1 className="text-[0.95rem] font-bold tracking-wide text-white">
                AxonMesh
              </h1>
            </div>

            {/* 3-Module Switcher */}
            <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveModule('mechanics')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.82rem] font-semibold transition-all cursor-pointer ${
                  activeModule === 'mechanics'
                    ? 'bg-cyan-500/25 text-white ring-1 ring-cyan-400/70'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>1. Механика</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('biochemistry')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.82rem] font-semibold transition-all cursor-pointer ${
                  activeModule === 'biochemistry'
                    ? 'bg-fuchsia-500/25 text-white ring-1 ring-fuchsia-400/70'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <FlaskConical className="h-4 w-4" />
                <span>2. Биохимия</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('atlas')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.82rem] font-semibold transition-all cursor-pointer ${
                  activeModule === 'atlas'
                    ? 'bg-emerald-500/25 text-white ring-1 ring-emerald-400/70'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Brain className="h-4 w-4" />
                <span>3. Атлас мозга</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('bbb')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.82rem] font-semibold transition-all cursor-pointer ${
                  activeModule === 'bbb'
                    ? 'bg-amber-500/25 text-white ring-1 ring-amber-400/70'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                <span>4. ГЭБ</span>
              </button>
            </div>
          </div>

          {/* Context-aware navigation bar */}
          {activeModule === 'mechanics' && (
            <nav
              aria-label="Шаги модуля механики"
              className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur-md"
            >
              {TUTORIAL_LESSONS.map((lesson) => {
                const active = lesson.id === tutorialStep;
                const completed = lesson.id < tutorialStep;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setTutorialStep(lesson.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/25 text-white ring-1 ring-cyan-400/70'
                        : completed
                          ? 'text-slate-200 hover:bg-slate-800/70 hover:text-white'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                    }`}
                  >
                    {lesson.shortLabel}
                  </button>
                );
              })}
            </nav>
          )}

          {activeModule === 'biochemistry' && (
            <nav
              aria-label="Выбор нейромедиатора"
              className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur-md"
            >
              {NEUROTRANSMITTERS.map((nt) => {
                const active = nt.id === neurotransmitter;
                return (
                  <button
                    key={nt.id}
                    type="button"
                    onClick={() => setNeurotransmitter(nt.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-800 text-white ring-1'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            boxShadow: `inset 0 0 0 1px ${nt.colorHex}bb`,
                            backgroundColor: `${nt.colorHex}2a`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: nt.colorHex }}
                    />
                    <span>{nt.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {activeModule === 'atlas' && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              {/* Submode toggle: Pathways vs Regions */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setAtlasSubMode('pathways')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    atlasSubMode === 'pathways'
                      ? 'bg-rose-500/25 text-white ring-1 ring-rose-400/70'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Пути медиаторов
                </button>
                <button
                  type="button"
                  onClick={() => setAtlasSubMode('regions')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    atlasSubMode === 'regions'
                      ? 'bg-cyan-500/25 text-white ring-1 ring-cyan-400/70'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Зоны мозга
                </button>
              </div>

              {/* Pills for either the 4 Pathways or 7 Brain Regions */}
              <nav
                aria-label={
                  atlasSubMode === 'pathways'
                    ? 'Выбор пути нейромедиатора'
                    : 'Выбор зоны мозга'
                }
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur-md"
              >
                {atlasSubMode === 'pathways'
                  ? BRAIN_PATHWAYS.map((p) => {
                      const active = p.id === selectedBrainPathway;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedBrainPathway(p.id)}
                          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                          style={
                            active
                              ? {
                                  boxShadow: `inset 0 0 0 1px ${p.colorHex}bb`,
                                  backgroundColor: `${p.colorHex}2a`,
                                }
                              : undefined
                          }
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: p.colorHex }}
                          />
                          <span>{p.shortLabel}</span>
                        </button>
                      );
                    })
                  : BRAIN_REGIONS.map((r) => {
                      const active = r.id === selectedBrainRegion;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setSelectedBrainRegion(r.id)}
                          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                          style={
                            active
                              ? {
                                  boxShadow: `inset 0 0 0 1px ${r.colorHex}bb`,
                                  backgroundColor: `${r.colorHex}2a`,
                                }
                              : undefined
                          }
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: r.colorHex }}
                          />
                          <span>{r.shortLabel}</span>
                        </button>
                      );
                    })}
              </nav>
            </div>
          )}
          {activeModule === 'bbb' && <BbbSubstanceSelector />}
        </header>

        {/* Middle Side Panels */}
        <div className="my-auto flex items-start justify-between gap-4 py-2">
          <KnowledgeCard />
          <ControlPanel />
        </div>

        {/* Bottom Area */}
        {activeModule === 'atlas' || activeModule === 'bbb' ? (
          <div className="pointer-events-auto mx-auto flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/85 px-4 py-2 font-mono text-xs text-slate-300 shadow-lg backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>
              {activeModule === 'bbb'
                ? 'Гематоэнцефалический барьер (ГЭБ) · Выберите вещество вверху, чтобы проверить прохождение из крови в мозг'
                : `3D Атлас мозга (Apache-2.0) · ЛКМ: вращение 360° · Колесо: зум · ${
                    atlasSubMode === 'regions'
                      ? 'Клик по любой доле мозга для выбора'
                      : 'Светящиеся тракты показывают синтез и пути распространения'
                  }`}
            </span>
          </div>
        ) : (
          <div className="flex flex-col">
            <ProbeCard />
            <Oscilloscope />
          </div>
        )}
      </div>
    </main>
  );
}

export default App;
