import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPageSummary {
  pageNumber: number;
  label: string;
}

export interface LoadedPdfSession {
  numPages: number;
  pages: PdfPageSummary[];
  renderPageToDataUrl: (pageNumber: number, scale?: number) => Promise<string>;
  dispose: () => void;
}

/**
 * Loads an uploaded PDF strictly in browser memory (never persisted to disk or localStorage),
 * detects section/semester headings per page so users can pick the exact page from multi-page
 * department routines, and renders the chosen page to PNG on demand.
 */
export async function loadPdfInMemory(file: File): Promise<LoadedPdfSession> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  const pages: PdfPageSummary[] = [];

  for (let i = 1; i <= numPages; i++) {
    let label = `Page ${i}`;
    try {
      const page = await pdfDoc.getPage(i);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ');

      const sectionMatch = strings.match(
        /(Year\s*:\s*\d+[^,\n]*,?\s*Semester\s*:\s*\d+[^)]*\)|Section\s+[A-Z0-9]+)/i
      );
      if (sectionMatch) {
        label = `Page ${i} — ${sectionMatch[0].trim()}`;
      } else if (strings.trim().length > 0) {
        const snippet = strings.trim().slice(0, 44);
        label = `Page ${i} — ${snippet}`;
      }
    } catch {
      label = `Page ${i}`;
    }
    pages.push({ pageNumber: i, label });
  }

  const renderPageToDataUrl = async (pageNumber: number, scale = 2.0): Promise<string> => {
    const clamped = Math.max(1, Math.min(numPages, pageNumber));
    const page = await pdfDoc.getPage(clamped);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas for PDF page rendering.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    return canvas.toDataURL('image/png');
  };

  const dispose = () => {
    void loadingTask.destroy();
  };

  return {
    numPages,
    pages,
    renderPageToDataUrl,
    dispose,
  };
}
