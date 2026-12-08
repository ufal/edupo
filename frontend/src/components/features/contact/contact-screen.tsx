import { InfoPageHero } from '@/components/features/info-pages/info-page-hero'
import { InfoTextSection } from '@/components/features/info-pages/info-text-section'

export function ContactScreen() {
  return (
    <div className="flex grow flex-col bg-yellow-50">
      <InfoPageHero
        title="Kontakt"
        description={
          <p>
            Pokud Vás zajímá něco k projektu, aplikaci, metodice pro učitele nebo interaktivní expozici, napište nám na e-mail{' '}
            <a href="mailto:edupo@cunicz.onmicrosoft.com" className="break-all underline underline-offset-2">
              edupo@cunicz.onmicrosoft.com
            </a>
          </p>
        }
      />

      <InfoTextSection title="Didaktikon">
        <p>
          Interaktivní expozici Cesta básní najdete ve vzdělávacím centru Didaktikon, které se nachází v Kampusu Hybernská. Didaktikon je otevřen pro veřejnost každé pondělí a čtvrtek od 15:00 do 18:00. Případně je možné ho navštívit se školní třídou, v tom případě se podívejte na nabídku workshopů na webu Didaktikonu.
        </p>
        <address className="not-italic">
          Hybernská 4, Praha 1, 110 00
          <br />
          <a href="tel:+420771523973" className="underline underline-offset-2">771 523 973</a> (po–pá 9–15)
        </address>
      </InfoTextSection>
    </div>
  )
}
