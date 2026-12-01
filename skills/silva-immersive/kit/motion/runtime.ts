/**
 * silva-immersive runtime (GSAP). Framework-agnostic: Astro, vanilla Vite, or React via
 * kit/react/useImmersive.ts. Proven on the PLYAZ homepage revamp (2026-11-30).
 *
 *   import { initImmersive, onMotion } from './motion/runtime';
 *   const stop = initImmersive();          // wires every data-* effect under document
 *   onMotion(({ motion, desktop }) => {}); // bespoke section choreography
 *
 * Every callback runs inside its own gsap.matchMedia(), so tweens and ScrollTriggers are
 * reverted automatically when the breakpoint or reduced-motion preference changes.
 * Content is visible by default: JS hides things only in the frame it starts animating them.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { DIST, DUR, EASE, MQ, REVEAL_START, SCRUB, STAGGER } from './config';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, ScrambleTextPlugin);
gsap.defaults({ ease: EASE.expo, duration: DUR.reveal });
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger, SplitText };

export interface MotionCtx {
  motion: boolean;
  reduce: boolean;
  desktop: boolean;
  fine: boolean;
}
type Init = (ctx: MotionCtx) => void | (() => void);

const CONDITIONS = { motion: MQ.motion, reduce: MQ.reduce, desktop: MQ.desktop, fine: MQ.fine };

const fontsReady: Promise<unknown> =
  typeof document !== 'undefined' && 'fonts' in document
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();

let refreshTimer = 0;
function scheduleRefresh() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }, 120);
}
if (typeof window !== 'undefined') window.addEventListener('load', scheduleRefresh, { once: true });

/**
 * Register bespoke choreography. Waits for fonts so split text measures right.
 * Pass { immediate: true } for above-the-fold work (the hero must never wait on a web font).
 * Returns a stop function (call it on unmount / page swap).
 */
export function onMotion(fn: Init, opts: { immediate?: boolean } = {}): () => void {
  const mm = gsap.matchMedia();
  let alive = true;
  (opts.immediate ? Promise.resolve() : fontsReady).then(() => {
    if (!alive) return;
    mm.add(CONDITIONS, (c) => fn(c.conditions as unknown as MotionCtx));
    scheduleRefresh();
  });
  return () => {
    alive = false;
    mm.revert();
  };
}

const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode) =>
  Array.from(root.querySelectorAll<T>(sel));

/** Wire every declarative effect under `root`. Returns a stop function. */
export function initImmersive(root: ParentNode = document): () => void {
  return onMotion(({ motion, desktop, fine }) => {
    if (!motion) return; // reduced motion: the HTML already shows the final state

    // data-reveal: opacity + 30px rise, once
    $$('[data-reveal]', root).forEach((el) =>
      gsap.from(el, {
        y: DIST.reveal,
        autoAlpha: 0,
        delay: Number(el.dataset.delay || 0),
        scrollTrigger: { trigger: el, start: REVEAL_START, once: true },
      })
    );

    // data-stagger: children reveal in sequence
    $$('[data-stagger]', root).forEach((group) =>
      gsap.from(group.children, {
        y: DIST.reveal,
        autoAlpha: 0,
        stagger: STAGGER.cards,
        scrollTrigger: { trigger: group, start: REVEAL_START, once: true },
      })
    );

    // data-split: words rise through masks. Words, not lines: a line split chops an italic
    // accent that wraps into one word per line. SplitText keeps accessible text (aria: auto).
    $$('[data-split]', root).forEach((el) =>
      SplitText.create(el, {
        type: 'words',
        mask: 'words',
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.words, {
            yPercent: 110,
            duration: DUR.hero,
            stagger: 0.04,
            scrollTrigger: { trigger: el, start: REVEAL_START, once: true },
          }),
      })
    );

    // data-scrub-words: words brighten as the reader moves down
    $$('[data-scrub-words]', root).forEach((el) =>
      SplitText.create(el, {
        type: 'words',
        autoSplit: true,
        onSplit: (self) =>
          gsap.fromTo(
            self.words,
            { opacity: 0.14 },
            {
              opacity: 1,
              ease: EASE.none,
              stagger: 0.1,
              scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: true },
            }
          ),
      })
    );

    // data-clip ("up" | "left"): frame opens like a shutter
    $$('[data-clip]', root).forEach((el) => {
      const from = el.dataset.clip === 'left' ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)';
      gsap.fromTo(
        el,
        { clipPath: from },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.3,
          ease: EASE.inOut,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }
      );
    });

    // data-count (+ data-prefix / data-suffix): numbers count up once
    $$('[data-count]', root).forEach((el) => {
      const state = { v: 0 };
      gsap.to(state, {
        v: Number(el.dataset.count),
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = `${el.dataset.prefix || ''}${Math.round(state.v)}${el.dataset.suffix || ''}`;
        },
        scrollTrigger: { trigger: el, start: REVEAL_START, once: true },
      });
    });

    // data-draw: SVG strokes draw once, or scrub with data-draw="scrub"
    $$<SVGGeometryElement>('[data-draw]', root).forEach((el) => {
      const trigger = el.closest('[data-draw-trigger]') || el.closest('section') || el;
      if (el.getAttribute('data-draw') === 'scrub') {
        gsap.fromTo(
          el,
          { drawSVG: '0%' },
          {
            drawSVG: '100%',
            ease: EASE.none,
            scrollTrigger: { trigger, start: 'top 75%', end: 'bottom 60%', scrub: SCRUB },
          }
        );
      } else {
        gsap.from(el, {
          drawSVG: '0%',
          duration: 1.6,
          ease: EASE.inOut,
          scrollTrigger: { trigger, start: 'top 80%', once: true },
        });
      }
    });

    // data-scramble: mono labels decode like telemetry
    $$('[data-scramble]', root).forEach((el) =>
      gsap.to(el, {
        duration: 1,
        ease: EASE.none,
        scrambleText: { text: el.textContent || '', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/', speed: 0.5 },
        scrollTrigger: { trigger: el, start: REVEAL_START, once: true },
      })
    );

    if (desktop) {
      // data-speed: layers drift at different speeds. 1 = scroll speed, <1 slower, >1 faster.
      $$('[data-speed]', root).forEach((el) => {
        const d = (1 - Number(el.dataset.speed)) * DIST.parallax;
        gsap.fromTo(
          el,
          { y: -d },
          {
            y: d,
            ease: EASE.none,
            scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: SCRUB },
          }
        );
      });

      // data-img-parallax: the photo moves inside a fixed window (frame needs overflow:hidden)
      $$('[data-img-parallax]', root).forEach((frame) => {
        const img = frame.querySelector('img');
        if (!img) return;
        gsap.set(img, { scale: 1.16 });
        gsap.fromTo(
          img,
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: EASE.none,
            scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: SCRUB },
          }
        );
      });
    }

    if (!fine) return;
    // data-magnetic: CTAs lean toward the cursor, fine pointers only
    const off: Array<() => void> = [];
    $$('[data-magnetic]', root).forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        xTo(((e.clientX - r.left) / r.width - 0.5) * 2 * DIST.magnet);
        yTo(((e.clientY - r.top) / r.height - 0.5) * 2 * DIST.magnet);
      };
      const leave = () => {
        xTo(0);
        yTo(0);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      off.push(() => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
      });
    });
    return () => off.forEach((f) => f());
  });
}
