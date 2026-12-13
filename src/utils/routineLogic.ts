import { getPaletteById } from '../data/palettes';
import { DEFAULT_DAYS, DEFAULT_TIME_SLOTS } from '../data/defaultRoutine';
import {
  CellIconId,
  CourseLegendItem,
  RoutineCell,
  RoutineSchedule,
} from '../types/routine';

export const STORAGE_KEY = 'routinecraft_schedule_v1';

export type GridMatrixEntry =
  | { type: 'cell'; cell: RoutineCell; colSpan: number; rowSpan: number }
  | { type: 'empty'; dayIndex: number; subRow: number; startSlot: number; rowSpan: number }
  | { type: 'covered' };

/**
 * Validates and sanitizes user-entered URLs so only http:// and https:// links
 * can ever be rendered into href attributes.
 */
export function sanitizeHyperlink(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    // Allow users to type "example.com/syllabus" without protocol and normalize to https://
    if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(trimmed)) {
      try {
        const parsed = new URL(`https://${trimmed}`);
        return parsed.protocol === 'https:' ? parsed.toString() : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function normalizeCourseKey(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function suggestIconForCourse(courseCode: string, courseTitle: string, isLab?: boolean): CellIconId {
  if (!isLab && !/\blab\b/i.test(courseTitle)) {
    return 'none';
  }
  const combined = `${courseCode} ${courseTitle}`.toLowerCase();
  if (/(vlsi|micro|processor|digital|chip|embedded|ic\b)/.test(combined)) return 'cpu';
  if (/(comm|antenna|radio|signal|wireless|telecom|wave|rf\b)/.test(combined)) return 'radio';
  if (/(control|circuit|electronic|instrument|measurement|analog)/.test(combined)) return 'circuit';
  if (/(power|energy|machine|high voltage|grid|motor)/.test(combined)) return 'zap';
  if (/(chem|phys|material|bio|optics|photonics)/.test(combined)) return 'flask';
  if (/(prog|cse|software|code|numerical|simulation|computer|data|ai\b)/.test(combined)) return 'code';
  if (/(math|calc|stat|linear)/.test(combined)) return 'calculator';
  if (/(mech|cad|draw|workshop|fab|design)/.test(combined)) return 'wrench';
  return 'layers';
}

/**
 * Computes a collision-free 2D render matrix [subRow][slot] for a given day.
 */
export function buildDayGrid(schedule: RoutineSchedule, dayIndex: number): GridMatrixEntry[][] {
  const numSlots = schedule.timeSlots.length;
  const numSubRows = Math.max(1, schedule.daySubRows[dayIndex] ?? 1);

  const matrix: GridMatrixEntry[][] = Array.from({ length: numSubRows }, (_, sr) =>
    Array.from({ length: numSlots }, (_, slot) => ({
      type: 'empty' as const,
      dayIndex,
      subRow: sr,
      startSlot: slot,
      rowSpan: 1,
    }))
  );

  const dayCells = schedule.cells
    .filter((c) => c.dayIndex === dayIndex)
    .sort((a, b) => a.subRow - b.subRow || a.startSlot - b.startSlot);

  for (const cell of dayCells) {
    const startSr = Math.max(0, Math.min(numSubRows - 1, cell.subRow));
    const startSlot = Math.max(0, Math.min(numSlots - 1, cell.startSlot));
    const maxRowSpan = Math.max(1, Math.min(cell.rowSpan || 1, numSubRows - startSr));
    const maxColSpan = Math.max(1, Math.min(cell.colSpan || 1, numSlots - startSlot));

    // Verify anchor is free; otherwise skip duplicate overlap safely
    if (matrix[startSr][startSlot].type !== 'empty') {
      continue;
    }

    // Clamp colSpan/rowSpan so we never collide with an already placed cell
    let safeColSpan = 1;
    for (let c = 1; c < maxColSpan; c++) {
      if (matrix[startSr][startSlot + c].type === 'empty') {
        safeColSpan++;
      } else {
        break;
      }
    }

    let safeRowSpan = 1;
    for (let r = 1; r < maxRowSpan; r++) {
      let rowClear = true;
      for (let c = 0; c < safeColSpan; c++) {
        if (matrix[startSr + r][startSlot + c].type !== 'empty') {
          rowClear = false;
          break;
        }
      }
      if (rowClear) {
        safeRowSpan++;
      } else {
        break;
      }
    }

    matrix[startSr][startSlot] = {
      type: 'cell',
      cell,
      colSpan: safeColSpan,
      rowSpan: safeRowSpan,
    };

    for (let r = 0; r < safeRowSpan; r++) {
      for (let c = 0; c < safeColSpan; c++) {
        if (r === 0 && c === 0) continue;
        matrix[startSr + r][startSlot + c] = { type: 'covered' };
      }
    }
  }

  // Coalesce fully empty columns on multi-subrow days into single full-height empty cells
  if (numSubRows > 1) {
    for (let slot = 0; slot < numSlots; slot++) {
      let allEmpty = true;
      for (let sr = 0; sr < numSubRows; sr++) {
        if (matrix[sr][slot].type !== 'empty') {
          allEmpty = false;
          break;
        }
      }
      if (allEmpty) {
        matrix[0][slot] = {
          type: 'empty',
          dayIndex,
          subRow: 0,
          startSlot: slot,
          rowSpan: numSubRows,
        };
        for (let sr = 1; sr < numSubRows; sr++) {
          matrix[sr][slot] = { type: 'covered' };
        }
      }
    }
  }

  return matrix;
}

export function hasOverlap(
  schedule: RoutineSchedule,
  candidate: Pick<RoutineCell, 'dayIndex' | 'subRow' | 'rowSpan' | 'startSlot' | 'colSpan'>,
  ignoreCellId?: string
): boolean {
  const numSlots = schedule.timeSlots.length;
  const numSubRows = Math.max(1, schedule.daySubRows[candidate.dayIndex] ?? 1);

  if (
    candidate.dayIndex < 0 ||
    candidate.dayIndex >= schedule.days.length ||
    candidate.startSlot < 0 ||
    candidate.startSlot + candidate.colSpan > numSlots ||
    candidate.subRow < 0 ||
    candidate.subRow + candidate.rowSpan > numSubRows
  ) {
    return true;
  }

  for (const other of schedule.cells) {
    if (other.id === ignoreCellId) continue;
    if (other.dayIndex !== candidate.dayIndex) continue;

    const colOverlap =
      candidate.startSlot < other.startSlot + other.colSpan &&
      candidate.startSlot + candidate.colSpan > other.startSlot;
    const rowOverlap =
      candidate.subRow < other.subRow + other.rowSpan &&
      candidate.subRow + candidate.rowSpan > other.subRow;

    if (colOverlap && rowOverlap) {
      return true;
    }
  }

  return false;
}

/**
 * Cleanly moves a cell to an empty slot or swaps its content with a target cell
 * during drag-and-drop reorganization.
 */
export function moveOrSwapCell(
  schedule: RoutineSchedule,
  sourceCellId: string,
  targetDayIndex: number,
  targetSubRow: number,
  targetSlot: number,
  targetCellId?: string
): RoutineSchedule {
  const source = schedule.cells.find((c) => c.id === sourceCellId);
  if (!source) return schedule;

  if (targetCellId && targetCellId !== sourceCellId) {
    const target = schedule.cells.find((c) => c.id === targetCellId);
    if (!target) return schedule;

    // Swap payload attributes cleanly while keeping both grid geometries intact
    const swapFields = (a: RoutineCell, b: RoutineCell): RoutineCell => ({
      ...a,
      courseCode: b.courseCode,
      courseTitle: b.courseTitle,
      sectionTag: b.sectionTag,
      room: b.room,
      teacherShort: b.teacherShort,
      teacherFull: b.teacherFull,
      customNote: b.customNote,
      hyperlink: b.hyperlink,
      icon: b.icon,
      customIconId: b.customIconId,
      bgColor: b.bgColor,
      style: b.style,
      isLab: b.isLab,
    });

    return {
      ...schedule,
      cells: schedule.cells.map((c) => {
        if (c.id === source.id) return swapFields(source, target);
        if (c.id === target.id) return swapFields(target, source);
        return c;
      }),
      updatedAt: Date.now(),
    };
  }

  const targetDaySubRows = Math.max(1, schedule.daySubRows[targetDayIndex] ?? 1);
  const clampedSubRow = Math.max(0, Math.min(targetDaySubRows - 1, targetSubRow));
  const desiredRowSpan =
    targetDaySubRows === 1
      ? 1
      : Math.min(source.rowSpan, targetDaySubRows - clampedSubRow);

  // Try preserving colSpan first, then gracefully fit available space down to 1
  for (let trySpan = source.colSpan; trySpan >= 1; trySpan--) {
    const candidate = {
      dayIndex: targetDayIndex,
      subRow: clampedSubRow,
      rowSpan: desiredRowSpan,
      startSlot: targetSlot,
      colSpan: trySpan,
    };
    if (!hasOverlap(schedule, candidate, source.id)) {
      const updated: RoutineSchedule = {
        ...schedule,
        cells: schedule.cells.map((c) =>
          c.id === source.id ? { ...c, ...candidate } : c
        ),
        updatedAt: Date.now(),
      };
      return collapseUnusedSubRows(updated, source.dayIndex);
    }
  }

  return schedule;
}

/**
 * Expands a cell 1 slot to the right, or merges it with an immediately adjacent cell
 * sharing the same subRow and rowSpan.
 */
export function mergeCellRight(schedule: RoutineSchedule, cellId: string): RoutineSchedule {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell) return schedule;

  const rightSlot = cell.startSlot + cell.colSpan;
  if (rightSlot >= schedule.timeSlots.length) return schedule;

  const rightNeighbor = schedule.cells.find(
    (other) =>
      other.id !== cell.id &&
      other.dayIndex === cell.dayIndex &&
      other.startSlot === rightSlot &&
      other.subRow === cell.subRow &&
      other.rowSpan === cell.rowSpan
  );

  if (rightNeighbor) {
    const mergedTitle =
      cell.courseTitle === rightNeighbor.courseTitle || !rightNeighbor.courseTitle
        ? cell.courseTitle
        : `${cell.courseTitle} / ${rightNeighbor.courseTitle}`;

    return {
      ...schedule,
      cells: schedule.cells
        .filter((c) => c.id !== rightNeighbor.id)
        .map((c) =>
          c.id === cell.id
            ? {
                ...c,
                colSpan: c.colSpan + rightNeighbor.colSpan,
                courseTitle: mergedTitle,
              }
            : c
        ),
      updatedAt: Date.now(),
    };
  }

  const expanded = {
    dayIndex: cell.dayIndex,
    subRow: cell.subRow,
    rowSpan: cell.rowSpan,
    startSlot: cell.startSlot,
    colSpan: cell.colSpan + 1,
  };

  if (!hasOverlap(schedule, expanded, cell.id)) {
    return {
      ...schedule,
      cells: schedule.cells.map((c) =>
        c.id === cell.id ? { ...c, colSpan: c.colSpan + 1 } : c
      ),
      updatedAt: Date.now(),
    };
  }

  return schedule;
}

export function shrinkCellRight(schedule: RoutineSchedule, cellId: string): RoutineSchedule {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell || cell.colSpan <= 1) return schedule;

  return {
    ...schedule,
    cells: schedule.cells.map((c) =>
      c.id === cell.id ? { ...c, colSpan: c.colSpan - 1 } : c
    ),
    updatedAt: Date.now(),
  };
}

/**
 * Splits a horizontally spanning cell (colSpan > 1) into individual 1-slot cells.
 */
export function splitCellHorizontally(
  schedule: RoutineSchedule,
  cellId: string
): { schedule: RoutineSchedule; createdIds: string[] } {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell || cell.colSpan <= 1) {
    return { schedule, createdIds: [] };
  }

  const createdIds: string[] = [];
  const pieces: RoutineCell[] = [];

  for (let i = 0; i < cell.colSpan; i++) {
    const id = i === 0 ? cell.id : `${cell.id}-split-${i}-${Date.now()}`;
    if (i > 0) createdIds.push(id);
    pieces.push({
      ...cell,
      id,
      startSlot: cell.startSlot + i,
      colSpan: 1,
    });
  }

  const nextCells = schedule.cells.flatMap((c) => (c.id === cell.id ? pieces : [c]));
  return {
    schedule: {
      ...schedule,
      cells: nextCells,
      updatedAt: Date.now(),
    },
    createdIds,
  };
}

/**
 * Splits a cell vertically into two stacked parallel tracks (e.g. Lab Group D1 / D2).
 * Automatically adds a sub-row to the day if needed and stretches sibling cells on that day
 * so they remain full height.
 */
export function splitCellVertically(
  schedule: RoutineSchedule,
  cellId: string
): { schedule: RoutineSchedule; newCellId: string | null } {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell) return { schedule, newCellId: null };

  const currentSubRows = Math.max(1, schedule.daySubRows[cell.dayIndex] ?? 1);
  const newCellId = `${cell.id}-sub-${Date.now()}`;

  if (cell.rowSpan >= 2) {
    const topSpan = 1;
    const bottomSpan = cell.rowSpan - 1;
    const bottomCell: RoutineCell = {
      ...cell,
      id: newCellId,
      subRow: cell.subRow + 1,
      rowSpan: bottomSpan,
      sectionTag: cell.sectionTag ? `${cell.sectionTag} B` : '(Group 2)',
      bgColor: cell.bgColor === '#FFFFFF' ? '#F4FCE3' : '#FFFFFF',
    };

    return {
      schedule: {
        ...schedule,
        cells: [
          ...schedule.cells.map((c) =>
            c.id === cell.id ? { ...c, rowSpan: topSpan } : c
          ),
          bottomCell,
        ],
        updatedAt: Date.now(),
      },
      newCellId,
    };
  }

  // Only allow up to 3 parallel tracks per day to preserve clean timetable readability
  if (currentSubRows >= 3) {
    return { schedule, newCellId: null };
  }

  const nextDaySubRows = [...schedule.daySubRows];
  nextDaySubRows[cell.dayIndex] = currentSubRows + 1;

  const insertAtSubRow = cell.subRow + 1;
  const shiftedCells = schedule.cells.map((c) => {
    if (c.dayIndex !== cell.dayIndex) return c;
    if (c.id === cell.id) {
      return { ...c, rowSpan: 1 };
    }
    // Sibling cells that cover the whole column height expand to keep full height
    if (c.subRow <= cell.subRow && c.subRow + c.rowSpan >= insertAtSubRow) {
      return { ...c, rowSpan: c.rowSpan + 1 };
    }
    if (c.subRow >= insertAtSubRow) {
      return { ...c, subRow: c.subRow + 1 };
    }
    return c;
  });

  const bottomCell: RoutineCell = {
    ...cell,
    id: newCellId,
    subRow: insertAtSubRow,
    rowSpan: 1,
    sectionTag: cell.sectionTag ? '(Group 2)' : '(Sub 2)',
    bgColor: cell.bgColor === '#FFFFFF' ? '#F4FCE3' : '#FFFFFF',
  };

  return {
    schedule: {
      ...schedule,
      daySubRows: nextDaySubRows,
      cells: [...shiftedCells, bottomCell],
      updatedAt: Date.now(),
    },
    newCellId,
  };
}

/**
 * Checks whether a cell can merge vertically up or down with a matching parallel neighbor
 * or expand into an unoccupied adjacent sub-row on the same day.
 */
export function canMergeVertically(
  schedule: RoutineSchedule,
  cellId: string,
  direction: 'up' | 'down'
): boolean {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell) return false;

  const numSubRows = Math.max(1, schedule.daySubRows[cell.dayIndex] ?? 1);
  if (numSubRows <= 1) return false;

  if (direction === 'down') {
    const targetSubRow = cell.subRow + cell.rowSpan;
    if (targetSubRow >= numSubRows) return false;

    const exactNeighbor = schedule.cells.find(
      (other) =>
        other.id !== cell.id &&
        other.dayIndex === cell.dayIndex &&
        other.subRow === targetSubRow &&
        other.startSlot === cell.startSlot &&
        other.colSpan === cell.colSpan
    );
    if (exactNeighbor) return true;

    return !hasOverlap(
      schedule,
      {
        dayIndex: cell.dayIndex,
        subRow: targetSubRow,
        rowSpan: 1,
        startSlot: cell.startSlot,
        colSpan: cell.colSpan,
      },
      cell.id
    );
  }

  // direction === 'up'
  if (cell.subRow <= 0) return false;
  const targetSubRow = cell.subRow - 1;

  const exactNeighbor = schedule.cells.find(
    (other) =>
      other.id !== cell.id &&
      other.dayIndex === cell.dayIndex &&
      other.subRow + other.rowSpan === cell.subRow &&
      other.startSlot === cell.startSlot &&
      other.colSpan === cell.colSpan
  );
  if (exactNeighbor) return true;

  return !hasOverlap(
    schedule,
    {
      dayIndex: cell.dayIndex,
      subRow: targetSubRow,
      rowSpan: 1,
      startSlot: cell.startSlot,
      colSpan: cell.colSpan,
    },
    cell.id
  );
}

/**
 * Merges a cell vertically downward or upward into a parallel neighbor cell
 * (or expands into empty vertical space) and collapses unused sub-rows cleanly.
 */
export function mergeCellVertically(
  schedule: RoutineSchedule,
  cellId: string,
  direction: 'up' | 'down'
): RoutineSchedule {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell) return schedule;

  const numSubRows = Math.max(1, schedule.daySubRows[cell.dayIndex] ?? 1);
  if (numSubRows <= 1) return schedule;

  if (direction === 'down') {
    const targetSubRow = cell.subRow + cell.rowSpan;
    if (targetSubRow >= numSubRows) return schedule;

    const exactNeighbor = schedule.cells.find(
      (other) =>
        other.id !== cell.id &&
        other.dayIndex === cell.dayIndex &&
        other.subRow === targetSubRow &&
        other.startSlot === cell.startSlot &&
        other.colSpan === cell.colSpan
    );

    if (exactNeighbor) {
      const mergedTitle =
        cell.courseTitle === exactNeighbor.courseTitle || !exactNeighbor.courseTitle
          ? cell.courseTitle
          : `${cell.courseTitle} / ${exactNeighbor.courseTitle}`;

      const next: RoutineSchedule = {
        ...schedule,
        cells: schedule.cells
          .filter((c) => c.id !== exactNeighbor.id)
          .map((c) =>
            c.id === cell.id
              ? {
                  ...c,
                  rowSpan: c.rowSpan + exactNeighbor.rowSpan,
                  courseTitle: mergedTitle,
                }
              : c
          ),
        updatedAt: Date.now(),
      };
      return collapseUnusedSubRows(next, cell.dayIndex);
    }

    const canExpandDown = !hasOverlap(
      schedule,
      {
        dayIndex: cell.dayIndex,
        subRow: targetSubRow,
        rowSpan: 1,
        startSlot: cell.startSlot,
        colSpan: cell.colSpan,
      },
      cell.id
    );

    if (canExpandDown) {
      const next: RoutineSchedule = {
        ...schedule,
        cells: schedule.cells.map((c) =>
          c.id === cell.id ? { ...c, rowSpan: c.rowSpan + 1 } : c
        ),
        updatedAt: Date.now(),
      };
      return collapseUnusedSubRows(next, cell.dayIndex);
    }

    return schedule;
  }

  // direction === 'up'
  if (cell.subRow <= 0) return schedule;
  const targetSubRow = cell.subRow - 1;

  const exactNeighbor = schedule.cells.find(
    (other) =>
      other.id !== cell.id &&
      other.dayIndex === cell.dayIndex &&
      other.subRow + other.rowSpan === cell.subRow &&
      other.startSlot === cell.startSlot &&
      other.colSpan === cell.colSpan
  );

  if (exactNeighbor) {
    const mergedTitle =
      cell.courseTitle === exactNeighbor.courseTitle || !exactNeighbor.courseTitle
        ? cell.courseTitle
        : `${exactNeighbor.courseTitle} / ${cell.courseTitle}`;

    const next: RoutineSchedule = {
      ...schedule,
      cells: schedule.cells
        .filter((c) => c.id !== exactNeighbor.id)
        .map((c) =>
          c.id === cell.id
            ? {
                ...c,
                subRow: exactNeighbor.subRow,
                rowSpan: c.rowSpan + exactNeighbor.rowSpan,
                courseTitle: mergedTitle,
              }
            : c
        ),
      updatedAt: Date.now(),
    };
    return collapseUnusedSubRows(next, cell.dayIndex);
  }

  const canExpandUp = !hasOverlap(
    schedule,
    {
      dayIndex: cell.dayIndex,
      subRow: targetSubRow,
      rowSpan: 1,
      startSlot: cell.startSlot,
      colSpan: cell.colSpan,
    },
    cell.id
  );

  if (canExpandUp) {
    const next: RoutineSchedule = {
      ...schedule,
      cells: schedule.cells.map((c) =>
        c.id === cell.id ? { ...c, subRow: targetSubRow, rowSpan: c.rowSpan + 1 } : c
      ),
      updatedAt: Date.now(),
    };
    return collapseUnusedSubRows(next, cell.dayIndex);
  }

  return schedule;
}

const STANDARD_DAY_SUGGESTIONS = ['SUN', 'MON', 'TUES', 'WED', 'THU', 'FRI', 'SAT'];

function getDayCanonicalPrefix(label: string): string {
  return label.trim().toUpperCase().slice(0, 3);
}

/**
 * Renames a day row label in place (e.g. "SUN" -> "FRI" or "TUES" -> "TUE").
 */
export function renameDay(
  schedule: RoutineSchedule,
  dayIndex: number,
  newLabel: string
): RoutineSchedule {
  if (dayIndex < 0 || dayIndex >= schedule.days.length) return schedule;
  const nextDays = [...schedule.days];
  nextDays[dayIndex] = newLabel;
  return {
    ...schedule,
    days: nextDays,
    updatedAt: Date.now(),
  };
}

/**
 * Appends a new day row (defaulting to the next unused weekday/weekend day like FRI or SAT).
 */
export function addDayRow(
  schedule: RoutineSchedule,
  explicitLabel?: string
): RoutineSchedule {
  if (schedule.days.length >= 10) return schedule;

  let label = explicitLabel?.trim();
  if (!label) {
    const existingPrefixes = new Set(schedule.days.map(getDayCanonicalPrefix));
    label =
      STANDARD_DAY_SUGGESTIONS.find(
        (candidate) => !existingPrefixes.has(getDayCanonicalPrefix(candidate))
      ) ?? `DAY ${schedule.days.length + 1}`;
  }

  return {
    ...schedule,
    days: [...schedule.days, label],
    daySubRows: [...schedule.daySubRows, 1],
    updatedAt: Date.now(),
  };
}

/**
 * Removes a day row (keeping at least 1 day) and cleanly shifts subsequent cells' dayIndex.
 */
export function removeDayRow(
  schedule: RoutineSchedule,
  dayIndex: number
): RoutineSchedule {
  if (schedule.days.length <= 1) return schedule;
  if (dayIndex < 0 || dayIndex >= schedule.days.length) return schedule;

  const nextDays = schedule.days.filter((_, idx) => idx !== dayIndex);
  const nextDaySubRows = schedule.daySubRows.filter((_, idx) => idx !== dayIndex);
  const nextCells = schedule.cells
    .filter((c) => c.dayIndex !== dayIndex)
    .map((c) =>
      c.dayIndex > dayIndex ? { ...c, dayIndex: c.dayIndex - 1 } : c
    );

  return {
    ...schedule,
    days: nextDays,
    daySubRows: nextDaySubRows,
    cells: nextCells,
    updatedAt: Date.now(),
  };
}

/**
 * Reorders a day row up or down while keeping all cells bound to their respective days.
 */
export function moveDayRow(
  schedule: RoutineSchedule,
  dayIndex: number,
  direction: 'up' | 'down'
): RoutineSchedule {
  const targetIndex = direction === 'up' ? dayIndex - 1 : dayIndex + 1;
  if (
    dayIndex < 0 ||
    dayIndex >= schedule.days.length ||
    targetIndex < 0 ||
    targetIndex >= schedule.days.length
  ) {
    return schedule;
  }

  const nextDays = [...schedule.days];
  [nextDays[dayIndex], nextDays[targetIndex]] = [
    nextDays[targetIndex],
    nextDays[dayIndex],
  ];

  const nextDaySubRows = [...schedule.daySubRows];
  [nextDaySubRows[dayIndex], nextDaySubRows[targetIndex]] = [
    nextDaySubRows[targetIndex],
    nextDaySubRows[dayIndex],
  ];

  const nextCells = schedule.cells.map((c) => {
    if (c.dayIndex === dayIndex) return { ...c, dayIndex: targetIndex };
    if (c.dayIndex === targetIndex) return { ...c, dayIndex: dayIndex };
    return c;
  });

  return {
    ...schedule,
    days: nextDays,
    daySubRows: nextDaySubRows,
    cells: nextCells,
    updatedAt: Date.now(),
  };
}

/**
 * Extracts a supported PDF or image File from a ClipboardEvent's DataTransfer (Ctrl+V).
 */
export function extractClipboardRoutineFile(
  clipboardData: DataTransfer | null | undefined
): File | null {
  if (!clipboardData) return null;

  const isSupported = (file: File): boolean =>
    file.type === 'application/pdf' ||
    file.type.startsWith('image/') ||
    file.name.toLowerCase().endsWith('.pdf');

  const ensureNamedFile = (file: File): File => {
    if (file.name && file.name.trim().length > 0) return file;
    const ext =
      file.type === 'application/pdf'
        ? 'pdf'
        : file.type === 'image/jpeg'
          ? 'jpg'
          : file.type === 'image/webp'
            ? 'webp'
            : 'png';
    return new File([file], `pasted-routine.${ext}`, {
      type: file.type || 'image/png',
      lastModified: Date.now(),
    });
  };

  if (clipboardData.items) {
    for (let i = 0; i < clipboardData.items.length; i++) {
      const item = clipboardData.items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file && isSupported(file)) {
          return ensureNamedFile(file);
        }
      }
    }
  }

  if (clipboardData.files) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (file && isSupported(file)) {
        return ensureNamedFile(file);
      }
    }
  }

  return null;
}

export type CopiedCellPayload = Pick<
  RoutineCell,
  | 'courseCode'
  | 'courseTitle'
  | 'sectionTag'
  | 'room'
  | 'teacherShort'
  | 'teacherFull'
  | 'customNote'
  | 'hyperlink'
  | 'icon'
  | 'customIconId'
  | 'bgColor'
  | 'style'
  | 'isLab'
  | 'colSpan'
>;

/**
 * Extracts a deep-cloned copyable payload from a class cell for Ctrl+C / Ctrl+V.
 */
export function extractCellPayload(
  schedule: RoutineSchedule,
  cellId: string
): CopiedCellPayload | null {
  const cell = schedule.cells.find((c) => c.id === cellId);
  if (!cell) return null;
  return {
    courseCode: cell.courseCode,
    courseTitle: cell.courseTitle,
    sectionTag: cell.sectionTag,
    room: cell.room,
    teacherShort: cell.teacherShort,
    teacherFull: cell.teacherFull,
    customNote: cell.customNote,
    hyperlink: cell.hyperlink,
    icon: cell.icon,
    customIconId: cell.customIconId,
    bgColor: cell.bgColor,
    style: cell.style ? { ...cell.style } : undefined,
    isLab: cell.isLab,
    colSpan: cell.colSpan,
  };
}

/**
 * Pastes a copied cell's content and styling onto an existing target cell while
 * preserving the target cell's grid coordinates and span.
 */
export function pasteCellPayload(
  schedule: RoutineSchedule,
  targetCellId: string,
  payload: CopiedCellPayload
): RoutineSchedule {
  const exists = schedule.cells.some((c) => c.id === targetCellId);
  if (!exists) return schedule;

  return {
    ...schedule,
    cells: schedule.cells.map((c) =>
      c.id === targetCellId
        ? {
            ...c,
            courseCode: payload.courseCode,
            courseTitle: payload.courseTitle,
            sectionTag: payload.sectionTag,
            room: payload.room,
            teacherShort: payload.teacherShort,
            teacherFull: payload.teacherFull,
            customNote: payload.customNote,
            hyperlink: payload.hyperlink,
            icon: payload.icon,
            customIconId: payload.customIconId,
            bgColor: payload.bgColor,
            style: payload.style ? { ...payload.style } : undefined,
            isLab: payload.isLab,
          }
        : c
    ),
    updatedAt: Date.now(),
  };
}

/**
 * Duplicates a class cell (Ctrl+D) into the nearest available empty slot:
 * 1) Immediately to the right on the same day/subRow,
 * 2) Nearest empty slot on the same day,
 * 3) Nearest empty slot on subsequent days (wrapping around).
 */
export function duplicateCell(
  schedule: RoutineSchedule,
  sourceCellId: string
): { schedule: RoutineSchedule; newCellId: string | null } {
  const source = schedule.cells.find((c) => c.id === sourceCellId);
  if (!source) return { schedule, newCellId: null };

  const numDays = schedule.days.length;
  const numSlots = schedule.timeSlots.length;

  const tryPlaceAt = (
    dayIndex: number,
    subRow: number,
    startSlot: number,
    preferredColSpan: number,
    preferredRowSpan: number
  ): {
    dayIndex: number;
    subRow: number;
    rowSpan: number;
    startSlot: number;
    colSpan: number;
  } | null => {
    const daySubRows = Math.max(1, schedule.daySubRows[dayIndex] ?? 1);
    if (subRow < 0 || subRow >= daySubRows) return null;
    const rowSpan = Math.max(1, Math.min(preferredRowSpan, daySubRows - subRow));
    const maxColSpan = Math.min(preferredColSpan, numSlots - startSlot);

    for (let colSpan = maxColSpan; colSpan >= 1; colSpan--) {
      const candidate = { dayIndex, subRow, rowSpan, startSlot, colSpan };
      if (!hasOverlap(schedule, candidate)) {
        return candidate;
      }
    }
    return null;
  };

  let placement: {
    dayIndex: number;
    subRow: number;
    rowSpan: number;
    startSlot: number;
    colSpan: number;
  } | null = null;

  // 1. Immediately to the right on the same day & subRow
  const rightSlot = source.startSlot + source.colSpan;
  if (rightSlot < numSlots) {
    placement = tryPlaceAt(
      source.dayIndex,
      source.subRow,
      rightSlot,
      source.colSpan,
      source.rowSpan
    );
  }

  // 2. Scan remaining slots on the same day (preferring source.subRow first)
  if (!placement) {
    const subRowCount = Math.max(1, schedule.daySubRows[source.dayIndex] ?? 1);
    const subRowOrder = [
      source.subRow,
      ...Array.from({ length: subRowCount }, (_, i) => i).filter((r) => r !== source.subRow),
    ];
    for (const sr of subRowOrder) {
      for (let slot = 0; slot < numSlots; slot++) {
        placement = tryPlaceAt(source.dayIndex, sr, slot, source.colSpan, 1);
        if (placement) break;
      }
      if (placement) break;
    }
  }

  // 3. Scan subsequent days (wrapping around) preferring source.startSlot first
  if (!placement) {
    for (let offset = 1; offset < numDays; offset++) {
      const dayIndex = (source.dayIndex + offset) % numDays;
      const subRowCount = Math.max(1, schedule.daySubRows[dayIndex] ?? 1);
      const dayRowSpan = subRowCount;
      // Prefer same time slot first
      placement = tryPlaceAt(dayIndex, 0, source.startSlot, source.colSpan, dayRowSpan);
      if (placement) break;

      for (let sr = 0; sr < subRowCount; sr++) {
        for (let slot = 0; slot < numSlots; slot++) {
          placement = tryPlaceAt(dayIndex, sr, slot, source.colSpan, 1);
          if (placement) break;
        }
        if (placement) break;
      }
      if (placement) break;
    }
  }

  if (!placement) {
    return { schedule, newCellId: null };
  }

  const newCellId = `${source.id}-dup-${Date.now()}`;
  const duplicated: RoutineCell = {
    ...source,
    id: newCellId,
    dayIndex: placement.dayIndex,
    subRow: placement.subRow,
    rowSpan: placement.rowSpan,
    startSlot: placement.startSlot,
    colSpan: placement.colSpan,
    style: source.style ? { ...source.style } : undefined,
  };

  return {
    schedule: {
      ...schedule,
      cells: [...schedule.cells, duplicated],
      updatedAt: Date.now(),
    },
    newCellId,
  };
}

/**
 * Deletes a cell and collapses unused parallel sub-rows on that day if possible.
 */
export function deleteCell(schedule: RoutineSchedule, cellId: string): RoutineSchedule {
  const target = schedule.cells.find((c) => c.id === cellId);
  if (!target) return schedule;

  const next: RoutineSchedule = {
    ...schedule,
    cells: schedule.cells.filter((c) => c.id !== cellId),
    updatedAt: Date.now(),
  };

  return collapseUnusedSubRows(next, target.dayIndex);
}

/**
 * Collapses empty trailing sub-rows on a day and re-expands full-height cells neatly.
 */
export function collapseUnusedSubRows(
  schedule: RoutineSchedule,
  dayIndex: number
): RoutineSchedule {
  let currentSubRows = Math.max(1, schedule.daySubRows[dayIndex] ?? 1);
  if (currentSubRows <= 1) return schedule;

  let nextCells = schedule.cells;
  let changed = false;

  while (currentSubRows > 1) {
    const lastRow = currentSubRows - 1;
    const hasCellsStartingOnLastRow = nextCells.some(
      (c) => c.dayIndex === dayIndex && c.subRow === lastRow
    );
    if (hasCellsStartingOnLastRow) {
      break;
    }
    currentSubRows -= 1;
    changed = true;
    nextCells = nextCells.map((c) => {
      if (c.dayIndex !== dayIndex) return c;
      const maxSpan = Math.max(1, currentSubRows - c.subRow);
      return { ...c, rowSpan: Math.min(c.rowSpan, maxSpan) };
    });
  }

  if (!changed) return schedule;

  const nextDaySubRows = [...schedule.daySubRows];
  nextDaySubRows[dayIndex] = currentSubRows;

  return {
    ...schedule,
    daySubRows: nextDaySubRows,
    cells: nextCells,
  };
}

/**
 * Re-colors all cells in the schedule using a chosen curated palette while preserving
 * visual grouping by course code (and lab styling).
 */
export function applyColorPalette(
  schedule: RoutineSchedule,
  paletteId: string
): RoutineSchedule {
  const palette = getPaletteById(paletteId);
  const courseColorMap = new Map<string, string>();
  let colorCursor = 0;

  // Deterministic order of courses
  const uniqueNonLabs: string[] = [];
  for (const cell of schedule.cells) {
    if (cell.isLab || /\blab\b/i.test(cell.courseTitle)) continue;
    const key = normalizeCourseKey(cell.courseCode || cell.courseTitle);
    if (key && !uniqueNonLabs.includes(key)) {
      uniqueNonLabs.push(key);
    }
  }

  for (const key of uniqueNonLabs) {
    courseColorMap.set(key, palette.colors[colorCursor % palette.colors.length]);
    colorCursor++;
  }

  const nextCells = schedule.cells.map((cell) => {
    const isLab = Boolean(cell.isLab || /\blab\b/i.test(cell.courseTitle));
    if (isLab) {
      const tag = (cell.sectionTag ?? '').toUpperCase();
      const useAltLab = /2|B\b|D2|A2|C2/.test(tag);
      return {
        ...cell,
        bgColor: useAltLab ? palette.labColors[1] ?? '#F4FCE3' : palette.labColors[0] ?? '#FFFFFF',
      };
    }
    const key = normalizeCourseKey(cell.courseCode || cell.courseTitle);
    const mapped = courseColorMap.get(key) ?? palette.colors[0];
    return { ...cell, bgColor: mapped };
  });

  return {
    ...schedule,
    paletteId: palette.id,
    roomHighlightColor: palette.roomColor,
    header: {
      ...schedule.header,
      departmentColor: palette.deptColor,
      subtitleColor: palette.subColor,
    },
    cells: nextCells,
    updatedAt: Date.now(),
  };
}

export function applyColorToCourse(
  schedule: RoutineSchedule,
  courseCode: string,
  bgColor: string
): RoutineSchedule {
  const targetKey = normalizeCourseKey(courseCode);
  if (!targetKey) return schedule;

  return {
    ...schedule,
    cells: schedule.cells.map((c) =>
      normalizeCourseKey(c.courseCode) === targetKey ? { ...c, bgColor } : c
    ),
    updatedAt: Date.now(),
  };
}

export interface RawExtractedCell {
  day: string;
  startSlotIndex: number;
  colSpan: number;
  subRow?: number;
  courseCode: string;
  courseTitle: string;
  sectionTag?: string;
  room: string;
  teacherShort?: string;
  teacherFull?: string;
  isLab?: boolean;
}

export interface RawExtractedSchedule {
  institutionName?: string;
  departmentName?: string;
  semesterSubtitle?: string;
  cornerCode?: string;
  cornerSub?: string;
  days?: string[];
  timeSlots?: string[];
  cells?: RawExtractedCell[];
  courseLegend?: CourseLegendItem[];
}

/**
 * Normalizes raw Gemini extraction JSON into a valid, collision-free, color-coded RoutineSchedule.
 */
export function normalizeExtractedSchedule(
  raw: RawExtractedSchedule,
  paletteId = 'academic-pastel',
  mode: 'simple' | 'detailed' = 'simple',
  sheetTheme: 'paper' | 'dark' = 'paper'
): RoutineSchedule {
  const days =
    Array.isArray(raw.days) && raw.days.length > 0
      ? raw.days.map((d) => String(d).trim().toUpperCase())
      : [...DEFAULT_DAYS];

  const timeSlots =
    Array.isArray(raw.timeSlots) && raw.timeSlots.length > 0
      ? raw.timeSlots.map((t) => String(t).trim())
      : [...DEFAULT_TIME_SLOTS];

  const daySubRows = days.map(() => 1);
  const placedCells: RoutineCell[] = [];

  const rawCells = Array.isArray(raw.cells) ? raw.cells : [];

  // Map day names flexibly (e.g. "TUE" matches "TUES" or "TUESDAY")
  const resolveDayIndex = (dayStr: string): number => {
    const clean = dayStr.trim().toUpperCase();
    const exact = days.findIndex((d) => d === clean);
    if (exact >= 0) return exact;
    const prefix = days.findIndex(
      (d) => d.startsWith(clean.slice(0, 3)) || clean.startsWith(d.slice(0, 3))
    );
    return prefix >= 0 ? prefix : 0;
  };

  rawCells.forEach((item, idx) => {
    const dayIndex = resolveDayIndex(item.day || days[0]);
    const startSlot = Math.max(0, Math.min(timeSlots.length - 1, Math.round(Number(item.startSlotIndex) || 0)));
    const colSpan = Math.max(
      1,
      Math.min(timeSlots.length - startSlot, Math.round(Number(item.colSpan) || 1))
    );

    // Find lowest non-overlapping subRow for this cell on this day
    let subRow = Math.max(0, Math.round(Number(item.subRow) || 0));
    while (subRow < 3) {
      const collides = placedCells.some(
        (existing) =>
          existing.dayIndex === dayIndex &&
          existing.subRow === subRow &&
          startSlot < existing.startSlot + existing.colSpan &&
          startSlot + colSpan > existing.startSlot
      );
      if (!collides) break;
      subRow++;
    }

    if (subRow + 1 > daySubRows[dayIndex]) {
      daySubRows[dayIndex] = subRow + 1;
    }

    const courseCode = String(item.courseCode || '').trim();
    const courseTitle = String(item.courseTitle || '').trim();
    const isLab = Boolean(item.isLab || /\blab\b/i.test(courseTitle));

    placedCells.push({
      id: `ext-${dayIndex}-${startSlot}-${subRow}-${idx}`,
      dayIndex,
      subRow,
      rowSpan: 1,
      startSlot,
      colSpan,
      courseCode,
      courseTitle,
      sectionTag: item.sectionTag ? String(item.sectionTag).trim() : undefined,
      room: String(item.room || '').replace(/^\[|\]$/g, '').trim(),
      teacherShort: item.teacherShort ? String(item.teacherShort).replace(/^\(|\)$/g, '').trim() : undefined,
      teacherFull: item.teacherFull ? String(item.teacherFull).trim() : undefined,
      bgColor: '#FFFFFF',
      icon: suggestIconForCourse(courseCode, courseTitle, isLab),
      isLab,
    });
  });

  // Stretch cells that have nothing underneath them in multi-subRow days so the grid looks crisp
  for (let d = 0; d < days.length; d++) {
    const maxRows = daySubRows[d];
    if (maxRows <= 1) continue;
    for (const cell of placedCells) {
      if (cell.dayIndex !== d || cell.subRow !== 0) continue;
      const blockedBelow = placedCells.some(
        (other) =>
          other.dayIndex === d &&
          other.subRow > 0 &&
          cell.startSlot < other.startSlot + other.colSpan &&
          cell.startSlot + cell.colSpan > other.startSlot
      );
      if (!blockedBelow) {
        cell.rowSpan = maxRows;
      }
    }
  }

  const courseLegend: CourseLegendItem[] = Array.isArray(raw.courseLegend)
    ? raw.courseLegend
        .filter((l) => l && (l.courseCode || l.courseTitle))
        .map((l) => ({
          courseCode: String(l.courseCode || '').trim(),
          courseTitle: String(l.courseTitle || '').trim(),
          creditHour: l.creditHour ? String(l.creditHour).trim() : undefined,
          section: l.section ? String(l.section).trim() : undefined,
          teacherName: String(l.teacherName || '').trim(),
        }))
    : [];

  const palette = getPaletteById(paletteId);

  const baseSchedule: RoutineSchedule = {
    id: `extracted-${Date.now()}`,
    header: {
      institutionName:
        String(raw.institutionName || 'ACADEMIC INSTITUTION').trim(),
      departmentName: String(raw.departmentName || 'DEPARTMENT SCHEDULE').trim(),
      semesterSubtitle: String(raw.semesterSubtitle || 'Class Routine').trim(),
      cornerCode: String(raw.cornerCode || '').trim(),
      cornerSub: String(raw.cornerSub || 'ALL').trim(),
      showDefaultCrest: false,
      departmentColor: palette.deptColor,
      subtitleColor: palette.subColor,
      footnote: '',
    },
    days,
    daySubRows,
    timeSlots,
    cells: placedCells,
    courseLegend,
    paletteId: palette.id,
    globalFont: 'Plus Jakarta Sans',
    globalFontSize: 13,
    mode,
    showLegendInDetailed: true,
    sheetTheme,
    roomHighlightColor: palette.roomColor,
    updatedAt: Date.now(),
  };

  return applyColorPalette(baseSchedule, palette.id);
}

/**
 * Serializes schedule data for localStorage while strictly stripping any accidental
 * binary image or PDF data URIs for user privacy.
 */
export function serializeScheduleForStorage(schedule: RoutineSchedule): string {
  const sanitized = JSON.parse(JSON.stringify(schedule));
  // Ensure no accidental data: URIs ever get persisted
  const scrub = (obj: unknown): unknown => {
    if (typeof obj === 'string') {
      return obj.startsWith('data:image/') || obj.startsWith('data:application/pdf') ? '' : obj;
    }
    if (Array.isArray(obj)) return obj.map(scrub);
    if (obj && typeof obj === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        out[k] = scrub(v);
      }
      return out;
    }
    return obj;
  };
  return JSON.stringify(scrub(sanitized));
}

export function parseStoredSchedule(rawJson: string | null): RoutineSchedule | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as Partial<RoutineSchedule>;
    if (
      !parsed ||
      !Array.isArray(parsed.days) ||
      !Array.isArray(parsed.timeSlots) ||
      !Array.isArray(parsed.cells) ||
      !parsed.header
    ) {
      return null;
    }
    return {
      ...parsed,
      daySubRows:
        Array.isArray(parsed.daySubRows) && parsed.daySubRows.length === parsed.days.length
          ? parsed.daySubRows
          : parsed.days.map(() => 1),
      courseLegend: Array.isArray(parsed.courseLegend) ? parsed.courseLegend : [],
      paletteId: parsed.paletteId || 'academic-pastel',
      globalFont: parsed.globalFont || 'Plus Jakarta Sans',
      globalFontSize: typeof parsed.globalFontSize === 'number' ? parsed.globalFontSize : 13,
      mode: parsed.mode === 'detailed' ? 'detailed' : 'simple',
      showLegendInDetailed: parsed.showLegendInDetailed ?? true,
      sheetTheme: parsed.sheetTheme === 'dark' ? 'dark' : 'paper',
      roomHighlightColor: parsed.roomHighlightColor || '#DC2626',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    } as RoutineSchedule;
  } catch {
    return null;
  }
}
