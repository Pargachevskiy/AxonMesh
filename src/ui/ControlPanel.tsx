import { useState } from 'react';
import {
  ChevronRight,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  StepForward,
  Tag,
  Type,
  Zap,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import { ION_COLORS, STRUCTURE_COLORS } from './palette';

const COLOR_LEGEND: readonly { color: string; label: string }[] = [
  { color: ION_COLORS.na, label: 'Нейрон 1 · Импульс Na⁺' },
  { color: ION_COLORS.ca, label: 'Ca²⁺ · Везикулы · Медиатор' },
  { color: STRUCTURE_COLORS.ampaEmissive, label: 'Рецепторы AMPA · Нейрон 2' },
  { color: STRUCTURE_COLORS.reuptakeEmissive, label: 'Насосы обратного захвата' },
];

const SPEED_PRESETS = [0.1, 0.5, 1.0, 2.0] as const;

export function ControlPanel() {
  const [collapsed, setCollapsed] = useState(false);

  const isPlaying = useSimStore((s) => s.isPlaying);
  const activeModule = useSimStore((s) => s.activeModule);
  const pauseOnStageChange = useSimStore((s) => s.pauseOnStageChange);
  const timeScale = useSimStore((s) => s.timeScale);
  const showLabels = useSimStore((s) => s.showLabels);
  const fontScale = useSimStore((s) => s.fontScale);
  const brainXray = useSimStore((s) => s.brainXray);

  const togglePlay = useSimStore((s) => s.togglePlay);
  const stepToNextPhase = useSimStore((s) => s.stepToNextPhase);
  const setTimeScale = useSimStore((s) => s.setTimeScale);
  const toggleLabels = useSimStore((s) => s.toggleLabels);
  const setFontScale = useSimStore((s) => s.setFontScale);
  const toggleBrainXray = useSimStore((s) => s.toggleBrainXray);
  const fireImpulse = useSimStore((s) => s.fireImpulse);
  const resetSimulation = useSimStore((s) => s.resetSimulation);

  if (collapsed) {
    return (
      <aside
        aria-label="Свёрнутый пульт управления"
        className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/90 p-2 shadow-2xl backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Развернуть пульт"
          className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-2 text-cyan-300 transition-colors hover:border-cyan-400 cursor-pointer"
        >
          <Sliders className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={fireImpulse}
          title="Послать импульс"
          className="flex items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/20 p-2 text-amber-200 transition-colors hover:bg-amber-500/30 cursor-pointer"
        >
          <Zap className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={togglePlay}
          title={isPlaying ? 'Пауза' : 'Старт'}
          className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-200 transition-colors hover:text-white cursor-pointer"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Управление симуляцией и легенда"
      className="pointer-events-auto flex w-68 max-w-[24vw] flex-col gap-3.5 rounded-2xl border border-slate-700/80 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-100 uppercase">
          <Sliders className="h-4 w-4 text-cyan-400" />
          <span>Пульт</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLabels}
            title="Показать / скрыть 3D-подписи"
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs transition-colors cursor-pointer ${
              showLabels
                ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Tag className="h-3 w-3" />
            <span>3D</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Свернуть пульт"
            className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-400 transition-colors hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Primary Action */}
      {activeModule === 'atlas' ? (
        <button
          type="button"
          onClick={toggleBrainXray}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[0.85rem] font-semibold transition-colors cursor-pointer ${
            brainXray
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
          }`}
        >
          <Eye className="h-4 w-4" />
          <span>{brainXray ? 'Рентген коры: ВКЛ' : 'Рентген коры: ВЫКЛ'}</span>
        </button>
      ) : activeModule === 'bbb' ? null : (
        <button
          type="button"
          onClick={fireImpulse}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3 py-2.5 text-[0.85rem] font-semibold text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.18)] transition-colors hover:bg-amber-500/30 cursor-pointer"
        >
          <Zap className="h-4 w-4 text-amber-300" />
          <span>Послать импульс</span>
        </button>
      )}

      {/* Play / Pause & Reset */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[0.82rem] font-medium transition-colors cursor-pointer ${
            isPlaying
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 hover:text-white'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4" />
              <span>Пауза</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span>Старт</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={resetSimulation}
          title="Сбросить таймер"
          className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Step-by-Phase Auto-Pause Button (for synapse modules) */}
      {activeModule !== 'atlas' && activeModule !== 'bbb' && (
        <button
          type="button"
          onClick={stepToNextPhase}
          title="Докрутить до начала следующей фазы сигнала и автоматически поставить на паузу"
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[0.8rem] font-medium transition-colors cursor-pointer ${
            pauseOnStageChange
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/60 hover:text-cyan-100'
          }`}
        >
          <StepForward className="h-4 w-4" />
          <span>
            {pauseOnStageChange ? 'Ищу след. фазу...' : 'След. фаза (пауза)'}
          </span>
        </button>
      )}

      {/* Speed control */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">Скорость</span>
          <span className="font-mono font-semibold text-cyan-300 tabular-nums">
            {timeScale.toFixed(1)}x
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SPEED_PRESETS.map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setTimeScale(spd)}
              className={`rounded-lg border py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                Math.abs(timeScale - spd) < 0.04
                  ? 'border-cyan-400/70 bg-cyan-500/25 text-white'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {spd.toFixed(1)}x
            </button>
          ))}
        </div>
      </div>

      {/* Font Size Slider */}
      <div className="flex flex-col gap-1.5 border-t border-slate-800/80 pt-3">
        <div className="flex items-center justify-between text-xs">
          <label
            htmlFor="font-scale-slider"
            className="flex items-center gap-1.5 text-slate-300"
          >
            <Type className="h-3.5 w-3.5 text-cyan-400" />
            <span>Размер шрифта</span>
          </label>
          <button
            type="button"
            onClick={() => setFontScale(1.0)}
            title="Сбросить на 100%"
            className="font-mono font-semibold text-cyan-300 tabular-nums hover:text-white cursor-pointer"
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
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
        />
        <div className="flex justify-between font-mono text-[0.68rem] text-slate-400">
          <span>85%</span>
          <span>100%</span>
          <span>135%</span>
        </div>
      </div>

      {/* Visual Color Legend */}
      <div className="flex flex-col gap-2 border-t border-slate-800/80 pt-3">
        <span className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
          {activeModule === 'atlas'
            ? 'Медиаторные сети'
            : activeModule === 'bbb'
              ? 'Элементы ГЭБ'
              : 'Цвета в 3D'}
        </span>
        {activeModule === 'atlas' ? (
          <ul className="flex flex-col gap-2 text-[0.8rem] text-slate-200">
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
          <ul className="flex flex-col gap-2 text-[0.8rem] text-slate-200">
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
            <ul className="flex flex-col gap-2 text-[0.8rem] text-slate-200">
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
            <p className="mt-1 rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-300">
              Кликните по объекту в 3D для справки.
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
