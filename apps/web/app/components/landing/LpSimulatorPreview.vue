<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion } from '~/lib/landing-motion';

const S = C.features.simulator;
const method = ref<'cash' | 'credit'>('cash');
const amount = ref(2_000_000);
const rupiah = (value: number) => `Rp${new Intl.NumberFormat('id-ID').format(Math.round(value))}`;

const target = computed(() => {
  const cash = method.value === 'cash' ? S.start.cash - amount.value : S.start.cash;
  const supplies = S.start.supplies + amount.value;
  const liabilities = method.value === 'credit' ? S.start.liabilities + amount.value : S.start.liabilities;
  return { cash, supplies, assets: cash + supplies, liabilities, equity: S.start.equity };
});
const shown = reactive({ ...target.value });

watch(target, async (next) => {
  if (prefersReducedMotion()) {
    Object.assign(shown, next);
    return;
  }
  const { gsap } = await loadLandingMotion();
  gsap.to(shown, { ...next, duration: 0.5, ease: 'power2.out', overwrite: true });
});
</script>

<template>
  <div class="home-preview home-sim">
    <div class="home-preview__bar">
      <span class="home-preview__title">{{ S.title }}</span>
      <span class="home-sim__tx">{{ S.transaction }}</span>
    </div>
    <div class="home-sim__controls">
      <div class="home-switch home-switch--sm" role="group" :aria-label="S.methodLabel">
        <button v-for="option in S.methods" :key="option.id" type="button" class="home-switch__option" :aria-pressed="method === option.id" @click="method = option.id as 'cash' | 'credit'">
          {{ option.label }}
        </button>
      </div>
      <label class="home-sim__range">
        <span>{{ S.amountLabel }} <strong>{{ rupiah(amount) }}</strong></span>
        <input v-model.number="amount" type="range" min="1000000" max="5000000" step="500000" />
      </label>
    </div>
    <div class="home-equation">
      <div class="home-equation__term">
        <span>{{ S.assets }}</span>
        <strong>{{ rupiah(shown.assets) }}</strong>
        <small>Kas {{ rupiah(shown.cash) }} · Perlengkapan {{ rupiah(shown.supplies) }}</small>
      </div>
      <span class="home-equation__op" aria-hidden="true">=</span>
      <div class="home-equation__term">
        <span>{{ S.liabilities }}</span>
        <strong>{{ rupiah(shown.liabilities) }}</strong>
      </div>
      <span class="home-equation__op" aria-hidden="true">+</span>
      <div class="home-equation__term">
        <span>{{ S.equity }}</span>
        <strong>{{ rupiah(shown.equity) }}</strong>
      </div>
    </div>
    <p class="home-sim__note" aria-live="polite">{{ method === 'cash' ? S.cashNote : S.creditNote }}</p>
  </div>
</template>
