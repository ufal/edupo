import Image from 'next/image'
import Link from 'next/link'
import { InfoPageHero } from '@/components/features/info-pages/info-page-hero'
import { InfoContentSection } from '@/components/features/info-pages/info-content-section'
import { InfoTextSection } from '@/components/features/info-pages/info-text-section'

const base = process.env.NEXT_PUBLIC_LINK_BASE || '/'
const assets = `${base}assets/about/`

export function AboutScreen() {
  return (
    <div className="flex grow flex-col bg-yellow-50">
      <InfoPageHero
        title="O projektu"
        description={<strong>EduPo je soubor interaktivních nástrojů na generování poezie umělou inteligencí</strong>}
      />

      <InfoContentSection>
        <p>Co se stane, když umělou inteligenci požádáme, aby napsala báseň podle Karla Hynka Máchy? Podobná otázka stála na začátku projektu EduPo v roce 2023. Umělá inteligence se od té doby stala každodenní součástí našich životů a jazykové modely se každým rokem zlepšují. Otázka však zůstala skoro stejná: Co se stane, když požádáme umělou inteligenci, aby napsala báseň podle Karla Hynka Máchy a jak můžeme tento vygenerovaný výsledek zapojit do výuky literatury?</p>
        <p>V projektu TAČR Generování české poezie v edukačním a multimediálním prostředí (zkráceně EduPo) spojili síly experti a expertky z oblasti počítačové lingvistiky (MFF UK), literární vědy (ÚČL AV ČR), umění (VŠVU Bratislava) a didaktiky literatury (Didaktikon). Společně naučili jazykový model, jak pracovat s korpusy básnických textů tak, aby uměl napodobit nejen autorský styl, ale zvládnul také formální zvláštnosti českého verše (rýmová schémata, metrum, pevné formy) stejně jako specifická zadání motivů či nálady básně. Znamenalo to popsat poezii tak, aby ji umělá inteligence byla schopna pochopit a na základě strojového učení časem zopakovat.</p>
        <p>Hlavním výsledkem projektu je <strong>online aplikace EduPo</strong> - generátor české poezie, na jehož webu se nacházíte. Tato aplikace umožňuje uživatelům nastavit si různé parametry, podle kterých má umělá inteligence báseň vytvořit. Uživatel tak získává možnosti, které běžná práce s poezií nenabízí: může objevovat, jak se báseň proměňuje při změně jednotlivých parametrů, nechat si vytvořit báseň o tématu, které si sám zvolí, nebo nechat vzniknout báseň ve stylu vybraných českých básníků a básnířek či přepisovat jednotlivé verše a sledovat, jak to promění celou báseň. Tato aplikace je určena hlavně pro výuku poezie na základních a středních školách.</p>
      </InfoContentSection>

      <InfoContentSection imageSide="right" image={{ src: `${assets}edupo-lite.webp`, alt: 'Jednodušší generátor básní na tabletu', width: 1600, height: 1067 }}>
        <p>Pro nejširší veřejnost včetně dětí mladšího školního věku vznikla i jednodušší aplikace od Mateje Novotného, která pracuje se stejnými parametry, ale nepředpokládá žádné předchozí znalosti o poezii. Návštěvník webu si může namíchat vlastní báseň pomocí jednotlivých ingrediencí v kádince a pozorovat reakci – vznik nové básně.</p>
      </InfoContentSection>

      <InfoContentSection image={{ src: `${assets}cesta-basni.webp`, alt: 'Interaktivní expozice Cesta básní v Didaktikonu', width: 1600, height: 1067 }}>
        <p>Ve vzdělávacím centru Univerzity Karlovy Didaktikon vznikla interaktivní expozice <strong>Cesta básní</strong> (autor Matej Novotný), která propojuje AI model EduPo, klasickou herní skákačku a minimalistický design. Návštěvníci skákáním z kamene na kámen postupně slovo po slově vytvoří báseň. AI generátor umí vytvořit nekonečné množství básní na různá témata a potrápí je skládáním veršů i rýmováním slov. Ale pozor, každý level je o něco těžší než ten předchozí!</p>
      </InfoContentSection>

      <InfoContentSection imageSide="right" image={{ src: `${assets}workshops.webp`, alt: 'Tablet s aplikací EduPo a materiály k workshopům', width: 1600, height: 1067 }}>
        <p>Do Didaktikonu mohou školy navíc přijít na workshopy. Žáci a žákyně se během nich naučí s aplikací EduPo pracovat a experimentovat. Workshop pro základní školy <strong>Co dělá báseň působivou?</strong> začíná u čtení: společně s lektorem si přečtou čtyři básně a hledají, čím na ně působí. Může to být slovo, které se vrací, nečekaný obraz nebo pohled na stejnou situaci očima někoho jiného. Své postřehy pak účastníci využijí při vlastním psaní. Někdo doplní několik veršů, jiný promění závěr nebo napíše celou báseň. Návrhy od aplikace EduPo přitom slouží jako inspirace, ne jako hotový výsledek. Workshop pro střední školy <strong>Poetické pokusy aneb Nahlédnout svět básní</strong> staví vedle sebe básně mistrů a mistryň, básně psané strojem a básně vlastní. Pomocí technik tvůrčího psaní a aplikace EduPo si studenti vyzkouší, jak báseň vzniká, co dělá autorský styl svébytným a proč je otázka, co je to tvořivost, stále otevřená. Oba workshopy ukazují, že umělá inteligence básníky a básnířky nenahradí. Může se ale stát dalším nástrojem, jak poezii číst, psát a lépe jí rozumět. Workshopy je možné rezervovat na <a href="https://didaktikon.cz/DIDAKT-119.html" className="underline underline-offset-2">webu Didaktikonu</a> a stojí 80 Kč za žáka.</p>
      </InfoContentSection>

      <InfoTextSection>
        <p>Pro ty učitele a učitelky literatury, kteří by chtěli EduPo používat během svých hodin ve škole, vznikla metodika <strong>Interaktivní výuka české poezie a automatického generování textu s využitím nástrojů projektu EduPo</strong>, doplněná o pracovní listy. Kromě teoretického úvodu obsahuje osm konkrétních lekcí, které představují různé způsoby práce s generátorem poezie. Více se dozvíte v sekci <Link href={`${base}materials`} className="underline underline-offset-2">Materiály pro učitele</Link>.</p>
      </InfoTextSection>

      <InfoContentSection image={{ src: `${assets}poetpet.webp`, alt: 'Interaktivní kiosek PoetPet', width: 1600, height: 1045 }}>
        <p>Kiosek <strong>PoetPet</strong> provede hráče krok po kroku básnickou minihrou, kdy si nejprve poskládají vlastního básnického avatara, malou příšerku z různých částí podle své fantazie a pak se s ní vydají skákat vzhůru po verších básně, kterou model EduPo vytváří přímo pro ně. Cestou musí zůstat ve střehu a vybírat, který rým má báseň dál nést. Odměnou je výtisk básně, kterou s pomocí umělé inteligence sami stvořili. PoetPet je dílem studentů a studentek digitálního umění z VŠVU v Bratislavě (Marty Müller, Natália Barnová, Jakub Cingeľ).</p>
        <p className="mt-8">Při vývoji softwaru, který pohání všechny zmíněné aplikace, jsme dbali na citlivé zacházení s použitými daty. Jazykové modely byly pro aplikaci EduPo trénovány tak, aby nedocházelo k předávání textů technologickým firmám. Použity byly lokální modely na serverech MatFyzu v kombinaci s komerčními, ovšem se zákazem ukládání dat a s aplikací metody few-shot prompting, která pracuje jen s ukázkami, ne s celými díly. Od žijících autorů jsme získali svolení k tomu, aby aplikace mohla nabízet též imitaci jejich básnického stylu.</p>
      </InfoContentSection>

      <InfoTextSection>
        <div className="flex flex-col items-center gap-6 text-center">
          <a href="https://tacr.cz/" aria-label="Technologická agentura České republiky" className="inline-flex rounded-xl bg-purple-700 p-5">
            <Image src={`${base}assets/logos/logo-tacr.svg`} alt="TA ČR" width={76} height={76} unoptimized />
          </a>
          <p>Projekt TQ01000153 „Generování české poezie v edukačním a multimediálním prostředí (EduPo)“ je spolufinancován se státní podporou Technologické agentury ČR v rámci Programu SIGMA DC3.</p>
        </div>
      </InfoTextSection>
    </div>
  )
}
