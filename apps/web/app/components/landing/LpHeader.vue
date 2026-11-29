<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { SIGNED_IN_HOME } from '~/lib/route-meta';
import { scrollToSection } from '~/lib/landing-motion';

const user = useState('user');
const scrolled = ref(false);
const open = ref(false);
const toggle = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLElement | null>(null);

function update() {
  scrolled.value = window.scrollY > 8;
}

function close(restoreFocus = true) {
  if (!open.value) return;
  open.value = false;
  if (restoreFocus) nextTick(() => toggle.value?.focus());
}

async function openMenu() {
  open.value = true;
  await nextTick();
  panel.value?.querySelector<HTMLElement>('a, button')?.focus();
}

function go(event: MouseEvent, href: string) {
  if (!href.startsWith('#')) return;
  event.preventDefault();
  close(false);
  scrollToSection(href);
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') close();
}

function onPointer(event: PointerEvent) {
  if (!open.value) return;
  const target = event.target as Node;
  if (panel.value?.contains(target) || toggle.value?.contains(target)) return;
  close(false);
}

onMounted(() => {
  update();
  window.addEventListener('scroll', update, { passive: true });
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onPointer);
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', update);
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('pointerdown', onPointer);
});
</script>

<template>
  <header class="home-header" :class="{ 'is-scrolled': scrolled || open }">
    <div class="home-container home-header__bar">
      <BrandLogo to="/" size="sm" class="home-header__brand" />
      <nav class="home-header__nav" aria-label="Bagian halaman">
        <a v-for="item in C.nav" :key="item.href" :href="item.href" @click="go($event, item.href)">{{ item.label }}</a>
      </nav>
      <div class="home-header__end">
        <NuxtLink v-if="!user" to="/login" class="home-header__signin">{{ C.auth.signIn }}</NuxtLink>
        <NuxtLink :to="user ? SIGNED_IN_HOME : '/register'" class="home-btn home-btn--sm">{{ user ? C.auth.openApp : C.auth.signUp }}</NuxtLink>
      </div>
      <button
        ref="toggle"
        type="button"
        class="home-header__toggle"
        :aria-expanded="open"
        aria-controls="home-menu"
        :aria-label="open ? C.auth.close : C.auth.menu"
        @click="open ? close() : openMenu()"
      >
        <Icon :name="open ? 'lucide:x' : 'lucide:menu'" aria-hidden="true" />
      </button>
    </div>
    <div v-show="open" id="home-menu" ref="panel" class="home-menu">
      <nav class="home-container home-menu__inner" aria-label="Menu">
        <a v-for="item in C.nav" :key="item.href" :href="item.href" class="home-menu__link" @click="go($event, item.href)">{{ item.label }}</a>
        <div class="home-menu__actions">
          <NuxtLink v-if="!user" to="/login" class="home-btn home-btn--ghost" @click="close(false)">{{ C.auth.signIn }}</NuxtLink>
          <NuxtLink :to="user ? SIGNED_IN_HOME : '/register'" class="home-btn" @click="close(false)">{{ user ? C.auth.openApp : C.auth.signUp }}</NuxtLink>
        </div>
      </nav>
    </div>
  </header>
</template>
