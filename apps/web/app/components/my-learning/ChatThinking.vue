<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SLOW_AFTER_MS, type SkeletonKind } from '~/lib/chat'

withDefaults(defineProps<{ label: string; kind?: SkeletonKind }>(), { kind: 'text' })

const slow = ref(false)
let slowTimer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  slowTimer = setTimeout(() => {
    slow.value = true
  }, SLOW_AFTER_MS)
})

onBeforeUnmount(() => {
  if (slowTimer) clearTimeout(slowTimer)
})
</script>

<template>
  <div class="rc-think" :data-kind="kind" aria-busy="true">
    <p class="rc-think__row" aria-atomic="true">
      <span class="rc-think__orb" aria-hidden="true"><i /><i /></span>
      <span :key="label" class="rc-think__label">{{ label }}</span>
    </p>
    <p v-if="slow" class="rc-think__slow">Masih diproses. Ini lebih lama dari biasanya, tunggu sebentar ya.</p>
    <div class="rc-think__skeleton" aria-hidden="true">
      <template v-if="kind === 'list'">
        <span v-for="row in 3" :key="row" class="rc-think__item"><i class="rc-think__dot" /><i class="rc-think__bar" /></span>
      </template>
      <template v-else>
        <i class="rc-think__bar rc-think__bar--heading" />
        <i class="rc-think__bar" />
        <i class="rc-think__bar" />
        <i class="rc-think__bar rc-think__bar--short" />
      </template>
    </div>
  </div>
</template>

<style>
.rc-think {
  display: grid;
  gap: 0.625rem;
  min-width: min(15rem, 100%);
}
.rc-think__row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 1.5rem;
  margin: 0;
  color: var(--rc-muted);
  font-weight: 700;
}
.rc-think__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rc-think__orb {
  position: relative;
  flex: none;
  width: 1.125rem;
  height: 1.125rem;
}
.rc-think__orb i {
  position: absolute;
  inset: 0;
  border-radius: 999px;
}
.rc-think__orb i:first-child {
  background: radial-gradient(circle at 35% 30%, var(--rc-gold), var(--rc-secondary) 55%, var(--rc-primary));
  transform: scale(0.72);
}
.rc-think__orb i:last-child {
  border: 2px solid var(--rc-secondary);
  opacity: 0.5;
}
.rc-think__slow {
  margin: 0;
  color: var(--rc-muted);
  font-size: 0.85rem;
}
.rc-think__skeleton {
  display: grid;
  gap: 0.5rem;
}
.rc-think__bar {
  position: relative;
  display: block;
  height: 0.75rem;
  overflow: hidden;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--rc-border) 55%, transparent);
}
.rc-think__bar--heading {
  width: 46%;
  height: 0.9rem;
}
.rc-think__bar--short {
  width: 62%;
}
.rc-think__item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.rc-think__item .rc-think__bar {
  flex: 1;
}
.rc-think__item:nth-child(2) .rc-think__bar {
  max-width: 84%;
}
.rc-think__item:nth-child(3) .rc-think__bar {
  max-width: 68%;
}
.rc-think__dot {
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--rc-secondary) 45%, transparent);
}
@media (prefers-reduced-motion: no-preference) {
  .rc-think__label {
    animation: rc-think-label-in 180ms ease backwards;
  }
  .rc-think__orb i:first-child {
    animation: rc-think-breathe 1800ms ease-in-out infinite;
  }
  .rc-think__orb i:last-child {
    animation: rc-think-ring 1800ms ease-out infinite;
  }
  .rc-think__bar::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--rc-surface) 75%, transparent), transparent);
    transform: translateX(-100%);
    animation: rc-think-sweep 1500ms ease-in-out infinite;
  }
  .rc-think__bar:nth-child(2)::after {
    animation-delay: 120ms;
  }
  .rc-think__bar:nth-child(3)::after {
    animation-delay: 240ms;
  }
  .rc-think__bar:nth-child(4)::after {
    animation-delay: 360ms;
  }
}
@keyframes rc-think-label-in {
  from {
    opacity: 0;
    transform: translateY(0.25rem);
  }
}
@keyframes rc-think-breathe {
  0%,
  100% {
    transform: scale(0.72);
  }
  50% {
    transform: scale(0.95);
  }
}
@keyframes rc-think-ring {
  0% {
    opacity: 0.55;
    transform: scale(0.7);
  }
  100% {
    opacity: 0;
    transform: scale(1.5);
  }
}
@keyframes rc-think-sweep {
  100% {
    transform: translateX(100%);
  }
}
</style>
