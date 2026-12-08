import Link from 'next/link'
import { InfoPageHero } from '@/components/features/info-pages/info-page-hero'
import { InfoContentSection } from '@/components/features/info-pages/info-content-section'
import { DocumentDownloadList } from '@/components/features/info-pages/document-download-list'
import { worksheets, additionalDocuments } from '@/config/teacher-materials'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'
const actionClass = 'inline-flex rounded-xl bg-teal-700 px-6 py-3 typo-medium text-white hover:underline focus-visible:underline desktop:bg-purple-100 desktop:text-purple-700'

export function MaterialsScreen() {
  return (
    <div className="flex grow flex-col bg-yellow-50">
      <InfoPageHero title="Materiály pro učitele" description="Jak zapojit umělou inteligenci do hodin literatury tak, aby žákům a žákyním nebrala radost z vlastního čtení a psaní, ale naopak je k poezii přivedla blíž? Na tuto otázku odpovídá metodika EduPo, kterou si zde můžete stáhnout spolu s pracovními listy." />
      <InfoContentSection title="Metodika výuky" action={<Link href={`${base}methodology`} className={actionClass}>Metodika výuky</Link>}>
        <p>Metodika je určena především vyučujícím literatury na základních a středních školách. Nejprve ukazuje, jak se poezie „generovala“ ještě v době před umělou inteligencí, a vysvětluje, proč a jak AI do výuky literatury zapojit. Poté představuje, jak tyto otázky promýšlí projekt EduPo a jak lze vyvinutý jazykový model využít při výuce poezie. Podrobně provází prací s aplikací a nabízí jedenáct pracovních listů s návodem, jak s nimi v hodinách pracovat. Listy míří k různým vzdělávacím cílům: od poznávání literárních směrů a poetik přes literárněteoretické otázky až po rozvoj žákovské tvořivosti. Lze je přizpůsobit různým pojetím výuky. Společným základem je badatelský přístup a spolupráce, kreativní a kritické myšlení, ohled na potřeby konkrétní třídy a dialog.</p>
        <p>Metodika je certifikována Pedagogickou fakultou Univerzity Karlovy.</p>
      </InfoContentSection>
      <InfoContentSection title="Pracovní listy" imageSide="right" action={<Link href={`${base}methodology`} className={actionClass}>Pracovní listy ke stažení</Link>}>
        <ul className="list-disc space-y-2 pl-5">
          {worksheets.map((document) => <li key={document.id}>{document.title}</li>)}
        </ul>
      </InfoContentSection>
      <InfoContentSection title="Ke stažení">
        {additionalDocuments.length > 0 ? <DocumentDownloadList documents={additionalDocuments} /> : <p>Další materiály připravujeme.</p>}
      </InfoContentSection>
    </div>
  )
}
