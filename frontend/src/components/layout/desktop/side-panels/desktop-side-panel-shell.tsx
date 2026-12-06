'use client'

import { useState, type ReactNode } from 'react'
import { InfoIcon, X } from 'lucide-react'
import { InfoPopup } from '@/components/ui/info-popup'
import { useContext } from 'react'
import { MobileSettingsContext } from '@/components/features/settings/mobile-settings-context'
import { ShellOverlay } from '@/components/overlays/shell-overlay'
import { ShellControlPanel } from '@/components/overlays/shell-control-panel'

type DesktopSidePanelShellProps = {
  title: string
  onClose: () => void
  children: ReactNode
  infoText?: string
}

export function DesktopSidePanelShell({
  title,
  onClose,
  children,
  infoText,
}: DesktopSidePanelShellProps) {
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const mobile = useContext(MobileSettingsContext)

  if (mobile) {
    return (
      <ShellOverlay variant="menu" className="mobile-settings-panel flex flex-col bg-yellow-50 text-grey-700 desktop:hidden">
        <div className="shrink-0">
          <ShellControlPanel iconName={mobile.icon} title={mobile.label} infoText={infoText} onClose={onClose} />
        </div>
        <div className="mobile-settings-content min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-8 pb-5">
          {children}
        </div>
      </ShellOverlay>
    )
  }

  return (
    <section
      className={[
        'relative flex min-h-0 flex-col overflow-y-auto',
        'bg-purple-600 px-[50px] py-[60px]',
        'text-primary-foreground',
      ].join(' ')}
    >
      <header className="flex shrink-0 items-start justify-between gap-4">
        <button
          type="button"
          aria-label="Informace"
          aria-expanded={isInfoOpen}
          disabled={!infoText}
          onClick={() => setIsInfoOpen((open) => !open)}
          className={[
            'grid size-6 shrink-0 place-items-center rounded',
            'cursor-pointer focus-visible:outline-none',
            'focus-visible:ring-2 focus-visible:ring-white',
            'disabled:invisible',
          ].join(' ')}
        >
          <InfoIcon size={22} />
        </button>

        <h2 className="typo-body font-bold">
          {title}
        </h2>

        <button
          type="button"
          aria-label="Zavřít"
          onClick={onClose}
          className={[
            'grid size-6 shrink-0 place-items-center rounded',
            'cursor-pointer focus-visible:outline-none',
            'focus-visible:ring-2 focus-visible:ring-white',
          ].join(' ')}
        >
          <X size={24} />
        </button>
      </header>

      {isInfoOpen && infoText && (
        <div className="mt-20">
          <InfoPopup
            text={infoText}
            onClose={() => setIsInfoOpen(false)}
            mode="inline"
          />
        </div>
      )}

      <div className="mt-20">
        {children}
      </div>
    </section>
  )
}