import type { PoemMode } from '@/types/poem'

type DashboardTabsProps = {
  value: PoemMode
  onChange: (value: PoemMode) => void
}

const selectedClass = 'underline text-purple-500'
const defaultClass = 'text-foreground cursor-pointer'

export function DashboardTabs({ value, onChange }: DashboardTabsProps) {
  return (
    <div className="flex h-[50px] shrink-0 items-center justify-evenly rounded-full bg-white px-3 typo-large desktop:h-auto desktop:justify-start desktop:gap-8 desktop:rounded-2xl desktop:px-[36px] desktop:py-[28px]">
      <button
        type="button"
        onClick={() => onChange('reading')}
        className={value === 'reading' ? selectedClass : defaultClass}
      >
        Četba
      </button>

      <button
        type="button"
        onClick={() => onChange('analysis')}
        className={value === 'analysis' ? selectedClass : defaultClass}
      >
        Analýza
      </button>

      <button
        type="button"
        onClick={() => onChange('editing')}
        className={value === 'editing' ? selectedClass : defaultClass}
      >
        Úprava textu
      </button>
    </div>
  )
}