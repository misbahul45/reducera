<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion } from '~/lib/landing-motion';

const user = useState('user');
const shapes = ref<HTMLElement | null>(null);

onMounted(async () => {
  if (prefersReducedMotion() || !shapes.value) return;
  const { gsap } = await loadLandingMotion();
  shapes.value.querySelectorAll<SVGElement>('[data-float]').forEach((shape, i) => {
    gsap.to(shape, { y: i % 2 ? 10 : -12, rotation: i % 2 ? -14 : 18, duration: 3.2 + i * 0.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  });
});
</script>

<template>
  <section class="home-hero" aria-labelledby="hero-title">
    <div class="home-container home-hero__grid">
      <div class="home-hero__copy">
        <h1 id="hero-title" class="home-hero__title"><LpEm :text="C.hero.title" /></h1>
        <p class="home-hero__sub">{{ C.hero.sub }}</p>
        <div class="home-start">
          <h2 class="home-start__title">{{ C.hero.startTitle }}</h2>
          <ul class="home-start__list">
            <li v-for="role in C.hero.roles" :key="role.id">
              <NuxtLink :to="user ? role.member : role.guest" class="home-start__role" :data-tone="role.tone">
                <span class="home-start__text">
                  <strong>{{ role.title }}</strong>
                  <span>{{ role.body }}</span>
                </span>
                <Icon name="lucide:chevron-right" class="home-start__chevron" aria-hidden="true" />
              </NuxtLink>
            </li>
          </ul>
          <p v-if="!user" class="home-start__signin">{{ C.hero.signInPrompt }} <NuxtLink to="/login">{{ C.auth.signIn }}</NuxtLink></p>
        </div>
      </div>
      <div ref="shapes" class="home-hero__visual">
        <svg class="home-hero__shape home-hero__shape--star" viewBox="0 0 40 40" aria-hidden="true" data-float>
          <path d="M20 2c1.6 9.4 8.6 16.4 18 18-9.4 1.6-16.4 8.6-18 18-1.6-9.4-8.6-16.4-18-18 9.4-1.6 16.4-8.6 18-18Z" />
        </svg>
        <svg class="home-hero__shape home-hero__shape--pentagon" viewBox="0 0 40 40" aria-hidden="true" data-float>
          <path d="M20 3 37 15.4 30.5 35.5h-21L3 15.4Z" />
        </svg>
        <svg class="home-hero__shape home-hero__shape--square" viewBox="0 0 40 40" aria-hidden="true" data-float>
          <rect x="6" y="6" width="28" height="28" rx="6" />
        </svg>
        <svg class="home-hero__shape home-hero__shape--triangle" viewBox="0 0 40 40" aria-hidden="true" data-float>
          <path d="M20 5 36 34H4Z" />
        </svg>
        <LpGraph />
      </div>
    </div>
  </section>
</template>
