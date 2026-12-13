import React, { useEffect, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import {
  CustomCellIcon,
  ExportFormat,
  ExportOptions,
  ExportOrientation,
  ExportPaperSize,
  RoutineSchedule,
} from '../types/routine';
import {
  exportRoutineDocument,
  PAPER_SIZES_MM,
  renderRoutineToCanvas,
} from '../utils/exporter';

interface ExportModalProps {
  open: boolean;
  schedule: RoutineSchedule;
  customLogoUrl: string | null;
  customIcons: CustomCellIcon[];
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  schedule,
  customLogoUrl,
  customIcons,
  onClose,
}) => {
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [paperSize, setPaperSize] = useState<ExportPaperSize>('a4');
  const [orientation, setOrientation] = useState<ExportOrientation>('landscape');
  const [includeLegend, setIncludeLegend] = useState<boolean>(
    schedule.mode === 'detailed' && schedule.showLegendInDetailed
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    setIncludeLegend(schedule.mode === 'detailed' && schedule.showLegendInDetailed);
  }, [schedule.mode, schedule.showLegendInDetailed, open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setIsRendering(true);

    const opts: ExportOptions = {
      format,
      paperSize,
      orientation,
      includeLegend,
      scale: 1,
      watermarkText: 'THP',
    };

    renderRoutineToCanvas(schedule, opts, customLogoUrl, customIcons)
      .then((canvas) => {
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL('image/png'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, schedule, customLogoUrl, customIcons, format, paperSize, orientation, includeLegend]);

  if (!open) return null;

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      await exportRoutineDocument(
        schedule,
        {
          format,
          paperSize,
          orientation,
          includeLegend,
          scale: 2,
          watermarkText: 'THP',
        },
        customLogoUrl,
        customIcons
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="export-modal-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              Export Routine
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              High-resolution print and share output with bottom THP watermark.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
          {/* Controls Column */}
          <div className="md:col-span-5 p-5 space-y-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                File Format
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['pdf', 'png', 'jpeg'] as ExportFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`py-2 px-2 rounded-md text-xs font-semibold uppercase border transition-colors ${
                      format === f
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f === 'jpeg' ? 'JPG' : f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="export-paper-size"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Page / Screen Size
              </label>
              <select
                id="export-paper-size"
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as ExportPaperSize)}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              >
                {(Object.keys(PAPER_SIZES_MM) as ExportPaperSize[]).map((sizeKey) => (
                  <option key={sizeKey} value={sizeKey}>
                    {PAPER_SIZES_MM[sizeKey].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Orientation
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['landscape', 'portrait'] as ExportOrientation[]).map((orient) => (
                  <button
                    key={orient}
                    type="button"
                    onClick={() => setOrientation(orient)}
                    className={`py-2 px-3 rounded-md text-xs font-medium capitalize border transition-colors ${
                      orientation === orient
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {orient}
                  </button>
                ))}
              </div>
            </div>

            {schedule.mode === 'detailed' && schedule.courseLegend.length > 0 && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLegend}
                  onChange={(e) => setIncludeLegend(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                Include Course & Teacher Legend
              </label>
            )}

            <div className="pt-2 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <p>
                Mode: <strong className="text-slate-700 dark:text-slate-200">{schedule.mode === 'simple' ? 'Simple (No Teachers)' : 'Detailed (With Teachers)'}</strong>
              </p>
              <p>
                Watermark: <strong className="text-slate-700 dark:text-slate-200">THP</strong> (bottom-right)
              </p>
              {format === 'pdf' && (
                <p>
                  Links: <strong className="text-slate-700 dark:text-slate-200">Clickable in PDF</strong>
                </p>
              )}
            </div>
          </div>

          {/* Live Preview Column */}
          <div className="md:col-span-7 p-5 bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center min-h-[280px]">
            {isRendering ? (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating crisp preview...
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="Export document preview with THP watermark"
                className="max-h-[300px] w-auto rounded border border-slate-300 dark:border-slate-700 shadow-md object-contain"
              />
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExporting || isRendering}
            onClick={handleDownload}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Download {format === 'pdf' ? 'PDF' : format.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
};
