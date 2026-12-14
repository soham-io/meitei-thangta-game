import { Difficulty, FighterState, GameMode, InputState } from './types';

export interface AiBrainState {
  decisionTimer: number;
  intent: 'approach' | 'retreat' | 'circle' | 'guard' | 'crouch' | 'attack';
  plannedMove: 'blade' | 'kick' | 'special' | null;
  plannedDir: 'fwd' | 'back' | 'up' | 'down' | 'neutral';
  jumpCooldown: number;
  quickDuelPlayerAttacking: boolean;
  quickDuelGuardPlanned: boolean;
  quickDuelGuardDelay: number;
}

const QUICK_DUEL_DIFFICULTY: Record<Difficulty, { reactionDelay: number; blockChance: number }> = {
  EASY: { reactionDelay: 0.28, blockChance: 0.08 },
  MEDIUM: { reactionDelay: 0.12, blockChance: 0.24 },
  HARD: { reactionDelay: 0.05, blockChance: 0.38 },
};

export function createAiBrain(): AiBrainState {
  return {
    decisionTimer: 0.2,
    intent: 'approach',
    plannedMove: null,
    plannedDir: 'neutral',
    jumpCooldown: 0,
    quickDuelPlayerAttacking: false,
    quickDuelGuardPlanned: false,
    quickDuelGuardDelay: 0,
  };
}

export function computeAiInput(
  dt: number,
  brain: AiBrainState,
  ai: FighterState,
  player: FighterState,
  difficulty: Difficulty,
  mode: GameMode
): InputState {
  const empty: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    bladePressed: false,
    kickPressed: false,
    specialPressed: false,
    guardHeld: false,
  };

  if (mode === 'QUICK_DUEL') {
    const tuning = QUICK_DUEL_DIFFICULTY[difficulty];
    const dist = Math.abs(player.x - ai.x);
    if (dist > 260) {
      if (ai.x > player.x) empty.left = true;
      else empty.right = true;
    }

    if (player.action === 'ATTACK') {
      if (!brain.quickDuelPlayerAttacking) {
        brain.quickDuelGuardPlanned = Math.random() < tuning.blockChance;
        brain.quickDuelGuardDelay = tuning.reactionDelay;
      }
      brain.quickDuelPlayerAttacking = true;
      if (brain.quickDuelGuardPlanned) {
        brain.quickDuelGuardDelay = Math.max(0, brain.quickDuelGuardDelay - dt);
        empty.guardHeld = brain.quickDuelGuardDelay === 0;
      }
    } else {
      brain.quickDuelPlayerAttacking = false;
      brain.quickDuelGuardPlanned = false;
    }
    return empty;
  }

  brain.decisionTimer -= dt;
  brain.jumpCooldown = Math.max(0, brain.jumpCooldown - dt);

  const dx = player.x - ai.x;
  const dist = Math.abs(dx);
  const towardLeft = dx < 0;

  const reactionScale =
    difficulty === 'HARD' ? 0.14 : difficulty === 'MEDIUM' ? 0.24 : 0.4;
  const blockChance =
    difficulty === 'HARD' ? 0.72 : difficulty === 'MEDIUM' ? 0.45 : 0.2;
  const aggression =
    difficulty === 'HARD' ? 0.78 : difficulty === 'MEDIUM' ? 0.56 : 0.35;

  // Immediate defensive reaction if player attacks close
  if (player.action === 'ATTACK' && dist < 175 && brain.decisionTimer <= 0.06) {
    if (Math.random() < blockChance) {
      brain.intent = player.currentMove === 'yanna_thang' || player.currentMove === 'longkhrou_khong'
        ? 'crouch'
        : 'guard';
      brain.decisionTimer = 0.24;
    }
  }

  if (brain.decisionTimer <= 0) {
    brain.decisionTimer = reactionScale + Math.random() * reactionScale;
    brain.plannedMove = null;
    brain.plannedDir = 'neutral';

    if (dist > 240) {
      brain.intent = 'approach';
      if (Math.random() < 0.18 && brain.jumpCooldown <= 0) {
        empty.jumpPressed = true;
        brain.jumpCooldown = 1.6;
      }
    } else if (dist > 145) {
      const r = Math.random();
      if (r < aggression * 0.7) {
        brain.intent = 'attack';
        if (ai.focus >= 50 && Math.random() < 0.45) {
          brain.plannedMove = 'special';
        } else if (Math.random() < 0.55) {
          brain.plannedMove = 'blade';
          brain.plannedDir = 'fwd'; // Leikak Thang
        } else {
          brain.plannedMove = 'kick';
          brain.plannedDir = 'fwd'; // Khonglon Yanba
        }
      } else if (r < 0.82) {
        brain.intent = 'approach';
      } else {
        brain.intent = 'retreat';
      }
    } else {
      // Close range exchange
      const r = Math.random();
      if (ai.focus >= 50 && r < (difficulty === 'HARD' ? 0.42 : 0.24)) {
        brain.intent = 'attack';
        brain.plannedMove = 'special';
      } else if (r < aggression) {
        brain.intent = 'attack';
        const mix = Math.random();
        if (player.action === 'CROUCH' || player.action === 'GUARD') {
          // Mix overhead or sweep
          if (mix < 0.5) {
            brain.plannedMove = 'blade';
            brain.plannedDir = 'up'; // Lankak Thang breaks low crouch
          } else {
            brain.plannedMove = 'kick';
            brain.plannedDir = 'down'; // Longkhrou Khong sweep
          }
        } else if (mix < 0.28) {
          brain.plannedMove = 'blade';
          brain.plannedDir = 'neutral'; // Khutlon Yanba
        } else if (mix < 0.52) {
          brain.plannedMove = 'blade';
          brain.plannedDir = 'down'; // Yanna-Thang Lenba
        } else if (mix < 0.76) {
          brain.plannedMove = 'kick';
          brain.plannedDir = 'neutral'; // Khongthang
        } else {
          brain.plannedMove = 'kick';
          brain.plannedDir = 'down'; // Longkhrou Khong
        }
      } else if (r < 0.86) {
        brain.intent = 'guard';
      } else {
        brain.intent = 'retreat';
      }
    }
  }

  // Apply directional intent
  if (brain.intent === 'approach') {
    if (towardLeft) empty.left = true;
    else empty.right = true;
  } else if (brain.intent === 'retreat') {
    if (towardLeft) empty.right = true;
    else empty.left = true;
  } else if (brain.intent === 'guard') {
    empty.guardHeld = true;
    if (towardLeft) empty.right = true;
    else empty.left = true;
  } else if (brain.intent === 'crouch') {
    empty.down = true;
    empty.guardHeld = true;
  } else if (brain.intent === 'attack' && brain.plannedMove) {
    if (brain.plannedDir === 'fwd') {
      if (towardLeft) empty.left = true;
      else empty.right = true;
    } else if (brain.plannedDir === 'back') {
      if (towardLeft) empty.right = true;
      else empty.left = true;
    } else if (brain.plannedDir === 'up') {
      empty.up = true;
    } else if (brain.plannedDir === 'down') {
      empty.down = true;
    }

    if (brain.plannedMove === 'special') empty.specialPressed = true;
    else if (brain.plannedMove === 'blade') empty.bladePressed = true;
    else if (brain.plannedMove === 'kick') empty.kickPressed = true;

    brain.plannedMove = null;
    brain.intent = 'circle';
  }

  // Airborne crescent kick chance
  if (ai.y < -35 && ai.action === 'JUMP' && dist < 170 && Math.random() < 0.14) {
    empty.kickPressed = true;
  }

  return empty;
}
