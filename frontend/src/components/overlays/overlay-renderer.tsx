'use client'

import { useUiStore } from '@/stores/ui-store'
import { MissingParamsOverlay } from './missing-params-overlay'
import { MobileMenuOverlay } from './mobile-menu-overlay'
import { GenerationOverlay } from './generation/generation-overlay'
import { PoetrySampleOverlay } from './poetry-sample-overlay'
import { AuthorStyleOverlay } from './author-style-overlay'
import { ShareOverlay } from './share-overlay'
import { MobileAnalysisOverlay } from './mobile-analysis-overlay'
import { MobileSettingsOverlay } from './mobile-settings-overlay'

export function OverlayRenderer({ mobile = false }: { mobile?: boolean }) {
  const overlay = useUiStore((state) => state.overlay)
  const closeOverlay = useUiStore((state) => state.closeOverlay)

  if (mobile && overlay && (overlay === 'author-style' || overlay.startsWith('setting-param-'))) {
    return <MobileSettingsOverlay overlay={overlay} onClose={closeOverlay} />
  }

  if (!mobile && overlay?.startsWith('setting-param-')) return null

  if (overlay === 'missing-params') {
    return <MissingParamsOverlay onClose={closeOverlay} />
  }

  if (overlay === 'mobile-menu') {
    return <MobileMenuOverlay onClose={closeOverlay} />
  }

  if (overlay === 'generation') {
    return <GenerationOverlay />
  }

  if (overlay === 'poetry-sample') {
    return <PoetrySampleOverlay onClose={closeOverlay} />
  }

  if (overlay === 'author-style') {
    return <AuthorStyleOverlay onClose={closeOverlay} />
  }

  if (overlay === 'automatic-analysis') {
    return <MobileAnalysisOverlay onClose={closeOverlay} />
  }

  if (overlay === 'share') {
    return <ShareOverlay onClose={closeOverlay} />
  }

  return null
}