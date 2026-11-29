<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_FACTS as F } from '~/lib/landing-facts';
import { formatPercent } from '~/lib/landing-story';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal, useInView } from '~/lib/landing-motion';

const M = C.mastery;
const root = ref<HTMLElement | null>(null);
const meter = ref<HTMLElement | null>(null);
const shown = ref(M.value);

useBelowFoldReveal(root);
useInView(meter, async () => {
  if (prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  const state = { value: 0 };
  shown.value = 0;
  gsap.to(state, { value: M.value, duration: 1.1, ease: 'power3.out', onUpdate: () => (shown.value = state.value) });
});
</script>

<template>
  <section id="gamifikasi" ref="root" class="home-section home-section--deep" aria-labelledby="mastery-title">
    <div class="home-container">
      <LpSectionHeading id="mastery-title" :title="M.title" />
      <div ref="meter" class="home-level" data-reveal>
        <span class="home-tag home-tag--corner">{{ M.sample }}</span>
        <p class="home-level__value">{{ formatPercent(shown) }}</p>
        <p class="home-level__label">{{ M.label }}, {{ M.concept }}</p>
        <div class="home-meter home-meter--lg" data-tone="ok">
          <span class="home-meter__fill" :style="{ width: formatPercent(shown) }" />
          <span class="home-meter__mark" :style="{ left: formatPercent(F.passScore) }" />
          <span class="home-level__threshold" :style="{ left: formatPercent(F.passScore) }">{{ M.threshold }}</span>
        </div>
        <ul class="home-level__chips">
          <li v-for="chip in M.chips" :key="chip.label" class="home-status" data-tone="ok"><Icon :name="chip.icon" aria-hidden="true" />{{ chip.label }}</li>
        </ul>
        <ul class="home-ledger">
          <li v-for="item in M.compare" :key="item.id" class="home-ledger__row" :data-positive="item.positive">
            <span class="home-ledger__icon" aria-hidden="true"><Icon :name="item.icon" /></span>
            <span class="home-ledger__action">{{ item.title }}</span>
            <span class="home-ledger__result">{{ item.result }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
