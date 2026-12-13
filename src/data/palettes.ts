import { ColorPalette, FontFamilyId } from '../types/routine';

export const FONT_FAMILIES: { id: FontFamilyId; label: string; sample: string }[] = [
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', sample: 'Clean Academic' },
  { id: 'DM Sans', label: 'DM Sans', sample: 'Geometric Minimal' },
  { id: 'Liberation Serif', label: 'Liberation Serif', sample: 'Standard Document' },
  { id: 'Merriweather', label: 'Merriweather', sample: 'Classic Serif' },
  { id: 'Manrope', label: 'Manrope', sample: 'Modern Technical' },
  { id: 'Outfit', label: 'Outfit', sample: 'Crisp Display' },
  { id: 'Montserrat', label: 'Montserrat', sample: 'Geometric Editorial' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', sample: 'Monospace Grid' },
];

export const MIN_FONT_SIZE = 7;
export const MAX_FONT_SIZE = 22;
export const FONT_SIZE_OPTIONS: number[] = Array.from(
  { length: MAX_FONT_SIZE - MIN_FONT_SIZE + 1 },
  (_, i) => MIN_FONT_SIZE + i
);

export const COLOR_PALETTES: ColorPalette[] = [
  {
    id: 'academic-pastel',
    name: 'Academic Pastel',
    description: 'Clean university tones inspired by classic engineering timetables',
    colors: [
      '#D9E2FF', // Soft periwinkle (Adv. Comm)
      '#C5F5D4', // Mint green (Control I)
      '#D2E8EE', // Ice teal (VLSI I)
      '#FCE4F2', // Blush pink (Fab)
      '#F3BEB0', // Peach coral (Power System)
      '#63AAB8', // Slate teal (PPE)
      '#FEF3C7', // Soft amber
      '#E9D5FF', // Lavender mist
    ],
    labColors: ['#FFFFFF', '#F4FCE3'],
    roomColor: '#DC2626',
    deptColor: '#16A34A',
    subColor: '#DC2626',
  },
  {
    id: 'nordic-slate',
    name: 'Nordic Slate',
    description: 'Cool architectural tints with calm blue-gray contrast',
    colors: [
      '#DBEAFE',
      '#E0F2FE',
      '#CCFBF1',
      '#E2E8F0',
      '#E0E7FF',
      '#BAE6FD',
      '#D1FAE5',
      '#F1F5F9',
    ],
    labColors: ['#F8FAFC', '#ECFEFF'],
    roomColor: '#1D4ED8',
    deptColor: '#0F766E',
    subColor: '#334155',
  },
  {
    id: 'botanical-studio',
    name: 'Botanical Studio',
    description: 'Soft sage, eucalyptus, sand, and muted terracotta',
    colors: [
      '#DCFCE7',
      '#FEF9C3',
      '#FFEDD5',
      '#E6F4EA',
      '#F5E6D3',
      '#D8F3DC',
      '#FDE2E4',
      '#E2ECE9',
    ],
    labColors: ['#FFFFFF', '#F7FEE7'],
    roomColor: '#B45309',
    deptColor: '#15803D',
    subColor: '#9A3412',
  },
  {
    id: 'editorial-vivid',
    name: 'Editorial Vivid',
    description: 'Distinct saturated hues for quick visual scanning',
    colors: [
      '#BFDBFE',
      '#A7F3D0',
      '#FBCFE8',
      '#FDE68A',
      '#FED7AA',
      '#C7D2FE',
      '#99F6E4',
      '#FECACA',
    ],
    labColors: ['#F8FAFC', '#FEFCE8'],
    roomColor: '#B91C1C',
    deptColor: '#047857',
    subColor: '#1D4ED8',
  },
  {
    id: 'monochrome-ink',
    name: 'Monochrome Print',
    description: 'Ink-saving grayscale fills optimized for black & white laser printing',
    colors: [
      '#F1F5F9',
      '#E2E8F0',
      '#F8FAFC',
      '#E5E7EB',
      '#F3F4F6',
      '#CBD5E1',
      '#FAFAFA',
      '#E4E4E7',
    ],
    labColors: ['#FFFFFF', '#F4F4F5'],
    roomColor: '#111827',
    deptColor: '#334155',
    subColor: '#0F172A',
  },
];

export const SWATCH_COLORS: string[] = [
  '#FFFFFF',
  '#F4FCE3',
  '#D9E2FF',
  '#C5F5D4',
  '#D2E8EE',
  '#FCE4F2',
  '#F3BEB0',
  '#63AAB8',
  '#FEF3C7',
  '#E9D5FF',
  '#DBEAFE',
  '#FED7AA',
  '#CCFBF1',
  '#FECACA',
  '#E2E8F0',
  '#1E293B',
];

export function getPaletteById(id: string): ColorPalette {
  return COLOR_PALETTES.find((p) => p.id === id) ?? COLOR_PALETTES[0];
}
