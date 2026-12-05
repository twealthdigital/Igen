import { Plus } from 'lucide-react';

export type ActiveTab = 'studio' | 'history' | 'compare';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  historyCount: number;
  canCompare: boolean;
  onNewCanvas: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  historyCount,
  canCompare,
  onNewCanvas,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-7 flex items-center justify-between gap-2 sm:gap-8">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('studio')}
        className="flex items-center gap-2 text-slate-900 hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0 sm:w-[22px] sm:h-[22px]"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#0F172A" />
          <path d="M7 8.5H17M7 12.5H13.5M7 16.5H11" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          <rect x="14.5" y="14" width="3" height="3" rx="0.75" fill="#2DD4BF" />
        </svg>
        <span className="font-display text-[15px] sm:text-[17px] font-bold tracking-tight">
          FusionCanvas
        </span>
      </button>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav aria-label="Workspace views" className="flex items-center gap-3 sm:gap-7 h-full min-w-0">
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          aria-current={activeTab === 'studio' ? 'page' : undefined}
          className={`h-full inline-flex items-center text-[13px] sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
            activeTab === 'studio'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('history')}
          aria-current={activeTab === 'history' ? 'page' : undefined}
          className={`h-full inline-flex items-center gap-1 text-[13px] sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
            activeTab === 'history'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>History</span>
          {historyCount > 0 && (
            <span className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-400">
              {historyCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('compare')}
          aria-current={activeTab === 'compare' ? 'page' : undefined}
          className={`h-full inline-flex items-center text-[13px] sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
            activeTab === 'compare'
              ? 'border-slate-900 text-slate-900'
              : canCompare
              ? 'border-transparent text-slate-500 hover:text-slate-900'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Compare
        </button>
      </nav>

      {/* Zone 3: Single primary utility action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onNewCanvas}
          aria-label="New Canvas"
          className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3.5 h-8 sm:h-auto sm:py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">New Canvas</span>
        </button>
      </div>
    </header>
  );
}
