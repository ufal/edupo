import type { ReactNode } from 'react'

type InfoTextSectionProps = {
  title?: string
  children: ReactNode
}

export function InfoTextSection({ title, children }: InfoTextSectionProps) {
  return (
    <section className="mx-auto w-full max-w-[920px] px-5 py-20 text-foreground desktop:px-10 desktop:py-24">
      {title && <h2 className="typo-h2 mb-6 font-bold">{title}</h2>}
      <div className="flex flex-col gap-6 typo-medium leading-6">
        {children}
      </div>
    </section>
  )
}
