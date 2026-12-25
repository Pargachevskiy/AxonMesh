import { useEffect, useRef, useState } from 'react';
import { getNeurotransmitterById } from '../data/neurotransmitters';
import type { TransmissionStage } from '../sim/types';
import { useSimStore } from '../store/useSimStore';
import { Icon } from './Icon';
import { TRACE_COLORS } from './palette';

const SAMPLE_COUNT = 360;
const MIN_MV = -100;
const MAX_MV = 50;

const STAGE_LABELS: Readonly<Record<TransmissionStage, string>> = {
  idle: 'Покой (-70 mV) · Ожидание стимула',
  axon_propagation: '1/5 · Электрический импульс идёт по аксону Нейрона 1',
  ca_influx_exocytosis: '2/5 · Вход Ca²⁺ в терминаль → экзоцитоз везикул',
  cleft_diffusion: '3/5 · Диффузия нейромедиатора через синаптическую щель',
  receptor_binding: '4/5 · Связывание медиатора с рецепторами Нейрона 2',
  reuptake_and_response:
    '5/5 · Обратный захват (reuptake) очищает щель + ответный импульс Нейрона 2',
};

const REFERENCE_LINES: readonly {
  mv: number;
  label: string;
  color: string;
  dashed: boolean;
}[] = [
  { mv: 40, label: '+40', color: TRACE_COLORS.gridMajor, dashed: false },
  { mv: 0, label: '0', color: TRACE_COLORS.gridMajor, dashed: false },
  { mv: -55, label: '-55 (порог)', color: TRACE_COLORS.thresholdLine, dashed: true },
  { mv: -70, label: '-70 (покой)', color: TRACE_COLORS.restingLine, dashed: true },
];

interface OscilloscopeProps {
  mobileMode?: boolean;
  onCloseMobile?: () => void;
}

export function Oscilloscope({
  mobileMode = false,
  onCloseMobile,
}: OscilloscopeProps = {}) {
  const isPlaying = useSimStore((s) => s.isPlaying);
  const togglePlay = useSimStore((s) => s.togglePlay);
  const [showCleftTrace, setShowCleftTrace] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const v1ReadoutRef = useRef<HTMLSpanElement>(null);
  const v2ReadoutRef = useRef<HTMLSpanElement>(null);
  const stageReadoutRef = useRef<HTMLSpanElement>(null);
  const fpsReadoutRef = useRef<HTMLSpanElement>(null);

  // Refs read inside RAF without triggering React re-renders
  const showCleftRef = useRef(showCleftTrace);
  showCleftRef.current = showCleftTrace;
  const hoverXRef = useRef<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const samplesV1 = new Float32Array(SAMPLE_COUNT);
    const samplesV2 = new Float32Array(SAMPLE_COUNT);
    const samplesCleft = new Float32Array(SAMPLE_COUNT);
    const samplesTime = new Float32Array(SAMPLE_COUNT);

    const init = useSimStore.getState();
    samplesV1.fill(init.voltageMv);
    samplesV2.fill(init.postsynapticVoltageMv);
    samplesCleft.fill(0);
    samplesTime.fill(init.timeMs);
    let writeIndex = 0;

    let width = 0;
    let height = 0;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      hoverXRef.current = Math.max(0, Math.min(rect.width, relX));
    };
    const onPointerLeave = () => {
      hoverXRef.current = null;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let frameCount = 0;
    let lastFpsTick = performance.now();

    const mvToY = (mv: number, h: number): number => {
      const padTop = 10;
      const padBottom = 10;
      const clamped = Math.max(MIN_MV, Math.min(MAX_MV, mv));
      const ratio = (clamped - MIN_MV) / (MAX_MV - MIN_MV);
      return h - padBottom - ratio * (h - padTop - padBottom);
    };

    const cleftToY = (frac: number, h: number): number => {
      const clamped = Math.max(0, Math.min(1, frac));
      const maxH = h * 0.42;
      return h - 6 - clamped * maxH;
    };

    const drawTrace = (
      data: Float32Array,
      strokeStyle: string,
      shadowColor: string,
    ) => {
      ctx.setLineDash([]);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.75;
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 3;
      ctx.beginPath();

      const dx = width / (SAMPLE_COUNT - 1);
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        const sampleIdx = (writeIndex + i) % SAMPLE_COUNT;
        const mv = data[sampleIdx] ?? -70;
        const x = i * dx;
        const y = mvToY(mv, height);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const renderFrame = (now: number) => {
      const state = useSimStore.getState();

      if (state.isPlaying) {
        samplesV1[writeIndex] = state.voltageMv;
        samplesV2[writeIndex] = state.postsynapticVoltageMv;
        samplesCleft[writeIndex] = state.simState.synapse.cleftTransmitterFraction;
        samplesTime[writeIndex] = state.timeMs;
        writeIndex = (writeIndex + 1) % SAMPLE_COUNT;
      }

      if (v1ReadoutRef.current) {
        v1ReadoutRef.current.textContent = `${state.voltageMv.toFixed(1)} mV`;
      }
      if (v2ReadoutRef.current) {
        v2ReadoutRef.current.textContent = `${state.postsynapticVoltageMv.toFixed(1)} mV`;
      }
      if (stageReadoutRef.current) {
        if (state.activeModule === 'biochemistry') {
          const nt = getNeurotransmitterById(state.neurotransmitter);
          if (state.neurotransmitter === 'adenosine' && state.caffeineActive) {
            stageReadoutRef.current.textContent =
              'ЭФФЕКТ В ЩЕЛИ: Кофеин заблокировал A1/A2A → выброс 100% → Нейрон 2 снова стреляет';
          } else {
            stageReadoutRef.current.textContent = `ЭФФЕКТ В ЩЕЛИ: ${nt.cleftEffectHeadline}`;
          }
        } else {
          stageReadoutRef.current.textContent =
            STAGE_LABELS[state.transmissionStage];
        }
      }

      frameCount += 1;
      if (now - lastFpsTick >= 500) {
        const fps = Math.round((frameCount * 1000) / (now - lastFpsTick));
        if (fpsReadoutRef.current) {
          fpsReadoutRef.current.textContent = `${fps} FPS`;
        }
        frameCount = 0;
        lastFpsTick = now;
      }

      ctx.clearRect(0, 0, width, height);

      // Vertical time grid
      const gridStepX = 48;
      ctx.strokeStyle = TRACE_COLORS.gridMinor;
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.beginPath();
      for (let x = gridStepX; x < width; x += gridStepX) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      ctx.stroke();

      // Horizontal voltage reference lines
      ctx.font = '11px "Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'middle';

      for (const ref of REFERENCE_LINES) {
        const y = Math.round(mvToY(ref.mv, height)) + 0.5;
        ctx.strokeStyle = ref.color;
        ctx.lineWidth = 1;
        ctx.setLineDash(ref.dashed ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        ctx.fillStyle = 'rgba(180, 185, 197, 0.78)';
        const labelOffsetY = ref.mv === -70 ? 8 : -7;
        ctx.fillText(ref.label, 10, y + labelOffsetY);
      }

      // Optional 3rd trace: Synaptic cleft neurotransmitter concentration area
      const cleftColorHex =
        state.activeModule === 'biochemistry'
          ? getNeurotransmitterById(state.neurotransmitter).colorHex
          : '#f59e0b';

      if (showCleftRef.current) {
        const dx = width / (SAMPLE_COUNT - 1);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(0, height - 6);
        for (let i = 0; i < SAMPLE_COUNT; i += 1) {
          const sampleIdx = (writeIndex + i) % SAMPLE_COUNT;
          const frac = samplesCleft[sampleIdx] ?? 0;
          ctx.lineTo(i * dx, cleftToY(frac, height));
        }
        ctx.lineTo(width, height - 6);
        ctx.closePath();
        ctx.fillStyle = `${cleftColorHex}24`;
        ctx.fill();

        ctx.strokeStyle = `${cleftColorHex}88`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < SAMPLE_COUNT; i += 1) {
          const sampleIdx = (writeIndex + i) % SAMPLE_COUNT;
          const frac = samplesCleft[sampleIdx] ?? 0;
          const x = i * dx;
          const y = cleftToY(frac, height);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Draw Neuron 2 (emerald) and Neuron 1 (cyan) traces
      drawTrace(samplesV2, TRACE_COLORS.neuron2, TRACE_COLORS.neuron2Glow);
      drawTrace(samplesV1, TRACE_COLORS.neuron1, TRACE_COLORS.neuron1Glow);

      // Interactive Crosshair + Measurement Tooltip (0 React re-renders)
      const hoverX = hoverXRef.current;
      if (hoverX !== null && width > 1) {
        const idxPos = Math.round((hoverX / width) * (SAMPLE_COUNT - 1));
        const clampedPos = Math.max(0, Math.min(SAMPLE_COUNT - 1, idxPos));
        const sampleIdx = (writeIndex + clampedPos) % SAMPLE_COUNT;

        const v1 = samplesV1[sampleIdx] ?? -70;
        const v2 = samplesV2[sampleIdx] ?? -70;
        const cleftPct = Math.round((samplesCleft[sampleIdx] ?? 0) * 100);
        const tVal = samplesTime[sampleIdx] ?? 0;

        // Vertical dashed crosshair
        const cx = Math.round(hoverX) + 0.5;
        ctx.strokeStyle = TRACE_COLORS.crosshair;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, height);
        ctx.stroke();
        ctx.setLineDash([]);

        // Intersection dots
        const drawDot = (y: number, fill: string) => {
          ctx.beginPath();
          ctx.arc(cx, y, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1;
          ctx.stroke();
        };
        drawDot(mvToY(v1, height), TRACE_COLORS.neuron1);
        drawDot(mvToY(v2, height), TRACE_COLORS.neuron2);
        if (showCleftRef.current) {
          drawDot(cleftToY(cleftPct / 100, height), cleftColorHex);
        }

        // Readable floating measurement tooltip (clamped to canvas bounds)
        const boxW = Math.min(186, Math.max(130, width - 16));
        const boxH = 74;
        const preferredX = cx + 14 + boxW > width ? cx - boxW - 14 : cx + 14;
        const boxX = Math.max(8, Math.min(width - boxW - 8, preferredX));
        const boxY = 8;

        ctx.fillStyle = 'rgba(25, 29, 36, 0.96)';
        ctx.strokeStyle = 'rgba(50, 56, 70, 0.95)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.font = '11.5px "Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#e3e5ea';
        ctx.fillText(`t: ${tVal.toFixed(0)} ms`, boxX + 10, boxY + 8);
        ctx.fillStyle = TRACE_COLORS.neuron1;
        ctx.fillText(`Нейрон 1: ${v1.toFixed(1)} mV`, boxX + 10, boxY + 24);
        ctx.fillStyle = TRACE_COLORS.neuron2;
        ctx.fillText(`Нейрон 2: ${v2.toFixed(1)} mV`, boxX + 10, boxY + 40);
        ctx.fillStyle = cleftColorHex;
        ctx.fillText(`Медиатор: ${cleftPct}%`, boxX + 10, boxY + 56);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <section
      aria-label="Двухканальный осциллограф мембранного потенциала"
      className={`m3-surface pointer-events-auto flex w-full flex-col rounded-2xl ${
        mobileMode ? 'h-44' : 'h-36 lg:h-44'
      }`}
    >
      <header className="flex flex-col gap-1.5 border-b border-md-outline-variant px-3 py-2 text-xs sm:px-4 md:flex-row md:items-center md:justify-between md:gap-x-3">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Icon name="monitoring" size={18} className="text-md-primary" />
            <span className="shrink-0 font-medium text-md-on-surface">
              Осциллограф
            </span>
            <span className="hidden shrink-0 text-md-outline-variant lg:inline">·</span>
            <span
              ref={stageReadoutRef}
              className="hidden min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-md-on-surface-variant lg:inline"
            >
              Покой (-70 mV) · Ожидание стимула
            </span>
          </div>
          {mobileMode && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Закрыть осциллограф"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 font-mono text-xs tabular-nums sm:gap-3">
          <button
            type="button"
            aria-pressed={showCleftTrace}
            onClick={() => setShowCleftTrace((v) => !v)}
            title="Показать / скрыть фоновую кривую концентрации медиатора в щели"
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[0.75rem] font-medium transition-colors cursor-pointer ${
              showCleftTrace
                ? 'border-transparent bg-md-primary-container text-md-on-primary-container'
                : 'border-md-outline-variant bg-md-surface-low text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
            }`}
          >
            Щель %
          </button>

          <button
            type="button"
            aria-pressed={!isPlaying}
            onClick={togglePlay}
            title="Заморозить график для замеров курсором"
            className={`flex w-[5.5rem] shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.75rem] font-medium transition-colors cursor-pointer ${
              !isPlaying
                ? 'border-transparent bg-md-primary-container text-md-on-primary-container'
                : 'border-md-outline-variant bg-md-surface-low text-md-on-surface-variant hover:bg-md-surface-high hover:text-md-on-surface'
            }`}
          >
            {isPlaying ? (
              <>
                <Icon name="ac_unit" size={14} />
                <span>Freeze</span>
              </>
            ) : (
              <>
                <Icon name="play_arrow" size={14} filled />
                <span>Ход</span>
              </>
            )}
          </button>

          <span className="flex shrink-0 items-center gap-1 text-md-on-surface-variant">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#22d3ee]" />
            <span>Н1:</span>
            <span
              ref={v1ReadoutRef}
              className="inline-block w-[5.5rem] text-right font-medium text-md-on-surface"
            >
              -70.0 mV
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-md-on-surface-variant">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#34d399]" />
            <span>Н2:</span>
            <span
              ref={v2ReadoutRef}
              className="inline-block w-[5.5rem] text-right font-medium text-md-on-surface"
            >
              -70.0 mV
            </span>
          </span>
          <span
            ref={fpsReadoutRef}
            className="hidden w-[4.75rem] shrink-0 rounded-full bg-md-surface-container px-2 py-0.5 text-center text-md-positive sm:inline-block"
          >
            60 FPS
          </span>
        </div>
      </header>

      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />
      </div>
    </section>
  );
}
