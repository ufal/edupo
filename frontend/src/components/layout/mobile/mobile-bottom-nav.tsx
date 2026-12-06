'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { useUiStore } from '@/stores/ui-store'
import { BottomNavItem } from '@/components/ui/bottom-nav-item'
import { MobileGenerateButton } from '@/components/layout/mobile/mobile-generate-button'

export function MobileBottomNav() {
  const pathname = usePathname()
  const closeAnalysis = () => {
    const { overlay, closeOverlay } = useUiStore.getState()
    if (overlay === 'automatic-analysis') closeOverlay()
  }

  useEffect(() => {
    const { overlay, closeOverlay } = useUiStore.getState()
    if (overlay === 'automatic-analysis') closeOverlay()
  }, [pathname])

  return (
    <nav
      aria-label="Hlavní mobilní navigace"
      className="shrink-0 border-t border-yellow-200 bg-white px-[14%] py-[10px]"
    >
      <div className="grid grid-cols-3 items-center justify-items-center">
        <BottomNavItem
          icon="home"
          label="Dashboard"
          href={(process.env.NEXT_PUBLIC_LINK_BASE || "/") + "dashboard"}
          active={pathname === '/dashboard'}
          onClick={closeAnalysis}
        />
        <MobileGenerateButton />
        <BottomNavItem
          icon="settings"
          label="Nastavení"
          href={(process.env.NEXT_PUBLIC_LINK_BASE || "/") + "settings"}
          active={pathname === '/settings'}
          onClick={closeAnalysis}
        />
      </div>
    </nav>
  )
}