import { InfoPageHero } from '@/components/features/info-pages/info-page-hero'
import { DocumentDownloadList } from '@/components/features/info-pages/document-download-list'
import { methodologyDocument, worksheets, additionalDocuments } from '@/config/teacher-materials'

export function MethodologyScreen() {
  return (
    <div className="flex grow flex-col bg-yellow-50">
      <InfoPageHero title="Metodika výuky" />
      <section className="mx-auto w-full max-w-[1200px] px-10 py-20 desktop:px-16 desktop:py-24">
        <DocumentDownloadList documents={[methodologyDocument, ...worksheets, ...additionalDocuments]} />
      </section>
    </div>
  )
}
