'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface EmberParticle {
  x: number;
  y: number;
  z: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  hue: 'flame' | 'peach' | 'oat';
  phase: number;
}

const HUE_RGB: Record<EmberParticle['hue'], string> = {
  flame: '223, 127, 37',
  peach: '251, 201, 138',
  oat: '246, 239, 226',
};

/**
 * Lightweight 3D-layered Diya Ember & Golden Botanical Dust canvas.
 * Pauses off-screen via IntersectionObserver, caps pixel ratio at 1.5,
 * and disables animation cleanly when prefers-reduced-motion is active.
 */
export function EmberDepthCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || shouldReduceMotion || typeof window === 'undefined') {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;

    const particles: EmberParticle[] = [];
    const particleCount = window.innerWidth < 768 ? 18 : 34;

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent?.clientWidth || window.innerWidth;
      height = parent?.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const hues: EmberParticle['hue'][] = ['flame', 'peach', 'oat'];
    for (let i = 0; i < particleCount; i++) {
      const z = 0.25 + Math.random() * 0.95;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        z,
        radius: 1.1 + z * 1.9,
        vx: (Math.random() - 0.5) * 0.18 * z,
        vy: -(0.14 + Math.random() * 0.28) * z,
        alpha: 0.16 + Math.random() * 0.36,
        hue: hues[i % hues.length],
        phase: Math.random() * Math.PI * 2,
      });
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || width === 0 || height === 0) return;
      targetPointerX = (e.clientX / width - 0.5) * 24;
      targetPointerY = (e.clientY / height - 0.5) * 18;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    observer.observe(canvas);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let tick = 0;
    const render = () => {
      animId = window.requestAnimationFrame(render);
      if (!isVisible) return;

      tick += 0.015;
      pointerX += (targetPointerX - pointerX) * 0.04;
      pointerY += (targetPointerY - pointerY) * 0.04;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx + Math.sin(tick + p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const drawX = p.x + pointerX * p.z;
        const drawY = p.y + pointerY * p.z;
        const twinkle = 0.72 + 0.28 * Math.sin(tick * 1.8 + p.phase);
        const a = p.alpha * twinkle;

        const grad = ctx.createRadialGradient(
          drawX,
          drawY,
          0,
          drawX,
          drawY,
          p.radius * 3.4
        );
        const rgb = HUE_RGB[p.hue];
        grad.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${(a * 0.35).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(drawX, drawY, p.radius * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      observer.disconnect();
    };
  }, [shouldReduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[1] motion-reduce:hidden ${className}`}
    />
  );
}
