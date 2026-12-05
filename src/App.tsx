import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AspectRatio,
  CreationProject,
  DesignRevision,
  DesignStyle,
  GeneratedDesignPayload,
  ModelId,
  ReferenceImage,
  ReferenceRole,
  ServerStreamEvent,
  SpeedMode,
  StreamStage,
} from './types/studio';
import {
  generateRandomSeed,
  getDimensions,
  getEffectiveWebSearch,
  MAX_REFERENCES,
  normalizeSeed,
} from './utils/studioLogic';
import {
  compressImageFile,
  createStandaloneSvgBlob,
  loadAssetAsReference,
  renderDesignToPngBlob,
  slugifyFilename,
  triggerFileDownload,
} from './utils/imageProcessing';
import { loadSavedProjects, saveProjects } from './utils/storage';
import { createSeedShowcaseProjects, type StarterPreset } from './data/presets';
import { TopBar, type ActiveTab } from './components/TopBar';
import { ControlPanel } from './components/ControlPanel';
import { CanvasPreview } from './components/CanvasPreview';
import { InspectDrawer } from './components/InspectDrawer';
import { CompareView } from './components/CompareView';
import { HistoryView } from './components/HistoryView';

interface StreamProgressState {
  stage: StreamStage;
  message: string;
  progress: number;
  thought?: string;
  startedAt: number;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function consumeSseEndpoint(
  url: string,
  body: unknown,
  signal: AbortSignal,
  onEvent: (event: ServerStreamEvent) => void
): Promise<GeneratedDesignPayload> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    let msg =
      response.status === 404
        ? 'Backend API route not found (404). Reload the page, or ensure the Express server is running (npm run dev / npm start).'
        : `Request failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as { message?: string };
      if (errJson?.message) msg = errJson.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(msg);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: GeneratedDesignPayload | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: !done });
    }

    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const lines = frame.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const jsonPart = line.slice(5).trim();
        if (!jsonPart) continue;
        const evt = JSON.parse(jsonPart) as ServerStreamEvent;
        onEvent(evt);
        if (evt.type === 'error') {
          throw new Error(evt.message);
        }
        if (evt.type === 'complete') {
          finalResult = evt.result;
        }
      }
    }

    if (done) break;
  }

  if (!finalResult) {
    throw new Error('Stream ended before a complete design was received.');
  }
  return finalResult;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [projects, setProjects] = useState<CreationProject[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  // Control panel state
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [useInputAsBase, setUseInputAsBase] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const [style, setStyle] = useState<DesignStyle>('Architectural Study');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [strength, setStrength] = useState(70);
  const [model, setModel] = useState<ModelId>('gemini-3.1-flash-lite');
  const [seed, setSeed] = useState<number>(482910);
  const [seedLocked, setSeedLocked] = useState<boolean>(true);
  const [webSearch, setWebSearch] = useState<boolean>(false);
  const [speedMode, setSpeedMode] = useState<SpeedMode>('turbo');

  // Refinement & inspector state
  const [correction, setCorrection] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [preserveLayout, setPreserveLayout] = useState(true);
  const [inspectOpen, setInspectOpen] = useState(false);

  // Streaming / transient states
  const [streamState, setStreamState] = useState<StreamProgressState | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Load saved history from IndexedDB on first mount
  useEffect(() => {
    let mounted = true;
    loadSavedProjects()
      .then((saved) => {
        if (!mounted) return;
        if (saved !== null) {
          setProjects(saved);
        } else {
          setProjects(createSeedShowcaseProjects());
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!mounted) return;
        setProjects(createSeedShowcaseProjects());
        setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist history changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    void saveProjects(projects);
  }, [projects, hydrated]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const activeRevision = useMemo(() => {
    if (!activeProject) return null;
    return (
      activeProject.revisions.find((r) => r.id === activeProject.activeRevisionId) ??
      activeProject.revisions[activeProject.revisions.length - 1] ??
      null
    );
  }, [activeProject]);

  // Add & auto-compress uploaded or pasted reference images
  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        setErrorBanner('Please drop or select valid image files (JPG, PNG, WebP, or GIF).');
        return;
      }

      const slotsLeft = MAX_REFERENCES - references.length;
      if (slotsLeft <= 0) {
        setErrorBanner(`You can attach up to ${MAX_REFERENCES} reference images at once.`);
        return;
      }

      const batch = files.slice(0, slotsLeft);
      setIsCompressing(true);
      setErrorBanner(null);

      try {
        const compressed = await Promise.all(
          batch.map((file, i) => {
            const defaultRole: ReferenceRole =
              references.length + i === 0 ? 'Subject' : 'Style';
            return compressImageFile(file, defaultRole);
          })
        );
        setReferences((prev) => [...prev, ...compressed].slice(0, MAX_REFERENCES));
        if (files.length > slotsLeft) {
          showToast(`Added ${compressed.length} image(s) (max ${MAX_REFERENCES}).`);
        }
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Failed to process one of the selected images.'
        );
      } finally {
        setIsCompressing(false);
      }
    },
    [references.length, showToast]
  );

  // Global clipboard paste support (Ctrl/Cmd + V) for fast reference uploads
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (activeTab !== 'studio') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void handleAddFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeTab, handleAddFiles]);

  const handleRemoveReference = (id: string) => {
    setReferences((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (next.length === 0) setUseInputAsBase(false);
      return next;
    });
  };

  const handleUpdateReferenceRole = (id: string, role: ReferenceRole) => {
    setReferences((prev) => prev.map((r) => (r.id === id ? { ...r, role } : r)));
  };

  const handlePromoteToBase = (id: string) => {
    setReferences((prev) => {
      const target = prev.find((r) => r.id === id);
      if (!target) return prev;
      return [target, ...prev.filter((r) => r.id !== id)];
    });
    showToast('Updated primary base photograph.');
  };

  const handleToggleUseInputAsBase = (next: boolean) => {
    if (next && references.length === 0) {
      setErrorBanner('Upload at least one reference image first to use it as the base canvas.');
      return;
    }
    setErrorBanner(null);
    setUseInputAsBase(next);
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamState(null);
  };

  const handleNewCanvas = () => {
    handleCancelGeneration();
    setActiveProjectId(null);
    setReferences([]);
    setUseInputAsBase(false);
    setPrompt('');
    setPromptError(null);
    setCorrection('');
    setCorrectionError(null);
    setErrorBanner(null);
    setInspectOpen(false);
    setSeed(generateRandomSeed());
    setSeedLocked(true);
    setActiveTab('studio');
  };

  const handleLoadPreset = async (preset: StarterPreset) => {
    setErrorBanner(null);
    setPromptError(null);
    try {
      const ref = await loadAssetAsReference(preset.assetUrl, preset.assetName, preset.role);
      setReferences([ref]);
      setPrompt(preset.prompt);
      setStyle(preset.style);
      setAspectRatio(preset.aspectRatio);
      setStrength(preset.strength);
      setSeed(preset.seed);
      setSeedLocked(true);
      setUseInputAsBase(preset.useInputAsBase);
      showToast(`Loaded "${preset.label}" preset — click Generate.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load preset image.');
    }
  };

  const handleOpenProject = useCallback(
    (projectId: string, targetTab: ActiveTab = 'studio') => {
      const found = projects.find((p) => p.id === projectId);
      if (!found) return;
      const rev =
        found.revisions.find((r) => r.id === found.activeRevisionId) ??
        found.revisions[found.revisions.length - 1];
      setActiveProjectId(found.id);
      setReferences(found.references);
      setUseInputAsBase(found.useInputAsBase);
      setPrompt(rev?.prompt ?? '');
      setStyle(found.style);
      setAspectRatio(found.aspectRatio);
      setStrength(found.strength);
      setModel(found.model);
      setSeed(found.seed);
      setSeedLocked(found.seedLocked);
      setWebSearch(found.webSearch);
      setSpeedMode(found.speedMode);
      setPromptError(null);
      setCorrectionError(null);
      setErrorBanner(null);
      setActiveTab(targetTab);
    },
    [projects]
  );

  const handleOpenSampleShowcase = () => {
    const existing = projects.find((p) => p.id === 'sample-kanso-pavilion');
    if (existing) {
      handleOpenProject(existing.id, activeTab === 'compare' ? 'compare' : 'studio');
      return;
    }
    const seeded = createSeedShowcaseProjects()[0];
    setProjects((prev) => [seeded, ...prev]);
    setActiveProjectId(seeded.id);
    setPrompt(seeded.revisions[0].prompt);
    setStyle(seeded.style);
    setAspectRatio(seeded.aspectRatio);
    setStrength(seeded.strength);
    setSeed(seeded.seed);
    setSeedLocked(true);
    setUseInputAsBase(false);
    setReferences([]);
    if (activeTab === 'history') setActiveTab('studio');
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setPromptError('Please describe the image or design you want to generate.');
      return;
    }
    setPromptError(null);
    setErrorBanner(null);

    const runSeed = seedLocked ? normalizeSeed(seed) : generateRandomSeed();
    if (!seedLocked) setSeed(runSeed);

    const effectiveBase = useInputAsBase && references.length > 0;
    const basePhotoDataUrl = effectiveBase ? references[0].previewUrl : undefined;
    const effectiveSearch = getEffectiveWebSearch(model, webSearch);

    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = Date.now();
    setStreamState({
      stage: 'preparing',
      message: 'Sending request to Gemini...',
      progress: 8,
      startedAt,
    });

    try {
      const result = await consumeSseEndpoint(
        '/api/generate',
        {
          prompt: trimmed,
          style,
          aspectRatio,
          strength,
          model,
          seed: runSeed,
          useInputAsBase: effectiveBase,
          webSearch: effectiveSearch,
          speedMode,
          references: references.map((r) => ({
            name: r.name,
            mimeType: r.mimeType,
            dataBase64: r.dataBase64,
            role: r.role,
          })),
        },
        controller.signal,
        (evt) => {
          if (evt.type === 'stage') {
            setStreamState((prev) => ({
              stage: evt.stage,
              message: evt.message,
              progress: evt.progress,
              thought: prev?.thought,
              startedAt: prev?.startedAt ?? startedAt,
            }));
          } else if (evt.type === 'thought') {
            setStreamState((prev) =>
              prev ? { ...prev, thought: evt.delta } : prev
            );
          }
        }
      );

      const now = Date.now();
      const newRevision: DesignRevision = {
        id: makeId('rev'),
        version: 1,
        createdAt: now,
        prompt: trimmed,
        title: result.title,
        summary: result.summary,
        svgCode: result.svgCode,
        usesBasePhoto: effectiveBase,
        basePhotoDataUrl,
        baseFilter: result.baseFilter,
        palette: result.palette,
        sources: result.sources,
        searchQueries: result.searchQueries,
        searchNote: result.searchNote,
        model: result.model,
        style,
        aspectRatio,
        strength,
        seed: result.seed,
        durationMs: result.durationMs,
        cached: result.cached,
      };

      const newProject: CreationProject = {
        id: makeId('proj'),
        title: result.title,
        createdAt: now,
        updatedAt: now,
        seed: result.seed,
        seedLocked: true,
        aspectRatio,
        style,
        model,
        strength,
        useInputAsBase: effectiveBase,
        webSearch: effectiveSearch,
        speedMode,
        references: [...references],
        revisions: [newRevision],
        activeRevisionId: newRevision.id,
      };

      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setSeed(result.seed);
      setSeedLocked(true);
      setCorrection('');
      showToast(
        result.searchNote
          ? `Generated v1 in ${(result.durationMs / 1000).toFixed(1)}s (web search skipped on free quota).`
          : result.cached
          ? `Loaded exact seed ${result.seed} from cache.`
          : `Generated v1 in ${(result.durationMs / 1000).toFixed(1)}s · Seed ${result.seed} locked.`
      );
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorBanner(err instanceof Error ? err.message : 'Generation failed.');
      }
    } finally {
      abortRef.current = null;
      setStreamState(null);
    }
  };

  const handleApplyFix = async () => {
    if (!activeProject || !activeRevision) return;
    const trimmedFix = correction.trim();
    if (!trimmedFix) {
      setCorrectionError('Describe the specific change you want to make to this design.');
      return;
    }
    setCorrectionError(null);
    setErrorBanner(null);

    const lockedSeed = seedLocked ? normalizeSeed(seed, activeProject.seed) : generateRandomSeed();
    if (!seedLocked) setSeed(lockedSeed);

    const effectiveBase = activeRevision.usesBasePhoto && Boolean(activeRevision.basePhotoDataUrl);
    const effectiveSearch = getEffectiveWebSearch(model, webSearch);

    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = Date.now();
    setStreamState({
      stage: 'preparing',
      message: `Locking seed ${lockedSeed} and patching v${activeRevision.version}...`,
      progress: 10,
      startedAt,
    });

    try {
      const result = await consumeSseEndpoint(
        '/api/refine',
        {
          prompt: activeRevision.prompt,
          correction: trimmedFix,
          previousSvg: activeRevision.svgCode,
          previousTitle: activeRevision.title,
          previousSummary: activeRevision.summary,
          preserveLayout,
          revisionHistory: activeProject.revisions.map(
            (r) => r.correctionNote || r.title
          ),
          style,
          aspectRatio: activeRevision.aspectRatio,
          strength,
          model,
          seed: lockedSeed,
          useInputAsBase: effectiveBase,
          webSearch: effectiveSearch,
          speedMode,
          references: references.map((r) => ({
            name: r.name,
            mimeType: r.mimeType,
            dataBase64: r.dataBase64,
            role: r.role,
          })),
        },
        controller.signal,
        (evt) => {
          if (evt.type === 'stage') {
            setStreamState((prev) => ({
              stage: evt.stage,
              message: evt.message,
              progress: evt.progress,
              thought: prev?.thought,
              startedAt: prev?.startedAt ?? startedAt,
            }));
          } else if (evt.type === 'thought') {
            setStreamState((prev) =>
              prev ? { ...prev, thought: evt.delta } : prev
            );
          }
        }
      );

      const now = Date.now();
      const nextVersion = activeProject.revisions.length + 1;
      const newRev: DesignRevision = {
        id: makeId('rev'),
        version: nextVersion,
        createdAt: now,
        prompt: activeRevision.prompt,
        correctionNote: trimmedFix,
        title: result.title || activeRevision.title,
        summary: result.summary,
        changeLog: result.changeLog || `Applied fix: ${trimmedFix}`,
        svgCode: result.svgCode,
        usesBasePhoto: effectiveBase,
        basePhotoDataUrl: activeRevision.basePhotoDataUrl,
        baseFilter: effectiveBase
          ? result.baseFilter ?? activeRevision.baseFilter
          : undefined,
        palette: result.palette.length > 0 ? result.palette : activeRevision.palette,
        sources: result.sources.length > 0 ? result.sources : activeRevision.sources,
        searchQueries: result.searchQueries,
        searchNote: result.searchNote,
        model: result.model,
        style,
        aspectRatio: activeRevision.aspectRatio,
        strength,
        seed: lockedSeed,
        durationMs: result.durationMs,
        cached: false,
      };

      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                updatedAt: now,
                seed: lockedSeed,
                revisions: [...p.revisions, newRev],
                activeRevisionId: newRev.id,
              }
            : p
        )
      );
      setCorrection('');
      showToast(`Applied fix as v${nextVersion} · Seed ${lockedSeed} preserved.`);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorBanner(err instanceof Error ? err.message : 'Refinement failed.');
      }
    } finally {
      abortRef.current = null;
      setStreamState(null);
    }
  };

  const handleSelectRevision = (revisionId: string) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id ? { ...p, activeRevisionId: revisionId } : p
      )
    );
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setInspectOpen(false);
    }
    showToast('Removed project from history.');
  };

  const handleUseSeed = (nextSeed: number) => {
    setSeed(nextSeed);
    setSeedLocked(true);
    setActiveTab('studio');
    setInspectOpen(false);
    showToast(`Locked seed ${nextSeed} in Control Panel.`);
  };

  const handleExportPng = async () => {
    if (!activeRevision) return;
    setIsExporting(true);
    try {
      const { width, height } = getDimensions(activeRevision.aspectRatio);
      const blob = await renderDesignToPngBlob({
        svgCode: activeRevision.svgCode,
        width,
        height,
        scale: 2,
        basePhotoDataUrl: activeRevision.usesBasePhoto
          ? activeRevision.basePhotoDataUrl
          : undefined,
        baseFilter: activeRevision.baseFilter,
      });
      const filename = `${slugifyFilename(activeRevision.title)}-v${activeRevision.version}-seed${activeRevision.seed}.png`;
      triggerFileDownload(blob, filename);
      showToast(`Exported 2× PNG (${width * 2}×${height * 2}).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    if (!activeRevision) return;
    const { width, height } = getDimensions(activeRevision.aspectRatio);
    const blob = createStandaloneSvgBlob({
      svgCode: activeRevision.svgCode,
      width,
      height,
      basePhotoDataUrl: activeRevision.usesBasePhoto
        ? activeRevision.basePhotoDataUrl
        : undefined,
      baseFilter: activeRevision.baseFilter,
    });
    const filename = `${slugifyFilename(activeRevision.title)}-v${activeRevision.version}-seed${activeRevision.seed}.svg`;
    triggerFileDownload(blob, filename);
    showToast('Exported standalone SVG.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        historyCount={projects.length}
        canCompare={Boolean(activeProject && activeProject.revisions.length > 1)}
        onNewCanvas={handleNewCanvas}
      />

      {activeTab === 'studio' && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-56px)]">
          <ControlPanel
            references={references}
            onAddFiles={handleAddFiles}
            onRemoveReference={handleRemoveReference}
            onUpdateReferenceRole={handleUpdateReferenceRole}
            onPromoteToBase={handlePromoteToBase}
            useInputAsBase={useInputAsBase}
            onToggleUseInputAsBase={handleToggleUseInputAsBase}
            prompt={prompt}
            onChangePrompt={(val) => {
              setPrompt(val);
              if (promptError && val.trim()) setPromptError(null);
            }}
            promptError={promptError}
            style={style}
            onChangeStyle={setStyle}
            aspectRatio={aspectRatio}
            onChangeAspectRatio={setAspectRatio}
            strength={strength}
            onChangeStrength={setStrength}
            model={model}
            onChangeModel={setModel}
            seed={seed}
            seedLocked={seedLocked}
            onChangeSeed={(n) => setSeed(normalizeSeed(n))}
            onToggleSeedLocked={() => setSeedLocked((l) => !l)}
            onShuffleSeed={() => setSeed(generateRandomSeed())}
            webSearch={webSearch}
            onToggleWebSearch={setWebSearch}
            speedMode={speedMode}
            onChangeSpeedMode={setSpeedMode}
            isGenerating={Boolean(streamState)}
            isCompressing={isCompressing}
            onGenerate={() => void handleGenerate()}
            onCancel={handleCancelGeneration}
          />

          <CanvasPreview
            project={activeProject}
            activeRevision={activeRevision}
            onSelectRevision={handleSelectRevision}
            streamState={streamState}
            errorBanner={errorBanner}
            onDismissError={() => setErrorBanner(null)}
            onCancelGeneration={handleCancelGeneration}
            onLoadPreset={handleLoadPreset}
            onOpenSampleShowcase={handleOpenSampleShowcase}
            onOpenInspect={() => setInspectOpen(true)}
            onOpenCompare={() => setActiveTab('compare')}
            onExportPng={handleExportPng}
            onExportSvg={handleExportSvg}
            isExporting={isExporting}
            correction={correction}
            onChangeCorrection={(val) => {
              setCorrection(val);
              if (correctionError && val.trim()) setCorrectionError(null);
            }}
            correctionError={correctionError}
            preserveLayout={preserveLayout}
            onTogglePreserveLayout={setPreserveLayout}
            onApplyFix={() => void handleApplyFix()}
            seedLocked={seedLocked}
            onToggleSeedLocked={() => setSeedLocked((l) => !l)}
          />
        </main>
      )}

      {activeTab === 'history' && (
        <HistoryView
          projects={projects}
          activeProjectId={activeProjectId}
          onOpenProject={(id) => handleOpenProject(id, 'studio')}
          onUseSeed={handleUseSeed}
          onDeleteProject={handleDeleteProject}
          onNewCanvas={handleNewCanvas}
        />
      )}

      {activeTab === 'compare' && (
        <CompareView
          project={activeProject}
          onBackToStudio={() => setActiveTab('studio')}
          onOpenSampleShowcase={handleOpenSampleShowcase}
        />
      )}

      <InspectDrawer
        open={inspectOpen}
        revision={activeRevision}
        onClose={() => setInspectOpen(false)}
        onReuseSeed={handleUseSeed}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-[68px] left-1/2 -translate-x-1/2 z-50 rounded-lg bg-slate-900/95 text-white px-4 py-2 text-xs font-medium shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
