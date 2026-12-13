import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bold,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Columns2,
  Copy,
  CopyPlus,
  ImagePlus,
  Italic,
  Link2,
  Merge,
  Minus,
  Plus,
  Rows2,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import {
  FONT_FAMILIES,
  FONT_SIZE_OPTIONS,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  SWATCH_COLORS,
} from '../data/palettes';
import {
  CellIconId,
  CellTextAlign,
  CourseLegendItem,
  CustomCellIcon,
  FontFamilyId,
  RoutineCell,
  RoutineHeader,
  RoutineSchedule,
} from '../types/routine';
import { canMergeVertically, sanitizeHyperlink } from '../utils/routineLogic';
import { CELL_ICON_OPTIONS, CellTechnicalIcon } from './CellIcons';

interface CellInspectorProps {
  schedule: RoutineSchedule;
  selectedCell: RoutineCell | null;
  inspectorTarget: 'cell' | 'header';
  customLogoUrl: string | null;
  customIcons: CustomCellIcon[];
  hasCopiedCell: boolean;
  onCloseMobile?: () => void;
  onUpdateCell: (cellId: string, patch: Partial<RoutineCell>) => void;
  onApplyColorToCourse: (courseCode: string, color: string) => void;
  onCopyCell: (cellId: string) => void;
  onPasteCell: (cellId: string) => void;
  onDuplicateCell: (cellId: string) => void;
  onMergeRight: (cellId: string) => void;
  onShrinkRight: (cellId: string) => void;
  onSplitHorizontal: (cellId: string) => void;
  onSplitVertical: (cellId: string) => void;
  onMergeVertical: (cellId: string, direction: 'up' | 'down') => void;
  onDeleteCell: (cellId: string) => void;
  onUpdateHeader: (patch: Partial<RoutineHeader>) => void;
  onUpdateScheduleFields: (patch: Partial<RoutineSchedule>) => void;
  onUploadLogo: (dataUrl: string | null) => void;
  onAddCustomIcon: (icon: CustomCellIcon, assignToCellId?: string) => void;
  onRemoveCustomIcon: (iconId: string) => void;
  onRenameDay: (dayIndex: number, newLabel: string) => void;
  onAddDay: (label?: string) => void;
  onRemoveDay: (dayIndex: number) => void;
  onMoveDay: (dayIndex: number, direction: 'up' | 'down') => void;
}

const MAX_CUSTOM_ICON_BYTES = 1024 * 1024; // 1 MB

export const CellInspector: React.FC<CellInspectorProps> = ({
  schedule,
  selectedCell,
  inspectorTarget,
  customLogoUrl,
  customIcons,
  hasCopiedCell,
  onCloseMobile,
  onUpdateCell,
  onApplyColorToCourse,
  onCopyCell,
  onPasteCell,
  onDuplicateCell,
  onMergeRight,
  onShrinkRight,
  onSplitHorizontal,
  onSplitVertical,
  onMergeVertical,
  onDeleteCell,
  onUpdateHeader,
  onUpdateScheduleFields,
  onUploadLogo,
  onAddCustomIcon,
  onRemoveCustomIcon,
  onRenameDay,
  onAddDay,
  onRemoveDay,
  onMoveDay,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const customIconInputRef = useRef<HTMLInputElement>(null);
  const [iconUploadError, setIconUploadError] = useState<string | null>(null);

  const handleCustomIconFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowedType =
      file.type === 'image/svg+xml' ||
      file.type === 'image/png' ||
      lowerName.endsWith('.svg') ||
      lowerName.endsWith('.png');

    if (!isAllowedType) {
      setIconUploadError('Please upload an SVG or PNG icon file.');
      return;
    }

    if (file.size > MAX_CUSTOM_ICON_BYTES) {
      setIconUploadError('Icon file must be 1 MB or smaller.');
      return;
    }

    setIconUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const cleanName =
          file.name.replace(/\.(svg|png)$/i, '').trim().slice(0, 18) || 'Custom';
        const newIcon: CustomCellIcon = {
          id: `custom-icon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          dataUrl: reader.result,
        };
        onAddCustomIcon(newIcon, selectedCell?.id);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateLegendRow = (index: number, patch: Partial<CourseLegendItem>) => {
    const next = schedule.courseLegend.map((row, i) =>
      i === index ? { ...row, ...patch } : row
    );
    onUpdateScheduleFields({ courseLegend: next });
  };

  const addLegendRow = () => {
    onUpdateScheduleFields({
      courseLegend: [
        ...schedule.courseLegend,
        {
          courseCode: 'EEE 0000',
          courseTitle: 'Course Name',
          creditHour: '3.0',
          section: 'A',
          teacherName: 'Instructor Name',
        },
      ],
    });
  };

  const removeLegendRow = (index: number) => {
    onUpdateScheduleFields({
      courseLegend: schedule.courseLegend.filter((_, i) => i !== index),
    });
  };

  const updateTimeSlot = (index: number, value: string) => {
    const next = [...schedule.timeSlots];
    next[index] = value;
    onUpdateScheduleFields({ timeSlots: next });
  };

  const addTimeSlot = () => {
    onUpdateScheduleFields({
      timeSlots: [...schedule.timeSlots, '06:00 PM - 06:50 PM'],
    });
  };

  const removeLastTimeSlot = () => {
    if (schedule.timeSlots.length <= 2) return;
    const maxSlot = schedule.timeSlots.length - 2;
    onUpdateScheduleFields({
      timeSlots: schedule.timeSlots.slice(0, -1),
      cells: schedule.cells
        .filter((c) => c.startSlot <= maxSlot)
        .map((c) => ({
          ...c,
          colSpan: Math.min(c.colSpan, maxSlot - c.startSlot + 1),
        })),
    });
  };

  const inputBase =
    'w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600 transition-colors';
  const labelBase =
    'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1';

  // MODE A: Cell Editor
  if (inspectorTarget === 'cell' && selectedCell) {
    const rawLink = selectedCell.hyperlink ?? '';
    const linkInvalid = rawLink.trim().length > 0 && !sanitizeHyperlink(rawLink);
    const currentFontSize = selectedCell.style?.fontSize ?? schedule.globalFontSize;
    const currentTextAlign: CellTextAlign = selectedCell.style?.textAlign ?? 'center';
    const canMergeRight =
      selectedCell.startSlot + selectedCell.colSpan < schedule.timeSlots.length;
    const canMergeUp = canMergeVertically(schedule, selectedCell.id, 'up');
    const canMergeDown = canMergeVertically(schedule, selectedCell.id, 'down');

    return (
      <aside
        aria-label="Class cell inspector"
        className="w-full h-full flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Edit Class Cell
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {schedule.days[selectedCell.dayIndex]} · Slot {selectedCell.startSlot + 1}
              {selectedCell.colSpan > 1
                ? `–${selectedCell.startSlot + selectedCell.colSpan}`
                : ''}
            </p>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close inspector"
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
          {/* Course Text Content */}
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="cell-course-code" className={labelBase}>
                  Course Code
                </label>
                <input
                  id="cell-course-code"
                  type="text"
                  value={selectedCell.courseCode}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { courseCode: e.target.value })
                  }
                  placeholder="EEE 4331"
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="cell-section-tag" className={labelBase}>
                  Group / Tag
                </label>
                <input
                  id="cell-section-tag"
                  type="text"
                  value={selectedCell.sectionTag ?? ''}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { sectionTag: e.target.value })
                  }
                  placeholder="(D1)"
                  className={inputBase}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cell-course-title" className={labelBase}>
                Course Title
              </label>
              <input
                id="cell-course-title"
                type="text"
                value={selectedCell.courseTitle}
                onChange={(e) =>
                  onUpdateCell(selectedCell.id, { courseTitle: e.target.value })
                }
                placeholder="VLSI I"
                className={inputBase}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="cell-room" className={labelBase}>
                  Room
                </label>
                <input
                  id="cell-room"
                  type="text"
                  value={selectedCell.room}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { room: e.target.value })
                  }
                  placeholder="8A07"
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="cell-teacher" className={labelBase}>
                  Teacher (Detailed)
                </label>
                <input
                  id="cell-teacher"
                  type="text"
                  value={selectedCell.teacherShort ?? ''}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { teacherShort: e.target.value })
                  }
                  placeholder="MID"
                  className={inputBase}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cell-note" className={labelBase}>
                Extra Text / Note
              </label>
              <input
                id="cell-note"
                type="text"
                value={selectedCell.customNote ?? ''}
                onChange={(e) =>
                  onUpdateCell(selectedCell.id, { customNote: e.target.value })
                }
                placeholder="Optional subtitle or reminder"
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="cell-hyperlink" className={labelBase}>
                Hyperlink (URL)
              </label>
              <div className="relative">
                <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  id="cell-hyperlink"
                  type="url"
                  value={rawLink}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { hyperlink: e.target.value })
                  }
                  placeholder="https://classroom.google.com/..."
                  className={`${inputBase} pl-8`}
                />
              </div>
              {linkInvalid && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                  Enter a valid http:// or https:// web address.
                </p>
              )}
            </div>
          </section>

          {/* Merge, Split & Layout */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Merge & Split Layout
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canMergeRight}
                onClick={() => onMergeRight(selectedCell.id)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Merge className="w-3.5 h-3.5" />
                Merge Right
              </button>
              <button
                type="button"
                disabled={selectedCell.colSpan <= 1}
                onClick={() => onShrinkRight(selectedCell.id)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Minus className="w-3.5 h-3.5" />
                Shrink Slot
              </button>
              <button
                type="button"
                disabled={selectedCell.colSpan <= 1}
                onClick={() => onSplitHorizontal(selectedCell.id)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Columns2 className="w-3.5 h-3.5" />
                Split Slots
              </button>
              <button
                type="button"
                onClick={() => onSplitVertical(selectedCell.id)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Rows2 className="w-3.5 h-3.5" />
                Split Parallel
              </button>
              <button
                type="button"
                disabled={!canMergeUp}
                onClick={() => onMergeVertical(selectedCell.id, 'up')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ArrowUpFromLine className="w-3.5 h-3.5" />
                Merge Up
              </button>
              <button
                type="button"
                disabled={!canMergeDown}
                onClick={() => onMergeVertical(selectedCell.id, 'down')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                Merge Down
              </button>
            </div>

            {/* Copy, Paste & Duplicate */}
            <div className="pt-1.5 space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  title="Copy cell (Ctrl+C)"
                  aria-label="Copy cell (Ctrl+C)"
                  onClick={() => onCopyCell(selectedCell.id)}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  disabled={!hasCopiedCell}
                  title="Paste copied cell (Ctrl+V)"
                  aria-label="Paste copied cell (Ctrl+V)"
                  onClick={() => onPasteCell(selectedCell.id)}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
                  <span>Paste</span>
                </button>
                <button
                  type="button"
                  title="Duplicate cell (Ctrl+D)"
                  aria-label="Duplicate cell (Ctrl+D)"
                  onClick={() => onDuplicateCell(selectedCell.id)}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <CopyPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Duplicate</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Shortcuts: Ctrl+C copy · Ctrl+V paste · Ctrl+D duplicate
              </p>
            </div>
          </section>

          {/* Typography, Formatting & Text Alignment */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Text Formatting & Alignment
            </h3>

            <div className="flex items-center gap-1.5">
              {/* Bold, Italic, Underline */}
              <button
                type="button"
                aria-label="Toggle bold"
                aria-pressed={selectedCell.style?.bold !== false}
                onClick={() =>
                  onUpdateCell(selectedCell.id, {
                    style: {
                      ...selectedCell.style,
                      bold: selectedCell.style?.bold === false ? true : false,
                    },
                  })
                }
                className={`p-2 rounded-md border transition-colors ${
                  selectedCell.style?.bold !== false
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Toggle italic"
                aria-pressed={Boolean(selectedCell.style?.italic)}
                onClick={() =>
                  onUpdateCell(selectedCell.id, {
                    style: {
                      ...selectedCell.style,
                      italic: !selectedCell.style?.italic,
                    },
                  })
                }
                className={`p-2 rounded-md border transition-colors ${
                  selectedCell.style?.italic
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Toggle underline"
                aria-pressed={Boolean(selectedCell.style?.underline)}
                onClick={() =>
                  onUpdateCell(selectedCell.id, {
                    style: {
                      ...selectedCell.style,
                      underline: !selectedCell.style?.underline,
                    },
                  })
                }
                className={`p-2 rounded-md border transition-colors ${
                  selectedCell.style?.underline
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Underline className="w-3.5 h-3.5" />
              </button>

              <div
                className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 shrink-0"
                aria-hidden="true"
              />

              {/* Text Alignment: Left, Center, Right */}
              <div
                role="group"
                aria-label="Text alignment"
                className="flex items-center gap-1"
              >
                {(
                  [
                    { id: 'left', label: 'Align text left', Icon: AlignLeft },
                    { id: 'center', label: 'Align text center', Icon: AlignCenter },
                    { id: 'right', label: 'Align text right', Icon: AlignRight },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = currentTextAlign === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-label={label}
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateCell(selectedCell.id, {
                          style: { ...selectedCell.style, textAlign: id },
                        })
                      }
                      className={`p-2 rounded-md border transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Font Size (7–22px)
              </span>
              <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden bg-white dark:bg-slate-800/80">
                <button
                  type="button"
                  aria-label="Decrease cell font size"
                  onClick={() =>
                    onUpdateCell(selectedCell.id, {
                      style: {
                        ...selectedCell.style,
                        fontSize: Math.max(MIN_FONT_SIZE, currentFontSize - 1),
                      },
                    })
                  }
                  className="px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <select
                  aria-label="Cell font size"
                  value={currentFontSize}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, {
                      style: {
                        ...selectedCell.style,
                        fontSize: Number(e.target.value),
                      },
                    })
                  }
                  className="bg-transparent px-1.5 py-1 text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                >
                  {FONT_SIZE_OPTIONS.map((sz) => (
                    <option key={sz} value={sz} className="bg-white dark:bg-slate-800">
                      {sz}px
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Increase cell font size"
                  onClick={() =>
                    onUpdateCell(selectedCell.id, {
                      style: {
                        ...selectedCell.style,
                        fontSize: Math.min(MAX_FONT_SIZE, currentFontSize + 1),
                      },
                    })
                  }
                  className="px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end">
              <div className="col-span-2">
                <label htmlFor="cell-font-family" className={labelBase}>
                  Cell Font
                </label>
                <select
                  id="cell-font-family"
                  value={selectedCell.style?.fontFamily ?? ''}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, {
                      style: {
                        ...selectedCell.style,
                        fontFamily: (e.target.value || undefined) as FontFamilyId | undefined,
                      },
                    })
                  }
                  className={inputBase}
                >
                  <option value="">Inherit sheet ({schedule.globalFont})</option>
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cell-text-color" className={labelBase}>
                  Text
                </label>
                <input
                  id="cell-text-color"
                  type="color"
                  value={selectedCell.style?.textColor ?? '#0F172A'}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, {
                      style: { ...selectedCell.style, textColor: e.target.value },
                    })
                  }
                  className="w-full h-[34px] rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0.5"
                />
              </div>
            </div>
          </section>

          {/* Cell & Course Color */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cell Color
              </h3>
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
                <span>Custom</span>
                <input
                  type="color"
                  aria-label="Custom cell background color"
                  value={selectedCell.bgColor}
                  onChange={(e) =>
                    onUpdateCell(selectedCell.id, { bgColor: e.target.value })
                  }
                  className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-8 gap-1.5">
              {SWATCH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Set cell color ${hex}`}
                  onClick={() => onUpdateCell(selectedCell.id, { bgColor: hex })}
                  style={{ backgroundColor: hex }}
                  className={`h-6 rounded border transition-transform hover:scale-105 ${
                    selectedCell.bgColor.toUpperCase() === hex.toUpperCase()
                      ? 'border-teal-600 ring-2 ring-teal-600/40'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                />
              ))}
            </div>

            {selectedCell.courseCode.trim() && (
              <button
                type="button"
                onClick={() =>
                  onApplyColorToCourse(selectedCell.courseCode, selectedCell.bgColor)
                }
                className="w-full py-1.5 px-3 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Apply this color to all {selectedCell.courseCode}
              </button>
            )}
          </section>

          {/* Cell Icon Picker */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cell Icon
              </h3>
              <button
                type="button"
                onClick={() => customIconInputRef.current?.click()}
                aria-label="Add custom SVG or PNG icon"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Add Icon</span>
              </button>
              <input
                ref={customIconInputRef}
                type="file"
                accept=".svg,.png,image/svg+xml,image/png"
                onChange={handleCustomIconFileChange}
                className="hidden"
              />
            </div>

            {iconUploadError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {iconUploadError}
              </p>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {CELL_ICON_OPTIONS.map((opt) => {
                const active =
                  !selectedCell.customIconId && (selectedCell.icon ?? 'none') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-label={`Set icon ${opt.label}`}
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateCell(selectedCell.id, {
                        icon: opt.id as CellIconId,
                        customIconId: undefined,
                      })
                    }
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md border text-[11px] transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.id === 'none' ? (
                      <span className="h-4 flex items-center text-xs">—</span>
                    ) : (
                      <CellTechnicalIcon id={opt.id} className="w-4 h-4" />
                    )}
                    <span className="truncate max-w-full">{opt.label}</span>
                  </button>
                );
              })}

              {customIcons.map((ci) => {
                const active = selectedCell.customIconId === ci.id;
                return (
                  <div key={ci.id} className="relative group">
                    <button
                      type="button"
                      aria-label={`Set custom icon ${ci.name}`}
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateCell(selectedCell.id, {
                          icon: 'none',
                          customIconId: ci.id,
                        })
                      }
                      className={`w-full flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md border text-[11px] transition-colors ${
                        active
                          ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <img
                        src={ci.dataUrl}
                        alt=""
                        className="w-4 h-4 object-contain"
                      />
                      <span className="truncate max-w-full">{ci.name}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove custom icon ${ci.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCustomIcon(ci.id);
                      }}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Upload SVG or PNG icons (max 1 MB). Custom icons stay in session memory only.
            </p>
          </section>

          {/* Delete */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onDeleteCell(selectedCell.id)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Class Cell
            </button>
          </section>
        </div>
      </aside>
    );
  }

  // MODE B: Header, Institution Logo, Time Slots & Course Legend Settings
  return (
    <aside
      aria-label="Routine header and sheet settings"
      className="w-full h-full flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Header, Logo & Sheet
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any class cell on the grid to edit it
          </p>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close settings panel"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
        {/* Institution Logo */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Institution Logo
          </h3>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoFileChange}
            className="hidden"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {customLogoUrl ? 'Replace Logo' : 'Upload Logo'}
            </button>
            {customLogoUrl && (
              <button
                type="button"
                onClick={() => onUploadLogo(null)}
                className="py-2 px-3 rounded-md text-xs font-medium text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                Remove
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={schedule.header.showDefaultCrest}
              onChange={(e) =>
                onUpdateHeader({ showDefaultCrest: e.target.checked })
              }
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            Show default emblem when no logo uploaded
          </label>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Uploaded logos stay in session memory only and are not stored in browser storage.
          </p>
        </section>

        {/* Institution Headings */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Document Title & Header
          </h3>

          <div>
            <label htmlFor="header-institution" className={labelBase}>
              Institution Name
            </label>
            <input
              id="header-institution"
              type="text"
              value={schedule.header.institutionName}
              onChange={(e) =>
                onUpdateHeader({ institutionName: e.target.value })
              }
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="header-department" className={labelBase}>
              Department
            </label>
            <input
              id="header-department"
              type="text"
              value={schedule.header.departmentName}
              onChange={(e) =>
                onUpdateHeader({ departmentName: e.target.value })
              }
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="header-semester" className={labelBase}>
              Semester / Section Line
            </label>
            <input
              id="header-semester"
              type="text"
              value={schedule.header.semesterSubtitle}
              onChange={(e) =>
                onUpdateHeader({ semesterSubtitle: e.target.value })
              }
              className={inputBase}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="header-corner-code" className={labelBase}>
                Corner Tag
              </label>
              <input
                id="header-corner-code"
                type="text"
                value={schedule.header.cornerCode}
                onChange={(e) => onUpdateHeader({ cornerCode: e.target.value })}
                placeholder="4.1 D"
                className={inputBase}
              />
            </div>
            <div>
              <label htmlFor="header-corner-sub" className={labelBase}>
                Corner Sub-tag
              </label>
              <input
                id="header-corner-sub"
                type="text"
                value={schedule.header.cornerSub}
                onChange={(e) => onUpdateHeader({ cornerSub: e.target.value })}
                placeholder="ALL"
                className={inputBase}
              />
            </div>
          </div>

          <div>
            <label htmlFor="header-footnote" className={labelBase}>
              Bottom Note (Optional)
            </label>
            <input
              id="header-footnote"
              type="text"
              value={schedule.header.footnote ?? ''}
              onChange={(e) => onUpdateHeader({ footnote: e.target.value })}
              placeholder="e.g. Effective from Spring 2026"
              className={inputBase}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label htmlFor="color-dept" className={labelBase}>
                Dept Color
              </label>
              <input
                id="color-dept"
                type="color"
                value={schedule.header.departmentColor}
                onChange={(e) =>
                  onUpdateHeader({ departmentColor: e.target.value })
                }
                className="w-full h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="color-sub" className={labelBase}>
                Title Accent
              </label>
              <input
                id="color-sub"
                type="color"
                value={schedule.header.subtitleColor}
                onChange={(e) =>
                  onUpdateHeader({ subtitleColor: e.target.value })
                }
                className="w-full h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="color-room" className={labelBase}>
                Room Accent
              </label>
              <input
                id="color-room"
                type="color"
                value={schedule.roomHighlightColor}
                onChange={(e) =>
                  onUpdateScheduleFields({ roomHighlightColor: e.target.value })
                }
                className="w-full h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
            </div>
          </div>
        </section>

        {/* Detailed Mode Legend Toggle & Quick Editor */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Course & Teacher Legend
            </h3>
            <button
              type="button"
              onClick={addLegendRow}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              + Add Row
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={schedule.showLegendInDetailed}
              onChange={(e) =>
                onUpdateScheduleFields({ showLegendInDetailed: e.target.checked })
              }
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            Show teacher table below grid in Detailed mode
          </label>

          {schedule.mode === 'detailed' && schedule.courseLegend.length > 0 && (
            <div className="space-y-2 max-h-48 overflow-y-auto studio-scroll pr-1">
              {schedule.courseLegend.map((item, idx) => (
                <div
                  key={`${item.courseCode}-${idx}`}
                  className="p-2 rounded-md border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={`Legend course code ${idx + 1}`}
                      value={item.courseCode}
                      onChange={(e) =>
                        updateLegendRow(idx, { courseCode: e.target.value })
                      }
                      className="w-24 text-xs font-semibold bg-transparent border-b border-slate-200 dark:border-slate-700 focus:outline-none focus:border-teal-600 py-0.5"
                    />
                    <input
                      type="text"
                      aria-label={`Legend course title ${idx + 1}`}
                      value={item.courseTitle}
                      onChange={(e) =>
                        updateLegendRow(idx, { courseTitle: e.target.value })
                      }
                      className="flex-1 min-w-0 text-xs bg-transparent border-b border-slate-200 dark:border-slate-700 focus:outline-none focus:border-teal-600 py-0.5"
                    />
                    <button
                      type="button"
                      aria-label={`Remove legend row ${item.courseCode}`}
                      onClick={() => removeLegendRow(idx)}
                      className="text-slate-400 hover:text-red-500 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    aria-label={`Legend teacher ${idx + 1}`}
                    value={item.teacherName}
                    onChange={(e) =>
                      updateLegendRow(idx, { teacherName: e.target.value })
                    }
                    placeholder="Course teacher full name"
                    className="w-full text-xs text-slate-600 dark:text-slate-400 bg-transparent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Days Row Manager */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Days Row ({schedule.days.length})
            </h3>
            <div className="flex items-center gap-2">
              {(['FRI', 'SAT', 'SUN'] as const)
                .filter(
                  (quickDay) =>
                    !schedule.days.some(
                      (d) => d.trim().toUpperCase().slice(0, 3) === quickDay
                    )
                )
                .slice(0, 2)
                .map((quickDay) => (
                  <button
                    key={quickDay}
                    type="button"
                    onClick={() => onAddDay(quickDay)}
                    disabled={schedule.days.length >= 10}
                    className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 disabled:opacity-40"
                  >
                    + {quickDay}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => onAddDay()}
                disabled={schedule.days.length >= 10}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline disabled:opacity-40"
              >
                + Add Day
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Click any day label on the sheet or edit below to rename, reorder, or add days (e.g. FRI, SAT, SUN).
          </p>

          <div className="space-y-1.5 max-h-48 overflow-y-auto studio-scroll pr-1">
            {schedule.days.map((day, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono text-slate-400 w-4 text-right tabular-nums shrink-0">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  aria-label={`Day row ${idx + 1}`}
                  value={day}
                  onChange={(e) => onRenameDay(idx, e.target.value)}
                  className="flex-1 min-w-0 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-semibold uppercase tracking-wide focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => onMoveDay(idx, 'up')}
                  disabled={idx === 0}
                  aria-label={`Move ${day} up`}
                  title="Move day up"
                  className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveDay(idx, 'down')}
                  disabled={idx === schedule.days.length - 1}
                  aria-label={`Move ${day} down`}
                  title="Move day down"
                  className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveDay(idx)}
                  disabled={schedule.days.length <= 1}
                  aria-label={`Remove day ${day}`}
                  title="Remove day row"
                  className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Time Slots Manager */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Time Slots ({schedule.timeSlots.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={removeLastTimeSlot}
                disabled={schedule.timeSlots.length <= 2}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40"
              >
                - Remove
              </button>
              <button
                type="button"
                onClick={addTimeSlot}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                + Add
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-48 overflow-y-auto studio-scroll pr-1">
            {schedule.timeSlots.map((slot, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-400 w-5 text-right tabular-nums">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  aria-label={`Time slot ${idx + 1}`}
                  value={slot}
                  onChange={(e) => updateTimeSlot(idx, e.target.value)}
                  className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs tabular-nums focus:outline-none focus:border-teal-600"
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
