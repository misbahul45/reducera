<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { scrollToSection, useBelowFoldReveal } from '~/lib/landing-motion';

const user = useState('user');
const root = ref<HTMLElement | null>(null);
useBelowFoldReveal(root);

function hrefFor(card: (typeof C.audience.cards)[number]) {
  return user.value ? card.member : card.guest;
}
</script>

<template>
  <section id="untuk-siapa" ref="root" class="home-section" aria-labelledby="audience-title">
    <div class="home-container">
      <LpSectionHeading id="audience-title" :title="C.audience.title" />
      <ul class="home-audience">
        <li v-for="card in C.audience.cards" :key="card.id" class="home-card" data-reveal>
          <div class="home-card__art" :data-tone="card.tone">
            <svg v-if="card.art === 'book'" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
              <ellipse cx="100" cy="108" rx="70" ry="6" fill="#14172B" opacity="0.14" />
              <path d="M30 32c22-8 46-8 68 4v68c-22-12-46-12-68-4Z" fill="#FFFFFF" />
              <path d="M170 32c-22-8-46-8-68 4v68c22-12 46-12 68-4Z" fill="#EEF3FF" />
              <rect x="97" y="34" width="6" height="70" rx="3" fill="#4563FF" />
              <path d="M42 50h42M42 62h42M42 74h28M116 50h42M116 62h42M116 74h28" stroke="#9BB0FF" stroke-width="4" stroke-linecap="round" />
              <path d="M118 86h14M144 86h14" stroke="#65D900" stroke-width="4" stroke-linecap="round" />
              <g transform="rotate(-36 150 30)">
                <rect x="122" y="23" width="52" height="13" rx="3" fill="#FFC83D" />
                <rect x="168" y="23" width="12" height="13" rx="3" fill="#F39ACB" />
                <path d="M122 23 109 29.5l13 6.5Z" fill="#F3D9A4" />
                <path d="M113 27.6 109 29.5l4 1.9Z" fill="#14172B" />
              </g>
            </svg>
            <svg v-else-if="card.art === 'target'" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
              <ellipse cx="96" cy="110" rx="58" ry="6" fill="#14172B" opacity="0.14" />
              <circle cx="96" cy="60" r="44" fill="#FFFFFF" />
              <circle cx="96" cy="60" r="32" fill="#FF8054" />
              <circle cx="96" cy="60" r="20" fill="#FFFFFF" />
              <circle cx="96" cy="60" r="9" fill="#4563FF" />
              <path d="M98 58 156 20" stroke="#14172B" stroke-width="5" stroke-linecap="round" />
              <path d="M148 14h16v16l-8-6Z" fill="#65D900" />
              <rect x="138" y="70" width="38" height="30" rx="8" fill="#FFFFFF" />
              <path d="M147 85h20M157 75v20" stroke="#4563FF" stroke-width="4" stroke-linecap="round" />
            </svg>
            <svg v-else viewBox="0 0 200 120" aria-hidden="true" focusable="false">
              <ellipse cx="100" cy="110" rx="70" ry="6" fill="#14172B" opacity="0.14" />
              <rect x="42" y="50" width="116" height="56" rx="6" fill="#FFFFFF" />
              <path d="M36 32h128l8 22H28Z" fill="#4563FF" />
              <path d="M50 32h18l-4 22H46ZM86 32h18l-1 22H85ZM122 32h18l3 22h-18Z" fill="#EEF3FF" />
              <path d="M28 54v4a12 12 0 0 0 24 0a12 12 0 0 0 24 0a12 12 0 0 0 24 0a12 12 0 0 0 24 0a12 12 0 0 0 24 0a12 12 0 0 0 24 0V54Z" fill="#FFC83D" />
              <rect x="58" y="76" width="28" height="30" rx="4" fill="#93D2FF" />
              <rect x="104" y="74" width="40" height="22" rx="4" fill="#EEF3FF" />
              <path d="M112 85h24" stroke="#65D900" stroke-width="4" stroke-linecap="round" />
              <circle cx="160" cy="22" r="12" fill="#FFC83D" />
              <circle cx="160" cy="22" r="7" fill="none" stroke="#D99A00" stroke-width="2.5" />
            </svg>
          </div>
          <div class="home-card__body">
            <h3 class="home-card__title">{{ card.title }}</h3>
            <p class="home-card__text">{{ card.body }}</p>
            <a v-if="hrefFor(card).startsWith('#')" :href="hrefFor(card)" class="home-arrow-link" @click.prevent="scrollToSection(hrefFor(card))">
              {{ card.link }}<Icon name="lucide:arrow-right" aria-hidden="true" />
            </a>
            <NuxtLink v-else :to="hrefFor(card)" class="home-arrow-link">{{ card.link }}<Icon name="lucide:arrow-right" aria-hidden="true" /></NuxtLink>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
