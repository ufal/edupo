'use client'

import type { ReactNode } from 'react'
import { usePoemStore } from '@/stores/poem-store'
import { getLockedParameterUnset } from '@/config/poem-param-dependencies'
import {
  useDesktopSettingsUiStore,
  type DesktopUnsetParam,
} from '@/stores/desktop-settings-ui-store'
import { DesktopUnsetToggle } from './../desktop-unset-toggle'

type DesktopParamSettingProps = {
  param: DesktopUnsetParam
  label: string
  children: ReactNode
  className?: string
  dimWhenUnset?: boolean
}

export function DesktopParamSetting({
  param,
  label,
  children,
  className,
  dimWhenUnset = true,
}: DesktopParamSettingProps) {
  const params = usePoemStore((state) => state.params)
  const unsetState = useDesktopSettingsUiStore((state) => state.unset)
  const locked = getLockedParameterUnset(params, unsetState)[param] === true
  const unset = unsetState[param] || locked
  const setUnset = useDesktopSettingsUiStore(
    (state) => state.setUnset,
  )

  return (
    <div className={className}>
      <fieldset
        disabled={unset}
        inert={unset}
        aria-label={label}
        className={[
          'm-0 min-w-0 border-0 p-0',
          unset && dimWhenUnset ? 'opacity-50' : '',
        ].join(' ')}
      >
        {children}
      </fieldset>

      {param !== 'temperature' && param !== 'modelSpec' && (
        <DesktopUnsetToggle
          label={label}
          unset={unset}
          disabled={locked}
          onUnsetChange={(nextUnset) => {
            if (locked) return
            setUnset(param, nextUnset)
            useDesktopSettingsUiStore.getState().applyDependencyLocks(params)
          }}
        />
      )}
    </div>
  )
}