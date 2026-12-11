'use client'

import { useContext } from 'react'
import { MobileSettingsContext } from '@/components/features/settings/mobile-settings-context'
import { usePoemStore } from '@/stores/poem-store'
import { useDesktopSettingsUiStore } from '@/stores/desktop-settings-ui-store'
import { getAllAuthorStyles } from '@/services/author-styles-service'
import { approvedAuthorCollections } from '@/config/approved-author-collections'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { DesktopSidePanelShell } from './desktop-side-panel-shell'
import { DesktopParamSetting } from './desktop-param-setting'


type DesktopAuthorStylePanelProps = {
  onClose: () => void
}

const authors = getAllAuthorStyles()

const authorOptions = authors.map((author) => ({
  value: author.id,
  label: author.label,
}))

const authorLabels = new Map(
  authors.map((author) => [author.id, author.label]),
)

// Sbírky jsou nezávislé na vybraném autorovi, ale zůstávají seskupené.
const collectionOptions = approvedAuthorCollections.map((collection) => ({
  value: collection.id,
  label: collection.label,
  group: authorLabels.get(collection.authorId) ?? '',
}))

export function DesktopAuthorStylePanel({
  onClose,
}: DesktopAuthorStylePanelProps) {
  const mobile = useContext(MobileSettingsContext) !== null
  const authorId = usePoemStore(
    (state) => state.selectedAuthorStyleId,
  )
  const setSelectedAuthorStyleId = usePoemStore(
    (state) => state.setSelectedAuthorStyleId,
  )

  const authorUnset = useDesktopSettingsUiStore(
    (state) => state.unset.authorStyleId,
  )

  const collectionId = useDesktopSettingsUiStore(
    (state) => state.selectedCollectionId,
  )
  const setSelectedCollectionId = useDesktopSettingsUiStore(
    (state) => state.setSelectedCollectionId,
  )

  const collectionUnset = useDesktopSettingsUiStore(
    (state) => state.unset.collectionId,
  )

  const initialScrollGroup =
    !authorUnset && authorId
      ? authorLabels.get(authorId)
      : undefined

  return (
    <DesktopSidePanelShell
      title="Autorský styl"
      infoText="Vyberte autora a případně sbírku, jejichž stylem se má báseň inspirovat."
      onClose={onClose}
    >
      <section>
        <h3 className="typo-body font-bold">
          Autor
        </h3>

        <DesktopParamSetting
          param="authorStyleId"
          label="Autor"
          dimWhenUnset={false}
        >
          <SearchableSelect
            className={authorUnset ? 'mt-4 opacity-50' : 'mt-4'}
            label="Autor"
            placeholder={mobile ? "Hledat autora" : "Autor"}
            searchPlaceholder="Hledat autora"
            value={authorId}
            options={authorOptions}
            onChange={setSelectedAuthorStyleId}
          />
        </DesktopParamSetting>
      </section>

      <section className="mt-20">
        <h3 className="typo-body font-bold">
          Sbírka
        </h3>


        <DesktopParamSetting
          param="collectionId"
          label="Sbírka"
          dimWhenUnset={false}
        >
          <SearchableSelect
            className={collectionUnset ? 'mt-4 opacity-50' : 'mt-4'}
            label="Sbírka"
            placeholder={mobile ? "Hledat sbírku" : "Sbírka"}
            searchPlaceholder="Hledat sbírku"
            value={collectionId}
            options={collectionOptions}
            initialScrollGroup={initialScrollGroup}
            onChange={setSelectedCollectionId}
          />
        </DesktopParamSetting>
      </section>
    </DesktopSidePanelShell>
  )
}