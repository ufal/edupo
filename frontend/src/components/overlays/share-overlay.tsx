'use client'

import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { AppIcon } from '../icons/app-icon'
import { ShellOverlay } from './shell-overlay'
import { X } from 'lucide-react'
import { DesktopModalOverlay } from './desktop-modal-overlay'
import { usePoemStore } from '@/stores/poem-store'

export function ShareOverlay({ onClose }: { onClose: () => void }) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const ensurePoemSaved = usePoemStore(
    (state) => state.ensurePoemSaved,
  )

  useEffect(() => {
    let cancelled = false

    async function prepareShare() {
      try {
        const poemId = await ensurePoemSaved()

        if (cancelled) return

        const shareUrl = new URL(window.location.href)
        shareUrl.searchParams.set('poemId', poemId)

        setUrl(shareUrl.toString())
      } catch (err) {
        console.error(err)

        if (!cancelled) {
          setError('Nepodařilo se uložit báseň pro sdílení.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void prepareShare()

    return () => {
      cancelled = true
    }
  }, [ensurePoemSaved])

  const copyUrl = async () => {
    if (!url) return

    await navigator.clipboard.writeText(url)
    toast.success('Odkaz byl zkopírován')
  }

  const shareFacebook = () => {
    if (!url) return

    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const shareX = () => {
    if (!url) return

    window.open(
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const shareLinkedIn = () => {
    if (!url) return

    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const content = (
    <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-[64px] desktop:w-[476px] desktop:px-10 desktop:py-[66px]">
      {loading && (
        <p className="text-grey-500">
          Připravuji báseň ke sdílení…
        </p>
      )}
      {error && (
        <p className="text-red-600">
          {error}
        </p>
      )}
      {url && (
        <QRCodeSVG
          value={url}
          size={180}
          className="max-desktop:size-[152px] max-w-full"
          bgColor="#ffffff"
          fgColor="#111827"
          level="M"
        />
      )}

      <Button
        type="button"
        variant="primary"
        size="md"
        disabled={!url}
        className="mt-[60px] px-10 max-desktop:h-[34px] max-desktop:w-[185px] max-desktop:max-w-full max-desktop:px-2 desktop:mt-[60px]"
        onClick={copyUrl}
      >
        Zkopírovat odkaz
      </Button>

      <div className="mt-9 flex items-center justify-center gap-5 desktop:gap-10">
        <button
          type="button"
          onClick={shareFacebook}
          className="flex flex-col items-center gap-2 text-zinc-500 cursor-pointer"
        >
          <span className="grid size-10 place-items-center rounded-2xl bg-teal-700 text-white">
            <AppIcon name="fb" size={22} className="text-white" />
          </span>
          <span className="text-xs">Facebook</span>
        </button>

        <button
          type="button"
          onClick={shareX}
          className="flex flex-col items-center gap-2 text-zinc-500 cursor-pointer"
        >
          <span className="grid size-10 place-items-center rounded-2xl bg-teal-700 text-white">
            <AppIcon name="x" size={16} className="text-white" />
          </span>
          <span className="text-xs">X</span>
        </button>

        <button
          type="button"
          onClick={shareLinkedIn}
          className="flex flex-col items-center gap-2 text-zinc-500 cursor-pointer"
        >
          <span className="grid size-10 place-items-center rounded-2xl bg-teal-700 text-white">
            <AppIcon name="linkedIn" size={22} className="text-white" />
          </span>
          <span className="text-xs">LinkedIn</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      <div className="block desktop:hidden">
        <ShellOverlay variant="menu" className="flex flex-col bg-yellow-50">
          <header className="flex h-20 shrink-0 items-center justify-end bg-purple-700 px-5 text-white">
            <button type="button" aria-label="Zavřít sdílení básně" onClick={onClose} className="grid size-10 place-items-center">
              <X size={20} strokeWidth={1.5} />
            </button>
          </header>
          <section aria-label="Sdílení básně" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            <div className="flex min-h-full flex-col justify-center">{content}</div>
          </section>
        </ShellOverlay>
      </div>

      <DesktopModalOverlay onClose={onClose}>{content}</DesktopModalOverlay>
    </>
  )
}