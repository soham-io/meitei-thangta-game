export type GamePhase =
  | 'TITLE_MENU'
  | 'ROUND_INTRO'
  | 'PLAYING'
  | 'ROUND_OVER'
  | 'MATCH_OVER'
  | 'PAUSED';

export type Difficulty = 'APPRENTICE' | 'WARRIOR' | 'MASTER';
export type GameMode = 'DUEL' | 'SPARRING';

export type MoveId =
  | 'khutlon_yanba'
  | 'leikak_thang'
  | 'lankak_thang'
  | 'yanna_thang'
  | 'khongthang'
  | 'khonglon_yanba'
  | 'longkhrou_khong'
  | 'chong_khong'
  | 'khujeng_leibi';

export type HitHeight = 'high' | 'mid' | 'low' | 'overhead';

export interface HitWindow {
  start: number;
  end: number;
  damage: number;
  range: number;
  yOffset: number;
  radius: number;
  height: HitHeight;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  focusGain: number;
  isBlade: boolean;
}

export interface MoveSpec {
  id: MoveId;
  name: string;
  inputLabel: string;
  technique: string;
  duration: number;
  lungeVx: number;
  airborne?: boolean;
  focusCost?: number;
  hits: HitWindow[];
}

export type FighterAction =
  | 'IDLE'
  | 'WALK_FWD'
  | 'WALK_BACK'
  | 'CROUCH'
  | 'JUMP'
  | 'GUARD'
  | 'PARRY_FLASH'
  | 'ATTACK'
  | 'HITSTUN'
  | 'KNOCKDOWN'
  | 'VICTORY'
  | 'DEFEAT';

export interface SlashPoint {
  x: number;
  y: number;
  alpha: number;
  width: number;
  color: string;
}

export interface FighterState {
  id: 'p1' | 'p2';
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  trailHp: number;
  focus: number;
  action: FighterAction;
  actionTime: number;
  actionDuration: number;
  currentMove: MoveId | null;
  hitsLandedThisMove: number[];
  guardStartTime: number;
  comboCount: number;
  comboResetTimer: number;
  sashPoints: Array<{ x: number; y: number }>;
  slashTrail: SlashPoint[];
  animSeed: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  bladePressed: boolean;
  kickPressed: boolean;
  specialPressed: boolean;
  guardHeld: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  type: 'spark' | 'dust' | 'ink' | 'ember';
}

export interface Callout {
  id: number;
  fighterId: 'p1' | 'p2';
  title: string;
  subtitle: string;
  accent: 'gold' | 'crimson' | 'steel';
  age: number;
  duration: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  tilt: number;
  shake: number;
  swayPhase: number;
}

export interface CustomArtState {
  backgroundUrl: string | null;
  fightersUrl: string | null;
}

export interface CareerStats {
  wins: number;
  losses: number;
  bestStreak: number;
  currentStreak: number;
  fastestKoSec: number | null;
}
