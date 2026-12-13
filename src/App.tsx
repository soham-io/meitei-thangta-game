import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  ImagePlus,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GlossaryModal } from './components/GlossaryModal';
import { TouchControls } from './components/TouchControls';
import { AiBrainState, computeAiInput, createAiBrain } from './game/ai';
import { audioEngine } from './game/audio';
import { createFighter, stepCombatSimulation } from './game/engine';
import { drawArenaAndFighters } from './game/renderer';
import {
  Callout,
  CameraState,
  CareerStats,
  CustomArtState,
  Difficulty,
  FighterState,
  GameMode,
  GamePhase,
  InputState,
  Particle,
} from './game/types';

const STATS_STORAGE_KEY = 'meitei_blade_stats_v1';

interface HudSnapshot {
  p1Hp: number;
  p1Trail: number;
  p1Focus: number;
  p1Combo: number;
  p2Hp: number;
  p2Trail: number;
  p2Focus: number;
  p2Combo: number;
  p1Wins: number;
  p2Wins: number;
  round: number;
  timer: number;
  roundBanner: string | null;
  winnerText: string | null;
}

function loadStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as CareerStats;
    }
  } catch {
    // ignore storage failures
  }
  return {
    wins: 0,
    losses: 0,
    bestStreak: 0,
    currentStreak: 0,
    fastestKoSec: null,
  };
}

function saveStats(stats: CareerStats) {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage failures
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const phaseRef = useRef<GamePhase>('TITLE_MENU');

  const [difficulty, setDifficulty] = useState<Difficulty>('WARRIOR');
  const difficultyRef = useRef<Difficulty>('WARRIOR');

  const [mode, setMode] = useState<GameMode>('DUEL');
  const modeRef = useRef<GameMode>('DUEL');

  const [muted, setMuted] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [customArtOpen, setCustomArtOpen] = useState(false);
  const [touchOverlay, setTouchOverlay] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860 : false
  );
  const [stats, setStats] = useState<CareerStats>(loadStats);
  const [customArt, setCustomArt] = useState<CustomArtState>({
    backgroundUrl: null,
    fightersUrl: null,
  });

  const [callouts, setCallouts] = useState<Callout[]>([]);
  const calloutSeqRef = useRef(1);

  const [hud, setHud] = useState<HudSnapshot>({
    p1Hp: 100,
    p1Trail: 100,
    p1Focus: 0,
    p1Combo: 0,
    p2Hp: 100,
    p2Trail: 100,
    p2Focus: 0,
    p2Combo: 0,
    p1Wins: 0,
    p2Wins: 0,
    round: 1,
    timer: 99,
    roundBanner: null,
    winnerText: null,
  });

  // Simulation mutable refs
  const p1Ref = useRef<FighterState>(createFighter('p1', 'Ningthou', 'Meitei Blade', -180, 1));
  const p2Ref = useRef<FighterState>(createFighter('p2', 'Kangla Shadow', 'Sentinel', 180, -1));
  const aiBrainRef = useRef<AiBrainState>(createAiBrain());
  const particlesRef = useRef<Particle[]>([]);
  const cameraRef = useRef<CameraState>({
    x: 0,
    y: 0,
    zoom: 1.12,
    tilt: 0,
    shake: 0,
    swayPhase: 0,
  });

  const roundRef = useRef(1);
  const p1WinsRef = useRef(0);
  const p2WinsRef = useRef(0);
  const timerRef = useRef(99);
  const roundElapsedRef = useRef(0);
  const phaseTimerRef = useRef(0);
  const roundBannerRef = useRef<string | null>(null);
  const hitstopRef = useRef(0);
  const flashRef = useRef(0);

  // Images
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const fightersImgRef = useRef<HTMLImageElement | null>(null);

  // Keyboard & Touch input tracking
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pendingBladeRef = useRef(false);
  const pendingKickRef = useRef(false);
  const pendingJumpRef = useRef(false);
  const comboGraceRef = useRef<{ bladeAt: number; kickAt: number }>({ bladeAt: -10, kickAt: -10 });
  const touchInputRef = useRef<Partial<InputState>>({});

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Load optional custom background.png / fighters.png or fall back cleanly to procedural pagoda arena
  useEffect(() => {
    const loadImg = (
      src: string,
      onLoad: (img: HTMLImageElement) => void,
      onError: () => void
    ) => {
      const img = new Image();
      img.onload = () => onLoad(img);
      img.onerror = onError;
      img.src = src;
    };

    if (customArt.backgroundUrl) {
      loadImg(
        customArt.backgroundUrl,
        (img) => {
          bgImgRef.current = img;
        },
        () => {
          bgImgRef.current = null;
        }
      );
    } else {
      loadImg(
        './background.png',
        (img) => {
          bgImgRef.current = img;
        },
        () => {
          bgImgRef.current = null;
        }
      );
    }

    if (customArt.fightersUrl) {
      loadImg(
        customArt.fightersUrl,
        (img) => {
          fightersImgRef.current = img;
        },
        () => {
          fightersImgRef.current = null;
        }
      );
    } else {
      loadImg(
        './fighters.png',
        (img) => {
          fightersImgRef.current = img;
        },
        () => {
          fightersImgRef.current = null;
        }
      );
    }
  }, [customArt]);

  const pushCallout = useCallback((c: Omit<Callout, 'id' | 'age'>) => {
    const id = calloutSeqRef.current++;
    setCallouts((prev) => [...prev.slice(-3), { ...c, id, age: 0 }]);
    window.setTimeout(() => {
      setCallouts((prev) => prev.filter((item) => item.id !== id));
    }, c.duration * 1000);
  }, []);

  const resetRoundFighters = useCallback((roundNum: number) => {
    const prevP1Focus = roundNum === 1 ? 0 : Math.min(50, p1Ref.current.focus);
    const prevP2Focus = roundNum === 1 ? 0 : Math.min(50, p2Ref.current.focus);
    p1Ref.current = createFighter('p1', 'Ningthou', 'Meitei Blade', -185, 1);
    p2Ref.current = createFighter('p2', 'Kangla Shadow', 'Sentinel', 185, -1);
    p1Ref.current.focus = prevP1Focus;
    p2Ref.current.focus = prevP2Focus;
    aiBrainRef.current = createAiBrain();
    particlesRef.current = [];
    cameraRef.current.x = 0;
    cameraRef.current.zoom = 1.12;
    cameraRef.current.tilt = 0;
    cameraRef.current.shake = 0;
    timerRef.current = 99;
    roundElapsedRef.current = 0;
  }, []);

  const startMatch = useCallback(
    (selectedMode: GameMode = modeRef.current) => {
      setMode(selectedMode);
      modeRef.current = selectedMode;
      roundRef.current = 1;
      p1WinsRef.current = 0;
      p2WinsRef.current = 0;
      resetRoundFighters(1);
      audioEngine.playGong();

      if (selectedMode === 'SPARRING') {
        phaseRef.current = 'PLAYING';
        roundBannerRef.current = null;
        setPhase('PLAYING');
        setHud({
          p1Hp: 100,
          p1Trail: 100,
          p1Focus: 50,
          p1Combo: 0,
          p2Hp: 100,
          p2Trail: 100,
          p2Focus: 0,
          p2Combo: 0,
          p1Wins: 0,
          p2Wins: 0,
          round: 1,
          timer: 99,
          roundBanner: null,
          winnerText: null,
        });
        p1Ref.current.focus = 50;
      } else {
        phaseRef.current = 'ROUND_INTRO';
        phaseTimerRef.current = 1.35;
        roundBannerRef.current = 'Round 1';
        setPhase('ROUND_INTRO');
        setHud({
          p1Hp: 100,
          p1Trail: 100,
          p1Focus: 0,
          p1Combo: 0,
          p2Hp: 100,
          p2Trail: 100,
          p2Focus: 0,
          p2Combo: 0,
          p1Wins: 0,
          p2Wins: 0,
          round: 1,
          timer: 99,
          roundBanner: 'Round 1',
          winnerText: null,
        });
      }
    },
    [resetRoundFighters]
  );

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;

      if (code === 'Escape') {
        if (glossaryOpen) {
          setGlossaryOpen(false);
          return;
        }
        if (phaseRef.current === 'PLAYING') {
          phaseRef.current = 'PAUSED';
          setPhase('PAUSED');
        } else if (phaseRef.current === 'PAUSED') {
          phaseRef.current = 'PLAYING';
          setPhase('PLAYING');
        }
        return;
      }

      keysHeldRef.current.add(code);
      const now = performance.now() / 1000;

      if (code === 'Space') {
        e.preventDefault();
        pendingJumpRef.current = true;
      }
      if (code === 'KeyJ') {
        pendingBladeRef.current = true;
        comboGraceRef.current.bladeAt = now;
      }
      if (code === 'KeyK') {
        pendingKickRef.current = true;
        comboGraceRef.current.kickAt = now;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [glossaryOpen]);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, (nowMs - lastTime) / 1000);
      lastTime = nowMs;
      const nowSec = nowMs / 1000;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rectW = window.innerWidth;
      const rectH = window.innerHeight;
      if (canvas.width !== Math.floor(rectW * dpr) || canvas.height !== Math.floor(rectH * dpr)) {
        canvas.width = Math.floor(rectW * dpr);
        canvas.height = Math.floor(rectH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const currentPhase = phaseRef.current;

      // Idle background camera breathing even on Title Menu
      if (currentPhase === 'TITLE_MENU' || currentPhase === 'PAUSED') {
        cameraRef.current.swayPhase += rawDt;
      }

      if (currentPhase === 'ROUND_INTRO') {
        cameraRef.current.swayPhase += rawDt;
        phaseTimerRef.current -= rawDt;
        if (phaseTimerRef.current <= 0.45 && roundBannerRef.current !== 'Fight!') {
          roundBannerRef.current = 'Fight!';
          setHud((h) => ({ ...h, roundBanner: 'Fight!' }));
        }
        if (phaseTimerRef.current <= 0) {
          phaseRef.current = 'PLAYING';
          roundBannerRef.current = null;
          setPhase('PLAYING');
          setHud((h) => ({ ...h, roundBanner: null }));
        }
      }

      if (currentPhase === 'ROUND_OVER') {
        cameraRef.current.swayPhase += rawDt;
        phaseTimerRef.current -= rawDt;
        // Let defeat / victory poses animate cleanly
        p1Ref.current.actionTime += rawDt;
        p2Ref.current.actionTime += rawDt;
        if (phaseTimerRef.current <= 0) {
          if (p1WinsRef.current >= 2 || p2WinsRef.current >= 2) {
            phaseRef.current = 'MATCH_OVER';
            roundBannerRef.current = null;
            setPhase('MATCH_OVER');
            const p1Won = p1WinsRef.current > p2WinsRef.current;
            setHud((h) => ({
              ...h,
              roundBanner: null,
              winnerText: p1Won ? 'Victory · Meitei Blade Prevails' : 'Defeat · Kangla Shadow Endures',
            }));
          } else {
            roundRef.current += 1;
            resetRoundFighters(roundRef.current);
            audioEngine.playGong();
            phaseRef.current = 'ROUND_INTRO';
            phaseTimerRef.current = 1.35;
            roundBannerRef.current = `Round ${roundRef.current}`;
            setPhase('ROUND_INTRO');
            setHud((h) => ({
              ...h,
              round: roundRef.current,
              timer: 99,
              roundBanner: `Round ${roundRef.current}`,
            }));
          }
        }
      }

      if (currentPhase === 'PLAYING') {
        if (hitstopRef.current > 0) {
          hitstopRef.current = Math.max(0, hitstopRef.current - rawDt);
          cameraRef.current.shake = Math.max(0, cameraRef.current.shake - rawDt * 2.5);
        } else {
          const keys = keysHeldRef.current;
          const touch = touchInputRef.current;

          const simultaneousJk =
            Math.abs(comboGraceRef.current.bladeAt - comboGraceRef.current.kickAt) < 0.085 &&
            nowSec - Math.max(comboGraceRef.current.bladeAt, comboGraceRef.current.kickAt) < 0.085;

          const p1Input: InputState = {
            left: keys.has('KeyA') || keys.has('ArrowLeft') || Boolean(touch.left),
            right: keys.has('KeyD') || keys.has('ArrowRight') || Boolean(touch.right),
            up: keys.has('KeyW') || keys.has('ArrowUp') || Boolean(touch.up),
            down: keys.has('KeyS') || keys.has('ArrowDown') || Boolean(touch.down),
            jumpPressed: pendingJumpRef.current || Boolean(touch.jumpPressed),
            bladePressed: (pendingBladeRef.current || Boolean(touch.bladePressed)) && !simultaneousJk,
            kickPressed: (pendingKickRef.current || Boolean(touch.kickPressed)) && !simultaneousJk,
            specialPressed: simultaneousJk || Boolean(touch.specialPressed),
            guardHeld: Boolean(touch.guardHeld),
          };

          // Clear one-shot triggers
          pendingJumpRef.current = false;
          pendingBladeRef.current = false;
          pendingKickRef.current = false;
          touchInputRef.current.jumpPressed = false;
          touchInputRef.current.bladePressed = false;
          touchInputRef.current.kickPressed = false;
          touchInputRef.current.specialPressed = false;
          if (simultaneousJk) {
            comboGraceRef.current.bladeAt = -10;
            comboGraceRef.current.kickAt = -10;
          }

          const p2Input = computeAiInput(
            rawDt,
            aiBrainRef.current,
            p2Ref.current,
            p1Ref.current,
            difficultyRef.current,
            modeRef.current
          );

          stepCombatSimulation({
            dt: rawDt,
            nowSec,
            p1: p1Ref.current,
            p2: p2Ref.current,
            p1Input,
            p2Input,
            particles: particlesRef.current,
            camera: cameraRef.current,
            mode: modeRef.current,
            onCallout: pushCallout,
            onHitstop: (sec) => {
              hitstopRef.current = Math.max(hitstopRef.current, sec);
            },
            onFlash: (alpha) => {
              flashRef.current = Math.max(flashRef.current, alpha);
            },
          });

          // Round timer & KO check (Duel mode)
          if (modeRef.current === 'DUEL') {
            roundElapsedRef.current += rawDt;
            timerRef.current = Math.max(0, timerRef.current - rawDt);

            const p1Ko = p1Ref.current.hp <= 0;
            const p2Ko = p2Ref.current.hp <= 0;
            const timeOut = timerRef.current <= 0;

            if (p1Ko || p2Ko || timeOut) {
              let banner = 'Round Over';
              if (p2Ko || (timeOut && p1Ref.current.hp > p2Ref.current.hp)) {
                p1WinsRef.current += 1;
                p1Ref.current.action = 'VICTORY';
                p1Ref.current.actionTime = 0;
                banner = p2Ko ? 'K.O. · Ningthou' : 'Time Up · Ningthou';
                if (p2Ko) {
                  setStats((prev) => {
                    const nextStreak = prev.currentStreak + 1;
                    const koTime = Math.round(roundElapsedRef.current * 10) / 10;
                    const updated: CareerStats = {
                      wins: prev.wins + 1,
                      losses: prev.losses,
                      currentStreak: nextStreak,
                      bestStreak: Math.max(prev.bestStreak, nextStreak),
                      fastestKoSec:
                        prev.fastestKoSec === null ? koTime : Math.min(prev.fastestKoSec, koTime),
                    };
                    saveStats(updated);
                    return updated;
                  });
                }
              } else if (p1Ko || (timeOut && p2Ref.current.hp > p1Ref.current.hp)) {
                p2WinsRef.current += 1;
                p2Ref.current.action = 'VICTORY';
                p2Ref.current.actionTime = 0;
                banner = p1Ko ? 'K.O. · Kangla Shadow' : 'Time Up · Kangla Shadow';
                setStats((prev) => {
                  const updated: CareerStats = {
                    ...prev,
                    losses: prev.losses + 1,
                    currentStreak: 0,
                  };
                  saveStats(updated);
                  return updated;
                });
              } else {
                banner = 'Draw';
              }

              audioEngine.playGong();
              phaseRef.current = 'ROUND_OVER';
              phaseTimerRef.current = 2.0;
              roundBannerRef.current = banner;
              setPhase('ROUND_OVER');
              setHud((h) => ({
                ...h,
                p1Wins: p1WinsRef.current,
                p2Wins: p2WinsRef.current,
                roundBanner: banner,
              }));
            }
          }
        }
      }

      flashRef.current = Math.max(0, flashRef.current - rawDt * 2.8);

      // Render Canvas
      ctx.save();
      ctx.scale(dpr, dpr);
      const tips = drawArenaAndFighters(
        ctx,
        rectW,
        rectH,
        nowSec,
        cameraRef.current,
        bgImgRef.current,
        fightersImgRef.current,
        p1Ref.current,
        p2Ref.current,
        particlesRef.current,
        flashRef.current
      );
      ctx.restore();

      // Record sword tip slash trails during active blade swings
      if (currentPhase === 'PLAYING' && hitstopRef.current <= 0) {
        for (const [fighter, tip] of [
          [p1Ref.current, tips.p1Tip],
          [p2Ref.current, tips.p2Tip],
        ] as const) {
          if (fighter.action === 'ATTACK' && fighter.currentMove) {
            const isSpecial = fighter.currentMove === 'khujeng_leibi';
            const isKick =
              fighter.currentMove === 'khongthang' ||
              fighter.currentMove === 'khonglon_yanba' ||
              fighter.currentMove === 'longkhrou_khong' ||
              fighter.currentMove === 'chong_khong';
            if (!isKick) {
              fighter.slashTrail.push({
                x: tip.x,
                y: tip.y,
                alpha: 1,
                width: isSpecial ? 14 : 8,
                color: isSpecial
                  ? '#fbbf24'
                  : fighter.id === 'p1'
                  ? 'rgba(248, 250, 252, 0.9)'
                  : 'rgba(248, 113, 113, 0.9)',
              });
              if (fighter.slashTrail.length > 14) {
                fighter.slashTrail.shift();
              }
            }
          }
        }
      }

      // Sync React HUD at ~24Hz to keep UI crisp without unnecessary re-renders
      hudSyncAccum += rawDt;
      if (hudSyncAccum >= 0.04) {
        hudSyncAccum = 0;
        setHud((prev) => ({
          ...prev,
          p1Hp: Math.ceil(p1Ref.current.hp),
          p1Trail: p1Ref.current.trailHp,
          p1Focus: Math.floor(p1Ref.current.focus),
          p1Combo: p1Ref.current.comboCount,
          p2Hp: Math.ceil(p2Ref.current.hp),
          p2Trail: p2Ref.current.trailHp,
          p2Focus: Math.floor(p2Ref.current.focus),
          p2Combo: p2Ref.current.comboCount,
          p1Wins: p1WinsRef.current,
          p2Wins: p2WinsRef.current,
          timer: Math.ceil(timerRef.current),
        }));
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pushCallout, resetRoundFighters]);

  const handleUploadArt = (slot: 'backgroundUrl' | 'fightersUrl', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomArt((prev) => ({ ...prev, [slot]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
  };

  const inCombatView = phase !== 'TITLE_MENU';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#09090b] text-stone-100">
      {/* Full-Screen Zero-Alteration Arena Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-label="MEITEI BLADE Combat Arena"
      />

      {/* Active Duel HUD */}
      {inCombatView && (
        <header className="fixed inset-x-0 top-0 z-20 px-4 sm:px-8 pt-3 sm:pt-4 pointer-events-none">
          <div className="max-w-6xl mx-auto flex items-start justify-between gap-3 sm:gap-6">
            {/* Player 1 (Ningthou) Meter */}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display text-sm sm:text-base font-bold tracking-wide text-amber-300 truncate">
                    Ningthou
                  </span>
                  {mode === 'DUEL' && (
                    <div className="flex items-center gap-1" aria-label={`Player rounds won: ${hud.p1Wins}`}>
                      {[0, 1].map((idx) => (
                        <span
                          key={idx}
                          className={`w-2.5 h-2.5 rotate-45 border ${
                            hud.p1Wins > idx
                              ? 'bg-amber-400 border-amber-200'
                              : 'bg-black/40 border-stone-500'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <span className="font-mono-tabular text-xs text-stone-200">
                  HP {hud.p1Hp}/100
                </span>
              </div>

              {/* Health Bar */}
              <div className="relative h-3.5 sm:h-4 bg-black/65 border border-stone-600/80 rounded-xs overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-stone-200/80 transition-none"
                  style={{ width: `${Math.max(0, hud.p1Trail)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-700 via-red-600 to-amber-500"
                  style={{ width: `${Math.max(0, hud.p1Hp)}%` }}
                />
              </div>

              {/* Focus Meter (50% Khujeng Leibi Marker) */}
              <div className="relative mt-1.5 h-2 bg-black/60 border border-stone-700/80 rounded-xs overflow-hidden">
                <div
                  className={`h-full transition-colors ${
                    hud.p1Focus >= 50
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-amber-700/80'
                  }`}
                  style={{ width: `${hud.p1Focus}%` }}
                />
                <div className="absolute inset-y-0 left-1/2 w-px bg-white/70" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-300 mt-0.5">
                <span className="font-mono-tabular">
                  Focus {hud.p1Focus}%
                </span>
                {hud.p1Focus >= 50 && (
                  <span className="font-display text-amber-300 font-semibold">
                    Khujeng Leibi Ready (J+K)
                  </span>
                )}
              </div>
            </div>

            {/* Center Round Timer & Mode Label */}
            <div className="shrink-0 flex flex-col items-center px-2 sm:px-4">
              <div className="px-3 py-1 bg-black/70 border border-stone-700/80 rounded-md text-center">
                <div className="font-mono-tabular text-xl sm:text-2xl font-bold leading-none text-stone-100">
                  {mode === 'SPARRING' ? '∞' : hud.timer}
                </div>
                <div className="text-[10px] tracking-widest uppercase text-amber-400/90 mt-0.5">
                  {mode === 'SPARRING' ? 'Sparring' : `Round ${hud.round}`}
                </div>
              </div>
            </div>

            {/* Opponent (Kangla Shadow) Meter */}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-mono-tabular text-xs text-stone-200">
                  HP {hud.p2Hp}/100
                </span>
                <div className="flex items-center gap-2 min-w-0">
                  {mode === 'DUEL' && (
                    <div className="flex items-center gap-1" aria-label={`Opponent rounds won: ${hud.p2Wins}`}>
                      {[0, 1].map((idx) => (
                        <span
                          key={idx}
                          className={`w-2.5 h-2.5 rotate-45 border ${
                            hud.p2Wins > idx
                              ? 'bg-red-500 border-red-200'
                              : 'bg-black/40 border-stone-500'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                  <span className="font-display text-sm sm:text-base font-bold tracking-wide text-red-300 truncate">
                    Kangla Shadow
                  </span>
                </div>
              </div>

              {/* Opponent Health Bar (right-aligned drain) */}
              <div className="relative h-3.5 sm:h-4 bg-black/65 border border-stone-600/80 rounded-xs overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-stone-200/80 transition-none"
                  style={{ width: `${Math.max(0, hud.p2Trail)}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-red-800 via-red-600 to-rose-400"
                  style={{ width: `${Math.max(0, hud.p2Hp)}%` }}
                />
              </div>

              {/* Opponent Focus Meter */}
              <div className="relative mt-1.5 h-2 bg-black/60 border border-stone-700/80 rounded-xs overflow-hidden">
                <div
                  className="ml-auto h-full bg-red-600/85"
                  style={{ width: `${hud.p2Focus}%` }}
                />
                <div className="absolute inset-y-0 left-1/2 w-px bg-white/50" />
              </div>

              {/* Quick HUD Utility Controls */}
              <div className="flex items-center justify-end gap-1.5 mt-1.5 pointer-events-auto">
                <button
                  onClick={() => setTouchOverlay((v) => !v)}
                  className={`p-1.5 rounded bg-black/55 border text-xs transition-colors ${
                    touchOverlay
                      ? 'border-amber-400/70 text-amber-300'
                      : 'border-stone-700/80 text-stone-300 hover:text-white'
                  }`}
                  title="Toggle On-Screen Touch Controls"
                  aria-label="Toggle Touch Controls"
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={toggleMute}
                  className="p-1.5 rounded bg-black/55 border border-stone-700/80 text-stone-300 hover:text-white transition-colors"
                  title={muted ? 'Unmute Audio' : 'Mute Audio'}
                  aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => {
                    if (phase === 'PLAYING') {
                      phaseRef.current = 'PAUSED';
                      setPhase('PAUSED');
                    }
                    setGlossaryOpen(true);
                  }}
                  className="p-1.5 rounded bg-black/55 border border-stone-700/80 text-stone-300 hover:text-white transition-colors"
                  title="Thang-Ta Move Glossary"
                  aria-label="Open Move Glossary"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    const next = phase === 'PAUSED' ? 'PLAYING' : 'PAUSED';
                    phaseRef.current = next;
                    setPhase(next);
                  }}
                  className="p-1.5 rounded bg-black/55 border border-stone-700/80 text-stone-300 hover:text-white transition-colors"
                  title="Pause Duel"
                  aria-label="Pause Duel"
                >
                  {phase === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Live Thang-Ta Move Callouts & Combo Counter */}
          <div className="max-w-6xl mx-auto mt-2 flex items-start justify-between">
            <div className="space-y-1">
              {hud.p1Combo >= 2 && (
                <div className="font-display text-sm font-bold text-amber-300 drop-shadow">
                  {hud.p1Combo}-Hit Chain
                </div>
              )}
              {callouts
                .filter((c) => c.fighterId === 'p1')
                .map((c) => (
                  <div key={c.id} className="text-left drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    <div
                      className={`font-display text-sm sm:text-base font-bold ${
                        c.accent === 'gold' ? 'text-amber-300' : 'text-stone-100'
                      }`}
                    >
                      {c.title}
                    </div>
                    <div className="text-[11px] text-stone-300">{c.subtitle}</div>
                  </div>
                ))}
            </div>

            <div className="space-y-1 text-right">
              {hud.p2Combo >= 2 && (
                <div className="font-display text-sm font-bold text-red-400 drop-shadow">
                  {hud.p2Combo}-Hit Chain
                </div>
              )}
              {callouts
                .filter((c) => c.fighterId === 'p2')
                .map((c) => (
                  <div key={c.id} className="text-right drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    <div
                      className={`font-display text-sm sm:text-base font-bold ${
                        c.accent === 'gold' ? 'text-amber-300' : 'text-red-300'
                      }`}
                    >
                      {c.title}
                    </div>
                    <div className="text-[11px] text-stone-300">{c.subtitle}</div>
                  </div>
                ))}
            </div>
          </div>
        </header>
      )}

      {/* Center Round / KO Banner */}
      {inCombatView && hud.roundBanner && (
        <div className="fixed inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="px-8 py-4 bg-black/65 border-y border-amber-500/50 backdrop-blur-xs text-center">
            <div className="font-display text-3xl sm:text-5xl font-extrabold tracking-wider text-amber-300 drop-shadow-lg">
              {hud.roundBanner}
            </div>
          </div>
        </div>
      )}

      {/* Touch Controls Overlay (Mobile / Optional Desktop Toggle) */}
      {phase === 'PLAYING' && (
        <TouchControls
          touchInputRef={touchInputRef}
          focus={hud.p1Focus}
          visible={touchOverlay}
        />
      )}

      {/* Title Menu Overlay */}
      {phase === 'TITLE_MENU' && (
        <section className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-black/55 via-black/20 to-black/45 p-4 sm:p-8">
          <div className="relative w-full max-w-2xl dojo-panel p-6 sm:p-8">
            {/* Traditional corner bronze bracket inlays */}
            <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 w-3.5 h-3.5 border-t border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 w-3.5 h-3.5 border-t border-r border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 w-3.5 h-3.5 border-b border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 w-3.5 h-3.5 border-b border-r border-[#c69d5a]/75" />

            <div className="flex items-start justify-between gap-4 border-b border-[#4c3c29] pb-5">
              <div>
                <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#d8ab59]">
                  Huyen Langlon · Martial Tradition of Manipur
                </p>
                <h1 className="font-display dojo-title-text text-4xl sm:text-5xl font-extrabold tracking-[0.06em] mt-1.5 text-balance">
                  MEITEI BLADE
                </h1>
              </div>
              <button
                onClick={toggleMute}
                className="p-2.5 dojo-btn shrink-0"
                aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              >
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>

            <p className="mt-4 text-sm sm:text-[15px] text-[#d9d0c1] leading-relaxed">
              Fight from the 45-degree <strong className="text-[#f4ede0] font-semibold">Nongsha Phirep</strong> lion&apos;s posture. Chain curved <strong className="text-[#f4ede0] font-semibold">Thang</strong> blade cuts with <strong className="text-[#f4ede0] font-semibold">Sarit-Sarak</strong> footwork, deflect strikes with <strong className="text-[#f4ede0] font-semibold">Hanba Guard</strong>, and unleash the twin-arc <strong className="text-[#eab962] font-semibold">Khujeng Leibi</strong> finisher at 50% Focus.
            </p>

            {/* Difficulty & Mode Selectors */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-medium tracking-wide text-[#bfb4a2] mb-2">Opponent Mastery</div>
                <div className="flex items-center gap-1 p-1 dojo-inset">
                  {(['APPRENTICE', 'WARRIOR', 'MASTER'] as Difficulty[]).map((level) => (
                    <button
                      key={level}
                      onClick={() => setDifficulty(level)}
                      className={`flex-1 py-1.5 px-2 text-xs font-semibold dojo-tab whitespace-nowrap ${
                        difficulty === level
                          ? 'dojo-tab-active-bronze'
                          : 'text-[#a39786] hover:text-[#ebe2d3]'
                      }`}
                    >
                      {level === 'APPRENTICE' ? 'Apprentice' : level === 'WARRIOR' ? 'Warrior' : 'Master'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium tracking-wide text-[#bfb4a2] mb-2">Arena Mode</div>
                <div className="flex items-center gap-1 p-1 dojo-inset">
                  <button
                    onClick={() => setMode('DUEL')}
                    className={`flex-1 py-1.5 px-3 text-xs font-semibold dojo-tab whitespace-nowrap ${
                      mode === 'DUEL'
                        ? 'dojo-tab-active-crimson'
                        : 'text-[#a39786] hover:text-[#ebe2d3]'
                    }`}
                  >
                    Best-of-3 Duel
                  </button>
                  <button
                    onClick={() => setMode('SPARRING')}
                    className={`flex-1 py-1.5 px-3 text-xs font-semibold dojo-tab whitespace-nowrap ${
                      mode === 'SPARRING'
                        ? 'dojo-tab-active-crimson'
                        : 'text-[#a39786] hover:text-[#ebe2d3]'
                    }`}
                  >
                    Sparring Dojo
                  </button>
                </div>
              </div>
            </div>

            {/* Primary CTA & Utility Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => startMatch(mode)}
                className="px-7 py-3 dojo-cta font-display font-bold tracking-[0.08em] text-sm sm:text-base whitespace-nowrap"
              >
                {mode === 'SPARRING' ? 'Enter Sparring Dojo' : 'Start Duel'}
              </button>

              <button
                onClick={() => setGlossaryOpen(true)}
                className="px-4 py-3 dojo-btn text-sm font-medium flex items-center gap-2 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#dca956]" />
                Move Glossary
              </button>

              <button
                onClick={() => setCustomArtOpen((v) => !v)}
                className="px-4 py-3 dojo-btn text-sm font-medium flex items-center gap-2 whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4 text-[#b8aa95]" />
                Custom Art
              </button>
            </div>

            {/* Optional Custom Art Loader */}
            {customArtOpen && (
              <div className="mt-4 pt-4 border-t border-[#4c3c29] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1.5 p-3 dojo-inset cursor-pointer hover:border-[#786043] transition-colors">
                  <span className="font-medium text-[#e7ded0]">
                    Arena Backdrop (background.png)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadArt('backgroundUrl', e.target.files?.[0])}
                    className="text-[#ada18f] file:mr-2 file:py-1 file:px-2.5 file:rounded-xs file:border file:border-[#5c4832] file:bg-[#241e19] file:text-[#ebe2d3]"
                  />
                </label>

                <label className="flex flex-col gap-1.5 p-3 dojo-inset cursor-pointer hover:border-[#786043] transition-colors">
                  <span className="font-medium text-[#e7ded0]">
                    Fighter Sprite (fighters.png)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadArt('fightersUrl', e.target.files?.[0])}
                    className="text-[#ada18f] file:mr-2 file:py-1 file:px-2.5 file:rounded-xs file:border file:border-[#5c4832] file:bg-[#241e19] file:text-[#ebe2d3]"
                  />
                </label>

                {(customArt.backgroundUrl || customArt.fightersUrl) && (
                  <button
                    onClick={() => setCustomArt({ backgroundUrl: null, fightersUrl: null })}
                    className="sm:col-span-2 text-left text-[#dfb263] hover:text-[#f0ca86] underline"
                  >
                    Restore default misty pagoda arena &amp; articulated silhouettes
                  </button>
                )}
              </div>
            )}

            {/* Quiet Unboxed Career Record & Controls Summary */}
            <div className="mt-6 pt-4 border-t border-[#423424] flex flex-wrap items-center justify-between gap-2 text-xs text-[#b5aa98]">
              <div className="font-mono-tabular">
                Wins: <span className="text-[#ede5d8]">{stats.wins}</span>
                <span className="mx-2 text-[#6e5738]" aria-hidden="true">·</span>
                Best Streak: <span className="text-[#ede5d8]">{stats.bestStreak}</span>
                <span className="mx-2 text-[#6e5738]" aria-hidden="true">·</span>
                Fastest KO:{' '}
                <span className="text-[#ede5d8]">
                  {stats.fastestKoSec !== null ? `${stats.fastestKoSec}s` : '—'}
                </span>
              </div>
              <div className="text-[#c2b7a5]">
                WASD Move · Space Jump · J Blade · K Kick · J+K Special
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pause Modal */}
      {phase === 'PAUSED' && !glossaryOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="relative w-full max-w-sm dojo-panel p-6 text-center">
            <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#c69d5a]/75" />

            <h2 className="font-display text-2xl font-bold text-[#efe7d8]">Duel Paused</h2>
            <p className="text-xs text-[#b8ae9f] mt-1">
              {mode === 'SPARRING' ? 'Sparring Dojo' : `Round ${hud.round} · ${difficulty}`}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={() => {
                  phaseRef.current = 'PLAYING';
                  setPhase('PLAYING');
                }}
                className="w-full py-2.5 px-4 dojo-cta font-semibold text-sm"
              >
                Resume Duel
              </button>
              <button
                onClick={() => setGlossaryOpen(true)}
                className="w-full py-2.5 px-4 dojo-btn text-sm font-medium"
              >
                Thang-Ta Move Glossary
              </button>
              <button
                onClick={() => startMatch(mode)}
                className="w-full py-2.5 px-4 dojo-btn text-sm font-medium"
              >
                Restart Match
              </button>
              <button
                onClick={() => {
                  phaseRef.current = 'TITLE_MENU';
                  setPhase('TITLE_MENU');
                }}
                className="w-full py-2.5 px-4 text-[#b0a492] hover:text-[#f0e8da] text-sm transition-colors"
              >
                Return to Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Over Modal */}
      {phase === 'MATCH_OVER' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="relative w-full max-w-md dojo-panel p-7 text-center">
            <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#c69d5a]/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#c69d5a]/75" />

            <p className="text-xs uppercase tracking-[0.2em] text-[#d8ab59]">
              Match Complete
            </p>
            <h2 className="font-display dojo-title-text text-2xl sm:text-3xl font-bold mt-2">
              {hud.winnerText}
            </h2>
            <p className="font-mono-tabular text-sm text-[#d4cbbd] mt-3">
              Rounds: Ningthou {hud.p1Wins} — {hud.p2Wins} Kangla Shadow
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                onClick={() => startMatch(mode)}
                className="px-5 py-2.5 dojo-cta font-semibold text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                onClick={() => {
                  phaseRef.current = 'TITLE_MENU';
                  setPhase('TITLE_MENU');
                }}
                className="px-5 py-2.5 dojo-btn text-sm font-medium whitespace-nowrap"
              >
                Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
    </main>
  );
}
