<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
useBelowFoldReveal(root, '[data-reveal]');
</script>

<template>
  <section ref="root" class="home-honest" aria-labelledby="honest-title">
    <div class="home-container">
      <div class="home-honest__card" data-reveal>
        <div class="home-honest__copy">
          <h2 id="honest-title" class="home-h2 home-honest__title"><LpEm :text="C.honest.title" /></h2>
          <p class="home-honest__body">{{ C.honest.body }}</p>
          <div class="home-actions">
            <NuxtLink to="/register" class="home-btn home-btn--light">{{ C.honest.primary }}</NuxtLink>
            <a href="#cara-kerja" class="home-btn home-btn--outline-light">{{ C.honest.secondary }}</a>
          </div>
        </div>
        <ul class="home-honest__rules">
          <li v-for="rule in C.honest.rules" :key="rule"><Icon name="lucide:circle-x" aria-hidden="true" />{{ rule }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>
