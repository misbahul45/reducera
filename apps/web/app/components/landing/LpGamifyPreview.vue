<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_FACTS as F } from '~/lib/landing-facts';
import { formatPercent } from '~/lib/landing-story';

const G = C.features.gamification;
</script>

<template>
  <div class="home-preview home-gamify">
    <div class="home-gamify__row">
      <div>
        <p class="home-gamify__label">{{ G.masteryLabel }} · {{ G.concept }}</p>
        <p class="home-gamify__big">{{ formatPercent(G.mastery) }}</p>
      </div>
      <span class="home-status" data-tone="ok"><Icon name="lucide:badge-check" aria-hidden="true" />{{ G.evidence }}</span>
    </div>
    <div class="home-meter" data-tone="ok">
      <span class="home-meter__fill" :style="{ width: formatPercent(G.mastery) }" />
      <span class="home-meter__mark" :style="{ left: formatPercent(F.passScore) }" />
    </div>
    <div class="home-gamify__grid">
      <div class="home-gamify__tile">
        <GameIcon name="xp" :size="36" decorative />
        <div><p class="home-gamify__value">{{ G.xp }}</p><p class="home-gamify__note">{{ G.xpNote }}</p></div>
      </div>
      <div class="home-gamify__tile">
        <GameIcon name="badge" :size="36" decorative />
        <div><p class="home-gamify__value">{{ G.achievement }}</p><p class="home-gamify__note">{{ G.achievementNote }}</p></div>
      </div>
    </div>
    <div>
      <p class="home-gamify__label">{{ G.streakLabel }}</p>
      <ol class="home-week">
        <li v-for="(day, i) in G.days" :key="day" :data-state="i < G.doneDays ? 'done' : 'today'">
          <span class="home-week__dot" aria-hidden="true"><Icon v-if="i < G.doneDays" name="lucide:check" /></span>
          <span>{{ day }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>
