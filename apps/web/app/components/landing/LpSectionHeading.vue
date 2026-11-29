<script setup lang="ts">
const props = defineProps<{ title: string; id?: string }>();
const parts = computed(() => props.title.split(/(\.)/).filter(Boolean));
</script>

<template>
  <header class="home-heading" data-reveal>
    <h2 :id="id" class="home-heading__title">
      <template v-for="(part, i) in parts" :key="i"><span v-if="part === '.'" class="home-stop">.</span><template v-else>{{ part }}</template></template>
    </h2>
  </header>
</template>
