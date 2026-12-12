import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { LoadedPdfSession, loadPdfInMemory } from '../utils/pdfClient';
import {
  extractClipboardRoutineFile,
  RawExtractedSchedule,
} from '../utils/routineLogic';

interface UploadModalProps {
  open: boolean;
  initialFile?: File | null;
  onInitialFileConsumed?: () => void;
  onClose: () => void;
  onExtracted: (raw: RawExtractedSchedule) => void;
  onLoadSample: () => void;
  onStartBlank: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  initialFile,
  onInitialFileConsumed,
  onClose,
  onExtracted,
  onLoadSample,
  onStartBlank,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/png');
  const [pdfSession, setPdfSession] = useState<LoadedPdfSession | null>(null);
  const [selectedPage, setSelectedPage] = useState<number>(1);
  const [pageSearch, setPageSearch] = useState<string>('');
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      pdfSession?.dispose();
      setPdfSession(null);
      setFileName(null);
      setPreviewDataUrl(null);
      setErrorMessage(null);
      setPageSearch('');
      setSelectedPage(1);
    }
  }, [open]);

  useEffect(() => {
    if (!pdfSession) return;
    let cancelled = false;
    setIsRenderingPage(true);
    setErrorMessage(null);

    pdfSession
      .renderPageToDataUrl(selectedPage, 1.8)
      .then((url) => {
        if (!cancelled) {
          setPreviewDataUrl(url);
          setImageMimeType('image/png');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage('Could not render that PDF page preview.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsRenderingPage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pdfSession, selectedPage]);

  const processSelectedFile = async (file: File) => {
    setErrorMessage(null);
    pdfSession?.dispose();
    setPdfSession(null);
    setPreviewDataUrl(null);
    setFileName(file.name);

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (!isPdf && !isImage) {
      setErrorMessage('Please upload a PDF, PNG, JPEG, or WebP routine file.');
      setFileName(null);
      return;
    }

    if (isPdf) {
      setIsRenderingPage(true);
      try {
        const session = await loadPdfInMemory(file);
        setPdfSession(session);
        setSelectedPage(1);
      } catch {
        setErrorMessage(
          'Could not open this PDF in memory. Make sure the file is not password-protected.'
        );
        setFileName(null);
      } finally {
        setIsRenderingPage(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setImageMimeType(file.type || 'image/png');
      }
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  // Load any file pasted globally from the main workspace
  useEffect(() => {
    if (!open || !initialFile) return;
    void processSelectedFile(initialFile);
    onInitialFileConsumed?.();
  }, [open, initialFile]);

  // Support Ctrl+V / Cmd+V pasting an image or PDF directly while the upload modal is open
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = extractClipboardRoutineFile(e.clipboardData);
      if (file) {
        e.preventDefault();
        void processSelectedFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, pdfSession]);

  if (!open) return null;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleExtract = async () => {
    if (!previewDataUrl) return;
    setIsExtracting(true);
    setErrorMessage(null);

    try {
      let payloadDataUrl = previewDataUrl;
      if (pdfSession) {
        // Re-render at crisp high resolution strictly in memory for extraction
        payloadDataUrl = await pdfSession.renderPageToDataUrl(selectedPage, 2.2);
      }

      const selectedSummary = pdfSession?.pages.find(
        (p) => p.pageNumber === selectedPage
      )?.label;

      const extractBaseUrl = (
        import.meta.env.VITE_EXTRACT_API_URL as string | undefined
      )?.replace(/\/+$/, '');
      const extractEndpoint = extractBaseUrl
        ? `${extractBaseUrl}/api/extract`
        : '/api/extract';

      const response = await fetch(extractEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataBase64: payloadDataUrl,
          mimeType: imageMimeType,
          pageHint: selectedSummary || undefined,
        }),
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setErrorMessage(
          'AI auto-extraction requires the backend server (not available on static hosts like GitHub Pages unless VITE_EXTRACT_API_URL is configured). You can still build, edit, and export schedules manually using Blank Grid.'
        );
        return;
      }

      const data = await response.json();
      if (!response.ok || !data.schedule) {
        const details =
          typeof data.details === 'string' ? data.details : '';
      
        setErrorMessage(
          [data.error || 'Extraction failed', details]
            .filter(Boolean)
            .join(' — ')
        );
        return;
      }

      onExtracted(data.schedule as RawExtractedSchedule);
      // Immediately release in-memory PDF / image preview after extraction
      pdfSession?.dispose();
      setPdfSession(null);
      setPreviewDataUrl(null);
      onClose();
    } catch {
      setErrorMessage(
        'Could not reach the extraction API. If hosted statically on GitHub Pages, configure VITE_EXTRACT_API_URL or use Blank Grid to edit manually.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const filteredPages = pdfSession
    ? pdfSession.pages.filter((p) =>
        p.label.toLowerCase().includes(pageSearch.trim().toLowerCase())
      )
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExtracting) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="upload-modal-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              Upload Routine (PDF or Image)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Drop a university timetable PDF or screenshot to automatically build an editable schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExtracting}
            aria-label="Close upload dialog"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto studio-scroll">
          {/* Dropzone */}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processSelectedFile(f);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30'
                : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
            }`}
          >
            <Upload className="w-7 h-7 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {fileName
                ? fileName
                : 'Drag & drop, browse, or press Ctrl+V to paste a routine'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Supports multi-page PDFs, clipboard screenshots, PNG, JPG, and WebP
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 px-4 py-1.5 rounded-md text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 transition-opacity"
            >
              {fileName ? 'Choose Different File' : 'Browse Files'}
            </button>
          </div>

          {/* Multi-page PDF Selector */}
          {pdfSession && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="pdf-page-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Select PDF Page ({pdfSession.numPages} pages detected)
                </label>
                {pdfSession.numPages > 5 && (
                  <input
                    type="text"
                    value={pageSearch}
                    onChange={(e) => setPageSearch(e.target.value)}
                    placeholder="Filter e.g. Section D or Year 4"
                    aria-label="Filter PDF pages"
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs focus:outline-none focus:border-teal-600"
                  />
                )}
              </div>

              <select
                id="pdf-page-select"
                value={selectedPage}
                onChange={(e) => setSelectedPage(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              >
                {(filteredPages.length > 0 ? filteredPages : pdfSession.pages).map(
                  (p) => (
                    <option key={p.pageNumber} value={p.pageNumber}>
                      {p.label}
                    </option>
                  )
                )}
              </select>
            </div>
          )}

          {/* Live File Preview */}
          {(previewDataUrl || isRenderingPage) && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Session Preview {pdfSession ? `· Page ${selectedPage}` : ''}
                </span>
                <span>Not saved to disk</span>
              </div>
              {isRenderingPage ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Rendering PDF page...
                </div>
              ) : (
                previewDataUrl && (
                  <img
                    src={previewDataUrl}
                    alt="Uploaded routine preview"
                    className="max-h-56 w-auto mx-auto rounded border border-slate-200 dark:border-slate-800 object-contain"
                  />
                )
              )}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          {/* Privacy note */}
          <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <span>
              Privacy first: uploaded PDFs and images are processed strictly in volatile memory for this session and are never stored. Only your extracted editable grid is auto-saved in local storage.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => {
                onLoadSample();
                onClose();
              }}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            >
              Load AUST 4.1-D Sample
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                onStartBlank();
                onClose();
              }}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            >
              Start Blank Grid
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isExtracting}
              className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!previewDataUrl || isExtracting || isRenderingPage}
              onClick={handleExtract}
              className="flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isExtracting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isExtracting ? 'Extracting Schedule...' : 'Extract Schedule'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
