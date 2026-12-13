import React, { useEffect } from 'react';
import {
  Download,
  FileUp,
  GripVertical,
  ImagePlus,
  Layers,
  Moon,
  Palette,
  ShieldCheck,
  Type,
  Users,
  X,
} from 'lucide-react';

interface FeaturesModalProps {
  open: boolean;
  onClose: () => void;
}

const STUDIO_FEATURES = [
  {
    icon: FileUp,
    title: 'PDF, Image & Ctrl+V Paste',
    description:
      'Click Upload Routine to drop, browse, or press Ctrl+V inside the upload window to paste a PDF or image.',
  },
  {
    icon: GripVertical,
    title: 'Drag, Copy, Merge & Split',
    description:
      'Drag cells to move or swap. Use Ctrl+C/V to copy/paste, Ctrl+D to duplicate, or merge and split slots.',
  },
  {
    icon: Users,
    title: 'Simple & Detailed Modes',
    description:
      'Toggle Simple for a clean student view or Detailed to show teachers and the course legend.',
  },
  {
    icon: Palette,
    title: 'Palettes & Cell Colors',
    description:
      'Switch global palettes in the toolbar, or select a cell to recolor it or all slots of that course.',
  },
  {
    icon: Type,
    title: 'Typography, Alignment & Links',
    description:
      'Edit text, font, size (7px–22px), bold/italic/underline, alignment, notes, and URLs that stay clickable in exported PDFs.',
  },
  {
    icon: ImagePlus,
    title: 'Logo & Custom SVG/PNG Icons',
    description:
      'Upload your institution emblem in Header & Logo, or click + Add Icon in a cell to upload SVG/PNG icons.',
  },
  {
    icon: Download,
    title: 'Multi-Size Export',
    description:
      'Click Export to save PDF, PNG, or JPG in A4, Letter, Legal, A3, or 16:9 HD with a THP watermark.',
  },
  {
    icon: Moon,
    title: 'Dark Mode & Sheet Theme',
    description:
      'Toggle Light/Dark in the top bar, or switch the timetable surface between Paper and Dark Sheet.',
  },
  {
    icon: Layers,
    title: 'Editable Days, Slots & Blank Grid',
    description:
      'Click any day label or open Sheet Settings to add/edit days (e.g. FRI, SAT, SUN), time slots, or start a Blank Grid.',
  },
  {
    icon: ShieldCheck,
    title: 'Private Session',
    description:
      'Schedule text auto-saves locally; uploaded PDFs, images, logos, and icons stay in memory only.',
  },
];

export const FeaturesModal: React.FC<FeaturesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="features-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="features-modal-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              RoutinePro by THP — Studio Features
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Everything you can do to extract, customize, and export clean class schedules.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close features dialog"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STUDIO_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <div className="p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-400 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {feat.title}
                    </h3>
                    <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
