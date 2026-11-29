<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const tabs = ref<HTMLButtonElement[]>([]);
const active = ref(0);
const tab = computed(() => C.features.tabs[active.value]!);

useBelowFoldReveal(root);

async function select(index: number, focus = false) {
  const count = C.features.tabs.length;
  const next = (index + count) % count;
  if (next === active.value) return;
  const startHeight = panel.value?.offsetHeight ?? 0;
  active.value = next;
  if (focus) nextTick(() => tabs.value[next]?.focus());
  if (prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  await nextTick();
  if (!panel.value) return;
  gsap.fromTo(panel.value, { height: startHeight }, { height: panel.value.offsetHeight, duration: 0.25, ease: 'power2.out', clearProps: 'height' });
  gsap.fromTo(panel.value.querySelectorAll('[data-enter]'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.25, stagger: 0.05, ease: 'power2.out' });
}

function onKey(event: KeyboardEvent, index: number) {
  const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: C.features.tabs.length - 1 };
  if (!(event.key in moves)) return;
  event.preventDefault();
  select(moves[event.key]!, true);
}
</script>

<template>
  <section id="fitur" ref="root" class="home-section home-section--alt" aria-labelledby="features-title">
    <div class="home-container">
      <LpSectionHeading id="features-title" :title="C.features.title" />
      <div class="home-tabs" role="tablist" :aria-label="C.features.tabsLabel" data-reveal>
        <button
          v-for="(item, i) in C.features.tabs"
          :id="`feature-tab-${item.id}`"
          :key="item.id"
          ref="tabs"
          type="button"
          role="tab"
          class="home-tabs__tab"
          :aria-selected="active === i"
          :aria-controls="`feature-panel-${item.id}`"
          :tabindex="active === i ? 0 : -1"
          @click="select(i)"
          @keydown="onKey($event, i)"
        >
          {{ item.label }}
        </button>
      </div>
      <div :id="`feature-panel-${tab.id}`" ref="panel" class="home-feature" role="tabpanel" :aria-labelledby="`feature-tab-${tab.id}`" data-reveal>
        <div class="home-feature__copy" data-enter>
          <h3 class="home-feature__title">{{ tab.title }}</h3>
          <p class="home-feature__body">{{ tab.body }}</p>
          <p class="home-feature__sample">{{ C.features.sample }}</p>
        </div>
        <div class="home-feature__stage" data-enter>
          <LpTutorPreview v-if="tab.id === 'tutor'" />
          <LpSandboxPreview v-else-if="tab.id === 'sandbox'" />
          <LpSimulatorPreview v-else-if="tab.id === 'simulator'" />
          <LpGamifyPreview v-else />
        </div>
      </div>
    </div>
  </section>
</template>
