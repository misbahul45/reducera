<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg';
    to?: string;
    tagline?: boolean;
    suffix?: string;
    label?: string;
  }>(),
  { size: 'md', to: '/', tagline: false, suffix: '', label: 'ReduCera' },
);

const uid = useId();
const badgeId = `brand-badge-${uid}`;
const pearlId = `brand-pearl-${uid}`;
const clipId = `brand-clip-${uid}`;

const markSize = computed(() => ({ sm: 'size-8', md: 'size-10', lg: 'size-14' })[props.size]);
const wordSize = computed(() => ({ sm: 'text-base', md: 'text-xl', lg: 'text-2xl' })[props.size]);
</script>

<template>
  <NuxtLink :to="to" class="rc-brand-logo" :aria-label="label">
    <svg :class="['rc-brand-logo__mark', markSize]" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient :id="badgeId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" :style="{ stopColor: 'color-mix(in srgb, var(--rc-primary) 78%, white)' }" />
          <stop offset="1" :style="{ stopColor: 'var(--rc-primary)' }" />
        </linearGradient>
        <radialGradient :id="pearlId" cx="0.34" cy="0.3" r="0.85">
          <stop offset="0" stop-color="#FFFFFF" />
          <stop offset="0.5" :style="{ stopColor: 'var(--rc-surface)' }" />
          <stop offset="1" :style="{ stopColor: 'var(--rc-secondary)' }" />
        </radialGradient>
        <clipPath :id="clipId"><rect width="48" height="45" rx="13" /></clipPath>
      </defs>
      <rect y="3" width="48" height="45" rx="13" :style="{ fill: 'var(--rc-primary-depth)' }" />
      <rect width="48" height="45" rx="13" :fill="`url(#${badgeId})`" />
      <g :clip-path="`url(#${clipId})`">
        <ellipse cx="24" cy="-6" rx="34" ry="16" fill="#FFFFFF" opacity="0.14" />
        <g class="rc-brand-logo__pearl">
          <circle cx="24" cy="22" r="10.5" :fill="`url(#${pearlId})`" />
          <ellipse cx="20.2" cy="17.8" rx="3.6" ry="2.2" transform="rotate(-28 20.2 17.8)" fill="#FFFFFF" opacity="0.9" />
        </g>
        <path
          class="rc-brand-logo__wave rc-brand-logo__wave--back"
          d="M-4 34 Q2 30 8 34 T20 34 T32 34 T44 34 T56 34 T68 34 T80 34 V50 H-4 Z"
          :style="{ fill: 'var(--rc-secondary)' }"
        />
        <path
          class="rc-brand-logo__wave rc-brand-logo__wave--front"
          d="M-4 40 Q2 36 8 40 T20 40 T32 40 T44 40 T56 40 T68 40 T80 40 V50 H-4 Z"
          :style="{ fill: 'var(--rc-secondary-depth)' }"
        />
      </g>
      <path
        d="M38 4.5 Q38 9 42.5 9 Q38 9 38 13.5 Q38 9 33.5 9 Q38 9 38 4.5 Z"
        stroke-width="0.7"
        stroke-linejoin="round"
        :style="{ fill: 'var(--rc-gold)', stroke: 'var(--rc-gold-depth)' }"
      />
      <path d="M10.5 9.4 Q10.5 12 13.1 12 Q10.5 12 10.5 14.6 Q10.5 12 7.9 12 Q10.5 12 10.5 9.4 Z" fill="#FFFFFF" opacity="0.9" />
    </svg>
    <span class="rc-brand-logo__text">
      <span :class="['rc-brand-logo__word', wordSize]">
        <span>Redu<span class="rc-brand-logo__accent">Cera</span></span>
        <span v-if="suffix" class="rc-brand-logo__suffix">{{ suffix }}</span>
      </span>
      <span v-if="tagline" class="rc-brand-logo__tagline">Ekosistem Belajar Akuntansi</span>
    </span>
  </NuxtLink>
</template>

<style scoped>
.rc-brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  color: var(--rc-fg);
  text-decoration: none;
}

.rc-brand-logo:focus-visible {
  outline: 3px solid var(--rc-focus);
  outline-offset: 3px;
  border-radius: 0.75rem;
}

.rc-brand-logo__mark {
  flex: none;
  overflow: visible;
}

.rc-brand-logo__text {
  display: flex;
  flex-direction: column;
  line-height: 1.05;
}

.rc-brand-logo__word {
  display: inline-flex;
  align-items: baseline;
  gap: 0.375rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.rc-brand-logo__accent {
  color: var(--rc-primary);
}

.rc-brand-logo__suffix {
  padding: 0.0625rem 0.5rem;
  border-radius: 999px;
  background-color: var(--rc-foam);
  color: var(--rc-primary);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.rc-brand-logo__tagline {
  margin-top: 0.125rem;
  color: var(--rc-muted);
  font-size: 0.6875rem;
  font-weight: 500;
}

@media (prefers-reduced-motion: no-preference) {
  .rc-brand-logo__pearl {
    transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .rc-brand-logo:hover .rc-brand-logo__pearl,
  .rc-brand-logo:focus-visible .rc-brand-logo__pearl {
    transform: translateY(-1.5px);
  }

  .rc-brand-logo:hover .rc-brand-logo__wave,
  .rc-brand-logo:focus-visible .rc-brand-logo__wave {
    animation: rc-brand-wave 1800ms linear infinite;
  }

  .rc-brand-logo:hover .rc-brand-logo__wave--front,
  .rc-brand-logo:focus-visible .rc-brand-logo__wave--front {
    animation-duration: 1200ms;
  }
}

@keyframes rc-brand-wave {
  to {
    transform: translateX(-24px);
  }
}
</style>
