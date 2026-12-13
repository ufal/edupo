# EduPo – generátor české poezie

Plný webový frontend EduPo slouží k výuce literatury na základních a středních školách a k samostatnému zkoumání české poezie. Žáci a vyučující mohou porovnat ukázky českých básní s generovanými texty, měnit jednotlivé parametry a zkoumat, jak se zadání projevilo ve výsledné básni. Pro první hravé seznámení s generováním je k dispozici také [Namíchej si báseň](../frontend-lite/README.md).

Aplikace vznikla v těsné spolupráci s didaktiky a odborníky na versologii.

## Spuštění

Frontend používá Next.js, React, TypeScript, Tailwind CSS a Zustand. Vyžaduje Node.js ≥ 20.9.0 a dostupné EduPo REST API. Při použití lokálního backendu postupujte podle [hlavního README](../README.md#running-the-backend-locally).

Z kořene repozitáře:

```bash
cd frontend
npm install
```

Pro vývoj vytvořte v adresáři `frontend/` soubor `.env.local`:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:5000/
NEXT_PUBLIC_LINK_BASE=/
```

| Proměnná | Význam |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Absolutní základní URL EduPo API, dostupná z prohlížeče. U vzdáleného backendu použijte jeho adresu včetně případného prefixu API. |
| `NEXT_PUBLIC_LINK_BASE` | Prefix interních odkazů a statických souborů včetně koncového lomítka. Pro běh v kořeni webu použijte `/`. |

Spusťte `npm run dev` a otevřete `http://localhost:3000`. Pro produkční sestavení použijte `npm run build` a poté `npm run start`, který spustí server na portu 8001. Veřejné proměnné nastavte před sestavením. Výchozí produkční hodnoty jsou v [konfiguraci prostředí](.env.production), konfigurace PM2 je v [ecosystem.config.cjs](ecosystem.config.cjs).

## Práce s básní

- **Generování** umožňuje nastavit obsah, formu a styl básně. Výsledek lze porovnat s ukázkou poezie nebo s novou básní vytvořenou po změně parametrů.
- **Četba** zobrazuje text členěný na verše a sloky. Aplikace umožňuje báseň sdílet odkazem nebo QR kódem, přehrát její namluvenou verzi a označit ji jako oblíbenou.
- **Analýza** zobrazuje identifikované motivy a náladu básně, počty veršů v jednotlivých slokách, délky veršů ve slabikách, rýmové schéma, podíl rýmujících se veršů, metrum, konzistenci metra a podíl slov mimo slovník. Formální a obsahová analýza využívají služby `/analyze`, `/genmotives` a `/guessmood`. Zjištěné vlastnosti se mohou lišit od hodnot zadaných při generování.
- **Úprava textu** umožňuje ručně přepisovat jednotlivé verše, navrhovat jejich nové znění pomocí AI, obnovovat původní znění upraveného verše, přidávat a odstraňovat verše a měnit jejich pořadí. Přesouvání veršů podporuje ovládání myší, dotykem i klávesnicí. Nové verše lze přidávat, dokud báseň nedosáhne deseti veršů. Upravený text lze uložit prostřednictvím API a dále s ním pracovat.

Odkaz `/dashboard?poemId=<ID>` načte uloženou báseň. Volitelný parametr `viewMode` určuje režim `reading` (četba), `analysis` (analýza) nebo `editing` (úprava textu).

## Parametry generování

Tabulka popisuje hodnoty nabízené plným frontendem. Názvy ve druhém sloupci odpovídají parametrům požadavku `GET /gen`. Podrobnosti k dalším možnostem backendu uvádí [dokumentace REST API](../docs/api_doc.md).

| Volba v aplikaci | Parametr API | Povolené hodnoty a vazby |
| --- | --- | --- |
| Autorský styl | `author` | Jeden autor z [nabídky autorských stylů](src/data/author-styles.json). API dostává jméno ve formátu „příjmení, jméno“. |
| Sbírka | `collection_style` | Identifikátor ze seznamu [schválených básnických sbírek](src/config/approved-author-collections.ts). Sbírky jsou v nabídce seskupeny podle autorů, jejich výběr je však nezávislý na zvoleném autorském stylu. |
| Název | `title` | Volný text. |
| Motivy | `motives` | Až pět volně zadaných motivů. API dostává motivy oddělené novým řádkem. |
| Nálada | `mood` | `veselá`, `smutná`. |
| Pevná forma | `form` | Haiku (`haiku`), limerik (`limerik`), sonet (`sonet`). |
| Počet veršů ve sloce | `verses_count` | Celé číslo 2–10. Předvyplněná hodnota je 6. |
| Maximální počet slok | `max_strophes` | Celé číslo 1–5. Předvyplněná hodnota je 1. |
| Délka prvního verše | `syllables_count` | Celé číslo 1–20 slabik. Předvyplněná hodnota je 16. |
| Rýmové schéma | `rhyme_scheme` | Jeden znak na verš, nejvýše 10 znaků. Stejná písmena `A`, `B`, `C`, `D`, `E` označují verše, které se mají rýmovat. `X` znamená verš bez rýmu. Nastavení je dostupné pouze při aktivním parametru počtu veršů a bez zvolené pevné básnické formy. |
| Metrum | `metre` | Daktyl (`D`), jamb (`J`), trochej (`T`), volný verš (`N`). |
| AI model | `modelspec` | Nabídku vrací `GET /get_models`. Rozhraní zobrazuje `human_readable_identifier` a odesílá `generic_identifier`. Výchozí model určuje příznak `default`. |
| Teplota | `temperature` | 0,1–3,0 po 0,1. Povinný parametr, výchozí hodnota je 1,0. Vyšší teplota podporuje pestřejší výběr slov. |

Editor nabízí oblíbená schémata podle délky sloky. Pro čtyři verše jsou to `AABB`, `ABAB`, `ABBA`, `XAXA`, `AAXX`, `XXXX`, pro šest veršů `AABBCC`, `ABABCC`, `ABABXX`, `XXXXXX`. Výchozí schéma vyplňuje všechny pozice znakem `X`. Při výběru pevné básnické formy jsou deaktivovány samostatné parametry počtu veršů, maximálního počtu slok a rýmového schématu. Při výběru haiku je navíc deaktivováno nastavení délky prvního verše. Deaktivované parametry nejsou součástí požadavku na generování. Desktopové a mobilní rozhraní využívají společné komponenty pro nastavování parametrů generování a sdílený aplikační stav. Přepínače „Nenastavit“ umožňují vyřadit jednotlivé volitelné parametry z požadavku na generování. Předvyplněné hodnoty v tabulce popisují návrhy v ovládacích prvcích.

## Požadavky na aplikaci

Shrnutí požadavků na aplikaci, tak jak byly v rámci projektu definovány didaktiky a versology. Jde o východiska návrhu; případné změny požadavků a odlišnosti výsledné implementace jsou uvedeny v kapitolách Práce s básní a Parametry generování.

- **Výuka a rozvržení.** Na počítači má být vlevo nastavení, uprostřed báseň a vpravo panel „Automatická analýza“, který se otevře v režimu Analýza. Při společné práci s básní ve výuce má být možné regulovat viditelnost hodnot parametrů generování. Ovládací prvky s ikonou oka umožňují jednotlivé skupiny nastavení v přehledovém panelu skrývat a opět zobrazovat, aniž by se měnily jejich nastavené hodnoty nebo parametry generování. Báseň má mít výrazný název, čitelný text, viditelné mezery mezi slokami a záhlaví s údajem o autorském vzoru nebo symbolem generování.
- **Mobil a projekce.** Na telefonu má být nastavení dostupné hned při vstupu a jeho potvrzení má být zřetelné. I při zalomení dlouhého verše má být jasné, kde začíná další verš. Na malém nebo nízkém displeji a při projekci se zvětšením 150–200 % mají zůstat ovládací prvky dosažitelné, včetně tlačítka generování.
- **Nastavení.** Volitelné parametry mají být zprvu nenastavené, s možností vrátit se do tohoto stavu. Nabídka autorů má být abecední a nabídka sbírek přehledně seskupena podle autorů, přičemž výběr autora a sbírky má být vzájemně nezávislý. Ukázky básní se mají řadit podle názvu. Název, motivy a náladu má jít zapínat nezávisle. Pole pro motivy se mají přidávat postupně až do pěti. Pokročilé volby mají mít stručnou nápovědu. Model a teplota mají být vždy nastavené. Rozhraní má umožnit měnit hodnoty jednotlivě bez hromadného náhodného vyplnění.
- **Vazby pevné formy.** Výběr haiku, limeriku nebo sonetu má uzamknout počet veršů i slok a rýmové schéma. Haiku má navíc určovat délky veršů podle vzoru 5–7–5. U volně nastavené formy má délka rýmového schématu odpovídat počtu veršů ve sloce a editor schématu má vyžadovat nastavený počet veršů.
- **Četba a analýza.** Přepnutí na analýzu má spustit rozbor a zobrazit průběh čekání. Panel má uvádět zjištěné motivy a náladu, formu, počty veršů ve slokách, délky veršů ve slabikách, rýmové schéma, podíl rýmujících se veršů, konzistenci rýmového schématu a metra i podíl slov mimo slovník. Zdrojem jsou `/analyze`, `/genmotives` a `/guessmood`.
- **Úpravy.** U každého verše má být dostupný přepis, nové vygenerování a návrat k původnímu znění. Smazání verše má jít vrátit. Nový verš se má přidat na konec básně a odtud jej má jít přetáhnout na požadované místo.
- **Obsah webu.** Sekce „O projektu“, „Materiály pro učitele“, metodika a kontakt mají být dostupné i z mobilu. Pedagogové mají mít možnost stáhnout metodiku a pracovní listy pro výuku na ZŠ a SŠ. Web má představit související aktivity včetně expozice Cesta básní a workshopů v Didaktikonu a uvést partnery i podporu TA ČR.

## Architektura aplikace

Plná aplikace EduPo (výsledek V14) je realizována jako webový frontend založený na technologiích Next.js, React a TypeScript. Architektura odděluje prezentační vrstvu, správu aplikačního stavu, aplikační logiku a komunikaci s backendovými službami. Samotné generování poezie, její automatická analýza a ukládání básnických textů jsou zajišťovány backendem projektu EduPo.

```mermaid
flowchart TD
    subgraph FE["V14 – EduPo frontend"]
        D["Desktopové rozhraní"] --> R["React komponenty · Next.js · Tailwind CSS"]
        M["Mobilní rozhraní"] --> R
        R --> S["Aplikační stav · Zustand"]
        S --> L["Aplikační logika a datové typy · TypeScript"]
        L --> A["API klient · HTTP požadavky a odpovědi"]
    end
    A <-->|REST API / HTTP| B
    subgraph BE["V1 – EduPo backend"]
        B["Backendové služby"]
        B --> G["Generování"]
        B --> N["Analýza"]
        B --> U["Ukládání"]
    end
```

*Zjednodušené schéma architektury plné aplikace EduPo.*

### Uživatelské rozhraní a aplikační logika

Uživatelské rozhraní je tvořeno modulárními React komponentami. Desktopová a mobilní varianta aplikace využívají společnou aplikační logiku a sdílené komponenty, přičemž jejich rozvržení a způsob interakce zohledňují specifika jednotlivých zařízení. Pro stylování a responzivní zobrazení je využíván Tailwind CSS.

Správa aplikačního stavu je realizována pomocí knihovny Zustand. Jednotlivá úložiště spravují aktuální báseň, parametry generování, výsledky automatické analýzy, dostupné neuronové modely a stav uživatelského rozhraní. Oddělení aplikačního stavu od prezentačních komponent umožňuje sdílení funkcionalit mezi jednotlivými režimy aplikace a mezi desktopovým a mobilním rozhraním.

### Datové struktury

Základní datové struktury aplikace jsou definovány pomocí typů jazyka TypeScript v adresáři `src/types/`.

| Datový typ | Účel |
|---|---|
| `Poem` | Reprezentace básně, jejího identifikátoru, textu, názvu, autora a doplňujících metadat. |
| `PoemLine` | Reprezentace jednotlivého verše, jeho aktuálního a původního znění, příslušnosti k rýmové skupině a označení začátku sloky. |
| `PoemGenerationParams` | Uživatelské parametry generování básně. |
| `PoemMode` | Aktuální režim práce s básní: četba, analýza nebo editace. |
| `AnalysisResponse` | Datová struktura odpovědi backendové služby pro automatickou analýzu básně. |

Básnický text je reprezentován jak v podobě souvislého textového řetězce, tak prostřednictvím strukturované reprezentace jednotlivých veršů. Tato reprezentace umožňuje samostatnou editaci veršů, změnu jejich pořadí, obnovu původního znění a vizualizaci rýmových skupin při zachování členění básně do slok.

### Komunikace s backendem

Komunikace s backendovými službami probíhá prostřednictvím REST API. API klient je soustředěn v adresáři `src/services/api/`, který zajišťuje sestavování HTTP požadavků, zpracování odpovědí a základní ošetření komunikačních chyb. Základní adresa API je konfigurovatelná prostřednictvím proměnné prostředí `NEXT_PUBLIC_API_URL`.

Parametry generování jsou před odesláním transformovány do formátu požadovaného backendem. Při sestavování požadavku jsou zohledňovány aktivní parametry, jejich vzájemné závislosti a omezení vyplývající ze zvolené básnické formy.

Hlavní využívaná backendová rozhraní:

| Endpoint | Účel |
|---|---|
| `/gen` | Generování básně podle zadaných parametrů. |
| `/regen` | Opětovné generování jednotlivého verše. |
| `/analyze` | Automatická analýza formálních vlastností básně. |
| `/genmotives` | Identifikace motivů básnického textu. |
| `/guessmood` | Určení nálady básně. |
| `/input` | Uložení básnického textu. |
| `/show` | Načtení básně podle jejího identifikátoru. |
| `/get_models` | Získání seznamu dostupných neuronových modelů. |
| `/gentts` | Generování namluvené podoby básně. |
| `/add_like` | Zaznamenání pozitivního hodnocení básně. |

Podrobná specifikace backendových rozhraní je uvedena v samostatné [dokumentaci REST API](../docs/api_doc.md).

## Orientace v kódu

- [`src/app/`](src/app/) obsahuje stránky a jejich rozvržení. Mobilní nastavení je na `/settings`, hlavní práce s básní na `/dashboard`. Informační stránky jsou na `/about`, `/materials`, `/methodology` a `/contact`.
- [`src/config/`](src/config/) a [`src/data/`](src/data/) obsahují limity a volby parametrů, autory, sbírky a ukázky.
- [`src/stores/`](src/stores/) spravuje stav básně, nastavení a modelů. [Sestavení parametrů](src/services/poem-generation-params.ts) a [klient EduPo API](src/services/api/edupo-api.ts) převádějí stav rozhraní na požadavky backendu. Úpravy používají `/input` a `/regen`, načtení uložené básně používá `/show`.

## Licence a veřejná dostupnost

Plná vzdělávací aplikace EduPo je softwarovým výsledkem V14 projektu TQ01000153 „Generování české poezie v edukačním a multimediálním prostředí (EduPo)“.

Aplikace je veřejně dostupná prostřednictvím webového prohlížeče na adrese [https://edupo.cz/](https://edupo.cz/).

Zdrojové kódy aplikace a související technická dokumentace jsou veřejně dostupné v repozitáři GitHub:

- [Repozitář projektu EduPo](https://github.com/ufal/edupo)
- [Zdrojové kódy plné aplikace](https://github.com/ufal/edupo/tree/main/frontend)

Zdrojové kódy aplikace jsou poskytovány pod licencí MIT, která umožňuje jejich používání, kopírování, úpravy a další šíření za podmínek uvedených v licenčním textu.

Úplné znění licence je dostupné v souboru [LICENSE](../LICENSE).

Projekt TQ01000153 „Generování české poezie v edukačním a multimediálním prostředí (EduPo)“ je spolufinancován se státní podporou Technologické agentury ČR v rámci Programu SIGMA DC3.
