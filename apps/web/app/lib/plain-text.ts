const FENCE = /```[\s\S]*?```/g
const IMAGE_OR_LINK = /!?\[([^\]]*)\]\([^)]*\)/g
const INLINE_CODE = /`([^`]*)`/g
const BLOCKQUOTE = /(^|\n)\s*>\s?/g
const RULE = /(^|\s)(?:-{3,}|\*{3,}|_{3,})(?=\s|$)/g
const HEADING = /(^|\s)#{1,6}\s+/g
const STRONG = /(\*\*|__)(.+?)\1/g
const EMPHASIS = /(^|[\s(])[*_]([^*_\n]+?)[*_](?=[\s.,;:!?)]|$)/g
const NUMBERED = /(^|[.!?:]\s)\d{1,2}[.)]\s+(?=\S)/g
const BULLET = /(^|[.!?:)]\s|\n)\s*[-*+]\s+(?=\S)/g
const DASH_LIST = /\s[-*+]\s+(?=[A-Z])/g
const LEFTOVER = /\*{1,3}|_{2,}|`/g

export function plainText(value: string | null | undefined, max?: number): string {
  let text = (value ?? '').replace(FENCE, ' ').replace(IMAGE_OR_LINK, '$1').replace(INLINE_CODE, '$1')
  text = text.replace(BLOCKQUOTE, '$1').replace(RULE, ' ').replace(HEADING, '$1')
  text = text.replace(STRONG, '$2').replace(EMPHASIS, '$1$2')
  text = text.replace(NUMBERED, '$1').replace(BULLET, '$1').replace(DASH_LIST, ' ')
  text = text.replace(LEFTOVER, '').replace(/\s+/g, ' ').trim()
  if (max === undefined || text.length <= max) return text
  const cut = text.slice(0, max)
  const whole = /\s/.test(text[max] ?? ' ') || !cut.includes(' ') ? cut : cut.slice(0, cut.lastIndexOf(' '))
  return `${whole.trimEnd()}…`
}
