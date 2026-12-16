import { X } from 'lucide-react';
import { MOVE_GLOSSARY } from '../game/moves';

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
}

const categoryClass =
  'inline-flex rounded border px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold tracking-wide';

function MoveStatus() {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      <span className={`${categoryClass} border-[#8e6d3b]/70 bg-[#8e6d3b]/15 text-[#e2bd78]`}>
        Game-inspired move name
      </span>
      <span className={`${categoryClass} border-stone-600/70 bg-black/20 text-stone-300`}>
        Exact term unverified
      </span>
    </div>
  );
}

export function GlossaryModal({ open, onClose }: GlossaryModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-title"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col dojo-panel overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#b89254]/70" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#b89254]/70" />

        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#4c3c29] sm:px-6">
          <div className="min-w-0">
            <h2 id="glossary-title" className="font-display text-lg sm:text-xl font-bold tracking-wide leading-tight text-[#e8c67d]">
              Thang-Ta-Inspired Combat Move Glossary
            </h2>
            <p className="text-xs text-[#b8ae9f] mt-1 leading-relaxed">
              Game-inspired combat moves influenced by Huyen Langlon, the traditional martial art of Manipur.
            </p>
          </div>
          <button onClick={onClose} className="p-2 dojo-btn shrink-0" aria-label="Close Glossary">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 sm:px-6">
          <p className="mb-4 border-l-2 border-[#b89254]/70 bg-black/20 px-3 py-2 text-xs leading-relaxed text-[#d3c8b6]">
            <strong className="text-[#e2bd78]">Note:</strong> This glossary contains game-designed move names, controller inputs, and fictionalised technique descriptions inspired by Thang-Ta. It is not an authoritative reference to traditional Thang-Ta terminology or training.
          </p>

          <div className="mb-5 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <section className="rounded border border-[#8e6d3b]/50 bg-[#8e6d3b]/10 p-3">
              <h3 className="font-display text-sm font-bold text-[#e2bd78]">
                Traditional terminology (verified)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cec5b6]">
                Manipur University of Culture describes Thang-Ta as a Manipuri martial art associated with sword (Thang) and spear (Ta), and lists “khutlon,” “Khonglon,” and “SaritSarak” among its forms. These references do not verify the full game move names below.
              </p>
            </section>
            <section className="rounded border border-[#8e6d3b]/40 bg-black/20 p-3">
              <h3 className="font-display text-sm font-bold text-[#e2bd78]">
                Game-inspired move names
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cec5b6]">
                Names below are retained as labels for this game’s moves and input mappings. Their technique descriptions are fictionalised game depictions.
              </p>
            </section>
            <section className="rounded border border-stone-600/60 bg-black/20 p-3">
              <h3 className="font-display text-sm font-bold text-stone-200">
                Unverified terminology
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cec5b6]">
                Exact full forms and meanings—including Khutlon Yanba, Leikak Thang, Lanikak Thang, the in-game spelling Lankak Thang, Yanna-Thang Lenba, Khongthang, Khonglon Yanba, Longkhrou Khong, Chong-Khong, Khujeng Leibi, and Phidup / Hanba Guard—need confirmation from a qualified practitioner.
              </p>
            </section>
          </div>

          <div className="divide-y divide-[#3a2e20]">
            <div className="hidden grid-cols-12 gap-3 pb-2 text-xs font-medium text-[#a99c8a] sm:grid">
              <div className="col-span-3">Input</div>
              <div className="col-span-4">Move name and status</div>
              <div className="col-span-5">Game depiction</div>
            </div>

            {MOVE_GLOSSARY.map((move) => (
              <div key={move.id} className="grid grid-cols-1 items-start gap-1.5 py-3 text-sm sm:grid-cols-12 sm:gap-3">
                <div className="font-mono-tabular text-xs font-semibold text-[#e2b462] sm:col-span-3 sm:pt-1">
                  <span className="sm:hidden text-[10px] font-sans font-medium uppercase tracking-wide text-[#a99c8a]">Input · </span>
                  {move.inputLabel}
                </div>
                <div className="sm:col-span-4">
                  <div className="font-display font-semibold text-[#efe8dc]">{move.name}</div>
                  <MoveStatus />
                </div>
                <div className="text-xs leading-relaxed text-[#cec5b6] sm:col-span-5">
                  <span className="font-semibold text-[#d9c18f]">Game depiction: </span>
                  {move.technique}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-1 items-start gap-1.5 py-3 text-sm sm:grid-cols-12 sm:gap-3">
              <div className="font-mono-tabular text-xs font-semibold text-[#e2b462] sm:col-span-3 sm:pt-1">
                <span className="sm:hidden text-[10px] font-sans font-medium uppercase tracking-wide text-[#a99c8a]">Input · </span>
                Shift / Hold Back
              </div>
              <div className="sm:col-span-4">
                <div className="font-display font-semibold text-[#efe8dc]">Phidup / Hanba Guard</div>
                <MoveStatus />
              </div>
              <div className="text-xs leading-relaxed text-[#cec5b6] sm:col-span-5">
                <span className="font-semibold text-[#d9c18f]">Game depiction: </span>
                Low crouch and timed guard/parry in this game’s combat system.
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-[#4c3c29] pt-4 text-xs leading-relaxed text-[#b8ae9f]">
            <p>
              <strong className="text-[#ebe3d4]">Desktop controls:</strong> W/A/D to move, S to crouch, Space to jump, Shift to guard, J for Blade, K for Kick, and J + K (at 50%+ Focus) for the game’s Khujeng Leibi move. Jump, then press K while airborne for Chong-Khong. A timed guard can trigger the game’s parry effect.
            </p>
          </div>

          <section className="mt-5 border-t border-[#4c3c29] pt-4">
            <h3 className="font-display text-base font-bold tracking-wide text-[#e2bd78]">About Thang-Ta</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#cec5b6]">
              Thang-Ta is a traditional martial art of Manipur, India, associated with the use of sword (Thang) and spear (Ta). The sources below support this general context and selected terminology; they do not establish the game’s individual move names as traditional techniques.
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed">
              <li>
                <a className="text-[#dcb86e] underline decoration-[#8a6c3e] underline-offset-2 hover:text-[#f1d69d]" href="https://muc.ac.in/dept_thang_ta.html" target="_blank" rel="noreferrer">
                  Manipur University of Culture — Department of Thang-Ta
                </a>
                <span className="text-[#b8ae9f]"> (educational source)</span>
              </li>
              <li>
                <a className="text-[#dcb86e] underline decoration-[#8a6c3e] underline-offset-2 hover:text-[#f1d69d]" href="https://www.unescoicm.org/en/global_arts/view/107-Thang-Ta" target="_blank" rel="noreferrer">
                  UNESCO International Centre of Martial Arts — Thang-Ta
                </a>
              </li>
              <li>
                <a className="text-[#dcb86e] underline decoration-[#8a6c3e] underline-offset-2 hover:text-[#f1d69d]" href="https://ignca.gov.in/divisionss/media-centre/outreach/published-dvds/thang-ta-martial-art-of-manipur/" target="_blank" rel="noreferrer">
                  Indira Gandhi National Centre for the Arts — Thang-Ta: Martial Art of Manipur
                </a>
              </li>
              <li>
                <a className="text-[#dcb86e] underline decoration-[#8a6c3e] underline-offset-2 hover:text-[#f1d69d]" href="https://www.thangtafederation.com/member_ttfi.html" target="_blank" rel="noreferrer">
                  Thang-Ta Federation of India — affiliated members
                </a>
                <span className="text-[#b8ae9f]"> (lists Huyel Langlon Thang-Ta Association, Manipur)</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
