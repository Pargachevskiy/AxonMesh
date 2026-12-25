import { useEffect, useState } from 'react';
import {
  BRAIN_PATHWAYS,
  BRAIN_REGIONS,
  CONSCIOUSNESS_NETWORKS,
  MEMORY_SYSTEMS,
} from './data/brainAtlas';
import { NEUROTRANSMITTERS } from './data/neurotransmitters';
import { TUTORIAL_LESSONS } from './data/tutorialLessons';
import { SceneCanvas } from './scene/SceneCanvas';
import { useSimStore } from './store/useSimStore';
import { BbbSubstanceSelector } from './ui/BbbSubstanceSelector';
import { ControlPanel } from './ui/ControlPanel';
import { Icon } from './ui/Icon';
import { KnowledgeCard } from './ui/KnowledgeCard';
import { Oscilloscope } from './ui/Oscilloscope';
import { ProbeCard } from './ui/ProbeCard';

type MobileSheet = 'none' | 'knowledge' | 'controls' | 'oscilloscope';

const MODULE_TAB_BASE =
  'flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[0.8125rem] font-medium leading-none transition-colors md:px-3.5 cursor-pointer';
const MODULE_TAB_ACTIVE =
  'bg-md-primary-container text-md-on-primary-container';
const MODULE_TAB_IDLE =
  'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface';

const CHIP_BASE =
  'flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[0.8125rem] font-medium leading-none transition-colors cursor-pointer';
const CHIP_ACTIVE =
  'bg-md-primary-container text-md-on-primary-container';
const CHIP_IDLE =
  'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface';

export function App() {
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>('none');

  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const selectedMemorySystem = useSimStore((s) => s.selectedMemorySystem);
  const selectedConsciousnessNetwork = useSimStore((s) => s.selectedConsciousnessNetwork);
  const fontScale = useSimStore((s) => s.fontScale);
  const isPlaying = useSimStore((s) => s.isPlaying);

  const setActiveModule = useSimStore((s) => s.setActiveModule);
  const setTutorialStep = useSimStore((s) => s.setTutorialStep);
  const setNeurotransmitter = useSimStore((s) => s.setNeurotransmitter);
  const setAtlasSubMode = useSimStore((s) => s.setAtlasSubMode);
  const setSelectedBrainRegion = useSimStore((s) => s.setSelectedBrainRegion);
  const setSelectedBrainPathway = useSimStore((s) => s.setSelectedBrainPathway);
  const setSelectedMemorySystem = useSimStore((s) => s.setSelectedMemorySystem);
  const setSelectedConsciousnessNetwork = useSimStore(
    (s) => s.setSelectedConsciousnessNetwork,
  );
  const fireImpulse = useSimStore((s) => s.fireImpulse);
  const togglePlay = useSimStore((s) => s.togglePlay);

  useEffect(() => {
    document.documentElement.style.fontSize = `${Math.round(fontScale * 100)}%`;
  }, [fontScale]);

  const hasOscilloscope = activeModule === 'mechanics' || activeModule === 'biochemistry';

  useEffect(() => {
    if (!hasOscilloscope && mobileSheet === 'oscilloscope') {
      setMobileSheet('none');
    }
  }, [hasOscilloscope, mobileSheet]);

  const toggleMobileSheet = (sheet: Exclude<MobileSheet, 'none'>) => {
    setMobileSheet((prev) => (prev === sheet ? 'none' : sheet));
  };

  return (
    <main
      onDragStart={(e) => e.preventDefault()}
      className="relative h-dvh w-dvw select-none overflow-hidden bg-md-bg text-md-on-surface"
    >
      {/* 3D Viewport */}
      <SceneCanvas />

      {/* HUD Overlay */}
      <div className="hud-safe-shell pointer-events-none relative z-10 flex h-full w-full flex-col justify-between gap-2 md:gap-0">
        {/* Top App Bar: Brand + 4-Module Switcher + Context Navigation */}
        <header className="relative z-30 flex max-w-full shrink-0 flex-col items-start gap-2 md:flex-row md:flex-wrap md:items-center md:gap-2.5">
          {/* Row 1 on mobile: Brand pinned + horizontally scrollable Module Switcher inside pill */}
          <div className="flex w-full max-w-full items-center gap-2 md:w-auto md:flex-wrap">
            {/* Brand Pill */}
            <div className="m3-surface pointer-events-auto flex h-10 shrink-0 items-center gap-2 rounded-full px-3 sm:px-4">
              <Icon name="neurology" size={20} className="text-md-primary" />
              <h1 className="hidden text-[0.9375rem] font-medium leading-none tracking-[-0.01em] text-md-on-surface sm:block">
                AxonMesh
              </h1>
            </div>

            {/* 4-Module Segmented Switcher */}
            <div
              role="group"
              aria-label="Модули симулятора"
              className="m3-surface no-scrollbar pointer-events-auto flex min-h-10 min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-full p-1 md:flex-none md:overflow-visible"
            >
              <button
                type="button"
                aria-pressed={activeModule === 'mechanics'}
                onClick={() => setActiveModule('mechanics')}
                className={`${MODULE_TAB_BASE} ${
                  activeModule === 'mechanics' ? MODULE_TAB_ACTIVE : MODULE_TAB_IDLE
                }`}
              >
                <Icon
                  name="science"
                  size={16}
                  filled={activeModule === 'mechanics'}
                />
                <span>1. Механика</span>
              </button>
              <button
                type="button"
                aria-pressed={activeModule === 'biochemistry'}
                onClick={() => setActiveModule('biochemistry')}
                className={`${MODULE_TAB_BASE} ${
                  activeModule === 'biochemistry' ? MODULE_TAB_ACTIVE : MODULE_TAB_IDLE
                }`}
              >
                <Icon
                  name="biotech"
                  size={16}
                  filled={activeModule === 'biochemistry'}
                />
                <span>2. Биохимия</span>
              </button>
              <button
                type="button"
                aria-pressed={activeModule === 'atlas'}
                onClick={() => setActiveModule('atlas')}
                className={`${MODULE_TAB_BASE} ${
                  activeModule === 'atlas' ? MODULE_TAB_ACTIVE : MODULE_TAB_IDLE
                }`}
              >
                <Icon
                  name="neurology"
                  size={16}
                  filled={activeModule === 'atlas'}
                />
                <span>3. Атлас мозга</span>
              </button>
              <button
                type="button"
                aria-pressed={activeModule === 'bbb'}
                onClick={() => setActiveModule('bbb')}
                className={`${MODULE_TAB_BASE} ${
                  activeModule === 'bbb' ? MODULE_TAB_ACTIVE : MODULE_TAB_IDLE
                }`}
              >
                <Icon
                  name="shield"
                  size={16}
                  filled={activeModule === 'bbb'}
                />
                <span>4. ГЭБ</span>
              </button>
            </div>
          </div>

          {/* Context-aware navigation bar (horizontally scrollable on phones/tablets) */}
          {activeModule === 'mechanics' && (
            <nav
              aria-label="Шаги модуля механики"
              className="m3-surface no-scrollbar pointer-events-auto flex min-h-10 max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-full p-1 md:flex-wrap md:overflow-visible"
            >
              {TUTORIAL_LESSONS.map((lesson) => {
                const active = lesson.id === tutorialStep;
                const completed = lesson.id < tutorialStep;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTutorialStep(lesson.id)}
                    className={`${CHIP_BASE} ${
                      active
                        ? CHIP_ACTIVE
                        : completed
                          ? 'text-md-on-surface hover:bg-md-surface-high'
                          : CHIP_IDLE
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
              className="m3-surface no-scrollbar pointer-events-auto flex min-h-10 max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-full p-1 md:flex-wrap md:overflow-visible"
            >
              {NEUROTRANSMITTERS.map((nt) => {
                const active = nt.id === neurotransmitter;
                return (
                  <button
                    key={nt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setNeurotransmitter(nt.id)}
                    className={`${CHIP_BASE} ${
                      active
                        ? 'bg-md-surface-highest text-md-on-surface ring-1 ring-inset'
                        : CHIP_IDLE
                    }`}
                    style={
                      active
                        ? { boxShadow: `inset 0 0 0 1px ${nt.colorHex}80` }
                        : undefined
                    }
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: nt.colorHex }}
                    />
                    <span>{nt.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {activeModule === 'atlas' && (
            <div className="no-scrollbar pointer-events-auto flex w-full max-w-full flex-nowrap items-center gap-2 overflow-x-auto md:w-auto md:flex-wrap md:overflow-visible">
              {/* Submode toggle: Pathways vs Regions vs Memory vs Consciousness */}
              <div
                role="group"
                aria-label="Режим атласа мозга"
                className="m3-surface flex min-h-10 shrink-0 items-center gap-0.5 rounded-full p-1"
              >
                <button
                  type="button"
                  aria-pressed={atlasSubMode === 'pathways'}
                  onClick={() => setAtlasSubMode('pathways')}
                  className={`${CHIP_BASE} ${
                    atlasSubMode === 'pathways' ? CHIP_ACTIVE : CHIP_IDLE
                  }`}
                >
                  Пути медиаторов
                </button>
                <button
                  type="button"
                  aria-pressed={atlasSubMode === 'regions'}
                  onClick={() => setAtlasSubMode('regions')}
                  className={`${CHIP_BASE} ${
                    atlasSubMode === 'regions' ? CHIP_ACTIVE : CHIP_IDLE
                  }`}
                >
                  Зоны мозга
                </button>
                <button
                  type="button"
                  aria-pressed={atlasSubMode === 'memory'}
                  onClick={() => setAtlasSubMode('memory')}
                  className={`${CHIP_BASE} ${
                    atlasSubMode === 'memory' ? CHIP_ACTIVE : CHIP_IDLE
                  }`}
                >
                  Память
                </button>
                <button
                  type="button"
                  aria-pressed={atlasSubMode === 'consciousness'}
                  onClick={() => setAtlasSubMode('consciousness')}
                  className={`${CHIP_BASE} ${
                    atlasSubMode === 'consciousness' ? CHIP_ACTIVE : CHIP_IDLE
                  }`}
                >
                  Сознание
                </button>
              </div>

              {/* Filter Chips */}
              <nav
                aria-label={
                  atlasSubMode === 'pathways'
                    ? 'Выбор пути нейромедиатора'
                    : atlasSubMode === 'memory'
                      ? 'Выбор системы памяти'
                      : atlasSubMode === 'consciousness'
                        ? 'Выбор сети сознания'
                        : 'Выбор зоны мозга'
                }
                className="m3-surface flex min-h-10 shrink-0 items-center gap-0.5 rounded-full p-1 md:flex-wrap"
              >
                {atlasSubMode === 'pathways'
                  ? BRAIN_PATHWAYS.map((p) => {
                      const active = p.id === selectedBrainPathway;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedBrainPathway(p.id)}
                          className={`${CHIP_BASE} ${
                            active
                              ? 'bg-md-surface-highest text-md-on-surface'
                              : CHIP_IDLE
                          }`}
                          style={
                            active
                              ? { boxShadow: `inset 0 0 0 1px ${p.colorHex}80` }
                              : undefined
                          }
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: p.colorHex }}
                          />
                          <span>{p.shortLabel}</span>
                        </button>
                      );
                    })
                  : atlasSubMode === 'memory'
                    ? MEMORY_SYSTEMS.map((m) => {
                        const active = m.id === selectedMemorySystem;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSelectedMemorySystem(m.id)}
                            className={`${CHIP_BASE} ${
                              active
                                ? 'bg-md-surface-highest text-md-on-surface'
                                : CHIP_IDLE
                            }`}
                            style={
                              active
                                ? { boxShadow: `inset 0 0 0 1px ${m.colorHex}80` }
                                : undefined
                            }
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: m.colorHex }}
                            />
                            <span>{m.shortLabel}</span>
                          </button>
                        );
                      })
                    : atlasSubMode === 'consciousness'
                      ? CONSCIOUSNESS_NETWORKS.map((c) => {
                          const active = c.id === selectedConsciousnessNetwork;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedConsciousnessNetwork(c.id)}
                              className={`${CHIP_BASE} ${
                                active
                                  ? 'bg-md-surface-highest text-md-on-surface'
                                  : CHIP_IDLE
                              }`}
                              style={
                                active
                                  ? { boxShadow: `inset 0 0 0 1px ${c.colorHex}80` }
                                  : undefined
                              }
                            >
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: c.colorHex }}
                              />
                              <span>{c.shortLabel}</span>
                            </button>
                          );
                        })
                      : BRAIN_REGIONS.map((r) => {
                          const active = r.id === selectedBrainRegion;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedBrainRegion(r.id)}
                              className={`${CHIP_BASE} ${
                                active
                                  ? 'bg-md-surface-highest text-md-on-surface'
                                  : CHIP_IDLE
                              }`}
                              style={
                                active
                                  ? { boxShadow: `inset 0 0 0 1px ${r.colorHex}80` }
                                  : undefined
                              }
                            >
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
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

        {/* Middle Side Panels — Tablet & Desktop (md+), fills exact remaining space with guaranteed gap */}
        <div className="hidden min-h-0 flex-1 items-start justify-between gap-4 py-3 md:flex">
          <KnowledgeCard />
          <ControlPanel />
        </div>

        {/* Floating ProbeCard Overlay (out of flow — never causes layout shifts!) */}
        {hasOscilloscope && (
          <div
            className={`pointer-events-none fixed inset-x-3 bottom-[calc(4.35rem+env(safe-area-inset-bottom,0px))] z-20 flex justify-center md:inset-x-4 md:bottom-[calc(10.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(12.75rem+env(safe-area-inset-bottom,0px))] ${
              mobileSheet !== 'none' ? 'hidden md:flex' : ''
            }`}
          >
            <ProbeCard />
          </div>
        )}

        {/* Bottom Area — Phone (< md): M3 Bottom Sheet + Compact Action Bar */}
        <div className="flex flex-col gap-2 md:hidden">
          {mobileSheet === 'knowledge' && (
            <KnowledgeCard
              mobileMode
              onCloseMobile={() => setMobileSheet('none')}
            />
          )}
          {mobileSheet === 'controls' && (
            <ControlPanel
              mobileMode
              onCloseMobile={() => setMobileSheet('none')}
            />
          )}
          {mobileSheet === 'oscilloscope' && hasOscilloscope && (
            <Oscilloscope
              mobileMode
              onCloseMobile={() => setMobileSheet('none')}
            />
          )}

          {/* Mobile Bottom Action Pill Bar */}
          <nav
            aria-label="Мобильная панель действий"
            className="m3-surface pointer-events-auto flex w-full items-center justify-between gap-1 rounded-full p-1"
          >
            <button
              type="button"
              aria-pressed={mobileSheet === 'knowledge'}
              onClick={() => toggleMobileSheet('knowledge')}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
                mobileSheet === 'knowledge'
                  ? 'bg-md-primary-container text-md-on-primary-container'
                  : 'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
              }`}
            >
              <Icon
                name="menu_book"
                size={18}
                filled={mobileSheet === 'knowledge'}
              />
              <span>Справка</span>
            </button>

            <button
              type="button"
              aria-pressed={mobileSheet === 'controls'}
              onClick={() => toggleMobileSheet('controls')}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
                mobileSheet === 'controls'
                  ? 'bg-md-primary-container text-md-on-primary-container'
                  : 'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
              }`}
            >
              <Icon
                name="tune"
                size={18}
                filled={mobileSheet === 'controls'}
              />
              <span>Пульт</span>
            </button>

            {hasOscilloscope && (
              <button
                type="button"
                aria-pressed={mobileSheet === 'oscilloscope'}
                onClick={() => toggleMobileSheet('oscilloscope')}
                className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
                  mobileSheet === 'oscilloscope'
                    ? 'bg-md-primary-container text-md-on-primary-container'
                    : 'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
                }`}
              >
                <Icon
                  name="monitoring"
                  size={18}
                  filled={mobileSheet === 'oscilloscope'}
                />
                <span>График</span>
              </button>
            )}

            {hasOscilloscope ? (
              <button
                type="button"
                onClick={fireImpulse}
                title="Послать импульс"
                aria-label="Послать импульс"
                className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-full bg-md-primary px-3.5 text-[0.8125rem] font-medium text-md-on-primary transition-colors hover:bg-[#a8c7fa] cursor-pointer"
              >
                <Icon name="electric_bolt" size={18} filled />
                <span className="hidden xs:inline sm:inline">Импульс</span>
              </button>
            ) : (
              <button
                type="button"
                aria-pressed={isPlaying}
                onClick={togglePlay}
                title={isPlaying ? 'Пауза' : 'Старт'}
                aria-label={isPlaying ? 'Пауза' : 'Старт'}
                className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-full bg-md-primary px-3.5 text-[0.8125rem] font-medium text-md-on-primary transition-colors hover:bg-[#a8c7fa] cursor-pointer"
              >
                <Icon name={isPlaying ? 'pause' : 'play_arrow'} size={18} filled />
                <span>{isPlaying ? 'Пауза' : 'Старт'}</span>
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Area — Tablet & Desktop (md+) */}
        <div className="hidden shrink-0 md:block">
          {!hasOscilloscope ? (
            <div className="m3-surface pointer-events-auto mx-auto flex max-w-full items-center gap-2.5 rounded-full px-4 py-2 text-xs text-md-on-surface-variant">
              <span className="h-2 w-2 shrink-0 rounded-full bg-md-positive" />
              <span className="truncate">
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
            <Oscilloscope />
          )}
        </div>
      </div>
    </main>
  );
}

export default App;
