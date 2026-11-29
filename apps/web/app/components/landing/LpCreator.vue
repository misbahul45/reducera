<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, startsBelowFold, useBelowFoldReveal } from '~/lib/landing-motion';

const user = useState('user');
const root = ref<HTMLElement | null>(null);
const art = ref<SVGSVGElement | null>(null);
let stop: (() => void) | null = null;

useBelowFoldReveal(root, '[data-reveal]');

onMounted(async () => {
  if (prefersReducedMotion() || !art.value || !startsBelowFold(art.value)) return;
  const { gsap } = await loadLandingMotion();
  if (!art.value) return;
  const bars = art.value.querySelectorAll('[data-bar]');
  const arcs = art.value.querySelectorAll<SVGPathElement>('[data-arc]');
  const flag = art.value.querySelector('[data-flag]');
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  timeline
    .from(bars, { scaleY: 0, transformOrigin: '50% 100%', duration: 1, stagger: 0.12 })
    .from(arcs, { strokeDashoffset: 60, autoAlpha: 0, duration: 0.8, stagger: 0.12 }, '-=0.7')
    .from(flag, { scale: 0, transformOrigin: '0% 100%', duration: 0.7, ease: 'back.out(2)' }, '-=0.3');
  const { ScrollTrigger } = await loadLandingMotion();
  const trigger = ScrollTrigger.create({ trigger: art.value, start: 'top 80%', once: true, onEnter: () => timeline.play() });
  stop = () => {
    trigger.kill();
    timeline.progress(1).kill();
  };
});

onBeforeUnmount(() => stop?.());
</script>

<template>
  <section id="kreator" ref="root" class="home-creator" aria-labelledby="creator-title">
    <div class="home-container home-creator__grid">
      <svg ref="art" class="home-creator__art" viewBox="0 0 360 300" aria-hidden="true" focusable="false">
        <ellipse cx="190" cy="284" rx="150" ry="9" class="home-creator__shadow" />
        <rect data-bar x="40" y="224" width="70" height="56" rx="4" fill="#FF7A45" />
        <rect data-bar x="110" y="180" width="70" height="100" rx="4" fill="#FFC53D" />
        <rect data-bar x="180" y="128" width="70" height="152" rx="4" fill="#7CC4FF" />
        <rect data-bar x="250" y="70" width="70" height="210" rx="4" fill="#F59AC8" />
        <path data-arc d="M62 214c6-34 30-44 58-40" class="home-creator__arc" />
        <path data-arc d="M132 170c6-34 30-44 58-40" class="home-creator__arc" />
        <path data-arc d="M202 118c6-34 30-44 58-40" class="home-creator__arc" />
        <g data-flag>
          <rect x="283" y="14" width="5" height="58" rx="2" fill="#14172B" />
          <path d="M288 16h44l-12 14 12 14h-44Z" fill="#2E5BFF" />
          <circle cx="306" cy="30" r="5" fill="#FFFFFF" />
        </g>
        <path d="M34 120c1.2 7.2 6.3 12.3 13.5 13.5-7.2 1.2-12.3 6.3-13.5 13.5-1.2-7.2-6.3-12.3-13.5-13.5 7.2-1.2 12.3-6.3 13.5-13.5Z" fill="#FFC53D" />
        <circle cx="160" cy="60" r="7" fill="#58CC02" />
      </svg>
      <div class="home-creator__copy">
        <h2 id="creator-title" class="home-h2" data-reveal><LpEm :text="C.creator.title" /></h2>
        <p class="home-lead" data-reveal>{{ C.creator.lead }}</p>
        <ol class="home-creator__steps">
          <li v-for="(item, i) in C.creator.steps" :key="item.title" data-reveal>
            <span class="home-creator__dot" :data-step="i" aria-hidden="true"><Icon name="lucide:check" /></span>
            <span><strong>{{ item.title }}</strong> {{ item.body }}</span>
          </li>
        </ol>
        <div class="home-actions" data-reveal>
          <NuxtLink :to="user ? '/become-creator' : '/register'" class="home-btn">{{ user ? C.creator.member : C.creator.guest }}</NuxtLink>
          <NuxtLink to="/marketplace" class="home-btn home-btn--ghost">{{ C.creator.browse }}</NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>
