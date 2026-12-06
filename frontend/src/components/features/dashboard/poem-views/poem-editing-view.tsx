'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

import { usePoemStore } from '@/stores/poem-store'
import { AppIcon } from '@/components/icons/app-icon'
import { SmartWrappedVerseText } from '@/components/ui/smart-wrapped-verse-text'

import {
  getPoemLines,
  PoemCardActions,
  PoemEmptyState,
} from './poem-view-utils'
import { PoemHeader } from './poem-header'

import {
  POEM_VERSES_CLASS,
  POEM_VERSE_CONTENT_CLASS,
} from './poem-verse-row'

import {
  DndContext,
  closestCenter,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'

import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'

import { CSS } from '@dnd-kit/utilities'

import type { ReactNode } from 'react'

import { MAX_POEM_LINES } from '@/stores/poem-store'

type SortableVerseRowProps = {
  id: string
  stanzaStart?: boolean
  disabled?: boolean
  left: ReactNode
  right: ReactNode
  children: ReactNode
}

function SortableVerseRow({
  id,
  stanzaStart,
  disabled = false,
  left,
  right,
  children,
}: SortableVerseRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    disabled,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    position: 'relative' as const,
    zIndex: isDragging ? 10 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={
        isDragging
          ? 'relative z-10 opacity-70'
          : 'relative'
      }
    >
      <div className={[
        'grid min-w-0 grid-cols-[18px_minmax(0,1fr)_28px_28px] items-start gap-x-2 desktop:flex desktop:gap-2',
        stanzaStart ? 'mt-[22px] desktop:mt-[14px]' : '',
      ].join(' ')}>
            <button
              ref={setActivatorNodeRef}
              type="button"
              aria-label="Přesunout verš"
              title="Přesunout verš"
              disabled={disabled}
              {...attributes}
              {...listeners}
              className={[
                'col-start-1 row-start-1 grid h-11 w-[18px] shrink-0 place-items-center desktop:size-8',
                'rounded-xl text-zinc-700 desktop:bg-grey-50',
                'cursor-grab active:cursor-grabbing',
                'touch-none',
                'disabled:cursor-not-allowed',
                'focus-visible:outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-yellow-300',
              ].join(' ')}
            >
              <AppIcon
                name="gripVertical"
                size={18}
              />
            </button>

        <div className="col-start-3 row-start-1 flex flex-col items-start gap-1 desktop:order-1 desktop:flex-row desktop:gap-2">
          {left}
        </div>
        <div className="col-start-2 row-start-1 min-w-0 flex-1 desktop:order-2">
          {children}
        </div>
        <div className="col-start-4 row-start-1 flex shrink-0 items-start desktop:order-3">
          {right}
        </div>
      </div>
    </div>
  )
}

export function PoemEditingView() {
  const router = useRouter()

  const poem = usePoemStore((state) => state.poem)
  const regeneratePoemLine = usePoemStore(
    (state) => state.regeneratePoemLine,
  )
  const updatePoemLine = usePoemStore(
    (state) => state.updatePoemLine,
  )
  const removePoemLine = usePoemStore(
    (state) => state.removePoemLine,
  )
  const restorePoemLine = usePoemStore(
    (state) => state.restorePoemLine,
  )
  const movePoemLine = usePoemStore(
    (state) => state.movePoemLine,
  )
  const addPoemLine = usePoemStore(
    (state) => state.addPoemLine,
  )

  const lines = getPoemLines(poem)

  const [activeLineId, setActiveLineId] = useState<
    string | null
  >(null)


  const [regeneratingLineId, setRegeneratingLineId] =
    useState<string | null>(null)

  const regenerationInProgressRef = useRef(false)

  const textareaRefs = useRef<
    Record<string, HTMLTextAreaElement | null>
  >({})

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event

    if (!over || active.id === over.id) return

    if (regenerationInProgressRef.current) return

    setActiveLineId(null)

    movePoemLine(
      String(active.id),
      String(over.id),
    )
  }

  useEffect(() => {
    if (!activeLineId) return

    const textarea = textareaRefs.current[activeLineId]

    if (textarea) {
      textarea.focus()
      textarea.setSelectionRange(
        textarea.value.length,
        textarea.value.length,
      )
    }
  }, [activeLineId])

  useEffect(() => {
    if (!activeLineId) return
    const textarea = textareaRefs.current[activeLineId]
    if (!textarea) return

    const resize = () => {
      textarea.style.height = ''
      if (window.matchMedia('(max-width: 1023px)').matches && !window.CSS.supports('field-sizing', 'content')) {
        textarea.style.height = 'auto'
        textarea.style.height = `${Math.max(60, textarea.scrollHeight + 2)}px`
      }
    }

    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [activeLineId, poem])

  if (!poem) return <PoemEmptyState />

  function commitLine(lineId: string, text: string) {
    updatePoemLine(lineId, text.trim())
    setActiveLineId(null)
  }

  function handleAddLine() {
    if (regenerationInProgressRef.current) return

    const newLineId = addPoemLine()

    if (newLineId) {
      setActiveLineId(newLineId)
    }
  }

  function handleRemoveLine(lineId: string) {
    removePoemLine(lineId)

    if (activeLineId === lineId) {
      setActiveLineId(null)
    }
  }

  function handleRestoreLine(lineId: string) {
    restorePoemLine(lineId)
    setActiveLineId(null)
  }

  async function handleRegenerateLine(lineId: string) {
    if (regenerationInProgressRef.current) return

    regenerationInProgressRef.current = true
    setRegeneratingLineId(lineId)
    setActiveLineId(null)

    try {
      const regeneratedPoem =
        await regeneratePoemLine(lineId)

      const base =
        process.env.NEXT_PUBLIC_LINK_BASE || '/'

      router.replace(
        `${base}dashboard?poemId=${encodeURIComponent(
          regeneratedPoem.id,
        )}&viewMode=editing`,
      )
    } catch (error) {
      console.error(error)

      toast.error(
        'Nepodařilo se navrhnout úpravu verše. Zkuste to prosím znovu.',
      )
    } finally {
      regenerationInProgressRef.current = false
      setRegeneratingLineId(null)
    }
  }

  const buttonCls =
    'grid size-7 shrink-0 place-items-center rounded-[10px] desktop:size-8 desktop:rounded-xl cursor-pointer disabled:cursor-not-allowed'

  const editingContentClass = `${POEM_VERSE_CONTENT_CLASS} max-desktop:min-h-[60px] max-desktop:px-[10px] max-desktop:py-[5px] max-desktop:!text-[14px] max-desktop:!leading-5`

  return (
    <div className="flex w-full min-w-0 grow flex-col max-desktop:min-h-0">
      <div className="min-w-0 max-desktop:min-h-0 max-desktop:flex-1 max-desktop:overflow-y-auto max-desktop:overscroll-contain">
      <PoemHeader poem={poem} mobileReading />


      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={lines.map((line) => line.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className={`${POEM_VERSES_CLASS} max-desktop:mt-6 max-desktop:gap-4`}>
            {lines.map((line) => {

              const isActive = activeLineId === line.id
              const isRegenerating = regeneratingLineId === line.id
              const isAnyRegenerating = regeneratingLineId !== null

              const isModified =
                line.originalText !== undefined &&
                line.originalText !== line.text

              return (
                <SortableVerseRow
                  key={line.id}
                  id={line.id}
                  stanzaStart={line.stanzaStart}
                  disabled={isAnyRegenerating}
                  left={
                    <>
                      <button
                        type="button"
                        aria-label="Upravit verš"
                        aria-pressed={isActive}
                        onClick={() =>
                          setActiveLineId(line.id)
                        }
                        disabled={isAnyRegenerating}
                        className={[
                          buttonCls,
                          isActive
                            ? 'bg-teal-100 text-teal-700'
                            : 'bg-grey-50 text-zinc-700',
                        ].join(' ')}
                      >
                        <AppIcon name="pencil" size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Vymazat obsah verše"
                        title="Vymazat obsah verše"
                        onClick={() =>
                          handleRemoveLine(line.id)
                        }
                        disabled={isAnyRegenerating}
                        className={`${buttonCls} bg-grey-50 text-zinc-700`}
                      >
                        <AppIcon name="trash" size={16} />
                      </button>
                      {isModified && (
                        <button
                          type="button"
                          aria-label="Obnovit původní verš"
                          title="Obnovit původní verš"
                          onClick={() =>
                            handleRestoreLine(line.id)
                          }
                          disabled={isAnyRegenerating}
                          className={`${buttonCls} bg-grey-50 text-zinc-700`}
                        >
                          <AppIcon name="undo" size={16} />
                        </button>
                      )}
                    </>
                  }

                  right={
                    <button
                      type="button"
                      aria-label={
                        isRegenerating
                          ? 'Probíhá regenerování verše'
                          : 'Navrhnout úpravu verše'
                      }
                      aria-busy={isRegenerating}
                      disabled={
                        !line.text.trim() || isAnyRegenerating
                      }
                      title={
                        isRegenerating
                          ? 'Verš se právě regeneruje…'
                          : line.text.trim()
                            ? 'Navrhnout úpravu verše'
                            : 'Prázdný verš nelze regenerovat'
                      }
                      onClick={() =>
                        void handleRegenerateLine(line.id)
                      }
                      className={[
                        buttonCls,
                        isRegenerating
                          ? 'bg-purple-400 text-white'
                          : 'bg-yellow-300 text-zinc-900 desktop:bg-yellow-400',
                        'disabled:cursor-not-allowed',
                        !isRegenerating
                          ? 'disabled:opacity-40'
                          : '',
                      ].join(' ')}
                    >
                      <AppIcon name="starsBold" size={18} />
                    </button>
                  }
                >
                <div className="min-w-0 flex-1">
                  {isRegenerating ? (
                    <div
                      role="status"
                      aria-label="Probíhá regenerování verše"
                      className={[
                        editingContentClass,
                        'flex w-full items-center',
                        'bg-purple-100',
                      ].join(' ')}
                    >
                      <div
                        aria-hidden="true"
                        className="hidden h-3 w-[72%] animate-pulse rounded-full bg-purple-300 desktop:block"
                      />
                      <div aria-hidden="true" className="mobile-verse-shimmer h-11 w-full rounded-[10px] desktop:hidden" />
                    </div>
                  ) : isActive ? (
                    <textarea
                      ref={(element) => {
                        textareaRefs.current[line.id] = element
                      }}
                      value={line.text}
                      onChange={(event) => {
                        updatePoemLine(
                          line.id,
                          event.target.value,
                        )
                      }}
                      onBlur={(event) => {
                        commitLine(
                          line.id,
                          event.target.value,
                        )
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !event.shiftKey
                        ) {
                          event.preventDefault()

                          commitLine(
                            line.id,
                            event.currentTarget.value,
                          )
                        }
                      }}
                      rows={1}
                      className={`${editingContentClass} mobile-verse-textarea block w-full resize-none appearance-none bg-white text-zinc-700 outline-none border-zinc-300`}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLineId(line.id)
                      }
                      disabled={isAnyRegenerating}
                      className={`${editingContentClass} flex w-full items-center bg-zinc-100 text-left text-zinc-700 max-desktop:items-start`}
                    >
                      <div className="w-full break-words desktop:hidden">{line.text}</div>
                      <div className="hidden w-full desktop:block">
                        <SmartWrappedVerseText text={line.text} className="w-full" />
                      </div>
                    </button>
                  )}
                </div>
                </SortableVerseRow>
              )
            })}
          </div>
        </SortableContext>
      </DndContext>

      <div className="mt-6 flex w-full justify-center max-desktop:mt-3 max-desktop:pb-2">
        <button
          type="button"
          aria-label="Přidat verš"
          title="Přidat verš"
          onClick={handleAddLine}
          disabled={
            regeneratingLineId !== null ||
            lines.length >= MAX_POEM_LINES
          }
          className={[
            'grid size-7 place-items-center desktop:size-9',
            'rounded-[10px] bg-yellow-300 desktop:rounded-xl desktop:bg-yellow-400',
            'cursor-pointer text-zinc-900',
            'hover:bg-yellow-300',
            'disabled:cursor-not-allowed',
            'disabled:opacity-40',
            'focus-visible:outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-yellow-300',
          ].join(' ')}
        >
          <AppIcon
            name="plus"
            size={18}
          />
        </button>
      </div>

      </div>

      <PoemCardActions mobileReading />
    </div>
  )
}
