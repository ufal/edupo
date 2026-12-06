
'use client'

import { usePoemStore } from '@/stores/poem-store'
import { useUiStore } from '@/stores/ui-store'
import type { PoemLineGroup } from '@/types/poem'
import {
  getPoemLines,
  PoemCardActions,
  PoemEmptyState,
} from './poem-view-utils'
import { SmartWrappedVerseText } from '@/components/ui/smart-wrapped-verse-text'
import { PoemHeader } from './poem-header'
import {
  PoemVerseRow,
  POEM_VERSES_CLASS,
  READING_VERSE_CONTENT_CLASS,
} from './poem-verse-row'

const groupClasses: Record<
  'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'X',
  { badge: string; line: string }
> = {
  A: {
    badge: 'bg-purple-100 text-purple-700',
    line: 'bg-purple-100 text-grey-700',
  },
  B: {
    badge: 'bg-cyan-200 text-cyan-800',
    line: 'bg-cyan-200 text-grey-700',
  },
  C: {
    badge: 'bg-teal-100 text-teal-800',
    line: 'bg-teal-100 text-grey-700',
  },
  D: {
    badge: 'bg-orange-100 text-orange-800',
    line: 'bg-orange-100 text-grey-700',
  },
  E: {
    badge: 'bg-indigo-200 text-indigo-800',
    line: 'bg-indigo-200 text-grey-700',
  },
  F: {
    badge: 'bg-pink-200 text-pink-800',
    line: 'bg-pink-200 text-grey-700',
  },
  G: {
    badge: 'bg-lime-100 text-teal-800',
    line: 'bg-lime-100 text-grey-700',
  },
  X: {
    badge: 'bg-yellow-200 text-yellow-700',
    line: 'bg-yellow-100 text-grey-700',
  },
}

const rhymePalette = [
  groupClasses.A,
  groupClasses.B,
  groupClasses.C,
  groupClasses.D,
  groupClasses.E,
  groupClasses.F,
  groupClasses.G,
]

function getGroupClasses(group: PoemLineGroup) {
  if (group === 'X') return groupClasses.X

  return rhymePalette[(group.charCodeAt(0) - 65) % rhymePalette.length]
}

const pendingClasses = {
  badge: 'bg-grey-100 text-grey-500',
  line: 'bg-grey-50 text-grey-700',
}

export function PoemAnalysisView() {
  const poem = usePoemStore((state) => state.poem)
  const openOverlay = useUiStore((state) => state.openOverlay)
  const analysisStatus = usePoemStore(
    (state) => state.analysisStatus,
  )
  const analysisError = usePoemStore(
    (state) => state.analysisError,
  )

  const lines = getPoemLines(poem)

  if (!poem) return <PoemEmptyState />

  const hasMissingGroups = lines.some(
    (line) => !line.group,
  )

  return (
    <div className="flex w-full grow flex-col max-desktop:min-h-0">
      <div className="min-w-0 max-desktop:min-h-0 max-desktop:flex-1 max-desktop:overflow-y-auto max-desktop:overscroll-contain">
        <PoemHeader poem={poem} mobileReading />

        {analysisStatus === 'loading' &&
          hasMissingGroups && (
            <p className="mt-3 typo-detail text-grey-600">
              Analýza rýmového schématu se načítá…
            </p>
          )}

        {analysisStatus === 'error' &&
          hasMissingGroups && (
            <p className="mt-3 typo-detail text-grey-600">
              {analysisError ??
                'Analýzu rýmového schématu se nepodařilo načíst.'}
            </p>
          )}

        <div className={`${POEM_VERSES_CLASS} max-desktop:mt-6`}>
          {lines.map((line) => {
            const group = line.group
            const classes = group
              ? getGroupClasses(group)
              : pendingClasses

            return (
              <PoemVerseRow
                key={line.id}
                stanzaStart={line.stanzaStart}
                mobileReading
                left={
                  <span
                    className={[
                      'grid size-[26px] shrink-0 place-items-center rounded-[10px] desktop:size-8 desktop:rounded-xl',
                      'typo-detail font-semibold max-desktop:!text-[16px] max-desktop:!font-bold',
                      classes.badge,
                    ].join(' ')}
                    aria-label={
                      group
                        ? `Rýmová skupina ${group}`
                        : 'Rýmová skupina neurčena'
                    }
                  >
                    {group ?? '–'}
                  </span>
                }
              >
                <div
                  className={`${READING_VERSE_CONTENT_CLASS} ${classes.line}`}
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
            )
          })}
        </div>

        <div className="mt-[30px] flex justify-center pb-2 desktop:hidden">
          <button
            type="button"
            onClick={() => openOverlay('automatic-analysis')}
            className="cursor-pointer h-[38px] w-[204px] max-w-full rounded-full bg-yellow-300 px-3 typo-small text-grey-700"
          >
            Automatická analýza
          </button>
        </div>
      </div>

      <PoemCardActions mobileReading />
    </div>
  )
}
