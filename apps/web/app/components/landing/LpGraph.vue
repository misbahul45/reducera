<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_CONCEPTS } from '~/lib/landing-graph';
import { constellationLayout, prerequisiteEdges } from '~/lib/landing-graph-layout';
import { STORY_FRAMES, conceptName, formatPercent, type NodeState } from '~/lib/landing-story';
import { loadLandingMotion, prefersReducedMotion } from '~/lib/landing-motion';
import type { GraphScene, ProjectedPoint } from '~/lib/landing-graph-scene';

const STATE_ICON: Record<NodeState, string> = {
  mastered: 'lucide:check',
  recovery: 'lucide:triangle-alert',
  next: 'lucide:arrow-right',
  available: 'lucide:circle',
  locked: 'lucide:lock',
};
const STATE_LABEL = Object.fromEntries(C.graph.legend.map((item) => [item.state, item.label])) as Record<NodeState, string>;

const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const card = ref<HTMLElement | null>(null);
const notch = ref<HTMLElement | null>(null);
const tooltip = ref<HTMLElement | null>(null);
const badgeEls = new Map<string, HTMLElement>();
const active = ref(0);
const live = ref(false);
const hovered = ref<string | null>(null);
const frame = computed(() => STORY_FRAMES[active.value]!);
const copy = computed(() => (frame.value.decision.rationaleKind === 'remediation' ? C.graph.remediation : C.graph.progression));
const badges = computed(() =>
  Object.entries(frame.value.states)
    .filter(([, state]) => state === 'mastered' || state === 'recovery' || state === 'next')
    .map(([id, state]) => ({ id, state })),
);
const hoveredState = computed<NodeState>(() => (hovered.value ? frame.value.states[hovered.value] ?? 'locked' : 'locked'));
const summary = computed(() => {
  const states = frame.value.states;
  const mastered = Object.keys(states).filter((id) => states[id] === 'mastered').map(conceptName);
  const misconception = Object.keys(states).filter((id) => states[id] === 'recovery').map(conceptName);
  const parts = [mastered.length ? `Dikuasai: ${mastered.join(', ')}.` : '', misconception.length ? `Miskonsepsi: ${misconception.join(', ')}.` : ''];
  return `${C.graph.demo}. ${parts.filter(Boolean).join(' ')} ${copy.value.title}: ${frame.value.concept}.`;
});

const poster = (() => {
  const layout = constellationLayout(LANDING_CONCEPTS);
  const states = STORY_FRAMES[0]!.states;
  const at = (id: string) => layout.positions.get(id)!;
  const radius: Record<NodeState, number> = { next: 0.14, recovery: 0.13, mastered: 0.105, available: 0.086, locked: 0.062 };
  const nodes = LANDING_CONCEPTS.map((concept) => {
    const state = states[concept.id] ?? 'locked';
    return { id: concept.id, state, x: at(concept.id).x, y: -at(concept.id).y, r: radius[state] };
  });
  const edges = prerequisiteEdges(LANDING_CONCEPTS).map((edge) => ({ x1: at(edge.from).x, y1: -at(edge.from).y, x2: at(edge.to).x, y2: -at(edge.to).y }));
  const halfHeight = layout.height / 2 + 0.45;
  return { nodes, edges, viewBox: `-4.55 ${-halfHeight} 9.1 ${halfHeight * 2}` };
})();

let scene: GraphScene | null = null;
let cycle: { kill: () => void } | null = null;
let userTookOver = false;
let wide = false;
let lastPoints: readonly ProjectedPoint[] = [];
const teardown: Array<() => void> = [];

function setBadge(id: string) {
  return (element: unknown) => {
    if (element instanceof HTMLElement) badgeEls.set(id, element);
    else badgeEls.delete(id);
  };
}

function placeCard(points: readonly ProjectedPoint[]) {
  const host = stage.value;
  const box = card.value;
  const tip = notch.value;
  const focus = points.find((point) => point.id === frame.value.decision.topicId);
  if (!host || !box || !tip) return;
  if (!wide || !focus) {
    box.style.transform = '';
    box.dataset.side = 'flow';
    return;
  }
  const margin = 14;
  const gap = 44;
  const W = host.clientWidth;
  const H = host.clientHeight;
  const w = box.offsetWidth;
  const h = box.offsetHeight;
  const left = Math.min(W - w - margin, Math.max(margin, focus.x - 40));
  const topFloor = left < 130 ? 52 : margin;
  const overlapsX = (point: ProjectedPoint) => point.x > left - 12 && point.x < left + w + 12;
  const lowest = points.filter(overlapsX).reduce((max, point) => Math.max(max, point.y), focus.y);
  const highest = points.filter(overlapsX).reduce((min, point) => Math.min(min, point.y), focus.y);
  const roomRight = W - (focus.x + 34) - w - margin;
  let side: 'above' | 'below' | 'right' | 'flow' | null = null;
  let x = left;
  let y = 0;
  if (highest - gap - h >= topFloor) {
    side = 'above';
    y = highest - gap - h;
  } else if (lowest + 30 + h <= H - margin) {
    side = 'below';
    y = lowest + 30;
  } else if (window.innerWidth >= 1024 && roomRight > 0) {
    side = 'right';
    x = focus.x + 34;
    y = Math.min(H - h - margin, Math.max(margin, focus.y - h / 2));
  }
  if (!side) {
    box.style.transform = '';
    box.dataset.side = 'flow';
    return;
  }
  box.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  box.dataset.side = side;
  if (side === 'right') {
    tip.style.left = '';
    tip.style.top = `${Math.round(Math.min(h - 22, Math.max(12, focus.y - y - 7)))}px`;
  } else {
    tip.style.top = '';
    tip.style.left = `${Math.round(Math.min(w - 22, Math.max(14, focus.x - x - 7)))}px`;
  }
}

function onProject(points: readonly ProjectedPoint[]) {
  lastPoints = points;
  const seen = new Set<string>();
  for (const point of points) {
    const element = badgeEls.get(point.id);
    if (!element) continue;
    element.style.transform = `translate3d(${Math.round(point.x + 7)}px, ${Math.round(point.y - 24)}px, 0)`;
    element.style.opacity = '1';
    seen.add(point.id);
  }
  badgeEls.forEach((element, id) => {
    if (!seen.has(id)) element.style.opacity = '0';
  });
  placeCard(points);
  const tip = tooltip.value;
  if (tip && hovered.value) {
    const point = points.find((item) => item.id === hovered.value);
    if (point) tip.style.transform = `translate3d(${Math.round(point.x)}px, ${Math.round(point.y + 18)}px, 0) translateX(-50%)`;
  }
}

function takeOver() {
  userTookOver = true;
  cycle?.kill();
  cycle = null;
}

function choose(index: number) {
  takeOver();
  active.value = index;
}

watch(active, async (index) => {
  const next = STORY_FRAMES[index]!;
  scene?.setFrame(next.states, next.decision.topicId);
  if (prefersReducedMotion() || !card.value) return;
  const { gsap } = await loadLandingMotion();
  gsap.fromTo(card.value.querySelectorAll('[data-swap]'), { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.05, ease: 'expo.out' });
});

onMounted(async () => {
  const reduced = prefersReducedMotion();
  const [{ createGraphScene }, motion] = await Promise.all([import('~/lib/landing-graph-scene'), loadLandingMotion()]);
  if (!canvas.value || !stage.value) return;
  try {
    scene = createGraphScene({ canvas: canvas.value, concepts: LANDING_CONCEPTS, reducedMotion: reduced, onProject });
  } catch {
    return;
  }
  const current = scene;
  const host = stage.value;
  const media = window.matchMedia('(min-width: 720px)');
  const syncWide = () => {
    wide = media.matches;
    placeCard(lastPoints);
  };
  syncWide();
  media.addEventListener('change', syncWide);
  teardown.push(() => media.removeEventListener('change', syncWide));

  current.resize();
  current.setFrame(frame.value.states, frame.value.decision.topicId);
  live.value = true;

  const resize = new ResizeObserver(() => current.resize());
  resize.observe(host);
  teardown.push(() => resize.disconnect());

  let onScreen = true;
  const sync = () => (onScreen && !document.hidden ? current.start() : current.stop());
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = Boolean(entry?.isIntersecting);
    sync();
  });
  visibility.observe(host);
  document.addEventListener('visibilitychange', sync);
  teardown.push(() => {
    visibility.disconnect();
    document.removeEventListener('visibilitychange', sync);
  });

  let dragX: number | null = null;
  let moved = 0;
  let pending = false;
  const local = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, rect };
  };
  const onMove = (event: PointerEvent) => {
    const { x, y, rect } = local(event);
    current.setPointer((x / rect.width - 0.5) * 2, (y / rect.height - 0.5) * 2);
    if (dragX !== null) {
      moved += Math.abs(event.clientX - dragX);
      current.dragBy(event.clientX - dragX);
      dragX = event.clientX;
      return;
    }
    if (event.pointerType !== 'mouse' || pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const id = current.pick(x, y);
      hovered.value = id;
      current.setHover(id);
      host.style.cursor = id ? 'pointer' : '';
    });
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragX = event.clientX;
    moved = 0;
  };
  const onUp = (event: PointerEvent) => {
    if (dragX === null) return;
    dragX = null;
    current.release();
    if (moved > 6) {
      takeOver();
      return;
    }
    const { x, y } = local(event);
    const id = current.pick(x, y);
    hovered.value = id;
    current.setHover(id);
  };
  const onLeave = () => {
    current.setPointer(0, 0);
    if (dragX === null) {
      hovered.value = null;
      current.setHover(null);
    }
  };
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointerup', onUp);
  teardown.push(() => {
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerdown', onDown);
    host.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('pointerup', onUp);
  });

  if (reduced) return;
  const { gsap } = motion;
  const build = { progress: 0 };
  const pulse = { value: 0 };
  gsap.to(build, { progress: 1, duration: 2.2, ease: 'power2.out', delay: 0.1, onUpdate: () => current.setAssembly(build.progress) });
  const pulseTween = gsap.to(pulse, { value: 1, duration: 1.8, ease: 'sine.out', repeat: -1, onUpdate: () => current.setPulse(pulse.value) });
  const advance = () => {
    if (userTookOver) return;
    if (onScreen && !document.hidden) active.value = (active.value + 1) % STORY_FRAMES.length;
    cycle = gsap.delayedCall(5, advance);
  };
  cycle = gsap.delayedCall(5.5, advance);
  teardown.push(() => {
    pulseTween.kill();
    gsap.killTweensOf(build);
  });
});

onBeforeUnmount(() => {
  cycle?.kill();
  teardown.forEach((stop) => stop());
  scene?.dispose();
  scene = null;
});
</script>

<template>
  <figure class="home-graph" :class="{ 'is-live': live }" :data-kind="frame.decision.rationaleKind">
    <div class="home-graph__frame">
      <div ref="stage" class="home-graph__stage">
        <svg class="home-graph__poster" :viewBox="poster.viewBox" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
          <line v-for="(edge, i) in poster.edges" :key="i" v-bind="edge" class="home-graph__edge" />
          <circle v-for="node in poster.nodes" :key="node.id" :cx="node.x" :cy="node.y" :r="node.r" :class="`home-graph__dot home-graph__dot--${node.state}`" />
        </svg>
        <canvas ref="canvas" class="home-graph__canvas" aria-hidden="true" />
        <span class="home-graph__axis home-graph__axis--start" aria-hidden="true">Dasar</span>
        <span class="home-graph__axis home-graph__axis--end" aria-hidden="true">Lanjutan</span>
        <span class="home-graph__demo">{{ C.graph.demo }}</span>
        <span class="home-graph__hint" aria-hidden="true">{{ C.graph.hint }}</span>
        <span class="home-graph__hint home-graph__hint--touch" aria-hidden="true">{{ C.graph.hintTouch }}</span>
        <span v-for="badge in badges" :key="badge.id" :ref="setBadge(badge.id)" class="home-graph__badge" :data-state="badge.state" aria-hidden="true">
          <Icon :name="STATE_ICON[badge.state]" />
        </span>
        <span v-show="hovered" ref="tooltip" class="home-graph__tooltip" aria-hidden="true">
          <strong>{{ hovered ? conceptName(hovered) : '' }}</strong>
          <span :data-state="hoveredState">{{ STATE_LABEL[hoveredState] }}</span>
        </span>
      </div>
      <div ref="card" class="home-graph__card" :data-kind="frame.decision.rationaleKind">
        <span ref="notch" class="home-graph__notch" aria-hidden="true" />
        <p class="home-graph__card-title" data-swap>{{ copy.title }}</p>
        <p class="home-graph__card-concept" data-swap>{{ frame.concept }}</p>
        <div class="home-graph__meter" data-swap>
          <p>
            <span>{{ frame.measured.isPrerequisite ? `${C.graph.prerequisiteLabel}: ${frame.measured.name}` : C.graph.masteryLabel }}</span>
            <strong>{{ formatPercent(frame.measured.value) }}</strong>
          </p>
          <span class="home-graph__bar" role="presentation"><i :style="{ width: formatPercent(frame.measured.value) }" /></span>
        </div>
        <p class="home-graph__card-note" data-swap>{{ copy.note }}</p>
      </div>
    </div>
    <figcaption class="home-graph__caption">
      <p class="home-sr" aria-live="polite">{{ summary }}</p>
      <div class="home-switch" role="group" :aria-label="C.graph.scenariosLabel">
        <button v-for="(label, i) in C.graph.scenarios" :key="label" type="button" class="home-switch__option" :aria-pressed="active === i" @click="choose(i)">
          {{ label }}
        </button>
      </div>
      <ul class="home-legend">
        <li v-for="item in C.graph.legend" :key="item.state">
          <span class="home-legend__key" :data-state="item.state" aria-hidden="true"><Icon :name="STATE_ICON[item.state as NodeState]" /></span>
          {{ item.label }}
        </li>
      </ul>
    </figcaption>
  </figure>
</template>
