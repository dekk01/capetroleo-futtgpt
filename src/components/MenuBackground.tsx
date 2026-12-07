import { useEffect, useRef } from 'react';
import {
  ARENA_H,
  ARENA_W,
  drawBall,
  drawPlayerShape,
  drawStadiumAndPitch,
  PITCH,
  RenderBall,
  RenderEntity,
} from '../engine/renderer';
import { GraphicsQuality } from '../types/game';

interface MenuBackgroundProps {
  stadiumId: string;
  quality: GraphicsQuality;
}

export function MenuBackground({ stadiumId, quality }: MenuBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const p1: RenderEntity = {
      x: 420,
      y: 340,
      vx: 110,
      vy: 40,
      radius: 19,
      angle: 0,
      shape: 'star',
      primaryColor: '#10B981',
      secondaryColor: '#FFFFFF',
      pattern: 'solid',
      stamina: 1,
      kickCharge: 0,
      kickAnim: 0,
    };

    const p2: RenderEntity = {
      x: 780,
      y: 380,
      vx: -95,
      vy: -35,
      radius: 19,
      angle: Math.PI,
      shape: 'hexagon',
      primaryColor: '#F59E0B',
      secondaryColor: '#FFFFFF',
      pattern: 'solid',
      stamina: 1,
      kickCharge: 0,
      kickAnim: 0,
    };

    const ball: RenderBall = {
      x: 600,
      y: 360,
      vx: 220,
      vy: 140,
      radius: 13,
      spinAngle: 0,
      trail: [],
    };

    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      time += dt;

      // Ambient AI kickabout physics
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= 0.992;
      ball.vy *= 0.992;
      ball.spinAngle += dt * 4;

      if (Math.hypot(ball.vx, ball.vy) < 90) {
        ball.vx += (Math.random() - 0.5) * 260;
        ball.vy += (Math.random() - 0.5) * 260;
      }

      if (ball.x < PITCH.left + 20 || ball.x > PITCH.right - 20) ball.vx *= -1;
      if (ball.y < PITCH.top + 20 || ball.y > PITCH.bottom - 20) ball.vy *= -1;
      ball.x = Math.max(PITCH.left + 20, Math.min(PITCH.right - 20, ball.x));
      ball.y = Math.max(PITCH.top + 20, Math.min(PITCH.bottom - 20, ball.y));

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 8) ball.trail.shift();

      [p1, p2].forEach((p, idx) => {
        const targetX = idx === 0 ? ball.x - 18 : ball.x + 18;
        const targetY = ball.y + Math.sin(time * 2 + idx * 3) * 35;
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx = (dx / dist) * 140;
        p.vy = (dy / dist) * 140;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle = Math.atan2(p.vy, p.vx);

        const bd = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (bd < p.radius + ball.radius + 4) {
          const nx = (ball.x - p.x) / (bd || 1);
          const ny = (ball.y - p.y) / (bd || 1);
          ball.vx = nx * 360 + (Math.random() - 0.5) * 140;
          ball.vy = ny * 360 + (Math.random() - 0.5) * 140;
        }
      });

      ctx.clearRect(0, 0, ARENA_W, ARENA_H);
      drawStadiumAndPitch(ctx, stadiumId, quality, 0, 0, time);
      drawBall(ctx, ball, 'classic', quality);
      drawPlayerShape(ctx, p1, quality);
      drawPlayerShape(ctx, p2, quality);

      // Sweeping stadium floodlight cones
      if (quality !== 'low') {
        const sweep = Math.sin(time * 0.45) * 110;
        ctx.save();
        const grad1 = ctx.createLinearGradient(0, 0, 480 + sweep, 480);
        grad1.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
        grad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(360 + sweep, ARENA_H);
        ctx.lineTo(680 + sweep, ARENA_H);
        ctx.closePath();
        ctx.fill();

        const grad2 = ctx.createLinearGradient(ARENA_W, 0, 720 - sweep, 480);
        grad2.addColorStop(0, 'rgba(16, 185, 129, 0.1)');
        grad2.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = grad2;
        ctx.beginPath();
        ctx.moveTo(ARENA_W, 0);
        ctx.lineTo(ARENA_W - 360 - sweep, ARENA_H);
        ctx.lineTo(ARENA_W - 680 - sweep, ARENA_H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [stadiumId, quality]);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-[#070B12]">
      <canvas
        ref={canvasRef}
        width={ARENA_W}
        height={ARENA_H}
        className="w-full h-full object-cover opacity-35 scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/70 to-[#070B12]/80" />
    </div>
  );
}
