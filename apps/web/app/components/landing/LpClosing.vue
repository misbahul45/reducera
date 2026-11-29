<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { SIGNED_IN_HOME } from '~/lib/route-meta';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal, useInView } from '~/lib/landing-motion';

const user = useState('user');
const root = ref<HTMLElement | null>(null);
const scene = ref<SVGSVGElement | null>(null);
const tweens: Array<{ kill: () => void }> = [];

useBelowFoldReveal(root);
useInView(scene, async () => {
  if (prefersReducedMotion() || !scene.value) return;
  const { gsap } = await loadLandingMotion();
  if (!scene.value) return;
  scene.value.querySelectorAll('[data-float]').forEach((shape, i) => {
    tweens.push(gsap.to(shape, { y: i % 2 ? 6 : -8, duration: 3 + i * 0.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  });
  tweens.push(gsap.to(scene.value.querySelectorAll('[data-twinkle]'), { opacity: 0.35, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.5 }));
}, 0.1);

onBeforeUnmount(() => tweens.forEach((tween) => tween.kill()));
</script>

<template>
  <section ref="root" class="home-closing" aria-labelledby="closing-title">
    <div class="home-container home-closing__inner">
      <LpSectionHeading id="closing-title" :title="C.closing.title" />
      <div class="home-closing__actions" data-reveal>
        <NuxtLink :to="user ? SIGNED_IN_HOME : '/register'" class="home-btn home-btn--lg">
          {{ C.closing.primary }}
          <Icon name="lucide:arrow-right" aria-hidden="true" />
        </NuxtLink>
        <p v-if="!user" class="home-closing__signin">{{ C.closing.signInPrompt }} <NuxtLink to="/login">{{ C.auth.signIn }}</NuxtLink></p>
      </div>
    </div>
    <svg ref="scene" class="home-closing__scene" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <path d="M-700 260V230C-100 176 300 158 600 158S1300 176 1900 230V260Z" fill="#171B30" />
      <path d="M-700 260V250C-100 214 300 202 600 202S1300 214 1900 250V260Z" fill="#1E2440" />
      <g data-float>
        <circle cx="190" cy="150" r="46" fill="#4563FF" />
        <path d="M138 160c34 12 72 12 106-4" stroke="#93D2FF" stroke-width="7" fill="none" stroke-linecap="round" />
        <circle cx="173" cy="132" r="9" fill="#93D2FF" />
      </g>
      <g data-float>
        <rect x="508" y="170" width="184" height="26" rx="6" fill="#FF8054" />
        <rect x="524" y="144" width="166" height="26" rx="6" fill="#FFC83D" />
        <rect x="516" y="118" width="156" height="26" rx="6" fill="#65D900" />
        <path d="M532 131h56M540 157h66M524 183h84" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" opacity="0.75" />
        <circle cx="594" cy="86" r="24" fill="#DCE5FF" />
        <ellipse cx="586" cy="78" rx="7" ry="4.4" fill="#FFFFFF" transform="rotate(-28 586 78)" />
      </g>
      <g data-float>
        <g transform="rotate(-24 880 150)">
          <rect x="826" y="140" width="110" height="22" rx="5" fill="#FFC83D" />
          <rect x="926" y="140" width="20" height="22" rx="5" fill="#F39ACB" />
          <path d="M826 140 802 151l24 11Z" fill="#F3D9A4" />
          <path d="M808.5 148 802 151l6.5 3Z" fill="#14172B" />
        </g>
      </g>
      <g data-float>
        <rect x="1012" y="104" width="68" height="68" rx="14" fill="#F39ACB" transform="rotate(12 1046 138)" />
        <path d="M1032 139l10 10 19-22" stroke="#14172B" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="rotate(12 1046 138)" />
      </g>
      <g fill="#F7F8FC">
        <path data-twinkle d="M96 52c1.6 9.4 8.6 16.4 18 18-9.4 1.6-16.4 8.6-18 18-1.6-9.4-8.6-16.4-18-18 9.4-1.6 16.4-8.6 18-18Z" />
        <path data-twinkle d="M772 40c1.2 7 6.4 12.2 13.4 13.4-7 1.2-12.2 6.4-13.4 13.4-1.2-7-6.4-12.2-13.4-13.4 7-1.2 12.2-6.4 13.4-13.4Z" />
        <path data-twinkle d="M1120 46c1.6 9.4 8.6 16.4 18 18-9.4 1.6-16.4 8.6-18 18-1.6-9.4-8.6-16.4-18-18 9.4-1.6 16.4-8.6 18-18Z" />
        <circle cx="372" cy="70" r="4" />
        <circle cx="966" cy="58" r="3.5" />
      </g>
    </svg>
  </section>
</template>
