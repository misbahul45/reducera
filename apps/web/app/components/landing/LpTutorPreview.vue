<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';

const T = C.features.tutor;
const showSource = ref(false);
const saved = ref(false);
</script>

<template>
  <div class="home-preview home-tutor">
    <div class="home-preview__bar">
      <span class="home-tutor__name"><Icon name="lucide:sparkles" aria-hidden="true" />{{ T.name }}</span>
      <span class="home-tutor__status"><i aria-hidden="true" />{{ T.status }}</span>
    </div>
    <div class="home-tutor__thread">
      <p class="home-tutor__ask">{{ T.question }}</p>
      <div class="home-tutor__answer">
        <p>{{ T.answer }}</p>
        <dl class="home-tutor__table">
          <div v-for="row in T.rows" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
          <div class="is-total"><dt>{{ T.total.label }}</dt><dd>{{ T.total.value }}</dd></div>
        </dl>
        <div v-show="showSource" id="tutor-source" class="home-tutor__source">
          <Icon name="lucide:book-open" aria-hidden="true" />
          <span><strong>{{ T.sourceTitle }}</strong>{{ T.sourceBody }}</span>
        </div>
        <div class="home-tutor__actions">
          <button type="button" class="home-chip" :aria-expanded="showSource" aria-controls="tutor-source" @click="showSource = !showSource">
            <Icon name="lucide:quote" aria-hidden="true" />{{ T.source }}
          </button>
          <button type="button" class="home-chip" :aria-pressed="saved" @click="saved = !saved">
            <Icon :name="saved ? 'lucide:bookmark-check' : 'lucide:bookmark'" aria-hidden="true" />{{ saved ? T.saved : T.save }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
