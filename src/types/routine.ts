export type RoutineMode = 'simple' | 'detailed';

export type SheetTheme = 'paper' | 'dark';

export type FontFamilyId =
  | 'Plus Jakarta Sans'
  | 'DM Sans'
  | 'Manrope'
  | 'Outfit'
  | 'Merriweather'
  | 'JetBrains Mono';

export type CellIconId =
  | 'none'
  | 'cpu'
  | 'radio'
  | 'circuit'
  | 'zap'
  | 'flask'
  | 'code'
  | 'book'
  | 'calculator'
  | 'atom'
  | 'wrench'
  | 'compass'
  | 'layers';

export type CellTextAlign = 'left' | 'center' | 'right';

export interface CellTextStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: CellTextAlign;
  fontSize?: number;
  fontFamily?: FontFamilyId;
  textColor?: string;
}

export interface CustomCellIcon {
  id: string;
  name: string;
  dataUrl: string;
}

export interface RoutineCell {
  id: string;
  dayIndex: number;
  subRow: number;
  rowSpan: number;
  startSlot: number;
  colSpan: number;
  courseCode: string;
  courseTitle: string;
  sectionTag?: string;
  room: string;
  teacherShort?: string;
  teacherFull?: string;
  customNote?: string;
  hyperlink?: string;
  icon?: CellIconId;
  customIconId?: string;
  bgColor: string;
  style?: CellTextStyle;
  isLab?: boolean;
}

export interface CourseLegendItem {
  courseCode: string;
  courseTitle: string;
  creditHour?: string;
  section?: string;
  teacherName: string;
}

export interface RoutineHeader {
  institutionName: string;
  departmentName: string;
  semesterSubtitle: string;
  cornerCode: string;
  cornerSub: string;
  showDefaultCrest: boolean;
  departmentColor: string;
  subtitleColor: string;
  footnote?: string;
}

export interface RoutineSchedule {
  id: string;
  header: RoutineHeader;
  days: string[];
  daySubRows: number[];
  timeSlots: string[];
  cells: RoutineCell[];
  courseLegend: CourseLegendItem[];
  paletteId: string;
  globalFont: FontFamilyId;
  globalFontSize: number;
  mode: RoutineMode;
  showLegendInDetailed: boolean;
  sheetTheme: SheetTheme;
  roomHighlightColor: string;
  updatedAt: number;
}

export interface ColorPalette {
  id: string;
  name: string;
  description: string;
  colors: string[];
  labColors: string[];
  roomColor: string;
  deptColor: string;
  subColor: string;
}

export type ExportFormat = 'pdf' | 'png' | 'jpeg';
export type ExportPaperSize = 'a4' | 'letter' | 'legal' | 'a3' | 'hd169';
export type ExportOrientation = 'landscape' | 'portrait';

export interface ExportOptions {
  format: ExportFormat;
  paperSize: ExportPaperSize;
  orientation: ExportOrientation;
  includeLegend: boolean;
  scale: number;
  watermarkText: string;
}
