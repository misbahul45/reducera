import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CONNECTING_LABEL,
  NO_SOURCE_NOTE,
  STAGES,
  STAGE_LABELS,
  WORKING_LABEL,
  internalHref,
  isStreaming,
  lacksSources,
  normalizeStage,
  progressLabel,
  skeletonKind,
} from '~/lib/chat'

const SCHEMA = join(__dirname, '../../../../../services/api/prisma/schema.prisma')

describe('stages', () => {
  it('match the stages the api stores, one for one', () => {
    const schema = readFileSync(SCHEMA, 'utf8')
    const body = /enum ChatMessageStage \{([^}]*)\}/.exec(schema)?.[1] ?? ''
    const stored = body.split(/\s+/).filter(Boolean)

    expect([...STAGES].sort()).toEqual([...stored].sort())
  })

  it('all have a label that says what is happening', () => {
    for (const stage of STAGES) expect(STAGE_LABELS[stage].length).toBeGreaterThan(8)
  })

  it('are only accepted when known', () => {
    expect(normalizeStage('RETRIEVING')).toBe('RETRIEVING')
    expect(normalizeStage('retrieving')).toBeNull()
    expect(normalizeStage('THINKING')).toBeNull()
    expect(normalizeStage(undefined)).toBeNull()
    expect(normalizeStage(7)).toBeNull()
  })
})

describe('progressLabel', () => {
  it('prefers the stage the backend reported', () => {
    expect(progressLabel({ status: 'PROCESSING', stage: 'SEARCHING_WEB', text: 'apa saja' })).toBe(STAGE_LABELS.SEARCHING_WEB)
  })

  it('says the request is being connected while nothing has started', () => {
    expect(progressLabel({ status: 'PENDING', stage: null, text: null })).toBe(CONNECTING_LABEL)
  })

  it('falls back to the text of an older writer, then to a plain working label', () => {
    expect(progressLabel({ status: 'PROCESSING', stage: null, text: ' Mencari referensi… ' })).toBe('Mencari referensi…')
    expect(progressLabel({ status: 'PROCESSING', stage: null, text: '  ' })).toBe(WORKING_LABEL)
  })

  it('ignores an unknown stage instead of printing it', () => {
    expect(progressLabel({ status: 'PROCESSING', stage: 'THINKING', text: null })).toBe(WORKING_LABEL)
  })
})

describe('isStreaming', () => {
  it('is true only while words are arriving for a message still in progress', () => {
    expect(isStreaming({ status: 'PROCESSING', stage: 'WRITING', text: 'Debit adalah' })).toBe(true)
    expect(isStreaming({ status: 'PROCESSING', stage: 'WRITING', text: '   ' })).toBe(false)
    expect(isStreaming({ status: 'PROCESSING', stage: 'COMPOSING', text: 'Menyusun jawaban…' })).toBe(false)
    expect(isStreaming({ status: 'COMPLETED', stage: 'WRITING', text: 'Selesai.' })).toBe(false)
    expect(isStreaming({ status: 'FAILED', stage: 'WRITING', text: 'Gagal' })).toBe(false)
  })
})

describe('skeletonKind', () => {
  it('shows a list only while a quiz is being made', () => {
    expect(skeletonKind('GENERATING_QUIZ')).toBe('list')
    expect(skeletonKind('COMPOSING')).toBe('text')
    expect(skeletonKind(null)).toBe('text')
  })
})

describe('internalHref', () => {
  it('links a course section and nothing else', () => {
    expect(internalHref({ refType: 'SUBTOPIC', refId: 'abc-123' })).toBe('/my-learning/sub-topics/abc-123')
    expect(internalHref({ refType: 'TOPIC', refId: 'abc-123' })).toBeNull()
    expect(internalHref({ refType: 'RESOURCE', refId: 'abc-123' })).toBeNull()
    expect(internalHref({ refType: 'SUBTOPIC' })).toBeNull()
  })

  it('refuses an id that could change the path', () => {
    expect(internalHref({ refType: 'SUBTOPIC', refId: '../admin' })).toBeNull()
    expect(internalHref({ refType: 'SUBTOPIC', refId: 'a/b' })).toBeNull()
    expect(internalHref({ refType: 'SUBTOPIC', refId: 'x?y=1' })).toBeNull()
  })
})

describe('lacksSources', () => {
  const answer = 'Perusahaan jasa menjual layanan, sedangkan perusahaan dagang menjual barang yang dibeli lebih dulu.'
  const base = { role: 'ASSISTANT', status: 'COMPLETED', text: answer, citations: [], actions: [] }

  it('flags a finished, substantial answer with nothing cited', () => {
    expect(lacksSources(base)).toBe(true)
    expect(NO_SOURCE_NOTE).toMatch(/tidak ada sumber/i)
  })

  it('stays quiet when a source is cited', () => {
    expect(lacksSources({ ...base, citations: [{ index: 1, kind: 'MATERIAL', title: 'Materi' }] })).toBe(false)
  })

  it('stays quiet for short replies, learner messages and unfinished messages', () => {
    expect(lacksSources({ ...base, text: 'Siap, aku bantu.' })).toBe(false)
    expect(lacksSources({ ...base, role: 'USER' })).toBe(false)
    expect(lacksSources({ ...base, status: 'PROCESSING' })).toBe(false)
    expect(lacksSources({ ...base, status: 'FAILED' })).toBe(false)
  })

  it('stays quiet for a message that does not answer a learner question', () => {
    expect(lacksSources(base, false)).toBe(false)
    expect(lacksSources(base, true)).toBe(true)
  })

  it('stays quiet for the result of an action', () => {
    expect(lacksSources({ ...base, actions: [{ type: 'OPEN_QUIZ', quizId: 'q-1' }] })).toBe(false)
    expect(lacksSources({ ...base, actions: [{ type: 'OPEN_MATERIAL' }] })).toBe(false)
  })

  it('ignores malformed citations the way the list does', () => {
    expect(lacksSources({ ...base, citations: [{ index: 'x', kind: 'MATERIAL', title: 'Materi' }] })).toBe(true)
  })
})
