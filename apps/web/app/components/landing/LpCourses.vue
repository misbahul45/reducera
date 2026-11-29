<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
useBelowFoldReveal(root, '[data-reveal]');
</script>

<template>
  <section ref="root" class="home-courses" aria-labelledby="courses-title">
    <div class="home-container">
      <h2 id="courses-title" class="home-courses__title">{{ C.courses.title }}</h2>
      <ul class="home-courses__list">
        <li v-for="item in C.courses.items" :key="item.label" data-reveal>
          <NuxtLink :to="'href' in item ? item.href : '/learn/topics'" class="home-pill" :data-tone="item.tone">
            <Icon :name="item.icon" class="home-pill__icon" aria-hidden="true" />
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>
    </div>
  </section>
</template>
