import { useState } from 'react';
import { Lock, Search, Trash2 } from 'lucide-react';
import type { AspectRatio, CreationProject } from '../types/studio';
import { ASPECT_RATIO_DIMENSIONS, filterProjects } from '../utils/studioLogic';
import { DesignRenderer } from './DesignRenderer';

interface HistoryViewProps {
  projects: CreationProject[];
  activeProjectId: string | null;
  onOpenProject: (projectId: string) => void;
  onUseSeed: (seed: number) => void;
  onDeleteProject: (projectId: string) => void;
  onNewCanvas: () => void;
}

const RATIO_FILTERS: Array<AspectRatio | 'all'> = [
  'all',
  ...(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]),
];

export function HistoryView({
  projects,
  activeProjectId,
  onOpenProject,
  onUseSeed,
  onDeleteProject,
  onNewCanvas,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [ratioFilter, setRatioFilter] = useState<AspectRatio | 'all'>('all');

  const filtered = filterProjects(projects, query, ratioFilter);

  return (
    <main className="flex-1 bg-white px-4 sm:px-6 lg:px-8 py-7 max-w-6xl w-full mx-auto flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Project History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Saved locally in your browser with full seed-locked revision chains.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="history-search-input" className="sr-only">
              Search history by title, prompt, style, or seed
            </label>
            <input
              id="history-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, prompt, or seed..."
              className="w-full sm:w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/12"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by aspect ratio"
            className="flex items-center gap-0.5 p-1 rounded-lg bg-[#F4F5F7] overflow-x-auto"
          >
            {RATIO_FILTERS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setRatioFilter(ratio)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ratioFilter === ratio
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {ratio === 'all' ? 'All' : ratio}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            {projects.length === 0
              ? 'No saved creations yet'
              : 'No creations match your current search or filter'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {projects.length === 0
              ? 'Generate your first reference-guided design in the Studio.'
              : 'Try clearing the search query or switching aspect ratio filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (projects.length === 0) onNewCanvas();
              else {
                setQuery('');
                setRatioFilter('all');
              }
            }}
            className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            {projects.length === 0 ? 'Start in Studio' : 'Clear Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((proj) => {
            const latest =
              proj.revisions.find((r) => r.id === proj.activeRevisionId) ??
              proj.revisions[proj.revisions.length - 1];
            if (!latest) return null;
            const isCurrent = proj.id === activeProjectId;

            return (
              <article
                key={proj.id}
                className={`group rounded-xl border bg-white overflow-hidden flex flex-col transition-colors ${
                  isCurrent ? 'border-teal-700/70' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(proj.id)}
                  className="aspect-[16/10] w-full bg-[#FAFAFB] border-b border-slate-100 overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700"
                >
                  <DesignRenderer
                    svgCode={latest.svgCode}
                    title={proj.title}
                    usesBasePhoto={latest.usesBasePhoto}
                    basePhotoDataUrl={latest.basePhotoDataUrl}
                    baseFilter={latest.baseFilter}
                    className="h-full w-full group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="text-left font-display text-[15px] font-semibold text-slate-900 hover:text-teal-800 transition-colors truncate cursor-pointer"
                    >
                      {proj.title}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {proj.revisions.length} rev{proj.revisions.length === 1 ? '' : 's'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Seed {proj.seed}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{proj.aspectRatio}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{proj.style}</span>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {latest.correctionNote || latest.prompt}
                  </p>

                  <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="text-xs font-semibold text-slate-900 hover:text-teal-700 transition-colors cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onUseSeed(proj.seed)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Use Seed</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete "${proj.title}"`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
