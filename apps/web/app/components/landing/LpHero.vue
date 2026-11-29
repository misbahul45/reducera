<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { SIGNED_IN_HOME } from '~/lib/route-meta';
import { scrollToSection } from '~/lib/landing-motion';

const user = useState('user');
</script>

<template>
  <section class="home-hero" aria-labelledby="hero-title">
    <div class="home-container home-hero__inner">
      <h1 id="hero-title" class="home-hero__title">{{ C.hero.title }} <span class="home-hero__accent">{{ C.hero.accent }}<span class="home-stop">.</span></span></h1>
      <div class="home-hero__actions">
        <NuxtLink :to="user ? SIGNED_IN_HOME : '/register'" class="home-btn home-btn--lg">
          {{ C.hero.primary }}
          <Icon name="lucide:arrow-right" aria-hidden="true" />
        </NuxtLink>
        <NuxtLink v-if="user" to="/become-creator" class="home-btn home-btn--lg home-btn--ghost">{{ C.hero.secondary }}</NuxtLink>
        <a v-else href="#kreator" class="home-btn home-btn--lg home-btn--ghost" @click.prevent="scrollToSection('#kreator')">{{ C.hero.secondary }}</a>
      </div>
      <LpGraph class="home-hero__graph" />
    </div>
  </section>
</template>
