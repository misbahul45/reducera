import { onBeforeUnmount, onMounted, type Ref } from 'vue';
import type { gsap as GsapInstance } from 'gsap';
import type { ScrollTrigger as ScrollTriggerClass } from 'gsap/ScrollTrigger';

export interface LandingMotion {
  readonly gsap: typeof GsapInstance;
  readonly ScrollTrigger: typeof ScrollTriggerClass;
}

let loading: Promise<LandingMotion> | null = null;

export function loadLandingMotion(): Promise<LandingMotion> {
  loading ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([core, scroll]) => {
    const gsap = core.gsap ?? core.default;
    const ScrollTrigger = scroll.ScrollTrigger ?? scroll.default;
    gsap.registerPlugin(ScrollTrigger);
    gsap.defaults({ ease: 'expo.out', duration: 0.9 });
    return { gsap, ScrollTrigger };
  });
  return loading;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function startsBelowFold(element: Element): boolean {
  return element.getBoundingClientRect().top > window.innerHeight * 0.92;
}

export function revealBelowFold(motion: LandingMotion, elements: readonly Element[]): () => void {
  const targets = elements.filter(startsBelowFold);
  if (!targets.length) return () => {};
  motion.gsap.set(targets, { autoAlpha: 0, y: 32 });
  const triggers = motion.ScrollTrigger.batch(targets, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => motion.gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.09, overwrite: true }),
  });
  return () => {
    triggers.forEach((trigger) => trigger.kill());
    motion.gsap.set(targets, { clearProps: 'opacity,visibility,transform' });
  };
}

export function useBelowFoldReveal(root: Ref<HTMLElement | null>, selector: string): void {
  let stop: (() => void) | null = null;
  let disposed = false;
  onMounted(async () => {
    if (prefersReducedMotion() || !root.value) return;
    const motion = await loadLandingMotion();
    if (disposed || !root.value) return;
    stop = revealBelowFold(motion, [...root.value.querySelectorAll(selector)]);
  });
  onBeforeUnmount(() => {
    disposed = true;
    stop?.();
  });
}
