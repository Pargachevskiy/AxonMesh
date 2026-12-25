import { useEffect, useState } from 'react';
import { BBB_RULES, getBbbSubstanceById } from '../data/bbbData';
import {
  getBrainPathwayById,
  getBrainRegionById,
  getConsciousnessNetworkById,
  getMemorySystemById,
} from '../data/brainAtlas';
import { getNeurotransmitterById } from '../data/neurotransmitters';
import { getLessonById, TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { useSimStore } from '../store/useSimStore';
import { Icon } from './Icon';

type CardTab = 'core' | 'why' | 'physics';

const CARD_TAB_STORAGE_KEY = 'axonmesh_card_tab';

function loadInitialCardTab(): CardTab {
  try {
    const raw = window.localStorage.getItem(CARD_TAB_STORAGE_KEY);
    if (raw === 'core' || raw === 'why' || raw === 'physics') return raw;
  } catch {
    // ignore storage errors
  }
  return 'core';
}

interface KnowledgeCardProps {
  mobileMode?: boolean;
  onCloseMobile?: () => void;
}

export function KnowledgeCard({
  mobileMode = false,
  onCloseMobile,
}: KnowledgeCardProps = {}) {
  const [activeTab, setActiveTabState] = useState<CardTab>(loadInitialCardTab);
  const [collapsed, setCollapsed] = useState(false);

  const setActiveTab = (tab: CardTab) => {
    setActiveTabState(tab);
    try {
      window.localStorage.setItem(CARD_TAB_STORAGE_KEY, tab);
    } catch {
      // ignore storage errors
    }
  };

  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const caffeineActive = useSimStore((s) => s.caffeineActive);
  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const selectedMemorySystem = useSimStore((s) => s.selectedMemorySystem);
  const selectedConsciousnessNetwork = useSimStore(
    (s) => s.selectedConsciousnessNetwork,
  );
  const brainDetailMode = useSimStore((s) => s.brainDetailMode);
  const selectedSubstructureId = useSimStore((s) => s.selectedSubstructureId);
  const selectedBbbSubstance = useSimStore((s) => s.selectedBbbSubstance);
  const ions = useSimStore((s) => s.simState.ions);

  const nextStep = useSimStore((s) => s.nextStep);
  const prevStep = useSimStore((s) => s.prevStep);
  const toggleCaffeine = useSimStore((s) => s.toggleCaffeine);
  const enterBrainDetailMode = useSimStore((s) => s.enterBrainDetailMode);
  const exitBrainDetailMode = useSimStore((s) => s.exitBrainDetailMode);
  const setSelectedSubstructureId = useSimStore((s) => s.setSelectedSubstructureId);

  useEffect(() => {
    if (!brainDetailMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        exitBrainDetailMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [brainDetailMode, exitBrainDetailMode]);

  const tabBtnClass = (tab: CardTab) =>
    `min-w-0 flex-1 truncate rounded-full px-2 py-1.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
      activeTab === tab
        ? 'bg-md-primary-container text-md-on-primary-container'
        : 'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
    }`;

  if (!mobileMode && collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Развернуть справку"
        aria-label="Развернуть справку"
        className="m3-surface pointer-events-auto flex h-10 items-center gap-2 rounded-full px-3.5 text-[0.8125rem] font-medium text-md-on-surface transition-colors hover:bg-md-surface-high cursor-pointer"
      >
        <Icon name="menu_book" size={18} className="text-md-primary" />
        <span>Справка</span>
        <Icon name="chevron_right" size={16} className="text-md-on-surface-muted" />
      </button>
    );
  }

  const cardShellClass = (tall: boolean) =>
    mobileMode
      ? 'm3-surface-elevated kcard-container pointer-events-auto flex max-h-[58dvh] w-full flex-col rounded-2xl'
      : `m3-surface kcard-container pointer-events-auto flex ${
          tall ? 'max-h-[calc(100dvh-10.5rem)]' : 'max-h-[calc(100dvh-15rem)]'
        } w-[21rem] max-w-[44vw] flex-col rounded-2xl lg:w-[24.5rem] lg:max-w-[34vw] xl:w-[27rem]`;

  const collapseOrCloseBtn = mobileMode && onCloseMobile ? (
    <button
      type="button"
      onClick={onCloseMobile}
      title="Закрыть справку"
      aria-label="Закрыть справку"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
    >
      <Icon name="close" size={18} />
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setCollapsed(true)}
      title="Свернуть справку"
      aria-label="Свернуть справку"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
    >
      <Icon name="chevron_left" size={18} />
    </button>
  );

  if (activeModule === 'bbb') {
    const sub = getBbbSubstanceById(selectedBbbSubstance);
    return (
      <aside
        aria-label="Гематоэнцефалический барьер и разбор веществ"
        className={cardShellClass(true)}
      >
        <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
              <Icon name="shield" size={16} className="text-md-primary" />
              <span>Модуль 4 · ГЭБ</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[0.6875rem] font-medium ${
                  sub.passes
                    ? 'bg-md-positive-container text-md-on-positive-container'
                    : 'bg-md-error-container text-md-on-error-container'
                }`}
              >
                {sub.verdictBadge}
              </span>
              {collapseOrCloseBtn}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: sub.colorHex }}
              />
              <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
                {sub.nameRu}
              </h2>
            </div>
            <span className="shrink-0 rounded-full bg-md-surface-container px-2.5 py-0.5 font-mono text-[0.6875rem] text-md-on-surface-variant">
              {sub.regionTag}
            </span>
          </div>

          <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
            <button
              type="button"
              aria-pressed={activeTab !== 'why'}
              onClick={() => setActiveTab('core')}
              className={tabBtnClass(activeTab === 'why' ? 'core' : activeTab)}
            >
              Тест ГЭБ
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'why'}
              onClick={() => setActiveTab('why')}
              className={tabBtnClass('why')}
            >
              4 правила
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {activeTab !== 'why' && (
            <>
              <div
                className={`rounded-xl border p-3.5 ${
                  sub.passes
                    ? 'border-md-positive/30 bg-md-positive-container/60'
                    : 'border-md-error/30 bg-md-error-container/60'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-medium">
                  {sub.passes ? (
                    <Icon name="check_circle" size={16} className="text-md-positive" />
                  ) : (
                    <Icon name="cancel" size={16} className="text-md-error" />
                  )}
                  <span
                    className={
                      sub.passes
                        ? 'text-md-on-positive-container'
                        : 'text-md-on-error-container'
                    }
                  >
                    {sub.routeLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                  {sub.lookAt3D}
                </p>
              </div>

              <p className="text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                {sub.mechanism}
              </p>

              {/* 4 Pardridge physicochemical metrics */}
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                    Масса (&lt; 400 Da)
                  </div>
                  <div
                    className={`mt-1 font-medium tabular-nums ${
                      sub.mwDa < 400 ? 'text-md-positive' : 'text-md-error'
                    }`}
                  >
                    {sub.mwDa} Da
                  </div>
                </div>
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                    H-связи (&lt; 8)
                  </div>
                  <div
                    className={`mt-1 font-medium tabular-nums ${
                      sub.hBonds < 8 ? 'text-md-positive' : 'text-md-warning'
                    }`}
                  >
                    {sub.hBonds} связей
                  </div>
                </div>
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                    Липофильность (LogP)
                  </div>
                  <div className="mt-1 font-medium text-md-primary tabular-nums">
                    {sub.logP}
                  </div>
                </div>
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                    Насос P-gp
                  </div>
                  <div
                    className={`mt-1 font-medium ${
                      sub.pgpSubstrate ? 'text-md-error' : 'text-md-positive'
                    }`}
                  >
                    {sub.pgpSubstrate ? 'Выбрасывает' : 'Не трогает'}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'why' && (
            <div className="flex flex-col gap-2.5">
              <p className="text-[0.8125rem] text-md-on-surface-variant">
                Критерии Пардриджа (NCBI) для прохождения веществ через ГЭБ:
              </p>
              {BBB_RULES.map((rule, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                >
                  <div className="text-[0.875rem] font-medium text-md-on-surface">
                    {rule.title}
                  </div>
                  <p className="mt-1 text-[0.8125rem] leading-relaxed text-md-on-surface-variant">
                    {rule.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    );
  }

  if (activeModule === 'atlas') {
    if (atlasSubMode === 'consciousness') {
      const c = getConsciousnessNetworkById(selectedConsciousnessNetwork);
      return (
        <aside
          aria-label="Карточка сети сознания"
          className={cardShellClass(true)}
        >
          <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                <Icon name="visibility" size={16} className="text-md-primary" />
                <span>Модуль 3 · Сознание и «наблюдатель»</span>
              </div>
              {collapseOrCloseBtn}
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: c.colorHex }}
              />
              <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
                {c.nameRu}
              </h2>
            </div>

            <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
              <button
                type="button"
                aria-pressed={activeTab === 'core'}
                onClick={() => setActiveTab('core')}
                className={tabBtnClass('core')}
              >
                Где и как
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'why'}
                onClick={() => setActiveTab('why')}
                className={tabBtnClass('why')}
              >
                Роль в «Я»
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                className={tabBtnClass('physics')}
              >
                Как управлять
              </button>
            </div>
          </header>

          <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
            {activeTab === 'core' && (
              <>
                <div
                  className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                  style={{ borderLeftWidth: '3px', borderLeftColor: c.colorHex }}
                >
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                    Где располагается в мозге
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                    {c.locationSummary}
                  </p>
                </div>

                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                    Как работает механизм
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                    {c.mechanism}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'why' && (
              <>
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                    Вклад в ощущение «наблюдателя»
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                    {c.observerRole}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="text-xs font-medium text-md-on-surface-muted">
                    Связи в 3D-модели
                  </div>
                  {c.tracts.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-[0.8125rem] text-md-on-surface"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: c.colorHex }}
                      />
                      <span>{t.name}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'physics' && (
              <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                  <Icon name="lightbulb" size={16} className="text-md-positive" />
                  <span>Прикладное управление</span>
                </div>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                  {c.howToManage}
                </p>
              </div>
            )}
          </div>
        </aside>
      );
    }

    if (atlasSubMode === 'memory') {
      const m = getMemorySystemById(selectedMemorySystem);
      return (
        <aside
          aria-label="Карточка системы памяти"
          className={cardShellClass(true)}
        >
          <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                <Icon name="neurology" size={16} className="text-md-primary" />
                <span>Модуль 3 · Архитектура памяти</span>
              </div>
              {collapseOrCloseBtn}
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: m.colorHex }}
              />
              <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
                {m.nameRu}
              </h2>
            </div>

            <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
              <button
                type="button"
                aria-pressed={activeTab === 'core'}
                onClick={() => setActiveTab('core')}
                className={tabBtnClass('core')}
              >
                Где и как
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'why'}
                onClick={() => setActiveTab('why')}
                className={tabBtnClass('why')}
              >
                Объём и схема
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                className={tabBtnClass('physics')}
              >
                Как меняется
              </button>
            </div>
          </header>

          <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
            {activeTab === 'core' && (
              <>
                <div
                  className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                  style={{ borderLeftWidth: '3px', borderLeftColor: m.colorHex }}
                >
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                    Где располагается в мозге
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                    {m.locationSummary}
                  </p>
                </div>

                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                    Как физически хранится
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                    {m.storageMechanism}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'why' && (
              <>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                    <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                      Объём
                    </div>
                    <div className="mt-1 text-[0.8125rem] font-medium text-md-on-surface">
                      {m.capacity}
                    </div>
                  </div>
                  <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                    <div className="font-sans text-[0.6875rem] text-md-on-surface-muted">
                      Срок хранения
                    </div>
                    <div className="mt-1 text-[0.8125rem] font-medium text-md-primary">
                      {m.duration}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                    Архитектура контура
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                    {m.architecture}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="text-xs font-medium text-md-on-surface-muted">
                    Связи в 3D-модели
                  </div>
                  {m.tracts.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-[0.8125rem] text-md-on-surface"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: m.colorHex }}
                      />
                      <span>{t.name}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'physics' && (
              <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                  <Icon name="lightbulb" size={16} className="text-md-positive" />
                  <span>Как меняется и перезаписывается</span>
                </div>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                  {m.howItChanges}
                </p>
              </div>
            )}
          </div>
        </aside>
      );
    }

    if (atlasSubMode === 'pathways') {
      const p = getBrainPathwayById(selectedBrainPathway);
      return (
        <aside
          aria-label="Карточка пути нейромедиатора"
          className={cardShellClass(true)}
        >
          <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                <Icon name="hub" size={16} className="text-md-primary" />
                <span>Модуль 3 · Нейросеть медиатора</span>
              </div>
              {collapseOrCloseBtn}
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: p.colorHex }}
              />
              <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
                {p.nameRu}
              </h2>
            </div>

            <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
              <button
                type="button"
                aria-pressed={activeTab === 'core'}
                onClick={() => setActiveTab('core')}
                className={tabBtnClass('core')}
              >
                Синтез и сеть
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'why'}
                onClick={() => setActiveTab('why')}
                className={tabBtnClass('why')}
              >
                Функции
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                className={tabBtnClass('physics')}
              >
                Тракты
              </button>
            </div>
          </header>

          <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
            {activeTab === 'core' && (
              <>
                <div
                  className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                  style={{ borderLeftWidth: '3px', borderLeftColor: p.colorHex }}
                >
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                    Где синтезируется (ядро-источник)
                  </div>
                  <p className="mt-1.5 text-[0.875rem] font-medium leading-snug text-md-on-surface">
                    {p.synthesisSite}
                  </p>
                </div>

                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                  <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                    Как распространяется (нейросеть)
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                    {p.networkArchitecture}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'why' && (
              <>
                <p className="text-[0.875rem] leading-relaxed text-md-on-surface">
                  {p.functionSummary}
                </p>
                <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                    <Icon name="lightbulb" size={16} className="text-md-positive" />
                    <span>Прикладной смысл</span>
                  </div>
                  <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                    {p.practical}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'physics' && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-medium text-md-on-surface-muted">
                  Подсвеченные 3D-тракты в мозге
                </div>
                {p.tracts.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-[0.8125rem] text-md-on-surface"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: p.colorHex }}
                    />
                    <span>{t.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      );
    }

    const r = getBrainRegionById(selectedBrainRegion);
    return (
      <div
        className={`pointer-events-auto flex flex-col gap-2.5 ${
          mobileMode
            ? 'w-full'
            : 'w-[21rem] max-w-[44vw] lg:w-[24.5rem] lg:max-w-[34vw] xl:w-[27rem]'
        }`}
      >
        <aside
          aria-label="Карточка зоны мозга"
          className={`${
            mobileMode
              ? 'm3-surface-elevated max-h-[50dvh]'
              : 'm3-surface max-h-[calc(100dvh-14.5rem)]'
          } kcard-container flex flex-col rounded-2xl`}
        >
          <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                {brainDetailMode ? (
                  <>
                    <Icon name="layers" size={16} className="text-md-primary" />
                    <span>Внутренняя архитектура</span>
                  </>
                ) : (
                  <>
                    <Icon name="neurology" size={16} className="text-md-primary" />
                    <span>Модуль 3 · Зона мозга</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {brainDetailMode && selectedSubstructureId && (
                  <button
                    type="button"
                    onClick={() => setSelectedSubstructureId(null)}
                    className="rounded-full bg-md-surface-container px-2.5 py-0.5 text-[0.75rem] font-medium text-md-primary transition-colors hover:bg-md-surface-high cursor-pointer"
                  >
                    Показать все
                  </button>
                )}
                {collapseOrCloseBtn}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: r.colorHex }}
              />
              <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
                {r.nameRu}
              </h2>
            </div>

            {!brainDetailMode && (
              <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
                <button
                  type="button"
                  aria-pressed={activeTab === 'core'}
                  onClick={() => setActiveTab('core')}
                  className={tabBtnClass('core')}
                >
                  Что делает
                </button>
                <button
                  type="button"
                  aria-pressed={activeTab === 'why'}
                  onClick={() => setActiveTab('why')}
                  className={tabBtnClass('why')}
                >
                  Медиаторы
                </button>
                <button
                  type="button"
                  aria-pressed={activeTab === 'physics'}
                  onClick={() => setActiveTab('physics')}
                  className={tabBtnClass('physics')}
                >
                  Практика
                </button>
              </div>
            )}
          </header>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
            {brainDetailMode ? (
              <>
                <p className="text-[0.8125rem] leading-snug text-md-on-surface-variant">
                  Кликните по любой части ниже или прямо на 3D-модели, чтобы подсветить её внутри зоны:
                </p>
                <div className="flex flex-col gap-2">
                  {r.substructures.map((sub) => {
                    const isSelected = selectedSubstructureId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelectedSubstructureId(isSelected ? null : sub.id)
                        }
                        className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-md-surface-container text-md-on-surface'
                            : 'border-md-outline-variant bg-md-surface-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: sub.colorHex,
                                borderLeftWidth: '3px',
                              }
                            : undefined
                        }
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: sub.colorHex }}
                          />
                          <span className="text-[0.875rem] font-medium leading-snug text-md-on-surface">
                            {sub.nameRu}
                          </span>
                        </div>
                        <p className="text-[0.8125rem] leading-relaxed text-md-on-surface-variant">
                          {sub.role}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                {activeTab === 'core' && (
                  <>
                    <div
                      className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                      style={{ borderLeftWidth: '3px', borderLeftColor: r.colorHex }}
                    >
                      <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                        Что здесь обрабатывается
                      </div>
                      <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                        {r.processes}
                      </p>
                    </div>
                    <p className="text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                      {r.networkRole}
                    </p>
                  </>
                )}

                {activeTab === 'why' && (
                  <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                    <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-warning uppercase">
                      Ключевые медиаторы зоны
                    </div>
                    <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                      {r.dominantTransmitters}
                    </p>
                  </div>
                )}

                {activeTab === 'physics' && (
                  <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                      <Icon name="lightbulb" size={16} className="text-md-positive" />
                      <span>Прикладной смысл</span>
                    </div>
                    <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                      {r.practical}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Action button right below the card */}
        {brainDetailMode ? (
          <button
            type="button"
            onClick={exitBrainDetailMode}
            className="m3-surface flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[0.875rem] font-medium text-md-on-surface transition-colors hover:bg-md-surface-high cursor-pointer"
          >
            <Icon name="arrow_back" size={18} className="text-md-primary" />
            <span>Вернуться ко всему мозгу</span>
            <span className="ml-1 rounded-md bg-md-surface-container px-1.5 py-0.5 font-mono text-[0.6875rem] text-md-on-surface-muted">
              Esc
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => enterBrainDetailMode(selectedBrainRegion)}
            className="m3-surface flex w-full items-center justify-between gap-2 rounded-full px-4 py-2.5 text-left transition-colors hover:bg-md-surface-high cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Icon name="layers" size={18} style={{ color: r.colorHex }} />
              <span className="text-[0.875rem] font-medium text-md-on-surface">
                Внутренняя архитектура зоны
              </span>
            </div>
            <span className="shrink-0 font-mono text-[0.75rem] text-md-on-surface-muted">
              2× клик
            </span>
          </button>
        )}
      </div>
    );
  }

  if (activeModule === 'biochemistry') {
    const nt = getNeurotransmitterById(neurotransmitter);
    const isAdenosine = neurotransmitter === 'adenosine';
    const effectiveReleasePct =
      isAdenosine && caffeineActive ? 100 : nt.cleftMetrics.releasePct;
    const effectiveTransmissionPct =
      isAdenosine && caffeineActive ? 100 : nt.cleftMetrics.transmissionPct;
    const effectiveClarityPct =
      isAdenosine && caffeineActive ? 80 : nt.cleftMetrics.signalClarityPct;
    const effectiveHeadline =
      isAdenosine && caffeineActive
        ? 'Кофеин снял тормоз: выброс 100% → Нейрон 2 снова стреляет!'
        : nt.cleftEffectHeadline;
    const effectiveIonLabel =
      isAdenosine && caffeineActive
        ? 'A1/A2A заблокированы → полный вход Na⁺ (+25 mV)'
        : nt.cleftMetrics.ionDirectionLabel;

    return (
      <aside
        aria-label="Карточка нейромедиатора"
        className={cardShellClass(false)}
      >
        {/* Header */}
        <header className="flex flex-col gap-2.5 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
              <Icon name="biotech" size={16} className="text-md-primary" />
              <span>Модуль 2 · Биохимия</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-md-surface-container px-2.5 py-0.5 font-mono text-[0.6875rem] font-medium text-md-on-surface-variant">
                {nt.categoryLabel}
              </span>
              {collapseOrCloseBtn}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: nt.colorHex }}
            />
            <h2 className="text-[1.125rem] font-medium leading-tight tracking-[-0.01em] text-md-on-surface">
              {nt.nameRu}
            </h2>
          </div>

          <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
            <button
              type="button"
              aria-pressed={activeTab === 'core'}
              onClick={() => setActiveTab('core')}
              className={tabBtnClass('core')}
            >
              Влияние в щели
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'why'}
              onClick={() => setActiveTab('why')}
              className={tabBtnClass('why')}
            >
              Смысл и роль
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'physics'}
              onClick={() => setActiveTab('physics')}
              className={tabBtnClass('physics')}
            >
              Физика
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {isAdenosine && (
            <button
              type="button"
              aria-pressed={caffeineActive}
              onClick={toggleCaffeine}
              className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
                caffeineActive
                  ? 'bg-md-positive-container text-md-on-positive-container border border-md-positive/40'
                  : 'bg-md-primary text-md-on-primary hover:bg-[#a8c7fa]'
              }`}
            >
              <Icon name="local_cafe" size={18} filled={caffeineActive} />
              <span>
                {caffeineActive
                  ? 'Кофеин активен — убрать заглушки'
                  : 'Добавить кофеин (заблокировать A1/A2A)'}
              </span>
            </button>
          )}

          {activeTab === 'core' && (
            <>
              <div
                className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5"
                style={{ borderLeftWidth: '3px', borderLeftColor: nt.colorHex }}
              >
                <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
                  <Icon name="monitoring" size={16} style={{ color: nt.colorHex }} />
                  <span>Эффект в синаптической щели</span>
                </div>
                <p className="mt-1.5 text-[0.875rem] font-medium leading-snug text-md-on-surface">
                  {effectiveHeadline}
                </p>

                <div className="mt-3 flex flex-col gap-2.5 font-mono text-xs">
                  <div>
                    <div className="flex justify-between text-md-on-surface-variant">
                      <span className="font-sans">Выброс в щель</span>
                      <span className="font-medium text-md-on-surface tabular-nums">
                        {effectiveReleasePct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-md-surface-highest">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (effectiveReleasePct / 140) * 100)}%`,
                          backgroundColor: nt.colorHex,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-md-on-surface-variant">
                      <span className="font-sans">Отклик Нейрона 2</span>
                      <span className="font-medium text-md-on-surface tabular-nums">
                        {effectiveTransmissionPct === 0
                          ? '0% (ТОРМОЗ)'
                          : `${effectiveTransmissionPct}%`}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-md-surface-highest">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (effectiveTransmissionPct / 140) * 100)}%`,
                          backgroundColor:
                            effectiveTransmissionPct === 0 ? '#8ab4f8' : '#81c995',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-md-on-surface-variant">
                      <span className="font-sans">Точность (сигнал / шум)</span>
                      <span className="font-medium text-md-on-surface tabular-nums">
                        {effectiveClarityPct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-md-surface-highest">
                      <div
                        className="h-full rounded-full bg-md-primary transition-all duration-300"
                        style={{ width: `${effectiveClarityPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-lg bg-md-surface-container px-3 py-1.5 font-mono text-xs text-md-on-surface">
                  {effectiveIonLabel}
                </div>
              </div>

              <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                  <Icon name="visibility" size={16} />
                  <span>На что смотреть в 3D</span>
                </div>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface-variant">
                  {nt.lookAt3D}
                </p>
              </div>
            </>
          )}

          {activeTab === 'why' && (
            <>
              <p className="text-[0.875rem] leading-relaxed text-md-on-surface">
                {nt.summary}
              </p>

              {/* Origin & Co-transmission clarification */}
              <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                <div className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-warning uppercase">
                  Откуда приходит и что совместимо
                </div>
                <div className="mt-1.5 font-mono text-xs text-md-on-surface-muted">
                  Источник:{' '}
                  <span className="text-md-on-surface">{nt.sourceNucleus}</span>
                </div>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-md-on-surface-variant">
                  {nt.coTransmissionNote}
                </p>
              </div>

              <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                  <Icon name="lightbulb" size={16} className="text-md-positive" />
                  <span>Прикладной смысл</span>
                </div>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                  {nt.practical}
                </p>
              </div>
            </>
          )}

          {activeTab === 'physics' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
                <div className="text-[0.6875rem] text-md-on-surface-muted">
                  Ионный механизм
                </div>
                <div className="mt-1 text-[0.875rem] leading-snug text-md-on-surface">
                  {nt.ionMechanism}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="text-[0.6875rem] text-md-on-surface-muted">
                    Рецепторы
                  </div>
                  <div className="mt-1 font-mono text-[0.8125rem] font-medium text-md-primary">
                    {nt.receptorLabel}
                  </div>
                </div>
                <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="text-[0.6875rem] text-md-on-surface-muted">
                    Скорость
                  </div>
                  <div className="mt-1 font-mono text-[0.8125rem] font-medium text-md-primary">
                    {nt.timescale}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3">
                <div className="text-[0.6875rem] text-md-on-surface-muted">
                  Очистка щели
                </div>
                <div className="mt-1 font-mono text-[0.8125rem] text-md-on-surface">
                  {nt.clearance}
                </div>
              </div>

              <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3 font-mono text-xs text-md-on-surface-variant">
                <div>
                  Тип:{' '}
                  <span className="text-md-on-surface">
                    {nt.usesThirdAxon
                      ? 'Метаботропный (GPCR)'
                      : nt.category === 'metabolic'
                        ? 'Пресинаптический GPCR'
                        : 'Ионотропный (прямой канал)'}
                  </span>
                </div>
                <div className="mt-1">
                  Сдвиг Vm2:{' '}
                  <span className="text-md-primary">
                    {nt.postsynapticDeltaMv > 0
                      ? `+${nt.postsynapticDeltaMv} mV (EPSP)`
                      : `${nt.postsynapticDeltaMv} mV (IPSP)`}
                  </span>
                </div>
                <div className="mt-2 text-[0.6875rem] text-md-on-surface-muted">
                  Источники: Purves (NCBI), Kandel, OpenStax.
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  const lesson = getLessonById(tutorialStep);
  const nextLesson =
    tutorialStep < 6
      ? TUTORIAL_LESSONS.find((l) => l.id === tutorialStep + 1)
      : undefined;

  return (
    <aside
      aria-label="Пошаговое интерактивное пособие"
      className={cardShellClass(false)}
    >
      {/* Header */}
      <header className="flex flex-col gap-2 border-b border-md-outline-variant px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[0.75rem] font-medium text-md-primary">
            <Icon name="menu_book" size={16} />
            <span>ШАГ {lesson.id} ИЗ 6</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-md-surface-container px-2.5 py-0.5 font-mono text-[0.6875rem] text-md-on-surface-variant">
              Уровень {lesson.level}
            </span>
            {collapseOrCloseBtn}
          </div>
        </div>

        <h2 className="text-[1.125rem] font-medium leading-snug tracking-[-0.01em] text-md-on-surface">
          {lesson.title}
        </h2>

        {/* M3 Segmented Tabs */}
        <div className="mt-0.5 flex gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-1">
          <button
            type="button"
            aria-pressed={activeTab === 'core'}
            onClick={() => setActiveTab('core')}
            className={tabBtnClass('core')}
          >
            Суть
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'why'}
            onClick={() => setActiveTab('why')}
            className={tabBtnClass('why')}
          >
            Зачем это?
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'physics'}
            onClick={() => setActiveTab('physics')}
            className={tabBtnClass('physics')}
          >
            Физика
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
        {activeTab === 'core' && (
          <>
            <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.04em] text-md-primary uppercase">
                <Icon name="visibility" size={16} />
                <span>На что смотреть в 3D</span>
              </div>
              <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                {lesson.lookAt3D}
              </p>
            </div>

            <p className="text-[0.875rem] leading-relaxed text-md-on-surface-variant">
              {lesson.explanation}
            </p>

            <div className="kcard-facts-grid">
              {lesson.facts.map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-xl border border-md-outline-variant bg-md-surface-low px-2.5 py-2"
                >
                  <div className="text-[0.6875rem] text-md-on-surface-muted">
                    {item.label}
                  </div>
                  <div className="mt-0.5 font-mono text-[0.8125rem] font-medium text-md-primary tabular-nums">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'why' && (
          <>
            <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
              <div className="flex items-center gap-2 text-[0.8125rem] font-medium text-md-warning">
                <Icon name="help" size={16} />
                <span>{lesson.whyItMattersTitle}</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-2 text-[0.875rem] leading-relaxed text-md-on-surface">
                {lesson.whyItMattersPoints.map((pt, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-0.5 text-md-on-surface-muted">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-md-positive/30 bg-md-positive-container/50 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-md-on-positive-container">
                <Icon name="lightbulb" size={16} className="text-md-positive" />
                <span>Главный вывод</span>
              </div>
              <p className="mt-1.5 text-[0.875rem] leading-relaxed text-md-on-surface">
                {lesson.takeaway}
              </p>
            </div>
          </>
        )}

        {activeTab === 'physics' && (
          <div className="flex flex-col gap-3">
            <p className="text-[0.8125rem] text-md-on-surface-variant">
              {lesson.subtitle}
            </p>
            <div className="rounded-xl border border-md-outline-variant bg-md-surface-low p-3.5">
              <div className="mb-2 text-xs font-medium text-md-on-surface">
                Концентрации ионов и потенциалы Нернста
              </div>
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Таблица концентраций ионов и потенциалов Нернста"
              >
                <table className="w-full min-w-[16rem] font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-left text-md-on-surface-muted">
                    <th className="pb-1.5 font-medium">Ион</th>
                    <th className="pb-1.5 font-medium">Внутри</th>
                    <th className="pb-1.5 font-medium">Снаружи</th>
                    <th className="pb-1.5 text-right font-medium">E (Нернст)</th>
                  </tr>
                </thead>
                <tbody className="text-md-on-surface">
                  {Object.values(ions).map((ion) => (
                    <tr
                      key={ion.symbol}
                      className="border-t border-md-outline-variant/60"
                    >
                      <td className="py-1.5 font-medium text-md-primary">
                        {ion.symbol}
                      </td>
                      <td className="py-1.5">{ion.intracellularMm} mM</td>
                      <td className="py-1.5">{ion.extracellularMm} mM</td>
                      <td className="py-1.5 text-right text-md-warning">
                        {ion.equilibriumPotentialMv > 0
                          ? `+${ion.equilibriumPotentialMv}`
                          : ion.equilibriumPotentialMv}{' '}
                        mV
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              <p className="mt-2.5 font-mono text-[0.6875rem] text-md-on-surface-muted">
                Источники: Purves — Neuroscience (NCBI), OpenStax A&amp;P.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <footer className="flex items-center justify-between gap-2 border-t border-md-outline-variant px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={prevStep}
          disabled={tutorialStep === 1}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 py-2 text-[0.8125rem] font-medium text-md-on-surface transition-colors hover:bg-md-surface-high disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
        >
          <Icon name="arrow_back" size={16} />
          <span>Назад</span>
        </button>

        {nextLesson ? (
          <button
            type="button"
            onClick={() => {
              setActiveTab('core');
              nextStep();
            }}
            className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-md-primary px-3.5 py-2 text-[0.8125rem] font-medium text-md-on-primary transition-colors hover:bg-[#a8c7fa] cursor-pointer"
          >
            <span className="truncate">Далее: {nextLesson.shortLabel}</span>
            <Icon name="arrow_forward" size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setActiveTab('core');
              nextStep();
            }}
            className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-md-primary px-3.5 py-2 text-[0.8125rem] font-medium text-md-on-primary transition-colors hover:bg-[#a8c7fa] cursor-pointer"
          >
            <span className="truncate">Модуль 2: Биохимия</span>
            <Icon name="arrow_forward" size={16} />
          </button>
        )}
      </footer>
    </aside>
  );
}
