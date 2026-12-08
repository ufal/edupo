
import Link from 'next/link'
import { EdupoLogo } from '@/components/brand/edupo-logo'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'

type DesktopHeaderProps = {
  variant?: 'navigation' | 'brand'
}

export function DesktopHeader({
  variant = 'navigation',
}: DesktopHeaderProps) {
  if (variant === 'brand') {
    return (
      <header className="px-[50px] pt-[60px] pb-[29px] flex">
        <Link
          href={`${base}dashboard`}
          className="mr-auto inline-flex"
        >
          <EdupoLogo />
        </Link>
      </header>
    )
  }

  return (
    <header className="shrink-0">
      <DesktopNavigation />
    </header>
  )
}

export function DesktopNavigation({ onDark = false }: { onDark?: boolean }) {
  return (
    <nav aria-label="Informační stránky" className={`flex h-[86px] pb-6 shrink-0 items-end justify-end gap-12 px-10 typo-body ${onDark ? "text-white" : "text-zinc-900"}`}>
      <Link
        href={`${base}about`}
        className={onDark ? "transition-colors hover:underline focus-visible:underline" : "transition-colors hover:text-purple-500"}
      >
        O projektu EDUPO
      </Link>

      <Link
        href={`${base}materials`}
        className={onDark ? "transition-colors hover:underline focus-visible:underline" : "transition-colors hover:text-purple-500"}
      >
        Materiály pro učitele
      </Link>

      <Link
        href={`${base}contact`}
        className={onDark ? "transition-colors hover:underline focus-visible:underline" : "transition-colors hover:text-purple-500"}
      >
        Kontakt
      </Link>
    </nav>
  )
}
