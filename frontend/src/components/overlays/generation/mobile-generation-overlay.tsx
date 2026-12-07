import { MobileFullscreenOverlay } from '../mobile-fullscreen-overlay'
import { MobileHeader } from '@/components/layout/mobile/mobile-header'
import { GenerationStars } from './generation-stars'

export function MobileGenerationOverlay() {
  return (
    <MobileFullscreenOverlay>
      <div className="flex h-full flex-col">
        <MobileHeader mode="compact-logo-only" />

        <section className="flex min-h-0 grow flex-col items-center justify-center overflow-y-auto px-5 py-6 text-center">
          <div className="mb-[clamp(24px,8dvh,64px)] shrink-0 [&>svg]:h-[min(277px,35dvh)] [&>svg]:w-auto [&>svg]:max-w-full">
            <GenerationStars />
          </div>

          <h2 className="typo-h2 max-w-85 shrink-0 text-white">
            Verše se právě skládají...<br />ještě okamžik.
          </h2>
        </section>
      </div>
    </MobileFullscreenOverlay>
  )
}