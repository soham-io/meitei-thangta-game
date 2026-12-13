import React, { useRef } from 'react';
import { Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { InputState } from '../game/types';

interface TouchControlsProps {
  touchInputRef: React.MutableRefObject<Partial<InputState>>;
  focus: number;
  visible: boolean;
}

export function TouchControls({ touchInputRef, focus, visible }: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);

  if (!visible) return null;

  const updateDpadFromTouch = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;

    touchInputRef.current.left = dx < -16;
    touchInputRef.current.right = dx > 16;
    touchInputRef.current.up = dy < -24;
    touchInputRef.current.down = dy > 22;
    if (dy < -32) {
      touchInputRef.current.jumpPressed = true;
    }
  };

  const clearDpad = () => {
    touchInputRef.current.left = false;
    touchInputRef.current.right = false;
    touchInputRef.current.up = false;
    touchInputRef.current.down = false;
  };

  const canSpecial = focus >= 50;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-5 pointer-events-none select-none"
      style={{ touchAction: 'none' }}
    >
      {/* Left Corner: Semi-transparent Multi-Touch Directional Pad */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateDpadFromTouch(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') {
            updateDpadFromTouch(e.clientX, e.clientY);
          }
        }}
        onPointerUp={clearDpad}
        onPointerCancel={clearDpad}
        className="pointer-events-auto relative w-36 h-36 rounded-full bg-black/30 border border-white/15 backdrop-blur-xs flex items-center justify-center"
        aria-label="Movement Directional Pad"
      >
        <div className="w-12 h-12 rounded-full bg-white/15 border border-white/25" />
        <span className="absolute top-2 text-[10px] font-semibold tracking-wider text-white/60">JUMP</span>
        <span className="absolute bottom-2 text-[10px] font-semibold tracking-wider text-white/60">CROUCH</span>
        <span className="absolute left-2.5 text-[10px] font-semibold text-white/60">L</span>
        <span className="absolute right-2.5 text-[10px] font-semibold text-white/60">R</span>
      </div>

      {/* Right Corner: Action Buttons (>= 48px touch targets) */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5 items-center">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchInputRef.current.guardHeld = true;
          }}
          onPointerUp={() => {
            touchInputRef.current.guardHeld = false;
          }}
          onPointerCancel={() => {
            touchInputRef.current.guardHeld = false;
          }}
          className="w-14 h-14 rounded-full bg-black/35 active:bg-stone-700/60 border border-white/20 text-stone-100 flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Guard and Parry"
        >
          <Shield className="w-4 h-4" />
          <span className="text-[10px] font-semibold">GUARD</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            if (canSpecial) {
              touchInputRef.current.specialPressed = true;
            }
          }}
          className={`w-14 h-14 rounded-full border flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs transition-opacity ${
            canSpecial
              ? 'bg-amber-500/35 border-amber-300/80 text-amber-100 active:bg-amber-500/60'
              : 'bg-black/25 border-white/10 text-white/35'
          }`}
          aria-label="Khujeng Leibi Special"
        >
          <Sparkles className="w-4 h-4" />
          <span className="text-[10px] font-semibold">SP</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchInputRef.current.bladePressed = true;
          }}
          className="w-16 h-16 rounded-full bg-red-900/45 active:bg-red-700/70 border border-red-400/50 text-white flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Blade Attack"
        >
          <Sword className="w-5 h-5" />
          <span className="text-[11px] font-bold">BLADE</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchInputRef.current.kickPressed = true;
          }}
          className="w-16 h-16 rounded-full bg-amber-900/45 active:bg-amber-700/70 border border-amber-400/50 text-white flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Kick Attack"
        >
          <Zap className="w-5 h-5" />
          <span className="text-[11px] font-bold">KICK</span>
        </button>
      </div>
    </div>
  );
}
