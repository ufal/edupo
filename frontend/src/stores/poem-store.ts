import { create } from 'zustand'
import type {
  Poem,
  PoemGenerationParams,
  PoemLineGroup,
  PoemMode,
} from '@/types/poem'
import { getPoetrySampleById } from '@/services/poetry-samples-service'
import { mapPoemResponseToPoem } from '@/services/api/poem-response-mapper'
import {
  fetchAnalysisApi,
  fetchPoemApi,
  generatePoemApi,
  regeneratePoemLineApi,
  savePoemApi,
  sendLikeApi,
  fetchMotivesApi,
  fetchMoodApi,
} from '@/services/api/edupo-api'
import type { AnalysisResponse, GeneratePoemParams } from '@/types/edupo-api'
import { useModelsStore } from '@/stores/models-store'
import { useDesktopSettingsUiStore } from '@/stores/desktop-settings-ui-store'
import {
  findAvailableModel,
  getDefaultModel,
} from '@/config/poem-param-model'
import { getLockedParameterUnset } from '@/config/poem-param-dependencies'
import { buildGenerationParams } from '@/services/poem-generation-params'
import {
  parsePlaintextToLines,
  serializePoemLines,
  movePoemLine,
} from '@/utils/poem-lines'
import type { PoemLine } from '@/types/poem'

export const MAX_POEM_LINES = 10

type GenerationStatus = 'idle' | 'loading' | 'success' | 'error'
type AnalysisStatus = 'idle' | 'loading' | 'success' | 'error'

type SemanticAnalysis = {
  requestId: number
  poemId: string
  text: string
  motives: string[]
  mood: string | null
  motivesStatus: AnalysisStatus
  moodStatus: AnalysisStatus
}

const demoLines = [
  { id: 'line-1', text: 'Co zbývá mně, než volat: Všecko jest v Bohu a bez viny?', group: 'A' as const },
  { id: 'line-2', text: 'Jdu mlhavou, tmy spjatou cestou, za svědkem, jenž nevěří', group: 'A' as const },
  { id: 'line-3', text: 'si připjal k plášti rudý prapor, hřímáje v mé hlubiny:', group: 'B' as const },
  { id: 'line-4', text: 'Jak mohou dál jít bez křiku, bez hrozby, v klid a důvěry?', group: 'B' as const },
  { id: 'line-5', text: 'Je pravda, věk že minul, plný vzletu, síly', group: 'C' as const },
].map((line) => ({
  ...line,
  originalText: line.text,
}))

const demoPoem: Poem = {
  id: 'demo-poem-1',
  title: 'Nač ještě vzpomínat',
  text: demoLines.map((line) => line.text).join('\n'),
  originalText: demoLines.map((line) => line.text).join('\n'),
  lines: demoLines,
  createdAt: new Date().toISOString(),
  source: 'local',
}


function parseRhymeLetter(
  value: string | null | undefined,
): PoemLineGroup | undefined {
  if (typeof value !== 'string') return undefined

  const letter = value.trim().toUpperCase()

  return /^[A-Z]$/.test(letter)
    ? (letter as PoemLineGroup)
    : undefined
}

function applyAnalysisToPoem(
  poem: Poem,
  analysis: AnalysisResponse,
): Poem | null {
  const currentLines = poem.lines?.length
    ? poem.lines
    : parsePlaintextToLines(poem.text)

  const schemes = analysis.measures?.rhyme_scheme
  const stanzaCounts = analysis.measures?.verses_in_stanzas

  if (!Array.isArray(schemes) || !Array.isArray(stanzaCounts)) {
    return null
  }

  const groups = schemes.flat()

  if (
    groups.length !== currentLines.length ||
    schemes.length !== stanzaCounts.length ||
    schemes.some(
      (stanza, index) => stanza.length !== stanzaCounts[index],
    )
  ) {
    return null
  }

  // Ověříme také hranice slok, aby se rýmové skupiny
  // nepřiřadily k nesprávným veršům.
  let offset = 0

  for (
    let stanzaIndex = 0;
    stanzaIndex < stanzaCounts.length;
    stanzaIndex += 1
  ) {
    const count = stanzaCounts[stanzaIndex]

    if (!Number.isInteger(count) || count <= 0) {
      return null
    }

    if (
      stanzaIndex > 0 &&
      !currentLines[offset]?.stanzaStart
    ) {
      return null
    }

    for (let i = 1; i < count; i += 1) {
      if (currentLines[offset + i]?.stanzaStart) {
        return null
      }
    }

    offset += count
  }

  return {
    ...poem,
    lines: currentLines.map((line, index) => ({
      ...line,
      group: parseRhymeLetter(groups[index]),
    })),
  }
}

function getPoemLinesText(poem: Poem) {
  if (poem.lines?.length) {
    return poem.lines.map((line) => line.text)
  }

  return poem.text.split('\n')
}

function getLastEditedCharIndex(original: string, current: string) {
  if (original === current) return null

  let prefixLength = 0

  while (
    prefixLength < original.length &&
    prefixLength < current.length &&
    original[prefixLength] === current[prefixLength]
  ) {
    prefixLength += 1
  }

  let suffixLength = 0

  while (
    suffixLength < original.length - prefixLength &&
    suffixLength < current.length - prefixLength &&
    original[original.length - 1 - suffixLength] ===
      current[current.length - 1 - suffixLength]
  ) {
    suffixLength += 1
  }

  return Math.max(current.length - suffixLength - 1, prefixLength - 1)
}

function buildFirstWordsFromEditedPoem(poem: Poem) {
  if (!poem.originalText) return undefined

  const originalLines = parsePlaintextToLines(poem.originalText).map((line) => line.text)
  const currentLines = getPoemLinesText(poem)

  for (let lineIndex = currentLines.length - 1; lineIndex >= 0; lineIndex -= 1) {
    const originalLine = originalLines[lineIndex] ?? ''
    const currentLine = currentLines[lineIndex] ?? ''

    const boundaryIndex = getLastEditedCharIndex(originalLine, currentLine)

    if (boundaryIndex === null) continue

    return currentLines
      .slice(0, lineIndex + 1)
      .map((line, index) => {
        if (index < lineIndex) return line

        return line.slice(0, boundaryIndex + 1)
      })
      .join('\n')
  }

  return undefined
}

type GeneratePoemOptions = {
  respectDesktopUnset?: boolean
}

type PoemState = {
  poem: Poem | null
  params: PoemGenerationParams
  status: GenerationStatus
  error: string | null
  analysisStatus: AnalysisStatus
  analysisError: string | null
  analysisResult: AnalysisResponse | null
  semanticAnalysis: SemanticAnalysis | null
  mode: PoemMode
  selectedAuthorStyleId: string | null
  likedPoemIds: Record<string, true>
  likingPoemIds: Record<string, true>

  likePoem: (poemId: string) => Promise<void>
  setPoem: (poem: Poem) => void
  mobileUnset: Partial<Record<keyof PoemGenerationParams, boolean>>
  setMobileUnset: (param: keyof PoemGenerationParams, unset: boolean) => void
  setParams: (params: PoemGenerationParams) => void
  updateParams: (params: Partial<PoemGenerationParams>) => void
  setStatus: (status: GenerationStatus) => void
  setError: (error: string | null) => void
  setMode: (mode: PoemMode) => void
  resetPoem: () => void
  loadPoemById: (poemId: string) => Promise<Poem>
  loadPoemAnalysis: (poemId: string) => Promise<void>
  generatePoem: (options?: GeneratePoemOptions) => Promise<Poem>
  regeneratePoemLine: (lineId: string) => Promise<Poem>
  updatePoemLine: (lineId: string, text: string) => void
  addPoemLine: () => string | null
  removePoemLine: (lineId: string) => void
  movePoemLine: (
    sourceId: string,
    targetId: string,
  ) => void
  restorePoemLine: (lineId: string) => void
  generateDemoPoem: () => Promise<void>
  loadPoetrySample: (id: string) => Promise<void>
  setSelectedAuthorStyleId: (authorStyleId: string) => void
  ensurePoemSaved: () => Promise<string>
  preparePoemAnalysis: () => Promise<void>
  loadSemanticAnalysis: (poemId: string) => Promise<void>
}

let pendingPoemSave: Promise<string> | null = null

let analysisRequestSequence = 0

let semanticAnalysisRequestSequence = 0

function needsPoemSave(poem: Poem): boolean {
  return (
    poem.source !== 'backend' ||
    poem.originalText === undefined ||
    poem.text !== poem.originalText
  )
}

function syncPoemIdInUrl(poemId: string): void {
  if (typeof window === 'undefined') return

  const url = new URL(window.location.href)

  if (url.searchParams.get('poemId') === poemId) {
    return
  }

  url.searchParams.set('poemId', poemId)

  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`,
  )
}

export const usePoemStore = create<PoemState>((set, get) => ({
  poem: null,
  params: {},
  mobileUnset: {},
  setMobileUnset: (param, unset) => set((state) => {
    const next = { ...state.mobileUnset, [param]: unset }
    return { mobileUnset: { ...next, ...getLockedParameterUnset(state.params, next) } }
  }),
  status: 'idle',
  error: null,
  analysisStatus: 'idle',
  semanticAnalysis: null,
  analysisError: null,
  analysisResult: null,
  mode: 'reading',
  selectedAuthorStyleId: null,
  likedPoemIds: {},
  likingPoemIds: {},

  likePoem: async (poemId) => {
    const state = get()

    if (state.likedPoemIds[poemId] || state.likingPoemIds[poemId]) {
      return
    }

    set((state) => ({
      likingPoemIds: {
        ...state.likingPoemIds,
        [poemId]: true,
      },
    }))

    try {
      await sendLikeApi(poemId)

      set((state) => {
        const { [poemId]: _removed, ...restLikingPoemIds } = state.likingPoemIds

        return {
          likedPoemIds: {
            ...state.likedPoemIds,
            [poemId]: true,
          },
          likingPoemIds: restLikingPoemIds,
        }
      })
    } catch (error) {
      console.error(error)

      set((state) => {
        const { [poemId]: _removed, ...restLikingPoemIds } = state.likingPoemIds

        return {
          likingPoemIds: restLikingPoemIds,
        }
      })
    }
  },

  setPoem: (poem) =>
    set({
      poem,
      status: 'success',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    }),

  setParams: (params) => set({ params }),

  updateParams: (params) => {
    set((state) => ({ params: { ...state.params, ...params } }))
    useDesktopSettingsUiStore.getState().applyDependencyLocks(get().params)
  },

  setStatus: (status) => set({ status }),

  setError: (error) =>
    set({
      error,
      status: error ? 'error' : 'idle',
    }),
  
  setMode: (mode) => {
    set({ mode })

    if (mode === 'analysis' && get().poem) {
      void get().preparePoemAnalysis()
    }
  },

  resetPoem: () =>
    set({
      poem: null,
      status: 'idle',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    }),

  preparePoemAnalysis: async () => {
    if (get().status === 'loading') return

    try {
      const poemId = await get().ensurePoemSaved()

      const state = get()

      // Uživatel mezitím mohl přepnout jinam.
      if (
        state.mode !== 'analysis' ||
        state.poem?.id !== poemId ||
        state.status === 'loading'
      ) {
        return
      }

      // Sémantickou analýzu spustíme nezávisle
      // na formální analýze.
      void get().loadSemanticAnalysis(poemId)

      // Pokud už máme platnou formální analýzu,
      // nemusíme ji stahovat znovu.
      if (
        state.analysisStatus === 'success' &&
        state.analysisResult !== null &&
        !needsPoemSave(state.poem)
      ) {
        return
      }

      await get().loadPoemAnalysis(poemId)
    } catch (error) {
      console.error(error)

      if (get().mode !== 'analysis') return

      set({
        analysisStatus: 'error',
        analysisResult: null,
        analysisError:
          'Nepodařilo se uložit báseň pro analýzu.',
      })
    }
  },

  ensurePoemSaved: async () => {
    const poem = get().poem

    if (!poem) {
      throw new Error('No poem is loaded.')
    }

    if (!needsPoemSave(poem)) {
      syncPoemIdInUrl(poem.id)
      return poem.id
    }

    // Pokud ukládání už běží, počkáme na něj.
    // Pak znovu ověříme aktuální podobu básně.
    if (pendingPoemSave) {
      await pendingPoemSave
      return get().ensurePoemSaved()
    }

    const snapshot = {
      id: poem.id,
      author: poem.authorName,
      title: poem.title,
      text: poem.text,
    }

    const savePromise = savePoemApi({
      author: snapshot.author,
      title: snapshot.title,
      text: snapshot.text,
    })

    pendingPoemSave = savePromise

    try {
      const savedId = await savePromise

      set((state) => {
        const current = state.poem

        // Během ukládání mohla být načtena jiná báseň.
        if (
          !current ||
          current.id !== snapshot.id ||
          current.title !== snapshot.title ||
          current.authorName !== snapshot.author
        ) {
          return state
        }

        return {
          poem: {
            ...current,
            id: savedId,
            source: 'backend',
            // Uložený je snapshot, nikoli nutně
            // nejnovější pracovní text.
            originalText: snapshot.text,
          },
          analysisResult: null,
          analysisStatus: 'idle',
          semanticAnalysis: null,
          analysisError: null,
        }
      })
    } finally {
      if (pendingPoemSave === savePromise) {
        pendingPoemSave = null
      }
    }

    // Pokud uživatel mezitím dál editoval,
    // uložíme i novější pracovní podobu.
    return get().ensurePoemSaved()
  },

  loadPoemById: async (poemId: string) => {
    set({
      status: 'loading',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    })

    try {
      const response = await fetchPoemApi(poemId)
      const poem = mapPoemResponseToPoem(response)

      set({
        poem,
        status: 'success',
        error: null,
      })

      void get().loadPoemAnalysis(poem.id)

      if (get().mode === 'analysis') {
        void get().loadSemanticAnalysis(poem.id)
      }

      return poem
    } catch (error) {
      console.error(error)

      set({
        status: 'error',
        error: 'Nepodařilo se načíst báseň.',
      })

      throw error
    }
  },

  loadPoemAnalysis: async (poemId: string) => {
    const requestedPoem = get().poem

    if (
      !requestedPoem ||
      requestedPoem.id !== poemId ||
      needsPoemSave(requestedPoem)
    ) {
      return
    }

    const requestSequence = ++analysisRequestSequence

    set({
      analysisStatus: 'loading',
      analysisError: null,
      analysisResult: null,
    })

    try {
      const analysis = await fetchAnalysisApi(poemId)

      set((state) => {
        // Výsledek staršího požadavku ignorujeme.
        // Kontrolujeme i to, že se báseň mezitím nezměnila.
        if (
          requestSequence !== analysisRequestSequence ||
          state.poem !== requestedPoem ||
          state.poem.id !== poemId ||
          needsPoemSave(state.poem)
        ) {
          return state
        }

        const analyzedPoem = applyAnalysisToPoem(
          state.poem,
          analysis,
        )

        if (!analyzedPoem) {
          return {
            analysisResult: null,
            analysisStatus: 'error',
            analysisError:
              'Rýmové schéma neodpovídá struktuře básně.',
          }
        }

        return {
          poem: analyzedPoem,
          analysisResult: analysis,
          analysisStatus: 'success',
          analysisError: null,
        }
      })
    } catch (error) {
      console.error(error)

      set((state) => {
        if (
          requestSequence !== analysisRequestSequence ||
          state.poem !== requestedPoem
        ) {
          return state
        }

        return {
          analysisResult: null,
          analysisStatus: 'error',
          analysisError:
            'Nepodařilo se načíst analýzu básně.',
        }
      })
    }
  },

  loadSemanticAnalysis: async (poemId: string) => {
    const state = get()
    const poem = state.poem

    if (
      !poem ||
      poem.id !== poemId ||
      needsPoemSave(poem) ||
      state.status === 'loading'
    ) {
      return
    }

    const poemText = poem.text

    const previous = state.semanticAnalysis

    const isSamePoem =
      previous !== null &&
      previous.poemId === poemId &&
      previous.text === poemText

    // Pokud už požadavky běží, nespouštíme je znovu.
    if (
      isSamePoem &&
      (
        previous.motivesStatus === 'loading' ||
        previous.moodStatus === 'loading'
      )
    ) {
      return
    }

    // Úspěšně získané výsledky nemusíme stahovat znovu.
    const loadMotives =
      !isSamePoem ||
      previous.motivesStatus !== 'success'

    const loadMood =
      !isSamePoem ||
      previous.moodStatus !== 'success'

    if (!loadMotives && !loadMood) return

    const requestId = ++semanticAnalysisRequestSequence

    set({
      semanticAnalysis: {
        requestId,
        poemId,
        text: poemText,

        motives: isSamePoem
          ? previous.motives
          : [],

        mood: isSamePoem
          ? previous.mood
          : null,

        motivesStatus: loadMotives
          ? 'loading'
          : 'success',

        moodStatus: loadMood
          ? 'loading'
          : 'success',
      },
    })

    function updateResult(
      patch: Partial<SemanticAnalysis>,
    ) {
      set((currentState) => {
        const current = currentState.semanticAnalysis
        const currentPoem = currentState.poem

        // Ignorujeme výsledky starších požadavků
        // nebo výsledky pro mezitím změněnou báseň.
        if (
          !current ||
          current.requestId !== requestId ||
          !currentPoem ||
          currentPoem.id !== poemId ||
          currentPoem.text !== poemText ||
          needsPoemSave(currentPoem)
        ) {
          return currentState
        }

        return {
          semanticAnalysis: {
            ...current,
            ...patch,
          },
        }
      })
    }

    const tasks: Promise<void>[] = []

    if (loadMotives) {
      tasks.push(
        fetchMotivesApi(poemId)
          .then((response) => {
            updateResult({
              motives: response.motives,
              motivesStatus: 'success',
            })
          })
          .catch((error) => {
            console.error(error)

            updateResult({
              motives: [],
              motivesStatus: 'error',
            })
          }),
      )
    }

    if (loadMood) {
      tasks.push(
        fetchMoodApi(poemId)
          .then((response) => {
            updateResult({
              mood: response.mood,
              moodStatus: 'success',
            })
          })
          .catch((error) => {
            console.error(error)

            updateResult({
              mood: null,
              moodStatus: 'error',
            })
          }),
      )
    }

    await Promise.all(tasks)
  },

  generatePoem: async ({
    respectDesktopUnset = false,
  }: GeneratePoemOptions = {}) => {
    set({
      status: 'loading',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null,
    })

    // Zachytíme parametry a přepínače při zahájení generování.
    const params = get().params

    const unset = respectDesktopUnset
      ? { ...useDesktopSettingsUiStore.getState().unset }
      : get().mobileUnset

    const currentPoem = get().poem

    const firstWords = currentPoem
      ? buildFirstWordsFromEditedPoem(currentPoem)
      : undefined

    const selectedCollectionId =
      useDesktopSettingsUiStore.getState().selectedCollectionId

    const generationParams: GeneratePoemParams =
      buildGenerationParams(
        params,
        unset,
        respectDesktopUnset ? selectedCollectionId : undefined,
      )

    // Dosavadní chování pokračování básně zatím ponecháváme.
    generationParams.first_words = firstWords
      ? [firstWords]
      : undefined

    try {
      {
        const models = await useModelsStore.getState().loadModels()

        const selectedModel =
          findAvailableModel(models, generationParams.modelSpec) ??
          getDefaultModel(models)

        if (!selectedModel) {
          throw new Error('Není dostupný žádný výchozí AI model.')
        }

        generationParams.modelSpec =
          selectedModel.generic_identifier
      }

      const response = await generatePoemApi(generationParams)
      const poem = mapPoemResponseToPoem(response, 'generated')

      set({
        poem,
        status: 'success',
        error: null,
        mode: 'reading',
      })

      void get().loadPoemAnalysis(poem.id)

      return poem
    } catch (error) {
      console.error(error)

      set({
        status: 'error',
        error: 'Nepodařilo se vygenerovat báseň.',
      })

      throw error
    }
  },

  regeneratePoemLine: async (lineId: string) => {
    const poem = get().poem

    if (!poem) {
      throw new Error('No poem is loaded.')
    }

    const line = poem.lines?.find((item) => item.id === lineId)

    if (!line || !line.text.trim()) {
      throw new Error('The selected poem line is empty or missing.')
    }

    set({
      status: 'loading',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    })

    try {
      const poemId = await get().ensurePoemSaved()

      const response = await regeneratePoemLineApi(poemId, line.text)
      const regeneratedPoem = mapPoemResponseToPoem(
        response,
        poem.origin,
      )

      set({
        poem: regeneratedPoem,
        status: 'success',
        error: null,
        mode: 'editing',
      })

      void get().loadPoemAnalysis(regeneratedPoem.id)

      return regeneratedPoem
    } catch (error) {
      console.error(error)

      set({
        status: 'error',
        error: 'Nepodařilo se navrhnout úpravu verše.',
      })

      throw error
    }
  },

  updatePoemLine: (lineId, text) =>
    set((state) => {
      if (!state.poem) return state

      const currentLines =
        state.poem.lines?.length
          ? state.poem.lines
          : parsePlaintextToLines(state.poem.text)

      const lines = currentLines.map((line) =>
        line.id === lineId ? { ...line, text } : line,
      )

      const invalidatedLines = lines.map((line) => ({
        ...line,
        group: undefined,
      }))

      return {
        poem: {
          ...state.poem,
          lines: invalidatedLines,
          text: serializePoemLines(invalidatedLines),
        },
        analysisResult: null,
        analysisStatus: 'idle',
        semanticAnalysis: null,
        analysisError: null,
      }
    }),
    
    restorePoemLine: (lineId) =>
      set((state) => {
        const poem = state.poem
        if (!poem) return state

        const currentLines =
          poem.lines?.length
            ? poem.lines
            : parsePlaintextToLines(poem.text)

        const currentLine = currentLines.find(
          (line) => line.id === lineId,
        )

        if (
          !currentLine ||
          currentLine.originalText === undefined ||
          currentLine.text === currentLine.originalText
        ) {
          return state
        }

        const lines = currentLines.map((line) =>
          line.id === lineId
            ? { ...line, text: line.originalText! }
            : line,
        )

        const invalidatedLines = lines.map((line) => ({
          ...line,
          group: undefined,
        }))

        return {
          poem: {
            ...poem,
            lines: invalidatedLines,
            text: serializePoemLines(invalidatedLines),
          },
          analysisResult: null,
          analysisStatus: 'idle',
          semanticAnalysis: null,
          analysisError: null,
        }
      }),

    addPoemLine: () => {
      const poem = get().poem
      if (!poem) return null

      const currentLines = poem.lines?.length
        ? poem.lines
        : parsePlaintextToLines(poem.text)

      if (currentLines.length >= MAX_POEM_LINES) {
        return null
      }

      const newLineId = `line-${crypto.randomUUID()}`

      const lines = [
        ...currentLines,
        {
          id: newLineId,
          text: '',
          stanzaStart: false,
        },
      ]

      const invalidatedLines = lines.map((line) => ({
        ...line,
        group: undefined,
      }))

      set({
        poem: {
          ...poem,
          lines: invalidatedLines,
          text: serializePoemLines(invalidatedLines),
        },
        analysisResult: null,
        analysisStatus: 'idle',
        semanticAnalysis: null,
        analysisError: null,
      })

      return newLineId
    },


  removePoemLine: (lineId) =>
    set((state) => {
      const poem = state.poem
      if (!poem) return state

      const currentLines = poem.lines?.length
        ? poem.lines
        : parsePlaintextToLines(poem.text)

      // V básni musí zůstat alespoň jeden verš.
      if (currentLines.length <= 1) return state

      const index = currentLines.findIndex(
        (line) => line.id === lineId,
      )

      if (index === -1) return state

      const removedLine = currentLines[index]

      const lines = currentLines
        .filter((line) => line.id !== lineId)
        .map((line) => ({ ...line }))

      // Pokud mažeme začátek sloky, jeho hranici
      // převezme další verš téže sloky.
      if (
        removedLine.stanzaStart &&
        index < lines.length &&
        !lines[index].stanzaStart
      ) {
        lines[index].stanzaStart = true
      }

      // První verš básně nikdy nezačíná
      // oddělením od předchozí sloky.
      lines[0].stanzaStart = false

      return {
        poem: {
          ...poem,
          lines,
          text: serializePoemLines(lines),
        },
        analysisResult: null,
        analysisStatus: 'idle',
        semanticAnalysis: null,
        analysisError: null,
      }
    }),

  movePoemLine: (sourceId, targetId) =>
    set((state) => {
      const poem = state.poem
      if (!poem) return state

      const currentLines = poem.lines?.length
        ? poem.lines
        : parsePlaintextToLines(poem.text)

      const lines = movePoemLine(
        currentLines,
        sourceId,
        targetId,
      )

      // Neplatný přesun – nic se nezměnilo.
      if (lines === currentLines) {
        return state
      }

      return {
        poem: {
          ...poem,
          lines,
          text: serializePoemLines(lines),
        },
        analysisResult: null,
        analysisStatus: 'idle',
        semanticAnalysis: null,
        analysisError: null,
      }
    }),

  generateDemoPoem: async () => {
    set({
      poem: null,
      status: 'loading',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    })

    await new Promise((resolve) => setTimeout(resolve, 4600))

    set({
      poem: {
        ...demoPoem,
        createdAt: new Date().toISOString(),
      },
      status: 'success',
      error: null,
      analysisStatus: 'success',
      analysisError: null,
    })
  },

  loadPoetrySample: async (id) => {
    set({
      poem: null,
      status: 'loading',
      error: null,
      analysisStatus: 'idle',
      semanticAnalysis: null,
      analysisError: null,
      analysisResult: null
    })

    await new Promise((resolve) => setTimeout(resolve, 1200))

    const sample = getPoetrySampleById(id)

    if (!sample) {
      set({
        status: 'error',
        error: 'Nepodařilo se načíst ukázku.',
      })
      return
    }

    set({
      poem: {
        ...sample.poem,
        authorName: sample.author,
        originalText: sample.poem.text,
        createdAt: new Date().toISOString(),
        source: 'local',
      },
      status: 'success',
      analysisStatus: 'success',
      analysisError: null,
    })
  },

  setSelectedAuthorStyleId: (authorStyleId) => {
    const previousAuthorStyleId = get().selectedAuthorStyleId

    // Při změně autora zrušíme dosavadní výběr sbírky.
    if (previousAuthorStyleId !== authorStyleId) {
      useDesktopSettingsUiStore
        .getState()
        .setSelectedCollectionId(null)
    }

    set((state) => ({
      selectedAuthorStyleId: authorStyleId,
      params: {
        ...state.params,
        authorStyleId,
      },
    }))
  },

}))