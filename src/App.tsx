import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FilePlus2,
  Image as ImageIcon,
  LayoutTemplate,
  ListChecks,
  Minus,
  Moon,
  Palette,
  Plus,
  SlidersHorizontal,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import { CellInspector } from './components/CellInspector';
import { ExportModal } from './components/ExportModal';
import { FeaturesModal } from './components/FeaturesModal';
import { RoutineSheet } from './components/RoutineSheet';
import { StudioFooter } from './components/StudioFooter';
import { UploadModal } from './components/UploadModal';
import { createBlankRoutine, DEFAULT_ROUTINE } from './data/defaultRoutine';
import {
  COLOR_PALETTES,
  FONT_FAMILIES,
  FONT_SIZE_OPTIONS,
  getPaletteById,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
} from './data/palettes';
import {
  CustomCellIcon,
  FontFamilyId,
  RoutineCell,
  RoutineHeader,
  RoutineSchedule,
} from './types/routine';
import {
  addDayRow,
  applyColorPalette,
  applyColorToCourse,
  CopiedCellPayload,
  deleteCell,
  duplicateCell,
  extractCellPayload,
  mergeCellRight,
  mergeCellVertically,
  moveDayRow,
  moveOrSwapCell,
  normalizeExtractedSchedule,
  parseStoredSchedule,
  pasteCellPayload,
  RawExtractedSchedule,
  removeDayRow,
  renameDay,
  serializeScheduleForStorage,
  shrinkCellRight,
  splitCellHorizontally,
  splitCellVertically,
  STORAGE_KEY,
} from './utils/routineLogic';

const THEME_STORAGE_KEY = 'routinecraft_ui_theme_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // Ignore storage access restrictions
    }
    return false;
  });

  const [schedule, setSchedule] = useState<RoutineSchedule>(() => {
    try {
      const saved = parseStoredSchedule(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch {
      // Ignore storage errors
    }
    return createBlankRoutine();
  });

  const [history, setHistory] = useState<RoutineSchedule[]>([]);
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [copiedCell, setCopiedCell] = useState<CopiedCellPayload | null>(null);
  const [inspectorTarget, setInspectorTarget] = useState<'cell' | 'header'>('header');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Kept strictly in React session memory — never written to localStorage for privacy
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null);
  const [customIcons, setCustomIcons] = useState<CustomCellIcon[]>([]);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [featuresModalOpen, setFeaturesModalOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Auto-save editable routine structure to localStorage (images/PDFs strictly excluded)
  useEffect(() => {
    try {
      const payload = serializeScheduleForStorage(schedule);
      localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // Ignore quota errors
    }
  }, [schedule]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  const commitSchedule = useCallback(
    (updater: (prev: RoutineSchedule) => RoutineSchedule) => {
      setSchedule((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistory((h) => [...h.slice(-24), prev]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setSchedule(last);
      return prev.slice(0, -1);
    });
  }, []);

  const handleCopyCell = useCallback(
    (cellId: string) => {
      const payload = extractCellPayload(schedule, cellId);
      if (!payload) return;
      setCopiedCell(payload);
      const label =
        [payload.courseCode, payload.sectionTag].filter(Boolean).join(' ') || 'cell';
      showNotice(`Copied ${label} — press Ctrl+V on another cell to paste`);
    },
    [schedule, showNotice]
  );

  const handlePasteCell = useCallback(
    (targetCellId: string) => {
      if (!copiedCell) return;
      const next = pasteCellPayload(schedule, targetCellId, copiedCell);
      if (next === schedule) return;
      setHistory((h) => [...h.slice(-24), schedule]);
      setSchedule(next);
      const label =
        [copiedCell.courseCode, copiedCell.sectionTag].filter(Boolean).join(' ') ||
        'cell';
      showNotice(`Pasted ${label} onto selected cell`);
    },
    [copiedCell, schedule, showNotice]
  );

  const handleDuplicateCell = useCallback(
    (cellId: string) => {
      const res = duplicateCell(schedule, cellId);
      if (res.schedule === schedule || !res.newCellId) {
        showNotice('No empty slot available to duplicate');
        return;
      }
      setHistory((h) => [...h.slice(-24), schedule]);
      setSchedule(res.schedule);
      setSelectedCellId(res.newCellId);
      setInspectorTarget('cell');
      const duplicated = res.schedule.cells.find((c) => c.id === res.newCellId);
      const label =
        [duplicated?.courseCode, duplicated?.sectionTag]
          .filter(Boolean)
          .join(' ') || 'cell';
      showNotice(`Duplicated ${label}`);
    },
    [schedule, showNotice]
  );

  // Keyboard shortcuts: Undo (Ctrl/Cmd+Z), Copy Cell (Ctrl/Cmd+C), Duplicate Cell (Ctrl/Cmd+D)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (uploadModalOpen || exportModalOpen || featuresModalOpen) return;
      if (isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (key === 'c') {
        if (!selectedCellId) return;
        const textSelection = window.getSelection()?.toString();
        if (textSelection && textSelection.length > 0) return;
        e.preventDefault();
        handleCopyCell(selectedCellId);
      } else if (key === 'd') {
        if (!selectedCellId) return;
        e.preventDefault();
        handleDuplicateCell(selectedCellId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    exportModalOpen,
    featuresModalOpen,
    handleCopyCell,
    handleDuplicateCell,
    handleUndo,
    selectedCellId,
    uploadModalOpen,
  ]);

  // Global Ctrl+V / Cmd+V: paste copied cell onto selected cell (file paste upload only runs when UploadModal is open)
  useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      if (uploadModalOpen || exportModalOpen || featuresModalOpen) return;
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return;
      }

      if (copiedCell && selectedCellId) {
        e.preventDefault();
        handlePasteCell(selectedCellId);
      }
    };
    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [
    copiedCell,
    exportModalOpen,
    featuresModalOpen,
    handlePasteCell,
    selectedCellId,
    uploadModalOpen,
  ]);

  const selectedCell =
    selectedCellId ? schedule.cells.find((c) => c.id === selectedCellId) ?? null : null;

  const handleSelectCell = (cellId: string) => {
    setSelectedCellId(cellId);
    setInspectorTarget('cell');
    setMobileInspectorOpen(true);
  };

  const handleSelectHeader = () => {
    setSelectedCellId(null);
    setInspectorTarget('header');
    setMobileInspectorOpen(true);
  };

  const handleCreateCellAt = (dayIndex: number, subRow: number, startSlot: number) => {
    const palette = getPaletteById(schedule.paletteId);
    const id = `cell-${dayIndex}-${subRow}-${startSlot}-${Date.now()}`;
    const newCell: RoutineCell = {
      id,
      dayIndex,
      subRow,
      rowSpan: 1,
      startSlot,
      colSpan: 1,
      courseCode: 'NEW 101',
      courseTitle: 'Course Title',
      room: '1A01',
      teacherShort: '',
      bgColor: palette.colors[schedule.cells.length % palette.colors.length],
      icon: 'none',
    };
    commitSchedule((prev) => ({
      ...prev,
      cells: [...prev.cells, newCell],
      updatedAt: Date.now(),
    }));
    setSelectedCellId(id);
    setInspectorTarget('cell');
    setMobileInspectorOpen(true);
  };

  const handleUpdateCell = (cellId: string, patch: Partial<RoutineCell>) => {
    setSchedule((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => (c.id === cellId ? { ...c, ...patch } : c)),
      updatedAt: Date.now(),
    }));
  };

  const handleAddCustomIcon = (icon: CustomCellIcon, assignToCellId?: string) => {
    setCustomIcons((prev) => [...prev, icon]);
    if (assignToCellId) {
      commitSchedule((prev) => ({
        ...prev,
        cells: prev.cells.map((c) =>
          c.id === assignToCellId
            ? { ...c, icon: 'none', customIconId: icon.id }
            : c
        ),
        updatedAt: Date.now(),
      }));
    }
    showNotice(`Added custom icon "${icon.name}"`);
  };

  const handleRemoveCustomIcon = (iconId: string) => {
    setCustomIcons((prev) => prev.filter((ci) => ci.id !== iconId));
    setSchedule((prev) => ({
      ...prev,
      cells: prev.cells.map((c) =>
        c.customIconId === iconId ? { ...c, customIconId: undefined } : c
      ),
      updatedAt: Date.now(),
    }));
  };

  const handleApplyColorToCourse = (courseCode: string, color: string) => {
    commitSchedule((prev) => applyColorToCourse(prev, courseCode, color));
    showNotice(`Updated color for all ${courseCode} classes`);
  };

  const handleMoveOrSwapCell = (
    sourceCellId: string,
    targetDayIndex: number,
    targetSubRow: number,
    targetSlot: number,
    targetCellId?: string
  ) => {
    commitSchedule((prev) =>
      moveOrSwapCell(
        prev,
        sourceCellId,
        targetDayIndex,
        targetSubRow,
        targetSlot,
        targetCellId
      )
    );
  };

  const handleMergeRight = (cellId: string) => {
    commitSchedule((prev) => mergeCellRight(prev, cellId));
  };

  const handleShrinkRight = (cellId: string) => {
    commitSchedule((prev) => shrinkCellRight(prev, cellId));
  };

  const handleSplitHorizontal = (cellId: string) => {
    commitSchedule((prev) => splitCellHorizontally(prev, cellId).schedule);
  };

  const handleSplitVertical = (cellId: string) => {
    const res = splitCellVertically(schedule, cellId);
    if (res.schedule === schedule) return;
    setHistory((h) => [...h.slice(-24), schedule]);
    setSchedule(res.schedule);
    if (res.newCellId) {
      setSelectedCellId(res.newCellId);
    }
  };

  const handleMergeVertical = (cellId: string, direction: 'up' | 'down') => {
    commitSchedule((prev) => mergeCellVertically(prev, cellId, direction));
  };

  const handleDeleteCell = (cellId: string) => {
    commitSchedule((prev) => deleteCell(prev, cellId));
    setSelectedCellId(null);
    setInspectorTarget('header');
  };

  const handleUpdateHeader = (patch: Partial<RoutineHeader>) => {
    setSchedule((prev) => ({
      ...prev,
      header: { ...prev.header, ...patch },
      updatedAt: Date.now(),
    }));
  };

  const handleUpdateScheduleFields = (patch: Partial<RoutineSchedule>) => {
    setSchedule((prev) => ({
      ...prev,
      ...patch,
      updatedAt: Date.now(),
    }));
  };

  const handleApplyPalette = (paletteId: string) => {
    commitSchedule((prev) => applyColorPalette(prev, paletteId));
    const p = getPaletteById(paletteId);
    showNotice(`Applied ${p.name} palette`);
  };

  const handleExtractedSchedule = (raw: RawExtractedSchedule) => {
    const normalized = normalizeExtractedSchedule(
      raw,
      schedule.paletteId,
      schedule.mode,
      schedule.sheetTheme
    );
    commitSchedule(() => normalized);
    setSelectedCellId(null);
    setInspectorTarget('header');
    showNotice(`Extracted ${normalized.cells.length} classes cleanly`);
  };

  const handleLoadSample = () => {
    commitSchedule(() => ({
      ...DEFAULT_ROUTINE,
      mode: schedule.mode,
      sheetTheme: schedule.sheetTheme,
      updatedAt: Date.now(),
    }));
    setSelectedCellId(null);
    setInspectorTarget('header');
    showNotice('Loaded AUST 4.1-D sample routine');
  };

  const handleStartBlank = () => {
    commitSchedule(() => ({
      ...createBlankRoutine(),
      mode: schedule.mode,
      sheetTheme: schedule.sheetTheme,
    }));
    setSelectedCellId(null);
    setInspectorTarget('header');
    showNotice('Started blank timetable');
  };

  const handleRenameDay = (dayIndex: number, newLabel: string) => {
    setSchedule((prev) => renameDay(prev, dayIndex, newLabel));
  };

  const handleAddDay = (label?: string) => {
    commitSchedule((prev) => addDayRow(prev, label));
    showNotice(label ? `Added ${label} row` : 'Added day row');
  };

  const handleRemoveDay = (dayIndex: number) => {
    const removedLabel = schedule.days[dayIndex];
    commitSchedule((prev) => removeDayRow(prev, dayIndex));
    setSelectedCellId(null);
    if (removedLabel) showNotice(`Removed ${removedLabel} row`);
  };

  const handleMoveDay = (dayIndex: number, direction: 'up' | 'down') => {
    commitSchedule((prev) => moveDayRow(prev, dayIndex, direction));
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-1 sm:gap-4 px-2 sm:px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Zone 1: Brand wordmark + See Features minimal button */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink-0">
          <span className="text-[12.5px] sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
            RoutinePro by THP
          </span>
          <button
            type="button"
            onClick={() => setFeaturesModalOpen(true)}
            aria-label="See features"
            title="See Features"
            className="inline-flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
          >
            <ListChecks className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="hidden md:inline">See Features</span>
          </button>
        </div>

        {/* Zone 2: Minimal tactile workspace action buttons */}
        <nav
          aria-label="Workspace actions"
          className="flex items-center gap-1 sm:gap-2 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            aria-label="Upload routine"
            title="Upload Routine (PDF or Image)"
            className="inline-flex items-center gap-1.5 p-1 sm:px-3 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Upload Routine</span>
          </button>

          <button
            type="button"
            onClick={handleStartBlank}
            aria-label="Start blank grid"
            title="Start Blank Grid"
            className="inline-flex items-center gap-1.5 p-1 sm:px-3 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
          >
            <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Blank Grid</span>
          </button>

          <button
            type="button"
            onClick={handleSelectHeader}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Edit Logo, Header & Sheet</span>
            <span className="lg:hidden">Header</span>
          </button>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            className="inline-flex items-center gap-1.5 p-1 sm:px-3 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
            <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileInspectorOpen((v) => !v)}
            aria-label="Toggle editor panel"
            title="Edit panel"
            className="lg:hidden inline-flex items-center gap-1 p-1 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Edit</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold bg-slate-900 text-white dark:bg-teal-600 dark:text-white hover:bg-slate-800 dark:hover:bg-teal-500 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Secondary Studio Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Simple vs Detailed Mode Segmented Control */}
          <div
            role="group"
            aria-label="Schedule display mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
          >
            <button
              type="button"
              aria-pressed={schedule.mode === 'simple'}
              onClick={() => handleUpdateScheduleFields({ mode: 'simple' })}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                schedule.mode === 'simple'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              aria-pressed={schedule.mode === 'detailed'}
              onClick={() => handleUpdateScheduleFields({ mode: 'detailed' })}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                schedule.mode === 'detailed'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Detailed (Teachers)
            </button>
          </div>

          {/* Palette Selector */}
          <div className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />
            <select
              aria-label="Color palette"
              value={schedule.paletteId}
              onChange={(e) => handleApplyPalette(e.target.value)}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
            >
              {COLOR_PALETTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Global Font Selector */}
          <select
            aria-label="Sheet font family"
            value={schedule.globalFont}
            onChange={(e) =>
              handleUpdateScheduleFields({
                globalFont: e.target.value as FontFamilyId,
              })
            }
            className="hidden md:block rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          {/* Global Font Size Stepper & Picker (7px–22px) */}
          <div className="hidden md:inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 overflow-hidden">
            <button
              type="button"
              aria-label="Decrease sheet font size"
              onClick={() =>
                handleUpdateScheduleFields({
                  globalFontSize: Math.max(MIN_FONT_SIZE, schedule.globalFontSize - 1),
                })
              }
              className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Minus className="w-3 h-3" />
            </button>
            <select
              aria-label="Sheet font size"
              value={schedule.globalFontSize}
              onChange={(e) =>
                handleUpdateScheduleFields({
                  globalFontSize: Number(e.target.value),
                })
              }
              className="bg-transparent px-1 py-1 text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {FONT_SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz} className="bg-white dark:bg-slate-800">
                  {sz}px
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Increase sheet font size"
              onClick={() =>
                handleUpdateScheduleFields({
                  globalFontSize: Math.min(MAX_FONT_SIZE, schedule.globalFontSize + 1),
                })
              }
              className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          {/* Sheet Surface Theme */}
          <div
            role="group"
            aria-label="Routine sheet background"
            className="hidden xl:inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
          >
            <button
              type="button"
              aria-pressed={schedule.sheetTheme === 'paper'}
              onClick={() => handleUpdateScheduleFields({ sheetTheme: 'paper' })}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                schedule.sheetTheme === 'paper'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Paper
            </button>
            <button
              type="button"
              aria-pressed={schedule.sheetTheme === 'dark'}
              onClick={() => handleUpdateScheduleFields({ sheetTheme: 'dark' })}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                schedule.sheetTheme === 'dark'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Dark Sheet
            </button>
          </div>

          {/* Undo & Load Sample */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            aria-label="Undo last change"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            aria-label="Load sample routine"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap"
          >
            <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
            <span>Load Sample</span>
          </button>
        </div>

        {/* Quiet unboxed metadata on far right */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {statusNotice ? (
            <span className="text-teal-700 dark:text-teal-400 font-medium">
              {statusNotice}
            </span>
          ) : (
            <>
              <span>Drag cells to reorder</span>
              <span aria-hidden="true">·</span>
              <span>Auto-saved locally</span>
            </>
          )}
        </div>
      </div>

      {/* Main Studio Body: Center Canvas + Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <main className="flex-1 overflow-auto studio-scroll p-4 md:p-6 lg:p-7 bg-slate-100/80 dark:bg-slate-950">
          <RoutineSheet
            schedule={schedule}
            selectedCellId={selectedCellId}
            inspectorTarget={inspectorTarget}
            customLogoUrl={customLogoUrl}
            customIcons={customIcons}
            onSelectCell={handleSelectCell}
            onSelectHeader={handleSelectHeader}
            onRenameDay={handleRenameDay}
            onCreateCellAt={handleCreateCellAt}
            onMoveOrSwapCell={handleMoveOrSwapCell}
          />
        </main>

        {/* Desktop Persistent Inspector */}
        <div className="hidden lg:block w-[320px] xl:w-[340px] shrink-0 border-l border-slate-200 dark:border-slate-800 h-full overflow-hidden">
          <CellInspector
            schedule={schedule}
            selectedCell={selectedCell}
            inspectorTarget={inspectorTarget}
            customLogoUrl={customLogoUrl}
            customIcons={customIcons}
            hasCopiedCell={Boolean(copiedCell)}
            onUpdateCell={handleUpdateCell}
            onApplyColorToCourse={handleApplyColorToCourse}
            onCopyCell={handleCopyCell}
            onPasteCell={handlePasteCell}
            onDuplicateCell={handleDuplicateCell}
            onMergeRight={handleMergeRight}
            onShrinkRight={handleShrinkRight}
            onSplitHorizontal={handleSplitHorizontal}
            onSplitVertical={handleSplitVertical}
            onMergeVertical={handleMergeVertical}
            onDeleteCell={handleDeleteCell}
            onUpdateHeader={handleUpdateHeader}
            onUpdateScheduleFields={handleUpdateScheduleFields}
            onUploadLogo={setCustomLogoUrl}
            onAddCustomIcon={handleAddCustomIcon}
            onRemoveCustomIcon={handleRemoveCustomIcon}
            onRenameDay={handleRenameDay}
            onAddDay={handleAddDay}
            onRemoveDay={handleRemoveDay}
            onMoveDay={handleMoveDay}
          />
        </div>

        {/* Mobile Inspector Slide-Over */}
        {mobileInspectorOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 flex justify-end bg-slate-950/50"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileInspectorOpen(false);
            }}
          >
            <div className="w-full max-w-[340px] h-full shadow-2xl">
              <CellInspector
                schedule={schedule}
                selectedCell={selectedCell}
                inspectorTarget={inspectorTarget}
                customLogoUrl={customLogoUrl}
                customIcons={customIcons}
                hasCopiedCell={Boolean(copiedCell)}
                onCloseMobile={() => setMobileInspectorOpen(false)}
                onUpdateCell={handleUpdateCell}
                onApplyColorToCourse={handleApplyColorToCourse}
                onCopyCell={handleCopyCell}
                onPasteCell={handlePasteCell}
                onDuplicateCell={handleDuplicateCell}
                onMergeRight={handleMergeRight}
                onShrinkRight={handleShrinkRight}
                onSplitHorizontal={handleSplitHorizontal}
                onSplitVertical={handleSplitVertical}
                onMergeVertical={handleMergeVertical}
                onDeleteCell={handleDeleteCell}
                onUpdateHeader={handleUpdateHeader}
                onUpdateScheduleFields={handleUpdateScheduleFields}
                onUploadLogo={setCustomLogoUrl}
                onAddCustomIcon={handleAddCustomIcon}
                onRemoveCustomIcon={handleRemoveCustomIcon}
                onRenameDay={handleRenameDay}
                onAddDay={handleAddDay}
                onRemoveDay={handleRemoveDay}
                onMoveDay={handleMoveDay}
              />
            </div>
          </div>
        )}
      </div>

      {/* Studio Footer with Attribution & Configurable Social Handles */}
      <StudioFooter />

      {/* Modals */}
      <UploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onExtracted={handleExtractedSchedule}
        onLoadSample={handleLoadSample}
        onStartBlank={handleStartBlank}
      />

      <ExportModal
        open={exportModalOpen}
        schedule={schedule}
        customLogoUrl={customLogoUrl}
        customIcons={customIcons}
        onClose={() => setExportModalOpen(false)}
      />

      <FeaturesModal
        open={featuresModalOpen}
        onClose={() => setFeaturesModalOpen(false)}
      />
    </div>
  );
}
