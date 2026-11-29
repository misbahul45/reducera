<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
useBelowFoldReveal(root, '[data-reveal]');
</script>

<template>
  <section id="untuk-siapa" ref="root" class="home-audience" aria-labelledby="audience-title">
    <div class="home-container">
      <h2 id="audience-title" class="home-h2 home-audience__title" data-reveal><LpEm :text="C.audience.title" /></h2>
      <ul class="home-audience__grid">
        <li v-for="card in C.audience.cards" :key="card.title" class="home-block" :data-tone="card.tone" data-reveal>
          <svg v-if="card.art === 'ledger'" class="home-block__art" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
            <ellipse cx="100" cy="108" rx="78" ry="7" fill="#14172B" opacity="0.12" />
            <path d="M28 30c22-8 46-8 70 4v70c-24-12-48-12-70-4Z" fill="#FFFFFF" />
            <path d="M172 30c-22-8-46-8-70 4v70c24-12 48-12 70-4Z" fill="#F4F7FF" />
            <rect x="97" y="33" width="6" height="72" rx="3" fill="#2E5BFF" />
            <path d="M40 48h44M40 60h44M40 72h30M116 48h44M116 60h44M116 72h30" stroke="#9BB4FF" stroke-width="4" stroke-linecap="round" />
            <path d="M118 84h14M146 84h14" stroke="#58CC02" stroke-width="4" stroke-linecap="round" />
            <g transform="rotate(-38 150 30)">
              <rect x="120" y="22" width="56" height="14" rx="3" fill="#FFC53D" />
              <rect x="170" y="22" width="12" height="14" rx="3" fill="#F59AC8" />
              <path d="M120 22 106 29l14 7Z" fill="#F3D9A4" />
              <path d="M110 27.2 106 29l4 1.8Z" fill="#14172B" />
            </g>
            <path d="M30 14c.8 4.8 4.2 8.2 9 9-4.8.8-8.2 4.2-9 9-.8-4.8-4.2-8.2-9-9 4.8-.8 8.2-4.2 9-9Z" fill="#FFFFFF" />
          </svg>
          <svg v-else-if="card.art === 'target'" class="home-block__art" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
            <ellipse cx="96" cy="110" rx="62" ry="6" fill="#14172B" opacity="0.12" />
            <circle cx="96" cy="60" r="46" fill="#FFFFFF" />
            <circle cx="96" cy="60" r="34" fill="#FF7A45" />
            <circle cx="96" cy="60" r="22" fill="#FFFFFF" />
            <circle cx="96" cy="60" r="10" fill="#2E5BFF" />
            <path d="M98 58 158 18" stroke="#14172B" stroke-width="5" stroke-linecap="round" />
            <path d="M150 12h16v16l-8-6Z" fill="#58CC02" />
            <rect x="140" y="70" width="40" height="30" rx="8" fill="#FFFFFF" />
            <path d="M150 85h20M160 75v20" stroke="#2E5BFF" stroke-width="4" stroke-linecap="round" />
            <path d="M32 24c.8 4.8 4.2 8.2 9 9-4.8.8-8.2 4.2-9 9-.8-4.8-4.2-8.2-9-9 4.8-.8 8.2-4.2 9-9Z" fill="#FFFFFF" />
          </svg>
          <svg v-else class="home-block__art" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
            <ellipse cx="100" cy="110" rx="74" ry="6" fill="#14172B" opacity="0.12" />
            <rect x="40" y="48" width="120" height="58" rx="6" fill="#FFFFFF" />
            <path d="M34 30h132l8 22H26Z" fill="#2E5BFF" />
            <path d="M48 30h18l-4 22H44ZM84 30h18l-1 22H83ZM120 30h18l3 22h-18Z" fill="#F4F7FF" />
            <path d="M26 52v4a12.33 12.33 0 0 0 24.67 0a12.33 12.33 0 0 0 24.67 0a12.33 12.33 0 0 0 24.67 0a12.33 12.33 0 0 0 24.67 0a12.33 12.33 0 0 0 24.67 0a12.33 12.33 0 0 0 24.67 0V52Z" fill="#FFC53D" />
            <rect x="56" y="76" width="30" height="30" rx="4" fill="#9FD4FF" />
            <rect x="104" y="74" width="40" height="22" rx="4" fill="#F4F7FF" />
            <path d="M112 85h24" stroke="#58CC02" stroke-width="4" stroke-linecap="round" />
            <circle cx="160" cy="22" r="13" fill="#FFC53D" />
            <path d="M160 15v14M156 18h6a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h6" stroke="#14172B" stroke-width="2.4" fill="none" stroke-linecap="round" />
          </svg>
          <h3 class="home-block__title">{{ card.title }}</h3>
          <p class="home-block__body">{{ card.body }}</p>
          <NuxtLink :to="card.href" class="home-block__link">{{ card.link }}<Icon name="lucide:arrow-right" aria-hidden="true" /></NuxtLink>
        </li>
      </ul>
    </div>
  </section>
</template>
