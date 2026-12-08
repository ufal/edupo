import { Download } from 'lucide-react'
import type { TeacherDocument } from '@/config/teacher-materials'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'

function documentUrl(href: string) {
  return /^https?:\/\//i.test(href) ? href : `${base}${href.replace(/^\/+/, '')}`
}

export function DocumentDownloadList({ documents }: { documents: readonly TeacherDocument[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-16 gap-y-7 desktop:grid-cols-2">
      {documents.map((document) => {
        const content = (
          <>
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-700 text-white desktop:bg-purple-100 desktop:text-purple-700">
              <Download size={24} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block typo-medium">{document.title}</span>
              {!document.href && <span className="block typo-detail text-grey-600">Připravujeme</span>}
            </span>
          </>
        )
        return (
          <li key={document.id} className="min-w-0">
            {document.href ? (
              <a href={documentUrl(document.href)} download className="flex items-center gap-4 hover:underline focus-visible:underline">
                {content}
              </a>
            ) : (
              <div className="flex items-center gap-4">{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
