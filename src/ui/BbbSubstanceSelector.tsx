import { useEffect, useRef, useState } from 'react';
import { BBB_SUBSTANCES, getBbbSubstanceById } from '../data/bbbData';
import { useSimStore } from '../store/useSimStore';
import { Icon } from './Icon';

/**
 * Compact M3 substance selector with Left/Right navigation and
 * a scrollable dropdown list (handles 19+ substances cleanly).
 */
export function BbbSubstanceSelector() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selectedId = useSimStore((s) => s.selectedBbbSubstance);
  const setSelected = useSimStore((s) => s.setSelectedBbbSubstance);

  const currentIdx = Math.max(
    0,
    BBB_SUBSTANCES.findIndex((s) => s.id === selectedId),
  );
  const current = getBbbSubstanceById(selectedId);

  const goPrev = () => {
    const nextIdx = (currentIdx - 1 + BBB_SUBSTANCES.length) % BBB_SUBSTANCES.length;
    const item = BBB_SUBSTANCES[nextIdx];
    if (item) setSelected(item.id);
  };

  const goNext = () => {
    const nextIdx = (currentIdx + 1) % BBB_SUBSTANCES.length;
    const item = BBB_SUBSTANCES[nextIdx];
    if (item) setSelected(item.id);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="m3-surface pointer-events-auto relative flex min-h-10 w-full max-w-full shrink-0 items-center justify-between gap-1 rounded-full p-1 sm:w-auto"
    >
      <button
        type="button"
        onClick={goPrev}
        title="Предыдущее вещество"
        aria-label="Предыдущее вещество"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
      >
        <Icon name="chevron_left" size={18} />
      </button>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="grid h-8 min-w-0 flex-1 grid-cols-[1rem_1fr_3.5rem] items-center rounded-full bg-md-surface-container px-2.5 transition-colors hover:bg-md-surface-high sm:w-[19rem] sm:flex-none sm:grid-cols-[3.5rem_1fr_3.5rem] sm:px-3 lg:w-[21rem] cursor-pointer"
      >
        <span aria-hidden="true" />

        <div className="flex min-w-0 items-center justify-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: current.colorHex }}
          />
          <span className="truncate text-center text-[0.8125rem] font-medium leading-none text-md-on-surface">
            {current.shortLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1 font-mono text-[0.75rem] leading-none text-md-on-surface-muted tabular-nums">
          <span>
            {currentIdx + 1}/{BBB_SUBSTANCES.length}
          </span>
          <Icon
            name="expand_more"
            size={16}
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      <button
        type="button"
        onClick={goNext}
        title="Следующее вещество"
        aria-label="Следующее вещество"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-md-on-surface-variant transition-colors hover:bg-md-surface-high hover:text-md-on-surface cursor-pointer"
      >
        <Icon name="chevron_right" size={18} />
      </button>

      {/* Scrollable Dropdown List */}
      {open && (
        <div
          role="listbox"
          aria-label="Список веществ для теста ГЭБ"
          className="m3-surface-elevated absolute top-full right-0 left-0 z-50 mt-2 max-h-[52dvh] overflow-y-auto rounded-2xl p-1.5 sm:max-h-[62dvh]"
        >
          {BBB_SUBSTANCES.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setSelected(item.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-md-primary-container text-md-on-primary-container'
                    : 'text-md-on-surface hover:bg-md-surface-high'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[0.8125rem] font-medium">
                      {item.nameRu}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[0.6875rem] text-md-on-surface-muted">
                      <span>{item.regionTag}</span>
                      <span>·</span>
                      <span>{item.mwDa} Da</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {item.passes ? (
                    <Icon name="check_circle" size={18} className="text-md-positive" />
                  ) : (
                    <Icon name="cancel" size={18} className="text-md-error" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
