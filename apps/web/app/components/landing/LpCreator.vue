<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal, useInView } from '~/lib/landing-motion';

const K = C.creator;
const root = ref<HTMLElement | null>(null);
const ring = ref<SVGSVGElement | null>(null);
const lit = ref(-1);
let timeline: { kill: () => void } | null = null;

useBelowFoldReveal(root);
useInView(ring, async () => {
  if (prefersReducedMotion() || !ring.value) return;
  const { gsap } = await loadLandingMotion();
  if (!ring.value) return;
  const traveler = ring.value.querySelector('[data-traveler]');
  const state = { turn: 0 };
  timeline = gsap.to(state, {
    turn: 1,
    duration: 9,
    ease: 'none',
    repeat: -1,
    onUpdate: () => {
      gsap.set(traveler, { rotation: state.turn * 360, svgOrigin: '160 160' });
      lit.value = Math.floor(((state.turn + 0.125) % 1) * 4);
    },
  });
});

onBeforeUnmount(() => timeline?.kill());
</script>

<template>
  <section id="kreator" ref="root" class="home-section" aria-labelledby="creator-title">
    <div class="home-container">
      <LpSectionHeading id="creator-title" :title="K.title" />
      <div class="home-cycle" data-reveal>
        <svg ref="ring" class="home-cycle__ring" viewBox="0 0 320 320" aria-hidden="true" focusable="false">
          <circle cx="160" cy="160" r="118" class="home-cycle__track" />
          <g v-for="turn in [0, 90, 180, 270]" :key="turn" :transform="`rotate(${turn} 160 160)`">
            <path d="M244.1 67.4 249 82.3 234.2 77.3" class="home-cycle__head" />
          </g>
          <g data-traveler>
            <circle cx="160" cy="42" r="9" class="home-cycle__dot" />
          </g>
          <circle cx="160" cy="160" r="58" class="home-cycle__core" />
          <circle cx="160" cy="150" r="20" fill="#DCE5FF" />
          <ellipse cx="153" cy="143" rx="6" ry="3.6" fill="#FFFFFF" transform="rotate(-28 153 143)" />
          <path d="M126 178q8-6 17 0t17 0 17 0 17 0" stroke="#93D2FF" stroke-width="5" fill="none" stroke-linecap="round" />
          <path d="M126 190q8-6 17 0t17 0 17 0 17 0" stroke="#4563FF" stroke-width="5" fill="none" stroke-linecap="round" />
        </svg>
        <ol class="home-cycle__stations" role="list">
          <li v-for="(station, i) in K.stations" :key="station.id" role="listitem" class="home-station" :data-pos="station.id" :class="{ 'is-lit': lit === i }">
            <span class="home-station__icon" aria-hidden="true"><Icon :name="station.icon" /></span>
            <span class="home-station__text">
              <strong>{{ station.title }}</strong>
              <span>{{ station.body }}</span>
            </span>
          </li>
        </ol>
      </div>
      <div class="home-center" data-reveal>
        <NuxtLink to="/marketplace" class="home-btn home-btn--lg">
          {{ K.cta }}
          <Icon name="lucide:arrow-right" aria-hidden="true" />
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
