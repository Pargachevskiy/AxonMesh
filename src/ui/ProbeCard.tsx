import { useEffect, type CSSProperties } from 'react';
import { PROBE_ENTITIES } from '../data/probeEntities';
import { useSimStore } from '../store/useSimStore';
import { Icon } from './Icon';

/**
 * Compact M3 inspector card displayed when the user clicks any 3D anatomical structure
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
      className="m3-surface-elevated m3-accent-left pointer-events-auto flex max-h-[38dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl transition-all"
      style={{ '--accent-color': info.color } as CSSProperties}
    >
      <div className="overflow-y-auto px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Icon name="my_location" size={18} style={{ color: info.color }} />
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[0.9375rem] font-medium text-md-on-surface">
                {info.title}
              </h3>
              <span className="rounded-full bg-md-surface-container px-2.5 py-0.5 font-mono text-[0.75rem] font-medium text-md-on-surface-variant">
                {info.roleTag}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectEntity(null)}
            title="Закрыть (Esc)"
            aria-label="Закрыть"
            className="flex h-7 w-7 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <p className="mt-2 text-[0.875rem] leading-relaxed text-md-on-surface">
          {info.whatItDoes}
        </p>
        <p className="mt-1.5 text-[0.8125rem] leading-snug text-md-on-surface-variant">
          <span className="font-medium text-md-on-surface">Зачем нужно: </span>
          {info.whyItMatters}
        </p>
        <div className="mt-2 flex items-center gap-2 font-mono text-xs text-md-primary">
          <span className="text-md-on-surface-muted">Смотрите на графике:</span>
          <span>{info.relatedMetric}</span>
        </div>
      </div>
    </section>
  );
}
