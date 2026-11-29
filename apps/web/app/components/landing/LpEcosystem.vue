<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { loadLandingMotion, prefersReducedMotion, useBelowFoldReveal } from '~/lib/landing-motion';

const root = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const tabs = ref<HTMLButtonElement[]>([]);
const active = ref(0);
const tab = computed(() => C.ecosystem.tabs[active.value]!);
const tutor = C.ecosystem.tutorMock;
const sandbox = C.ecosystem.sandboxMock;
const simulator = C.ecosystem.simulatorMock;
const rewards = C.ecosystem.rewardsMock;

useBelowFoldReveal(root, '[data-reveal]');

function select(index: number, focus = false) {
  const count = C.ecosystem.tabs.length;
  active.value = (index + count) % count;
  if (focus) nextTick(() => tabs.value[active.value]?.focus());
}

function onKey(event: KeyboardEvent, index: number) {
  const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: C.ecosystem.tabs.length - 1 };
  if (!(event.key in moves)) return;
  event.preventDefault();
  select(moves[event.key]!, true);
}

watch(active, async () => {
  if (prefersReducedMotion()) return;
  const { gsap } = await loadLandingMotion();
  await nextTick();
  if (!panel.value) return;
  gsap.fromTo(panel.value.querySelectorAll('[data-enter]'), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.07, overwrite: true });
});
</script>

<template>
  <section id="fitur" ref="root" class="home-eco" aria-labelledby="eco-title">
    <div class="home-container">
      <h2 id="eco-title" class="home-h2 home-eco__title" data-reveal><LpEm :text="C.ecosystem.title" /></h2>
      <div class="home-eco__tabs" role="tablist" :aria-label="C.ecosystem.tabsLabel" data-reveal>
        <button
          v-for="(item, i) in C.ecosystem.tabs"
          :id="`eco-tab-${item.id}`"
          :key="item.id"
          ref="tabs"
          type="button"
          role="tab"
          class="home-eco__tab"
          :aria-selected="active === i"
          :aria-controls="`eco-panel-${item.id}`"
          :tabindex="active === i ? 0 : -1"
          @click="select(i)"
          @keydown="onKey($event, i)"
        >
          {{ item.label }}
        </button>
      </div>
      <div
        :id="`eco-panel-${tab.id}`"
        ref="panel"
        class="home-eco__panel"
        role="tabpanel"
        :aria-labelledby="`eco-tab-${tab.id}`"
        tabindex="0"
        data-reveal
      >
        <div class="home-eco__copy">
          <h3 class="home-h3" data-enter>{{ tab.title }}</h3>
          <p class="home-eco__body" data-enter>{{ tab.body }}</p>
          <ul class="home-checks" data-enter>
            <li v-for="point in tab.points" :key="point"><Icon name="lucide:circle-check" aria-hidden="true" />{{ point }}</li>
          </ul>
          <NuxtLink to="/register" class="home-btn" data-enter>{{ C.auth.signUp }}</NuxtLink>
        </div>
        <figure class="home-frame" :data-tone="tab.tone" data-enter>
          <figcaption class="home-frame__caption">{{ C.ecosystem.sample }}</figcaption>
          <div class="home-frame__window">
            <div v-if="tab.id === 'tutor'" class="home-mock home-mock--chat">
              <p class="home-mock__bubble home-mock__bubble--me">{{ tutor.question }}</p>
              <div class="home-mock__bubble home-mock__bubble--tutor">
                <p>{{ tutor.answer }}<sup class="home-mock__cite">1</sup></p>
                <p class="home-mock__source"><Icon name="lucide:book-open" aria-hidden="true" /><span>1</span>{{ tutor.source }}</p>
              </div>
              <span class="home-mock__chip"><Icon name="lucide:bookmark" aria-hidden="true" />{{ tutor.save }}</span>
            </div>

            <div v-else-if="tab.id === 'sandbox'" class="home-mock home-mock--journal">
              <p class="home-mock__title">{{ sandbox.title }}</p>
              <table class="home-mock__table">
                <thead>
                  <tr><th v-for="column in sandbox.columns" :key="column" scope="col">{{ column }}</th></tr>
                </thead>
                <tbody>
                  <tr v-for="row in sandbox.rows" :key="row.account">
                    <td :class="{ 'is-indent': !row.debit }">{{ row.account }}</td>
                    <td>{{ row.debit }}</td>
                    <td>{{ row.credit }}</td>
                  </tr>
                </tbody>
              </table>
              <p class="home-mock__balanced"><Icon name="lucide:scale" aria-hidden="true" />{{ sandbox.total }}</p>
            </div>

            <div v-else-if="tab.id === 'simulator'" class="home-mock home-mock--statement">
              <p class="home-mock__title">{{ simulator.title }}</p>
              <p class="home-mock__period">{{ simulator.period }}</p>
              <dl class="home-mock__lines">
                <div v-for="row in simulator.rows" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
                <div class="is-total"><dt>{{ simulator.total.label }}</dt><dd>{{ simulator.total.value }}</dd></div>
              </dl>
            </div>

            <div v-else class="home-mock home-mock--rewards">
              <div class="home-mock__reward">
                <GameIcon name="streak" :size="40" decorative />
                <div><p class="home-mock__big">{{ rewards.streak }}</p><p class="home-mock__small">{{ rewards.streakNote }}</p></div>
              </div>
              <ol class="home-mock__week">
                <li v-for="(day, i) in rewards.days" :key="day" :class="{ 'is-today': i === rewards.days.length - 1 }"><span>{{ day }}</span><i aria-hidden="true" /></li>
              </ol>
              <div class="home-mock__reward">
                <GameIcon name="xp" :size="40" decorative />
                <div><p class="home-mock__big">{{ rewards.xp }}</p><p class="home-mock__small">{{ rewards.xpNote }}</p></div>
              </div>
              <p class="home-mock__rule"><Icon name="lucide:ban" aria-hidden="true" />{{ rewards.rule }}</p>
            </div>
          </div>
        </figure>
      </div>
    </div>
  </section>
</template>
