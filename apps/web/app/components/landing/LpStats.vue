<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, startsBelowFold } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const format = (value: number) => new Intl.NumberFormat('id-ID').format(Math.round(value));
let stop: (() => void) | null = null;

onMounted(async () => {
  if (prefersReducedMotion() || !root.value || !startsBelowFold(root.value)) return;
  const { gsap, ScrollTrigger } = await loadLandingMotion();
  const figures = [...root.value.querySelectorAll<HTMLElement>('[data-count]')];
  const counters = figures.map((figure) => ({ figure, value: 0, target: Number(figure.dataset.count) }));
  counters.forEach((counter) => (counter.figure.textContent = format(0)));
  const trigger = ScrollTrigger.create({
    trigger: root.value,
    start: 'top 85%',
    once: true,
    onEnter: () =>
      counters.forEach((counter, i) =>
        gsap.to(counter, { value: counter.target, duration: 1.6, delay: i * 0.08, ease: 'expo.out', onUpdate: () => (counter.figure.textContent = format(counter.value)) }),
      ),
  });
  stop = () => {
    trigger.kill();
    counters.forEach((counter) => (counter.figure.textContent = format(counter.target)));
  };
});

onBeforeUnmount(() => stop?.());
</script>

<template>
  <section ref="root" class="home-stats" aria-labelledby="stats-title">
    <h2 id="stats-title" class="home-sr">{{ C.stats.title }}</h2>
    <dl class="home-container home-stats__grid">
      <div v-for="item in C.stats.items" :key="item.label" class="home-stats__item">
        <dt class="home-stats__value"><span :data-count="item.value">{{ new Intl.NumberFormat('id-ID').format(item.value) }}</span>{{ item.suffix }}</dt>
        <dd class="home-stats__label">{{ item.label }}</dd>
      </div>
    </dl>
  </section>
</template>
