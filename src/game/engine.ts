import { audioEngine } from './audio';
import { MOVES_BY_ID } from './moves';
import {
  Callout,
  CameraState,
  FighterState,
  GameMode,
  InputState,
  MoveId,
  Particle,
} from './types';

export const ARENA_HALF_WIDTH = 520;
export const QUICK_DUEL_OPPONENT_MAX_HP = 60;
const GRAVITY = 1750;
const JUMP_VELOCITY = -690;
const WALK_FWD_SPEED = 245;
const WALK_BACK_SPEED = 185;

export function createFighter(
  id: 'p1' | 'p2',
  name: string,
  title: string,
  x: number,
  facing: 1 | -1
): FighterState {
  return {
    id,
    name,
    title,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    maxHp: 100,
    trailHp: 100,
    focus: 0,
    action: 'IDLE',
    actionTime: 0,
    actionDuration: 0,
    currentMove: null,
    hitsLandedThisMove: [],
    guardStartTime: -99,
    comboCount: 0,
    comboResetTimer: 0,
    sashPoints: [],
    slashTrail: [],
    animSeed: id === 'p1' ? 0.3 : 2.1,
  };
}

export interface StepContext {
  dt: number;
  nowSec: number;
  p1: FighterState;
  p2: FighterState;
  p1Input: InputState;
  p2Input: InputState;
  particles: Particle[];
  camera: CameraState;
  mode: GameMode;
  onCallout: (c: Omit<Callout, 'id' | 'age'>) => void;
  onHitstop: (sec: number) => void;
  onFlash: (alpha: number) => void;
}

function spawnParticles(
  particles: Particle[],
  x: number,
  y: number,
  count: number,
  type: Particle['type'],
  color: string,
  speedScale = 1
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (60 + Math.random() * 240) * speedScale;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (type === 'dust' ? 40 : 120),
      life: type === 'spark' ? 0.25 + Math.random() * 0.18 : 0.35 + Math.random() * 0.25,
      maxLife: 0.45,
      size: type === 'spark' ? 2 + Math.random() * 2 : 3 + Math.random() * 4,
      color,
      type,
    });
  }
}

function resolveMoveFromInput(fighter: FighterState, input: InputState): MoveId | null {
  const isAirborne = fighter.y < -12;
  const movingHoriz = input.left || input.right;

  if (input.specialPressed && fighter.focus >= 50) {
    return 'khujeng_leibi';
  }
  if (input.bladePressed && input.kickPressed && fighter.focus >= 50) {
    return 'khujeng_leibi';
  }

  if (input.bladePressed) {
    if (isAirborne || input.up) return 'lankak_thang';
    if (input.down) return 'yanna_thang';
    if (movingHoriz) return 'leikak_thang';
    return 'khutlon_yanba';
  }

  if (input.kickPressed) {
    if (isAirborne) return 'chong_khong';
    if (input.down) return 'longkhrou_khong';
    if (movingHoriz) return 'khonglon_yanba';
    return 'khongthang';
  }

  return null;
}

function updateFighterAction(
  fighter: FighterState,
  opponent: FighterState,
  input: InputState,
  dt: number,
  nowSec: number,
  particles: Particle[],
  onCallout: StepContext['onCallout'],
  onFlash: StepContext['onFlash']
) {
  fighter.actionTime += dt;
  fighter.trailHp += (fighter.hp - fighter.trailHp) * Math.min(1, dt * 4.5);

  if (fighter.comboResetTimer > 0) {
    fighter.comboResetTimer -= dt;
    if (fighter.comboResetTimer <= 0) {
      fighter.comboCount = 0;
    }
  }

  // Age slash trail
  for (let i = fighter.slashTrail.length - 1; i >= 0; i--) {
    fighter.slashTrail[i].alpha -= dt * 5.8;
    if (fighter.slashTrail[i].alpha <= 0) {
      fighter.slashTrail.splice(i, 1);
    }
  }

  // Update facing when grounded & neutral
  if (
    fighter.y >= 0 &&
    (fighter.action === 'IDLE' ||
      fighter.action === 'WALK_FWD' ||
      fighter.action === 'WALK_BACK' ||
      fighter.action === 'CROUCH' ||
      fighter.action === 'GUARD')
  ) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }

  const locked =
    fighter.action === 'HITSTUN' ||
    fighter.action === 'KNOCKDOWN' ||
    fighter.action === 'DEFEAT' ||
    fighter.action === 'VICTORY';

  if (locked) {
    if (
      (fighter.action === 'HITSTUN' || fighter.action === 'KNOCKDOWN') &&
      fighter.actionTime >= fighter.actionDuration &&
      fighter.y >= 0
    ) {
      fighter.action = 'IDLE';
      fighter.actionTime = 0;
    }
    return;
  }

  // Attacking
  if (fighter.action === 'ATTACK' && fighter.currentMove) {
    const spec = MOVES_BY_ID[fighter.currentMove];
    if (fighter.actionTime >= spec.duration) {
      fighter.action = fighter.y < 0 ? 'JUMP' : 'IDLE';
      fighter.currentMove = null;
      fighter.actionTime = 0;
      fighter.actionDuration = 0;
    }
    return;
  }

  if (fighter.action === 'PARRY_FLASH') {
    if (fighter.actionTime >= fighter.actionDuration) {
      fighter.action = 'GUARD';
      fighter.actionTime = 0;
    }
    return;
  }

  // Check attack startup
  const nextMove = resolveMoveFromInput(fighter, input);
  if (nextMove) {
    const spec = MOVES_BY_ID[nextMove];
    if (spec.focusCost) {
      fighter.focus = Math.max(0, fighter.focus - spec.focusCost);
    }
    fighter.action = 'ATTACK';
    fighter.currentMove = nextMove;
    fighter.actionTime = 0;
    fighter.actionDuration = spec.duration;
    fighter.hitsLandedThisMove = [];

    // Forward lunge
    const moveDir = input.left ? -1 : input.right ? 1 : fighter.facing;
    const lungeDir = nextMove === 'lankak_thang' || nextMove === 'khujeng_leibi' ? fighter.facing : moveDir;
    fighter.vx = lungeDir * spec.lungeVx;

    if (nextMove === 'lankak_thang' && input.up && fighter.y >= 0) {
      fighter.vy = -440;
    }

    if (nextMove === 'khujeng_leibi') {
      audioEngine.playSpecial();
      onFlash(0.75);
    } else {
      audioEngine.playWhoosh(spec.hits[0].damage >= 13);
    }

    onCallout({
      fighterId: fighter.id,
      title: spec.name,
      subtitle: spec.technique,
      accent: nextMove === 'khujeng_leibi' ? 'gold' : fighter.id === 'p1' ? 'crimson' : 'steel',
      duration: nextMove === 'khujeng_leibi' ? 1.8 : 1.15,
    });
    return;
  }

  // Jump
  if (input.jumpPressed && fighter.y >= 0) {
    fighter.vy = JUMP_VELOCITY;
    fighter.action = 'JUMP';
    fighter.actionTime = 0;
    fighter.vx = input.left ? -WALK_FWD_SPEED : input.right ? WALK_FWD_SPEED : 0;
    spawnParticles(particles, fighter.x, 0, 5, 'dust', 'rgba(203,213,225,0.45)', 0.6);
    return;
  }

  if (fighter.y < 0) {
    fighter.action = 'JUMP';
    if (input.left) fighter.vx = -WALK_FWD_SPEED * 0.9;
    else if (input.right) fighter.vx = WALK_FWD_SPEED * 0.9;
    return;
  }

  // Guard / Crouch (Phidup / Hanba Guard)
  const holdingBack =
    (fighter.facing === 1 && input.left) || (fighter.facing === -1 && input.right);
  const opponentThreat =
    opponent.action === 'ATTACK' && Math.abs(opponent.x - fighter.x) < 220;

  if (input.guardHeld || (holdingBack && opponentThreat)) {
    if (fighter.action !== 'GUARD') {
      fighter.guardStartTime = nowSec;
    }
    fighter.action = 'GUARD';
    fighter.vx = holdingBack ? -fighter.facing * WALK_BACK_SPEED * 0.45 : 0;
    return;
  }

  if (input.down) {
    fighter.action = 'CROUCH';
    fighter.vx = 0;
    return;
  }

  // Walk
  if (input.left || input.right) {
    const dir = input.left ? -1 : 1;
    const isForward = dir === fighter.facing;
    fighter.action = isForward ? 'WALK_FWD' : 'WALK_BACK';
    fighter.vx = dir * (isForward ? WALK_FWD_SPEED : WALK_BACK_SPEED);
    return;
  }

  fighter.action = 'IDLE';
  fighter.vx *= Math.max(0, 1 - dt * 14);
}

function applyPhysics(fighter: FighterState, dt: number, particles: Particle[]) {
  const wasAir = fighter.y < 0;
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  if (fighter.y < 0) {
    fighter.vy += GRAVITY * dt;
  }

  if (fighter.y >= 0) {
    fighter.y = 0;
    fighter.vy = 0;
    if (wasAir) {
      spawnParticles(particles, fighter.x, 0, 6, 'dust', 'rgba(203,213,225,0.5)', 0.7);
      if (fighter.action === 'JUMP') {
        fighter.action = 'IDLE';
      }
    }
  }

  // Friction when grounded
  if (fighter.y >= 0 && fighter.action !== 'WALK_FWD' && fighter.action !== 'WALK_BACK') {
    fighter.vx *= Math.max(0, 1 - dt * 9.5);
  }

  fighter.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, fighter.x));
}

function resolveAttackHit(
  attacker: FighterState,
  defender: FighterState,
  nowSec: number,
  particles: Particle[],
  camera: CameraState,
  mode: GameMode,
  onCallout: StepContext['onCallout'],
  onHitstop: StepContext['onHitstop'],
  onFlash: StepContext['onFlash']
) {
  if (attacker.action !== 'ATTACK' || !attacker.currentMove) return;
  const spec = MOVES_BY_ID[attacker.currentMove];
  const progress = attacker.actionTime / spec.duration;

  spec.hits.forEach((hit, idx) => {
    if (attacker.hitsLandedThisMove.includes(idx)) return;
    if (progress < hit.start || progress > hit.end) return;

    const hitX = attacker.x + attacker.facing * (hit.range * 0.68);
    const hitY = attacker.y + hit.yOffset;

    const defCenterX = defender.x;
    const defHeight = defender.action === 'CROUCH' ? 68 : 138;
    const defTopY = defender.y - defHeight;
    const defBottomY = defender.y;

    const dx = Math.abs(hitX - defCenterX);
    const maxReach = hit.range * 0.48 + hit.radius + 26;
    const verticalHit = hitY + hit.radius >= defTopY && hitY - hit.radius <= defBottomY;

    if (dx <= maxReach && verticalHit) {
      attacker.hitsLandedThisMove.push(idx);

      // Check guard / Hanba parry
      const isBlocking =
        defender.action === 'GUARD' ||
        (defender.action === 'CROUCH' && hit.height === 'low');

      const blockedByStance =
        isBlocking &&
        !(defender.action === 'CROUCH' && hit.height === 'overhead') &&
        !(defender.action === 'GUARD' && hit.height === 'low' && defender.y >= 0 && Math.random() < 0.25);

      if (blockedByStance) {
        const isPerfectParry = nowSec - defender.guardStartTime <= 0.19;
        audioEngine.playParry(isPerfectParry);

        if (isPerfectParry) {
          defender.action = 'PARRY_FLASH';
          defender.actionTime = 0;
          defender.actionDuration = 0.22;
          defender.focus = Math.min(100, defender.focus + 16);
          attacker.action = 'HITSTUN';
          attacker.currentMove = null;
          attacker.actionTime = 0;
          attacker.actionDuration = 0.32;
          attacker.vx = -attacker.facing * 210;

          spawnParticles(particles, (attacker.x + defender.x) / 2, hitY, 18, 'spark', '#fde047', 1.45);
          onHitstop(0.085);
          onFlash(0.65);
          camera.shake = Math.max(camera.shake, 0.7);
          camera.tilt = attacker.facing * -0.022;

          onCallout({
            fighterId: defender.id,
            title: 'Hanba Parry',
            subtitle: 'Perfect blade deflection',
            accent: 'gold',
            duration: 1.25,
          });
        } else {
          // Standard block with small chip damage
          const chip = Math.max(1, Math.round(hit.damage * 0.18));
          if (mode !== 'QUICK_DUEL' || defender.id === 'p2') {
            defender.hp = Math.max(mode === 'QUICK_DUEL' ? 0 : 1, defender.hp - chip);
          }
          defender.vx = attacker.facing * hit.knockbackX * 0.55;
          defender.focus = Math.min(100, defender.focus + 5);
          spawnParticles(particles, (attacker.x + defender.x) / 2, hitY, 10, 'spark', '#fbbf24', 1.0);
          onHitstop(0.04);
          camera.shake = Math.max(camera.shake, 0.35);
          if (defender.hp <= 0) {
            defender.action = 'DEFEAT';
            defender.currentMove = null;
            defender.actionTime = 0;
            defender.actionDuration = 2.0;
            defender.vx = attacker.facing * 260;
            defender.vy = -180;
            onHitstop(0.11);
            onFlash(0.8);
            camera.shake = Math.max(camera.shake, 0.85);
          }
        }
        return;
      }

      // Clean hit!
      const isHeavy = hit.damage >= 13 || attacker.currentMove === 'khujeng_leibi';
      audioEngine.playHit(hit.isBlade, isHeavy);

      if (mode === 'QUICK_DUEL' && defender.id === 'p1') {
        defender.hp = Math.max(15, defender.hp - hit.damage);
      } else {
        defender.hp = Math.max(0, defender.hp - hit.damage);
      }

      attacker.focus = Math.min(100, attacker.focus + hit.focusGain);
      defender.focus = Math.min(100, defender.focus + 6);
      attacker.comboCount += 1;
      attacker.comboResetTimer = 1.65;

      defender.currentMove = null;
      defender.actionTime = 0;
      if (defender.hp <= 0) {
        defender.action = 'DEFEAT';
        defender.actionDuration = 2.0;
        defender.vx = attacker.facing * 260;
        defender.vy = -180;
        onHitstop(0.11);
        onFlash(0.8);
      } else if (attacker.currentMove === 'longkhrou_khong' || (attacker.currentMove === 'khujeng_leibi' && idx === 1)) {
        defender.action = 'KNOCKDOWN';
        defender.actionDuration = 0.58;
        defender.vx = attacker.facing * hit.knockbackX;
        defender.vy = hit.knockbackY;
        onHitstop(isHeavy ? 0.08 : 0.045);
      } else {
        defender.action = 'HITSTUN';
        defender.actionDuration = hit.hitstun;
        defender.vx = attacker.facing * hit.knockbackX;
        defender.vy = hit.knockbackY;
        onHitstop(isHeavy ? 0.068 : 0.04);
      }

      camera.shake = Math.max(camera.shake, isHeavy ? 0.85 : 0.45);
      camera.tilt = attacker.facing * (isHeavy ? 0.026 : 0.012);

      const impactX = (attacker.x + defender.x) / 2;
      spawnParticles(
        particles,
        impactX,
        hitY,
        isHeavy ? 18 : 10,
        'spark',
        attacker.currentMove === 'khujeng_leibi' ? '#fbbf24' : '#f87171',
        isHeavy ? 1.35 : 0.95
      );
      spawnParticles(particles, impactX, hitY, 8, 'ink', '#09090b', 0.9);
    }
  });
}

export function stepCombatSimulation(ctx: StepContext) {
  const { dt, nowSec, p1, p2, p1Input, p2Input, particles, camera, mode, onCallout, onHitstop, onFlash } = ctx;

  updateFighterAction(p1, p2, p1Input, dt, nowSec, particles, onCallout, onFlash);
  updateFighterAction(p2, p1, p2Input, dt, nowSec, particles, onCallout, onFlash);

  applyPhysics(p1, dt, particles);
  applyPhysics(p2, dt, particles);

  // Prevent fighter body overlap when grounded
  const minSpacing = 62;
  const gap = Math.abs(p1.x - p2.x);
  if (gap < minSpacing && Math.abs(p1.y - p2.y) < 90) {
    const push = (minSpacing - gap) * 0.5;
    if (p1.x <= p2.x) {
      p1.x -= push;
      p2.x += push;
    } else {
      p1.x += push;
      p2.x -= push;
    }
  }

  resolveAttackHit(p1, p2, nowSec, particles, camera, mode, onCallout, onHitstop, onFlash);
  resolveAttackHit(p2, p1, nowSec, particles, camera, mode, onCallout, onHitstop, onFlash);

  // Quick Duel keeps the player protected and lets them build focus.
  if (mode === 'QUICK_DUEL') {
    p1.focus = Math.min(100, p1.focus + dt * 6);
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.type === 'spark' || pt.type === 'ink') {
      pt.vy += 680 * dt;
    }
    pt.life -= dt;
    if (pt.life <= 0) {
      particles.splice(i, 1);
    }
  }

  // Update dynamic Shadow Fight camera
  const midX = (p1.x + p2.x) * 0.5;
  const dist = Math.abs(p1.x - p2.x);
  const targetZoom = 1.21 - Math.min(0.14, (dist / 640) * 0.14);
  camera.x += (midX - camera.x) * Math.min(1, dt * 5.2);
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 3.8);
  camera.tilt *= Math.max(0, 1 - dt * 11);
  camera.shake = Math.max(0, camera.shake - dt * 3.6);
  camera.swayPhase += dt;
}
