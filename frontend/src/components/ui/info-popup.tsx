import { X, InfoIcon } from 'lucide-react'
import { AppIcon } from '@/components/icons/app-icon'
import { Button } from '@/components/ui/button'

type InfoPopupMode = 'overlay' | 'inline'

type InfoPopupProps = {
  text: string
  onClose: () => void
  mode?: InfoPopupMode
}

export function InfoPopup({
  text,
  onClose,
  mode = 'overlay',
}: InfoPopupProps) {
  const isOverlay = mode === 'overlay'

  return (
    <div
      className={
        isOverlay
          ? 'fixed inset-0 z-100 flex items-center justify-center bg-purple-500/90 px-6'
          : 'flex w-full justify-center'
      }
    >
      {isOverlay && (
        <button
          type="button"
          aria-label="Zavřít nápovědu"
          onClick={onClose}
          className="absolute right-6 top-56 hidden size-8 place-items-center text-white desktop:grid"
        >
          <X size={28} strokeWidth={2.2} />
        </button>
      )}

      <div className={isOverlay ? "relative hidden w-full max-w-[220px] flex-col items-center gap-5 rounded-3xl bg-white px-7 py-6 text-center text-grey-900 desktop:flex" : "flex w-full max-w-[220px] flex-col items-center gap-5 rounded-3xl bg-white px-7 py-6 text-center text-grey-900"}>
        <InfoIcon size={36} className="text-grey-900" />

        <p className="typo-small text-grey-900">
          {text}
        </p>

        <Button
          type="button"
          variant="accent"
          size="sm"
          className="w-full"
          onClick={onClose}
        >
          Zavřít
        </Button>
      </div>
      {isOverlay && (
        <div className="flex max-h-full w-full max-w-[313px] flex-col overflow-y-auto py-4 desktop:hidden">
          <button
            type="button"
            aria-label="Zavřít nápovědu"
            onClick={onClose}
            className="mb-[48px] grid size-8 shrink-0 place-items-center self-end text-white"
          >
            <X size={20} strokeWidth={1.5} />
          </button>
          <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-8 py-8 text-center text-grey-900">
            <InfoIcon size={32} className="shrink-0 text-grey-900" />
            <p className="typo-small text-grey-900">{text}</p>
            <Button type="button" variant="primary" size="sm" className="mt-2 h-[35px] w-[130px]" onClick={onClose}>
              Zavřít
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}