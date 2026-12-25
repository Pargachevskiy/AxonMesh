import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Coffee,
  Eye,
  FlaskConical,
  HelpCircle,
  Network,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { BBB_FAKES, BBB_RULES, getBbbSubstanceById } from '../data/bbbData';
import { getBrainPathwayById, getBrainRegionById } from '../data/brainAtlas';
import { getNeurotransmitterById } from '../data/neurotransmitters';
import { getLessonById, TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { useSimStore } from '../store/useSimStore';

type CardTab = 'core' | 'why' | 'physics';

export function KnowledgeCard() {
  const [activeTab, setActiveTab] = useState<CardTab>('core');

  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const caffeineActive = useSimStore((s) => s.caffeineActive);
  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  const selectedBrainRegion = useSimStore((s) => s.selectedBrainRegion);
  const selectedBrainPathway = useSimStore((s) => s.selectedBrainPathway);
  const selectedBbbSubstance = useSimStore((s) => s.selectedBbbSubstance);
  const ions = useSimStore((s) => s.simState.ions);

  const nextStep = useSimStore((s) => s.nextStep);
  const prevStep = useSimStore((s) => s.prevStep);
  const toggleCaffeine = useSimStore((s) => s.toggleCaffeine);

  const tabBtnClass = (tab: CardTab) =>
    `flex-1 rounded-lg py-1.5 text-[0.82rem] font-semibold transition-colors cursor-pointer ${
      activeTab === tab
        ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/50'
        : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
    }`;

  if (activeModule === 'bbb') {
    const sub = getBbbSubstanceById(selectedBbbSubstance);
    return (
      <aside
        aria-label="Гематоэнцефалический барьер и разбор веществ"
        className="pointer-events-auto flex max-h-[calc(100vh-11rem)] w-[27.5rem] max-w-[35vw] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl backdrop-blur-md"
      >
        <header className="flex flex-col gap-2 border-b border-slate-800/80 px-5 pt-4 pb-3">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              <span>МОДУЛЬ 4 · ГЭБ (БАРЬЕР)</span>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[0.7rem] font-bold ${
                sub.passes
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-red-400/60 bg-red-500/20 text-red-200'
              }`}
            >
              {sub.verdictBadge}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{
                  backgroundColor: sub.colorHex,
                  boxShadow: `0 0 12px ${sub.colorHex}`,
                }}
              />
              <h2 className="text-[1.125rem] font-bold leading-tight text-white">
                {sub.nameRu}
              </h2>
            </div>
            <span className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[0.68rem] text-slate-300">
              {sub.regionTag}
            </span>
          </div>

          <div className="mt-1 flex gap-1.5 rounded-xl bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('core')}
              className={tabBtnClass('core')}
            >
              Тест ГЭБ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('why')}
              className={tabBtnClass('why')}
            >
              4 правила
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('physics')}
              className={tabBtnClass('physics')}
            >
              Список фейков
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {activeTab === 'core' && (
            <>
              <div
                className={`rounded-xl border p-3.5 ${
                  sub.passes
                    ? 'border-emerald-500/40 bg-emerald-950/30'
                    : 'border-red-500/40 bg-red-950/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                  {sub.passes ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-400" />
                  )}
                  <span className={sub.passes ? 'text-emerald-200' : 'text-red-200'}>
                    {sub.routeLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-[0.88rem] leading-relaxed text-slate-100">
                  {sub.lookAt3D}
                </p>
              </div>

              <p className="text-[0.88rem] leading-relaxed text-slate-200">
                {sub.mechanism}
              </p>

              {/* 4 Pardridge physicochemical metrics */}
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <div className="text-[0.68rem] text-slate-400">Масса (&lt; 400 Da)</div>
                  <div
                    className={`mt-0.5 font-bold ${
                      sub.mwDa < 400 ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {sub.mwDa} Da
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <div className="text-[0.68rem] text-slate-400">H-связи (&lt; 8)</div>
                  <div
                    className={`mt-0.5 font-bold ${
                      sub.hBonds < 8 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {sub.hBonds} связей
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <div className="text-[0.68rem] text-slate-400">Липофильность (LogP)</div>
                  <div className="mt-0.5 font-bold text-cyan-300">{sub.logP}</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <div className="text-[0.68rem] text-slate-400">Насос P-gp</div>
                  <div
                    className={`mt-0.5 font-bold ${
                      sub.pgpSubstrate ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {sub.pgpSubstrate ? 'Выбрасывает!' : 'Не трогает'}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'why' && (
            <div className="flex flex-col gap-2.5">
              <p className="text-[0.85rem] text-slate-300">
                Критерии Пардриджа (NCBI) для прохождения веществ через ГЭБ:
              </p>
              {BBB_RULES.map((rule, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-slate-900/80 p-3"
                >
                  <div className="text-[0.86rem] font-bold text-cyan-300">
                    {rule.title}
                  </div>
                  <p className="mt-1 text-[0.83rem] leading-relaxed text-slate-200">
                    {rule.detail}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'physics' && (
            <div className="flex flex-col gap-2.5">
              <p className="text-[0.83rem] text-amber-200">
                Расфоршенные БАДы и «ноотропы», которые не проходят ГЭБ или не имеют доказанной работы у здоровых:
              </p>
              {BBB_FAKES.map((fake, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-red-500/30 bg-red-950/20 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[0.86rem] font-bold text-white">
                      {fake.name}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[0.72rem] font-semibold text-red-300">
                    Вердикт: {fake.verdict}
                  </div>
                  <p className="mt-1 text-[0.82rem] leading-relaxed text-slate-200">
                    {fake.reason}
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
    if (atlasSubMode === 'pathways') {
      const p = getBrainPathwayById(selectedBrainPathway);
      return (
        <aside
          aria-label="Карточка пути нейромедиатора"
          className="pointer-events-auto flex max-h-[calc(100vh-11rem)] w-[27rem] max-w-[34vw] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl backdrop-blur-md"
        >
          <header className="flex flex-col gap-2 border-b border-slate-800/80 px-5 pt-4 pb-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-mono font-semibold text-emerald-300">
                <Network className="h-4 w-4" />
                <span>МОДУЛЬ 3 · НЕЙРОСЕТЬ МЕДИАТОРА</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{
                  backgroundColor: p.colorHex,
                  boxShadow: `0 0 12px ${p.colorHex}`,
                }}
              />
              <h2 className="text-[1.125rem] font-bold leading-tight text-white">
                {p.nameRu}
              </h2>
            </div>

            <div className="mt-1 flex gap-1.5 rounded-xl bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('core')}
                className={tabBtnClass('core')}
              >
                Синтез и сеть
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('why')}
                className={tabBtnClass('why')}
              >
                Функции
              </button>
              <button
                type="button"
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
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: `${p.colorHex}55`,
                    backgroundColor: `${p.colorHex}16`,
                  }}
                >
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-200">
                    Где синтезируется (ядро-источник)
                  </div>
                  <p className="mt-1.5 text-[0.92rem] font-semibold leading-snug text-white">
                    {p.synthesisSite}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-cyan-300">
                    Как распространяется (нейросеть)
                  </div>
                  <p className="mt-1.5 text-[0.88rem] leading-relaxed text-slate-100">
                    {p.networkArchitecture}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'why' && (
              <>
                <p className="text-[0.92rem] leading-relaxed text-slate-100">
                  {p.functionSummary}
                </p>
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Прикладной смысл</span>
                  </div>
                  <p className="mt-1.5 text-[0.88rem] leading-relaxed text-slate-100">
                    {p.practical}
                  </p>
                </div>
              </>
            )}

            {activeTab === 'physics' && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-slate-300">
                  Подсвеченные 3D-тракты в мозге:
                </div>
                {p.tracts.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-[0.82rem] text-slate-100"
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
      <aside
        aria-label="Карточка зоны мозга"
        className="pointer-events-auto flex max-h-[calc(100vh-11rem)] w-[27rem] max-w-[34vw] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl backdrop-blur-md"
      >
        <header className="flex flex-col gap-2 border-b border-slate-800/80 px-5 pt-4 pb-3">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-cyan-300">
              <Brain className="h-4 w-4" />
              <span>МОДУЛЬ 3 · ЗОНА МОЗГА</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{
                backgroundColor: r.colorHex,
                boxShadow: `0 0 12px ${r.colorHex}`,
              }}
            />
            <h2 className="text-[1.125rem] font-bold leading-tight text-white">
              {r.nameRu}
            </h2>
          </div>

          <div className="mt-1 flex gap-1.5 rounded-xl bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('core')}
              className={tabBtnClass('core')}
            >
              Что делает
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('why')}
              className={tabBtnClass('why')}
            >
              Медиаторы
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('physics')}
              className={tabBtnClass('physics')}
            >
              Практика
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {activeTab === 'core' && (
            <>
              <div
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: `${r.colorHex}55`,
                  backgroundColor: `${r.colorHex}14`,
                }}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-200">
                  Что здесь обрабатывается
                </div>
                <p className="mt-1.5 text-[0.9rem] leading-relaxed text-white">
                  {r.processes}
                </p>
              </div>
              <p className="text-[0.88rem] leading-relaxed text-slate-200">
                {r.networkRole}
              </p>
            </>
          )}

          {activeTab === 'why' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                Ключевые медиаторы зоны
              </div>
              <p className="mt-1.5 text-[0.9rem] leading-relaxed text-slate-100">
                {r.dominantTransmitters}
              </p>
            </div>
          )}

          {activeTab === 'physics' && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Прикладной смысл</span>
              </div>
              <p className="mt-1.5 text-[0.9rem] leading-relaxed text-slate-100">
                {r.practical}
              </p>
            </div>
          )}
        </div>
      </aside>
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
        className="pointer-events-auto flex max-h-[calc(100vh-15.5rem)] w-[27rem] max-w-[34vw] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl backdrop-blur-md"
      >
        {/* Header */}
        <header className="flex flex-col gap-2 border-b border-slate-800/80 px-5 pt-4 pb-3">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-fuchsia-300">
              <FlaskConical className="h-4 w-4" />
              <span>МОДУЛЬ 2 · БИОХИМИЯ</span>
            </div>
            <span
              className="rounded-md border px-2 py-0.5 font-mono text-xs font-medium"
              style={{
                borderColor: `${nt.colorHex}77`,
                backgroundColor: `${nt.colorHex}20`,
                color: nt.colorHex,
              }}
            >
              {nt.categoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{
                backgroundColor: nt.colorHex,
                boxShadow: `0 0 12px ${nt.colorHex}`,
              }}
            />
            <h2 className="text-lg font-bold leading-tight text-white">
              {nt.nameRu}
            </h2>
          </div>

          {/* 3 clean tabs — no walls of text */}
          <div className="mt-1 flex gap-1.5 rounded-xl bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('core')}
              className={tabBtnClass('core')}
            >
              Влияние в щели
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('why')}
              className={tabBtnClass('why')}
            >
              Смысл и роль
            </button>
            <button
              type="button"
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
              onClick={toggleCaffeine}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-[0.85rem] font-semibold transition-all cursor-pointer ${
                caffeineActive
                  ? 'border-lime-400/75 bg-lime-500/20 text-lime-100 shadow-[0_0_18px_rgba(132,204,22,0.28)]'
                  : 'border-amber-400/60 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
              }`}
            >
              <Coffee className="h-4 w-4" />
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
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: `${nt.colorHex}55`,
                  backgroundColor: `${nt.colorHex}14`,
                }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-200">
                  <Activity className="h-4 w-4 shrink-0" style={{ color: nt.colorHex }} />
                  <span>Эффект в синаптической щели</span>
                </div>
                <p className="mt-1.5 text-[0.92rem] font-semibold leading-snug text-white">
                  {effectiveHeadline}
                </p>

                <div className="mt-3 flex flex-col gap-2.5 font-mono text-xs">
                  <div>
                    <div className="flex justify-between text-slate-200">
                      <span>Выброс в щель</span>
                      <span className="font-semibold">{effectiveReleasePct}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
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
                    <div className="flex justify-between text-slate-200">
                      <span>Отклик Нейрона 2</span>
                      <span className="font-semibold">
                        {effectiveTransmissionPct === 0
                          ? '0% (ТОРМОЗ)'
                          : `${effectiveTransmissionPct}%`}
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (effectiveTransmissionPct / 140) * 100)}%`,
                          backgroundColor:
                            effectiveTransmissionPct === 0 ? '#38bdf8' : '#34d399',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-200">
                      <span>Точность (сигнал / шум)</span>
                      <span className="font-semibold">{effectiveClarityPct}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full bg-cyan-400 transition-all duration-300"
                        style={{ width: `${effectiveClarityPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-lg bg-slate-950/85 px-3 py-1.5 font-mono text-xs text-cyan-200">
                  {effectiveIonLabel}
                </div>
              </div>

              <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/30 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">
                  <Eye className="h-4 w-4 shrink-0" />
                  <span>На что смотреть в 3D</span>
                </div>
                <p className="mt-1.5 text-[0.88rem] leading-relaxed text-slate-100">
                  {nt.lookAt3D}
                </p>
              </div>
            </>
          )}

          {activeTab === 'why' && (
            <>
              <p className="text-[0.92rem] leading-relaxed text-slate-100">
                {nt.summary}
              </p>

              {/* Origin & Co-transmission clarification */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                  Откуда приходит и что совместимо
                </div>
                <div className="mt-1.5 font-mono text-xs text-slate-200">
                  Источник: <span className="text-white">{nt.sourceNucleus}</span>
                </div>
                <p className="mt-1.5 text-[0.85rem] leading-relaxed text-slate-200">
                  {nt.coTransmissionNote}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Прикладной смысл</span>
                </div>
                <p className="mt-1.5 text-[0.88rem] leading-relaxed text-slate-100">
                  {nt.practical}
                </p>
              </div>
            </>
          )}

          {activeTab === 'physics' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                <div className="text-xs text-slate-400">Ионный механизм</div>
                <div className="mt-1 text-[0.85rem] leading-snug text-slate-100">
                  {nt.ionMechanism}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                  <div className="text-xs text-slate-400">Рецепторы</div>
                  <div className="mt-1 font-mono text-[0.82rem] font-semibold text-cyan-300">
                    {nt.receptorLabel}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                  <div className="text-xs text-slate-400">Скорость</div>
                  <div className="mt-1 font-mono text-[0.82rem] font-semibold text-cyan-300">
                    {nt.timescale}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div className="text-xs text-slate-400">Очистка щели</div>
                <div className="mt-1 font-mono text-[0.82rem] text-slate-100">
                  {nt.clearance}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 font-mono text-xs text-slate-300">
                <div>
                  Тип:{' '}
                  <span className="text-white">
                    {nt.usesThirdAxon
                      ? 'Метаботропный (GPCR)'
                      : nt.category === 'metabolic'
                        ? 'Пресинаптический GPCR'
                        : 'Ионотропный (прямой канал)'}
                  </span>
                </div>
                <div className="mt-1">
                  Сдвиг Vm2:{' '}
                  <span className="text-cyan-300">
                    {nt.postsynapticDeltaMv > 0
                      ? `+${nt.postsynapticDeltaMv} mV (EPSP)`
                      : `${nt.postsynapticDeltaMv} mV (IPSP)`}
                  </span>
                </div>
                <div className="mt-2 text-[0.7rem] text-slate-500">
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
      className="pointer-events-auto flex max-h-[calc(100vh-15.5rem)] w-[27rem] max-w-[34vw] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl backdrop-blur-md"
    >
      {/* Header */}
      <header className="flex flex-col gap-1.5 border-b border-slate-800/80 px-5 pt-4 pb-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-mono font-semibold text-cyan-400">
            <BookOpen className="h-4 w-4" />
            <span>ШАГ {lesson.id} ИЗ 6</span>
          </div>
          <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-200">
            Уровень {lesson.level}
          </span>
        </div>

        <h2 className="text-[1.125rem] font-bold leading-snug text-white">
          {lesson.title}
        </h2>

        {/* 3 clean tabs — calm, readable, zero wall of text */}
        <div className="mt-1.5 flex gap-1.5 rounded-xl bg-slate-900/90 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('core')}
            className={tabBtnClass('core')}
          >
            Суть
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('why')}
            className={tabBtnClass('why')}
          >
            Зачем это?
          </button>
          <button
            type="button"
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
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/30 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">
                <Eye className="h-4 w-4 shrink-0" />
                <span>На что смотреть в 3D</span>
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate-100">
                {lesson.lookAt3D}
              </p>
            </div>

            <p className="text-[0.92rem] leading-relaxed text-slate-100">
              {lesson.explanation}
            </p>

            <div className="grid grid-cols-3 gap-2">
              {lesson.facts.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-2"
                >
                  <div className="text-[0.7rem] text-slate-400">{item.label}</div>
                  <div className="mt-0.5 font-mono text-[0.85rem] font-bold text-cyan-300 tabular-nums">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'why' && (
          <>
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3.5">
              <div className="flex items-center gap-2 text-[0.82rem] font-semibold text-amber-300">
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span>{lesson.whyItMattersTitle}</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-2.5 text-[0.88rem] leading-relaxed text-slate-100">
                {lesson.whyItMattersPoints.map((pt, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-0.5 text-amber-400">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Главный вывод</span>
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate-100">
                {lesson.takeaway}
              </p>
            </div>
          </>
        )}

        {activeTab === 'physics' && (
          <div className="flex flex-col gap-3">
            <p className="text-[0.82rem] text-slate-300">{lesson.subtitle}</p>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                Концентрации ионов и потенциалы Нернста
              </div>
              <table className="w-full font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-left text-slate-400">
                    <th className="pb-1.5">Ион</th>
                    <th className="pb-1.5">Внутри</th>
                    <th className="pb-1.5">Снаружи</th>
                    <th className="pb-1.5 text-right">E (Нернст)</th>
                  </tr>
                </thead>
                <tbody className="text-slate-100">
                  {Object.values(ions).map((ion) => (
                    <tr key={ion.symbol} className="border-t border-slate-800/70">
                      <td className="py-1.5 font-semibold text-cyan-300">
                        {ion.symbol}
                      </td>
                      <td className="py-1.5">{ion.intracellularMm} mM</td>
                      <td className="py-1.5">{ion.extracellularMm} mM</td>
                      <td className="py-1.5 text-right text-amber-300">
                        {ion.equilibriumPotentialMv > 0
                          ? `+${ion.equilibriumPotentialMv}`
                          : ion.equilibriumPotentialMv}{' '}
                        mV
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2.5 font-mono text-[0.7rem] text-slate-400">
                Источники: Purves — Neuroscience (NCBI), OpenStax A&amp;P.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <footer className="flex items-center justify-between gap-2.5 border-t border-slate-800/80 px-5 py-3">
        <button
          type="button"
          onClick={prevStep}
          disabled={tutorialStep === 1}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-[0.82rem] font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Назад</span>
        </button>

        {nextLesson ? (
          <button
            type="button"
            onClick={() => {
              setActiveTab('core');
              nextStep();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-400/70 bg-cyan-500/25 px-4 py-2 text-[0.85rem] font-semibold text-white transition-colors hover:bg-cyan-500/35 cursor-pointer"
          >
            <span>Далее: {nextLesson.shortLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setActiveTab('core');
              nextStep();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-fuchsia-400/70 bg-fuchsia-500/25 px-4 py-2 text-[0.85rem] font-semibold text-white transition-colors hover:bg-fuchsia-500/35 cursor-pointer"
          >
            <span>Модуль 2: Биохимия</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </footer>
    </aside>
  );
}
