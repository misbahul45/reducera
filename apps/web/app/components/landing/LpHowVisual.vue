<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_FACTS as F } from '~/lib/landing-facts';
import { STORY_FRAMES, conceptName, formatScore } from '~/lib/landing-story';

const props = defineProps<{ index: number; score: number }>();

const pickFrame = STORY_FRAMES[1]!;
const chain = ['l1-t01-accounting-equation', 'l1-t02-debits-credits', 'l1-t03-journal-entries', 'l1-t04-ledger-accounts'].map((id) => ({
  id,
  name: conceptName(id),
  state: pickFrame.states[id] ?? 'locked',
}));
const passed = computed(() => props.score >= F.passScore);
</script>

<template>
  <div v-if="index === 0" class="home-viz home-viz--quiz">
    <p class="home-viz__caption">{{ C.how.quiz.caption }}</p>
    <p class="home-viz__question">{{ C.how.quiz.question }}</p>
    <ul class="home-viz__options">
      <li v-for="(option, i) in C.how.quiz.options" :key="option" :class="{ 'is-correct': i === C.how.quiz.answer }">
        <span class="home-viz__radio"><Icon v-if="i === C.how.quiz.answer" name="lucide:check" /></span>
        {{ option }}
      </li>
    </ul>
    <p class="home-viz__evidence"><Icon name="lucide:circle-check-big" />{{ C.how.quiz.evidence }}</p>
  </div>

  <div v-else-if="index === 1" class="home-viz home-viz--score">
    <p class="home-viz__caption">{{ C.how.score.caption }}</p>
    <div class="home-viz__score-head">
      <p class="home-viz__concept">{{ C.how.score.concept }}</p>
      <p class="home-viz__score" :class="{ 'is-passed': passed }">{{ formatScore(score) }}</p>
    </div>
    <div class="home-viz__bar">
      <span class="home-viz__fill" :class="{ 'is-passed': passed }" :style="{ width: `${Math.round(score * 100)}%` }" />
      <span class="home-viz__threshold" :style="{ left: `${F.passScore * 100}%` }"><span>{{ C.how.score.threshold }} {{ formatScore(F.passScore) }}</span></span>
    </div>
    <ul class="home-viz__notes">
      <li v-for="note in C.how.score.notes" :key="note"><Icon name="lucide:check" />{{ note }}</li>
    </ul>
  </div>

  <div v-else class="home-viz home-viz--pick">
    <p class="home-viz__caption">{{ C.how.pick.caption }}</p>
    <ol class="home-viz__chain">
      <li v-for="node in chain" :key="node.id" :data-state="node.state">
        <span class="home-viz__node"><Icon v-if="node.state === 'mastered'" name="lucide:check" /><Icon v-else-if="node.state === 'next'" name="lucide:arrow-right" /></span>
        <span class="home-viz__name">{{ node.name }}</span>
      </li>
    </ol>
    <div class="home-viz__decision">
      <p class="home-viz__verdict">{{ pickFrame.verdict }}</p>
      <p class="home-viz__reason">{{ pickFrame.reason }}</p>
    </div>
  </div>
</template>
