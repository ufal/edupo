import type { IconName } from '@/components/icons/app-icon'
import type { DesktopSettingId } from '@/stores/desktop-settings-ui-store'

export type PoemSettingItem = {
  id: DesktopSettingId
  icon: IconName
  label: string
}

export const poemSettings: PoemSettingItem[] = [
  {
    id: 'author-style',
    icon: 'feather',
    label: 'Autorský styl',
  },
  {
    id: 'title-motifs',
    icon: 'book',
    label: 'Název, motiv a nálada',
  },
  {
    id: 'form',
    icon: 'geometry',
    label: 'Pevná forma',
  },
  {
    id: 'verse-count',
    icon: 'verseList',
    label: 'Počet veršů a slok',
  },
  {
    id: 'first-verse-length',
    icon: 'ruler',
    label: 'Délka prvního verše',
  },
  {
    id: 'rhyme-scheme',
    icon: 'verseGroups',
    label: 'Rýmové schéma',
  },
  {
    id: 'metrum',
    icon: 'metrum',
    label: 'Metrum',
  },
  {
    id: 'temperature',
    icon: 'thermometer',
    label: 'AI model',
  },
]
