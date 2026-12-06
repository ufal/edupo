'use client'

import { MobileSettingsContext } from '@/components/features/settings/mobile-settings-context'
import { useContext } from 'react'

import { Switch } from '@/components/ui/switch'

type DesktopUnsetToggleProps = {
  label: string
  unset: boolean
  disabled?: boolean
  onUnsetChange: (unset: boolean) => void
}

export function DesktopUnsetToggle({
  label,
  unset,
  disabled = false,
  onUnsetChange,
}: DesktopUnsetToggleProps) {
  const mobile = useContext(MobileSettingsContext) !== null
  return (
    <label className="mt-3 flex w-fit cursor-pointer items-center gap-3">
      <Switch
        aria-label={`${label}: použít vlastní nastavení`}
        disabled={disabled}
        checked={!unset}
        onCheckedChange={(checked) => onUnsetChange(!checked)}
      />

      <span className={mobile ? "typo-small text-grey-700" : "typo-small text-white"}>
        {unset ? 'Nenastaveno' : 'Nastavit'}
      </span>
    </label>
  )
}