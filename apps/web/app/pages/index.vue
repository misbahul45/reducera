<script setup lang="ts">
import '~/assets/css/home.css';
import { LANDING_COPY as C } from '~/lib/landing-copy';

definePageMeta({ layout: 'landing', protection: { kind: 'public' } });

useHead({
  title: C.meta.title,
  link: [{ rel: 'preload', as: 'font', href: '/fonts/plus-jakarta-sans/plus-jakarta-sans-latin.woff2', type: 'font/woff2', crossorigin: 'anonymous' }],
  meta: [
    { name: 'description', content: C.meta.description },
    { property: 'og:title', content: C.meta.title },
    { property: 'og:description', content: C.meta.description },
    { name: 'theme-color', content: '#101222' },
  ],
});
</script>

<template>
  <div class="home">
    <a href="#main" class="home-skip">{{ C.skip }}</a>
    <LpHeader />
    <main id="main">
      <LpHero />
      <LpWorkflow />
      <LpFeatures />
      <LpAudience />
      <LpCreator />
      <LpMastery />
      <LpFaq />
      <LpClosing />
    </main>
    <LpFooter />
  </div>
</template>
