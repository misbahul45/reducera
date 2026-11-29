<script setup lang="ts">
import type { Emphasis } from '~/lib/landing-copy';

defineProps<{ text: Emphasis }>();
</script>

<template>
  <span>{{ text[0] }}<em class="home-em">{{ text[1] }}</em>{{ text[2] }}</span>
</template>
