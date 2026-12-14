import { CameraState, FighterState, MoveId, Particle } from './types';

interface JointPose {
  hipY: number; // height of pelvis above ground (positive up)
  torsoLean: number; // radians, positive leans forward
  headTilt: number;
  frontShoulder: number;
  frontElbow: number;
  backShoulder: number;
  backElbow: number;
  frontHip: number;
  frontKnee: number;
  backHip: number;
  backKnee: number;
  swordAngle: number; // relative to front forearm
  swordDraw: boolean;
}

const DEFAULT_POSE: JointPose = {
  hipY: 74,
  torsoLean: 0.3, // Nongsha Phirep 45-degree lion posture lean
  headTilt: 0.08,
  frontShoulder: 0.45,
  frontElbow: 1.15,
  backShoulder: -0.58,
  backElbow: 1.05,
  frontHip: 0.52,
  frontKnee: -0.58,
  backHip: -0.46,
  backKnee: -0.42,
  swordAngle: 0.62,
  swordDraw: true,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function mixPose(a: JointPose, b: JointPose, t: number): JointPose {
  return {
    hipY: lerp(a.hipY, b.hipY, t),
    torsoLean: lerp(a.torsoLean, b.torsoLean, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    frontShoulder: lerp(a.frontShoulder, b.frontShoulder, t),
    frontElbow: lerp(a.frontElbow, b.frontElbow, t),
    backShoulder: lerp(a.backShoulder, b.backShoulder, t),
    backElbow: lerp(a.backElbow, b.backElbow, t),
    frontHip: lerp(a.frontHip, b.frontHip, t),
    frontKnee: lerp(a.frontKnee, b.frontKnee, t),
    backHip: lerp(a.backHip, b.backHip, t),
    backKnee: lerp(a.backKnee, b.backKnee, t),
    swordAngle: lerp(a.swordAngle, b.swordAngle, t),
    swordDraw: b.swordDraw,
  };
}

function getMovePose(move: MoveId, p: number): JointPose {
  const base = { ...DEFAULT_POSE };

  switch (move) {
    case 'khutlon_yanba': {
      // Quick diagonal hilt-and-blade snap forward
      const swing = p < 0.35 ? easeOutCubic(p / 0.35) : 1 - easeInOut((p - 0.35) / 0.65);
      return {
        ...base,
        hipY: 70,
        torsoLean: lerp(0.28, 0.56, swing),
        frontShoulder: lerp(0.85, 1.68, swing),
        frontElbow: lerp(1.3, 0.18, swing),
        swordAngle: lerp(0.7, -0.38, swing),
        backShoulder: -0.78,
        backElbow: 1.25,
        frontHip: lerp(0.5, 0.72, swing),
        frontKnee: lerp(-0.6, -0.8, swing),
      };
    }

    case 'leikak_thang': {
      // Forward diagonal sword cut
      const windup = p < 0.3 ? p / 0.3 : 1;
      const slash = p >= 0.3 && p < 0.65 ? easeOutCubic((p - 0.3) / 0.35) : p >= 0.65 ? 1 - (p - 0.65) / 0.35 : 0;
      return {
        ...base,
        hipY: lerp(72, 66, slash),
        torsoLean: lerp(0.15, 0.68, slash) - 0.12 * windup * (1 - slash),
        frontShoulder: lerp(2.2, 1.05, slash),
        frontElbow: lerp(0.9, 0.1, slash),
        swordAngle: lerp(1.0, -0.58, slash),
        backShoulder: lerp(-0.4, -1.1, slash),
        frontHip: lerp(0.45, 0.82, slash),
        frontKnee: lerp(-0.5, -0.92, slash),
        backHip: lerp(-0.4, -0.72, slash),
      };
    }

    case 'lankak_thang': {
      // High / leaping overhead slash forward
      const peak = p < 0.36 ? easeOutCubic(p / 0.36) : 1;
      const chop = p >= 0.36 ? easeOutCubic((p - 0.36) / 0.32) : 0;
      const recover = p > 0.72 ? (p - 0.72) / 0.28 : 0;
      const active = clamp01(chop - recover);
      return {
        ...base,
        hipY: lerp(76, 82, peak * (1 - chop)) - 10 * active,
        torsoLean: lerp(-0.15, 0.72, active),
        frontShoulder: lerp(2.65, 0.82, active),
        frontElbow: lerp(0.65, 0.1, active),
        swordAngle: lerp(0.4, -0.65, active),
        backShoulder: lerp(1.8, -0.85, active),
        frontHip: lerp(0.35, 0.76, active),
        frontKnee: lerp(-0.4, -0.85, active),
      };
    }

    case 'yanna_thang': {
      // Low sweeping blade slash forward
      const sweep = p < 0.62 ? easeOutCubic(p / 0.32) : 1 - (p - 0.62) / 0.38;
      return {
        ...base,
        hipY: lerp(70, 44, sweep),
        torsoLean: lerp(0.3, 0.78, sweep),
        frontShoulder: lerp(0.35, 1.35, sweep),
        frontElbow: lerp(1.1, 0.08, sweep),
        swordAngle: lerp(0.7, -0.4, sweep),
        frontHip: lerp(0.5, 1.08, sweep),
        frontKnee: lerp(-0.6, -1.32, sweep),
        backHip: lerp(-0.4, -0.85, sweep),
        backKnee: lerp(-0.5, -0.85, sweep),
      };
    }

    case 'khongthang': {
      // Rising martial front kick forward
      const snap = p < 0.5 ? easeOutCubic(p / 0.28) : 1 - (p - 0.5) / 0.5;
      return {
        ...base,
        hipY: 76,
        torsoLean: lerp(0.28, -0.22, snap),
        frontShoulder: 0.75,
        frontElbow: 1.35,
        swordAngle: 0.85,
        frontHip: lerp(0.45, 1.68, snap),
        frontKnee: lerp(-0.6, -0.1, snap),
        backHip: -0.18,
        backKnee: -0.18,
      };
    }

    case 'khonglon_yanba': {
      // Lunging thrust kick forward
      const thrust = p < 0.6 ? easeOutCubic(p / 0.32) : 1 - (p - 0.6) / 0.4;
      return {
        ...base,
        hipY: lerp(74, 70, thrust),
        torsoLean: lerp(0.3, -0.45, thrust),
        frontShoulder: 0.5,
        frontElbow: 1.4,
        backShoulder: -0.9,
        swordAngle: 0.9,
        frontHip: lerp(0.4, 1.55, thrust),
        frontKnee: lerp(-0.7, -0.08, thrust),
        backHip: lerp(-0.4, -0.55, thrust),
        backKnee: lerp(-0.45, -0.35, thrust),
      };
    }

    case 'longkhrou_khong': {
      // Low calf-sweep kick forward
      const sweep = p < 0.6 ? easeOutCubic(p / 0.3) : 1 - (p - 0.6) / 0.4;
      return {
        ...base,
        hipY: lerp(72, 40, sweep),
        torsoLean: lerp(0.3, -0.35, sweep),
        frontShoulder: 0.9,
        frontElbow: 1.1,
        backShoulder: -1.0,
        backElbow: 0.4,
        frontHip: lerp(0.4, 1.25, sweep),
        frontKnee: lerp(-0.6, -0.08, sweep),
        backHip: lerp(-0.4, -0.85, sweep),
        backKnee: lerp(-0.5, -1.35, sweep),
      };
    }

    case 'chong_khong': {
      // Flying crescent kick forward
      const arc = Math.sin(clamp01(p) * Math.PI);
      return {
        ...base,
        hipY: 78,
        torsoLean: lerp(0.2, -0.35, arc),
        frontShoulder: 0.9,
        frontElbow: 1.2,
        backShoulder: -0.8,
        frontHip: lerp(0.6, 1.82, arc),
        frontKnee: lerp(-0.8, -0.14, arc),
        backHip: lerp(-0.5, -0.85, arc),
        backKnee: lerp(-0.9, -1.15, arc),
      };
    }

    case 'khujeng_leibi': {
      // Figure-8 swirling twin-arc finisher forward
      if (p < 0.48) {
        const s1 = easeOutCubic(p / 0.42);
        return {
          ...base,
          hipY: lerp(70, 62, s1),
          torsoLean: lerp(0.2, 0.72, s1),
          frontShoulder: lerp(2.3, 0.85, s1),
          frontElbow: lerp(0.7, 0.05, s1),
          swordAngle: lerp(0.9, -0.75, s1),
          backShoulder: lerp(-0.4, -1.2, s1),
          frontHip: lerp(0.5, 0.9, s1),
          frontKnee: lerp(-0.6, -1.0, s1),
        };
      }
      const s2 = easeOutCubic((p - 0.48) / 0.36);
      const rec = p > 0.84 ? (p - 0.84) / 0.16 : 0;
      const w = clamp01(s2 - rec);
      return {
        ...base,
        hipY: lerp(62, 68, w),
        torsoLean: lerp(-0.1, 0.78, w),
        frontShoulder: lerp(2.6, 1.15, w),
        frontElbow: lerp(0.4, 0.05, w),
        swordAngle: lerp(-0.85, 0.55, w),
        backShoulder: lerp(1.1, -0.95, w),
        frontHip: lerp(0.8, 0.95, w),
        frontKnee: lerp(-0.9, -0.95, w),
      };
    }

    default:
      return base;
  }
}

function getFighterPose(fighter: FighterState, timeSec: number): JointPose {
  const breathe = Math.sin(timeSec * 3.4 + fighter.animSeed) * 2.2;
  const idle: JointPose = {
    ...DEFAULT_POSE,
    hipY: DEFAULT_POSE.hipY + breathe,
    frontShoulder: DEFAULT_POSE.frontShoulder + Math.sin(timeSec * 3.4 + fighter.animSeed) * 0.04,
  };

  const p = fighter.actionDuration > 0 ? clamp01(fighter.actionTime / fighter.actionDuration) : 0;

  switch (fighter.action) {
    case 'IDLE':
      return idle;

    case 'WALK_FWD':
    case 'WALK_BACK': {
      const dir = fighter.action === 'WALK_FWD' ? 1 : -1;
      const cyc = timeSec * 8.5 * dir + fighter.animSeed;
      const stride = Math.sin(cyc);
      return {
        ...idle,
        hipY: 73 + Math.abs(Math.cos(cyc)) * 3,
        torsoLean: fighter.action === 'WALK_FWD' ? 0.38 : 0.2,
        frontHip: 0.48 + stride * 0.36,
        frontKnee: -0.54 - Math.max(0, stride) * 0.42,
        backHip: -0.4 - stride * 0.36,
        backKnee: -0.44 - Math.max(0, -stride) * 0.42,
        frontShoulder: 0.48 + stride * 0.08,
      };
    }

    case 'CROUCH':
      return {
        ...idle,
        hipY: 46 + breathe * 0.5,
        torsoLean: 0.56,
        frontHip: 1.05,
        frontKnee: -1.45,
        backHip: -0.72,
        backKnee: -1.25,
        frontShoulder: 0.68,
        frontElbow: 1.35,
        swordAngle: 0.4,
      };

    case 'JUMP':
      return {
        ...idle,
        hipY: 78,
        torsoLean: 0.24,
        frontHip: 0.85,
        frontKnee: -1.15,
        backHip: -0.35,
        backKnee: -1.05,
        frontShoulder: 0.95,
        frontElbow: 1.1,
      };

    case 'GUARD':
    case 'PARRY_FLASH':
      return {
        ...idle,
        hipY: 68,
        torsoLean: 0.12,
        frontShoulder: 1.25,
        frontElbow: 1.3,
        swordAngle: 1.22, // diagonal Hanba shield across chest & face
        backShoulder: 0.4,
        backElbow: 1.45,
        frontHip: 0.58,
        frontKnee: -0.74,
      };

    case 'ATTACK':
      return fighter.currentMove ? getMovePose(fighter.currentMove, p) : idle;

    case 'HITSTUN': {
      const recoil = Math.sin(clamp01(p) * Math.PI);
      return {
        ...idle,
        hipY: 70,
        torsoLean: -0.35 * recoil,
        headTilt: -0.45 * recoil,
        frontShoulder: 0.15,
        frontElbow: 0.8,
        backShoulder: -0.85,
        frontHip: 0.32,
        frontKnee: -0.45,
      };
    }

    case 'KNOCKDOWN':
    case 'DEFEAT': {
      const fall = fighter.action === 'DEFEAT' ? easeOutCubic(Math.min(1, fighter.actionTime * 2.2)) : Math.sin(p * Math.PI);
      return mixPose(idle, {
        hipY: 16,
        torsoLean: -1.42,
        headTilt: -0.2,
        frontShoulder: 0.2,
        frontElbow: 0.4,
        backShoulder: -1.1,
        backElbow: 0.3,
        frontHip: 0.2,
        frontKnee: -0.3,
        backHip: -0.15,
        backKnee: -0.25,
        swordAngle: -0.5,
        swordDraw: true,
      }, fall);
    }

    case 'VICTORY': {
      const salute = easeOutCubic(Math.min(1, fighter.actionTime * 2));
      return mixPose(idle, {
        ...idle,
        hipY: 78,
        torsoLean: 0.08,
        frontShoulder: 2.1,
        frontElbow: 0.25,
        swordAngle: 0.25,
        backShoulder: -0.45,
        backElbow: 1.3,
        frontHip: 0.28,
        frontKnee: -0.3,
        backHip: -0.25,
        backKnee: -0.25,
      }, salute);
    }

    default:
      return idle;
  }
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w1: number,
  w2: number,
  fill: string,
  rimColor: string
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  ctx.arc(x2, y2, w2, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.arc(x1, y1, w1, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export interface RenderedSwordTip {
  x: number;
  y: number;
}

export function drawArenaAndFighters(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  camera: CameraState,
  bgImage: HTMLImageElement | null,
  p1: FighterState,
  p2: FighterState,
  particles: Particle[],
  flashAlpha: number
): { p1Tip: RenderedSwordTip; p2Tip: RenderedSwordTip } {
  ctx.clearRect(0, 0, width, height);

  // Camera transform with Shadow Fight breathing sway, impact micro-tilt, and distance zoom
  const swayX = Math.sin(camera.swayPhase * 0.85) * 6;
  const swayY = Math.cos(camera.swayPhase * 1.15) * 3.5;
  const shakeX = (Math.random() - 0.5) * camera.shake * 14;
  const shakeY = (Math.random() - 0.5) * camera.shake * 10;

  const minZoom = 1.07;
  const effectiveZoom = Math.max(minZoom, camera.zoom);
  const isMobilePortrait = height > width && width < 900;

  // 1. Background Layer (aspect-preserving cover)
  ctx.save();
  if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    const imgW = bgImage.naturalWidth;
    const imgH = bgImage.naturalHeight;
    const coverScale = Math.max(width / imgW, height / imgH) * (isMobilePortrait ? 1.04 : 1);
    const drawW = imgW * coverScale;
    const drawH = imgH * coverScale;
    const backgroundOffsetY = isMobilePortrait ? -height * 0.02 : 0;
    ctx.drawImage(
      bgImage,
      (width - drawW) / 2,
      (height - drawH) / 2 + backgroundOffsetY,
      drawW,
      drawH
    );
  } else {
    drawProceduralPagodaArena(ctx, width, height, timeSec, camera.x, swayX, swayY);
  }

  // Subtle misty horizon veil
  const mistGrad = ctx.createLinearGradient(0, height * 0.05, 0, height * 0.5);
  mistGrad.addColorStop(0, 'rgba(18, 24, 40, 0.02)');
  mistGrad.addColorStop(0.6, 'rgba(24, 30, 44, 0.14)');
  mistGrad.addColorStop(1, 'rgba(14, 12, 16, 0.34)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(-width, 0, width * 2, height);
  ctx.restore();

  // 2. World Layer (Arena Ground + Fighters + Slash Trails + Particles)
  const groundScreenY = height * (isMobilePortrait ? 0.78 : 0.81);
  drawFooterBoard(ctx, width, height, groundScreenY);
  const worldScale = (Math.min(width / 1180, height / 680) * 1.06) * effectiveZoom;

  ctx.save();
  ctx.translate(width / 2 + shakeX, groundScreenY + shakeY);
  ctx.rotate(camera.tilt);
  ctx.scale(worldScale, worldScale);
  ctx.translate(-camera.x + swayX * 0.4, swayY * 0.4);

  // Subtle floor shadow anchors under both fighters
  for (const f of [p1, p2]) {
    const airFactor = clamp01(1 + f.y / 220);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(f.x, 4, 48 * airFactor, 11 * airFactor, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.52 * airFactor})`;
    ctx.fill();
    ctx.restore();
  }

  // Draw slash trails behind/around warriors
  for (const f of [p1, p2]) {
    drawSlashTrail(ctx, f);
  }

  // Draw fighters
  const p1Tip = drawFighter(ctx, p1, timeSec);
  const p2Tip = drawFighter(ctx, p2, timeSec);

  // Draw particles (sparks, dust, ink, embers)
  for (const pt of particles) {
    const alpha = clamp01(pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.type === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.025, pt.y - pt.vy * 0.025);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (pt.type === 'dust' ? 1 + (1 - alpha) * 1.4 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Impact flash overlay (Khujeng Leibi / Hanba Parry)
  if (flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 224, 160, ${flashAlpha * 0.25})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle atmospheric vignette so edges feel cinematic without crushing darks
  const vig = ctx.createRadialGradient(
    width / 2,
    height * 0.48,
    width * 0.32,
    width / 2,
    height * 0.5,
    width * 0.82
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,6,10,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  return { p1Tip, p2Tip };
}

function drawFooterBoard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundScreenY: number
) {
  const centerX = width / 2;
  const topY = groundScreenY;
  const nearY = Math.min(height * 0.94, topY + Math.min(height * 0.13, 118));
  const frontY = Math.min(height * 0.98, nearY + Math.min(height * 0.035, 24));
  const topHalfWidth = Math.min(width * 0.38, 510);
  const nearHalfWidth = Math.min(width * 0.46, 580);

  ctx.save();

  const topGradient = ctx.createLinearGradient(0, topY, 0, nearY);
  topGradient.addColorStop(0, '#725034');
  topGradient.addColorStop(1, '#38251a');
  ctx.beginPath();
  ctx.moveTo(centerX - topHalfWidth, topY);
  ctx.lineTo(centerX + topHalfWidth, topY);
  ctx.lineTo(centerX + nearHalfWidth, nearY);
  ctx.lineTo(centerX - nearHalfWidth, nearY);
  ctx.closePath();
  ctx.fillStyle = topGradient;
  ctx.fill();
  ctx.strokeStyle = '#b58a54';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(24, 14, 9, 0.75)';
  ctx.lineWidth = 2;
  for (let plank = 1; plank < 8; plank++) {
    const fraction = plank / 8;
    const topX = centerX - topHalfWidth + topHalfWidth * 2 * fraction;
    const nearX = centerX - nearHalfWidth + nearHalfWidth * 2 * fraction;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(nearX, nearY);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(centerX - nearHalfWidth, nearY);
  ctx.lineTo(centerX + nearHalfWidth, nearY);
  ctx.lineTo(centerX + nearHalfWidth, frontY);
  ctx.lineTo(centerX - nearHalfWidth, frontY);
  ctx.closePath();
  const frontGradient = ctx.createLinearGradient(0, nearY, 0, frontY);
  frontGradient.addColorStop(0, '#553820');
  frontGradient.addColorStop(1, '#281911');
  ctx.fillStyle = frontGradient;
  ctx.fill();
  ctx.strokeStyle = '#9b7144';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawSlashTrail(ctx: CanvasRenderingContext2D, fighter: FighterState) {
  const pts = fighter.slashTrail;
  if (pts.length < 2) return;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const t = i / pts.length;
    ctx.save();
    ctx.globalAlpha = b.alpha * t * 0.85;
    ctx.strokeStyle = b.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = b.width * t;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  timeSec: number
): RenderedSwordTip {
  const isP1 = fighter.id === 'p1';
  const bodyFill = '#07070a';
  const rimColor =
    fighter.action === 'PARRY_FLASH'
      ? '#fde68a'
      : isP1
      ? 'rgba(245, 158, 11, 0.55)'
      : 'rgba(220, 38, 38, 0.55)';
  const sashColor = isP1 ? '#d97706' : '#b91c1c';
  const bladeGlow =
    fighter.currentMove === 'khujeng_leibi'
      ? '#fbbf24'
      : isP1
      ? '#e2e8f0'
      : '#fca5a5';

  const pose = getFighterPose(fighter, timeSec);

  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing, 1);

  const hipX = 0;
  const hipY = -pose.hipY;

  // Torso vector
  const torsoLen = 48;
  const shoulderX = hipX + Math.sin(pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(pose.torsoLean) * torsoLen;

  const neckX = shoulderX + Math.sin(pose.torsoLean * 0.7) * 9;
  const neckY = shoulderY - Math.cos(pose.torsoLean * 0.7) * 9;
  const headX = neckX + Math.sin(pose.torsoLean * 0.6 + pose.headTilt) * 12;
  const headY = neckY - Math.cos(pose.torsoLean * 0.6 + pose.headTilt) * 12;

  // Compute legs
  const thighLen = 38;
  const shinLen = 38;

  const backKneeX = hipX + Math.sin(pose.backHip) * thighLen;
  const backKneeY = hipY + Math.cos(pose.backHip) * thighLen;
  const backFootX = backKneeX + Math.sin(pose.backHip + pose.backKnee) * shinLen;
  const backFootY = backKneeY + Math.cos(pose.backHip + pose.backKnee) * shinLen;

  const frontKneeX = hipX + Math.sin(pose.frontHip) * thighLen;
  const frontKneeY = hipY + Math.cos(pose.frontHip) * thighLen;
  const frontFootX = frontKneeX + Math.sin(pose.frontHip + pose.frontKnee) * shinLen;
  const frontFootY = frontKneeY + Math.cos(pose.frontHip + pose.frontKnee) * shinLen;

  // Compute arms (0 angle = pointing straight down, negative = swinging forward/up)
  const upperArmLen = 28;
  const foreArmLen = 26;

  const backElbowX = shoulderX + Math.sin(pose.backShoulder) * upperArmLen;
  const backElbowY = shoulderY + Math.cos(pose.backShoulder) * upperArmLen;
  const backHandX = backElbowX + Math.sin(pose.backShoulder + pose.backElbow) * foreArmLen;
  const backHandY = backElbowY + Math.cos(pose.backShoulder + pose.backElbow) * foreArmLen;

  const frontElbowX = shoulderX + Math.sin(pose.frontShoulder) * upperArmLen;
  const frontElbowY = shoulderY + Math.cos(pose.frontShoulder) * upperArmLen;
  const frontHandX = frontElbowX + Math.sin(pose.frontShoulder + pose.frontElbow) * foreArmLen;
  const frontHandY = frontElbowY + Math.cos(pose.frontShoulder + pose.frontElbow) * foreArmLen;

  // Flowing Meitei warrior sash (Pung-ya / Pheijom trail)
  const sashLen = 42;
  const wave1 = Math.sin(timeSec * 6.5 + fighter.animSeed) * 8;
  const wave2 = Math.cos(timeSec * 5.2 + fighter.animSeed) * 11;
  ctx.beginPath();
  ctx.moveTo(hipX - 4, hipY - 2);
  ctx.quadraticCurveTo(
    hipX - sashLen * 0.55 - fighter.vx * 0.04,
    hipY + 8 + wave1,
    hipX - sashLen - fighter.vx * 0.07,
    hipY + 24 + wave2
  );
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = sashColor;
  ctx.stroke();

  // Back arm & back leg (darker depth)
  drawLimbSegment(ctx, hipX, hipY, backKneeX, backKneeY, 9.5, 7, '#050507', 'rgba(255,255,255,0.08)');
  drawLimbSegment(ctx, backKneeX, backKneeY, backFootX, backFootY, 6.8, 4.5, '#050507', 'rgba(255,255,255,0.08)');
  drawLimbSegment(ctx, shoulderX, shoulderY, backElbowX, backElbowY, 7.2, 5.5, '#050507', 'rgba(255,255,255,0.08)');
  drawLimbSegment(ctx, backElbowX, backElbowY, backHandX, backHandY, 5.4, 4, '#050507', 'rgba(255,255,255,0.08)');

  // Torso (broad upper chest tapering to belted waist)
  drawLimbSegment(ctx, shoulderX, shoulderY, hipX, hipY, 13.5, 9.5, bodyFill, rimColor);

  // Waist belt accent
  ctx.beginPath();
  ctx.moveTo(hipX - 9, hipY - 3);
  ctx.lineTo(hipX + 9, hipY - 3);
  ctx.strokeStyle = sashColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Head & traditional Meitei Koyen warrior topknot / Kokyet silhouette
  ctx.beginPath();
  ctx.arc(headX, headY, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = bodyFill;
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle forward-facing eye slit (+X facing opponent)
  ctx.beginPath();
  ctx.moveTo(headX + 4, headY - 2.5);
  ctx.lineTo(headX + 9.5, headY - 1.5);
  ctx.strokeStyle = isP1 ? 'rgba(251, 191, 36, 0.85)' : 'rgba(248, 113, 113, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Topknot / warrior crest
  ctx.beginPath();
  ctx.ellipse(headX - 4, headY - 12, 5, 6.5, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = bodyFill;
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.stroke();

  // Flowing headband tail
  ctx.beginPath();
  ctx.moveTo(headX - 9, headY - 3);
  ctx.quadraticCurveTo(
    headX - 24 - fighter.vx * 0.03,
    headY - 2 + wave1 * 0.5,
    headX - 36 - fighter.vx * 0.05,
    headY + 8 + wave2 * 0.6
  );
  ctx.strokeStyle = sashColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Front leg
  drawLimbSegment(ctx, hipX, hipY, frontKneeX, frontKneeY, 10, 7.2, bodyFill, rimColor);
  drawLimbSegment(ctx, frontKneeX, frontKneeY, frontFootX, frontFootY, 7, 4.6, bodyFill, rimColor);

  // Front arm
  drawLimbSegment(ctx, shoulderX, shoulderY, frontElbowX, frontElbowY, 7.6, 5.8, bodyFill, rimColor);
  drawLimbSegment(ctx, frontElbowX, frontElbowY, frontHandX, frontHandY, 5.6, 4.2, bodyFill, rimColor);

  // Curved Meitei Thang Sword in front hand
  const swordTotalAngle = pose.frontShoulder + pose.frontElbow + pose.swordAngle;
  const bladeLen = 68;
  const dirX = Math.sin(swordTotalAngle);
  const dirY = Math.cos(swordTotalAngle);
  const perpX = dirY;
  const perpY = -dirX;

  const hiltStartX = frontHandX - dirX * 12;
  const hiltStartY = frontHandY - dirY * 12;
  const guardX = frontHandX + dirX * 6;
  const guardY = frontHandY + dirY * 6;
  const midX = guardX + dirX * (bladeLen * 0.55) + perpX * 4.5;
  const midY = guardY + dirY * (bladeLen * 0.55) + perpY * 4.5;
  const tipX = guardX + dirX * bladeLen + perpX * 11;
  const tipY = guardY + dirY * bladeLen + perpY * 11;

  // Hilt
  ctx.beginPath();
  ctx.moveTo(hiltStartX, hiltStartY);
  ctx.lineTo(guardX, guardY);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Brass hand guard
  ctx.beginPath();
  ctx.moveTo(guardX - perpX * 7, guardY - perpY * 7);
  ctx.lineTo(guardX + perpX * 7, guardY + perpY * 7);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Curved Thang Blade body + gleaming edge
  ctx.beginPath();
  ctx.moveTo(guardX - perpX * 2.5, guardY - perpY * 2.5);
  ctx.quadraticCurveTo(midX - perpX * 2, midY - perpY * 2, tipX, tipY);
  ctx.quadraticCurveTo(midX + perpX * 3.5, midY + perpY * 3.5, guardX + perpX * 2.8, guardY + perpY * 2.8);
  ctx.closePath();
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = bladeGlow;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Parry flash aura
  if (fighter.action === 'PARRY_FLASH') {
    ctx.beginPath();
    ctx.arc(guardX + dirX * 24, guardY + dirY * 24, 34, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();

  return {
    x: fighter.x + fighter.facing * tipX,
    y: fighter.y + tipY,
  };
}

function drawProceduralPagodaArena(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  camX: number,
  swayX: number,
  swayY: number
) {
  const halfW = width * 0.72;
  const halfH = height * 0.72;

  // Twilight dusk sky gradient (lifted for richer atmospheric detail)
  const sky = ctx.createLinearGradient(0, -halfH, 0, halfH * 0.45);
  sky.addColorStop(0, '#0f1626');
  sky.addColorStop(0.45, '#1e2a42');
  sky.addColorStop(0.82, '#3a303f');
  sky.addColorStop(1, '#1c161b');
  ctx.fillStyle = sky;
  ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);

  // Misty moonlit glow behind the mountain valley
  const moonX = -camX * 0.05 + swayX * 0.25;
  const moonY = -height * 0.16 + swayY * 0.2;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, height * 0.46);
  moonGlow.addColorStop(0, 'rgba(252, 224, 178, 0.44)');
  moonGlow.addColorStop(0.38, 'rgba(218, 168, 124, 0.2)');
  moonGlow.addColorStop(1, 'rgba(20, 30, 52, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);

  // Far Manipur mountain ridge (slowest parallax)
  const farPx = -camX * 0.09 + swayX * 0.35;
  ctx.beginPath();
  ctx.moveTo(-halfW, halfH);
  ctx.lineTo(-halfW, -height * 0.06);
  ctx.lineTo(-width * 0.32 + farPx, -height * 0.24);
  ctx.lineTo(-width * 0.12 + farPx, -height * 0.11);
  ctx.lineTo(width * 0.08 + farPx, -height * 0.28);
  ctx.lineTo(width * 0.28 + farPx, -height * 0.13);
  ctx.lineTo(width * 0.48 + farPx, -height * 0.22);
  ctx.lineTo(halfW, -height * 0.08);
  ctx.lineTo(halfW, halfH);
  ctx.closePath();
  ctx.fillStyle = '#1b2538';
  ctx.fill();

  // Mid valley mist band
  const mist1 = ctx.createLinearGradient(0, -height * 0.05, 0, height * 0.22);
  mist1.addColorStop(0, 'rgba(176, 190, 210, 0)');
  mist1.addColorStop(0.55, 'rgba(176, 190, 210, 0.17)');
  mist1.addColorStop(1, 'rgba(20, 28, 48, 0)');
  ctx.fillStyle = mist1;
  ctx.fillRect(-halfW, -height * 0.1, halfW * 2, height * 0.35);

  // Mid mountain + Kangla stepped pagoda temple silhouette
  const midPx = -camX * 0.15 + swayX * 0.5;
  ctx.beginPath();
  ctx.moveTo(-halfW, halfH);
  ctx.lineTo(-halfW, height * 0.02);
  ctx.lineTo(-width * 0.25 + midPx, -height * 0.12);
  ctx.lineTo(-width * 0.05 + midPx, height * 0.01);
  ctx.lineTo(width * 0.22 + midPx, -height * 0.1);
  ctx.lineTo(halfW, height * 0.03);
  ctx.lineTo(halfW, halfH);
  ctx.closePath();
  ctx.fillStyle = '#131a29';
  ctx.fill();

  // Stepped Pagoda silhouette in center mist
  const pagX = midPx;
  const pagBaseY = height * 0.18;
  ctx.fillStyle = '#0f1420';
  ctx.strokeStyle = 'rgba(218, 178, 118, 0.16)';
  ctx.lineWidth = 1;
  const tiers = [
    { w: 180, h: 36, y: -36 },
    { w: 138, h: 32, y: -72 },
    { w: 98, h: 28, y: -104 },
    { w: 62, h: 24, y: -132 },
  ];
  for (const t of tiers) {
    ctx.beginPath();
    ctx.moveTo(pagX - t.w * 0.62, pagBaseY + t.y + t.h);
    ctx.quadraticCurveTo(pagX - t.w * 0.42, pagBaseY + t.y + t.h * 0.55, pagX - t.w * 0.36, pagBaseY + t.y);
    ctx.lineTo(pagX + t.w * 0.36, pagBaseY + t.y);
    ctx.quadraticCurveTo(pagX + t.w * 0.42, pagBaseY + t.y + t.h * 0.55, pagX + t.w * 0.62, pagBaseY + t.y + t.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Pagoda spire
  ctx.fillRect(pagX - 3, pagBaseY - 168, 6, 38);

  // Foreground dojo courtyard wooden deck (horizon at +0.27*height from center)
  const deckTopY = height * 0.26;
  const deckGrad = ctx.createLinearGradient(0, deckTopY, 0, halfH);
  deckGrad.addColorStop(0, '#241a15');
  deckGrad.addColorStop(0.28, '#36261d');
  deckGrad.addColorStop(1, '#140f0d');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-halfW, deckTopY, halfW * 2, halfH - deckTopY);

  // Perspective floor planks
  const fgPx = -camX * 0.35 + swayX * 0.7;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 1.5;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 75 + fgPx * 0.4, deckTopY);
    ctx.lineTo(i * 155 + fgPx, halfH);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-halfW, deckTopY);
  ctx.lineTo(halfW, deckTopY);
  ctx.strokeStyle = 'rgba(218, 165, 86, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left & Right Dojo Pillars, Crimson Silk Banners & Amber Paper Lanterns
  const sidePositions = [-width * 0.38, width * 0.38];
  sidePositions.forEach((baseX, idx) => {
    const px = baseX + fgPx * 0.75;
    const dir = idx === 0 ? 1 : -1;

    // Wooden pillar
    ctx.fillStyle = '#140f0d';
    ctx.fillRect(px - 16, -halfH, 32, halfH + deckTopY + 12);
    ctx.strokeStyle = 'rgba(139, 111, 71, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - 16, -halfH, 32, halfH + deckTopY + 12);

    // Swaying crimson banner
    const sway = Math.sin(timeSec * 1.9 + idx * 1.7) * 9;
    const bannerX = px + dir * 56;
    const bannerTopY = -height * 0.36;
    const bannerH = height * 0.42;

    ctx.beginPath();
    ctx.moveTo(bannerX - 24, bannerTopY);
    ctx.lineTo(bannerX + 24, bannerTopY);
    ctx.quadraticCurveTo(bannerX + 24 + sway * 0.6, bannerTopY + bannerH * 0.5, bannerX + 20 + sway, bannerTopY + bannerH);
    ctx.lineTo(bannerX + sway, bannerTopY + bannerH - 18);
    ctx.lineTo(bannerX - 20 + sway, bannerTopY + bannerH);
    ctx.quadraticCurveTo(bannerX - 24 + sway * 0.6, bannerTopY + bannerH * 0.5, bannerX - 24, bannerTopY);
    ctx.closePath();
    const bGrad = ctx.createLinearGradient(bannerX, bannerTopY, bannerX, bannerTopY + bannerH);
    bGrad.addColorStop(0, '#9a2622');
    bGrad.addColorStop(0.6, '#6e1916');
    bGrad.addColorStop(1, '#3b0d0c');
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 165, 86, 0.44)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Glowing paper lantern
    const lanX = px + dir * 24 + sway * 0.2;
    const lanY = -height * 0.14;
    const glow = ctx.createRadialGradient(lanX, lanY, 4, lanX, lanY, 96);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.52)');
    glow.addColorStop(0.45, 'rgba(217, 119, 6, 0.22)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lanX - 100, lanY - 100, 200, 200);

    ctx.beginPath();
    ctx.ellipse(lanX, lanY, 13, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f5a623';
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}
