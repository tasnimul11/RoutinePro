import { jsPDF } from 'jspdf';
import {
  getCellIconDataUrl,
  getDefaultCrestSvgDataUrl,
} from '../components/CellIcons';
import {
  CustomCellIcon,
  ExportOptions,
  ExportOrientation,
  ExportPaperSize,
  RoutineCell,
  RoutineSchedule,
} from '../types/routine';
import { buildDayGrid, sanitizeHyperlink } from './routineLogic';

export interface PdfLinkAnnotation {
  cellId: string;
  url: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
}

export interface PaperDimensionsMm {
  width: number;
  height: number;
  label: string;
}

export const PAPER_SIZES_MM: Record<ExportPaperSize, PaperDimensionsMm> = {
  a4: { width: 297, height: 210, label: 'A4 (297 × 210 mm)' },
  letter: { width: 279.4, height: 215.9, label: 'US Letter (11 × 8.5 in)' },
  legal: { width: 355.6, height: 215.9, label: 'US Legal (14 × 8.5 in)' },
  a3: { width: 420, height: 297, label: 'A3 Poster (420 × 297 mm)' },
  hd169: { width: 338.67, height: 190.5, label: '16:9 HD Screen (1920 × 1080)' },
};

export function getPaperDimensions(
  paperSize: ExportPaperSize,
  orientation: ExportOrientation
): { widthMm: number; heightMm: number; widthPx: number; heightPx: number } {
  const base = PAPER_SIZES_MM[paperSize] ?? PAPER_SIZES_MM.a4;
  const widthMm = orientation === 'landscape' ? Math.max(base.width, base.height) : Math.min(base.width, base.height);
  const heightMm = orientation === 'landscape' ? Math.min(base.width, base.height) : Math.max(base.width, base.height);

  // High-DPI pixel dimensions (~210–250 DPI crisp output)
  const pxPerMm = paperSize === 'hd169' ? 7.56 : 8.4;
  return {
    widthMm,
    heightMm,
    widthPx: Math.round(widthMm * pxPerMm),
    heightPx: Math.round(heightMm * pxPerMm),
  };
}

interface ExportLayoutMetrics {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  padX: number;
  padTop: number;
  padBottom: number;
  contentW: number;
  headerHeight: number;
  showLegend: boolean;
  gridTop: number;
  footerReserve: number;
  legendReserve: number;
  gridHeight: number;
  numSlots: number;
  dayColW: number;
  slotColW: number;
  timeHeaderH: number;
  dayHeights: number[];
}

function computeExportLayout(
  schedule: RoutineSchedule,
  options: ExportOptions
): ExportLayoutMetrics {
  const { widthMm, heightMm, widthPx, heightPx } = getPaperDimensions(
    options.paperSize,
    options.orientation
  );
  const padX = Math.round(widthPx * 0.024);
  const padTop = Math.round(heightPx * 0.022);
  const padBottom = Math.round(heightPx * 0.028);
  const contentW = widthPx - padX * 2;
  const headerHeight = Math.round(heightPx * 0.115);

  const showLegend =
    options.includeLegend &&
    schedule.mode === 'detailed' &&
    schedule.courseLegend.length > 0;

  const gridTop = padTop + headerHeight + Math.round(heightPx * 0.01);
  const footerReserve = Math.round(heightPx * 0.032);
  const legendReserve = showLegend
    ? Math.min(
        Math.round(heightPx * 0.26),
        Math.round(heightPx * 0.05) +
          schedule.courseLegend.length * Math.round(heightPx * 0.024)
      )
    : 0;
  const gridHeight = heightPx - gridTop - padBottom - footerReserve - legendReserve;

  const numSlots = Math.max(1, schedule.timeSlots.length);
  const dayColW = Math.round(contentW * 0.082);
  const slotColW = (contentW - dayColW) / numSlots;
  const timeHeaderH = Math.round(Math.min(gridHeight * 0.11, heightPx * 0.068));

  const bodyH = gridHeight - timeHeaderH;
  const dayWeights = schedule.days.map((_, d) =>
    Math.max(1, schedule.daySubRows[d] ?? 1) > 1 ? 1.28 : 1
  );
  const totalWeight = Math.max(
    1,
    dayWeights.reduce((acc, w) => acc + w, 0)
  );
  const dayHeights = dayWeights.map((w) => (bodyH * w) / totalWeight);

  return {
    widthMm,
    heightMm,
    widthPx,
    heightPx,
    padX,
    padTop,
    padBottom,
    contentW,
    headerHeight,
    showLegend,
    gridTop,
    footerReserve,
    legendReserve,
    gridHeight,
    numSlots,
    dayColW,
    slotColW,
    timeHeaderH,
    dayHeights,
  };
}

/**
 * Computes exact PDF millimeter link annotation rectangles for every cell that
 * carries a valid http(s) hyperlink, using the exact same layout metrics as the
 * canvas renderer.
 */
export function computeExportPdfLinks(
  schedule: RoutineSchedule,
  options: ExportOptions
): PdfLinkAnnotation[] {
  const layout = computeExportLayout(schedule, options);
  const {
    widthMm,
    heightMm,
    widthPx,
    heightPx,
    padX,
    gridTop,
    timeHeaderH,
    dayColW,
    slotColW,
    numSlots,
    dayHeights,
  } = layout;

  const links: PdfLinkAnnotation[] = [];
  let cursorY = gridTop + timeHeaderH;

  for (let d = 0; d < schedule.days.length; d++) {
    const dayH = dayHeights[d];
    const subRows = Math.max(1, schedule.daySubRows[d] ?? 1);
    const subRowH = dayH / subRows;
    const matrix = buildDayGrid(schedule, d);

    for (let sr = 0; sr < subRows; sr++) {
      for (let s = 0; s < numSlots; s++) {
        const entry = matrix[sr][s];
        if (entry.type !== 'cell') continue;
        const safeUrl = sanitizeHyperlink(entry.cell.hyperlink);
        if (!safeUrl) continue;

        const cellX = padX + dayColW + s * slotColW;
        const cellY = cursorY + sr * subRowH;
        const cellW = entry.colSpan * slotColW;
        const cellH = entry.rowSpan * subRowH;

        links.push({
          cellId: entry.cell.id,
          url: safeUrl,
          xMm: (cellX / widthPx) * widthMm,
          yMm: (cellY / heightPx) * heightMm,
          wMm: (cellW / widthPx) * widthMm,
          hMm: (cellH / heightPx) * heightMm,
        });
      }
    }

    cursorY += dayH;
  }

  return links;
}

/**
 * Attaches clickable URI link annotations to a jsPDF instance.
 */
export function attachPdfHyperlinks(
  pdf: jsPDF,
  links: PdfLinkAnnotation[]
): void {
  for (const link of links) {
    pdf.link(link.xMm, link.yMm, link.wMm, link.hMm, { url: link.url });
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !current) {
      current = test;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawTextWithOptionalUnderline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  underline: boolean
) {
  ctx.fillText(text, x, y);
  if (underline) {
    const metrics = ctx.measureText(text);
    const width = metrics.width;
    let startX = x - width / 2;
    if (ctx.textAlign === 'left' || ctx.textAlign === 'start') {
      startX = x;
    } else if (ctx.textAlign === 'right' || ctx.textAlign === 'end') {
      startX = x - width;
    }
    ctx.save();
    ctx.beginPath();
    ctx.lineWidth = Math.max(1.5, parseFloat(ctx.font) * 0.07 || 1.5);
    ctx.strokeStyle = String(ctx.fillStyle);
    ctx.moveTo(startX, y + 3);
    ctx.lineTo(startX + width, y + 3);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Renders the complete routine document onto a high-DPI HTMLCanvasElement,
 * including institution logo, styled grid, icons, optional teacher legend,
 * and the subtle "THP" watermark strictly at the bottom-right corner.
 */
export async function renderRoutineToCanvas(
  schedule: RoutineSchedule,
  options: ExportOptions,
  customLogoDataUrl: string | null,
  customIcons: CustomCellIcon[] = []
): Promise<HTMLCanvasElement> {
  const layout = computeExportLayout(schedule, options);
  const {
    widthPx,
    heightPx,
    padX,
    padTop,
    padBottom,
    contentW,
    headerHeight,
    showLegend,
    gridTop,
    legendReserve,
    gridHeight,
    numSlots,
    dayColW,
    slotColW,
    timeHeaderH,
    dayHeights,
  } = layout;

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context for export.');
  }

  const isDark = schedule.sheetTheme === 'dark';
  const pageBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#475569' : '#111827';
  const primaryText = isDark ? '#F8FAFC' : '#0F172A';
  const mutedText = isDark ? '#94A3B8' : '#64748B';
  const headerCellBg = isDark ? '#1E293B' : '#FFFFFF';
  const emptyCellBg = isDark ? '#0F172A' : '#FFFFFF';

  // Background fill
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, widthPx, heightPx);

  const fontStack = `"${schedule.globalFont}", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;

  // 1. Draw Institution Header
  const logoSize = Math.round(headerHeight * 0.78);

  let logoImg: HTMLImageElement | null = null;
  if (customLogoDataUrl) {
    logoImg = await loadImage(customLogoDataUrl);
  } else if (schedule.header.showDefaultCrest) {
    logoImg = await loadImage(
      getDefaultCrestSvgDataUrl(schedule.header.departmentColor || '#16A34A')
    );
  }

  // Measure header title to align logo neatly right to the left of centered institution titles
  const instFontSize = Math.round(Math.min(widthPx * 0.0185, headerHeight * 0.24));
  const deptFontSize = Math.round(instFontSize * 0.86);
  const subFontSize = Math.round(instFontSize * 0.86);

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${instFontSize}px ${fontStack}`;
  const instW = ctx.measureText(schedule.header.institutionName).width;
  ctx.font = `700 ${deptFontSize}px ${fontStack}`;
  const deptW = ctx.measureText(schedule.header.departmentName).width;
  const maxHeaderTextW = Math.max(instW, deptW);

  const centerX = widthPx / 2;
  const textBlockLeft = centerX - maxHeaderTextW / 2;

  if (logoImg) {
    const aspect = logoImg.width / Math.max(1, logoImg.height);
    const drawH = logoSize;
    const drawW = Math.min(logoSize * 1.4, drawH * aspect);
    const logoX = Math.max(padX, textBlockLeft - drawW - Math.round(widthPx * 0.014));
    const logoY = padTop + (headerHeight - drawH) / 2;
    ctx.drawImage(logoImg, logoX, logoY, drawW, drawH);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = primaryText;
  ctx.font = `800 ${instFontSize}px ${fontStack}`;
  ctx.fillText(schedule.header.institutionName, centerX, padTop + headerHeight * 0.25);

  ctx.fillStyle = schedule.header.departmentColor || '#16A34A';
  ctx.font = `700 ${deptFontSize}px ${fontStack}`;
  ctx.fillText(schedule.header.departmentName, centerX, padTop + headerHeight * 0.54);

  ctx.fillStyle = schedule.header.subtitleColor || '#DC2626';
  ctx.font = `700 ${subFontSize}px ${fontStack}`;
  ctx.fillText(schedule.header.semesterSubtitle, centerX, padTop + headerHeight * 0.83);

  // Corner badge (e.g., "4.1 D" / "ALL")
  if (schedule.header.cornerCode || schedule.header.cornerSub) {
    const cornerX = widthPx - padX - Math.round(widthPx * 0.01);
    ctx.textAlign = 'right';
    if (schedule.header.cornerCode) {
      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : '#D1D5DB';
      ctx.font = `800 ${Math.round(headerHeight * 0.5)}px ${fontStack}`;
      ctx.fillText(schedule.header.cornerCode, cornerX, padTop + headerHeight * 0.36);
    }
    if (schedule.header.cornerSub) {
      ctx.fillStyle = schedule.header.subtitleColor || '#DC2626';
      ctx.font = `800 ${Math.round(headerHeight * 0.26)}px ${fontStack}`;
      ctx.fillText(schedule.header.cornerSub, cornerX - Math.round(widthPx * 0.025), padTop + headerHeight * 0.78);
    }
  }

  // 2. Grid vs Optional Legend dimensions already computed via computeExportLayout()

  // Preload any used cell icons (built-in and session custom SVG/PNG icons)
  const customIconMap = new Map(customIcons.map((ci) => [ci.id, ci]));
  const iconImageCache = new Map<string, HTMLImageElement | null>();
  for (const cell of schedule.cells) {
    if (cell.customIconId && customIconMap.has(cell.customIconId)) {
      const cacheKey = `custom:${cell.customIconId}`;
      if (!iconImageCache.has(cacheKey)) {
        const ci = customIconMap.get(cell.customIconId)!;
        iconImageCache.set(cacheKey, await loadImage(ci.dataUrl));
      }
      continue;
    }
    if (cell.icon && cell.icon !== 'none') {
      const cellIsDarkFill = getRelativeLuminance(cell.bgColor) < 0.35;
      const iconInk = cell.style?.textColor || (cellIsDarkFill ? '#F8FAFC' : '#0F172A');
      const cacheKey = `${cell.icon}:${iconInk}`;
      if (!iconImageCache.has(cacheKey)) {
        const dataUrl = getCellIconDataUrl(cell.icon, iconInk);
        iconImageCache.set(cacheKey, dataUrl ? await loadImage(dataUrl) : null);
      }
    }
  }

  // Draw Time Header row
  const lineW = Math.max(2, Math.round(widthPx * 0.0012));
  ctx.lineWidth = lineW;
  ctx.strokeStyle = borderColor;

  ctx.fillStyle = headerCellBg;
  ctx.fillRect(padX, gridTop, contentW, timeHeaderH);

  // Corner cell: "Time ->" / "Day v"
  const thFont = Math.round(Math.min(slotColW * 0.145, timeHeaderH * 0.25));
  ctx.fillStyle = primaryText;
  ctx.textAlign = 'center';
  ctx.font = `700 ${thFont}px ${fontStack}`;
  ctx.fillText('Time →', padX + dayColW / 2, gridTop + timeHeaderH * 0.33);
  ctx.fillText('Day ↓', padX + dayColW / 2, gridTop + timeHeaderH * 0.70);

  // Time slots
  for (let s = 0; s < numSlots; s++) {
    const x = padX + dayColW + s * slotColW;
    const rawSlot = schedule.timeSlots[s] || '';
    const parts = rawSlot.split(/\s*-\s*/);
    ctx.fillStyle = primaryText;
    ctx.font = `700 ${Math.round(thFont * 0.94)}px ${fontStack}`;
    if (parts.length >= 2) {
      ctx.fillText(`${parts[0].trim()} -`, x + slotColW / 2, gridTop + timeHeaderH * 0.34);
      ctx.fillText(parts[1].trim(), x + slotColW / 2, gridTop + timeHeaderH * 0.69);
    } else {
      ctx.fillText(rawSlot, x + slotColW / 2, gridTop + timeHeaderH * 0.52);
    }
  }

  // Draw each day's rows and cells
  let cursorY = gridTop + timeHeaderH;

  for (let d = 0; d < schedule.days.length; d++) {
    const dayH = dayHeights[d];
    const subRows = Math.max(1, schedule.daySubRows[d] ?? 1);
    const subRowH = dayH / subRows;

    // Day label cell
    ctx.fillStyle = headerCellBg;
    ctx.fillRect(padX, cursorY, dayColW, dayH);
    ctx.strokeStyle = borderColor;
    ctx.strokeRect(padX, cursorY, dayColW, dayH);

    ctx.fillStyle = primaryText;
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.round(Math.min(dayColW * 0.23, dayH * 0.24))}px ${fontStack}`;
    ctx.fillText(schedule.days[d], padX + dayColW / 2, cursorY + dayH / 2);

    const matrix = buildDayGrid(schedule, d);

    for (let sr = 0; sr < subRows; sr++) {
      for (let s = 0; s < numSlots; s++) {
        const entry = matrix[sr][s];
        if (entry.type === 'covered') continue;

        const cellX = padX + dayColW + s * slotColW;
        const cellY = cursorY + sr * subRowH;

        if (entry.type === 'empty') {
          const emptyH = entry.rowSpan * subRowH;
          ctx.fillStyle = emptyCellBg;
          ctx.fillRect(cellX, cellY, slotColW, emptyH);
          ctx.strokeStyle = borderColor;
          ctx.strokeRect(cellX, cellY, slotColW, emptyH);
          continue;
        }

        const cell: RoutineCell = entry.cell;
        const cellW = entry.colSpan * slotColW;
        const cellH = entry.rowSpan * subRowH;

        // Determine cell background (adapt white cells softly in dark sheet theme)
        let fillHex = cell.bgColor || '#FFFFFF';
        if (isDark && fillHex.toUpperCase() === '#FFFFFF') {
          fillHex = '#1E293B';
        }
        ctx.fillStyle = fillHex;
        ctx.fillRect(cellX, cellY, cellW, cellH);
        ctx.strokeStyle = borderColor;
        ctx.strokeRect(cellX, cellY, cellW, cellH);

        // Cell typography
        const cellIsDarkFill = getRelativeLuminance(fillHex) < 0.35;
        const inkColor = cell.style?.textColor || (cellIsDarkFill ? '#F8FAFC' : '#0F172A');
        const roomColor = cellIsDarkFill ? '#FCA5A5' : schedule.roomHighlightColor || '#DC2626';

        const cellFontFamily = cell.style?.fontFamily
          ? `"${cell.style.fontFamily}", ${fontStack}`
          : fontStack;
        const sizeScale = (cell.style?.fontSize ?? schedule.globalFontSize) / 13;
        const baseCellFont = Math.round(
          Math.min(cellH * (entry.rowSpan === 1 && subRows > 1 ? 0.19 : 0.16), slotColW * 0.165) *
            sizeScale
        );
        const fontPx = Math.max(8, Math.min(48, baseCellFont));
        const fontStylePrefix = `${cell.style?.italic ? 'italic ' : ''}${
          cell.style?.bold === false ? '500' : '700'
        }`;

        const hasCustomIcon = Boolean(
          cell.customIconId && customIconMap.has(cell.customIconId)
        );
        const hasIcon =
          hasCustomIcon || Boolean(cell.icon && cell.icon !== 'none');
        const iconDrawSize = hasIcon ? Math.round(Math.min(cellH * 0.42, fontPx * 2.1, 52)) : 0;
        const innerPad = Math.round(slotColW * 0.08);
        const textMaxW = Math.max(
          40,
          cellW - innerPad * 2 - (hasIcon && entry.colSpan >= 2 ? iconDrawSize + 16 : 0)
        );

        // Compose lines
        const headerLine = [cell.courseCode, cell.sectionTag].filter(Boolean).join(' ');
        const lines: { text: string; color: string; weight: string; size: number; underline: boolean }[] = [];

        ctx.font = `${fontStylePrefix} ${fontPx}px ${cellFontFamily}`;
        if (headerLine) {
          for (const l of wrapTextLines(ctx, headerLine, textMaxW)) {
            lines.push({
              text: l,
              color: inkColor,
              weight: fontStylePrefix,
              size: fontPx,
              underline: Boolean(cell.style?.underline),
            });
          }
        }
        if (cell.courseTitle) {
          for (const l of wrapTextLines(ctx, cell.courseTitle, textMaxW)) {
            lines.push({
              text: l,
              color: inkColor,
              weight: fontStylePrefix,
              size: Math.round(fontPx * 0.94),
              underline: Boolean(cell.style?.underline),
            });
          }
        }
        if (schedule.mode === 'detailed' && cell.teacherShort) {
          lines.push({
            text: `(${cell.teacherShort})`,
            color: cellIsDarkFill ? '#CBD5E1' : '#334155',
            weight: `${cell.style?.italic ? 'italic ' : ''}600`,
            size: Math.round(fontPx * 0.82),
            underline: false,
          });
        }
        if (cell.customNote) {
          lines.push({
            text: cell.customNote,
            color: cellIsDarkFill ? '#CBD5E1' : '#475569',
            weight: 'italic 500',
            size: Math.round(fontPx * 0.78),
            underline: false,
          });
        }
        if (cell.room) {
          lines.push({
            text: `[${cell.room}]`,
            color: roomColor,
            weight: '700',
            size: Math.round(fontPx * 0.94),
            underline: false,
          });
        }

        const rawLineGap = Math.round(fontPx * 1.26);
        const rawTotalTextH = lines.length * rawLineGap;
        const maxAllowedH = Math.max(20, cellH - 14);
        const fitRatio =
          rawTotalTextH > maxAllowedH ? Math.max(0.64, maxAllowedH / rawTotalTextH) : 1;
        const lineGap = rawLineGap * fitRatio;
        const totalTextH = lines.length * lineGap;
        const cellTextAlign = cell.style?.textAlign ?? 'center';
        const textAreaLeft = cellX + innerPad;
        const textAreaRight =
          cellX +
          cellW -
          innerPad -
          (hasIcon && entry.colSpan >= 2 ? iconDrawSize + 12 : 0);
        const textAnchorX =
          cellTextAlign === 'left'
            ? textAreaLeft
            : cellTextAlign === 'right'
              ? textAreaRight
              : (textAreaLeft + textAreaRight) / 2;
        let lineY = cellY + (cellH - totalTextH) / 2 + lineGap * 0.54;

        ctx.save();
        ctx.beginPath();
        ctx.rect(cellX + 2, cellY + 2, cellW - 4, cellH - 4);
        ctx.clip();

        ctx.textAlign = cellTextAlign;
        for (const item of lines) {
          const fittedSize = Math.max(7, Math.round(item.size * fitRatio));
          ctx.fillStyle = item.color;
          ctx.font = `${item.weight} ${fittedSize}px ${cellFontFamily}`;
          drawTextWithOptionalUnderline(ctx, item.text, textAnchorX, lineY, item.underline);
          lineY += lineGap;
        }

        if (hasIcon) {
          const cacheKey = hasCustomIcon
            ? `custom:${cell.customIconId}`
            : `${cell.icon}:${inkColor}`;
          const iconImg = iconImageCache.get(cacheKey);
          if (iconImg) {
            const aspect = iconImg.width / Math.max(1, iconImg.height);
            let drawW = iconDrawSize;
            let drawH = iconDrawSize;
            if (aspect > 1) {
              drawH = iconDrawSize / aspect;
            } else if (aspect < 1) {
              drawW = iconDrawSize * aspect;
            }
            const iconX =
              entry.colSpan >= 2
                ? cellX + cellW - drawW - Math.round(slotColW * 0.14)
                : cellX + cellW - drawW - 6;
            const iconY = cellY + (cellH - drawH) / 2;
            ctx.drawImage(iconImg, iconX, iconY, drawW, drawH);
          }
        }

        // Subtle top-right external-link indicator when cell has a valid hyperlink
        if (sanitizeHyperlink(cell.hyperlink)) {
          const indicatorSize = Math.max(10, Math.round(Math.min(cellW, cellH) * 0.11));
          const ix = cellX + cellW - indicatorSize - 7;
          const iy = cellY + 7;
          ctx.save();
          ctx.strokeStyle = inkColor;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = Math.max(1.4, indicatorSize * 0.13);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ix + indicatorSize * 0.35, iy);
          ctx.lineTo(ix + indicatorSize, iy);
          ctx.lineTo(ix + indicatorSize, iy + indicatorSize * 0.65);
          ctx.moveTo(ix + indicatorSize, iy);
          ctx.lineTo(ix + indicatorSize * 0.2, iy + indicatorSize * 0.8);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }
    }

    cursorY += dayH;
  }

  // Outer crisp border around full timetable
  ctx.lineWidth = lineW * 1.25;
  ctx.strokeStyle = borderColor;
  ctx.strokeRect(padX, gridTop, contentW, gridHeight);
  // Header divider lines
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(padX, gridTop + timeHeaderH);
  ctx.lineTo(padX + contentW, gridTop + timeHeaderH);
  for (let s = 0; s <= numSlots; s++) {
    const x = padX + dayColW + s * slotColW;
    ctx.moveTo(x, gridTop);
    ctx.lineTo(x, gridTop + timeHeaderH);
  }
  ctx.stroke();

  // 3. Optional Detailed Mode Course & Teacher Legend Table
  if (showLegend) {
    const legTop = gridTop + gridHeight + Math.round(heightPx * 0.015);
    const legW = Math.round(contentW * 0.86);
    const legX = padX + Math.round((contentW - legW) / 2);
    const rowCount = schedule.courseLegend.length + 1;
    const legRowH = Math.min(
      Math.round(heightPx * 0.025),
      Math.floor((legendReserve - Math.round(heightPx * 0.018)) / rowCount)
    );
    const colWidths = [legW * 0.13, legW * 0.30, legW * 0.09, legW * 0.13, legW * 0.35];
    const headers = ['Course No', 'Course Title', 'Credit', 'Section', 'Course Teacher'];
    const legFontPx = Math.max(12, Math.round(legRowH * 0.48));

    ctx.lineWidth = Math.max(1.2, lineW * 0.75);
    ctx.strokeStyle = borderColor;

    // Header row
    let cx = legX;
    ctx.fillStyle = isDark ? '#1E293B' : '#F8FAFC';
    ctx.fillRect(legX, legTop, legW, legRowH);
    ctx.fillStyle = primaryText;
    ctx.font = `700 ${legFontPx}px ${fontStack}`;
    ctx.textAlign = 'left';
    headers.forEach((h, i) => {
      ctx.strokeRect(cx, legTop, colWidths[i], legRowH);
      ctx.fillText(h, cx + 10, legTop + legRowH / 2);
      cx += colWidths[i];
    });

    // Legend rows
    schedule.courseLegend.forEach((item, rIdx) => {
      const ry = legTop + (rIdx + 1) * legRowH;
      let rx = legX;
      const vals = [
        item.courseCode,
        item.courseTitle,
        item.creditHour || '',
        item.section || '',
        item.teacherName,
      ];
      ctx.fillStyle = pageBg;
      ctx.fillRect(legX, ry, legW, legRowH);
      ctx.fillStyle = primaryText;
      ctx.font = `500 ${legFontPx}px ${fontStack}`;

      vals.forEach((val, i) => {
        ctx.strokeRect(rx, ry, colWidths[i], legRowH);
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 6, ry + 1, colWidths[i] - 12, legRowH - 2);
        ctx.clip();
        ctx.fillText(val, rx + 10, ry + legRowH / 2);
        ctx.restore();
        rx += colWidths[i];
      });
    });
  }

  // 4. Optional User Footnote (bottom-left)
  if (schedule.header.footnote && schedule.header.footnote.trim()) {
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedText;
    ctx.font = `500 ${Math.round(heightPx * 0.013)}px ${fontStack}`;
    ctx.fillText(
      schedule.header.footnote.trim(),
      padX,
      heightPx - Math.round(padBottom * 0.55)
    );
  }

  // 5. Required Small Watermark strictly containing only "THP" at bottom-right
  const watermarkText = 'THP';
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.32)' : 'rgba(148, 163, 184, 0.45)';
  ctx.font = `800 ${Math.round(Math.min(widthPx * 0.017, heightPx * 0.025))}px ${fontStack}`;
  ctx.fillText(watermarkText, widthPx - padX, heightPx - Math.round(padBottom * 0.35));
  ctx.restore();

  return canvas;
}

export async function exportRoutineDocument(
  schedule: RoutineSchedule,
  options: ExportOptions,
  customLogoDataUrl: string | null,
  customIcons: CustomCellIcon[] = []
): Promise<void> {
  const canvas = await renderRoutineToCanvas(
    schedule,
    options,
    customLogoDataUrl,
    customIcons
  );
  const safeBaseName =
    (schedule.header.cornerCode || schedule.header.semesterSubtitle || 'routine')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'routine';

  if (options.format === 'pdf') {
    const { widthMm, heightMm } = getPaperDimensions(
      options.paperSize,
      options.orientation
    );
    const pdf = new jsPDF({
      orientation: options.orientation,
      unit: 'mm',
      format: [widthMm, heightMm],
      compress: true,
    });
    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm, undefined, 'FAST');
    const pdfLinks = computeExportPdfLinks(schedule, options);
    attachPdfHyperlinks(pdf, pdfLinks);
    pdf.save(`${safeBaseName}-${options.paperSize}.pdf`);
    return;
  }

  const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = options.format === 'jpeg' ? 'jpg' : 'png';
  const dataUrl = canvas.toDataURL(mime, 0.96);

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${safeBaseName}-${options.paperSize}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
