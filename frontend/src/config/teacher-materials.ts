export type TeacherDocument = {
  id: string
  title: string
  // A path relative to public/ or an absolute HTTP(S) URL; null until supplied.
  href: string | null
}

export const methodologyDocument: TeacherDocument = {
  id: 'metodika-edupo',
  title: 'Metodika EduPo',
  href: null,
}

export const worksheets: TeacherDocument[] = [
  {
    "id": "o-cem-basen",
    "title": "O čem báseň opravdu je?",
    "href": null
  },
  {
    "id": "preklad-adaptace",
    "title": "Překlad, adaptace a variace básnického textu",
    "href": null
  },
  {
    "id": "erben",
    "title": "Co dělá Erbena Erbenem?",
    "href": null
  },
  {
    "id": "detektivni-patrani",
    "title": "Detektivní pátrání po autorství básně",
    "href": null
  },
  {
    "id": "dospivani",
    "title": "Básně s tématem dospívání v autorských variacích",
    "href": null
  },
  {
    "id": "stejny-pribeh",
    "title": "Jak různě lze vyprávět stejný příběh?",
    "href": null
  },
  {
    "id": "mimikry",
    "title": "Mimikry a dvojníci: kdo píše podobně jako já?",
    "href": null
  },
  {
    "id": "tvurci-psani",
    "title": "Tvůrčí psaní s generátorem",
    "href": null
  },
  {
    "id": "pusobivost",
    "title": "Co dělá báseň působivou?",
    "href": null
  },
  {
    "id": "lyrika",
    "title": "Co je lyrika?",
    "href": null
  },
  {
    "id": "rychlonozka",
    "title": "Tohle složil Rychlonožka: kreativita, stroj (a naděje)",
    "href": null
  }
]

export const additionalDocuments: TeacherDocument[] = []
