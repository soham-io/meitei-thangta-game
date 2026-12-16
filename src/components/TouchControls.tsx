import React, { useEffect, useRef, useState } from 'react';
import { Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { InputState } from '../game/types';

interface TouchControlsProps {
  touchInputRef: React.MutableRefObject<Partial<InputState>>;
  focus: number;
  visible: boolean;
}

export function TouchControls({ touchInputRef, focus, visible }: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const updateDpadFromTouch = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxTravel = rect.width * 0.28;
    const distance = Math.hypot(dx, dy);
    const scale = distance > maxTravel ? maxTravel / distance : 1;
    const stickX = dx * scale;
    const stickY = dy * scale;

    touchInputRef.current.left = dx < -16;
    touchInputRef.current.right = dx > 16;
    touchInputRef.current.up = dy < -24;
    touchInputRef.current.down = dy > 22;
    setStickOffset({ x: stickX, y: stickY });
    if (dy < -32) {
      touchInputRef.current.jumpPressed = true;
    }
  };

  const clearDpad = () => {
    touchInputRef.current.left = false;
    touchInputRef.current.right = false;
    touchInputRef.current.up = false;
    touchInputRef.current.down = false;
    setStickOffset({ x: 0, y: 0 });
    setIsDragging(false);
  };

  useEffect(() => {
    if (!visible) {
      clearDpad();
      touchInputRef.current.guardHeld = false;
    }
  }, [visible, touchInputRef]);

  useEffect(
    () => () => {
      touchInputRef.current.left = false;
      touchInputRef.current.right = false;
      touchInputRef.current.up = false;
      touchInputRef.current.down = false;
      touchInputRef.current.guardHeld = false;
    },
    [touchInputRef]
  );

  if (!visible) return null;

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
          setIsDragging(true);
          updateDpadFromTouch(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') {
            setIsDragging(true);
            updateDpadFromTouch(e.clientX, e.clientY);
          }
        }}
        onPointerUp={clearDpad}
        onPointerCancel={clearDpad}
        onLostPointerCapture={clearDpad}
        className="pointer-events-auto relative w-[clamp(9rem,40vw,10rem)] h-[clamp(9rem,40vw,10rem)] sm:w-36 sm:h-36 rounded-full bg-black/30 border border-white/15 backdrop-blur-xs flex items-center justify-center"
        aria-label="Movement directional pad: WASD or arrow keys; Space to jump"
      >
        <div
          className="joystick-thumb absolute left-1/2 top-1/2 w-12 h-12 rounded-full bg-white/20 border border-white/40"
          style={{
            transform: `translate(calc(-50% + ${stickOffset.x}px), calc(-50% + ${stickOffset.y}px))`,
            transition: isDragging ? 'none' : 'transform 140ms ease-out',
          }}
          aria-hidden="true"
        />
        <span className="absolute top-2 flex flex-col items-center gap-0.5">
          <kbd className="rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">W</kbd>
          <span className="text-[9px] font-semibold tracking-wider text-white/70">JUMP · SPACE</span>
        </span>
        <span className="absolute bottom-2 flex flex-col items-center gap-0.5">
          <span className="text-[9px] font-semibold tracking-wider text-white/70">CROUCH</span>
          <kbd className="rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">S</kbd>
        </span>
        <kbd className="absolute left-2.5 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">A</kbd>
        <kbd className="absolute right-2.5 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">D</kbd>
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
          className="relative w-[clamp(3.5rem,16vw,4rem)] h-[clamp(3.5rem,16vw,4rem)] sm:w-14 sm:h-14 rounded-full bg-black/35 active:bg-stone-700/60 border border-white/20 text-stone-100 flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Guard and Parry"
        >
          <kbd className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">SHIFT</kbd>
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
          className={`relative w-[clamp(3.5rem,16vw,4rem)] h-[clamp(3.5rem,16vw,4rem)] sm:w-14 sm:h-14 rounded-full border flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs transition-opacity ${
            canSpecial
              ? 'bg-amber-500/35 border-amber-300/80 text-amber-100 active:bg-amber-500/60'
              : 'bg-black/25 border-white/10 text-white/35'
          }`}
          aria-label="Khujeng Leibi Special"
        >
          <kbd className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">J + K</kbd>
          <Sparkles className="w-4 h-4" />
          <span className="text-[10px] font-semibold">SP</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchInputRef.current.bladePressed = true;
          }}
          className="relative w-[clamp(4rem,18vw,4.5rem)] h-[clamp(4rem,18vw,4.5rem)] sm:w-16 sm:h-16 rounded-full bg-red-900/45 active:bg-red-700/70 border border-red-400/50 text-white flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Blade Attack"
        >
          <kbd className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">J</kbd>
          <Sword className="w-5 h-5" />
          <span className="text-[11px] font-bold">BLADE</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchInputRef.current.kickPressed = true;
          }}
          className="relative w-[clamp(4rem,18vw,4.5rem)] h-[clamp(4rem,18vw,4.5rem)] sm:w-16 sm:h-16 rounded-full bg-amber-900/45 active:bg-amber-700/70 border border-amber-400/50 text-white flex flex-col items-center justify-center gap-0.5 backdrop-blur-xs"
          aria-label="Kick Attack"
        >
          <kbd className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded border border-amber-300/80 bg-amber-300 px-1.5 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow">K</kbd>
          <Zap className="w-5 h-5" />
          <span className="text-[11px] font-bold">KICK</span>
        </button>
      </div>
    </div>
  );
}
