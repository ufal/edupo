import type { PoemForm, PoemMetrum } from '@/types/poem'
import { apiGetJson, apiGetText } from './http-client'

import type {
  AddLikeResponse,
  AnalysisResponse,
  AuthorsListResponse,
  FetchPoemParams,
  FetchPoemResponse,
  GeneratePoemParams,
  GeneratePoemResponse,
  ImageResponse,
  MotivesResponse,
  PoemsListResponse,
  TTSResponse,
  MoodResponse,
} from '@/types/edupo-api'

const MAX_AUTHORS = 20
const MAX_POEMS = 20

function parsePoemsList(text: string): PoemsListResponse {
  const poems: PoemsListResponse = []
  const lines = text.split('\n')

  for (const line of lines) {
    const colonIndex = line.indexOf(':')

    if (colonIndex <= 0) continue

    const idPart = line.slice(0, colonIndex).trim()
    const titlePart = line.slice(colonIndex + 1).trim()

    const id = Number.parseInt(idPart, 10)

    if (!Number.isNaN(id) && titlePart.length > 0) {
      poems.push({
        id,
        title: titlePart,
      })
    }

    if (poems.length >= MAX_POEMS) {
      break
    }
  }

  return poems
}

export async function fetchAuthorsListApi(): Promise<AuthorsListResponse> {
  const data = await apiGetJson<unknown>('showlist', {
    accept: 'json',
  })

  return Array.isArray(data)
    ? data.slice(0, MAX_AUTHORS) as AuthorsListResponse
    : []
}

export async function fetchPoemsListApi(
  author: string,
): Promise<PoemsListResponse> {
  const text = await apiGetText('showauthor', {
    author,
    accept: 'txt',
  })

  return parsePoemsList(text)
}

export async function fetchPoemApi(
  poemId: string,
): Promise<FetchPoemResponse> {
  return apiGetJson<FetchPoemResponse>('show', {
    accept: 'json',
    poemid: poemId,
  })
}

type SavePoemParams = {
  author?: string
  title?: string
  text: string
}

function getPoemIdFromInputResponse(response: unknown): string {
  if (typeof response === 'string') {
    const poemId = response.trim()

    if (poemId) return poemId
  }

  if (typeof response === 'number') {
    return String(response)
  }

  if (response && typeof response === 'object') {
    const value = 'poemid' in response
      ? response.poemid
      : 'id' in response
        ? response.id
        : undefined

    if (typeof value === 'string') {
      const poemId = value.trim()

      if (poemId) return poemId
    }

    if (typeof value === 'number') {
      return String(value)
    }
  }

  throw new Error('Edupo API returned an invalid poem ID from "input".')
}

export async function savePoemApi(
  params: SavePoemParams,
): Promise<string> {
  const response = await apiGetJson<unknown>('input', {
    accept: 'json',
    author: params.author,
    title: params.title,
    text: params.text,
  })

  return getPoemIdFromInputResponse(response)
}

export async function regeneratePoemLineApi(
  poemId: string | number,
  badLine: string,
): Promise<GeneratePoemResponse> {
  return apiGetJson<GeneratePoemResponse>('regen', {
    poemid: poemId,
    badline: badLine,
    accept: 'json',
  })
}

const METRUM_TO_BACKEND: Record<PoemMetrum, string> = {
  trochej: 'T',
  jamb: 'J',
  daktyl: 'D',
  volný: 'N',
}

const AUTHOR_STYLE_TO_BACKEND = {
  macha: 'Mácha, Karel Hynek',
  erben: 'Erben, Karel Jaromír',
  neruda: 'Neruda, Jan',
  halek: 'Hálek, Vítězslav',
  brezina: 'Březina, Otokar',
  karasek: 'Karásek ze Lvovic, Jiří',
  hlavacek: 'Hlaváček, Karel',
  gellner: 'Gellner, František',
  wolker: 'Wolker, Jiří',
  nezval: 'Nezval, Vítězslav',
  seifert: 'Seifert, Jaroslav',
  biebl: 'Biebl, Konstantin',
  holan: 'Holan, Vladimír',
  bondy: 'Bondy, Egon',
  reynek: 'Reynek, Bohuslav',
  divis: 'Diviš, Ivan',
  krchovsky: 'Krchovský, J. H.',
  hruska: 'Hruška, Petr',
  spravcova: 'Správcová, Božena',
  stehlikova: 'Stehlíková, Olga',
  rudcenkova: 'Rudčenková, Kateřina',
  maly: 'Malý, Radek',
  borkovec: 'Borkovec, Petr',
  borzic: 'Borzič, Adam',
  iljasenko: 'Iljašenko, Marie',
  tesnohlidek: 'Těsnohlídek, Jan',
  jirous: 'Jirous, Ivan Martin',
  wernisch: 'Wernisch, Ivan',
  fischerova: 'Fischerová, Viola',
  hrabe: 'Hrabě, Václav'
} as const

export async function generatePoemApi(
  params: GeneratePoemParams,
): Promise<GeneratePoemResponse> {

  const shouldSendRhymeScheme = true // !params.form || params.form === 'free' || params.form === 'epigram'
  const shouldSendVerseCount = true // !params.form || params.form === 'free' || params.form === 'epigram'
  const shouldSendFirstVerseLength = true // params.form !== 'haiku'

  return apiGetJson<GeneratePoemResponse>('gen', {
    accept: 'json',
    modelspec: params.modelSpec,
    
    title: params.title,
    motives: params.motifs?.join('\n'),
    mood: params.mood,
    form: params.form,
    metre: params.metrum
      ? METRUM_TO_BACKEND[params.metrum]
      : undefined,

    verses_count: shouldSendVerseCount ? params.verseCount : undefined,
    max_strophes: params.maxStrophes,
    rhyme_scheme: shouldSendRhymeScheme ? params.rhymeScheme : undefined,
    syllables_count: shouldSendFirstVerseLength ? params.firstVerseLength : undefined,
    temperature: params.temperature,
    first_words: params.first_words?.join('\n'),
    author: params.authorStyleId
      ? AUTHOR_STYLE_TO_BACKEND[params.authorStyleId as keyof typeof AUTHOR_STYLE_TO_BACKEND]
      : undefined,

    collection_style: params.collectionId,
      })
}

export async function fetchAnalysisApi(
  poemId: string | number,
): Promise<AnalysisResponse> {
  return apiGetJson<AnalysisResponse>('analyze', {
    poemid: poemId,
    accept: 'json',
  })
}


export async function fetchMotivesApi(
  poemId: string | number,
): Promise<MotivesResponse> {
  const response = await apiGetJson<MotivesResponse>(
    'genmotives',
    {
      poemid: poemId,
      accept: 'json',
    },
  )

  if (
    !Array.isArray(response?.motives) ||
    !response.motives.every(
      (value) => typeof value === 'string',
    )
  ) {
    throw new Error(
      'Edupo API returned invalid motives.',
    )
  }

  return {
    motives: response.motives
      .map((motive) =>
        motive
          .trim()
          .replace(/^\d+[.)]\s*/, '')
          .trim(),
      )
      .filter(Boolean),
  }
}

export async function fetchMoodApi(
  poemId: string | number,
): Promise<MoodResponse> {
  const response = await apiGetJson<MoodResponse>(
    'guessmood',
    {
      poemid: poemId,
      accept: 'json',
    },
  )

  if (typeof response?.mood !== 'string') {
    throw new Error(
      'Edupo API returned an invalid mood.',
    )
  }

  return {
    mood: response.mood.trim(),
  }
}

export async function fetchImageApi(
  poemId: string | number,
): Promise<ImageResponse> {
  return apiGetJson<ImageResponse>('genimage', {
    poemid: poemId,
    accept: 'json',
  })
}

export async function fetchTTSApi(
  poemId: string | number,
): Promise<TTSResponse> {
  return apiGetJson<TTSResponse>('gentts', {
    poemid: poemId,
    accept: 'json',
  })
}

export async function sendLikeApi(
  poemId: string | number,
): Promise<AddLikeResponse> {
  return apiGetJson<AddLikeResponse>('add_like', {
    poemid: poemId,
    accept: 'json',
  })
}