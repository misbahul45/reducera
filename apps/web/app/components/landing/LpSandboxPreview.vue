<script setup lang="ts">
import { LANDING_COPY as C } from '~/lib/landing-copy';

const S = C.features.sandbox;
const debit = ref<string>('Perlengkapan');
const verdict = computed(() => S.feedback[debit.value]!);
</script>

<template>
  <div class="home-preview home-journal">
    <div class="home-preview__bar">
      <span class="home-preview__title">{{ S.title }}</span>
      <div class="home-switch home-switch--sm" role="group" :aria-label="S.pick">
        <button v-for="account in S.accounts" :key="account" type="button" class="home-switch__option" :aria-pressed="debit === account" @click="debit = account">
          {{ account }}
        </button>
      </div>
    </div>
    <div class="home-journal__scroll">
      <table class="home-journal__table">
        <thead>
          <tr><th v-for="column in S.columns" :key="column" scope="col">{{ column }}</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>{{ S.date }}</td>
            <td><span class="home-journal__pick">{{ debit }}</span></td>
            <td>{{ S.amount }}</td>
            <td />
          </tr>
          <tr>
            <td>{{ S.date }}</td>
            <td class="is-indent">{{ S.creditAccount }}</td>
            <td />
            <td>{{ S.amount }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colspan="2">{{ S.total }}</th>
            <td>{{ S.amount }}</td>
            <td>{{ S.amount }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="home-status home-journal__verdict" :data-tone="verdict.ok ? 'ok' : 'warn'" aria-live="polite">
      <Icon :name="verdict.ok ? 'lucide:circle-check-big' : 'lucide:triangle-alert'" aria-hidden="true" />{{ verdict.text }}
    </p>
  </div>
</template>
