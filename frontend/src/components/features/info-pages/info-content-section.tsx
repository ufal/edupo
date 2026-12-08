import type { ReactNode } from 'react'
import Image from 'next/image'

type InfoContentSectionProps = {
  image?: { src: string; alt: string; width: number; height: number }
  imageSide?: 'left' | 'right'
  imageFit?: 'cover' | 'contain'
  title?: string
  children: ReactNode
  action?: ReactNode
}

export function InfoContentSection({
  image,
  imageSide = 'left',
  imageFit = 'cover',
  title,
  children,
  action,
}: InfoContentSectionProps) {
  const contain = imageFit === 'contain'

  return (
    <section className="grid grid-cols-1 bg-yellow-50 text-foreground desktop:grid-cols-2">
      {image && (
      <div className={[
        'relative min-w-0 desktop:min-h-[400px]',
        contain ? 'aspect-[256/130] bg-purple-50 desktop:aspect-auto' : 'aspect-[4/5] desktop:aspect-auto',
        imageSide === 'right' ? 'desktop:col-start-2 desktop:row-start-1' : 'desktop:col-start-1 desktop:row-start-1',
      ].join(' ')}>
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          unoptimized
          loading="lazy"
          className={['absolute inset-0 h-full w-full', contain ? 'object-contain' : 'object-cover'].join(' ')}
        />
      </div>
      )}
      <div className={[
        'flex min-w-0 flex-col justify-center gap-6 px-5 py-20 desktop:px-[12%] desktop:py-20',
        !image ? 'desktop:col-span-2 desktop:mx-auto desktop:w-full desktop:max-w-[1200px] desktop:!px-10' : imageSide === 'right' ? 'desktop:col-start-1 desktop:row-start-1' : 'desktop:col-start-2 desktop:row-start-1',
      ].join(' ')}>
        {title && <h2 className="typo-h2 font-bold desktop:uppercase">{title}</h2>}
        <div className="flex flex-col gap-4 typo-small leading-6 desktop:text-[16px] desktop:leading-6">
          {children}
        </div>
        {action && <div>{action}</div>}
      </div>
    </section>
  )
}
