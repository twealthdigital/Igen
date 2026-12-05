import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Columns2,
  Download,
  Lock,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { CreationProject, DesignRevision, StreamStage } from '../types/studio';
import { STARTER_PRESETS, type StarterPreset } from '../data/presets';
import { formatDuration, getDimensions } from '../utils/studioLogic';
import { DesignRenderer } from './DesignRenderer';

interface StreamProgressState {
  stage: StreamStage;
  message: string;
  progress: number;
  thought?: string;
  startedAt: number;
}

interface CanvasPreviewProps {
  project: CreationProject | null;
  activeRevision: DesignRevision | null;
  onSelectRevision: (revisionId: string) => void;
  streamState: StreamProgressState | null;
  errorBanner: string | null;
  onDismissError: () => void;
  onCancelGeneration: () => void;
  onLoadPreset: (preset: StarterPreset) => Promise<void>;
  onOpenSampleShowcase: () => void;
  onOpenInspect: () => void;
  onOpenCompare: () => void;
  onExportPng: () => Promise<void>;
  onExportSvg: () => void;
  isExporting: boolean;
  correction: string;
  onChangeCorrection: (value: string) => void;
  correctionError: string | null;
  preserveLayout: boolean;
  onTogglePreserveLayout: (value: boolean) => void;
  onApplyFix: () => void;
  seedLocked: boolean;
  onToggleSeedLocked: () => void;
}

export function CanvasPreview({
  project,
  activeRevision,
  onSelectRevision,
  streamState,
  errorBanner,
  onDismissError,
  onCancelGeneration,
  onLoadPreset,
  onOpenSampleShowcase,
  onOpenInspect,
  onOpenCompare,
  onExportPng,
  onExportSvg,
  isExporting,
  correction,
  onChangeCorrection,
  correctionError,
  preserveLayout,
  onTogglePreserveLayout,
  onApplyFix,
  seedLocked,
  onToggleSeedLocked,
}: CanvasPreviewProps) {
  const [zoomFull, setZoomFull] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [loadingPresetId, setLoadingPresetId] = useState<string | null>(null);

  useEffect(() => {
    if (!streamState) {
      setElapsedMs(0);
      return;
    }
    setElapsedMs(Date.now() - streamState.startedAt);
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - streamState.startedAt);
    }, 100);
    return () => window.clearInterval(id);
  }, [streamState]);

  const handleRefineSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!streamState) onApplyFix();
  };

  const dims = activeRevision ? getDimensions(activeRevision.aspectRatio) : null;
  const aspectCss = dims ? `${dims.width} / ${dims.height}` : '16 / 9';

  return (
    <section
      aria-label="Canvas Preview"
      className="flex-1 min-w-0 bg-white flex flex-col p-4 sm:p-6 gap-4"
    >
      {/* Canvas Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-h-[36px]">
        <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
          <h2 className="font-display text-base font-semibold tracking-tight text-slate-900 truncate">
            {activeRevision ? activeRevision.title : 'Canvas Preview'}
          </h2>
          {activeRevision && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums">
              <span>v{activeRevision.version}</span>
              <span aria-hidden="true">·</span>
              <span>
                Seed {activeRevision.seed}
                {seedLocked ? ' (locked)' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeRevision.aspectRatio}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatDuration(activeRevision.durationMs)}
                {activeRevision.cached ? ' cached' : ''}
              </span>
              {activeRevision.sources.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-teal-700">
                    {activeRevision.sources.length} web source
                    {activeRevision.sources.length === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {activeRevision && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoomFull((z) => !z)}
              aria-label={zoomFull ? 'Fit canvas to screen' : 'Zoom canvas to 100 percent'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
            >
              {zoomFull ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fit</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>100%</span>
                </>
              )}
            </button>

            {project && project.revisions.length > 1 && (
              <button
                type="button"
                onClick={onOpenCompare}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
              >
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Compare</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenInspect}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Inspect</span>
            </button>

            <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />

            <button
              type="button"
              onClick={() => void onExportPng()}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isExporting ? 'Exporting...' : 'PNG'}</span>
            </button>
            <button
              type="button"
              onClick={onExportSvg}
              className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              SVG
            </button>
          </div>
        )}
      </div>

      {/* Inline Error Alert */}
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 px-4 py-3 text-[13px] text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <div className="flex-1 min-w-0 leading-relaxed">{errorBanner}</div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error message"
            className="p-0.5 text-red-500 hover:text-red-800 rounded shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Drafting Grid Viewport */}
      <div
        data-testid="canvas-viewport"
        className={`relative flex-1 min-h-[420px] lg:min-h-[520px] rounded-xl border border-slate-200 drafting-grid flex items-center justify-center ${
          zoomFull && activeRevision ? 'overflow-auto p-6 items-start justify-start' : 'overflow-hidden p-4 sm:p-8'
        }`}
      >
        {activeRevision ? (
          <div
            style={
              zoomFull && dims
                ? { width: `${dims.width}px`, height: `${dims.height}px` }
                : { aspectRatio: aspectCss }
            }
            className={`relative bg-white rounded-md border border-slate-200/90 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.18)] overflow-hidden transition-opacity duration-200 ${
              zoomFull
                ? 'shrink-0 m-auto'
                : 'max-w-full w-full h-auto max-h-[calc(100vh-290px)]'
            } ${streamState ? 'opacity-45' : 'opacity-100'}`}
          >
            <DesignRenderer
              svgCode={activeRevision.svgCode}
              title={activeRevision.title}
              usesBasePhoto={activeRevision.usesBasePhoto}
              basePhotoDataUrl={activeRevision.basePhotoDataUrl}
              baseFilter={activeRevision.baseFilter}
              className="h-full w-full"
            />
          </div>
        ) : (
          !streamState && (
            <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center py-6 px-2">
              <p className="font-display text-lg sm:text-xl font-medium text-slate-500 tracking-tight">
                Your generated image will appear here...
              </p>
              <p className="mt-2 text-[13.5px] text-slate-400 max-w-md leading-relaxed">
                Upload one or more reference images, describe your design, or load a starter preset below.
              </p>

              {/* Starter Reference Presets */}
              <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left">
                {STARTER_PRESETS.map((preset) => {
                  const busy = loadingPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setLoadingPresetId(preset.id);
                        try {
                          await onLoadPreset(preset);
                        } finally {
                          setLoadingPresetId(null);
                        }
                      }}
                      className="group rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-300 transition-colors text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                      <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                        <img
                          src={preset.assetUrl}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      </div>
                      <div className="p-3">
                        <p className="text-[13px] font-semibold text-slate-800 truncate">
                          {busy ? 'Loading preset...' : preset.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                          {preset.caption}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onOpenSampleShowcase}
                className="mt-6 text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700 rounded px-2 py-1"
              >
                Or open sample seed-locked revision study (v1 → v2)
              </button>
            </div>
          )
        )}

        {/* Live Streaming Progress Overlay */}
        {streamState && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs p-5 shadow-[0_18px_48px_-20px_rgba(15,23,42,0.2)]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[13px] font-semibold text-slate-900">
                  {streamState.message}
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden relative">
                <div
                  className="h-full bg-teal-700 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(8, Math.min(98, streamState.progress))}%` }}
                />
                <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent stream-bar-indicator" />
              </div>

              {streamState.thought && (
                <p className="mt-3 text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {streamState.thought}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
                <span className="capitalize">Stage: {streamState.stage}</span>
                <button
                  type="button"
                  onClick={onCancelGeneration}
                  className="font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Revision History Strip + Pinned Seed-Locked Correction Bar */}
      {project && activeRevision && (
        <div className="flex flex-col gap-3">
          {/* Revision Thumbnails */}
          {project.revisions.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-medium text-slate-400 shrink-0 pr-1">
                Revisions
              </span>
              {project.revisions.map((rev) => {
                const isSelected = rev.id === activeRevision.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => onSelectRevision(rev.id)}
                    aria-pressed={isSelected}
                    title={rev.correctionNote || rev.prompt}
                    className={`group flex items-center gap-2 pr-3 pl-1.5 py-1 rounded-lg border text-left transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/40 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="h-8 w-12 rounded overflow-hidden border border-slate-200/80 bg-slate-50 shrink-0">
                      <DesignRenderer
                        svgCode={rev.svgCode}
                        title={`Version ${rev.version}`}
                        usesBasePhoto={rev.usesBasePhoto}
                        basePhotoDataUrl={rev.basePhotoDataUrl}
                        baseFilter={rev.baseFilter}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 max-w-[140px]">
                      <div className="text-[11px] font-semibold font-mono tabular-nums leading-tight">
                        v{rev.version}
                        {rev.version === 1 ? ' · Base' : ' · Fix'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate leading-tight">
                        {rev.correctionNote ? rev.correctionNote : rev.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Pinned Correction Bar */}
          <form
            onSubmit={handleRefineSubmit}
            noValidate
            className="flex flex-col gap-1.5"
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border bg-white p-2 transition-colors ${
                correctionError
                  ? 'border-red-400 ring-2 ring-red-100'
                  : 'border-slate-200 focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/12'
              }`}
            >
              <label htmlFor="correction-input" className="sr-only">
                Describe a fix to apply to this exact design
              </label>
              <input
                id="correction-input"
                type="text"
                value={correction}
                onChange={(e) => onChangeCorrection(e.target.value)}
                disabled={Boolean(streamState)}
                placeholder="Correct this exact design (e.g., 'shift sky to warm dusk amber', 'make headline larger', 'remove vignette')..."
                aria-invalid={correctionError ? 'true' : undefined}
                aria-describedby={correctionError ? 'correction-error-text' : undefined}
                className="min-w-0 flex-1 px-2.5 py-1.5 text-[13.5px] text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-2 sm:pl-0 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={preserveLayout}
                    onChange={(e) => onTogglePreserveLayout(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-teal-700 cursor-pointer"
                  />
                  <span>Lock layout</span>
                </label>

                <button
                  type="button"
                  onClick={onToggleSeedLocked}
                  title="Toggle seed lock"
                  className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <Lock className={`h-3 w-3 ${seedLocked ? 'text-teal-700' : 'text-slate-300'}`} aria-hidden="true" />
                  <span>{project.seed}</span>
                </button>

                <button
                  type="submit"
                  disabled={Boolean(streamState)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Apply Fix
                </button>
              </div>
            </div>

            {correctionError && (
              <p id="correction-error-text" role="alert" className="text-xs font-medium text-red-600 px-1">
                {correctionError}
              </p>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
