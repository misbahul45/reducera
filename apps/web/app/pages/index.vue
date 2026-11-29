<script setup lang="ts">
import '~/assets/css/home.css';
import { LANDING_COPY as C } from '~/lib/landing-copy';

definePageMeta({ layout: 'landing', protection: { kind: 'public' } });

useHead({
  title: C.meta.title,
  link: [{ rel: 'preload', as: 'font', href: '/fonts/figtree/figtree-latin.woff2', type: 'font/woff2', crossorigin: 'anonymous' }],
  meta: [
    { name: 'description', content: C.meta.description },
    { property: 'og:title', content: C.meta.title },
    { property: 'og:description', content: C.meta.description },
  ],
});
</script>

<template>
  <div class="home">
    <a href="#main" class="home-skip">{{ C.skip }}</a>
    <LpHeader />
    <main id="main">
      <LpHero />
      <LpStats />
      <LpCourses />
      <LpHow />
      <LpEcosystem />
      <LpAudience />
      <LpCreator />
      <LpHonest />
      <LpFaq />
      <LpClosing />
    </main>
    <LpFooter />
  </div>
</template>
