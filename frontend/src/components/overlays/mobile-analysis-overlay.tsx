'use client'

import { X } from 'lucide-react'
import { ShellOverlay } from './shell-overlay'
import { AnalysisResults } from '@/components/features/dashboard/analysis-results'

export function MobileAnalysisOverlay({ onClose }: { onClose: () => void }) {
  return (
    <ShellOverlay variant="menu" className="flex flex-col bg-yellow-50 desktop:hidden">
      <header className="flex h-20 shrink-0 items-center justify-end bg-purple-700 px-5 text-white">
        <button
          type="button"
          aria-label="Zavřít automatickou analýzu"
          onClick={onClose}
          className="grid size-10 place-items-center"
        >
          <X size={20} strokeWidth={1.5} />
        </button>
      </header>
      <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <div className="rounded-3xl bg-white px-[30px] py-[30px]">
          <AnalysisResults mobile />
        </div>
      </section>
    </ShellOverlay>
  )
}
