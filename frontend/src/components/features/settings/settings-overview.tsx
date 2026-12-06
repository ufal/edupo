'use client'

import { AppIcon } from '@/components/icons/app-icon'
import { useUiStore } from '@/stores/ui-store'
import { usePoemStore } from '@/stores/poem-store'
import { useDesktopSettingsUiStore } from '@/stores/desktop-settings-ui-store'
import { SettingsCard } from './settings-card'
import { usePoemModels } from '@/hooks/use-poem-models'
import { getAuthorStyleById } from '@/services/author-styles-service'
import { poemSettings } from '@/config/poem-settings'
import { getSettingValues } from '@/utils/poem-setting-values'
import { resetGenerationSettings } from '@/services/reset-generation-settings'

const overlays = {
  'author-style': 'author-style',
  'title-motifs': 'setting-param-title-motifs',
  form: 'setting-param-form',
  'verse-count': 'setting-param-verse-count',
  'first-verse-length': 'setting-param-first-verse-length',
  'rhyme-scheme': 'setting-param-rhyme-scheme',
  metrum: 'setting-param-metrum',
  temperature: 'setting-param-temperature',
} as const

export function SettingsOverview() {
  const { modelLabel } = usePoemModels()
  const openOverlay = useUiStore((state) => state.openOverlay)
  const params = usePoemStore((state) => state.params)
  const unset = useDesktopSettingsUiStore((state) => state.unset)
  const collectionId = useDesktopSettingsUiStore((state) => state.selectedCollectionId)
  const status = usePoemStore((state) => state.status)
  const author = getAuthorStyleById(params.authorStyleId)

  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <div className="grid grid-cols-2 gap-[10px]">
        {poemSettings.map((item) => {
          const values = getSettingValues(
            item.id,
            params,
            unset,
            author?.label,
            collectionId,
            modelLabel,
            true,
          )

          return (
            <SettingsCard
              key={item.id}
              iconName={item.icon}
              title={item.label}
              value={
                values.length ? values.map((value, index) => (
                  <div key={index}>{value}</div>
                )) : 'Nenastaveno'
              }
              onClick={() => openOverlay(overlays[item.id])}
            />
          )
        })}
      </div>

      <button
        type="button"
        onClick={resetGenerationSettings}
        disabled={status === 'loading'}
        className="flex h-[38px] w-[204px] max-w-full shrink-0 cursor-pointer items-center justify-center gap-2 self-center rounded-full bg-purple-200 px-3 typo-small text-purple-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <AppIcon name="reset" size={24} />
        Resetovat nastavení
      </button>
    </div>
  )
}
