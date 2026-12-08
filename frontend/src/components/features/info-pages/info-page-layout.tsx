import type { ReactNode } from 'react'
import Link from 'next/link'
import { EdupoLogo } from '@/components/brand/edupo-logo'
import { MobileShell } from '@/components/layout/mobile-shell'
import { DesktopNavigation } from '@/components/layout/desktop/desktop-header'
import { AppIcon } from '@/components/icons/app-icon'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'

export function InfoPageLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="desktop:hidden">
        <MobileShell type="fullscreen">
          <nav aria-label="Návrat do aplikace" className="flex h-20 shrink-0 items-center bg-purple-700 px-5 text-white">
            <Link href={`${base}dashboard`} aria-label="Zpět na dashboard" className="inline-flex size-10 items-center justify-start">
              <AppIcon name="arrowLeft" size={20} className="text-white" />
            </Link>
          </nav>
          {children}
        </MobileShell>
      </div>

      <div className="fixed inset-0 hidden flex-col overflow-hidden bg-yellow-50 text-foreground desktop:flex">
        <header className="relative flex h-[142px] shrink-0 items-center bg-primary px-[50px] text-white">
          <Link href={`${base}dashboard`} aria-label="EduPo – dashboard" className="shrink-0">
            <EdupoLogo />
          </Link>
          <div className="absolute right-0 top-0">
            <DesktopNavigation onDark />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </>
  )
}
