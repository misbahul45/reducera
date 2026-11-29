<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_FACTS as F } from '~/lib/landing-facts';
import { DEBIT_CREDIT, EQUATION, conceptName, formatPercent, frameFor } from '~/lib/landing-story';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const W = C.workflow;
const BEFORE = 0.42;
const CHAIN = ['l1-t01-accounting-equation', 'l1-t02-debits-credits', 'l1-t03-journal-entries', 'l1-t04-ledger-accounts'];

const root = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const tabs = ref<HTMLButtonElement[]>([]);
const step = ref(0);
const selected = ref<number | null>(null);

const answered = computed(() => selected.value !== null);
const correct = computed(() => selected.value === null || selected.value === W.answer);
const after = computed(() => (correct.value ? 0.74 : 0.36));
const passed = computed(() => after.value >= F.passScore);
const outcome = computed(() =>
  frameFor({ mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: after.value }, misconceptions: correct.value ? [] : [DEBIT_CREDIT] }),
);
const recommendation = computed(() =>
  outcome.value.decision.rationaleKind === 'remediation' ? `Perkuat ${outcome.value.concept}` : `Lanjut ke ${outcome.value.concept}`,
);
const chain = computed(() => CHAIN.map((id) => ({ id, name: conceptName(id), state: outcome.value.states[id] ?? 'locked' })));

useBelowFoldReveal(root);

async function go(index: number, focus = false) {
  const count = W.steps.length;
  const next = (index + count) % count;
  if (next === step.value) return;
  const direction = next > step.value ? 1 : -1;
  const startHeight = panel.value?.offsetHeight ?? 0;
  step.value = next;
  if (focus) nextTick(() => tabs.value[next]?.focus());
  if (prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  await nextTick();
  if (!panel.value) return;
  const endHeight = panel.value.offsetHeight;
  gsap.fromTo(panel.value, { height: startHeight }, { height: endHeight, duration: 0.35, ease: 'power2.out', clearProps: 'height' });
  gsap.fromTo(panel.value.querySelector('[data-stage]'), { autoAlpha: 0, x: direction * 18 }, { autoAlpha: 1, x: 0, duration: 0.3, ease: 'power2.out' });
}

function onKey(event: KeyboardEvent, index: number) {
  const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: W.steps.length - 1 };
  if (!(event.key in moves)) return;
  event.preventDefault();
  go(moves[event.key]!, true);
}

function restart() {
  selected.value = null;
  go(0);
}
</script>

<template>
  <section id="cara-kerja" ref="root" class="home-section" aria-labelledby="workflow-title">
    <div class="home-container">
      <LpSectionHeading id="workflow-title" :title="W.title" />
      <div class="home-flow" data-reveal>
        <div class="home-flow__steps" role="tablist" :aria-label="W.stepsLabel">
          <button
            v-for="(label, i) in W.steps"
            :id="`flow-tab-${i}`"
            :key="label"
            ref="tabs"
            type="button"
            role="tab"
            class="home-flow__step"
            :class="{ 'is-done': i < step }"
            :aria-selected="step === i"
            aria-controls="flow-panel"
            :tabindex="step === i ? 0 : -1"
            @click="go(i)"
            @keydown="onKey($event, i)"
          >
            <span class="home-flow__num">{{ `0${i + 1}` }}</span>
            <span class="home-flow__label">{{ label }}</span>
          </button>
        </div>

        <div id="flow-panel" ref="panel" class="home-flow__panel" role="tabpanel" :aria-labelledby="`flow-tab-${step}`">
          <div v-if="step === 0" data-stage class="home-flow__stage">
            <fieldset class="home-quiz">
              <legend class="home-quiz__question">{{ W.question }}</legend>
              <label
                v-for="(option, i) in W.options"
                :key="option"
                class="home-quiz__option"
                :class="{ 'is-picked': selected === i, 'is-right': answered && i === W.answer, 'is-wrong': selected === i && i !== W.answer }"
              >
                <input v-model="selected" type="radio" name="flow-quiz" :value="i" class="home-quiz__input" />
                <span class="home-quiz__mark" aria-hidden="true">
                  <Icon v-if="answered && i === W.answer" name="lucide:check" />
                  <Icon v-else-if="selected === i" name="lucide:x" />
                </span>
                {{ option }}
              </label>
            </fieldset>
            <div class="home-flow__foot">
              <p class="home-quiz__feedback" :data-tone="answered ? (correct ? 'ok' : 'warn') : 'idle'" aria-live="polite">
                {{ answered ? (correct ? W.correct : W.wrong) : W.idle }}
              </p>
              <button v-if="answered" type="button" class="home-btn" @click="go(1)">
                {{ W.toMastery }}
                <Icon name="lucide:arrow-right" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div v-else-if="step === 1" data-stage class="home-flow__stage">
            <p class="home-flow__sample">{{ W.sample }}<template v-if="!answered"> · {{ W.assumeCorrect }}</template></p>
            <p class="home-flow__concept">{{ W.concept }}</p>
            <div class="home-mastery">
              <div class="home-mastery__figure">
                <span>{{ W.before }}</span>
                <strong>{{ formatPercent(BEFORE) }}</strong>
              </div>
              <Icon name="lucide:arrow-right" class="home-mastery__arrow" aria-hidden="true" />
              <div class="home-mastery__figure" :data-tone="passed ? 'ok' : 'warn'">
                <span>{{ W.after }}</span>
                <strong>{{ formatPercent(after) }}</strong>
              </div>
            </div>
            <div class="home-meter" :data-tone="passed ? 'ok' : 'warn'">
              <span class="home-meter__fill" :style="{ width: formatPercent(after) }" />
              <span class="home-meter__mark" :style="{ left: formatPercent(F.passScore) }" />
            </div>
            <div class="home-flow__evidence">
              <span>{{ W.evidence }}</span>
              <span class="home-dots" :aria-label="`${F.passEvidence} dari ${F.passEvidence}`">
                <i v-for="n in F.passEvidence" :key="n" aria-hidden="true" />
              </span>
              <span class="home-status" :data-tone="passed ? 'ok' : 'warn'">
                <Icon :name="passed ? 'lucide:badge-check' : 'lucide:rotate-ccw'" aria-hidden="true" />
                {{ passed ? W.passed : W.notPassed }}
              </span>
            </div>
            <div class="home-flow__foot">
              <p class="home-flow__rule">{{ W.rule }}</p>
              <button type="button" class="home-btn" @click="go(2)">
                {{ W.toNext }}
                <Icon name="lucide:arrow-right" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div v-else data-stage class="home-flow__stage">
            <p class="home-flow__sample">{{ W.sample }}<template v-if="!answered"> · {{ W.assumeCorrect }}</template></p>
            <p class="home-flow__caption">{{ W.recommendation }}</p>
            <p class="home-flow__decision" :data-kind="outcome.decision.rationaleKind">{{ recommendation }}</p>
            <ol class="home-chain">
              <li v-for="node in chain" :key="node.id" :data-state="node.state">
                <span class="home-chain__node" aria-hidden="true">
                  <Icon v-if="node.state === 'mastered'" name="lucide:check" />
                  <Icon v-else-if="node.state === 'recovery'" name="lucide:triangle-alert" />
                  <Icon v-else-if="node.state === 'next'" name="lucide:arrow-right" />
                  <Icon v-else-if="node.state === 'available'" name="lucide:circle" />
                  <Icon v-else name="lucide:lock" />
                </span>
                <span class="home-chain__name">{{ node.name }}</span>
              </li>
            </ol>
            <div class="home-flow__foot">
              <span />
              <button type="button" class="home-btn home-btn--ghost" @click="restart">
                <Icon name="lucide:rotate-ccw" aria-hidden="true" />
                {{ W.restart }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
