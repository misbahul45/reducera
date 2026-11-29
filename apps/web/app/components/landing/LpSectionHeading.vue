<script setup lang="ts">
defineProps<{ title: string; id?: string }>();
</script>

<template>
  <header class="home-heading" data-reveal>
    <h2 :id="id" class="home-heading__title">{{ title }}</h2>
  </header>
</template>
