import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  XCircle,
} from 'lucide-react';
import { BBB_SUBSTANCES, getBbbSubstanceById } from '../data/bbbData';
import { useSimStore } from '../store/useSimStore';

/**
 * Compact centered substance carousel with Left/Right arrows and
 * a scrollable dropdown list on click (handles 19+ substances cleanly).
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
      className="pointer-events-auto relative flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/92 p-1 shadow-xl backdrop-blur-md"
    >
      <button
        type="button"
        onClick={goPrev}
        title="Предыдущее вещество"
        aria-label="Предыдущее вещество"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex min-w-[16.5rem] items-center justify-between gap-2.5 rounded-lg border px-3 py-1.5 text-left transition-colors cursor-pointer"
        style={{
          borderColor: `${current.colorHex}88`,
          backgroundColor: `${current.colorHex}1c`,
        }}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor: current.colorHex,
              boxShadow: `0 0 8px ${current.colorHex}`,
            }}
          />
          <span className="truncate text-[0.82rem] font-semibold text-white">
            {current.shortLabel}
          </span>
          <span className="hidden rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[0.68rem] text-slate-300 sm:inline">
            {current.regionTag}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[0.7rem] text-slate-300">
          <span>
            {currentIdx + 1}/{BBB_SUBSTANCES.length}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      <button
        type="button"
        onClick={goNext}
        title="Следующее вещество"
        aria-label="Следующее вещество"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {/* Scrollable Dropdown List */}
      {open && (
        <div
          role="listbox"
          aria-label="Список веществ для теста ГЭБ"
          className="absolute top-full right-0 left-0 z-50 mt-2 max-h-[62vh] overflow-y-auto rounded-2xl border border-slate-700/90 bg-slate-950/96 p-1.5 shadow-2xl backdrop-blur-xl"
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
                    ? 'bg-slate-800/95 text-white ring-1 ring-cyan-400/50'
                    : 'text-slate-200 hover:bg-slate-900/90 hover:text-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[0.82rem] font-semibold">
                      {item.nameRu}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[0.68rem] text-slate-400">
                      <span>{item.regionTag}</span>
                      <span>·</span>
                      <span>{item.mwDa} Da</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {item.passes ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-400" />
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
