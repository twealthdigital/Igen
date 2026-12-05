import { useEffect, useState } from 'react';
import { ArrowLeft, MoveHorizontal } from 'lucide-react';
import type { CreationProject } from '../types/studio';
import { getDimensions } from '../utils/studioLogic';
import { DesignRenderer } from './DesignRenderer';

interface CompareViewProps {
  project: CreationProject | null;
  onBackToStudio: () => void;
  onOpenSampleShowcase: () => void;
}

export function CompareView({
  project,
  onBackToStudio,
  onOpenSampleShowcase,
}: CompareViewProps) {
  const revisions = project?.revisions ?? [];
  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');
  const [splitPercent, setSplitPercent] = useState<number>(50);

  useEffect(() => {
    if (revisions.length >= 2) {
      setBeforeId(revisions[0].id);
      setAfterId(revisions[revisions.length - 1].id);
      setSplitPercent(50);
    }
  }, [project?.id, revisions.length]);

  if (!project || revisions.length < 2) {
    return (
      <main className="flex-1 bg-white px-6 py-16 flex flex-col items-center justify-center text-center">
        <div className="max-w-md">
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Compare Seed-Locked Revisions
          </h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            Apply at least one design fix in the Studio to inspect exact before-and-after structural consistency side by side.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBackToStudio}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Return to Studio
            </button>
            <button
              type="button"
              onClick={onOpenSampleShowcase}
              className="px-4 py-2 text-xs font-medium text-teal-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Load Sample (v1 → v2)
            </button>
          </div>
        </div>
      </main>
    );
  }

  const beforeRev = revisions.find((r) => r.id === beforeId) ?? revisions[0];
  const afterRev = revisions.find((r) => r.id === afterId) ?? revisions[revisions.length - 1];
  const dims = getDimensions(afterRev.aspectRatio);

  return (
    <main className="flex-1 bg-white px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToStudio}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Studio</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
              {project.title}
            </h1>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Seed {project.seed} · {revisions.length} revisions · Split {splitPercent}%
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <label htmlFor="compare-before" className="text-slate-400">
              Before:
            </label>
            <select
              id="compare-before"
              value={beforeRev.id}
              onChange={(e) => setBeforeId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 cursor-pointer focus:border-teal-700 focus:outline-none"
            >
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.version} — {r.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="compare-after" className="text-slate-400">
              After:
            </label>
            <select
              id="compare-after"
              value={afterRev.id}
              onChange={(e) => setAfterId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 cursor-pointer focus:border-teal-700 focus:outline-none"
            >
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.version} — {r.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Split Slider Stage */}
      <div className="drafting-grid rounded-xl border border-slate-200 p-4 sm:p-7 flex flex-col items-center justify-center gap-2.5">
        <div className="w-full max-w-4xl flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 px-0.5">
          <span>Before · v{beforeRev.version}</span>
          <span className="text-slate-400">Drag slider to compare</span>
          <span>After · v{afterRev.version}</span>
        </div>

        <div
          style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
          className="relative w-full max-w-4xl max-h-[62vh] rounded-md overflow-hidden border border-slate-200 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.18)] bg-white"
        >
          {/* After Layer (full background) */}
          <DesignRenderer
            svgCode={afterRev.svgCode}
            title={`After: v${afterRev.version}`}
            usesBasePhoto={afterRev.usesBasePhoto}
            basePhotoDataUrl={afterRev.basePhotoDataUrl}
            baseFilter={afterRev.baseFilter}
            className="absolute inset-0 h-full w-full"
          />

          {/* Before Layer (clipped to left splitPercent%) */}
          <div
            className="absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
          >
            <DesignRenderer
              svgCode={beforeRev.svgCode}
              title={`Before: v${beforeRev.version}`}
              usesBasePhoto={beforeRev.usesBasePhoto}
              basePhotoDataUrl={beforeRev.basePhotoDataUrl}
              baseFilter={beforeRev.baseFilter}
              className="h-full w-full"
            />
          </div>

          {/* Vertical Hairline & Handle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.35)]"
            style={{ left: `${splitPercent}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white border border-slate-300 shadow-md flex items-center justify-center text-slate-800">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>

          {/* Accessible range input spanning the stage */}
          <label htmlFor="compare-split-slider" className="sr-only">
            Comparison split position ({splitPercent} percent)
          </label>
          <input
            id="compare-split-slider"
            type="range"
            min={0}
            max={100}
            value={splitPercent}
            onChange={(e) => setSplitPercent(Number(e.target.value))}
            className="absolute inset-0 h-full w-full opacity-0 cursor-ew-resize"
          />
        </div>
      </div>

      {/* Change note summary */}
      {(afterRev.changeLog || afterRev.correctionNote) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-slate-100 text-[13px]">
          <div>
            <p className="text-xs font-semibold text-slate-900 mb-1">
              Correction Request (v{afterRev.version})
            </p>
            <p className="text-slate-600 leading-relaxed">
              {afterRev.correctionNote || afterRev.prompt}
            </p>
          </div>
          {afterRev.changeLog && (
            <div>
              <p className="text-xs font-semibold text-teal-800 mb-1">
                Structural Patch Applied
              </p>
              <p className="text-slate-600 leading-relaxed">{afterRev.changeLog}</p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
