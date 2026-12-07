'use client'

import { cn } from "@/libs/utils";
import { EdupoLogo } from "../../brand/edupo-logo";
import { MobileMenuButton } from "./mobile-header-button";
import Link from "next/link";
import { useUiStore } from '@/stores/ui-store'

export function MobileHeader({ mode='main' }: { mode?: 'logo-only' | 'main' }) {
  const closeOverlay = useUiStore((state) => state.closeOverlay)

  return (
    <header className={cn(
      'bg-primary text-primary-foreground flex h-[65px] shrink-0 items-center justify-between pl-[18px] pr-5',
      // FullscreenBrandScreen is also used by the shared desktop error page.
      mode === 'logo-only' &&
        'desktop:box-content desktop:h-[45px] desktop:shrink desktop:justify-end desktop:gap-2 desktop:px-5 desktop:pt-10 desktop:pb-5',
    )}>
      
      <Link href={(process.env.NEXT_PUBLIC_LINK_BASE || "/") + "dashboard"} className="mr-auto" onClick={() => closeOverlay()}>
        <EdupoLogo />
      </Link>
      {
        mode === 'main' && (
          <MobileMenuButton />
        )
      }

    </header>
  )
}