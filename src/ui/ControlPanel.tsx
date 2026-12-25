import { useState } from 'react';
import { useSimStore } from '../store/useSimStore';
import { Icon } from './Icon';
import { ION_COLORS, STRUCTURE_COLORS } from './palette';

const COLOR_LEGEND: readonly { color: string; label: string }[] = [
  { color: ION_COLORS.na, label: 'Нейрон 1 · Импульс Na⁺' },
  { color: ION_COLORS.ca, label: 'Ca²⁺ · Везикулы · Медиатор' },
  { color: STRUCTURE_COLORS.ampaEmissive, label: 'Рецепторы AMPA · Нейрон 2' },
  { color: STRUCTURE_COLORS.reuptakeEmissive, label: 'Насосы обратного захвата' },
];

const SPEED_PRESETS = [0.1, 0.5, 1.0, 2.0] as const;

interface ControlPanelProps {
  mobileMode?: boolean;
  onCloseMobile?: () => void;
}

export function ControlPanel({
  mobileMode = false,
  onCloseMobile,
}: ControlPanelProps = {}) {
  // On tablets (768-1023px), start collapsed so the 3D scene has maximum room
  const [collapsed, setCollapsed] = useState(
    () => !mobileMode && typeof window !== 'undefined' && window.innerWidth < 1024,
  );

  const isPlaying = useSimStore((s) => s.isPlaying);
  const activeModule = useSimStore((s) => s.activeModule);
  const pauseOnStageChange = useSimStore((s) => s.pauseOnStageChange);
  const timeScale = useSimStore((s) => s.timeScale);
  const showLabels = useSimStore((s) => s.showLabels);
  const fontScale = useSimStore((s) => s.fontScale);
  const unselectedBrainOpacity = useSimStore((s) => s.unselectedBrainOpacity);
  const showCranialNerves = useSimStore((s) => s.showCranialNerves);

  const togglePlay = useSimStore((s) => s.togglePlay);
  const stepToNextPhase = useSimStore((s) => s.stepToNextPhase);
  const setTimeScale = useSimStore((s) => s.setTimeScale);
  const toggleLabels = useSimStore((s) => s.toggleLabels);
  const setFontScale = useSimStore((s) => s.setFontScale);
  const setUnselectedBrainOpacity = useSimStore((s) => s.setUnselectedBrainOpacity);
  const toggleCranialNerves = useSimStore((s) => s.toggleCranialNerves);
  const fireImpulse = useSimStore((s) => s.fireImpulse);
  const resetSimulation = useSimStore((s) => s.resetSimulation);

  if (!mobileMode && collapsed) {
    return (
      <aside
        aria-label="Свёрнутый пульт управления"
        className="m3-surface pointer-events-auto flex flex-col gap-1.5 rounded-2xl p-1.5"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Развернуть пульт"
          aria-label="Развернуть пульт"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
        >
          <Icon name="tune" size={18} />
        </button>
        {activeModule !== 'atlas' && activeModule !== 'bbb' && (
          <button
            type="button"
            onClick={fireImpulse}
            title="Послать импульс"
            aria-label="Послать импульс"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-md-primary text-md-on-primary transition-colors hover:bg-[#a8c7fa] cursor-pointer"
          >
            <Icon name="electric_bolt" size={18} filled />
          </button>
        )}
        <button
          type="button"
          onClick={togglePlay}
          title={isPlaying ? 'Пауза' : 'Старт'}
          aria-label={isPlaying ? 'Пауза' : 'Старт'}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-md-surface-container text-md-on-surface transition-colors hover:bg-md-surface-high cursor-pointer"
        >
          <Icon name={isPlaying ? 'pause' : 'play_arrow'} size={18} filled />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Управление симуляцией и легенда"
      className={`${
        mobileMode
          ? 'm3-surface-elevated max-h-[58dvh] w-full overflow-y-auto rounded-2xl p-4'
          : 'm3-surface max-h-full w-64 max-w-[32vw] overflow-y-auto rounded-2xl p-4 lg:w-64 lg:max-w-[24vw] xl:w-68'
      } pointer-events-auto flex flex-col gap-3.5`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-md-outline-variant pb-2.5">
        <div className="flex items-center gap-2 text-[0.875rem] font-medium text-md-on-surface">
          <Icon name="tune" size={18} className="text-md-primary" />
          <span>Управление</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={showLabels}
            onClick={toggleLabels}
            title="Показать / скрыть 3D-подписи"
            className={`flex h-7 items-center gap-1 rounded-full px-2.5 font-mono text-[0.75rem] font-medium transition-colors cursor-pointer ${
              showLabels
                ? 'bg-md-primary-container text-md-on-primary-container'
                : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
            }`}
          >
            <Icon name="label" size={14} filled={showLabels} />
            <span>3D</span>
          </button>
          {mobileMode && onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              title="Закрыть пульт"
              aria-label="Закрыть пульт"
              className="flex h-7 w-7 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
            >
              <Icon name="close" size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Свернуть пульт"
              aria-label="Свернуть пульт"
              className="flex h-7 w-7 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
            >
              <Icon name="chevron_right" size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Primary Action */}
      {activeModule === 'atlas' ? (
        <div className="flex flex-col gap-2.5">
          {/* Unselected Regions Opacity Slider */}
          <div className="flex flex-col gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="brain-opacity-slider"
                className="font-medium text-md-on-surface-variant"
              >
                Прозрачность фона
              </label>
              <span className="font-mono font-medium text-md-primary tabular-nums">
                {Math.round(unselectedBrainOpacity * 100)}%
              </span>
            </div>
            <input
              id="brain-opacity-slider"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={unselectedBrainOpacity}
              onChange={(e) => setUnselectedBrainOpacity(Number(e.target.value))}
              className="m3-slider w-full"
            />
            <div className="flex justify-between font-mono text-[0.6875rem] text-md-on-surface-muted">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <button
            type="button"
            aria-pressed={showCranialNerves}
            onClick={toggleCranialNerves}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
              showCranialNerves
                ? 'border-md-outline-variant bg-md-surface-container text-md-on-surface'
                : 'border-md-outline-variant bg-md-surface-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
            }`}
          >
            <span>Периферические нервы</span>
            <span
              className={`font-mono text-[0.75rem] font-medium ${
                showCranialNerves ? 'text-md-primary' : 'text-md-on-surface-muted'
              }`}
            >
              {showCranialNerves ? 'ВКЛ' : 'ВЫКЛ'}
            </span>
          </button>
        </div>
      ) : activeModule === 'bbb' ? null : (
        <button
          type="button"
          onClick={fireImpulse}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-md-primary px-4 py-2.5 text-[0.875rem] font-medium text-md-on-primary transition-colors hover:bg-[#a8c7fa] active:bg-[#7aa7f2] cursor-pointer"
        >
          <Icon name="electric_bolt" size={18} filled />
          <span>Послать импульс</span>
        </button>
      )}

      {/* Play / Pause & Reset */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={isPlaying}
          onClick={togglePlay}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border px-3.5 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
            isPlaying
              ? 'border-transparent bg-md-primary-container text-md-on-primary-container hover:bg-[#25436d]'
              : 'border-md-outline-variant bg-md-surface-low text-md-on-surface hover:bg-md-surface-high'
          }`}
        >
          <Icon name={isPlaying ? 'pause' : 'play_arrow'} size={18} filled />
          <span>{isPlaying ? 'Пауза' : 'Старт'}</span>
        </button>

        <button
          type="button"
          onClick={resetSimulation}
          title="Сбросить таймер"
          aria-label="Сбросить таймер"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
        >
          <Icon name="restart_alt" size={18} />
        </button>
      </div>

      {/* Step-by-Phase Auto-Pause Button */}
      {activeModule !== 'atlas' && activeModule !== 'bbb' && (
        <button
          type="button"
          aria-pressed={pauseOnStageChange}
          onClick={stepToNextPhase}
          title="Докрутить до начала следующей фазы сигнала и автоматически поставить на паузу"
          className={`flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[0.8125rem] font-medium transition-colors cursor-pointer ${
            pauseOnStageChange
              ? 'border-md-positive/50 bg-md-positive-container text-md-on-positive-container'
              : 'border-md-outline-variant bg-md-surface-low text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
          }`}
        >
          <Icon name="skip_next" size={18} />
          <span>
            {pauseOnStageChange ? 'Поиск след. фазы…' : 'След. фаза (пауза)'}
          </span>
        </button>
      )}

      {/* Speed control (M3 Segmented Control) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-md-on-surface-variant">Скорость</span>
          <span className="font-mono font-medium text-md-on-surface tabular-nums">
            {timeScale.toFixed(1)}x
          </span>
        </div>
        <div
          role="group"
          aria-label="Скорость времени"
          className="grid grid-cols-4 gap-0.5 rounded-full border border-md-outline-variant bg-md-surface-low p-0.5"
        >
          {SPEED_PRESETS.map((spd) => {
            const active = Math.abs(timeScale - spd) < 0.04;
            return (
              <button
                key={spd}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeScale(spd)}
                className={`min-w-0 rounded-full px-1 py-1 font-mono text-[0.75rem] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-md-primary-container text-md-on-primary-container'
                    : 'text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
                }`}
              >
                {spd.toFixed(1)}x
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Size Slider */}
      <div className="flex flex-col gap-1.5 border-t border-md-outline-variant pt-3">
        <div className="flex items-center justify-between text-xs">
          <label
            htmlFor="font-scale-slider"
            className="flex items-center gap-1.5 text-md-on-surface-variant"
          >
            <Icon name="format_size" size={16} className="text-md-on-surface-muted" />
            <span>Размер шрифта</span>
          </label>
          <button
            type="button"
            onClick={() => setFontScale(1.0)}
            title="Сбросить на 100%"
            className="font-mono font-medium text-md-primary tabular-nums hover:underline cursor-pointer"
          >
            {Math.round(fontScale * 100)}%
          </button>
        </div>
        <input
          id="font-scale-slider"
          type="range"
          min={0.85}
          max={1.35}
          step={0.05}
          value={fontScale}
          onChange={(e) => setFontScale(Number.parseFloat(e.target.value))}
          className="m3-slider w-full"
        />
        <div className="flex justify-between font-mono text-[0.6875rem] text-md-on-surface-muted">
          <span>85%</span>
          <span>100%</span>
          <span>135%</span>
        </div>
      </div>

      {/* Visual Color Legend */}
      <div className="flex flex-col gap-2 border-t border-md-outline-variant pt-3">
        <span className="text-[0.6875rem] font-medium tracking-[0.04em] text-md-on-surface-muted uppercase">
          {activeModule === 'atlas'
            ? 'Медиаторные сети'
            : activeModule === 'bbb'
              ? 'Элементы ГЭБ'
              : 'Цвета в 3D'}
        </span>
        {activeModule === 'atlas' ? (
          <ul className="flex flex-col gap-2 text-[0.8125rem] text-md-on-surface-variant">
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#f43f5e]" />
              <span>Дофамин (VTA / SNc)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#fb923c]" />
              <span>Норадреналин (LC)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#a78bfa]" />
              <span>Серотонин (Ядра шва)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#2dd4bf]" />
              <span>Ацетилхолин (Ядро Мейнерта)</span>
            </li>
          </ul>
        ) : activeModule === 'bbb' ? (
          <ul className="flex flex-col gap-2 text-[0.8125rem] text-md-on-surface-variant">
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#f59e0b]" />
              <span>Плотные контакты (швы)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22d3ee]" />
              <span>Шлюз GLUT1 (глюкоза)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#34d399]" />
              <span>Шлюз LAT1 (L-DOPA)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#ef4444]" />
              <span>Насос выброса P-gp</span>
            </li>
          </ul>
        ) : (
          <>
            <ul className="flex flex-col gap-2 text-[0.8125rem] text-md-on-surface-variant">
              {COLOR_LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-0.5 rounded-xl bg-md-surface-low px-3 py-2 text-xs text-md-on-surface-muted">
              Кликните по объекту в 3D для справки.
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
