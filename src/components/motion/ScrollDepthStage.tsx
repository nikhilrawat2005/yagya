'use client';

import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';

export interface ScrollDepthStageProps {
  children: ReactNode;
  initialTiltDeg?: number;
  initialScale?: number;
  className?: string;
}

/**
 * Scroll-scrubbed 3D perspective stage using motion/react useScroll + useTransform.
 * Unfolds tilted panels flat as they reach the viewport reading plane using GPU transforms only.
 */
const emptySubscribe = () => () => {};

export function ScrollDepthStage({
  children,
  initialTiltDeg = 10,
  initialScale = 0.94,
  className = '',
}: ScrollDepthStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start end', 'center 62%'],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [initialTiltDeg, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [initialScale, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.3, 1], [0.55, 0.92, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [28, 0]);

  const disableMotion = isClient && Boolean(shouldReduceMotion);

  return (
    <div ref={stageRef} style={{ perspective: 1200 }} className={`w-full ${className}`}>
      <motion.div
        style={
          disableMotion
            ? undefined
            : {
                rotateX,
                scale,
                opacity,
                y,
                transformOrigin: 'center top',
              }
        }
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
