<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const open = ref<number | null>(null);
const panel = (index: number) => root.value?.querySelector<HTMLElement>(`#faq-a-${index}`) ?? null;

useBelowFoldReveal(root);

async function toggle(index: number) {
  const closing = open.value === index ? index : open.value;
  const opening = open.value === index ? null : index;
  open.value = opening;
  if (prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  await nextTick();
  const openingEl = opening === null ? null : panel(opening);
  if (openingEl) {
    gsap.fromTo(openingEl, { height: 0, autoAlpha: 0 }, { height: 'auto', autoAlpha: 1, duration: 0.28, ease: 'power2.out', clearProps: 'height,opacity,visibility' });
  }
  const element = closing === null || closing === opening ? null : panel(closing);
  if (element) {
    element.hidden = false;
    gsap.fromTo(element, { height: element.scrollHeight, autoAlpha: 1 }, { height: 0, autoAlpha: 0, duration: 0.22, ease: 'power2.in', onComplete: () => {
      element.hidden = open.value !== closing;
      gsap.set(element, { clearProps: 'height,opacity,visibility' });
    } });
  }
}
</script>

<template>
  <section id="faq" ref="root" class="home-section" aria-labelledby="faq-title">
    <div class="home-container">
      <LpSectionHeading id="faq-title" :title="C.faq.title" />
      <div class="home-faq" data-reveal>
        <div v-for="(item, i) in C.faq.items" :key="item.q" class="home-faq__item">
          <h3 class="home-faq__q">
            <button :id="`faq-q-${i}`" type="button" :aria-expanded="open === i" :aria-controls="`faq-a-${i}`" @click="toggle(i)">
              <span>{{ item.q }}</span>
              <Icon name="lucide:plus" class="home-faq__icon" aria-hidden="true" />
            </button>
          </h3>
          <div :id="`faq-a-${i}`" role="region" :aria-labelledby="`faq-q-${i}`" class="home-faq__a" :hidden="open !== i">
            <p>{{ item.a }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
