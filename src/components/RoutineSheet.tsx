import React, { useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { CustomCellIcon, RoutineCell, RoutineSchedule } from '../types/routine';
import { buildDayGrid, sanitizeHyperlink } from '../utils/routineLogic';
import { CellTechnicalIcon, DefaultInstitutionCrest } from './CellIcons';

interface RoutineSheetProps {
  schedule: RoutineSchedule;
  selectedCellId: string | null;
  inspectorTarget: 'cell' | 'header';
  customLogoUrl: string | null;
  customIcons: CustomCellIcon[];
  onSelectCell: (cellId: string) => void;
  onSelectHeader: () => void;
  onRenameDay?: (dayIndex: number, newLabel: string) => void;
  onCreateCellAt: (dayIndex: number, subRow: number, startSlot: number) => void;
  onMoveOrSwapCell: (
    sourceCellId: string,
    targetDayIndex: number,
    targetSubRow: number,
    targetSlot: number,
    targetCellId?: string
  ) => void;
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.722 * b * 0.1;
}

export const RoutineSheet: React.FC<RoutineSheetProps> = ({
  schedule,
  selectedCellId,
  inspectorTarget,
  customLogoUrl,
  customIcons,
  onSelectCell,
  onSelectHeader,
  onRenameDay,
  onCreateCellAt,
  onMoveOrSwapCell,
}) => {
  const [draggedCellId, setDraggedCellId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [editingDayIndex, setEditingDayIndex] = useState<number | null>(null);
  const [editingDayDraft, setEditingDayDraft] = useState<string>('');

  const commitDayEdit = (dayIndex: number) => {
    const trimmed = editingDayDraft.trim();
    if (trimmed && onRenameDay && trimmed !== schedule.days[dayIndex]) {
      onRenameDay(dayIndex, trimmed);
    }
    setEditingDayIndex(null);
  };

  const isDarkSheet = schedule.sheetTheme === 'dark';
  const borderClass = isDarkSheet ? 'border-slate-600' : 'border-slate-900';

  const handleDragStart = (e: React.DragEvent, cellId: string) => {
    setDraggedCellId(cellId);
    e.dataTransfer.setData('text/plain', cellId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedCellId(null);
    setDropTargetKey(null);
  };

  const handleDropOnEmpty = (
    e: React.DragEvent,
    dayIndex: number,
    subRow: number,
    startSlot: number
  ) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain') || draggedCellId;
    if (sourceId) {
      onMoveOrSwapCell(sourceId, dayIndex, subRow, startSlot);
    }
    setDraggedCellId(null);
    setDropTargetKey(null);
  };

  const handleDropOnCell = (e: React.DragEvent, target: RoutineCell) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain') || draggedCellId;
    if (sourceId && sourceId !== target.id) {
      onMoveOrSwapCell(
        sourceId,
        target.dayIndex,
        target.subRow,
        target.startSlot,
        target.id
      );
    }
    setDraggedCellId(null);
    setDropTargetKey(null);
  };

  const formatTimeSlotTwoLines = (slot: string): [string, string] => {
    const parts = slot.split(/\s*-\s*/);
    if (parts.length >= 2) {
      return [`${parts[0].trim()} -`, parts[1].trim()];
    }
    return [slot, ''];
  };

  return (
    <div
      data-testid="routine-sheet"
      style={{ fontFamily: `"${schedule.globalFont}", "Plus Jakarta Sans", sans-serif` }}
      className={`w-full min-w-[1040px] max-w-[1380px] mx-auto rounded-lg border transition-colors duration-200 select-none ${
        isDarkSheet
          ? 'bg-slate-900 border-slate-700 text-slate-100 shadow-lg'
          : 'bg-white border-slate-200 text-slate-950 shadow-sm'
      } p-5 md:p-6`}
    >
      {/* Institution Header Block */}
      <button
        type="button"
        onClick={onSelectHeader}
        aria-label="Edit institution header and logo"
        data-active-inspector={inspectorTarget === 'header' ? 'true' : 'false'}
        className={`group relative w-full flex items-center justify-between gap-4 pb-3.5 px-2 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
          isDarkSheet ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'
        }`}
      >
        {/* Left spacer to keep institution block optically centered */}
        <div className="w-24 hidden sm:block shrink-0" aria-hidden="true" />

        {/* Centered Logo + Institution Titles */}
        <div className="flex items-center justify-center gap-3.5 flex-1 min-w-0">
          {customLogoUrl ? (
            <img
              src={customLogoUrl}
              alt="Institution logo"
              referrerPolicy="no-referrer"
              className="h-12 w-auto max-w-[64px] object-contain shrink-0"
            />
          ) : schedule.header.showDefaultCrest ? (
            <DefaultInstitutionCrest
              className="w-11 h-12 shrink-0"
              accent={schedule.header.departmentColor || '#16A34A'}
            />
          ) : null}

          <div className="text-center min-w-0">
            <h1
              className={`text-[15px] md:text-[17px] font-extrabold tracking-tight leading-snug ${
                isDarkSheet ? 'text-slate-50' : 'text-slate-950'
              }`}
            >
              {schedule.header.institutionName}
            </h1>
            <p
              style={{ color: schedule.header.departmentColor || '#16A34A' }}
              className="text-[12px] md:text-[13.5px] font-bold tracking-tight leading-snug"
            >
              {schedule.header.departmentName}
            </p>
            <p
              style={{ color: schedule.header.subtitleColor || '#DC2626' }}
              className="text-[12px] md:text-[13.5px] font-bold leading-snug mt-0.5"
            >
              {schedule.header.semesterSubtitle}
            </p>
          </div>
        </div>

        {/* Right Corner Section Code (e.g., 4.1 D / ALL) */}
        <div className="w-28 sm:w-32 shrink-0 text-right pr-1">
          {schedule.header.cornerCode && (
            <div
              className={`text-2xl md:text-3xl font-extrabold leading-none tracking-tight ${
                isDarkSheet ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              {schedule.header.cornerCode}
            </div>
          )}
          {schedule.header.cornerSub && (
            <div
              style={{ color: schedule.header.subtitleColor || '#DC2626' }}
              className="text-sm md:text-base font-extrabold leading-tight pr-4"
            >
              {schedule.header.cornerSub}
            </div>
          )}
        </div>
      </button>

      {/* Main Timetable Grid */}
      <div className="mt-1 overflow-x-auto">
        <table
          className={`w-full border-collapse table-fixed border-[1.5px] ${borderClass}`}
          aria-label="Class schedule routine grid"
        >
          <thead>
            <tr>
              <th
                scope="col"
                className={`w-[78px] border-[1.5px] ${borderClass} px-1.5 py-2 text-center align-middle ${
                  isDarkSheet ? 'bg-slate-800/80 text-slate-100' : 'bg-white text-slate-950'
                }`}
              >
                <div className="text-[11px] font-bold leading-tight">Time →</div>
                <div className="text-[11px] font-bold leading-tight mt-0.5">Day ↓</div>
              </th>
              {schedule.timeSlots.map((slot, idx) => {
                const [line1, line2] = formatTimeSlotTwoLines(slot);
                return (
                  <th
                    key={`${slot}-${idx}`}
                    scope="col"
                    className={`border-[1.5px] ${borderClass} px-1 py-2 text-center align-middle tabular-nums ${
                      isDarkSheet ? 'bg-slate-800/80 text-slate-100' : 'bg-white text-slate-950'
                    }`}
                  >
                    <div className="text-[10.5px] xl:text-[11px] font-bold leading-tight whitespace-nowrap">
                      {line1}
                    </div>
                    {line2 && (
                      <div className="text-[10.5px] xl:text-[11px] font-bold leading-tight whitespace-nowrap">
                        {line2}
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {schedule.days.map((dayLabel, dayIndex) => {
              const matrix = buildDayGrid(schedule, dayIndex);
              const subRowCount = matrix.length;

              return matrix.map((rowEntries, subRow) => (
                <tr key={`${dayLabel}-${dayIndex}-${subRow}`}>
                  {subRow === 0 && (
                    <th
                      scope="row"
                      rowSpan={subRowCount}
                      className={`border-[1.5px] ${borderClass} px-1 py-1.5 text-center align-middle text-[13px] md:text-[14px] font-extrabold tracking-tight ${
                        isDarkSheet ? 'bg-slate-800/60 text-slate-100' : 'bg-white text-slate-950'
                      }`}
                    >
                      {editingDayIndex === dayIndex ? (
                        <input
                          type="text"
                          autoFocus
                          aria-label={`Edit day name ${dayLabel}`}
                          value={editingDayDraft}
                          onChange={(e) => setEditingDayDraft(e.target.value)}
                          onBlur={() => commitDayEdit(dayIndex)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitDayEdit(dayIndex);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingDayIndex(null);
                            }
                          }}
                          className={`w-full max-w-[66px] mx-auto text-center text-[13px] md:text-[14px] font-extrabold rounded px-1 py-0.5 border border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 ${
                            isDarkSheet
                              ? 'bg-slate-900 text-slate-50'
                              : 'bg-teal-50/60 text-slate-950'
                          }`}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!onRenameDay) return;
                            setEditingDayIndex(dayIndex);
                            setEditingDayDraft(dayLabel);
                          }}
                          title="Click to rename day"
                          aria-label={`Rename day ${dayLabel}`}
                          className={`w-full h-full min-h-[36px] px-1 py-1 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                            onRenameDay
                              ? isDarkSheet
                                ? 'hover:bg-slate-700/70 cursor-text'
                                : 'hover:bg-slate-100 cursor-text'
                              : ''
                          }`}
                        >
                          {dayLabel}
                        </button>
                      )}
                    </th>
                  )}

                  {rowEntries.map((entry, slotIndex) => {
                    if (entry.type === 'covered') return null;

                    const key = `${dayIndex}-${subRow}-${slotIndex}`;
                    const isDropHere = dropTargetKey === key;

                    if (entry.type === 'empty') {
                      const isCompactEmpty = subRowCount > 1 && entry.rowSpan === 1;
                      return (
                        <td
                          key={key}
                          rowSpan={entry.rowSpan}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dropTargetKey !== key) setDropTargetKey(key);
                          }}
                          onDragLeave={() => {
                            if (dropTargetKey === key) setDropTargetKey(null);
                          }}
                          onDrop={(e) => handleDropOnEmpty(e, dayIndex, subRow, slotIndex)}
                          className={`border-[1.5px] ${borderClass} p-0 align-middle transition-colors ${
                            isCompactEmpty ? 'h-[62px]' : 'h-[86px]'
                          } ${
                            isDropHere
                              ? 'bg-teal-500/20 ring-2 ring-inset ring-teal-500'
                              : isDarkSheet
                                ? 'bg-slate-900 hover:bg-slate-800/70'
                                : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onCreateCellAt(dayIndex, subRow, slotIndex)}
                            aria-label={`Add class on ${dayLabel} at ${schedule.timeSlots[slotIndex]}`}
                            className="group w-full h-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600"
                          >
                            <Plus
                              className={`w-3.5 h-3.5 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-80 transition-opacity ${
                                isDarkSheet ? 'text-slate-400' : 'text-slate-400'
                              }`}
                            />
                          </button>
                        </td>
                      );
                    }

                    const { cell, colSpan, rowSpan } = entry;
                    const isSelected = selectedCellId === cell.id;
                    const isDragging = draggedCellId === cell.id;
                    const safeUrl = sanitizeHyperlink(cell.hyperlink);

                    let resolvedBg = cell.bgColor || '#FFFFFF';
                    if (isDarkSheet && resolvedBg.toUpperCase() === '#FFFFFF') {
                      resolvedBg = '#1E293B';
                    }
                    const isDarkFill = getRelativeLuminance(resolvedBg) < 0.36;
                    const inkColor =
                      cell.style?.textColor || (isDarkFill ? '#F8FAFC' : '#0F172A');
                    const roomColor = isDarkFill
                      ? '#FCA5A5'
                      : schedule.roomHighlightColor || '#DC2626';

                    const cellFontSize = cell.style?.fontSize ?? schedule.globalFontSize;
                    const cellFontFamily = cell.style?.fontFamily
                      ? `"${cell.style.fontFamily}", sans-serif`
                      : undefined;

                    const headerLine = [cell.courseCode, cell.sectionTag]
                      .filter(Boolean)
                      .join(' ');

                    const cellTextAlign = cell.style?.textAlign ?? 'center';
                    const buttonAlignClass =
                      cellTextAlign === 'left'
                        ? 'justify-between text-left px-2'
                        : cellTextAlign === 'right'
                          ? 'justify-end text-right px-2'
                          : 'justify-center text-center px-1.5';
                    const textStackAlignClass =
                      cellTextAlign === 'left'
                        ? 'items-start text-left flex-1'
                        : cellTextAlign === 'right'
                          ? 'items-end text-right flex-1'
                          : 'items-center text-center';

                    const isCompactVertical = subRowCount > 1 && rowSpan === 1;

                    return (
                      <td
                        key={cell.id}
                        colSpan={colSpan}
                        rowSpan={rowSpan}
                        style={{ backgroundColor: resolvedBg }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetKey !== key) setDropTargetKey(key);
                        }}
                        onDragLeave={() => {
                          if (dropTargetKey === key) setDropTargetKey(null);
                        }}
                        onDrop={(e) => handleDropOnCell(e, cell)}
                        className={`relative border-[1.5px] ${borderClass} p-0 align-middle transition-shadow ${
                          isCompactVertical ? 'h-[62px]' : 'h-[86px]'
                        } ${
                          isDropHere
                            ? 'ring-2 ring-inset ring-teal-600'
                            : isSelected
                              ? 'ring-2 ring-inset ring-teal-600'
                              : ''
                        } ${isDragging ? 'opacity-50' : 'opacity-100'}`}
                      >
                        <div className="relative w-full h-full flex items-center justify-center">
                          <button
                            type="button"
                            draggable
                            onDragStart={(e) => handleDragStart(e, cell.id)}
                            onDragEnd={handleDragEnd}
                            onClick={() => onSelectCell(cell.id)}
                            aria-label={`Edit ${headerLine || 'class'} ${cell.courseTitle} on ${dayLabel} at ${schedule.timeSlots[slotIndex]}`}
                            aria-pressed={isSelected}
                            data-text-align={cellTextAlign}
                            style={{
                              color: inkColor,
                              fontSize: `${cellFontSize}px`,
                              fontFamily: cellFontFamily,
                            }}
                            className={`w-full h-full py-1 flex items-center gap-2 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${buttonAlignClass} ${
                              cell.style?.italic ? 'italic' : ''
                            } ${cell.style?.bold === false ? 'font-medium' : 'font-bold'}`}
                          >
                            <div
                              className={`min-w-0 flex flex-col justify-center leading-[1.22] ${textStackAlignClass}`}
                            >
                              {headerLine && (
                                <span
                                  className={`break-words ${
                                    cell.style?.underline ? 'underline underline-offset-2' : ''
                                  }`}
                                >
                                  {headerLine}
                                </span>
                              )}
                              {cell.courseTitle && (
                                <span
                                  className={`break-words text-[0.94em] ${
                                    cell.style?.underline ? 'underline underline-offset-2' : ''
                                  }`}
                                >
                                  {cell.courseTitle}
                                </span>
                              )}
                              {schedule.mode === 'detailed' && cell.teacherShort && (
                                <span
                                  className="text-[0.8em] font-semibold mt-0.5 opacity-85"
                                  style={{
                                    color: isDarkFill ? '#CBD5E1' : '#334155',
                                  }}
                                >
                                  ({cell.teacherShort})
                                </span>
                              )}
                              {cell.customNote && (
                                <span
                                  className="text-[0.76em] font-normal italic mt-0.5 opacity-80"
                                  style={{
                                    color: isDarkFill ? '#CBD5E1' : '#475569',
                                  }}
                                >
                                  {cell.customNote}
                                </span>
                              )}
                              {cell.room && (
                                <span
                                  style={{ color: roomColor }}
                                  className={`font-bold tabular-nums text-[0.92em] ${
                                    isCompactVertical ? 'mt-0.5' : 'mt-1.5'
                                  }`}
                                >
                                  [{cell.room}]
                                </span>
                              )}
                            </div>

                            {(() => {
                              const customIcon = cell.customIconId
                                ? customIcons.find((ci) => ci.id === cell.customIconId)
                                : undefined;
                              if (customIcon) {
                                return (
                                  <img
                                    src={customIcon.dataUrl}
                                    alt=""
                                    data-testid="custom-cell-icon"
                                    className={`${
                                      colSpan >= 2 ? 'w-7 h-7' : 'w-5 h-5'
                                    } object-contain shrink-0`}
                                  />
                                );
                              }
                              if (cell.icon && cell.icon !== 'none') {
                                return (
                                  <CellTechnicalIcon
                                    id={cell.icon}
                                    color={inkColor}
                                    className={`${
                                      colSpan >= 2 ? 'w-7 h-7' : 'w-5 h-5'
                                    } shrink-0`}
                                  />
                                );
                              }
                              return null;
                            })()}
                          </button>

                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open link for ${headerLine || cell.courseTitle}`}
                              title={safeUrl}
                              onClick={(e) => e.stopPropagation()}
                              className="absolute top-1 right-1 p-1 rounded hover:bg-black/10 transition-colors"
                              style={{ color: inkColor }}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>

      {/* Detailed Mode Course & Instructor Legend Table */}
      {schedule.mode === 'detailed' &&
        schedule.showLegendInDetailed &&
        schedule.courseLegend.length > 0 && (
          <div className="mt-5 max-w-[960px] mx-auto" data-testid="teacher-legend">
            <table
              className={`w-full border-collapse text-xs border ${
                isDarkSheet ? 'border-slate-600 text-slate-200' : 'border-slate-800 text-slate-900'
              }`}
              aria-label="Course and instructor legend"
            >
              <thead>
                <tr className={isDarkSheet ? 'bg-slate-800' : 'bg-slate-100'}>
                  <th className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1.5 text-left font-bold w-[13%]`}>
                    Course No
                  </th>
                  <th className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1.5 text-left font-bold w-[30%]`}>
                    Course Title
                  </th>
                  <th className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1.5 text-center font-bold w-[9%] tabular-nums`}>
                    Credit
                  </th>
                  <th className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1.5 text-center font-bold w-[13%]`}>
                    Section
                  </th>
                  <th className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1.5 text-left font-bold w-[35%]`}>
                    Course Teacher
                  </th>
                </tr>
              </thead>
              <tbody>
                {schedule.courseLegend.map((item, idx) => (
                  <tr key={`${item.courseCode}-${idx}`}>
                    <td className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1 font-semibold tabular-nums`}>
                      {item.courseCode}
                    </td>
                    <td className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1`}>
                      {item.courseTitle}
                    </td>
                    <td className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1 text-center tabular-nums`}>
                      {item.creditHour || '—'}
                    </td>
                    <td className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1 text-center`}>
                      {item.section || '—'}
                    </td>
                    <td className={`border ${isDarkSheet ? 'border-slate-600' : 'border-slate-800'} px-2.5 py-1`}>
                      {item.teacherName || 'TBA'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {/* Optional User Footnote */}
      {schedule.header.footnote && schedule.header.footnote.trim() && (
        <p
          className={`mt-3 text-xs ${
            isDarkSheet ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {schedule.header.footnote}
        </p>
      )}
    </div>
  );
};
