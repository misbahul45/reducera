<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { scrollToSection } from '~/lib/landing-motion';

const year = useState('home-footer-year', () => new Date().getFullYear());
</script>

<template>
  <footer class="home-footer">
    <div class="home-container home-footer__grid">
      <div class="home-footer__brand">
        <BrandLogo to="/" size="sm" />
        <p>{{ C.footer.tagline }}</p>
      </div>
      <nav v-for="column in C.footer.columns" :key="column.title" class="home-footer__col" :aria-labelledby="`footer-${column.title}`">
        <h2 :id="`footer-${column.title}`" class="home-footer__heading">{{ column.title }}</h2>
        <ul>
          <li v-for="link in column.links" :key="link.href">
            <a v-if="link.href.startsWith('#')" :href="link.href" @click.prevent="scrollToSection(link.href)">{{ link.label }}</a>
            <NuxtLink v-else :to="link.href">{{ link.label }}</NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
    <div class="home-container home-footer__bottom">
      <p>© {{ year }} {{ C.footer.rights }}</p>
    </div>
  </footer>
</template>
