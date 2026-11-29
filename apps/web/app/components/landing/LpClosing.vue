<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const scene = ref<SVGSVGElement | null>(null);
let tweens: Array<{ kill: () => void }> = [];

useBelowFoldReveal(root, '[data-reveal]');

onMounted(async () => {
  if (prefersReducedMotion() || !scene.value) return;
  const { gsap } = await loadLandingMotion();
  if (!scene.value) return;
  tweens = [...scene.value.querySelectorAll('[data-float]')].map((shape, i) =>
    gsap.to(shape, { y: i % 2 ? 9 : -11, rotation: i % 3 === 0 ? 10 : -6, transformOrigin: '50% 50%', duration: 2.8 + i * 0.45, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
  );
  const twinkle = gsap.to(scene.value.querySelectorAll('[data-twinkle]'), { scale: 0.55, transformOrigin: '50% 50%', duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.4 });
  tweens.push(twinkle);
});

onBeforeUnmount(() => tweens.forEach((tween) => tween.kill()));
</script>

<template>
  <section ref="root" class="home-closing" aria-labelledby="closing-title">
    <div class="home-container home-closing__inner">
      <h2 id="closing-title" class="home-closing__title" data-reveal><LpEm :text="C.closing.title" /></h2>
      <p class="home-closing__sub" data-reveal>{{ C.closing.sub }}</p>
      <div class="home-actions home-actions--center" data-reveal>
        <NuxtLink to="/register" class="home-btn home-btn--light">{{ C.closing.primary }}</NuxtLink>
        <NuxtLink to="/login" class="home-btn home-btn--outline-light">{{ C.closing.secondary }}</NuxtLink>
      </div>
    </div>
    <svg ref="scene" class="home-closing__scene" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <path d="M0 300V230c180-50 380-70 600-70s420 20 600 70v70Z" fill="#1B2150" />
      <path d="M0 300v-36c200-34 400-48 600-48s400 14 600 48v36Z" fill="#242B66" />
      <g data-float>
        <circle cx="210" cy="170" r="54" fill="#2E5BFF" />
        <path d="M150 182c40 14 84 14 124-4" stroke="#7CC4FF" stroke-width="8" fill="none" stroke-linecap="round" />
        <circle cx="190" cy="150" r="10" fill="#7CC4FF" />
      </g>
      <g data-float>
        <rect x="470" y="196" width="190" height="30" rx="6" fill="#FF7A45" />
        <rect x="490" y="166" width="170" height="30" rx="6" fill="#FFC53D" />
        <rect x="480" y="136" width="160" height="30" rx="6" fill="#58CC02" />
        <path d="M498 146h60M508 176h70M488 206h90" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.7" />
      </g>
      <g data-float>
        <circle cx="565" cy="96" r="30" fill="#F4F7FF" />
        <ellipse cx="555" cy="86" rx="9" ry="5.5" fill="#FFFFFF" transform="rotate(-28 555 86)" />
        <path d="M535 106c20 10 40 10 60 0" stroke="#7CC4FF" stroke-width="6" fill="none" stroke-linecap="round" />
      </g>
      <g data-float>
        <g transform="rotate(-24 860 160)">
          <rect x="800" y="150" width="120" height="24" rx="5" fill="#FFC53D" />
          <rect x="910" y="150" width="22" height="24" rx="5" fill="#F59AC8" />
          <path d="M800 150 774 162l26 12Z" fill="#F3D9A4" />
          <path d="M781 158.7 774 162l7 3.3Z" fill="#14172B" />
        </g>
      </g>
      <g data-float>
        <rect x="1000" y="112" width="74" height="74" rx="14" fill="#F59AC8" transform="rotate(12 1037 149)" />
        <path d="M1022 150l11 11 20-24" stroke="#14172B" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="rotate(12 1037 149)" />
      </g>
      <g fill="#FFFFFF">
        <path data-twinkle d="M120 60c1.6 9.4 8.6 16.4 18 18-9.4 1.6-16.4 8.6-18 18-1.6-9.4-8.6-16.4-18-18 9.4-1.6 16.4-8.6 18-18Z" />
        <path data-twinkle d="M760 40c1.2 7 6.4 12.2 13.4 13.4-7 1.2-12.2 6.4-13.4 13.4-1.2-7-6.4-12.2-13.4-13.4 7-1.2 12.2-6.4 13.4-13.4Z" />
        <path data-twinkle d="M1110 50c1.6 9.4 8.6 16.4 18 18-9.4 1.6-16.4 8.6-18 18-1.6-9.4-8.6-16.4-18-18 9.4-1.6 16.4-8.6 18-18Z" />
        <circle cx="380" cy="70" r="5" />
        <circle cx="960" cy="60" r="4" />
        <circle cx="300" cy="120" r="3" />
      </g>
    </svg>
  </section>
</template>
