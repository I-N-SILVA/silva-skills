'use client';
/**
 * React / Next.js binding for the silva-immersive runtime.
 *
 *   const ref = useRef<HTMLDivElement>(null);
 *   useImmersive(ref);                       // all data-* effects inside ref
 *   useMotion(({ motion, desktop }) => {...}, [deps]);   // bespoke choreography
 *
 * Both clean up on unmount and on route change, so ScrollTriggers never leak between pages.
 * Pair with Motion (framer-motion) for layout animations, AnimatePresence and gestures.
 * Let GSAP own scroll; let Motion own component state. Never animate the same node with both.
 */
import { useEffect, useLayoutEffect, type DependencyList, type RefObject } from 'react';
import { initImmersive, onMotion, type MotionCtx } from '../motion/runtime';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useImmersive(ref?: RefObject<HTMLElement | null>) {
  useIsoLayoutEffect(() => {
    const root = ref?.current ?? document;
    return initImmersive(root);
  }, [ref]);
}

export function useMotion(fn: (ctx: MotionCtx) => void | (() => void), deps: DependencyList = [], immediate = false) {
  useIsoLayoutEffect(() => onMotion(fn, { immediate }), deps);
}
