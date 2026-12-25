import { useEffect } from 'react';
import { Crosshair, X } from 'lucide-react';
import { PROBE_ENTITIES } from '../data/probeEntities';
import { useSimStore } from '../store/useSimStore';

/**
 * Compact inspector card displayed when the user clicks any 3D anatomical structure
 * (Click-to-Probe). Dismissible via close button, Esc key, or clicking empty 3D space.
 */
export function ProbeCard() {
  const selectedEntityId = useSimStore((s) => s.selectedEntityId);
  const selectEntity = useSimStore((s) => s.selectEntity);

  useEffect(() => {
    if (!selectedEntityId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        selectEntity(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEntityId, selectEntity]);

  if (!selectedEntityId) return null;

  const info = PROBE_ENTITIES[selectedEntityId];

  return (
    <section
      aria-label="Инспектор выбранного 3D-объекта"
      className="pointer-events-auto mx-auto mb-2.5 w-full max-w-2xl rounded-2xl border bg-slate-950/95 px-5 py-3.5 shadow-2xl backdrop-blur-md transition-all"
      style={{
        borderColor: `${info.color}88`,
        boxShadow: `0 0 28px ${info.color}28`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Crosshair className="h-4 w-4 shrink-0" style={{ color: info.color }} />
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[0.95rem] font-bold text-white">{info.title}</h3>
            <span
              className="rounded-md border px-2 py-0.5 font-mono text-xs font-medium"
              style={{
                borderColor: `${info.color}66`,
                backgroundColor: `${info.color}20`,
                color: info.color,
              }}
            >
              {info.roleTag}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => selectEntity(null)}
          title="Закрыть (Esc)"
          className="rounded-lg p-1 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-[0.88rem] leading-relaxed text-slate-100">
        {info.whatItDoes}
      </p>
      <p className="mt-1.5 text-[0.85rem] leading-snug text-slate-300">
        <span className="font-semibold text-amber-300">Зачем нужно: </span>
        {info.whyItMatters}
      </p>
      <div className="mt-2 flex items-center gap-2 font-mono text-xs text-cyan-300">
        <span className="text-slate-400">Смотрите на графике:</span>
        <span>{info.relatedMetric}</span>
      </div>
    </section>
  );
}
