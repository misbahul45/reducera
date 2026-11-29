<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';
import { LANDING_CONCEPTS } from '~/lib/landing-graph';
import { prerequisiteEdges, sphereLayout } from '~/lib/landing-graph-layout';
import { STORY_FRAMES, type NodeState } from '~/lib/landing-story';
import { loadLandingMotion, prefersReducedMotion } from '~/lib/landing-motion';
import type { GraphScene } from '~/lib/landing-graph-scene';

const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const card = ref<HTMLElement | null>(null);
const leader = ref<HTMLElement | null>(null);
const active = ref(0);
const live = ref(false);
const anchored = ref(false);
const frame = computed(() => STORY_FRAMES[active.value]!);

const poster = (() => {
  const layout = sphereLayout(LANDING_CONCEPTS, 150);
  const states = STORY_FRAMES[0]!.states;
  const point = (id: string) => layout.positions.get(id)!;
  const tilt = (p: { x: number; y: number; z: number }) => ({ x: 200 + p.x, y: 200 - p.y * 0.96 + p.z * 0.12, depth: p.z });
  const nodes = LANDING_CONCEPTS.map((concept) => {
    const at = tilt(point(concept.id));
    const state: NodeState | 'tint' = states[concept.id] ?? 'tint';
    return { id: concept.id, level: concept.level, state, ...at };
  }).sort((a, b) => a.depth - b.depth);
  const edges = prerequisiteEdges(LANDING_CONCEPTS).map((edge) => ({ a: tilt(point(edge.from)), b: tilt(point(edge.to)) }));
  return { nodes, edges };
})();

let scene: GraphScene | null = null;
let cycleTimer: { kill: () => void } | null = null;
const teardown: Array<() => void> = [];

function placeCard(x: number, y: number, facing: boolean) {
  const host = stage.value;
  const box = card.value;
  const line = leader.value;
  if (!host || !box || !line) return;
  const wide = host.clientWidth >= 560;
  if (!wide) {
    if (anchored.value) anchored.value = false;
    return;
  }
  if (!anchored.value) anchored.value = true;
  const margin = 16;
  const gap = 56;
  const roomRight = host.clientWidth - x - gap - box.offsetWidth - margin;
  const left = roomRight > 0 ? x + gap : Math.max(margin, x - gap - box.offsetWidth);
  const top = Math.min(host.clientHeight - box.offsetHeight - margin, Math.max(margin, y - box.offsetHeight / 2));
  box.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  const edgeX = roomRight > 0 ? left : left + box.offsetWidth;
  const edgeY = top + box.offsetHeight / 2;
  const length = Math.hypot(edgeX - x, edgeY - y);
  const angle = Math.atan2(edgeY - y, edgeX - x);
  line.style.width = `${Math.max(0, length - 14)}px`;
  line.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}rad) translateX(14px)`;
  line.style.opacity = facing ? '1' : '0';
}

function choose(index: number) {
  cycleTimer?.kill();
  cycleTimer = null;
  active.value = index;
}

watch(active, async (index) => {
  const next = STORY_FRAMES[index]!;
  scene?.setFrame(next.states, next.decision.topicId);
  if (prefersReducedMotion() || !card.value) return;
  const { gsap } = await loadLandingMotion();
  gsap.fromTo(card.value.querySelectorAll('[data-swap]'), { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.06 });
});

onMounted(async () => {
  const reduced = prefersReducedMotion();
  const [{ createGraphScene }, motion] = await Promise.all([import('~/lib/landing-graph-scene'), loadLandingMotion()]);
  if (!canvas.value || !stage.value) return;
  const root = document.documentElement;
  try {
    scene = createGraphScene({
      canvas: canvas.value,
      concepts: LANDING_CONCEPTS,
      reducedMotion: reduced,
      dark: root.classList.contains('dark'),
      onAnchor: placeCard,
    });
  } catch {
    return;
  }
  const current = scene;
  current.resize();
  current.setFrame(frame.value.states, frame.value.decision.topicId);
  live.value = true;

  const resize = new ResizeObserver(() => current.resize());
  resize.observe(stage.value);
  teardown.push(() => resize.disconnect());

  let onScreen = true;
  const sync = () => (onScreen && !document.hidden ? current.start() : current.stop());
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = Boolean(entry?.isIntersecting);
    sync();
  });
  visibility.observe(stage.value);
  document.addEventListener('visibilitychange', sync);
  teardown.push(() => {
    visibility.disconnect();
    document.removeEventListener('visibilitychange', sync);
  });

  const scheme = new MutationObserver(() => current.setDark(root.classList.contains('dark')));
  scheme.observe(root, { attributes: true, attributeFilter: ['class'] });
  teardown.push(() => scheme.disconnect());

  const host = stage.value;
  let dragX: number | null = null;
  const onMove = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    current.setPointer(((event.clientX - rect.left) / rect.width - 0.5) * 2, ((event.clientY - rect.top) / rect.height - 0.5) * 2);
    if (dragX !== null) {
      current.dragBy(event.clientX - dragX);
      dragX = event.clientX;
    }
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragX = event.clientX;
    canvas.value?.setPointerCapture(event.pointerId);
  };
  const onUp = () => {
    dragX = null;
    current.release();
  };
  host.addEventListener('pointermove', onMove);
  canvas.value.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  teardown.push(() => {
    host.removeEventListener('pointermove', onMove);
    canvas.value?.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
  });

  if (reduced) return;
  const { gsap } = motion;
  const build = { progress: 0 };
  const pulse = { value: 0 };
  gsap.to(build, { progress: 1, duration: 2.6, ease: 'power2.out', delay: 0.15, onUpdate: () => current.setAssembly(build.progress) });
  const pulseTween = gsap.to(pulse, { value: 1, duration: 1.8, ease: 'sine.out', repeat: -1, onUpdate: () => current.setPulse(pulse.value) });
  const advance = () => {
    active.value = (active.value + 1) % STORY_FRAMES.length;
    cycleTimer = gsap.delayedCall(4.6, advance);
  };
  cycleTimer = gsap.delayedCall(5.2, advance);
  teardown.push(() => {
    pulseTween.kill();
    gsap.killTweensOf(build);
  });
});

onBeforeUnmount(() => {
  cycleTimer?.kill();
  teardown.forEach((stop) => stop());
  scene?.dispose();
  scene = null;
});
</script>

<template>
  <figure class="home-graph" :class="{ 'is-live': live, 'is-anchored': anchored }" :data-kind="frame.decision.rationaleKind">
    <div ref="stage" class="home-graph__stage">
      <svg class="home-graph__poster" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
        <line v-for="(edge, i) in poster.edges" :key="i" :x1="edge.a.x" :y1="edge.a.y" :x2="edge.b.x" :y2="edge.b.y" class="home-graph__edge" />
        <circle
          v-for="node in poster.nodes"
          :key="node.id"
          :cx="node.x"
          :cy="node.y"
          :r="node.state === 'tint' || node.state === 'locked' ? 4.2 : 7"
          :class="['home-graph__dot', `home-graph__dot--${node.state === 'tint' ? `l${node.level}` : node.state}`]"
        />
      </svg>
      <canvas ref="canvas" class="home-graph__canvas" role="img" :aria-label="C.hero.graphLabel" />
      <span ref="leader" class="home-graph__leader" aria-hidden="true" />
      <div ref="card" class="home-graph__card" :data-kind="frame.decision.rationaleKind" aria-live="polite">
        <p class="home-graph__verdict" data-swap>{{ frame.verdict }}</p>
        <p class="home-graph__reason" data-swap>{{ frame.reason }}</p>
      </div>
      <p class="home-graph__hint" aria-hidden="true">{{ C.hero.graphHint }}</p>
    </div>
    <figcaption class="home-graph__caption">
      <div class="home-graph__frames" role="group" :aria-label="C.hero.framesLabel">
        <button
          v-for="(label, i) in C.hero.frames"
          :key="label"
          type="button"
          class="home-graph__frame"
          :aria-pressed="active === i"
          @click="choose(i)"
        >
          {{ label }}
        </button>
      </div>
      <ul class="home-graph__legend">
        <li v-for="item in C.hero.legend" :key="item.state"><i :class="`home-graph__swatch home-graph__swatch--${item.state}`" aria-hidden="true" />{{ item.label }}</li>
      </ul>
      <p class="home-graph__note">{{ C.hero.sampleNote }}</p>
    </figcaption>
  </figure>
</template>
