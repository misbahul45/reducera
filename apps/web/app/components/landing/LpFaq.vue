<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
useBelowFoldReveal(root, '[data-reveal]');

async function onToggle(event: Event) {
  const details = event.currentTarget as HTMLDetailsElement;
  if (!details.open || prefersReducedMotion()) return;
  const answer = details.querySelector('.home-faq__answer');
  if (!answer) return;
  const { gsap } = await loadLandingMotion();
  gsap.fromTo(answer, { height: 0, autoAlpha: 0 }, { height: 'auto', autoAlpha: 1, duration: 0.55, clearProps: 'height' });
}
</script>

<template>
  <section id="faq" ref="root" class="home-faq" aria-labelledby="faq-title">
    <div class="home-container home-faq__grid">
      <h2 id="faq-title" class="home-h2 home-faq__title" data-reveal><LpEm :text="C.faq.title" /></h2>
      <div class="home-faq__list" data-reveal>
        <details v-for="item in C.faq.items" :key="item.q" class="home-faq__item" @toggle="onToggle">
          <summary>
            <span>{{ item.q }}</span>
            <Icon name="lucide:chevron-down" class="home-faq__chevron" aria-hidden="true" />
          </summary>
          <p class="home-faq__answer">{{ item.a }}</p>
        </details>
      </div>
    </div>
  </section>
</template>
