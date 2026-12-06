'use client'

import { MobileSettingsContext } from '@/components/features/settings/mobile-settings-context'
import { poemSettings } from '@/config/poem-settings'
import { DesktopAuthorStylePanel } from '@/components/layout/desktop/side-panels/desktop-author-style-panel'
import { DesktopTitleMotifsPanel } from '@/components/layout/desktop/side-panels/desktop-title-motifs-panel'
import { DesktopFormPanel } from '@/components/layout/desktop/side-panels/desktop-form-panel'
import { DesktopVerseCountPanel } from '@/components/layout/desktop/side-panels/desktop-verse-count-panel'
import { DesktopFirstVerseLengthPanel } from '@/components/layout/desktop/side-panels/desktop-first-verse-length-panel'
import { DesktopRhymeSchemePanel } from '@/components/layout/desktop/side-panels/desktop-rhyme-panel-scheme'
import { DesktopMetrePanel } from '@/components/layout/desktop/side-panels/desktop-metre-panel'
import { DesktopTemperaturePanel } from '@/components/layout/desktop/side-panels/desktop-temperature-panel'

const panels = {
  'author-style': DesktopAuthorStylePanel,
  'title-motifs': DesktopTitleMotifsPanel,
  form: DesktopFormPanel,
  'verse-count': DesktopVerseCountPanel,
  'first-verse-length': DesktopFirstVerseLengthPanel,
  'rhyme-scheme': DesktopRhymeSchemePanel,
  metrum: DesktopMetrePanel,
  temperature: DesktopTemperaturePanel,
}

export function MobileSettingsOverlay({ overlay, onClose }: { overlay: string; onClose: () => void }) {
  const id = overlay.replace(/^setting-param-/, '')
  const item = poemSettings.find((setting) => setting.id === id)
  if (!item) return null
  const Panel = panels[item.id]
  return (
    <MobileSettingsContext.Provider value={item}>
      <Panel key={item.id} onClose={onClose} />
    </MobileSettingsContext.Provider>
  )
}
