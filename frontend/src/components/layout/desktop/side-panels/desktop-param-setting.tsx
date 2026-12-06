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
  disabled?: boolean
}

export function DesktopParamSetting({
  param,
  label,
  children,
  className,
  dimWhenUnset = true,
  disabled = false,
}: DesktopParamSettingProps) {
  const params = usePoemStore((state) => state.params)
  const unsetState = useDesktopSettingsUiStore((state) => state.unset)
  const locked = disabled || getLockedParameterUnset(params, unsetState)[param] === true
  const unset = unsetState[param] || locked
  const setUnset = useDesktopSettingsUiStore(
    (state) => state.setUnset,
  )

  function changeUnset(nextUnset: boolean) {
    if (locked) return
    setUnset(param, nextUnset)
    useDesktopSettingsUiStore.getState().applyDependencyLocks(usePoemStore.getState().params)
  }

  function activate(target: EventTarget | null) {
    if (locked || !useDesktopSettingsUiStore.getState().unset[param]) return
    if (target instanceof Element && target.closest(':disabled, [aria-disabled="true"], [data-disabled]')) return
    changeUnset(false)
  }

  return (
    <div className={className}>
      <fieldset
        disabled={locked}
        inert={locked}
        onPointerDownCapture={(event) => {
          if (event.button === 0) activate(event.target)
        }}
        onClickCapture={(event) => activate(event.target)}
        onKeyDownCapture={(event) => {
          if (event.key === 'Tab' || event.key === 'Escape' || event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') return
          activate(event.target)
        }}
        onChangeCapture={(event) => activate(event.target)}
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
          onUnsetChange={changeUnset}
        />
      )}
    </div>
  )
}