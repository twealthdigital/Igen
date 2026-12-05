import { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import type { DesignRevision } from '../types/studio';
import { formatDuration, MODEL_CATALOG } from '../utils/studioLogic';
import { isSafeExternalUrl } from '../utils/svgSanitizer';

interface InspectDrawerProps {
  open: boolean;
  revision: DesignRevision | null;
  onClose: () => void;
  onReuseSeed: (seed: number) => void;
}

export function InspectDrawer({
  open,
  revision,
  onClose,
  onReuseSeed,
}: InspectDrawerProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  if (!open || !revision) return null;

  const safeSources = revision.sources.filter((s) => isSafeExternalUrl(s.uri));

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHex(value);
      window.setTimeout(() => setCopiedHex(null), 1400);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/20 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Design Inspector"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Design Inspector
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              v{revision.version} · Seed {revision.seed} · {formatDuration(revision.durationMs)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
          {/* Summary & Change Log */}
          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
              Synthesis Brief
            </h3>
            <p className="text-[13.5px] leading-relaxed text-slate-600">
              {revision.summary}
            </p>
            {revision.changeLog && (
              <div className="mt-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-semibold text-teal-800 mb-1">
                  Applied Fix (v{revision.version})
                </h4>
                <p className="text-[13px] leading-relaxed text-slate-700">
                  {revision.changeLog}
                </p>
              </div>
            )}
          </div>

          {/* Parameters */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold text-slate-900 mb-3">
              Parameters &amp; Seed Consistency
            </h3>
            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
              <div>
                <dt className="text-slate-400">Model</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {MODEL_CATALOG[revision.model]?.shortLabel ?? revision.model}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Style</dt>
                <dd className="font-medium text-slate-800 mt-0.5">{revision.style}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Aspect Ratio</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                  {revision.aspectRatio}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Strength</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                  {revision.strength}%
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Mode</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {revision.usesBasePhoto ? 'Base Photo Composite' : 'Full Vector Canvas'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Seed</dt>
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className="font-mono tabular-nums font-medium text-slate-800">
                    {revision.seed}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReuseSeed(revision.seed)}
                    className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    Lock
                  </button>
                </dd>
              </div>
            </dl>
          </div>

          {/* Prompt & Correction */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
              {revision.correctionNote ? 'Correction Instruction' : 'Prompt'}
            </h3>
            <p className="text-[13px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-3">
              {revision.correctionNote || revision.prompt}
            </p>
            {revision.correctionNote && (
              <details className="mt-2.5 text-xs text-slate-500">
                <summary className="cursor-pointer font-medium text-slate-600 hover:text-slate-900">
                  View original base prompt
                </summary>
                <p className="mt-1.5 leading-relaxed text-slate-500">
                  {revision.prompt}
                </p>
              </details>
            )}
          </div>

          {/* Extracted Palette */}
          {revision.palette.length > 0 && (
            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Color Palette
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {revision.palette.map((swatch) => {
                  const isCopied = copiedHex === swatch.hex;
                  return (
                    <button
                      key={`${swatch.name}-${swatch.hex}`}
                      type="button"
                      onClick={() => void copyText(swatch.hex)}
                      className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-6 w-6 rounded border border-slate-200 shrink-0"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="text-[13px] font-medium text-slate-800 truncate">
                          {swatch.name}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-500 shrink-0">
                        <span>{isCopied ? 'Copied' : swatch.hex}</span>
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grounded Web Search Sources */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold text-slate-900 mb-2">
              Web Search Grounding
            </h3>
            {revision.searchQueries.length > 0 && (
              <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                Queries:{' '}
                {revision.searchQueries.join(' · ')}
              </p>
            )}
            {safeSources.length > 0 ? (
              <ul className="flex flex-col divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {safeSources.map((src) => (
                  <li key={src.uri}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-slate-50 transition-colors"
                    >
                      <span className="font-medium text-slate-700 truncate">
                        {src.title}
                      </span>
                      <ExternalLink
                        className="h-3.5 w-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                {revision.searchNote ||
                  'No external web citations were used for this revision.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
