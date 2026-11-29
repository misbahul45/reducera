<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const pin = ref<HTMLElement | null>(null);
const step = ref(0);
const score = ref(0.74);
const scoreMotion = { value: 0.74 };
let pinned: { start: number; end: number } | null = null;
let dispose: (() => void) | null = null;

function go(index: number) {
  if (pinned) {
    const target = pinned.start + ((pinned.end - pinned.start) * index) / 2 + (index === 2 ? -2 : 2);
    window.scrollTo({ top: target, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    return;
  }
  step.value = index;
}

watch(step, async (index) => {
  if (index !== 1 || prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  gsap.fromTo(scoreMotion, { value: 0.42 }, { value: 0.74, duration: 1.4, ease: 'expo.out', onUpdate: () => (score.value = scoreMotion.value) });
});

onMounted(async () => {
  if (prefersReducedMotion() || !pin.value) return;
  const { gsap, ScrollTrigger } = await loadLandingMotion();
  if (!pin.value) return;
  const media = gsap.matchMedia();
  media.add('(min-width: 1024px) and (min-height: 700px)', () => {
    const trigger = ScrollTrigger.create({
      trigger: pin.value,
      start: 'center center',
      end: () => `+=${Math.round(window.innerHeight * 1.5)}`,
      pin: true,
      anticipatePin: 1,
      snap: { snapTo: [0, 0.5, 1], duration: { min: 0.2, max: 0.5 }, delay: 0.08, ease: 'power1.inOut' },
      onUpdate: (self) => {
        const next = Math.min(2, Math.floor(self.progress * 3));
        if (next !== step.value) step.value = next;
      },
      onRefresh: (self) => {
        pinned = { start: self.start, end: self.end };
      },
    });
    pinned = { start: trigger.start, end: trigger.end };
    return () => {
      pinned = null;
    };
  });
  dispose = () => media.revert();
});

onBeforeUnmount(() => dispose?.());
</script>

<template>
  <section id="cara-kerja" ref="root" class="home-how" aria-labelledby="how-title">
    <div ref="pin" class="home-container home-how__grid">
      <div class="home-how__copy">
        <h2 id="how-title" class="home-h2"><LpEm :text="C.how.title" /></h2>
        <p class="home-lead">{{ C.how.lead }}</p>
        <ol class="home-how__steps">
          <li v-for="(item, i) in C.how.steps" :key="item.title" :class="{ 'is-active': step === i }">
            <button type="button" class="home-how__step" :aria-pressed="step === i" aria-controls="how-panel" @click="go(i)">
              <span class="home-how__check" aria-hidden="true"><Icon name="lucide:check" /></span>
              <span class="home-how__text">
                <strong>{{ item.title }}</strong>
                <span>{{ item.body }}</span>
              </span>
            </button>
            <div class="home-how__inline" aria-hidden="true">
              <LpHowVisual :index="i" :score="0.74" />
            </div>
          </li>
        </ol>
      </div>
      <div id="how-panel" class="home-how__panel" aria-hidden="true">
        <div v-for="(item, i) in C.how.steps" :key="item.title" class="home-how__visual" :class="{ 'is-active': step === i }">
          <LpHowVisual :index="i" :score="i === 1 ? score : 0.74" />
        </div>
      </div>
    </div>
  </section>
</template>
