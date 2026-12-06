'use client'

import { usePathname } from 'next/navigation'
import { BottomNavItem } from '@/components/ui/bottom-nav-item'
import { MobileGenerateButton } from '@/components/layout/mobile/mobile-generate-button'

export function MobileBottomNav() {
  const pathname = usePathname()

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
        />
        <MobileGenerateButton />
        <BottomNavItem
          icon="settings"
          label="Nastavení"
          href={(process.env.NEXT_PUBLIC_LINK_BASE || "/") + "settings"}
          active={pathname === '/settings'}
        />
      </div>
    </nav>
  )
}