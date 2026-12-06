'use client'

import { AppIcon } from '@/components/icons/app-icon'
import { useGeneratePoemAction } from '@/hooks/use-generate-poem-action'

export function MobileGenerateButton() {
  const { runGeneratePoemAction } = useGeneratePoemAction()

  return (
    <button
      type="button"
      aria-label="Generovat báseň"
      onClick={() => runGeneratePoemAction({ requireParams: true })}
      className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-yellow-300 text-grey-900 transition-transform active:scale-95"
    >
      <AppIcon name="stars" size={44} />
    </button>
  )
}