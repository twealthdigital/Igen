import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  ChevronDown,
  Lock,
  Shuffle,
  Square,
  Unlock,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  DesignStyle,
  ModelId,
  ReferenceImage,
  ReferenceRole,
  SpeedMode,
} from '../types/studio';
import {
  ASPECT_RATIO_DIMENSIONS,
  DESIGN_STYLES,
  MAX_REFERENCES,
  MODEL_CATALOG,
  REFERENCE_ROLES,
} from '../utils/studioLogic';
import { formatBytes } from '../utils/imageProcessing';

interface ControlPanelProps {
  references: ReferenceImage[];
  onAddFiles: (files: FileList | File[]) => Promise<void>;
  onRemoveReference: (id: string) => void;
  onUpdateReferenceRole: (id: string, role: ReferenceRole) => void;
  onPromoteToBase: (id: string) => void;
  useInputAsBase: boolean;
  onToggleUseInputAsBase: (value: boolean) => void;
  prompt: string;
  onChangePrompt: (value: string) => void;
  promptError: string | null;
  style: DesignStyle;
  onChangeStyle: (value: DesignStyle) => void;
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (value: AspectRatio) => void;
  strength: number;
  onChangeStrength: (value: number) => void;
  model: ModelId;
  onChangeModel: (value: ModelId) => void;
  seed: number;
  seedLocked: boolean;
  onChangeSeed: (value: number) => void;
  onToggleSeedLocked: () => void;
  onShuffleSeed: () => void;
  webSearch: boolean;
  onToggleWebSearch: (value: boolean) => void;
  speedMode: SpeedMode;
  onChangeSpeedMode: (value: SpeedMode) => void;
  isGenerating: boolean;
  isCompressing: boolean;
  onGenerate: () => void;
  onCancel: () => void;
}

export function ControlPanel({
  references,
  onAddFiles,
  onRemoveReference,
  onUpdateReferenceRole,
  onPromoteToBase,
  useInputAsBase,
  onToggleUseInputAsBase,
  prompt,
  onChangePrompt,
  promptError,
  style,
  onChangeStyle,
  aspectRatio,
  onChangeAspectRatio,
  strength,
  onChangeStrength,
  model,
  onChangeModel,
  seed,
  seedLocked,
  onChangeSeed,
  onToggleSeedLocked,
  onShuffleSeed,
  webSearch,
  onToggleWebSearch,
  speedMode,
  onChangeSpeedMode,
  isGenerating,
  isCompressing,
  onGenerate,
  onCancel,
}: ControlPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const modelMeta = MODEL_CATALOG[model];

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onAddFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isGenerating) onGenerate();
  };

  return (
    <aside
      aria-label="Control Panel"
      className="w-full lg:w-[376px] xl:w-[392px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 flex flex-col p-5 sm:p-6 gap-5 lg:overflow-y-auto"
      >
        <div className="flex items-baseline justify-between">
          <h1 className="font-display text-lg font-semibold tracking-tight text-slate-900">
            Control Panel
          </h1>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {references.length}/{MAX_REFERENCES} refs
          </span>
        </div>

        {/* Reference Upload Dropzone */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="reference-file-input"
              className="text-[13px] font-medium text-slate-700"
            >
              Upload Reference Image
            </label>
            <span className="text-[11px] text-slate-400">Paste ⌘V / Ctrl+V</span>
          </div>

          <input
            ref={fileInputRef}
            id="reference-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void onAddFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            aria-label="Upload Reference Images — Drag and drop or click to browse"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={(e) => void handleDrop(e)}
            disabled={references.length >= MAX_REFERENCES || isCompressing}
            className={`group w-full rounded-xl border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              isDragging
                ? 'border-teal-700 bg-teal-50/60 text-teal-900'
                : references.length >= MAX_REFERENCES
                ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                : 'border-slate-300 bg-[#FAFAFB] hover:border-slate-400 hover:bg-slate-50 text-slate-600 cursor-pointer'
            }`}
          >
            <UploadCloud
              className={`mx-auto h-7 w-7 mb-2 transition-colors ${
                isDragging ? 'text-teal-700' : 'text-slate-400 group-hover:text-slate-600'
              }`}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <p className="text-[13px] font-medium text-slate-700">
              {isCompressing
                ? 'Optimizing images for fast upload...'
                : references.length >= MAX_REFERENCES
                ? 'Maximum 6 references attached'
                : 'Drag & Drop Images Here or Click to Upload'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              JPG, PNG, WebP · Auto-compressed for low latency
            </p>
          </button>

          {/* Uploaded Reference List */}
          {references.length > 0 && (
            <ul className="flex flex-col gap-2 pt-1" aria-label="Attached reference images">
              {references.map((ref, idx) => {
                const isBase = useInputAsBase && idx === 0;
                return (
                  <li
                    key={ref.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border bg-white transition-colors ${
                      isBase ? 'border-teal-700/60 bg-teal-50/20' : 'border-slate-200'
                    }`}
                  >
                    <img
                      src={ref.previewUrl}
                      alt={ref.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 rounded-md object-cover shrink-0 border border-slate-200/80 bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-medium text-slate-800 truncate">
                          {ref.name}
                        </span>
                        {isBase && (
                          <span className="text-[11px] font-semibold text-teal-700 shrink-0">
                            · Base
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <label className="sr-only" htmlFor={`role-${ref.id}`}>
                          Role for {ref.name}
                        </label>
                        <select
                          id={`role-${ref.id}`}
                          value={ref.role}
                          onChange={(e) =>
                            onUpdateReferenceRole(ref.id, e.target.value as ReferenceRole)
                          }
                          className="text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/70 rounded px-1.5 py-0.5 border-0 focus:outline-2 focus:outline-teal-700 cursor-pointer"
                        >
                          {REFERENCE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatBytes(ref.sizeBytes)}
                        </span>
                        {useInputAsBase && idx > 0 && (
                          <button
                            type="button"
                            onClick={() => onPromoteToBase(ref.id)}
                            className="text-[11px] font-medium text-teal-700 hover:underline whitespace-nowrap"
                          >
                            Set Base
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveReference(ref.id)}
                      aria-label={`Remove reference "${ref.name}"`}
                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Use input as Base toggle — matches reference screenshot right alignment */}
          <div className="flex items-center justify-end gap-2.5 pt-0.5">
            <span
              id="base-toggle-label"
              className={`text-[13px] font-medium ${
                references.length === 0 ? 'text-slate-400' : 'text-slate-700'
              }`}
            >
              Use input as Base
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={useInputAsBase}
              aria-labelledby="base-toggle-label"
              onClick={() => onToggleUseInputAsBase(!useInputAsBase)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                useInputAsBase ? 'bg-teal-700' : 'bg-slate-200'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  useInputAsBase ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Prompt input */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="studio-prompt-input"
            className="text-[13px] font-medium text-slate-700"
          >
            Prompt input
          </label>
          <textarea
            id="studio-prompt-input"
            rows={4}
            value={prompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGenerating) {
                e.preventDefault();
                onGenerate();
              }
            }}
            placeholder="Describe what you want to generate (e.g., 'Turn the uploaded building into a Swiss architectural poster with warm morning shadows')..."
            aria-invalid={promptError ? 'true' : undefined}
            aria-describedby={promptError ? 'prompt-error-text' : undefined}
            className={`w-full resize-y min-h-[104px] rounded-xl border bg-white px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              promptError
                ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                : 'border-slate-200 hover:border-slate-300 focus:border-teal-700 focus:ring-teal-700/12'
            }`}
          />
          {promptError && (
            <p id="prompt-error-text" role="alert" className="text-xs font-medium text-red-600">
              {promptError}
            </p>
          )}
        </div>

        {/* Stacked parameter controls matching FusionCanvas mockup */}
        <div className="flex flex-col gap-2.5">
          {/* Style */}
          <div className="relative">
            <label htmlFor="studio-style-select" className="sr-only">
              Style
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-slate-400"
            >
              Style:
            </span>
            <select
              id="studio-style-select"
              value={style}
              onChange={(e) => onChangeStyle(e.target.value as DesignStyle)}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-[52px] pr-9 text-[13px] font-medium text-slate-800 hover:border-slate-300 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/12 transition-colors cursor-pointer"
            >
              {DESIGN_STYLES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Aspect Ratio */}
          <div className="relative">
            <label htmlFor="studio-ratio-select" className="sr-only">
              Aspect Ratio
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-slate-400"
            >
              Aspect Ratio:
            </span>
            <select
              id="studio-ratio-select"
              value={aspectRatio}
              onChange={(e) => onChangeAspectRatio(e.target.value as AspectRatio)}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-[102px] pr-9 text-[13px] font-medium text-slate-800 hover:border-slate-300 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/12 transition-colors cursor-pointer"
            >
              {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((ratio) => (
                <option key={ratio} value={ratio}>
                  {ASPECT_RATIO_DIMENSIONS[ratio].label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Generation Strength — signature flat filled progress slider bar */}
          <div className="relative h-10 rounded-lg border border-slate-200 bg-[#F4F5F7] overflow-hidden hover:border-slate-300 focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/12 transition-colors">
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-teal-700/12 border-r border-teal-700/35 pointer-events-none"
              style={{ width: `${strength}%` }}
            />
            <div className="relative h-full px-3.5 flex items-center justify-between text-[13px] pointer-events-none">
              <span className="text-slate-600">
                Generation Strength:{' '}
                <strong className="font-mono font-medium tabular-nums text-slate-900">
                  {strength}%
                </strong>
              </span>
              <span className="text-[11px] text-slate-400">
                {strength <= 40 ? 'Faithful' : strength >= 80 ? 'Creative' : 'Balanced'}
              </span>
            </div>
            <label htmlFor="studio-strength-range" className="sr-only">
              Generation Strength ({strength} percent)
            </label>
            <input
              id="studio-strength-range"
              type="range"
              min={10}
              max={100}
              step={5}
              value={strength}
              onChange={(e) => onChangeStrength(Number(e.target.value))}
              className="absolute inset-0 h-full w-full opacity-0 cursor-ew-resize"
            />
          </div>

          {/* Model */}
          <div className="relative">
            <label htmlFor="studio-model-select" className="sr-only">
              Model
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-slate-400"
            >
              Model:
            </span>
            <select
              id="studio-model-select"
              value={model}
              onChange={(e) => onChangeModel(e.target.value as ModelId)}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-[59px] pr-9 text-[13px] font-medium text-slate-800 hover:border-slate-300 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/12 transition-colors cursor-pointer"
            >
              {Object.values(MODEL_CATALOG).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Seed Consistency Control */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
            <label
              htmlFor="studio-seed-input"
              className="text-[13px] text-slate-400 shrink-0"
            >
              Seed:
            </label>
            <input
              id="studio-seed-input"
              type="number"
              min={1}
              max={2147483647}
              value={seed}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(n) && n >= 1) onChangeSeed(n);
              }}
              className="min-w-0 flex-1 font-mono text-[13px] font-medium tabular-nums text-slate-900 bg-transparent focus:outline-none"
            />
            <button
              type="button"
              onClick={onToggleSeedLocked}
              aria-pressed={seedLocked}
              aria-label={seedLocked ? 'Unlock seed' : 'Lock seed for structural consistency'}
              title={seedLocked ? 'Seed locked for consistent edits' : 'Click to lock seed'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                seedLocked
                  ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              {seedLocked ? (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>Auto</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onShuffleSeed}
              aria-label="Generate random seed"
              title="New random seed"
              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Grounding & Speed Compact Hairline Row */}
        <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              role="switch"
              aria-checked={modelMeta.supportsWebSearch && webSearch}
              disabled={!modelMeta.supportsWebSearch}
              aria-labelledby="web-search-label"
              onClick={() => onToggleWebSearch(!webSearch)}
              className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                !modelMeta.supportsWebSearch
                  ? 'bg-slate-100 cursor-not-allowed'
                  : webSearch
                  ? 'bg-teal-700 cursor-pointer'
                  : 'bg-slate-200 cursor-pointer'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  modelMeta.supportsWebSearch && webSearch ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              id="web-search-label"
              className={`text-xs font-medium truncate ${
                modelMeta.supportsWebSearch ? 'text-slate-700' : 'text-slate-400'
              }`}
              title={
                modelMeta.supportsWebSearch
                  ? 'Use live Google Search for accurate visual facts'
                  : 'Switch to Gemini 4 Hydrogen to enable Web Search'
              }
            >
              Web Search
            </span>
          </div>

          <div
            role="group"
            aria-label="Thinking speed mode"
            className="flex items-center p-0.5 rounded-lg bg-[#F4F5F7] shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeSpeedMode('turbo')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                speedMode === 'turbo'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Fast
            </button>
            <button
              type="button"
              onClick={() => onChangeSpeedMode('balanced')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                speedMode === 'balanced'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Balanced
            </button>
          </div>
        </div>

        {/* Primary Generate CTA */}
        <div className="pt-1 mt-auto">
          {isGenerating ? (
            <button
              type="button"
              onClick={onCancel}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop Generation</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isCompressing}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 hover:bg-teal-800 active:bg-teal-900 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <span>Generate</span>
            </button>
          )}
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Free-tier Gemini engine · ⌘/Ctrl + Enter to run
          </p>
        </div>
      </form>
    </aside>
  );
}
