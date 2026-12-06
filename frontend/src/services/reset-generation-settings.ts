import { usePoemStore } from '@/stores/poem-store'
import { useDesktopSettingsUiStore } from '@/stores/desktop-settings-ui-store'
import { useUiStore } from '@/stores/ui-store'

export function resetGenerationSettings() {
  usePoemStore.setState({
    params: {},
    mobileUnset: {},
    selectedAuthorStyleId: null,
  })

  const desktopUi = useDesktopSettingsUiStore.getState()
  desktopUi.resetUnset()
  desktopUi.setSelectedCollectionId(null)
  useUiStore.getState().closeOverlay()
}
