import test from 'node:test';
import assert from 'node:assert/strict';
import { jsPDF } from 'jspdf';
import { createBlankRoutine, DEFAULT_ROUTINE } from '../data/defaultRoutine';
import { FONT_SIZE_OPTIONS, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../data/palettes';
import {
  attachPdfHyperlinks,
  computeExportPdfLinks,
  getPaperDimensions,
} from './exporter';
import {
  addDayRow,
  applyColorPalette,
  applyColorToCourse,
  buildDayGrid,
  canMergeVertically,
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
  removeDayRow,
  renameDay,
  sanitizeHyperlink,
  serializeScheduleForStorage,
  splitCellHorizontally,
  splitCellVertically,
} from './routineLogic';

test('buildDayGrid produces valid non-overlapping matrix for multi-subrow MON and THU', () => {
  const monGrid = buildDayGrid(DEFAULT_ROUTINE, 1);
  assert.equal(monGrid.length, 2);
  assert.equal(monGrid[0].length, 12);

  // Fully empty columns on multi-subrow days coalesce into a single undivided full-height cell
  assert.equal(monGrid[0][0].type, 'empty');
  if (monGrid[0][0].type === 'empty') {
    assert.equal(monGrid[0][0].rowSpan, 2);
  }
  assert.equal(monGrid[1][0].type, 'covered');

  // EEE 4331 spans 2 rows at col 4
  assert.equal(monGrid[0][4].type, 'cell');
  if (monGrid[0][4].type === 'cell') {
    assert.equal(monGrid[0][4].rowSpan, 2);
    assert.equal(monGrid[0][4].cell.courseCode, 'EEE 4331');
  }
  assert.equal(monGrid[1][4].type, 'covered');

  // EEE 4332 (D1) at subRow 0 col 6..8, empty below col 6, EEE 4511 at subRow 1 col 8
  assert.equal(monGrid[0][6].type, 'cell');
  assert.equal(monGrid[1][6].type, 'empty');
  if (monGrid[1][6].type === 'empty') {
    assert.equal(monGrid[1][6].rowSpan, 1);
  }
  assert.equal(monGrid[1][8].type, 'cell');
});

test('mergeCellRight expands into empty adjacent slot and merges adjacent blocks', () => {
  // SUN EEE 4331 is at col 7, EEE 4105 is at col 8
  const mergedNeighbors = mergeCellRight(DEFAULT_ROUTINE, 'sun-4331');
  const updated = mergedNeighbors.cells.find((c) => c.id === 'sun-4331');
  assert.ok(updated);
  assert.equal(updated.colSpan, 2);
  assert.equal(mergedNeighbors.cells.some((c) => c.id === 'sun-4105'), false);

  // SUN EEE 4512 is col 3..5, col 6 is empty -> expands colSpan from 3 to 4
  const expanded = mergeCellRight(DEFAULT_ROUTINE, 'sun-4512');
  const expCell = expanded.cells.find((c) => c.id === 'sun-4512');
  assert.ok(expCell);
  assert.equal(expCell.colSpan, 4);
});

test('splitCellHorizontally breaks a spanning class into individual 1-slot cells', () => {
  const { schedule, createdIds } = splitCellHorizontally(DEFAULT_ROUTINE, 'sun-4511');
  assert.equal(createdIds.length, 1);
  const matching = schedule.cells.filter((c) => c.dayIndex === 0 && c.courseCode === 'EEE 4511');
  assert.equal(matching.length, 2);
  assert.deepEqual(
    matching.map((c) => [c.startSlot, c.colSpan]),
    [
      [9, 1],
      [10, 1],
    ]
  );
});

test('splitCellVertically and mergeCellVertically split and re-merge parallel tracks cleanly', () => {
  // TUE (dayIndex 2) starts with 1 subRow
  assert.equal(DEFAULT_ROUTINE.daySubRows[2], 1);
  assert.equal(canMergeVertically(DEFAULT_ROUTINE, 'tue-4106-d2', 'down'), false);
  assert.equal(canMergeVertically(DEFAULT_ROUTINE, 'tue-4106-d2', 'up'), false);

  const { schedule, newCellId } = splitCellVertically(DEFAULT_ROUTINE, 'tue-4106-d2');
  assert.ok(newCellId);
  assert.equal(schedule.daySubRows[2], 2);

  const original = schedule.cells.find((c) => c.id === 'tue-4106-d2');
  const created = schedule.cells.find((c) => c.id === newCellId);
  const sibling = schedule.cells.find((c) => c.id === 'tue-4107');
  assert.equal(original?.rowSpan, 1);
  assert.equal(created?.subRow, 1);
  assert.equal(sibling?.rowSpan, 2);

  // Merge down from top restores single-row day
  assert.equal(canMergeVertically(schedule, 'tue-4106-d2', 'down'), true);
  assert.equal(canMergeVertically(schedule, newCellId, 'up'), true);
  const mergedDown = mergeCellVertically(schedule, 'tue-4106-d2', 'down');
  assert.equal(mergedDown.daySubRows[2], 1);
  assert.equal(mergedDown.cells.some((c) => c.id === newCellId), false);
  assert.equal(mergedDown.cells.find((c) => c.id === 'tue-4106-d2')?.rowSpan, 1);

  // Merge up from bottom also restores single-row day
  const mergedUp = mergeCellVertically(schedule, newCellId, 'up');
  assert.equal(mergedUp.daySubRows[2], 1);
  assert.equal(mergedUp.cells.some((c) => c.id === 'tue-4106-d2'), false);
  assert.equal(mergedUp.cells.find((c) => c.id === newCellId)?.subRow, 0);

  // Deleting the new bottom cell collapses daySubRows back to 1
  const collapsed = deleteCell(schedule, newCellId);
  assert.equal(collapsed.daySubRows[2], 1);
});

test('moveOrSwapCell moves to empty slot and swaps content when dropped on occupied cell', () => {
  // Move SUN EEE 4105 (col 8) to SUN col 0 (empty)
  const moved = moveOrSwapCell(DEFAULT_ROUTINE, 'sun-4105', 0, 0, 0);
  const cell = moved.cells.find((c) => c.id === 'sun-4105');
  assert.equal(cell?.startSlot, 0);

  // Swap SUN EEE 4331 (with customIconId) and SUN EEE 4105
  const withCustomIcon = {
    ...DEFAULT_ROUTINE,
    cells: DEFAULT_ROUTINE.cells.map((c) =>
      c.id === 'sun-4331' ? { ...c, customIconId: 'custom-icon-1' } : c
    ),
  };
  const swapped = moveOrSwapCell(withCustomIcon, 'sun-4331', 0, 0, 8, 'sun-4105');
  assert.equal(swapped.cells.find((c) => c.id === 'sun-4331')?.courseCode, 'EEE 4105');
  assert.equal(swapped.cells.find((c) => c.id === 'sun-4331')?.customIconId, undefined);
  assert.equal(swapped.cells.find((c) => c.id === 'sun-4105')?.courseCode, 'EEE 4331');
  assert.equal(swapped.cells.find((c) => c.id === 'sun-4105')?.customIconId, 'custom-icon-1');
});

test('applyColorPalette and applyColorToCourse re-color consistently', () => {
  const nordic = applyColorPalette(DEFAULT_ROUTINE, 'nordic-slate');
  assert.equal(nordic.paletteId, 'nordic-slate');
  assert.equal(nordic.roomHighlightColor, '#1D4ED8');

  const recolored = applyColorToCourse(nordic, 'EEE 4331', '#FEF3C7');
  const vlsiCells = recolored.cells.filter((c) => c.courseCode === 'EEE 4331');
  assert.ok(vlsiCells.length >= 3);
  assert.ok(vlsiCells.every((c) => c.bgColor === '#FEF3C7'));
});

test('sanitizeHyperlink blocks dangerous protocols and normalizes safe URLs', () => {
  assert.equal(sanitizeHyperlink('javascript:alert(1)'), null);
  assert.equal(sanitizeHyperlink('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHyperlink('https://aust.edu/eee'), 'https://aust.edu/eee');
  assert.equal(sanitizeHyperlink('classroom.google.com/c/123'), 'https://classroom.google.com/c/123');
});

test('normalizeExtractedSchedule resolves overlapping cells into parallel sub-rows and assigns icons', () => {
  const schedule = normalizeExtractedSchedule({
    institutionName: 'Test University',
    departmentName: 'EEE',
    semesterSubtitle: '4.1 D',
    days: ['SUN', 'MON'],
    timeSlots: ['08:00-08:50', '08:50-09:40', '09:40-10:30', '10:30-11:20'],
    cells: [
      {
        day: 'MON',
        startSlotIndex: 0,
        colSpan: 1,
        courseCode: 'EEE 4331',
        courseTitle: 'VLSI I',
        room: '8A07',
      },
      {
        day: 'MON',
        startSlotIndex: 1,
        colSpan: 3,
        courseCode: 'EEE 4332',
        sectionTag: '(D1)',
        courseTitle: 'VLSI I Lab',
        room: '4B03',
        isLab: true,
      },
      {
        day: 'MON',
        startSlotIndex: 1,
        colSpan: 3,
        courseCode: 'EEE 4108',
        sectionTag: '(D2)',
        courseTitle: 'Adv. Comm Lab',
        room: '4B04',
        isLab: true,
      },
    ],
  });

  assert.equal(schedule.daySubRows[1], 2);
  const vlsiLecture = schedule.cells.find((c) => c.courseCode === 'EEE 4331');
  const vlsiLab = schedule.cells.find((c) => c.courseCode === 'EEE 4332');
  const commLab = schedule.cells.find((c) => c.courseCode === 'EEE 4108');
  assert.equal(vlsiLecture?.rowSpan, 2);
  assert.equal(vlsiLab?.icon, 'cpu');
  assert.equal(commLab?.icon, 'radio');
  assert.notEqual(vlsiLab?.subRow, commLab?.subRow);
});

test('serializeScheduleForStorage scrubs binary data URIs and round-trips cleanly', () => {
  const dirty = {
    ...DEFAULT_ROUTINE,
    header: {
      ...DEFAULT_ROUTINE.header,
      footnote: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
    },
  };
  const json = serializeScheduleForStorage(dirty);
  assert.equal(json.includes('data:image/png'), false);

  const parsed = parseStoredSchedule(json);
  assert.ok(parsed);
  assert.equal(parsed.cells.length, DEFAULT_ROUTINE.cells.length);
  assert.equal(parsed.header.footnote, '');
});

test('day row helpers add FRI/SAT, rename, reorder, and remove days while remapping cells', () => {
  // Default has SUN, MON, TUES, WED, THU -> next added day should be FRI, then SAT
  const withFri = addDayRow(DEFAULT_ROUTINE);
  assert.equal(withFri.days.length, 6);
  assert.equal(withFri.days[5], 'FRI');
  assert.equal(withFri.daySubRows[5], 1);

  const withSat = addDayRow(withFri);
  assert.equal(withSat.days[6], 'SAT');

  // Rename SUN -> SUNDAY
  const renamed = renameDay(withFri, 0, 'SUNDAY');
  assert.equal(renamed.days[0], 'SUNDAY');

  // Move SUN (0) down to index 1 (swapping with MON which has 2 subRows)
  const moved = moveDayRow(withFri, 0, 'down');
  assert.equal(moved.days[0], 'MON');
  assert.equal(moved.days[1], 'SUN');
  assert.equal(moved.daySubRows[0], 2);
  assert.equal(moved.daySubRows[1], 1);
  assert.equal(moved.cells.find((c) => c.id === 'sun-4331')?.dayIndex, 1);
  assert.equal(moved.cells.find((c) => c.id === 'mon-4331')?.dayIndex, 0);

  // Remove MON (dayIndex 1) from DEFAULT_ROUTINE -> TUES (was 2) becomes 1 and its cells shift down
  const withoutMon = removeDayRow(DEFAULT_ROUTINE, 1);
  assert.equal(withoutMon.days.length, 4);
  assert.equal(withoutMon.days[1], 'TUES');
  assert.equal(withoutMon.cells.some((c) => c.id === 'mon-4331'), false);
  assert.equal(withoutMon.cells.find((c) => c.id === 'tue-4107')?.dayIndex, 1);
});

test('copy, paste, and duplicate cell helpers preserve styling and find clean non-overlapping slots', () => {
  const styledSource = {
    ...DEFAULT_ROUTINE,
    cells: DEFAULT_ROUTINE.cells.map((c) =>
      c.id === 'sun-4331'
        ? {
            ...c,
            customNote: 'Quiz next week',
            style: { italic: true, textAlign: 'left' as const },
          }
        : c
    ),
  };

  // Copy SUN EEE 4331 and paste onto TUES EEE 4105 (keeping target coordinates)
  const payload = extractCellPayload(styledSource, 'sun-4331');
  assert.ok(payload);
  assert.equal(payload.courseCode, 'EEE 4331');

  const pasted = pasteCellPayload(styledSource, 'tue-4105', payload);
  const target = pasted.cells.find((c) => c.id === 'tue-4105');
  assert.equal(target?.dayIndex, 2);
  assert.equal(target?.startSlot, 2);
  assert.equal(target?.courseCode, 'EEE 4331');
  assert.equal(target?.customNote, 'Quiz next week');
  assert.equal(target?.style?.textAlign, 'left');

  // Duplicate TUES EEE 4106 (D2) (slots 3..5, colSpan 3) -> should duplicate into empty slots 6..8 on TUES
  const { schedule: duped, newCellId } = duplicateCell(DEFAULT_ROUTINE, 'tue-4106-d2');
  assert.ok(newCellId);
  const dupCell = duped.cells.find((c) => c.id === newCellId);
  assert.equal(dupCell?.dayIndex, 2);
  assert.equal(dupCell?.startSlot, 6);
  assert.equal(dupCell?.colSpan, 3);
  assert.equal(dupCell?.courseCode, 'EEE 4106');
});

test('blank grid and default schedules keep no logo by default and support 7px–22px font sizes', () => {
  const blank = createBlankRoutine();
  assert.equal(blank.cells.length, 0);
  assert.equal(blank.header.showDefaultCrest, false);
  assert.equal(DEFAULT_ROUTINE.header.showDefaultCrest, false);

  const extracted = normalizeExtractedSchedule({
    institutionName: 'Demo',
    days: ['SUN'],
    timeSlots: ['08:00-08:50'],
    cells: [],
  });
  assert.equal(extracted.header.showDefaultCrest, false);

  assert.equal(MIN_FONT_SIZE, 7);
  assert.equal(MAX_FONT_SIZE, 22);
  assert.equal(FONT_SIZE_OPTIONS[0], 7);
  assert.equal(FONT_SIZE_OPTIONS[FONT_SIZE_OPTIONS.length - 1], 22);
  assert.equal(FONT_SIZE_OPTIONS.length, 16);
});

test('computeExportPdfLinks and attachPdfHyperlinks emit clickable URI annotations inside exported PDF', () => {
  const linkedSchedule = {
    ...DEFAULT_ROUTINE,
    cells: DEFAULT_ROUTINE.cells.map((c) => {
      if (c.id === 'sun-4331') return { ...c, hyperlink: 'https://classroom.google.com/c/vlsi' };
      if (c.id === 'tue-4106-d2') return { ...c, hyperlink: 'aust.edu/lab-manual' };
      if (c.id === 'sun-4105') return { ...c, hyperlink: 'javascript:alert(1)' };
      return c;
    }),
  };

  const options = {
    format: 'pdf' as const,
    paperSize: 'a4' as const,
    orientation: 'landscape' as const,
    includeLegend: false,
    scale: 2,
    watermarkText: 'THP',
  };

  const links = computeExportPdfLinks(linkedSchedule, options);
  assert.equal(links.length, 2);

  const { widthMm, heightMm } = getPaperDimensions(options.paperSize, options.orientation);
  for (const link of links) {
    assert.ok(link.xMm > 0 && link.xMm < widthMm);
    assert.ok(link.yMm > 0 && link.yMm < heightMm);
    assert.ok(link.wMm > 0 && link.xMm + link.wMm <= widthMm);
    assert.ok(link.hMm > 0 && link.yMm + link.hMm <= heightMm);
  }

  const vlsiLink = links.find((l) => l.cellId === 'sun-4331');
  const labLink = links.find((l) => l.cellId === 'tue-4106-d2');
  assert.equal(vlsiLink?.url, 'https://classroom.google.com/c/vlsi');
  assert.equal(labLink?.url, 'https://aust.edu/lab-manual');
  // 3-slot lab cell should be roughly 3x wider than 1-slot lecture cell
  assert.ok((labLink?.wMm ?? 0) > (vlsiLink?.wMm ?? 0) * 2.5);

  const pdf = new jsPDF({
    orientation: options.orientation,
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: false,
  });
  attachPdfHyperlinks(pdf, links);
  const rawPdf = pdf.output();
  assert.ok(rawPdf.includes('/Subtype /Link'));
  assert.ok(rawPdf.includes('https://classroom.google.com/c/vlsi'));
  assert.ok(rawPdf.includes('https://aust.edu/lab-manual'));
  assert.equal(rawPdf.includes('javascript:alert'), false);
});
