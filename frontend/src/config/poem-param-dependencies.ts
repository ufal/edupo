import type { PoemGenerationParams } from '@/types/poem'
import { isValidVerseCount } from '@/config/poem-param-verse-count'

export type ParameterUnsetState = Partial<
  Record<keyof PoemGenerationParams | 'collectionId', boolean>
>

export function getParameterAvailability(
  params: PoemGenerationParams,
  unset?: ParameterUnsetState,
) {
  const form = unset?.form ? undefined : params.form
  const hasVerseCount =
    !unset?.verseCount &&
    typeof params.verseCount === 'number' &&
    isValidVerseCount(params.verseCount)

  return {
    verseCount: !form,
    maxStrophes: !form,
    firstVerseLength: form !== 'haiku',
    rhymeScheme: !form && hasVerseCount,
  }
}

export function getLockedParameterUnset(
  params: PoemGenerationParams,
  unset?: ParameterUnsetState,
): ParameterUnsetState {
  const availability = getParameterAvailability(params, unset)
  return {
    ...(!availability.verseCount ? { verseCount: true } : {}),
    ...(!availability.maxStrophes ? { maxStrophes: true } : {}),
    ...(!availability.firstVerseLength ? { firstVerseLength: true } : {}),
    ...(!availability.rhymeScheme ? { rhymeScheme: true } : {}),
  }
}
