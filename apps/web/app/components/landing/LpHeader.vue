<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { SIGNED_IN_HOME } from '~/lib/route-meta';

const user = useState('user');
const scrolled = ref(false);

function update() {
  scrolled.value = window.scrollY > 8;
}

onMounted(() => {
  update();
  window.addEventListener('scroll', update, { passive: true });
});

onBeforeUnmount(() => window.removeEventListener('scroll', update));
</script>

<template>
  <header class="home-header" :class="{ 'is-scrolled': scrolled }">
    <div class="home-container home-header__bar">
      <BrandLogo to="/" size="sm" class="home-header__brand" />
      <nav class="home-header__nav" aria-label="Bagian halaman">
        <a v-for="item in C.nav" :key="item.href" :href="item.href">{{ item.label }}</a>
      </nav>
      <div class="home-header__end">
        <NuxtLink v-if="!user" to="/login" class="home-header__signin">{{ C.auth.signIn }}</NuxtLink>
        <NuxtLink :to="user ? SIGNED_IN_HOME : '/register'" class="home-btn home-btn--sm">{{ user ? C.auth.openApp : C.auth.signUp }}</NuxtLink>
      </div>
    </div>
  </header>
</template>
