'use client';

import { useRef, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';

export interface PerspectiveCard3DProps {
  children: ReactNode;
  maxTilt?: number;
  sheenColor?: string;
  radiusClassName?: string;
  elevateZ?: number;
  className?: string;
  as?: 'div' | 'article';
}

/**
 * Zero-WebGL 60fps 3D spatial tilt card with cursor-driven warm specular sheen.
 * Calibrated to Yagya's frosted oat-paper aesthetic and disables 3D tilt on
 * coarse touch pointers and prefers-reduced-motion.
 */
const emptySubscribe = () => () => {};

export function PerspectiveCard3D({
  children,
  maxTilt = 7,
  sheenColor = 'rgba(223, 127, 37, 0.16)',
  radiusClassName = 'rounded-[6px]',
  elevateZ = 18,
  className = '',
  as = 'div',
}: PerspectiveCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const disable3D = isClient && Boolean(shouldReduceMotion);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.55 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.55 });

  const glareBackground = useMotionTemplate`radial-gradient(340px circle at ${glareX}% ${glareY}%, ${sheenColor}, transparent 72%)`;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || event.pointerType !== 'mouse' || !cardRef.current) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    rawRotateX.set((0.5 - py) * 2 * maxTilt);
    rawRotateY.set((px - 0.5) * 2 * maxTilt);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareOpacity.set(0);
  };

  const MotionSurface = as === 'article' ? motion.article : motion.div;

  return (
    <div style={{ perspective: 1050 }} className="w-full">
      <MotionSurface
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          disable3D
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className={`group relative overflow-hidden border border-white/25 bg-[#141C2B]/78 backdrop-blur-[14px] shadow-[var(--sheet-shadow)] transition-[background-color,border-color,box-shadow] duration-300 ease-[var(--ease-smooth)] hover:border-[#FDE6C8]/45 ${radiusClassName} ${className}`}
      >
        <motion.div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-px transition-opacity duration-300 motion-reduce:hidden ${radiusClassName}`}
          style={{
            background: glareBackground,
            opacity: glareOpacity,
          }}
        />
        <div
          className="relative z-10 h-full"
          style={
            disable3D
              ? undefined
              : { transform: `translateZ(${elevateZ}px)` }
          }
        >
          {children}
        </div>
      </MotionSurface>
    </div>
  );
}
