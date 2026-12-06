import type { DesktopSettingId } from '@/stores/desktop-settings-ui-store'
import type { PoemGenerationParams } from '@/types/poem'
import type { ParameterUnsetState } from '@/config/poem-param-dependencies'
import { getLockedParameterUnset } from '@/config/poem-param-dependencies'
import { DEFAULT_TEMPERATURE } from '@/config/poem-param-temperature'
import { buildGenerationParams } from '@/services/poem-generation-params'
import authorCollections from '@/data/author-collections.json'

const formLabels = {
  haiku: 'Haiku',
  limerik: 'Limerik',
  sonet: 'Sonet'
} as const

const metrumLabels = {
  daktyl: 'Daktyl',
  jamb: 'Jamb',
  trochej: 'Trochej',
  volný: 'Volný verš'
} as const

export function getSettingValues(
  id: DesktopSettingId,
  params: PoemGenerationParams,
  unsetState: ParameterUnsetState,
  authorLabel?: string,
  collectionId?: string | null,
  modelLabel?: string,
  mobile = false,
): string[] {
  const unset = { ...unsetState, ...getLockedParameterUnset(params, unsetState) }
  const active = buildGenerationParams(params, unset, collectionId)
  switch (id) {
    case 'author-style': {
      const values: string[] = []

      if (!unset.authorStyleId && authorLabel && (!mobile || active.authorStyleId)) {
        values.push(authorLabel)
      }

      if (!unset.collectionId && collectionId && (!mobile || active.collectionId)) {
        const collection = authorCollections.find(
          (item) => item.id === collectionId,
        )

        if (collection) {
          values.push(collection.label)
        }
      }

      return values.filter((value): value is string => Boolean(value))
    }

    case 'title-motifs': {
      const values = [
        !unset.title ? params.title?.trim() : undefined,

        !unset.motifs
          ? params.motifs
              ?.map((motif) => motif.trim())
              .filter(Boolean)
              .join(', ')
          : undefined,

        !unset.mood ? params.mood : undefined,
      ].filter(Boolean)

      return values.filter((value): value is string => Boolean(value))
    }

    case 'form':
      return !unset.form && params.form
        ? [formLabels[params.form]]
        : []

    case 'verse-count': {
      const values: string[] = []

      if (
        !unset.verseCount &&
        typeof params.verseCount === 'number'
      ) {
        values.push(mobile ? `${params.verseCount} ${params.verseCount === 1 ? 'verš' : params.verseCount >= 2 && params.verseCount <= 4 ? 'verše' : 'veršů'}` : `Verše: ${params.verseCount}`)
      }

      if (
        !unset.maxStrophes &&
        typeof params.maxStrophes === 'number'
      ) {
        values.push(mobile ? `Maximálně ${params.maxStrophes} ${params.maxStrophes === 1 ? 'sloka' : params.maxStrophes >= 2 && params.maxStrophes <= 4 ? 'sloky' : 'slok'}` : `Max. slok: ${params.maxStrophes}`)
      }

      return values.filter((value): value is string => Boolean(value))
    }

    case 'first-verse-length':
      return (
        !unset.firstVerseLength &&
        typeof params.firstVerseLength === 'number'
      )
        ? [mobile ? `${params.firstVerseLength} ${params.firstVerseLength === 1 ? 'slabika' : params.firstVerseLength >= 2 && params.firstVerseLength <= 4 ? 'slabiky' : 'slabik'}` : `Slabiky: ${params.firstVerseLength}`]
        : []

    case 'rhyme-scheme':
      return !unset.rhymeScheme && params.rhymeScheme
        ? [params.rhymeScheme]
        : []

    case 'metrum':
      return !unset.metrum && params.metrum
        ? [metrumLabels[params.metrum]]
        : []

    case 'temperature': {
      const values: string[] = []

      values.push(modelLabel ?? 'Načítání modelů…')
      values.push(`Temperature: ${(mobile ? active.temperature ?? DEFAULT_TEMPERATURE : params.temperature ?? DEFAULT_TEMPERATURE).toFixed(1)}`)

      return values.filter((value): value is string => Boolean(value))
    }
  }
}
