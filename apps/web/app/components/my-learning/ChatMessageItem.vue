<script setup lang="ts">
import { computed } from 'vue'
import type { BaseChatMessage } from '~/interfaces/chats/chatMessage'
import type { ChatAction } from '~/interfaces/chats/chatExtras'
import {
  NO_SOURCE_NOTE,
  actionLabel,
  canSave,
  isBusy,
  isRunnable,
  isStreaming,
  lacksSources,
  normalizeActions,
  normalizeCitations,
  normalizeStage,
  progressLabel,
  skeletonKind,
} from '~/lib/chat'
import { attachmentAlt, attachmentPath, formatSize } from '~/lib/chat-attachments'
import { normalizeApiPath } from '~/lib/api'
import ChatThinking from './ChatThinking.vue'
import CitedText from './CitedText.vue'
import CoreAvatar from './CoreAvatar.vue'
import SourceList from './SourceList.vue'

const props = withDefaults(
  defineProps<{
    message: BaseChatMessage
    learnerName: string
    disabled: boolean
    answering?: boolean
  }>(),
  { answering: true },
)

const emit = defineEmits<{
  save: []
  act: [action: ChatAction]
  note: [action: ChatAction]
  material: []
  retry: []
}>()

const isBot = computed(() => props.message.role === 'ASSISTANT')
const busy = computed(() => isBusy(props.message.status))
const failed = computed(() => props.message.status === 'FAILED')
const completed = computed(() => props.message.status === 'COMPLETED')
const citations = computed(() => normalizeCitations(props.message.citations))
const actions = computed(() => normalizeActions(props.message.actions))
const streaming = computed(() => isBot.value && isStreaming(props.message))
const thinking = computed(() => isBot.value && busy.value && !streaming.value)
const showReply = computed(() => isBot.value && (streaming.value || completed.value) && (props.message.text ?? '').trim().length > 0)
const progress = computed(() => progressLabel(props.message))
const skeleton = computed(() => skeletonKind(normalizeStage(props.message.stage)))
const noSource = computed(() => lacksSources(props.message, props.answering))
const savable = computed(() => canSave(props.message))
const publicApi = useRuntimeConfig().public.API_URL as string
const images = computed(() =>
  (props.message.attachments ?? []).map((attachment) => ({
    ...attachment,
    href: `${publicApi}${normalizeApiPath(attachmentPath(attachment.id))}`,
    alt: attachmentAlt(attachment),
    size: formatSize(attachment.size),
  })),
)

const iconOf = (action: ChatAction): string => {
  if (action.type === 'QUIZ' || action.type === 'OPEN_QUIZ') return 'i-lucide-list-checks'
  if (action.type === 'NOTE') return 'i-lucide-notebook-pen'
  return 'i-lucide-wand-sparkles'
}

function press(action: ChatAction) {
  if (isRunnable(action)) emit('act', action)
  else if (action.type === 'NOTE') emit('note', action)
  else if (action.type === 'OPEN_MATERIAL') emit('material')
}
</script>

<template>
  <li class="rc-chat__msg" :class="isBot ? 'rc-chat__msg--bot' : 'rc-chat__msg--me'" :data-status="message.status">
    <p class="rc-chat__who">
      <CoreAvatar v-if="isBot" size="sm" />
      <span v-else class="rc-chat__me" aria-hidden="true">{{ learnerName.charAt(0) }}</span>
      {{ isBot ? 'CORE' : learnerName }}
    </p>

    <ul v-if="images.length" class="rc-chat__images" :aria-label="`${images.length} gambar terlampir`">
      <li v-for="image in images" :key="image.id">
        <a :href="image.href" target="_blank" rel="noopener noreferrer" class="rc-chat__image" :title="`${image.name} (${image.size}), buka di tab baru`">
          <img :src="image.href" :alt="image.alt" loading="lazy" decoding="async" width="160" height="120" />
        </a>
      </li>
    </ul>

    <ChatThinking v-if="thinking" key="thinking" class="rc-chat__reveal" :label="progress" :kind="skeleton" />
    <CitedText
      v-else-if="showReply"
      key="reply"
      class="rc-chat__prose rc-chat__reveal"
      :class="{ 'rc-chat__prose--streaming': streaming }"
      :text="message.text ?? ''"
      :citations="citations"
      :prefix="message.id"
      :aria-live="streaming ? 'off' : undefined"
      :aria-busy="streaming ? 'true' : undefined"
    />
    <p v-else-if="message.text && !busy" key="text" class="rc-chat__text rc-chat__reveal" :class="{ 'rc-error-text': failed }">{{ message.text }}</p>

    <SourceList v-if="completed && citations.length" :citations="citations" :prefix="message.id" />
    <p v-else-if="noSource" class="rc-chat__nosource">{{ NO_SOURCE_NOTE }}</p>

    <div v-if="actions.length || savable || failed" class="rc-chat__actions">
      <template v-for="action in actions" :key="action.type">
        <PlayButton
          v-if="action.type === 'OPEN_QUIZ'"
          size="sm"
          :to="`/my-learning/quizzes/${action.quizId}`"
        >
          <UIcon :name="iconOf(action)" aria-hidden="true" />
          {{ actionLabel(action) }}
        </PlayButton>
        <PlayButton v-else variant="outline" size="sm" :disabled="disabled && isRunnable(action)" @click="press(action)">
          <UIcon :name="iconOf(action)" aria-hidden="true" />
          {{ actionLabel(action) }}
        </PlayButton>
      </template>
      <PlayButton v-if="savable && !actions.some((action) => action.type === 'NOTE')" variant="ghost" size="sm" @click="emit('save')">
        <UIcon name="i-lucide-notebook-pen" aria-hidden="true" />
        Simpan ke catatan
      </PlayButton>
      <PlayButton v-if="failed" variant="outline" size="sm" :disabled="disabled" @click="emit('retry')">
        <UIcon name="i-lucide-rotate-ccw" aria-hidden="true" />
        Coba lagi
      </PlayButton>
    </div>
  </li>
</template>
