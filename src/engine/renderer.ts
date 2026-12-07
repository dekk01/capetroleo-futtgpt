import { BALL_STYLES, STADIUMS } from '../data/catalog';
import {
  BallStyle,
  CelebrationId,
  GraphicsQuality,
  JerseyPattern,
  PlayerShape,
  StadiumTheme,
} from '../types/game';

export const ARENA_W = 1200;
export const ARENA_H = 720;
export const PITCH = {
  left: 90,
  right: 1110,
  top: 72,
  bottom: 648,
  width: 1020,
  height: 576,
  centerX: 600,
  centerY: 360,
  goalTop: 274,
  goalBottom: 446,
  goalDepth: 48,
};

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape?: 'circle' | 'rect' | 'spark';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  shape: PlayerShape;
  primaryColor: string;
  secondaryColor: string;
  pattern: JerseyPattern;
  stamina: number; // 0..1
  kickCharge: number; // 0..1
  kickAnim: number; // 0..1
  isKeeper?: boolean;
  isWeakened?: boolean;
  label?: string;
}

export interface RenderBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spinAngle: number;
  trail: { x: number; y: number }[];
}

export interface TrainingTarget {
  x: number;
  y: number;
  radius: number;
  active: boolean;
  pulse: number;
}

export function tracePlayerShape(
  ctx: CanvasRenderingContext2D,
  shape: PlayerShape,
  r: number
): void {
  ctx.beginPath();
  switch (shape) {
    case 'circle': {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      break;
    }
    case 'square': {
      const s = r * 0.88;
      const cr = 5;
      ctx.roundRect(-s, -s, s * 2, s * 2, cr);
      break;
    }
    case 'triangle': {
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * r * 1.12;
        const py = Math.sin(a) * r * 1.12;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'diamond': {
      ctx.moveTo(r * 1.15, 0);
      ctx.lineTo(0, r * 0.98);
      ctx.lineTo(-r * 1.15, 0);
      ctx.lineTo(0, -r * 0.98);
      ctx.closePath();
      break;
    }
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * r * 1.04;
        const py = Math.sin(a) * r * 1.04;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'octagon': {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = Math.cos(a) * r * 1.03;
        const py = Math.sin(a) * r * 1.03;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'star': {
      const spikes = 5;
      const outer = r * 1.18;
      const inner = r * 0.56;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / spikes;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'crown': {
      ctx.moveTo(-r * 0.95, r * 0.72);
      ctx.lineTo(-r * 0.95, -r * 0.45);
      ctx.lineTo(-r * 0.42, 0.05 * r);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(r * 0.42, 0.05 * r);
      ctx.lineTo(r * 0.95, -r * 0.45);
      ctx.lineTo(r * 0.95, r * 0.72);
      ctx.closePath();
      break;
    }
    case 'bolt': {
      ctx.moveTo(r * 0.2, -r * 1.1);
      ctx.lineTo(-r * 0.75, r * 0.1);
      ctx.lineTo(-r * 0.1, r * 0.1);
      ctx.lineTo(-r * 0.35, r * 1.1);
      ctx.lineTo(r * 0.8, -r * 0.12);
      ctx.lineTo(r * 0.1, -r * 0.12);
      ctx.closePath();
      break;
    }
    case 'shield': {
      ctx.moveTo(-r * 0.88, -r * 0.85);
      ctx.lineTo(r * 0.88, -r * 0.85);
      ctx.lineTo(r * 0.9, r * 0.05);
      ctx.quadraticCurveTo(r * 0.65, r * 0.82, 0, r * 1.12);
      ctx.quadraticCurveTo(-r * 0.65, r * 0.82, -r * 0.9, r * 0.05);
      ctx.closePath();
      break;
    }
  }
}

export function drawPlayerShape(
  ctx: CanvasRenderingContext2D,
  entity: RenderEntity,
  quality: GraphicsQuality
): void {
  const {
    x,
    y,
    radius,
    angle,
    shape,
    primaryColor,
    secondaryColor,
    pattern,
    kickCharge,
    kickAnim,
    isKeeper,
    isWeakened,
  } = entity;

  ctx.save();
  ctx.translate(x, y);

  // Drop shadow
  ctx.save();
  ctx.translate(3, 6);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  tracePlayerShape(ctx, shape, radius);
  ctx.fill();
  ctx.restore();

  // Kick charge arc around player
  if (kickCharge > 0.04) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * kickCharge);
    ctx.strokeStyle = kickCharge > 0.78 ? '#F59E0B' : '#34D399';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Subtle kick pulse scale
  const pulseScale = 1 + kickAnim * 0.14;
  ctx.save();
  ctx.rotate(angle);
  ctx.scale(pulseScale, pulseScale);

  // Clean solid fill inside player shape
  ctx.save();
  tracePlayerShape(ctx, shape, radius);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  if (pattern === 'halves' || pattern === 'gradient') {
    ctx.save();
    ctx.clip();
    const grad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, 2, 0, 0, radius * 1.15);
    grad.addColorStop(0, primaryColor);
    grad.addColorStop(1, secondaryColor);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = grad;
    ctx.fillRect(-radius * 1.4, -radius * 1.4, radius * 2.8, radius * 2.8);
    ctx.restore();
  }

  // Subtle depth shading on high/medium quality
  if (quality !== 'low') {
    ctx.save();
    ctx.clip();
    const sheen = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 2, 0, 0, radius * 1.2);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    sheen.addColorStop(0.65, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-radius * 1.4, -radius * 1.4, radius * 2.8, radius * 2.8);
    ctx.restore();
  }
  ctx.restore();

  // Clean outer rim
  tracePlayerShape(ctx, shape, radius);
  ctx.lineWidth = isKeeper ? 3.5 : 3;
  ctx.strokeStyle = isKeeper
    ? isWeakened
      ? '#FDE68A'
      : '#F59E0B'
    : secondaryColor && secondaryColor.toLowerCase() !== primaryColor.toLowerCase()
    ? secondaryColor
    : 'rgba(255, 255, 255, 0.9)';
  ctx.stroke();

  if (pattern === 'hoops' || pattern === 'sash') {
    tracePlayerShape(ctx, shape, radius * 0.72);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.stroke();
  }

  ctx.restore(); // end rotation

  // Optional player tag below
  if (entity.label) {
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText(entity.label, 0, radius + 16);
  }

  ctx.restore();
}

export function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: RenderBall,
  ballStyleId: string,
  quality: GraphicsQuality
): void {
  const style: BallStyle = BALL_STYLES.find((b) => b.id === ballStyleId) || BALL_STYLES[0];
  const speed = Math.hypot(ball.vx, ball.vy);

  // Motion trail
  if (quality !== 'low' && ball.trail.length > 1) {
    for (let i = 0; i < ball.trail.length; i++) {
      const pt = ball.trail[i];
      const frac = (i + 1) / ball.trail.length;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ball.radius * frac * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = style.trailColor;
      ctx.globalAlpha = frac * Math.min(0.45, speed / 750);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(ball.x, ball.y);

  // Ball shadow
  ctx.beginPath();
  ctx.arc(4, 6, ball.radius * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fill();

  // Ball body
  ctx.save();
  ctx.rotate(ball.spinAngle);
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = style.baseColor;
  ctx.fill();

  // Pattern inside ball
  ctx.clip();
  ctx.fillStyle = style.accentColor;
  if (style.style === 'classic' || style.style === 'gold') {
    // Center pentagon + 5 radial patches
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const px = Math.cos(a) * ball.radius * 0.42;
      const py = Math.sin(a) * ball.radius * 0.42;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * ball.radius * 0.95, Math.sin(a) * ball.radius * 0.95, ball.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style.style === 'fire') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, ball.radius);
    g.addColorStop(0, '#FEF08A');
    g.addColorStop(0.55, '#F97316');
    g.addColorStop(1, '#991B1B');
    ctx.fillStyle = g;
    ctx.fillRect(-ball.radius, -ball.radius, ball.radius * 2, ball.radius * 2);
  } else if (style.style === 'neon') {
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius * 0.55, 0, Math.PI * 2);
    ctx.moveTo(-ball.radius, 0);
    ctx.lineTo(ball.radius, 0);
    ctx.moveTo(0, -ball.radius);
    ctx.lineTo(0, ball.radius);
    ctx.stroke();
  } else if (style.style === 'galaxy') {
    const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, ball.radius);
    g.addColorStop(0, '#38BDF8');
    g.addColorStop(0.6, '#4338CA');
    g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g;
    ctx.fillRect(-ball.radius, -ball.radius, ball.radius * 2, ball.radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4, -5, 2, 2);
    ctx.fillRect(4, 2, 2, 2);
    ctx.fillRect(-2, 5, 1.8, 1.8);
  }
  ctx.restore();

  // Rim highlight
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

export function drawStadiumAndPitch(
  ctx: CanvasRenderingContext2D,
  stadiumId: string,
  quality: GraphicsQuality,
  netRippleLeft: number,
  netRippleRight: number,
  timeSec: number,
  trainingTargets?: TrainingTarget[]
): void {
  const stadium: StadiumTheme = STADIUMS.find((s) => s.id === stadiumId) || STADIUMS[0];

  // 1. Stadium surround & stands
  ctx.fillStyle = stadium.surroundColor;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  // Subtle crowd blocks in stands (top & bottom)
  if (quality !== 'low') {
    const step = quality === 'high' ? 22 : 34;
    for (let sx = 30; sx < ARENA_W - 30; sx += step) {
      const wave = Math.sin(timeSec * 3.5 + sx * 0.08) * 1.8;
      const c1 = stadium.crowdColors[Math.floor(sx / step) % stadium.crowdColors.length];
      const c2 = stadium.crowdColors[(Math.floor(sx / step) + 2) % stadium.crowdColors.length];

      ctx.fillStyle = c1;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(sx, 22 + wave, 4.5, 0, Math.PI * 2);
      ctx.arc(sx + 10, 40 - wave * 0.6, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(sx, ARENA_H - 22 - wave, 4.5, 0, Math.PI * 2);
      ctx.arc(sx + 10, ARENA_H - 40 + wave * 0.6, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Perimeter advertising / stadium apron
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(PITCH.left - 18, PITCH.top - 14, PITCH.width + 36, PITCH.height + 28);

  // 2. Mowed grass stripes
  const stripeCount = 12;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? stadium.turfDark : stadium.turfLight;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.5, PITCH.height);
  }

  // Subtle pitch ambient glow
  if (quality === 'high') {
    const glow = ctx.createRadialGradient(
      PITCH.centerX,
      PITCH.centerY,
      60,
      PITCH.centerX,
      PITCH.centerY,
      580
    );
    glow.addColorStop(0, stadium.ambientGlow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = glow;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  }

  // 3. Field lines
  ctx.strokeStyle = stadium.lineColor;
  ctx.lineWidth = 3;

  // Outer touchlines
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = stadium.lineColor;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Left & right penalty boxes
  const boxW = 155;
  const boxH = 310;
  const goalBoxW = 62;
  const goalBoxH = 200;

  ctx.strokeRect(PITCH.left, PITCH.centerY - boxH / 2, boxW, boxH);
  ctx.strokeRect(PITCH.left, PITCH.centerY - goalBoxH / 2, goalBoxW, goalBoxH);
  ctx.strokeRect(PITCH.right - boxW, PITCH.centerY - boxH / 2, boxW, boxH);
  ctx.strokeRect(PITCH.right - goalBoxW, PITCH.centerY - goalBoxH / 2, goalBoxW, goalBoxH);

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(PITCH.left + 112, PITCH.centerY, 64, -0.68, 0.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right - 112, PITCH.centerY, 64, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Penalty spots
  ctx.beginPath();
  ctx.arc(PITCH.left + 112, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.arc(PITCH.right - 112, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Corner arcs
  const cr = 18;
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.top, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.top, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // 4. Training Targets (if in Training Mode)
  if (trainingTargets) {
    trainingTargets.forEach((t) => {
      if (!t.active) return;
      const pulse = 1 + Math.sin(timeSec * 5 + t.pulse) * 0.08;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, t.radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.fill();
      ctx.restore();
    });
  }

  // 5. Goals & Animated Nets
  drawGoalNet(ctx, 'left', netRippleLeft, timeSec);
  drawGoalNet(ctx, 'right', netRippleRight, timeSec);
}

function drawGoalNet(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  ripple: number,
  timeSec: number
): void {
  const isLeft = side === 'left';
  const gx = isLeft ? PITCH.left - PITCH.goalDepth : PITCH.right;
  const gw = PITCH.goalDepth;
  const gy = PITCH.goalTop;
  const gh = PITCH.goalBottom - PITCH.goalTop;

  const bulge = ripple > 0.01 ? Math.sin(timeSec * 28) * ripple * 8 : 0;

  // Net background
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(gx + (isLeft ? -Math.abs(bulge) : 0), gy, gw + Math.abs(bulge), gh);

  // Net mesh lines
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gx; x <= gx + gw; x += 12) {
    ctx.moveTo(x, gy);
    ctx.lineTo(x + (isLeft ? -bulge * 0.4 : bulge * 0.4), gy + gh);
  }
  for (let y = gy; y <= gy + gh; y += 14) {
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + gw, y);
  }
  ctx.stroke();
  ctx.restore();

  // Goal frame
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (isLeft) {
    ctx.moveTo(PITCH.left, gy);
    ctx.lineTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.lineTo(PITCH.left, gy + gh);
  } else {
    ctx.moveTo(PITCH.right, gy);
    ctx.lineTo(gx + gw, gy);
    ctx.lineTo(gx + gw, gy + gh);
    ctx.lineTo(PITCH.right, gy + gh);
  }
  ctx.stroke();

  // Goalposts circles
  ctx.fillStyle = '#FFFFFF';
  const postX = isLeft ? PITCH.left : PITCH.right;
  ctx.beginPath();
  ctx.arc(postX, gy, 5.5, 0, Math.PI * 2);
  ctx.arc(postX, gy + gh, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticlesAndEffects(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  shockwaves: ShockwaveRing[],
  floatingTexts: FloatingText[]
): void {
  for (const sw of shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 4 * alpha + 1;
    ctx.stroke();
    ctx.restore();
  }

  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 8);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const ft of floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

export function spawnGoalCelebrationParticles(
  celebrationId: CelebrationId,
  goalX: number,
  goalY: number,
  teamColor: string,
  particles: Particle[],
  shockwaves: ShockwaveRing[]
): void {
  const colors =
    celebrationId === 'fireworks'
      ? ['#F59E0B', '#EF4444', '#38BDF8', '#10B981', '#EC4899']
      : celebrationId === 'lightning'
      ? ['#38BDF8', '#FACC15', '#FFFFFF', '#22D3EE']
      : [teamColor, '#FACC15', '#FFFFFF', '#10B981'];

  const count = celebrationId === 'fireworks' ? 85 : 60;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 90 + Math.random() * 340;
    particles.push({
      x: goalX,
      y: goalY,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.9 + Math.random() * 0.9,
      maxLife: 1.8,
      size: 4 + Math.random() * 5,
      color: colors[i % colors.length],
      shape: celebrationId === 'confetti' ? 'rect' : 'circle',
    });
  }

  if (celebrationId === 'shockwave' || celebrationId === 'lightning') {
    shockwaves.push({
      x: goalX,
      y: goalY,
      radius: 14,
      maxRadius: 340,
      life: 0.75,
      maxLife: 0.75,
      color: celebrationId === 'lightning' ? '#38BDF8' : teamColor,
    });
  }
}

export function drawFloodlightOverlay(
  ctx: CanvasRenderingContext2D,
  quality: GraphicsQuality
): void {
  if (quality !== 'high') return;
  ctx.save();
  const corners = [
    [0, 0],
    [ARENA_W, 0],
    [0, ARENA_H],
    [ARENA_W, ARENA_H],
  ];
  for (const [cx, cy] of corners) {
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 340);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }
  ctx.restore();
}
