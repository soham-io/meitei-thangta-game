import { X } from 'lucide-react';
import { MOVE_GLOSSARY } from '../game/moves';

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
}

export function GlossaryModal({ open, onClose }: GlossaryModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-title"
    >
      <div className="relative w-full max-w-3xl max-h-[86vh] flex flex-col dojo-panel overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#b89254]/70" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-[#4c3c29]">
          <div>
            <h2 id="glossary-title" className="font-display text-xl font-bold tracking-wide text-[#e8c67d]">
              Thang-Ta Move Glossary
            </h2>
            <p className="text-xs text-[#b8ae9f] mt-0.5">
              Huyen Langlon · Fight from the 45-degree Nongsha Phirep stance
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 dojo-btn"
            aria-label="Close Glossary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-4">
          <div className="divide-y divide-[#3a2e20]">
            <div className="grid grid-cols-12 gap-3 pb-2 text-xs font-medium text-[#a99c8a]">
              <div className="col-span-4 sm:col-span-3">Input</div>
              <div className="col-span-4 sm:col-span-4">Move Name</div>
              <div className="col-span-4 sm:col-span-5">Technique</div>
            </div>

            {MOVE_GLOSSARY.map((move) => (
              <div
                key={move.id}
                className="grid grid-cols-12 gap-3 py-3 text-sm items-center"
              >
                <div className="col-span-4 sm:col-span-3 font-mono-tabular text-xs font-semibold text-[#e2b462]">
                  {move.inputLabel}
                </div>
                <div className="col-span-4 sm:col-span-4 font-display font-semibold text-[#efe8dc]">
                  {move.name}
                </div>
                <div className="col-span-4 sm:col-span-5 text-xs sm:text-sm text-[#cec5b6]">
                  {move.technique}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-12 gap-3 py-3 text-sm items-center">
              <div className="col-span-4 sm:col-span-3 font-mono-tabular text-xs font-semibold text-[#e2b462]">
                S / Hold Back
              </div>
              <div className="col-span-4 sm:col-span-4 font-display font-semibold text-[#efe8dc]">
                Phidup / Hanba Guard
              </div>
              <div className="col-span-4 sm:col-span-5 text-xs sm:text-sm text-[#cec5b6]">
                Low crouch / timed parry &amp; block stance
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#4c3c29] text-xs text-[#b8ae9f] leading-relaxed">
            <strong className="text-[#ebe3d4]">Desktop Controls:</strong> W A S D to move and crouch (S), Space to jump, J for Blade, K for Kick, J + K (at 50%+ Focus) for Khujeng Leibi. Timing Guard or Back right before impact triggers a <span className="text-[#e2b462]">Hanba Parry</span>.
          </div>
        </div>
      </div>
    </div>
  );
}
