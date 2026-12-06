import { AnalysisResults } from '@/components/features/dashboard/analysis-results'

export function DesktopSettingsPanel() {
  return (
    <aside className="h-full min-h-0 overflow-y-auto rounded-3xl bg-white px-8 py-6">
      <AnalysisResults />
    </aside>
  )
}
