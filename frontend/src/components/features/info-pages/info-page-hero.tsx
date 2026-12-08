import type { ReactNode } from 'react'

type InfoPageHeroProps = {
  title: string
  description?: ReactNode
}

export function InfoPageHero({ title, description }: InfoPageHeroProps) {
  return (
    <section className="flex min-h-[380px] flex-col items-center justify-center gap-5 bg-primary px-5 py-16 text-center text-primary-foreground desktop:min-h-[320px] desktop:px-12 desktop:pb-24 desktop:pt-10">
      <h1 className="typo-h2 font-bold">{title}</h1>
      {description && (
        <div className="typo-body max-w-[800px] break-words">
          {description}
        </div>
      )}
    </section>
  )
}
