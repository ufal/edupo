
'use client'

import { usePoemStore } from '@/stores/poem-store'
import { SmartWrappedVerseText } from '@/components/ui/smart-wrapped-verse-text'
import {
  getPoemLines,
  PoemCardActions,
  PoemEmptyState,
} from './poem-view-utils'
import { PoemHeader } from './poem-header'
import {
  PoemVerseRow,
  POEM_VERSES_CLASS,
  READING_VERSE_CONTENT_CLASS,
} from './poem-verse-row'

export function PoemReadingView() {
  const poem = usePoemStore((state) => state.poem)
  const lines = getPoemLines(poem)

  if (!poem) return <PoemEmptyState />

  return (
    <div className="flex min-w-0 grow flex-col max-desktop:min-h-0">
      <div className="min-w-0 max-desktop:min-h-0 max-desktop:flex-1 max-desktop:overflow-y-auto max-desktop:overscroll-contain">
      <PoemHeader poem={poem} mobileReading />

      <div className={`${POEM_VERSES_CLASS} max-desktop:mt-6`}>
        {lines.map((line) => (
          <PoemVerseRow
            key={line.id}
            stanzaStart={line.stanzaStart}
            mobileReading
          >
            <div
              className={`${READING_VERSE_CONTENT_CLASS} bg-grey-50 text-grey-700`}
            >
              {line.text.trim() ? (
                <>
                  <div className="w-full break-words desktop:hidden">{line.text}</div>
                  <div className="hidden desktop:block">
                    <SmartWrappedVerseText text={line.text} className="w-full" />
                  </div>
                </>
              ) : (
                <span
                  aria-label="Prázdný verš"
                  className="block w-full"
                />
              )}
            </div>
          </PoemVerseRow>
        ))}
      </div>

      </div>

      <PoemCardActions mobileReading />
    </div>
  )
}
