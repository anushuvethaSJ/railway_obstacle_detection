import React, { useEffect, useRef } from 'react';
import { GateSensorState } from '../../../types';

interface RadarCanvasProps {
  gateState: GateSensorState;
}

export const RadarCanvas: React.FC<RadarCanvasProps> = ({ gateState }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height - 25; // Base pivot point for 180 degree arc
    const maxRadius = Math.min(centerX - 35, centerY - 25);

    // Deep radar background
    ctx.clearRect(0, 0, width, height);

    // Outer dark semicircle background
    ctx.fillStyle = '#060d1b';
    ctx.beginPath();
    ctx.arc(centerX, centerY, maxRadius, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Subtle radial grid fill
    const grad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, maxRadius);
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.08)');
    grad.addColorStop(0.8, 'rgba(6, 182, 212, 0.03)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.8)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(centerX, centerY, maxRadius, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Concentric Range Rings (100cm, 200cm, 300cm, 400cm max range)
    const rings = [0.25, 0.5, 0.75, 1.0];
    const ringDistances = [100, 200, 300, 400];

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1;

    rings.forEach((pct, idx) => {
      const r = maxRadius * pct;
      ctx.beginPath();
      ctx.arc(centerX, centerY, r, Math.PI, 0, false);
      ctx.stroke();

      // Distance labels along 90 degree vertical axis
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${ringDistances[idx]}cm`, centerX + 18, centerY - r + 3);
    });

    // Angle Radial Spokes (0°, 30°, 60°, 90°, 120°, 150°, 180°)
    const angles = [0, 30, 45, 60, 90, 120, 135, 150, 180];
    angles.forEach(deg => {
      // In Canvas, 0 rad is at 3 o'clock (East), Math.PI is at 9 o'clock (West).
      // Standard 180-deg servo: 0 deg = West (Math.PI), 90 deg = North (1.5 * Math.PI), 180 deg = East (0)
      const rad = Math.PI - (deg * Math.PI / 180);
      const x = centerX + Math.cos(rad) * maxRadius;
      const y = centerY - Math.sin(rad) * maxRadius;

      ctx.strokeStyle = deg === 90 ? 'rgba(56, 189, 248, 0.4)' : 'rgba(56, 189, 248, 0.15)';
      ctx.lineWidth = deg === 90 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
      ctx.stroke();

      // Degree label at perimeter
      const labelX = centerX + Math.cos(rad) * (maxRadius + 16);
      const labelY = centerY - Math.sin(rad) * (maxRadius + 16);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${deg}°`, labelX, labelY);
    });

    // Railway Track Crossing Danger Zone Wedge (60° to 120°)
    const rad60 = Math.PI - (60 * Math.PI / 180);
    const rad120 = Math.PI - (120 * Math.PI / 180);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, maxRadius, rad60, rad120, true);
    ctx.closePath();
    ctx.fill();

    // Sweeping Radar Beam (Based on MG90S servo angle)
    const servoAngle = gateState.servoAngle;
    const currentRad = Math.PI - (servoAngle * Math.PI / 180);
    const sweepX = centerX + Math.cos(currentRad) * maxRadius;
    const sweepY = centerY - Math.sin(currentRad) * maxRadius;

    // Phosphor glow trailing beam
    const trailSpan = 0.25; // radians
    const dirFactor = gateState.servoDirection === 'CW' ? -1 : 1;
    const trailStartRad = currentRad + dirFactor * trailSpan;

    const sweepGrad = ctx.createRadialGradient(centerX, centerY, 5, centerX, centerY, maxRadius);
    sweepGrad.addColorStop(0, 'rgba(6, 182, 212, 0.8)');
    sweepGrad.addColorStop(0.5, 'rgba(6, 182, 212, 0.25)');
    sweepGrad.addColorStop(1, 'rgba(6, 182, 212, 0.0)');

    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, maxRadius, trailStartRad, currentRad, dirFactor < 0);
    ctx.closePath();
    ctx.fill();

    // Sharp Sweep Front Line
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(sweepX, sweepY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Detected Obstacles (Blips)
    gateState.detectedCrossingObstacles.forEach((obs) => {
      const obsRad = Math.PI - (obs.angle * Math.PI / 180);
      const distPct = Math.min(obs.distanceCm / 400, 1);
      const obsR = maxRadius * distPct;
      const obsX = centerX + Math.cos(obsRad) * obsR;
      const obsY = centerY - Math.sin(obsRad) * obsR;

      // Obstacle pulse ring
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(obsX, obsY, 8, 0, Math.PI * 2);
      ctx.stroke();

      // Center solid pip
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(obsX, obsY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Distance tag next to pip
      ctx.fillStyle = '#fca5a5';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${obs.distanceCm}cm @ ${obs.angle}°`, obsX + 10, obsY - 4);
    });

    // Base Pivot Hub (MG90S Servo Mount representation)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Base Baseline
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - maxRadius - 10, centerY);
    ctx.lineTo(centerX + maxRadius + 10, centerY);
    ctx.stroke();

  }, [gateState.servoAngle, gateState.servoDirection, gateState.detectedCrossingObstacles]);

  return (
    <div className="relative w-full flex flex-col items-center">
      <canvas
        ref={canvasRef}
        width={620}
        height={340}
        className="w-full max-w-[620px] h-auto object-contain rounded-lg"
      />
    </div>
  );
};
