import type { ReactNode } from 'react'
import { InfoPageLayout } from '@/components/features/info-pages/info-page-layout'

export default function InformationLayout({ children }: { children: ReactNode }) {
  return <InfoPageLayout>{children}</InfoPageLayout>
}
