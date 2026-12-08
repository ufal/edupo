import type { ReactNode } from 'react'
import Link from 'next/link'
import { EdupoLogo } from '@/components/brand/edupo-logo'
import { MobileShell } from '@/components/layout/mobile-shell'
import { AppIcon } from '@/components/icons/app-icon'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'

const navigation = [
  { href: 'about', label: 'O projektu EDUPO' },
  { href: 'materials', label: 'Materiály pro učitele' },
  { href: 'contact', label: 'Kontakt' },
]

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
        <header className="flex h-[142px] shrink-0 items-center justify-between gap-8 bg-primary px-[50px] text-white">
          <Link href={`${base}dashboard`} aria-label="EduPo – dashboard" className="shrink-0">
            <EdupoLogo />
          </Link>
          <nav aria-label="Informační stránky" className="flex items-center gap-12 typo-medium xl:gap-24">
            {navigation.map(({ href, label }) => (
              <Link key={href} href={`${base}${href}`} className="hover:underline focus-visible:underline">
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </>
  )
}
