import React from 'react';
import { CellIconId } from '../types/routine';

export interface CellIconMeta {
  id: CellIconId;
  label: string;
}

export const CELL_ICON_OPTIONS: CellIconMeta[] = [
  { id: 'none', label: 'None' },
  { id: 'cpu', label: 'Microchip' },
  { id: 'radio', label: 'Antenna' },
  { id: 'circuit', label: 'Circuit' },
  { id: 'zap', label: 'Power' },
  { id: 'flask', label: 'Lab' },
  { id: 'code', label: 'Code' },
  { id: 'calculator', label: 'Math' },
  { id: 'atom', label: 'Physics' },
  { id: 'book', label: 'Reading' },
  { id: 'wrench', label: 'Workshop' },
  { id: 'compass', label: 'Drafting' },
  { id: 'layers', label: 'Systems' },
];

/**
 * Returns raw inner SVG markup for each crisp 24x24 technical icon.
 * Shared identically between React UI rendering and high-DPI Canvas/PDF export.
 */
export function getCellIconSvgInner(id: CellIconId, color = 'currentColor'): string {
  switch (id) {
    case 'cpu':
      return `
        <rect x="6" y="6" width="12" height="12" rx="1.5" fill="none" stroke="${color}" stroke-width="2"/>
        <rect x="9" y="9" width="6" height="6" fill="${color}"/>
        <path d="M9 2v4M12 2v4M15 2v4M9 18v4M12 18v4M15 18v4M2 9h4M2 12h4M2 15h4M18 9h4M18 12h4M18 15h4" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'radio':
      return `
        <path d="M12 10L8 21M12 10l4 11M9.2 17.5h5.6M10.2 14.5h3.6" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="12" cy="9.5" r="1.5" fill="${color}"/>
        <path d="M8.5 6.5a5 5 0 0 0 0 6M15.5 6.5a5 5 0 0 1 0 6M5.8 4.2a8.5 8.5 0 0 0 0 10.6M18.2 4.2a8.5 8.5 0 0 1 0 10.6" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>
      `;
    case 'circuit':
      return `
        <circle cx="6" cy="6" r="2.2" fill="none" stroke="${color}" stroke-width="1.8"/>
        <circle cx="18" cy="18" r="2.2" fill="none" stroke="${color}" stroke-width="1.8"/>
        <path d="M8.2 6H12v4.5M9.5 10.5h5M9.5 13.5h5M12 13.5V18h3.8" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case 'zap':
      return `<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
    case 'flask':
      return `
        <path d="M9 3h6M10 3v5.5L4.8 18.2A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.8L14 8.5V3" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M7.5 15h9" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>
      `;
    case 'code':
      return `<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'calculator':
      return `
        <rect x="4" y="2.5" width="16" height="19" rx="2" fill="none" stroke="${color}" stroke-width="1.9"/>
        <rect x="7.5" y="6" width="9" height="3.5" rx="0.5" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>
      `;
    case 'atom':
      return `
        <circle cx="12" cy="12" r="2" fill="${color}"/>
        <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)" fill="none" stroke="${color}" stroke-width="1.7"/>
        <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)" fill="none" stroke="${color}" stroke-width="1.7"/>
      `;
    case 'book':
      return `
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21V5.5zM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 21V5.5z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>
      `;
    case 'wrench':
      return `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.7 3.7z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'compass':
      return `
        <circle cx="12" cy="12" r="9" fill="none" stroke="${color}" stroke-width="1.8"/>
        <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>
      `;
    case 'layers':
      return `<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    default:
      return '';
  }
}

export function getCellIconDataUrl(id: CellIconId, color = '#111827'): string | null {
  if (!id || id === 'none') return null;
  const inner = getCellIconSvgInner(id, color);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24">${inner}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const CellTechnicalIcon: React.FC<{
  id?: CellIconId;
  className?: string;
  color?: string;
}> = ({ id, className = 'w-6 h-6 shrink-0', color = 'currentColor' }) => {
  if (!id || id === 'none') return null;

  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      {id === 'cpu' && (
        <>
          <rect x="6" y="6" width="12" height="12" rx="1.5" stroke={color} strokeWidth="2" />
          <rect x="9" y="9" width="6" height="6" fill={color} />
          <path
            d="M9 2v4M12 2v4M15 2v4M9 18v4M12 18v4M15 18v4M2 9h4M2 12h4M2 15h4M18 9h4M18 12h4M18 15h4"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
      {id === 'radio' && (
        <>
          <path
            d="M12 10L8 21M12 10l4 11M9.2 17.5h5.6M10.2 14.5h3.6"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="9.5" r="1.5" fill={color} />
          <path
            d="M8.5 6.5a5 5 0 0 0 0 6M15.5 6.5a5 5 0 0 1 0 6M5.8 4.2a8.5 8.5 0 0 0 0 10.6M18.2 4.2a8.5 8.5 0 0 1 0 10.6"
            stroke={color}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </>
      )}
      {id === 'circuit' && (
        <>
          <circle cx="6" cy="6" r="2.2" stroke={color} strokeWidth="1.8" />
          <circle cx="18" cy="18" r="2.2" stroke={color} strokeWidth="1.8" />
          <path
            d="M8.2 6H12v4.5M9.5 10.5h5M9.5 13.5h5M12 13.5V18h3.8"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {id === 'zap' && (
        <polygon
          points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {id === 'flask' && (
        <>
          <path
            d="M9 3h6M10 3v5.5L4.8 18.2A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.8L14 8.5V3"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M7.5 15h9" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {id === 'code' && (
        <path
          d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {id === 'calculator' && (
        <>
          <rect x="4" y="2.5" width="16" height="19" rx="2" stroke={color} strokeWidth="1.9" />
          <rect x="7.5" y="6" width="9" height="3.5" rx="0.5" stroke={color} strokeWidth="1.6" />
          <path
            d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      )}
      {id === 'atom' && (
        <>
          <circle cx="12" cy="12" r="2" fill={color} />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(35 12 12)"
            stroke={color}
            strokeWidth="1.7"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(-35 12 12)"
            stroke={color}
            strokeWidth="1.7"
          />
        </>
      )}
      {id === 'book' && (
        <path
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21V5.5zM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 21V5.5z"
          stroke={color}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {id === 'wrench' && (
        <path
          d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.7 3.7z"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {id === 'compass' && (
        <>
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" />
          <polygon
            points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"
            stroke={color}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </>
      )}
      {id === 'layers' && (
        <path
          d="M12 3l9 4.5-9 4.5-9-4.5L12 3zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export function getDefaultCrestSvgDataUrl(accent = '#16A34A'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="108" viewBox="0 0 64 72">
    <path d="M6 6h52v34c0 14-12 23-26 27C18 63 6 54 6 40V6z" fill="#ffffff" stroke="#1e293b" stroke-width="2.6"/>
    <path d="M11 11h42v12H11z" fill="${accent}"/>
    <path d="M20 30c4 0 8 1.5 12 4 4-2.5 8-4 12-4v15c-4 0-8 1.4-12 3.8-4-2.4-8-3.8-12-3.8V30z" fill="${accent}" opacity="0.9"/>
    <path d="M32 34v14.8" stroke="#ffffff" stroke-width="2"/>
    <circle cx="32" cy="56" r="2.2" fill="#1e293b"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DefaultInstitutionCrest: React.FC<{
  className?: string;
  accent?: string;
}> = ({ className = 'w-11 h-12 shrink-0', accent = '#16A34A' }) => (
  <svg viewBox="0 0 64 72" className={className} aria-label="Institution emblem">
    <path
      d="M6 6h52v34c0 14-12 23-26 27C18 63 6 54 6 40V6z"
      fill="#ffffff"
      stroke="#1e293b"
      strokeWidth="2.6"
    />
    <path d="M11 11h42v12H11z" fill={accent} />
    <path
      d="M20 30c4 0 8 1.5 12 4 4-2.5 8-4 12-4v15c-4 0-8 1.4-12 3.8-4-2.4-8-3.8-12-3.8V30z"
      fill={accent}
      opacity="0.9"
    />
    <path d="M32 34v14.8" stroke="#ffffff" strokeWidth="2" />
    <circle cx="32" cy="56" r="2.2" fill="#1e293b" />
  </svg>
);
