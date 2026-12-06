'use client'

import type { PoemMode } from '@/types/poem'
import { Card } from '@/components/ui/card'
import { PoemAnalysisView } from './poem-views/poem-analysis-view'
import { PoemEditingView } from './poem-views/poem-editing-view'
import { PoemReadingView } from './poem-views/poem-reading-view'

type DashboardCardProps = {
  mode: PoemMode
}

export function DashboardCard({ mode }: DashboardCardProps) {
  return (
    <Card className={`flex min-h-0 grow overscroll-contain rounded-3xl bg-white desktop:overflow-y-auto desktop:px-[40px] desktop:py-[38px] ${mode !== 'editing' ? 'overflow-hidden px-[10px] pt-5 pb-0' : 'overflow-y-auto px-4 py-5'}`}>
      {mode === 'reading' && <PoemReadingView />}
      {mode === 'analysis' && <PoemAnalysisView />}
      {mode === 'editing' && <PoemEditingView />}
    </Card>
  )
}
