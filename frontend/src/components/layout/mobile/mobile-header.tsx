'use client'

import { cn } from "@/libs/utils";
import { EdupoLogo } from "../../brand/edupo-logo";
import { MobileMenuButton } from "./mobile-header-button";
import Link from "next/link";
import { useUiStore } from '@/stores/ui-store'

export function MobileHeader({ mode='main' }: { mode?: 'logo-only' | 'compact-logo-only' | 'main' }) {
  const closeOverlay = useUiStore((state) => state.closeOverlay)

  return (
    <header className={cn(
      'bg-primary text-primary-foreground flex items-center',
      mode !== 'logo-only'
        ? 'h-[65px] shrink-0 justify-between pl-[18px] pr-5'
        : 'px-5 pt-10 pb-5 justify-end gap-2 h-[45px] box-content',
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