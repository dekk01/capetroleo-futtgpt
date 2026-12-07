import { useEffect, useRef } from 'react';
import { drawBall, drawPlayerShape } from '../engine/renderer';
import { JerseyPattern, PlayerShape } from '../types/game';

interface ClubBadgePreviewProps {
  shape: PlayerShape;
  primaryColor: string;
  secondaryColor: string;
  pattern: JerseyPattern;
  size?: number;
  ballId?: string;
}

export function ClubBadgePreview({
  shape,
  primaryColor,
  secondaryColor,
  pattern,
  size = 64,
  ballId,
}: ClubBadgePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);

    if (ballId) {
      drawBall(
        ctx,
        {
          x: size / 2,
          y: size / 2,
          vx: 0,
          vy: 0,
          radius: size * 0.34,
          spinAngle: 0.3,
          trail: [],
        },
        ballId,
        'high'
      );
      return;
    }

    drawPlayerShape(
      ctx,
      {
        x: size / 2,
        y: size / 2,
        vx: 0,
        vy: 0,
        radius: size * 0.34,
        angle: -Math.PI / 10,
        shape,
        primaryColor,
        secondaryColor,
        pattern,
        stamina: 1,
        kickCharge: 0,
        kickAnim: 0,
      },
      'high'
    );
  }, [shape, primaryColor, secondaryColor, pattern, size, ballId]);

  return <canvas ref={canvasRef} width={size} height={size} className="shrink-0" />;
}
